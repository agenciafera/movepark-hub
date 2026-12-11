-- A taxa que o razão desconta do parceiro passa a ser só a da perna dele (11/12/2026).
--
-- Até aqui, quando a perna do parceiro tinha `chargeProcessingFee`, o razão descontava
-- `payment.gateway_fee_cents` inteiro. Depois da releitura (~D+31) esse campo é o custo da COBRANÇA
-- inteira: MDR e antifraude mais a antecipação das DUAS pernas. Três erros saíam dali:
--
-- 1. A antecipação da perna da Movepark (`anticipation_fee_movepark_cents`) saía do parceiro.
--    MP-D1A204 (Pare Seguro): 809 descontados, dos quais 3 a Pagar.me tirou do recebedor da Movepark.
-- 2. A antecipação do parceiro paga pela Movepark também saía dele. O razão é neutro para o que a
--    Movepark paga: o `split` gravado é o normal, e a cessão e o crédito devolvido vão ao gateway por
--    cima dele, sem entrar no razão. Descontar a taxa sem somar o crédito tira o dinheiro duas vezes
--    (MP-895359: 17.591 gravados contra 18.237 enviados, diferença = 646 de crédito devolvido).
-- 3. Com a antecipação paga pelo próprio parceiro e o MDR pela Movepark (o padrão desde 23/11), o
--    razão não descontava antecipação nenhuma: a Pagar.me tira do recebedor e o razão não via.
--
-- Regra nova, num lugar só:
--   taxa do cartão na perna  = paga o MDR ? gateway_fee - antecipação das duas pernas : 0
--   taxa do razão            = taxa do cartão + (antecipação paga pelo parceiro ? a da perna dele : 0)
-- O saldo (`payout_withdrawable`, `payout_auto_forecast`) e a dívida (`payout_debt_cents`,
-- `payout_debt_lines`) usam a taxa do razão. O extrato (`partner_account_statement`), que espelha o
-- recebedor, desconta na venda só a taxa do cartão: a antecipação já sai na linha própria
-- (`anticipation_fee`), e antes saía duas vezes.
--
-- Spec: docs/specs/antecipacao-do-parceiro.md, seção "A taxa que sai do parceiro".

-- ── helpers ─────────────────────────────────────────────────────────────────

create or replace function public.payment_partner_card_fee_cents(
  p_split jsonb,
  p_gateway_fee_cents integer,
  p_anticipation_partner_cents integer,
  p_anticipation_movepark_cents integer
) returns bigint
language sql
immutable
set search_path to ''
as $$
  -- MDR e antifraude que o gateway tirou da perna do parceiro: só quando ela leva
  -- `chargeProcessingFee`. A antecipação das duas pernas fica fora. Taxa não apurada (nula) = 0.
  select (case
    when coalesce((select bool_or(coalesce((r->>'chargeProcessingFee')::boolean, false))
                     from jsonb_array_elements(coalesce(p_split, '[]'::jsonb)) r
                    where public.split_rule_is_partner(r)), false)
    then greatest(coalesce(p_gateway_fee_cents, 0)
                  - coalesce(p_anticipation_partner_cents, 0)
                  - coalesce(p_anticipation_movepark_cents, 0), 0)
    else 0 end)::bigint
$$;

comment on function public.payment_partner_card_fee_cents(jsonb, integer, integer, integer) is
  'Taxa do cartão (MDR + antifraude) na perna do parceiro, sem a antecipação de nenhuma perna. É o que o extrato desconta na linha da venda.';

create or replace function public.payment_partner_fee_cents(
  p_split jsonb,
  p_gateway_fee_cents integer,
  p_anticipation_partner_cents integer,
  p_anticipation_movepark_cents integer,
  p_anticipation_payer text
) returns bigint
language sql
immutable
set search_path to ''
as $$
  -- O que o razão desconta do parceiro: a taxa do cartão da perna dele e, só quando ele é o
  -- pagador da antecipação, a antecipação da perna dele. Paga pela Movepark, a antecipação é
  -- neutra no razão (a cessão e o crédito que a cobrem também não entram).
  select public.payment_partner_card_fee_cents(p_split, p_gateway_fee_cents,
                                               p_anticipation_partner_cents, p_anticipation_movepark_cents)
       + (case when p_anticipation_payer = 'partner'
               then greatest(coalesce(p_anticipation_partner_cents, 0), 0) else 0 end)::bigint
$$;

