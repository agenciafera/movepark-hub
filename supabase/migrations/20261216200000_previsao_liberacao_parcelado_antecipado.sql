-- Previsão de liberação do parcelado com antecipação (16/12/2026).
--
-- Com a antecipação ligada no recebedor, a Pagar.me traz todas as parcelas do parceiro para ~D+29,
-- mas o Hub só descobre isso na releitura dos recebíveis (Edge reconcile-gateway-fees, fase 2, 31
-- dias depois do pagamento). Até lá `payment.partner_release_at` guarda a data da ÚLTIMA parcela
-- original, e a conta do parceiro mostrava "libera em" 60, 90 e até 363 dias depois (MP-2D8C5C, 3x
-- paga em 30/11, aparecia com 02/03/2027). Em 16/12 eram 263 vendas assim em Pare Seguro, Abbapark
-- e Nationpark, enquanto as 32 parceladas já relidas caíram todas entre 29 e 32 dias. A previsão do
-- próximo repasse automático usava a mesma data e deixava essas vendas de fora.
--
-- Decisão do Kallef (16/12/2026): corrigir SÓ a previsão. O extrato e `payout_auto_forecast` passam
-- a usar a data esperada; `payout_withdrawable` e o repasse de verdade seguem pela data confirmada
-- pela Pagar.me, para nunca sacar dinheiro que ainda não chegou.
-- Spec: docs/specs/antecipacao-do-parceiro.md

-- Data em que se ESPERA a venda liberada. Igual à regra de sempre (a maior entre a data do gateway
-- e pagamento + prazo), menos no parcelado ainda não relido de recebedor com antecipação: aí vale
-- pagamento + 31 dias, o instante em que a releitura confirma a antecipação (nunca antes do prazo
-- da empresa, nunca depois da data do gateway).
create or replace function public.payout_sale_expected_release_at(
  p_paid_at timestamptz, p_partner_release_at timestamptz, p_days int,
  p_installments int, p_reread_at timestamptz, p_anticipation boolean
)
returns timestamptz
language sql
immutable
set search_path to 'public', 'pg_temp'
as $$
  select case
    when p_anticipation is true and coalesce(p_installments, 1) > 1 and p_reread_at is null
      then least(x.base, greatest(p_paid_at + make_interval(days => p_days), p_paid_at + interval '31 days'))
    else x.base end
  from (select greatest(coalesce(p_partner_release_at, p_paid_at), p_paid_at + make_interval(days => p_days)) as base) x;
$$;

revoke all on function public.payout_sale_expected_release_at(timestamptz, timestamptz, int, int, timestamptz, boolean) from public, anon, authenticated;
grant execute on function public.payout_sale_expected_release_at(timestamptz, timestamptz, int, int, timestamptz, boolean) to service_role;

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
  v_anticipation boolean;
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

  select r.anticipation_enabled into v_anticipation from public.payout_recipient r
   where r.company_id = p_company_id and r.provider = 'pagarme' and r.deleted_at is null limit 1;

  with sales as (
    -- Data ESPERADA (16/12/2026): parcelado ainda não relido conta pela antecipação, não pela
    -- última parcela original. Sem data do gateway segue fora, como antes.
    select p.paid_at,
           case when p.partner_release_at is null then null
                else public.payout_sale_expected_release_at(p.paid_at, p.partner_release_at, v_days,
                       p.installments, p.anticipation_reread_at, v_anticipation) end as partner_release_at,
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
         r.transfer_enabled, r.transfer_interval, r.transfer_day, r.anticipation_enabled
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
           p.anticipation_reread_at, p.installments,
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
           -- Parcelado com antecipação ligada (16/12/2026): até a releitura do dia 31 o gateway só
           -- informa a última parcela original (60, 90 dias), e a tela dizia "libera em 02/03" para
           -- dinheiro que chega em ~30 dias. A data mostrada é a esperada; o saque segue esperando
           -- a data confirmada (`payout_withdrawable` não mudou).
           public.payout_sale_expected_release_at(s.paid_at, s.partner_release_at, v_days, s.installments, s.anticipation_reread_at, v_rec.anticipation_enabled) as release_at,
           case
             -- Estorno que a Movepark absorveu inteira: nada a segurar, a dívida abate em seguida.
             when s.refund_absorbed_by_master is true and coalesce(s.refunded_amount, 0) >= s.amount then 'released'
             when public.payout_sale_expected_release_at(s.paid_at, s.partner_release_at, v_days, s.installments, s.anticipation_reread_at, v_rec.anticipation_enabled) > now() then 'waiting'
             -- O prazo passou mas o gateway ainda não informou a data dele: o saque segue segurando.
             when s.partner_release_at is null then 'unknown'
             -- A data esperada passou e a releitura ainda não confirmou a antecipação.
             when not public.payout_sale_released(s.paid_at, s.partner_release_at, v_days, now()) then 'unknown'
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
