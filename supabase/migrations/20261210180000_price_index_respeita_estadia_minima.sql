-- O índice de preço deixa de publicar preço abaixo da estadia mínima.
--
-- `simulate_price` devolve valor para qualquer duração coberta pela tabela. Quando a tabela
-- começa no dia 1 e a vaga exige mínimo maior, o índice publicava uma diária que ninguém
-- consegue reservar. Em 02/12/2026 a Pare Seguro (descoberta, mínimo de 2) aparecia em toda a
-- vitrine como "1 diária a partir de R$ 15,90", na meta description de Guarulhos, no llms.txt
-- e na página "mais barato", tomando o lugar da Aerovalet (R$ 16,90), que é quem vende 1 diária
-- mais barata. A coberta (mínimo de 3) aparecia a R$ 38,90 a diária.
--
-- O `bloco-de-fato.mjs` já contornava isso do lado dele (numa rodada de frescor); esta
-- correção põe a regra na fonte, e todas as superfícies (páginas /precos, "mais barato",
-- calculadora, llms.txt, precos.json) passam a dizer "entrada a partir de N diárias".
--
-- Só muda o lateral do preço. O resto é idêntico a 20261128150000_price_index_frequencia_da_van.sql,
-- e `create or replace` mantém os grants.

create or replace function public.destination_price_index(
  p_days integer[] default array[1, 7, 15, 30],
  p_destination text default null
)
returns jsonb
language plpgsql
stable
set search_path to 'public', 'extensions'
as $function$
declare
  v_days integer[];
  v_result jsonb;
begin
  select array_agg(distinct d order by d) into v_days
  from unnest(coalesce(p_days, array[1, 7, 15, 30])) d
  where d between 1 and 60;

  if v_days is null or cardinality(v_days) > 8 then
    raise exception 'p_days inválido: informe de 1 a 8 durações entre 1 e 60 diárias';
  end if;

  with dest as materialized (
    select d.id, d.slug, d.public_slug, d.code, d.name, d.short_name, d.type, d.city, d.state,
           d.sort_order, d.geog
    from destination d
    where d.is_published
      and (p_destination is null or d.slug = p_destination or d.public_slug = p_destination)
  ),
  unidade as materialized (
    select
      de.id as destination_id,
      c.slug as company_slug, c.name as company_name,
      l.slug as location_slug, l.name as location_name,
      l.public_name as location_public_name,
      case when de.public_slug is not null and l.public_slug is not null
           then '/estacionamentos/' || de.public_slug || '/' || l.public_slug end as public_path,
      l.checkout_mode, l.review_avg, l.review_count,
      l.has_shuttle, l.shuttle_to_terminal_minutes, l.shuttle_frequency_minutes,
      l.photos[1] as photo,
      round(st_distance(l.geog, de.geog))::int as distance_m,
      pt.code as parking_type_code, pt.name as parking_type_name,
      case when lpt.has_minimum_stay and lpt.minimum_stay_unit = 'days'
           then lpt.minimum_stay_value end as min_stay_days,
      -- Data da tabela, não da última conferida. Ver 20261120230000_carimbo_mede_mudanca_nao_batimento.sql.
      (select max(coalesce(pr.mirror_sampled_at, pr.updated_at)) from pricing_rule pr
        where pr.location_parking_type_id = lpt.id) as price_updated_at,
      (select max(coalesce(pr.mirror_verified_at, pr.updated_at)) from pricing_rule pr
        where pr.location_parking_type_id = lpt.id) as price_verified_at
    from dest de
    join location l on l.destination_id = de.id
      and l.is_listed and l.deleted_at is null and l.status = 'active'
    join company c on c.id = l.company_id
      and c.deleted_at is null and c.status = 'active' and c.onboarding_status = 'active'
    join location_parking_type lpt on lpt.location_id = l.id and lpt.is_active
    join company_parking_type cpt on cpt.id = lpt.company_parking_type_id and cpt.is_active
    join parking_type pt on pt.id = cpt.parking_type_id
    where exists (select 1 from pricing_rule pr where pr.location_parking_type_id = lpt.id)
  ),
  precos as materialized (
    select u.destination_id, u.location_name, u.parking_type_code as ptc,
      jsonb_build_object(
        'company_slug', u.company_slug,
        'company_name', u.company_name,
        'location_slug', u.location_slug,
        'location_name', u.location_name,
        'location_public_name', u.location_public_name,
        'public_path', u.public_path,
        'parking_type_code', u.parking_type_code,
        'parking_type_name', u.parking_type_name,
        'checkout_mode', u.checkout_mode,
        'review_avg', u.review_avg,
        'review_count', u.review_count,
        'has_shuttle', u.has_shuttle,
        'shuttle_minutes', u.shuttle_to_terminal_minutes,
        'shuttle_frequency_minutes', u.shuttle_frequency_minutes,
        'distance_m', u.distance_m,
        'min_stay_days', u.min_stay_days,
        'price_updated_at', u.price_updated_at,
        'price_verified_at', u.price_verified_at,
        'photo', u.photo,
        'prices', (
          select jsonb_agg(jsonb_build_object(
            'days', d,
            'total', (s.sim ->> 'price')::numeric,
            'old_total', (s.sim ->> 'old_price')::numeric
          ) order by d)
          from unnest(v_days) d
          cross join lateral (
            -- Abaixo da estadia mínima a vaga não se reserva, então não tem preço. O motor
            -- devolve valor quando a tabela começa no dia 1 (caso da Pare Seguro em GRU), e o
            -- índice publicava "1 diária a R$ 15,90" de uma vaga com mínimo de 2.
            select case when u.min_stay_days is not null and d < u.min_stay_days then null
                        else simulate_price(u.company_slug, u.location_slug, u.parking_type_code, d)
                   end as sim
          ) s
        )
      ) as unit
    from unidade u
  ),
  com_preco as materialized (
    select * from precos p
    where exists (
      select 1 from jsonb_array_elements(p.unit -> 'prices') e
      where e ->> 'total' is not null
    )
  )
  select jsonb_build_object(
    'days', to_jsonb(v_days),
    'destinations', coalesce((
      select jsonb_agg(obj order by sort_order)
      from (
        select de.sort_order, jsonb_build_object(
          'slug', de.slug, 'public_slug', de.public_slug, 'code', de.code, 'name', de.name,
          'short_name', de.short_name, 'type', de.type,
          'city', de.city, 'state', de.state,
          'units', (
            select jsonb_agg(cp.unit order by cp.location_name, cp.ptc)
            from com_preco cp
            where cp.destination_id = de.id
          )
        ) as obj
        from dest de
      ) x
      where obj -> 'units' is not null and obj -> 'units' <> 'null'::jsonb
    ), '[]'::jsonb)
  )
  into v_result;

  return v_result;
end;
$function$;
