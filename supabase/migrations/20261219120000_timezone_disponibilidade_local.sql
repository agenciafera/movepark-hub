-- Disponibilidade lida pelo dia LOCAL da unidade, não pelo dia em UTC (19/12/2026).
--
-- O BUG. O Postgres roda em UTC. `check_availability` e `availability_batch` transformavam o
-- período em dias com `p_check_in_at::date` e `(p_check_out_at - interval '1 microsecond')::date`,
-- que usam o fuso da sessão (UTC). O front manda `toISOString()`. Uma entrada em 19/12 às 21:00
-- de Brasília (2026-12-19T21:00:00-03:00) é 2026-12-20T00:00:00Z, então o dia 19/12 era pulado.
-- Na Plenty Park (checkout externo) o white-label dizia `wl_available = 0` em 19/12, mas a ficha
-- olhou só 20, 21 e 22/12 e não marcou esgotado. Toda entrada entre 21:00 e 23:59 de Brasília caía
-- nisso. Na saída o erro era o inverso: saída entre 21:00 e 23:59 incluía o dia seguinte, que o
-- cliente não ocupa. A data mínima (`minimum_date`) era comparada do mesmo jeito.
--
-- O CONSERTO. As duas leituras passam a converter o período no fuso da própria unidade
-- (`location.timezone`, com `America/Sao_Paulo` quando vazio ou inválido):
--   primeiro dia = (p_check_in_at AT TIME ZONE fuso)::date
--   último dia   = ((p_check_out_at - interval '1 microsecond') AT TIME ZONE fuso)::date
-- No `availability_batch` o fuso é o de CADA vaga: os dias são gerados dentro de um lateral por
-- vaga, e a conta do fail-open (dias lidos contra dias do período) segue sendo por vaga.
-- Todo o resto é igual à 20261219100000: fail-open de 60 minutos, sinal do WL só em unidade
-- externa, assinatura, colunas, JSON, SECURITY DEFINER, search_path e GRANTs.
--
-- FOLLOW-UP CONHECIDO: A GRAVAÇÃO SEGUE EM UTC. As funções que consomem e devolvem capacidade
-- (`_create_booking_core`, troca de datas e reprice em 20261204140000, cancelamento, expiração)
-- continuam gerando os dias de `booked_count` com `::date` em UTC, e NÃO foram alteradas aqui de
-- propósito: mudar a chave da gravação sem migrar o histórico de `booked_count` desalinharia as
-- reservas que já existem (a devolução no cancelamento subtrairia de dias diferentes dos que a
-- compra somou). O efeito, por tipo de unidade:
--   - Externa: o sinal é `wl_available`, gravado pela reconciliação com a data local do WL.
--     Ler pelo dia local é o correto e não há divergência. O mesmo vale para o
--     `external_booked_count` das empresas com sync, que também chega com a data local do WL.
--   - Hub: a leitura passa a usar o dia local e a gravação segue em UTC. Só diverge quando a
--     entrada ou a saída cai entre 21:00 e 23:59 de Brasília (nos outros horários o dia local e o
--     dia UTC são o mesmo):
--       · entrada nesse intervalo: a leitura inclui o dia local da entrada, que a gravação não
--         confere. A leitura fica mais rígida, e pode dar esgotado onde a reserva passaria;
--       · saída nesse intervalo: a leitura deixa de olhar o dia UTC seguinte, que a gravação
--         confere. A ficha pode mostrar vaga e a criação da reserva responder "Sem
--         disponibilidade". Não há overbooking: quem decide é a gravação, com lock.
--     Fechar essa diferença pede migrar a gravação e o histórico juntos, em entrega própria.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Fuso da unidade, com proteção contra valor inválido
-- ─────────────────────────────────────────────────────────────────────────────
-- `location.timezone` é texto livre. Um valor que o Postgres não reconhece faria AT TIME ZONE
-- lançar erro e derrubar a ficha inteira. Aqui o valor é provado uma vez; se não servir, vale
-- `America/Sao_Paulo`. Bloco com EXCEPTION em vez de consulta a `pg_timezone_names`, que varre o
-- diretório de fusos a cada chamada.
create or replace function public.availability_tz(p_timezone text)
returns text
language plpgsql
stable
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_tz text := nullif(btrim(coalesce(p_timezone, '')), '');
begin
  if v_tz is null then
    return 'America/Sao_Paulo';
  end if;
  perform now() at time zone v_tz;
  return v_tz;
exception when others then
  return 'America/Sao_Paulo';
end; $function$;

comment on function public.availability_tz(text) is
  'Fuso usado para transformar o período da reserva em dias na leitura de disponibilidade: o da unidade (location.timezone) ou America/Sao_Paulo quando vazio ou não reconhecido pelo Postgres.';

