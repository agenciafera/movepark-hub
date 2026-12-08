-- Telefone com e sem o nono dígito é o mesmo cliente (08/12/2026).
--
-- O WhatsApp entrega alguns números antigos sem o 9 (`553183468838`), e a reserva do mesmo
-- cliente está gravada com ele (`(31) 98346-8838`). A chave antiga (`inbox_phone10`, os 10 últimos
-- dígitos) virava `3183468838` de um lado e `1983468838` do outro: a conversa abria sem reserva
-- nenhuma e a equipe só achava o cliente digitando o número na busca.
--
-- A chave nova é DDD + os 8 últimos dígitos, a mesma de `marketing_phone_match_key`. Celular e
-- fixo não colidem: depois do 9, celular começa com 6 a 9, e fixo começa com 2 a 5. Número de fora
-- do Brasil segue com os 10 últimos dígitos, como antes.
--
-- A função entra no índice `wl_booking_phone10_idx`: trocar o corpo de função imutável deixa o
-- índice velho, então ele é refeito aqui. Nenhum vínculo de telefone estava gravado
-- (`inbox_thread_link.kind = 'telefone'`), então não há valor antigo a converter.

drop index if exists public.wl_booking_phone10_idx;

create or replace function public.inbox_phone10(p text)
returns text
language sql
immutable
parallel safe
set search_path = pg_catalog
as $$
  select case
           when r ~ '^[0-9]{10,11}$' then left(r, 2) || right(r, 8)
           else right(d, 10)
         end
    from (
      select d, case when d ~ '^55[0-9]{10,11}$' then substr(d, 3) else d end as r
        from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') as d) a
    ) b
$$;

create index wl_booking_phone10_idx on public.wl_booking (public.inbox_phone10(customer_phone));

-- A busca do popup cortava os 10 últimos dígitos à mão; agora usa a mesma chave.
create or replace function public.inbox_customer_search(p_query text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  q text := btrim(coalesce(p_query, ''));
  d text := regexp_replace(q, '\D', '', 'g');
  v_ids uuid[] := '{}';
  v_wl uuid[] := '{}';
  v_phones text[] := '{}';
  v_emails text[] := '{}';
  v_name text;
begin
  if length(q) < 3 then
    return '[]'::jsonb;
  end if;

  if q ~* '^mp-?[a-z0-9]{6}$' then
    select coalesce(array_agg(id), '{}') into v_ids from public.booking
     where code = 'MP-' || upper(right(q, 6)) and deleted_at is null;
  elsif q ~ '^\d{6}-\d{3,5}$' then
    select coalesce(array_agg(id), '{}') into v_wl from public.wl_booking where wl_order_number = q;
  elsif position('@' in q) > 0 then
    v_emails := array[lower(q)];
  elsif q !~ '[A-Za-z]' and length(d) >= 8 then
    v_phones := array[public.inbox_phone10(d)];
  else
    v_name := q;
  end if;

  return coalesce((
    select jsonb_agg(g order by g->>'ultima' desc)
      from (
        select jsonb_build_object(
                 'nome', (array_agg(r.customer_name order by r.criada_em desc))[1],
                 'email', (array_agg(r.customer_email order by r.criada_em desc) filter (where r.customer_email is not null))[1],
                 'telefone', (array_agg(r.customer_phone order by r.criada_em desc) filter (where r.customer_phone is not null))[1],
                 'total', count(*),
                 'ultima', max(r.criada_em),
                 'reservas', (jsonb_agg(to_jsonb(r) order by r.criada_em desc))
               ) as g
          from public.inbox_booking_rows(v_phones, v_emails, v_ids, v_wl, v_name, 40) r
         group by coalesce(lower(r.customer_email), public.inbox_phone10(r.customer_phone), r.customer_name)
         order by max(r.criada_em) desc
         limit 10
      ) x
  ), '[]'::jsonb);
end;
$function$;

-- O selo de suporte prioritário na lista comparava os dígitos crus: o mesmo furo do nono dígito.
-- A chave do mapa continua sendo os dígitos que a lista mandou, que é como a Edge procura.
create or replace function public.booking_priority_for_phones(p_phones text[])
returns jsonb
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  with sla as (
    select coalesce((select nullif(trim(value), '')::int from public.app_setting where key = 'priority_support_sla_minutes'), 15) as minutos
  ),
  alvo as (
    select distinct regexp_replace(p, '\D', '', 'g') as digits, public.inbox_phone10(p) as chave
      from unnest(coalesce(p_phones, '{}')) p
     where regexp_replace(p, '\D', '', 'g') <> ''
  ),
  reservas as (
    select b.code, b.fare_tier, b.check_out_at,
           public.inbox_phone10(b.customer_phone) as k1,
           public.inbox_phone10(u.phone) as k2
      from public.booking b
      left join auth.users u on u.id = b.profile_id
     where b.deleted_at is null
       and b.status in ('confirmed', 'checked_in')
       and b.check_out_at >= now() - interval '1 day'
       and coalesce((b.fare_benefits ->> 'priority_support')::boolean, false)
  ),
  casadas as (
    select distinct on (a.digits) a.digits, r.code, r.fare_tier
      from alvo a
      join reservas r on length(a.chave) = 10 and (r.k1 = a.chave or r.k2 = a.chave)
     order by a.digits, r.check_out_at desc
  )
  select coalesce(jsonb_object_agg(c.digits, jsonb_build_object(
           'tier', c.fare_tier, 'reserva', c.code, 'sla_minutos', (select minutos from sla))), '{}'::jsonb)
    from casadas c;
$function$;
