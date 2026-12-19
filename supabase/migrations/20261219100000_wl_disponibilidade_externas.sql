-- Disponibilidade do white-label nas unidades de checkout externo.
-- Spec: docs/specs/shared-availability.md (§ Esgotado do white-label nas unidades externas).
--
-- O que estava errado: a ficha de uma unidade externa (ex.: Plenty Park) mostrava preço e botão
-- de reserva num período em que o site do parceiro respondia "não há mais vagas". A
-- reconciliação só lia o WL das empresas com `company.wl_sync_enabled = true`, então Plenty,
-- Aeropark, Aerovalet e Garageinn (sync desligado) nunca tinham sido lidas.
--
-- O que esta migration faz:
--   1. guarda, por dia, o que o WL diz de capacidade e de vagas livres, com o carimbo da leitura;
--   2. inclui na reconciliação as unidades externas mapeadas, mesmo sem sync;
--   3. `wl_reconcile_apply` grava esses campos e, para quem não tem sync, NÃO toca em
--      `external_booked_count`;
--   4. `check_availability` e `availability_batch` marcam esgotado quando o WL diz esgotado,
--      só em unidade externa e só com leitura completa e recente (fail-open estrito).
--
-- O que ela NÃO faz: não liga `wl_sync_enabled` de ninguém, não mexe em wl-deliver nem em nada
-- que envie reserva ao WL. A leitura é só GET /availability.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. O que o WL diz, por dia
-- ─────────────────────────────────────────────────────────────────────────────
-- Sem default: as linhas que já existem ficam NULL, que quer dizer "nunca lido" e não esgota nada.
alter table public.location_parking_availability
  add column if not exists wl_capacity    integer,
  add column if not exists wl_available   integer,
  add column if not exists reconciled_at  timestamptz;

comment on column public.location_parking_availability.wl_capacity is
  'Capacidade do dia segundo o white-label (GET /availability). NULL = o WL não informou ou o dia nunca foi lido. Só informativo: o cálculo de vagas do Hub segue usando location_parking_type.capacity.';
comment on column public.location_parking_availability.wl_available is
  'Vagas livres do dia segundo o white-label. NULL = não informado ou nunca lido, e NULL nunca esgota (fail-open). Só vale como sinal de esgotado em unidade de checkout externo, com reconciled_at recente em todos os dias do período.';
comment on column public.location_parking_availability.reconciled_at is
  'Quando este DIA foi lido do white-label pela última vez. O carimbo de wl_sync_state é por vaga e serve à saúde; este é por dia e serve ao esgotado: leitura com mais de 60 minutos não esgota nada.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Quem a reconciliação cobre
-- ─────────────────────────────────────────────────────────────────────────────
-- Recorte anterior (empresa com sync ligado) OU unidade externa mapeada com domínio e tenant,
-- independente do sync. É a fonte única: a Edge wl-reconcile lê os alvos daqui, por isso a view
-- ganha, AO FINAL, as colunas de que a Edge precisa. A primeira coluna não muda, e quem já lia
-- a view (wl_integration_health e manager_wl_health) só usa location_parking_type_id.
--
-- Efeito na saúde: como wl_integration_health conta `reconciliacao_parada` sobre esta view, uma
-- unidade externa que não for lida (WL fora do ar, slug errado, domínio fora do permitido)
-- passa a aparecer como reconciliação parada. É o que se quer: antes ela ficava muda.
create or replace view public.wl_reconcile_target
with (security_invoker = true) as
select lpt.id as location_parking_type_id,
       lpt.wl_category_slug,
       lpt.wl_product_slug,
       c.wl_domain,
       c.wl_tenant_key,
       c.wl_sync_enabled
  from public.location_parking_type lpt
  join public.location l on l.id = lpt.location_id
  join public.company c on c.id = l.company_id
 where lpt.is_active
   and lpt.wl_category_slug is not null
   and lpt.wl_product_slug is not null
   and l.deleted_at is null
   and c.deleted_at is null
   and (
     c.wl_sync_enabled
     or (
       l.checkout_mode = 'external'
       and nullif(btrim(lpt.wl_category_slug), '') is not null
       and nullif(btrim(lpt.wl_product_slug), '') is not null
       and nullif(btrim(coalesce(c.wl_domain, '')), '') is not null
       and nullif(btrim(coalesce(c.wl_tenant_key, '')), '') is not null
     )
   );

comment on view public.wl_reconcile_target is
  'Vagas que a reconciliação WL→Hub deve ler: empresa com sync ligado, ou unidade de checkout externo mapeada (slugs, domínio e tenant) mesmo sem sync. Fonte única da Edge wl-reconcile e da saúde (reconciliacao_parada).';