revoke all on function public.availability_tz(text) from public, anon, authenticated;
grant execute on function public.availability_tz(text) to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. availability_batch: dias no fuso de cada vaga
-- ─────────────────────────────────────────────────────────────────────────────
-- `alvo` resolve as vagas visíveis e o fuso de cada uma; os dias saem de um lateral por vaga.
-- A série é de inteiros somados à data (e não de timestamps) para não depender do fuso da sessão.
-- Período vazio ou invertido não gera dia nenhum e a vaga não volta, como antes.
CREATE OR REPLACE FUNCTION public.availability_batch(p_lpt_ids uuid[], p_check_in_at timestamp with time zone, p_check_out_at timestamp with time zone)
 RETURNS TABLE(location_parking_type_id uuid, capacity integer, remaining integer, sold_out boolean, near_capacity boolean, near_capacity_message text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with alvo as (
    select lpt.id as lpt_id, lpt.capacity, lpt.is_active, lpt.near_capacity_threshold, lpt.near_capacity_message,
           l.checkout_mode, public.availability_tz(l.timezone) as tz
    from public.location_parking_type lpt
    join public.location l on l.id = lpt.location_id
    join public.company c on c.id = l.company_id
    where lpt.id = any(p_lpt_ids)
      and l.deleted_at is null and l.status = 'active'::entity_status and (l.is_listed or (l.is_draft and public.is_tester()))
      and c.deleted_at is null and c.status = 'active'::entity_status
      and c.onboarding_status = 'active'::onboarding_status
  ),
  maxbooked as (
    select t.lpt_id, t.capacity, t.is_active, t.near_capacity_threshold, t.near_capacity_message,
           coalesce(max(a.booked_count + coalesce(a.external_booked_count, 0)), 0) as max_booked,
           (t.checkout_mode = 'external'
            and count(*) > 0
            and count(*) = count(*) filter (
                  where a.reconciled_at is not null
                    and a.reconciled_at >= now() - interval '60 minutes'
                    and a.wl_available is not null)
            and coalesce(bool_or(a.wl_available <= 0), false)) as wl_sold_out
    from alvo t
    cross join lateral (
      select (p_check_in_at at time zone t.tz)::date as first_day,
             ((p_check_out_at - interval '1 microsecond') at time zone t.tz)::date as last_day
    ) p
    cross join lateral (
      select p.first_day + n as date from generate_series(0, p.last_day - p.first_day) as n
    ) d
    left join public.location_parking_availability a on a.location_parking_type_id = t.lpt_id and a.date = d.date
    group by t.lpt_id, t.capacity, t.is_active, t.near_capacity_threshold, t.near_capacity_message, t.checkout_mode
  )
  select lpt_id, capacity, greatest(0, capacity - max_booked) as remaining,
    ((not is_active) or (capacity - max_booked) <= 0) or wl_sold_out as sold_out,
    (near_capacity_threshold is not null and (capacity - max_booked) > 0 and (capacity - max_booked) <= near_capacity_threshold
     and not wl_sold_out) as near_capacity,
    near_capacity_message
  from maxbooked;
$function$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. check_availability: dias e data mínima no fuso da unidade
-- ─────────────────────────────────────────────────────────────────────────────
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
  v_tz text; v_first_day date; v_last_day date;
  v_reasons text[] := '{}';
begin
  if p_check_in_at is null or p_check_out_at is null or p_check_out_at <= p_check_in_at then
    return jsonb_build_object('error', 'Período inválido');
  end if;

  select lpt.id, lpt.capacity, lpt.is_active,
         lpt.near_capacity_threshold, lpt.near_capacity_message,
         lpt.has_minimum_stay, lpt.minimum_stay_value, lpt.minimum_stay_unit,
         lpt.has_minimum_date, lpt.minimum_date, pr.advance_booking_minutes,
         l.checkout_mode, l.timezone
    into v_lpt_id, v_capacity, v_active,
         v_near_threshold, v_near_message,
         v_has_min_stay, v_min_stay_value, v_min_stay_unit,
         v_has_min_date, v_min_date, v_advance_min,
         v_checkout_mode, v_tz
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

  -- Dias do período no fuso da unidade (vazio ou inválido vira America/Sao_Paulo).
  v_tz        := public.availability_tz(v_tz);
  v_first_day := (p_check_in_at at time zone v_tz)::date;
  v_last_day  := ((p_check_out_at - interval '1 microsecond') at time zone v_tz)::date;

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
  from generate_series(0, v_last_day - v_first_day) as n
  left join public.location_parking_availability a
    on a.location_parking_type_id = v_lpt_id and a.date = v_first_day + n;

  -- O sinal do WL só vale em unidade de checkout externo.
  v_wl_sold_out := coalesce(v_wl_sold_out, false) and v_checkout_mode = 'external';

  v_remaining := v_capacity - v_max_booked;
  v_sold_out  := ((not v_active) or v_remaining <= 0) or v_wl_sold_out;
  v_near      := v_near_threshold is not null and v_remaining > 0 and v_remaining <= v_near_threshold
                 and not v_wl_sold_out;

  v_min_stay_ok := (not v_has_min_stay)
    or public.min_stay_satisfied(v_min_stay_unit, v_min_stay_value, v_total_minutes, v_days);
  v_min_date_ok := (not v_has_min_date) or v_min_date is null or v_first_day >= v_min_date;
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