comment on function public.payment_partner_fee_cents(jsonb, integer, integer, integer, text) is
  'Taxa que o razão do parceiro desconta de uma cobrança: taxa do cartão da perna dele mais a antecipação dele quando é ele quem paga (booking.commission_anticipation_payer = partner).';

-- ── saldo para saque ────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.payout_withdrawable(p_company_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_days int := public.payout_release_days(p_company_id);
  v_released bigint := 0;
  v_retained bigint := 0;
  v_transfers_in bigint := 0;
  v_withdrawn bigint := 0;
  v_debt bigint := 0;
  v_fee bigint := 0;
  v_rec record;
  v_available bigint;
begin
  if not (public.is_hub_admin() or coalesce(auth.role(), '') = 'service_role') then
    if p_company_id not in (select public.current_company_ids())
       or not public.member_has_scope(p_company_id, 'finance:read') then
      raise exception 'Sem permissão para este saldo.' using errcode = '42501';
    end if;
  end if;

  with sales as (
    select p.paid_at, p.partner_release_at,
           coalesce((select sum((r->>'amount')::int) from jsonb_array_elements(p.split) r
                      where public.split_rule_is_partner(r)), 0)::bigint
           - coalesce(p.debt_recovered_cents, 0)
           -- Só a taxa da perna dele (11/12/2026): nunca a antecipação da Movepark.
           - public.payment_partner_fee_cents(p.split, p.gateway_fee_cents, p.anticipation_fee_partner_cents,
                                              p.anticipation_fee_movepark_cents, b.commission_anticipation_payer)
           - coalesce(p.refund_partner_cents, 0) as net_cents,
           -- Fração estornada que a Movepark pagou do master: o dinheiro dessa venda já ficou com o
           -- parceiro e virou dívida. Segurar isso "pelo prazo" não protege ninguém (o cliente já foi
           -- reembolsado), então libera na hora e a dívida abate em seguida. Sem isso a tela mostrava
           -- uma venda cancelada como "retida pelo prazo".
           (case when p.refund_absorbed_by_master is true and p.amount > 0
                 then least(1::numeric, coalesce(p.refunded_amount, 0) / p.amount) else 0::numeric end) as master_ratio
      from public.payment p
      join public.booking b on b.id = p.booking_id
      join public.location l on l.id = b.location_id
     where l.company_id = p_company_id and p.provider = 'pagarme' and p.kind in ('booking', 'date_change')
       and p.status in ('paid', 'refunded') and p.paid_at is not null and p.split_sent_to_gateway is true
  )
  select coalesce(sum(case when public.payout_sale_released(paid_at, partner_release_at, v_days, now())
                           then net_cents else round(net_cents * master_ratio) end), 0),
         coalesce(sum(case when public.payout_sale_released(paid_at, partner_release_at, v_days, now())
                           then 0 else net_cents - round(net_cents * master_ratio) end), 0)
    into v_released, v_retained
    from sales where net_cents > 0;

  select coalesce(sum(t.amount_cents), 0) into v_transfers_in
    from public.payout_transfer t where t.company_id = p_company_id and t.status = 'paid' and t.deleted_at is null;

  -- Saques pedidos (pagos ou em curso) COM a taxa que cada um custou: é aqui que a taxa entra no
  -- razão, no momento do saque, nunca antes.
  select coalesce(sum(w.amount_cents + case when w.fee_borne_by = 'movepark' then 0 else w.fee_cents end), 0) into v_withdrawn
    from public.payout_withdrawal w
   where w.company_id = p_company_id and w.deleted_at is null and w.status in ('created', 'processing', 'paid');

  v_debt := public.payout_debt_cents(p_company_id);
  v_fee := coalesce((select nullif(trim(s.value), '')::bigint from public.app_setting s where s.key = 'payout_withdrawal_fee_cents'), 0);

  select r.balance_available_cents, r.balance_waiting_cents, r.balance_synced_at, r.status::text as status,
         r.gateway_missing_at is not null as missing
    into v_rec
    from public.payout_recipient r
   where r.company_id = p_company_id and r.provider = 'pagarme' and r.deleted_at is null
   limit 1;

  v_available := greatest(0, least(
    v_released + v_transfers_in - v_debt - v_withdrawn,
    coalesce(v_rec.balance_available_cents, 0)
  ));

  return jsonb_build_object(
    'company_id', p_company_id,
    'release_days', v_days,
    'released_cents', v_released + v_transfers_in,
    'retained_cents', v_retained,
    'debt_cents', v_debt,
    'withdrawn_cents', v_withdrawn,
    'gateway_available_cents', v_rec.balance_available_cents,
    'gateway_waiting_cents', v_rec.balance_waiting_cents,
    'gateway_synced_at', v_rec.balance_synced_at,
    'recipient_status', v_rec.status,
    'recipient_missing', coalesce(v_rec.missing, false),
    'fee_credit_cents', public.payout_fee_credit_cents(p_company_id),
    'available_cents', v_available,
    -- Informativa: cobrada do recebedor no ato do saque, nunca descontada daqui.
    'withdrawal_fee_cents', v_fee,
    'max_withdraw_cents', v_available
  );
end;
$function$;

-- ── previsão do repasse automático ──────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.payout_auto_forecast(p_company_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_days int := public.payout_release_days(p_company_id);
  v_next date := public.payout_next_auto_at(p_company_id);
  v_run_at timestamptz;
  v_released bigint := 0; v_transfers_in bigint := 0; v_withdrawn bigint := 0; v_debt bigint := 0;
  v_rec record; v_last record; v_forecast bigint; v_min bigint := public.payout_auto_min_cents();
  v_company_day int;
begin
  if not (public.is_hub_admin() or coalesce(auth.role(), '') = 'service_role') then
    if p_company_id not in (select public.current_company_ids())
       or not public.member_has_scope(p_company_id, 'finance:read') then
      raise exception 'Sem permissão para esta previsão.' using errcode = '42501';
    end if;
  end if;
  -- O ciclo deste mês já rodou: a próxima data é a do mês seguinte.
  if exists (select 1 from public.payout_auto_cycle y where y.company_id = p_company_id
              and y.cycle_month = date_trunc('month', v_next)::date and y.outcome <> 'running') then
    v_next := public.payout_next_auto_at(p_company_id, (date_trunc('month', v_next) + interval '1 month')::date);
  end if;
  -- O instante do repasse (9h de Brasília), não o fim do dia: venda que completa o prazo à tarde
  -- do dia do repasse fica para o mês seguinte, e a previsão tem que dizer isso.
  v_run_at := public.payout_auto_run_at(v_next);

  with sales as (
    select p.paid_at, p.partner_release_at,
           coalesce((select sum((r->>'amount')::int) from jsonb_array_elements(p.split) r
                      where public.split_rule_is_partner(r)), 0)::bigint
           - coalesce(p.debt_recovered_cents, 0)
           - public.payment_partner_fee_cents(p.split, p.gateway_fee_cents, p.anticipation_fee_partner_cents,
                                              p.anticipation_fee_movepark_cents, b.commission_anticipation_payer)
           - coalesce(p.refund_partner_cents, 0) as net_cents,
           (case when p.refund_absorbed_by_master is true and p.amount > 0
                 then least(1::numeric, coalesce(p.refunded_amount, 0) / p.amount) else 0::numeric end) as master_ratio
      from public.payment p
      join public.booking b on b.id = p.booking_id
      join public.location l on l.id = b.location_id
     where l.company_id = p_company_id and p.provider = 'pagarme' and p.kind in ('booking', 'date_change')
       and p.status in ('paid', 'refunded') and p.paid_at is not null and p.split_sent_to_gateway is true
  )
  select coalesce(sum(case when public.payout_sale_released(paid_at, partner_release_at, v_days, v_run_at)
                           then net_cents else round(net_cents * master_ratio) end), 0)
    into v_released from sales where net_cents > 0;
  select coalesce(sum(t.amount_cents), 0) into v_transfers_in
    from public.payout_transfer t where t.company_id = p_company_id and t.status = 'paid' and t.deleted_at is null;
  select coalesce(sum(w.amount_cents + case when w.fee_borne_by = 'movepark' then 0 else w.fee_cents end), 0) into v_withdrawn
    from public.payout_withdrawal w
   where w.company_id = p_company_id and w.deleted_at is null and w.status in ('created', 'processing', 'paid');
  v_debt := public.payout_debt_cents(p_company_id);
  select r.balance_available_cents, r.balance_waiting_cents, r.status::text as status, r.gateway_missing_at is not null as missing
    into v_rec from public.payout_recipient r
   where r.company_id = p_company_id and r.provider = 'pagarme' and r.deleted_at is null limit 1;
  v_forecast := greatest(0, least(
    v_released + v_transfers_in - v_debt - v_withdrawn,
    coalesce(v_rec.balance_available_cents, 0) + coalesce(v_rec.balance_waiting_cents, 0)));
  select y.cycle_month, y.outcome, y.amount_cents, y.available_cents, y.ran_at, y.reason into v_last
    from public.payout_auto_cycle y where y.company_id = p_company_id order by y.cycle_month desc limit 1;
  select c.payout_auto_day into v_company_day from public.company c where c.id = p_company_id;

  return jsonb_build_object(
    'company_id', p_company_id,
    'enabled', public.payout_auto_enabled(p_company_id),
    'day', public.payout_auto_day(p_company_id),
    'source', case when v_company_day is not null then 'company' else 'global' end,
    'next_at', v_next,
    'run_at', v_run_at,
    'forecast_cents', v_forecast,
    'min_cents', v_min,
    'below_min', v_forecast < v_min,
    'recipient_status', v_rec.status,
    'recipient_missing', coalesce(v_rec.missing, false),
    'last_cycle', case when v_last.cycle_month is null then null else jsonb_build_object(
      'cycle_month', v_last.cycle_month, 'outcome', v_last.outcome, 'amount_cents', v_last.amount_cents,
      'available_cents', v_last.available_cents, 'ran_at', v_last.ran_at, 'reason', v_last.reason) end);
end $function$;

-- ── dívida ──────────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.payout_debt_cents(p_company_id uuid, p_provider text DEFAULT 'pagarme'::text)
 RETURNS bigint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with per_payment as (
    select
      p.id,
      p.status,
      -- Chargeback pela regra de comissão da venda (E0.3.12): quando gravado, é ELE a dívida.
      p.chargeback_debt_cents,
      coalesce(sum((r->>'amount')::int)
        filter (where public.split_rule_is_partner(r) and p.kind in ('booking', 'date_change')), 0) as partner_cents,
      -- Taxa que o parceiro pagou na captura, só a da perna dele (11/12/2026). Fica fora da
      -- dívida: ele devolve o que recebeu, e a Movepark absorve a taxa da venda cancelada (mesma
      -- regra do estorno híbrido). Enquanto a taxa não foi apurada, conta a perna inteira.
      case when p.kind in ('booking', 'date_change')
           then public.payment_partner_fee_cents(p.split, p.gateway_fee_cents, p.anticipation_fee_partner_cents,
                                                 p.anticipation_fee_movepark_cents, b.commission_anticipation_payer)
           else 0 end as partner_fee_cents,
      case
        when p.status = 'refunded' then 1::numeric
        when coalesce(p.refunded_amount, 0) > 0 and p.amount > 0
          then public.payment_partner_refund_ratio(p.amount, p.refunded_amount, p.date_change_refunded_cents, p.date_change_partner_refund_frac)
        else 0::numeric
      end as refund_ratio
    from public.payment p
    join public.booking b    on b.id = p.booking_id
    join public.location loc on loc.id = b.location_id
    left join lateral jsonb_array_elements(p.split) as r on true
    where p.provider = p_provider
      and loc.company_id = p_company_id
      and p.kind in ('booking', 'date_change')
      and p.split_sent_to_gateway is true
      -- Só o estorno que a Movepark pagou do master gera dívida. Os antigos (jun/jul de 2026)
      -- seguiram o split e o gateway debitou o parceiro sozinho: ninguém ficou devendo.
      and p.refund_absorbed_by_master is true
      and p.status in ('paid', 'refunded')
    group by p.id, p.status, p.kind, p.amount, p.refunded_amount, p.gateway_fee_cents, p.chargeback_debt_cents,
             p.split, p.anticipation_fee_partner_cents, p.anticipation_fee_movepark_cents, b.commission_anticipation_payer
  ),
  gerada as (
    select coalesce(sum(coalesce(chargeback_debt_cents::numeric,
                               round(greatest(partner_cents - partner_fee_cents, 0) * refund_ratio))), 0)::bigint as cents from per_payment
  ),
  abatida as (
    -- Cobrança viva: paga, ou pendente ainda dentro da validade (PIX esperando o cliente). Pendente
    -- vencida deixa de contar, e a dívida "volta" para a próxima venda abater.
    select coalesce(sum(p.debt_recovered_cents), 0)::bigint as cents
    from public.payment p
    join public.booking b    on b.id = p.booking_id
    join public.location loc on loc.id = b.location_id
    where p.provider = p_provider
      and loc.company_id = p_company_id
      and p.split_sent_to_gateway is true
      and (
        p.status in ('paid', 'authorized', 'refunded')
        or (p.status = 'pending' and coalesce(p.expires_at, p.created_at + interval '1 hour') > now())
      )
  ),
  reservada as (
    select coalesce(sum(amount_cents), 0)::bigint as cents
    from public.payout_debt_reservation
    where company_id = p_company_id and provider = p_provider
      and consumed_by_payment_id is null and expires_at > now()
  ),
  acertos as (
    select coalesce(sum(amount_cents), 0)::bigint as cents
    from public.payout_debt_settlement
    where company_id = p_company_id and provider = p_provider and deleted_at is null
  )
  select gerada.cents - abatida.cents - reservada.cents - acertos.cents
  from gerada, abatida, reservada, acertos;
$function$;

CREATE OR REPLACE FUNCTION public.payout_debt_lines(p_company_id uuid, p_provider text DEFAULT 'pagarme'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_is_admin boolean := public.is_hub_admin();
  v_origens jsonb; v_abatimentos jsonb; v_acertos jsonb;
begin
  if not v_is_admin and p_company_id not in (select public.current_company_ids()) then
    raise exception 'Sem permissão.' using errcode = '42501';
  end if;
  if not public.member_has_scope(p_company_id, 'payouts:read') then
    raise exception 'Seu papel não permite ver o saldo de repasses (payouts:read).' using errcode = '42501';
  end if;

  -- Origem: cada estorno/chargeback de cobrança que foi ao gateway, com a perna do parceiro.
  select coalesce(jsonb_agg(jsonb_build_object(
           'booking_code', x.code, 'at', x.refunded_at, 'reason', x.refund_reason,
           'cents', x.cents) order by x.refunded_at desc), '[]'::jsonb)
    into v_origens
  from (
    select b.code, p.refunded_at, p.refund_reason,
           coalesce(p.chargeback_debt_cents, round(greatest(coalesce(sum((r->>'amount')::int)
               filter (where public.split_rule_is_partner(r)), 0)
             -- Só a taxa da perna dele (11/12/2026), a mesma de `payout_debt_cents`.
             - public.payment_partner_fee_cents(p.split, p.gateway_fee_cents, p.anticipation_fee_partner_cents,
                                                p.anticipation_fee_movepark_cents, b.commission_anticipation_payer), 0)
             * case when p.status = 'refunded' then 1::numeric
                    when coalesce(p.refunded_amount, 0) > 0 and p.amount > 0
                      then public.payment_partner_refund_ratio(p.amount, p.refunded_amount, p.date_change_refunded_cents, p.date_change_partner_refund_frac)
                    else 0::numeric end)::bigint) as cents
    from public.payment p
    join public.booking b    on b.id = p.booking_id
    join public.location loc on loc.id = b.location_id
    left join lateral jsonb_array_elements(p.split) as r on true
    where p.provider = p_provider and loc.company_id = p_company_id
      and p.kind in ('booking', 'date_change') and p.split_sent_to_gateway is true
      and p.refund_absorbed_by_master is true
      and (p.status = 'refunded' or coalesce(p.refunded_amount, 0) > 0)
    group by b.code, p.id, p.status, p.refunded_at, p.refund_reason, p.amount, p.refunded_amount, p.gateway_fee_cents, p.chargeback_debt_cents,
             p.split, p.anticipation_fee_partner_cents, p.anticipation_fee_movepark_cents, b.commission_anticipation_payer
  ) x where x.cents > 0;

  -- Abatimentos: cada cobrança que descontou dívida.
  select coalesce(jsonb_agg(jsonb_build_object(
           'booking_code', b.code, 'at', p.paid_at, 'cents', p.debt_recovered_cents,
           'status', p.status::text) order by p.paid_at desc nulls last), '[]'::jsonb)
    into v_abatimentos
  from public.payment p
  join public.booking b    on b.id = p.booking_id
  join public.location loc on loc.id = b.location_id
  where p.provider = p_provider and loc.company_id = p_company_id
    and p.debt_recovered_cents > 0 and p.status in ('paid', 'refunded', 'authorized', 'pending');

  select coalesce(jsonb_agg(jsonb_build_object(
           'at', s.created_at, 'cents', s.amount_cents, 'kind', s.kind, 'note', s.note)
           order by s.created_at desc), '[]'::jsonb)
    into v_acertos
  from public.payout_debt_settlement s
  where s.company_id = p_company_id and s.provider = p_provider and s.deleted_at is null;

  return jsonb_build_object(
    'debt_cents', greatest(public.payout_debt_cents(p_company_id, p_provider), 0),
    'debt_raw_cents', public.payout_debt_cents(p_company_id, p_provider),
    'origins', v_origens,
    'recoveries', v_abatimentos,
    'settlements', v_acertos
  );
end;
$function$;

-- ── extrato da conta do parceiro ────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.partner_account_statement(p_company_id uuid, p_from timestamp with time zone, p_to timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_admin boolean := public.is_hub_admin();
  v_rec record;
  v_moves jsonb;
  -- Prazo de saque da empresa (E0.3.8): o mesmo que `payout_withdrawable` usa para liberar.
  v_days int := public.payout_release_days(p_company_id);
begin
  if not v_admin then
    if p_company_id not in (select public.current_company_ids())
       or not public.member_has_scope(p_company_id, 'finance:read') then
      raise exception 'Sem permissão para este extrato.' using errcode = '42501';
    end if;
  end if;

  select r.status::text as status, r.external_recipient_id, r.gateway_missing_at,
         r.balance_available_cents, r.balance_waiting_cents, r.balance_transferred_cents, r.balance_synced_at,
         r.transfer_enabled, r.transfer_interval, r.transfer_day
    into v_rec
    from public.payout_recipient r
   where r.company_id = p_company_id and r.provider = 'pagarme' and r.deleted_at is null
   limit 1;

  with sales as (
    select p.id, b.code, p.paid_at, p.refunded_at, p.amount, p.refunded_amount, p.partner_release_at,
           coalesce(p.debt_recovered_cents, 0)::bigint as debt_recovered_cents,
           p.gateway_fee_cents, coalesce(p.refund_partner_cents, 0)::bigint as refund_partner_cents,
           p.refund_absorbed_by_master, p.refund_reason, p.split_sent_to_gateway, p.chargeback_debt_cents,
           coalesce(p.fee_credit_returned_cents, 0)::bigint as fee_credit_returned_cents,
           coalesce(p.anticipation_comp_cents, 0)::bigint as anticipation_comp_cents,
           coalesce(p.anticipation_fee_partner_cents, 0)::bigint as anticipation_fee_partner_cents,
           p.anticipation_reread_at,
           coalesce(p.date_change_refunded_cents, 0) as dc_refunded_cents,
           coalesce(p.date_change_partner_refund_frac, 0) as dc_partner_frac,
           coalesce((select sum((r->>'amount')::int) from jsonb_array_elements(p.split) r
                      where public.split_rule_is_partner(r)), 0)::bigint as partner_cents,
           -- Taxa do cartão na perna dele, sem antecipação (11/12/2026): a antecipação do parceiro
           -- sai na linha `anticipation_fee`, e a da Movepark nunca foi dele.
           public.payment_partner_card_fee_cents(p.split, p.gateway_fee_cents, p.anticipation_fee_partner_cents,
                                                 p.anticipation_fee_movepark_cents) as partner_card_fee_cents,
           -- Taxa do razão, a mesma da dívida em `payout_debt_cents`.
           public.payment_partner_fee_cents(p.split, p.gateway_fee_cents, p.anticipation_fee_partner_cents,
                                            p.anticipation_fee_movepark_cents, b.commission_anticipation_payer) as partner_fee_cents
      from public.payment p
      join public.booking b on b.id = p.booking_id
      join public.location l on l.id = b.location_id
     where l.company_id = p_company_id and p.provider = 'pagarme' and p.kind in ('booking', 'date_change')
       and p.status in ('paid', 'refunded') and p.paid_at is not null
  ),
  moves as (
    -- Venda: a parte do parceiro entrou no recebedor dele (líquida da taxa e do abatimento).
    select 'sale'::text as kind, s.paid_at as at, s.code as booking_code,
           s.partner_cents as gross_cents,
           s.partner_card_fee_cents as fee_cents,
           s.debt_recovered_cents,
           (s.partner_cents - s.debt_recovered_cents - s.partner_card_fee_cents)::bigint as net_cents,
           (-s.debt_recovered_cents)::bigint as debt_delta_cents,
           -- Quando a venda entra no disponível para saque: a MAIOR entre a data em que a Pagar.me
           -- libera o recebível e `pagamento + prazo de saque da empresa`. É a mesma conta do
           -- `payout_withdrawable`; antes o extrato olhava só o gateway e dizia "liberado" para um
           -- PIX do dia, que a regra de saque ainda segurava por 30 dias. A data existe desde o
           -- pagamento: enquanto o gateway não informou a dele, vale o prazo da empresa.
           greatest(coalesce(s.partner_release_at, s.paid_at), s.paid_at + make_interval(days => v_days)) as release_at,
           case
             -- Estorno que a Movepark absorveu inteira: nada a segurar, a dívida abate em seguida.
             when s.refund_absorbed_by_master is true and coalesce(s.refunded_amount, 0) >= s.amount then 'released'
             when greatest(coalesce(s.partner_release_at, s.paid_at), s.paid_at + make_interval(days => v_days)) > now() then 'waiting'
             -- O prazo passou mas o gateway ainda não informou a data dele: o saque segue segurando.
             when s.partner_release_at is null then 'unknown'
             else 'released' end as release_status,
           null::text as origin, null::text as status, null::text as note
      from sales s
     where s.split_sent_to_gateway is true and s.partner_cents > 0
    union all
    -- Venda em custódia (18/09/2026): a cobrança foi SEM split e o valor caiu inteiro na Movepark.
    -- Não mexe no saldo do recebedor, mas é venda do estacionamento e precisa estar na conta; o
    -- valor chega depois por repasse. O cancelamento dela também aparece, com efeito zero.
    select 'custody_sale', s.paid_at, s.code, s.partner_cents, 0::bigint, 0::bigint, 0::bigint, 0::bigint,
           null::timestamptz, null::text, null::text, null::text, 'em custódia com a Movepark'
      from sales s
     where s.split_sent_to_gateway is not true and s.partner_cents > 0
    union all
    select 'custody_refund', s.refunded_at, s.code,
           (-(round(s.partner_cents * public.payment_partner_refund_ratio(s.amount, s.refunded_amount, s.dc_refunded_cents, s.dc_partner_frac))))::bigint,
           0::bigint, 0::bigint, 0::bigint, 0::bigint,
           null::timestamptz, null::text, null::text, null::text, s.refund_reason
      from sales s
     where s.refunded_at is not null and s.split_sent_to_gateway is not true and s.partner_cents > 0
       and coalesce(s.refunded_amount, 0) > 0
    union all
    -- Estorno: se o gateway debitou o parceiro, sai do saldo dele; se a Movepark absorveu, o saldo
    -- dele não muda e a parte vira dívida.
    select case when s.refund_partner_cents > 0 then 'refund' else 'debt' end,
           s.refunded_at, s.code,
           (-(round(s.partner_cents * public.payment_partner_refund_ratio(s.amount, s.refunded_amount, s.dc_refunded_cents, s.dc_partner_frac))))::bigint,
           0::bigint, 0::bigint,
           (case when s.refund_partner_cents > 0 then -s.refund_partner_cents else 0 end)::bigint,
           -- Dívida líquida da taxa que o parceiro pagou: ele devolve o que recebeu.
           -- Chargeback com regra de comissão (E0.3.12): a dívida é a que a regra mandou gravar.
           (case when s.refund_partner_cents > 0 then 0
                 else coalesce(s.chargeback_debt_cents::numeric,
                        round(greatest(s.partner_cents - s.partner_fee_cents, 0)
                            * public.payment_partner_refund_ratio(s.amount, s.refunded_amount, s.dc_refunded_cents, s.dc_partner_frac))) end)::bigint,
           null::timestamptz, null::text,
           case when s.refund_partner_cents > 0 then 'partner' else 'master' end,
           null::text,
           case when s.chargeback_debt_cents = 0 then 'chargeback absorvido pela Movepark (regra de comissão da venda)'
                when s.chargeback_debt_cents > 0 then 'chargeback por conta do estacionamento (regra de comissão da venda)'
                else s.refund_reason end
      from sales s
     where s.refunded_at is not null and s.split_sent_to_gateway is true and s.partner_cents > 0
       and (s.refund_absorbed_by_master is true or s.refund_partner_cents > 0)
    union all
    -- Acerto manual de dívida (o parceiro pagou por fora, ou ajuste).
    select 'settlement', d.created_at, null, d.amount_cents::bigint, 0::bigint, 0::bigint, 0::bigint,
           (-d.amount_cents)::bigint, null, null, null, d.kind, d.note
      from public.payout_debt_settlement d
     where d.company_id = p_company_id and d.deleted_at is null
    union all
    -- Repasse da custódia (Movepark para o recebedor dele).
    select 'transfer_in', coalesce(t.paid_at, t.requested_at), null, t.amount_cents::bigint, 0::bigint, 0::bigint,
           t.amount_cents::bigint, 0::bigint, null, null, null, t.status::text, null
      from public.payout_transfer t
     where t.company_id = p_company_id and t.deleted_at is null
    union all
    -- Saque (do recebedor para a conta bancária dele). A data do movimento é a do pedido: o dinheiro
    -- sai do recebedor na hora; quando cai no banco vai em release_at (E0.3.10).
    select 'withdrawal', coalesce(w.requested_at, w.created_at), null, (-w.amount_cents)::bigint,
           w.fee_cents::bigint, 0::bigint, (-(w.amount_cents + w.fee_cents))::bigint, 0::bigint,
           coalesce(w.paid_at, w.expected_at),
           case when w.status = 'paid' then 'released'
                when w.status in ('failed', 'canceled') then null
                when w.expected_at is not null then 'waiting' else 'unknown' end,
           w.origin, w.status::text,
           case when w.origin = 'automatic' then 'repasse automático · taxa por conta da Movepark' else w.failure_reason end
      from public.payout_withdrawal w
     where w.company_id = p_company_id and w.deleted_at is null
    union all
    -- Devolução da taxa do repasse automático (E0.3.13): a Movepark cedeu ao parceiro, no split desta venda.
    select 'fee_credit', s.paid_at, s.code, s.fee_credit_returned_cents, 0::bigint, 0::bigint,
           s.fee_credit_returned_cents, 0::bigint, null, null, null, null,
           'taxa do repasse automático devolvida pela Movepark'
      from sales s where s.fee_credit_returned_cents > 0
    union all
    -- Antecipação do cartão (E0.3.14): o que a Movepark mandou a mais no split para cobrir a taxa.
    select 'anticipation_comp', s.paid_at, s.code, s.anticipation_comp_cents, 0::bigint, 0::bigint,
           s.anticipation_comp_cents, 0::bigint, null, null, null, null,
           'compensação da antecipação paga pela Movepark'
      from sales s where s.anticipation_comp_cents > 0 and s.split_sent_to_gateway is true
    union all
    -- A taxa que a Pagar.me descontou do recebedor dele ao antecipar, apurada na releitura (~D+31).
    select 'anticipation_fee', s.anticipation_reread_at, s.code, 0::bigint, s.anticipation_fee_partner_cents, 0::bigint,
           (-s.anticipation_fee_partner_cents)::bigint, 0::bigint, null, null, null, null,
           'taxa da antecipação do cartão'
      from sales s where s.anticipation_fee_partner_cents > 0 and s.anticipation_reread_at is not null
    union all
    -- Antecipação pontual ("Antecipar agora"). Paga pela Movepark, a taxa volta como crédito.
    select 'anticipation_spot', coalesce(a.payment_date, a.created_at), null, 0::bigint,
           coalesce(a.anticipation_fee_cents, 0)::bigint, 0::bigint,
           (-coalesce(a.anticipation_fee_cents, 0))::bigint, 0::bigint, a.payment_date,
           case when a.status = 'approved' then 'released' when a.status in ('refused', 'canceled') then null else 'waiting' end,
           a.fee_borne_by, a.status,
           case when a.fee_borne_by = 'movepark' then 'taxa paga pela Movepark: volta como crédito na próxima venda'
                else 'taxa paga pelo estacionamento' end
      from public.payout_anticipation a
     where a.company_id = p_company_id and a.deleted_at is null and a.status in ('pending', 'pre_approved', 'approved')
  )
  -- Canal da venda (E0.3.12): a movimentação de reserva que veio por regra de comissão leva o nome
  -- do canal e o percentual, para a origem ser reconhecida sem abrir a reserva.
  select coalesce(jsonb_agg(
           to_jsonb(m) || coalesce((
             select jsonb_build_object('commission_channel', bk.commission_channel,
                                       'commission_take_rate_bps', bk.commission_take_rate_bps)
               from public.booking bk
              where bk.code = m.booking_code and bk.commission_rule_id is not null
              limit 1), '{}'::jsonb)
           order by m.at desc), '[]'::jsonb) into v_moves
    from moves m
   where m.at >= p_from and m.at < p_to;

  return jsonb_build_object(
    'company_id', p_company_id,
    'header', jsonb_build_object(
      'recipient_status', v_rec.status,
      'external_recipient_id', v_rec.external_recipient_id,
      'recipient_missing', v_rec.gateway_missing_at is not null,
      'available_cents', v_rec.balance_available_cents,
      'waiting_cents', v_rec.balance_waiting_cents,
      'transferred_cents', v_rec.balance_transferred_cents,
      'balance_synced_at', v_rec.balance_synced_at,
      'transfer_enabled', v_rec.transfer_enabled,
      'transfer_interval', v_rec.transfer_interval,
      'transfer_day', v_rec.transfer_day,
      'debt_cents', public.payout_debt_cents(p_company_id)
    ),
    'movements', v_moves
  );
end;
$function$;