revoke all on public.wl_reconcile_target from anon, authenticated;
grant select on public.wl_reconcile_target to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Gravar a leitura
-- ─────────────────────────────────────────────────────────────────────────────
-- Inteiro vindo do JSON, ou NULL. Campo ausente, null, texto, decimal ou número fora da faixa
-- viram NULL, nunca 0: zero em `wl_available` quer dizer esgotado, e isso não se presume.
create or replace function public.wl_json_int(p_value jsonb)
returns integer
language sql
immutable
set search_path to 'public', 'pg_temp'
as $function$
  select case
    when p_value is not null
     and jsonb_typeof(p_value) in ('number', 'string')
     and (p_value #>> '{}') ~ '^-?[0-9]{1,9}$'
    then (p_value #>> '{}')::integer
  end;
$function$;

revoke all on function public.wl_json_int(jsonb) from public, anon, authenticated;
grant execute on function public.wl_json_int(jsonb) to service_role;

-- Cada linha de p_rows: {date, external, capacity, available}.
--
-- REGRA DE SEGURANÇA: `external_booked_count` só é gravado para empresa com sync ligado. Na
-- unidade externa sem sync a capacidade do Hub pode não ser a do WL, e somar as vendas do WL
-- em `capacity - booked - external` poderia esgotar a unidade por engano. Para ela a função
-- grava só o que o WL diz (wl_capacity, wl_available, reconciled_at) e não escreve log.
--
-- Com sync, `external_booked_count` e o log seguem como eram: dia sem linha e sem venda no WL
-- não grava external, não loga e não conta como mudança. A diferença é que a linha passa a
-- existir (com external 0, o mesmo valor que a ausência tinha em toda soma), porque é nela que
-- mora o wl_available do dia.
create or replace function public.wl_reconcile_apply(p_lpt_id uuid, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_company_id uuid; v_sync boolean; v_row jsonb; v_date date; v_new int; v_old int; v_changed int := 0;
  v_wl_capacity int; v_wl_available int;
begin
  select l.company_id, coalesce(c.wl_sync_enabled, false) into v_company_id, v_sync
  from public.location_parking_type lpt
  join public.location l on l.id = lpt.location_id
  join public.company c on c.id = l.company_id
  where lpt.id = p_lpt_id;

  for v_row in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
    v_date := (v_row->>'date')::date;
    if v_date is null then continue; end if;
    v_wl_capacity  := public.wl_json_int(v_row->'capacity');
    v_wl_available := public.wl_json_int(v_row->'available');

    if coalesce(v_sync, false) then
      v_new := greatest(0, coalesce((v_row->>'external')::int, 0));
      select external_booked_count into v_old from public.location_parking_availability
       where location_parking_type_id = p_lpt_id and date = v_date;
      if v_old is null and v_new = 0 then
        -- Antes era `continue`. O external e o log seguem intocados; só a leitura do WL entra.
        insert into public.location_parking_availability
          (location_parking_type_id, date, booked_count, external_booked_count, wl_capacity, wl_available, reconciled_at)
        values (p_lpt_id, v_date, 0, 0, v_wl_capacity, v_wl_available, now())
        on conflict (location_parking_type_id, date) do update
          set wl_capacity = excluded.wl_capacity, wl_available = excluded.wl_available, reconciled_at = now();
        continue;
      end if;
      insert into public.location_parking_availability
        (location_parking_type_id, date, booked_count, external_booked_count, wl_capacity, wl_available, reconciled_at)
      values (p_lpt_id, v_date, 0, v_new, v_wl_capacity, v_wl_available, now())
      on conflict (location_parking_type_id, date) do update
        set external_booked_count = v_new,
            wl_capacity = excluded.wl_capacity, wl_available = excluded.wl_available, reconciled_at = now();
      if coalesce(v_old, 0) is distinct from v_new then
        insert into public.wl_reconcile_log (company_id, location_parking_type_id, date, old_external, new_external)
        values (v_company_id, p_lpt_id, v_date, v_old, v_new);
        v_changed := v_changed + 1;
      end if;
    else
      -- Sem sync: a linha nasce mesmo com o WL sem venda no dia, porque o wl_available do dia
      -- precisa existir. `external_booked_count` não é tocado em linha que já existe.
      insert into public.location_parking_availability
        (location_parking_type_id, date, booked_count, external_booked_count, wl_capacity, wl_available, reconciled_at)
      values (p_lpt_id, v_date, 0, 0, v_wl_capacity, v_wl_available, now())
      on conflict (location_parking_type_id, date) do update
        set wl_capacity = excluded.wl_capacity, wl_available = excluded.wl_available, reconciled_at = now();
    end if;
  end loop;

  insert into public.wl_sync_state (location_parking_type_id, reconciled_at, reconcile_error, reconcile_error_at, updated_at)
  values (p_lpt_id, now(), null, null, now())
  on conflict (location_parking_type_id) do update
    set reconciled_at = now(), reconcile_error = null, updated_at = now();

  return v_changed;
end; $function$;

revoke all on function public.wl_reconcile_apply(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.wl_reconcile_apply(uuid, jsonb) to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Esgotado do white-label nas duas leituras de disponibilidade
-- ─────────────────────────────────────────────────────────────────────────────
-- sold_out = (cálculo de sempre) OR (unidade externa E o WL diz esgotado, com sinal confiável).
--
-- Sinal confiável, fail-open estrito: TODOS os dias do período precisam ter linha lida há no
-- máximo 60 minutos e com wl_available informado, e pelo menos um deles com wl_available <= 0.
-- Dia sem linha, nunca lido, lido há mais de 60 minutos ou sem wl_available: o WL não esgota
-- nada. A condição só entra por OR, então nunca desfaz um esgotado que o cálculo de sempre dá.
-- Unidade `hub` não muda. Colunas, JSON, assinatura e GRANTs são os mesmos (create or replace
-- preserva os privilégios vigentes).

-- ── availability_batch ──
CREATE OR REPLACE FUNCTION public.availability_batch(p_lpt_ids uuid[], p_check_in_at timestamp with time zone, p_check_out_at timestamp with time zone)
 RETURNS TABLE(location_parking_type_id uuid, capacity integer, remaining integer, sold_out boolean, near_capacity boolean, near_capacity_message text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with dates as (
    select generate_series(p_check_in_at::date, (p_check_out_at - interval '1 microsecond')::date, '1 day')::date as date
  ),
  maxbooked as (
    select lpt.id as lpt_id, lpt.capacity, lpt.is_active, lpt.near_capacity_threshold, lpt.near_capacity_message,
           coalesce(max(a.booked_count + coalesce(a.external_booked_count, 0)), 0) as max_booked,
           (l.checkout_mode = 'external'
            and count(*) > 0
            and count(*) = count(*) filter (
                  where a.reconciled_at is not null
                    and a.reconciled_at >= now() - interval '60 minutes'
                    and a.wl_available is not null)
            and coalesce(bool_or(a.wl_available <= 0), false)) as wl_sold_out
    from public.location_parking_type lpt
    join public.location l on l.id = lpt.location_id
    join public.company c on c.id = l.company_id
    cross join dates d
    left join public.location_parking_availability a on a.location_parking_type_id = lpt.id and a.date = d.date
    where lpt.id = any(p_lpt_ids)
      and l.deleted_at is null and l.status = 'active'::entity_status and (l.is_listed or (l.is_draft and public.is_tester()))
      and c.deleted_at is null and c.status = 'active'::entity_status
      and c.onboarding_status = 'active'::onboarding_status
    group by lpt.id, lpt.capacity, lpt.is_active, lpt.near_capacity_threshold, lpt.near_capacity_message, l.checkout_mode
  )
  select lpt_id, capacity, greatest(0, capacity - max_booked) as remaining,
    ((not is_active) or (capacity - max_booked) <= 0) or wl_sold_out as sold_out,
    (near_capacity_threshold is not null and (capacity - max_booked) > 0 and (capacity - max_booked) <= near_capacity_threshold
     and not wl_sold_out) as near_capacity,
    near_capacity_message
  from maxbooked;
$function$;

-- ── check_availability ──
CREATE OR REPLACE FUNCTION public.check_availability(p_company text, p_location text, p_parking_type text, p_check_in_at timestamp with time zone, p_check_out_at timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_lpt_id uuid; v_capacity int; v_active boolean;
  v_near_threshold int; v_near_message text;
  v_has_min_stay boolean; v_min_stay_value int; v_min_stay_unit public.minimum_stay_unit;
  v_has_min_date boolean; v_min_date date; v_advance_min int;
  v_total_minutes numeric; v_days int; v_max_booked int; v_remaining int;
  v_min_stay_ok boolean; v_min_date_ok boolean; v_advance_ok boolean; v_past_ok boolean;
  v_sold_out boolean; v_near boolean; v_ok boolean;
  v_checkout_mode text; v_wl_sold_out boolean := false;
  v_reasons text[] := '{}';
begin
  if p_check_in_at is null or p_check_out_at is null or p_check_out_at <= p_check_in_at then
    return jsonb_build_object('error', 'Período inválido');
  end if;

  select lpt.id, lpt.capacity, lpt.is_active,
         lpt.near_capacity_threshold, lpt.near_capacity_message,
         lpt.has_minimum_stay, lpt.minimum_stay_value, lpt.minimum_stay_unit,
         lpt.has_minimum_date, lpt.minimum_date, pr.advance_booking_minutes,
         l.checkout_mode
    into v_lpt_id, v_capacity, v_active,
         v_near_threshold, v_near_message,
         v_has_min_stay, v_min_stay_value, v_min_stay_unit,
         v_has_min_date, v_min_date, v_advance_min,
         v_checkout_mode
  from public.location_parking_type lpt
  join public.location l on l.id = lpt.location_id
  join public.company c on c.id = l.company_id
  join public.company_parking_type cpt on cpt.id = lpt.company_parking_type_id
  join public.parking_type pt on pt.id = cpt.parking_type_id
  left join public.pricing_rule pr on pr.location_parking_type_id = lpt.id
  where c.slug = p_company and l.slug = p_location and pt.code = p_parking_type
    and l.deleted_at is null and l.status = 'active'::entity_status and (l.is_listed or (l.is_draft and public.is_tester()))
    and c.deleted_at is null and c.status = 'active'::entity_status
    and c.onboarding_status = 'active'::onboarding_status
  limit 1;

  if v_lpt_id is null then
    return jsonb_build_object('error',
      format('Tipo de vaga não encontrado: %s / %s / %s', p_company, p_location, p_parking_type));
  end if;

  v_total_minutes := extract(epoch from (p_check_out_at - p_check_in_at)) / 60;
  v_days := greatest(1, ceil(v_total_minutes / (60 * 24))::int);

  select coalesce(max(a.booked_count + coalesce(a.external_booked_count, 0)), 0),
         (count(*) > 0
          and count(*) = count(*) filter (
                where a.reconciled_at is not null
                  and a.reconciled_at >= now() - interval '60 minutes'
                  and a.wl_available is not null)
          and coalesce(bool_or(a.wl_available <= 0), false))
    into v_max_booked, v_wl_sold_out
  from generate_series(p_check_in_at::date, (p_check_out_at - interval '1 microsecond')::date, '1 day') d(date)
  left join public.location_parking_availability a
    on a.location_parking_type_id = v_lpt_id and a.date = d.date::date;

  -- O sinal do WL só vale em unidade de checkout externo.
  v_wl_sold_out := coalesce(v_wl_sold_out, false) and v_checkout_mode = 'external';

  v_remaining := v_capacity - v_max_booked;
  v_sold_out  := ((not v_active) or v_remaining <= 0) or v_wl_sold_out;
  v_near      := v_near_threshold is not null and v_remaining > 0 and v_remaining <= v_near_threshold
                 and not v_wl_sold_out;

  v_min_stay_ok := (not v_has_min_stay)
    or public.min_stay_satisfied(v_min_stay_unit, v_min_stay_value, v_total_minutes, v_days);
  v_min_date_ok := (not v_has_min_date) or v_min_date is null or p_check_in_at::date >= v_min_date;
  v_advance_ok  := v_advance_min is null
    or p_check_in_at >= now() + (v_advance_min || ' minutes')::interval;
  v_past_ok     := not public.check_in_in_past(p_check_in_at);

  if v_sold_out      then v_reasons := array_append(v_reasons, 'sold_out'); end if;
  if not v_min_stay_ok then v_reasons := array_append(v_reasons, 'min_stay'); end if;
  if not v_min_date_ok then v_reasons := array_append(v_reasons, 'min_date'); end if;
  if not v_advance_ok  then v_reasons := array_append(v_reasons, 'advance'); end if;
  if not v_past_ok     then v_reasons := array_append(v_reasons, 'past'); end if;

  v_ok := not v_sold_out and v_min_stay_ok and v_min_date_ok and v_advance_ok and v_past_ok;

  return jsonb_build_object(
    'ok',                  v_ok,
    'capacity',            v_capacity,
    'remaining',           greatest(0, v_remaining),
    'sold_out',            v_sold_out,
    'near_capacity',       v_near,
    'near_capacity_message', v_near_message,
    'min_stay_ok',         v_min_stay_ok,
    'min_stay_value',      v_min_stay_value,
    'min_stay_unit',       v_min_stay_unit,
    'min_date_ok',         v_min_date_ok,
    'minimum_date',        v_min_date,
    'advance_ok',          v_advance_ok,
    'advance_minutes',     v_advance_min,
    'past_ok',             v_past_ok,
    'days',                v_days,
    'reasons',             to_jsonb(v_reasons));
end; $function$;
