-- Cliente da conversa (07/12/2026). Ver docs/specs/chamado-de-atendimento.md.
--
-- Um chamado real mostrou o buraco: o cliente pediu reembolso, mandou o e-mail e a conversa
-- seguiu sem reserva nenhuma ao lado. As reservas dele eram do site da Garageinn (wl_booking),
-- e a conversa só procurava reserva do Hub pelo telefone. Agora:
--
-- 1. `inbox_thread_link`: o vínculo da conversa com uma reserva (do Hub ou do site), um e-mail
--    ou outro telefone. Fica guardado, então o link existe para sempre. Nasce da equipe (busca
--    na tela), da Mia (quando ela passa a conversa a uma pessoa) ou sozinho (o cliente escreveu
--    o e-mail ou o código da reserva). Desfazer é soft delete, e o automático não refaz o que a
--    equipe desfez.
-- 2. `inbox_thread_customer`: as reservas da conversa, pelo telefone dela e pelos vínculos.
-- 3. `inbox_customer_search`: a busca geral do popup (telefone, e-mail, código, nome), no Hub e
--    no site, agrupada por cliente.
-- Tudo só para service_role: quem chama é a Edge mia-inbox (hub_admin) ou a support-handoff.
-- A exceção é `inbox_phone10`, função pura de texto que entra em índice de `wl_booking`: ela fica
-- executável por todos, porque quem grava reserva do site precisa avaliar o índice.

create or replace function public.inbox_phone10(p text)
returns text
language sql
immutable
parallel safe
set search_path = pg_catalog
as $$ select right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 10) $$;

-- Busca por telefone e por e-mail exato nas 155 mil reservas do site, sem varrer a tabela.
create index if not exists wl_booking_phone10_idx on public.wl_booking (public.inbox_phone10(customer_phone));
create index if not exists wl_booking_email_lower_idx on public.wl_booking (lower(customer_email));

create table public.inbox_thread_link (
  id uuid primary key default gen_random_uuid(),
  thread_id text not null,
  kind text not null check (kind in ('reserva', 'email', 'telefone')),
  value text not null,
  booking_id uuid references public.booking (id) on delete cascade,
  wl_booking_id uuid references public.wl_booking (id) on delete cascade,
  source text not null check (source in ('equipe', 'mia', 'auto')),
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (thread_id, kind, value),
  constraint inbox_thread_link_reserva_resolvida check (
    kind <> 'reserva' or num_nonnulls(booking_id, wl_booking_id) = 1
  )
);
create index inbox_thread_link_thread_idx on public.inbox_thread_link (thread_id) where deleted_at is null;
create trigger inbox_thread_link_set_updated_at before update on public.inbox_thread_link
  for each row execute function public.set_updated_at();

alter table public.inbox_thread_link enable row level security;
revoke all on table public.inbox_thread_link from public, anon, authenticated;
grant all on table public.inbox_thread_link to service_role;

/*
  Linhas de reserva no formato que a conversa usa, do Hub e do site juntos.
  `tipo` diz de onde veio: a reserva do site só se vê e se abre (o dinheiro e as ações dela
  vivem no site do parceiro); a do Hub tem as ações da conversa.
*/
create or replace function public.inbox_booking_rows(
  p_phones text[] default '{}',
  p_emails text[] default '{}',
  p_booking_ids uuid[] default '{}',
  p_wl_ids uuid[] default '{}',
  p_name text default null,
  p_limit int default 20
)
returns table (
  tipo text, id uuid, code text, status text, check_in_at timestamptz, check_out_at timestamptz,
  fare_tier text, location_name text, company_name text, customer_name text,
  customer_email text, customer_phone text, open_tickets int, criada_em timestamptz,
  por_telefone boolean, por_email boolean, por_vinculo boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  (
    select 'hub', b.id, b.code, b.status::text, b.check_in_at, b.check_out_at, b.fare_tier::text,
           l.name, c.name, b.customer_name, coalesce(b.customer_email, u.email), b.customer_phone,
           (select count(*)::int from public.support_ticket t where t.booking_id = b.id and t.status = 'open'),
           b.created_at,
           (public.inbox_phone10(b.customer_phone) = any (p_phones) or public.inbox_phone10(u.phone) = any (p_phones)),
           (lower(b.customer_email) = any (p_emails) or lower(u.email) = any (p_emails)),
           b.id = any (p_booking_ids)
      from public.booking b
      join public.location l on l.id = b.location_id
      join public.company c on c.id = l.company_id
      left join auth.users u on u.id = b.profile_id
     where b.deleted_at is null
       and (public.inbox_phone10(b.customer_phone) = any (p_phones)
            or public.inbox_phone10(u.phone) = any (p_phones)
            or lower(b.customer_email) = any (p_emails)
            or lower(u.email) = any (p_emails)
            or b.id = any (p_booking_ids)
            or (length(coalesce(p_name, '')) >= 3 and b.customer_name ilike '%' || p_name || '%'))
     order by b.created_at desc
     limit p_limit
  )
  union all
  (
    select 'site', w.id, w.wl_order_number, w.status, w.check_in_at, w.check_out_at, null,
           l.name, c.name, w.customer_name, w.customer_email, w.customer_phone,
           0, coalesce(w.wl_created_at, w.created_at),
           public.inbox_phone10(w.customer_phone) = any (p_phones),
           lower(w.customer_email) = any (p_emails),
           w.id = any (p_wl_ids)
      from public.wl_booking w
      join public.company c on c.id = w.company_id
      left join public.location l on l.id = w.location_id
     where not coalesce(w.is_duplicate, false)
       and (public.inbox_phone10(w.customer_phone) = any (p_phones)
            or lower(w.customer_email) = any (p_emails)
            or w.id = any (p_wl_ids)
            or (length(coalesce(p_name, '')) >= 3 and w.customer_name ilike '%' || p_name || '%'))
     order by coalesce(w.wl_created_at, w.created_at) desc
     limit p_limit
  );
$$;

/*
  As reservas da conversa e os vínculos dela. O telefone da conversa vem do beast-bots com DDI
  (5519997430240); a reserva guarda como o cliente digitou. Casa pelos últimos 10 dígitos.
*/
create or replace function public.inbox_thread_customer(p_thread text, p_phone text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_links jsonb;
  v_phones text[];
  v_emails text[];
  v_ids uuid[];
  v_wl uuid[];
  v_reservas jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', k.id, 'kind', k.kind, 'value', k.value, 'source', k.source,
           'created_at', k.created_at,
           'code', coalesce(b.code, w.wl_order_number)
         ) order by k.created_at), '[]'::jsonb),
         coalesce(array_agg(k.value) filter (where k.kind = 'telefone'), '{}'),
         coalesce(array_agg(lower(k.value)) filter (where k.kind = 'email'), '{}'),
         coalesce(array_agg(k.booking_id) filter (where k.booking_id is not null), '{}'),
         coalesce(array_agg(k.wl_booking_id) filter (where k.wl_booking_id is not null), '{}')
    into v_links, v_phones, v_emails, v_ids, v_wl
    from public.inbox_thread_link k
    left join public.booking b on b.id = k.booking_id
    left join public.wl_booking w on w.id = k.wl_booking_id
   where k.thread_id = p_thread and k.deleted_at is null;

  if length(public.inbox_phone10(p_phone)) = 10 then
    v_phones := v_phones || public.inbox_phone10(p_phone);
  end if;

  select coalesce(jsonb_agg(to_jsonb(r) order by r.check_in_at desc nulls last), '[]'::jsonb)
    into v_reservas
    from public.inbox_booking_rows(v_phones, v_emails, v_ids, v_wl, null, 15) r;

  return jsonb_build_object('vinculos', v_links, 'reservas', v_reservas);
end;
$$;

/*
  Busca geral do popup. Lê a consulta e decide o que ela é: código do Hub (MP-XXXXXX), número
  do pedido do site (AAMMDD-NNNN), e-mail, telefone (8 dígitos ou mais) ou nome. Devolve os
  clientes achados, agrupados por e-mail (ou telefone, quando não há e-mail), com as reservas.
*/
create or replace function public.inbox_customer_search(p_query text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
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
    v_phones := array[right(d, 10)];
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
$$;

/*
  Cria (ou refaz) um vínculo. `reserva` aceita o código do Hub (MP-XXXXXX), o id de uma reserva
  do site (é o que a busca da tela manda) ou o número do pedido do site. O número do pedido se
  repete entre empresas (cada site tem a sua numeração): só vale quando sobra uma reserva, de
  preferência a do telefone da conversa. Devolve null quando não acha ou fica em dúvida, para a
  Mia e a busca automática não guardarem lixo. O automático e a Mia não refazem um vínculo que a
  equipe desfez: só a equipe refaz.
*/
create or replace function public.inbox_thread_link_add(
  p_thread text, p_kind text, p_value text, p_source text, p_actor uuid default null,
  p_phone text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_value text := btrim(coalesce(p_value, ''));
  v_booking uuid;
  v_wl uuid;
  v_wl_ids uuid[];
  v_id uuid;
begin
  if coalesce(btrim(p_thread), '') = '' or p_kind not in ('reserva', 'email', 'telefone')
     or p_source not in ('equipe', 'mia', 'auto') then
    raise exception 'Vínculo inválido.' using errcode = '22023';
  end if;

  if p_kind = 'reserva' then
    if v_value ~* '^mp-?[a-z0-9]{6}$' then
      v_value := 'MP-' || upper(right(v_value, 6));
      select id into v_booking from public.booking where code = v_value and deleted_at is null;
    elsif v_value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      select id into v_wl from public.wl_booking where id = v_value::uuid;
    else
      select array_agg(id) into v_wl_ids from public.wl_booking
       where wl_order_number = v_value and not coalesce(is_duplicate, false);
      if cardinality(v_wl_ids) > 1 and length(public.inbox_phone10(p_phone)) = 10 then
        select array_agg(id) into v_wl_ids from public.wl_booking
         where id = any (v_wl_ids) and public.inbox_phone10(customer_phone) = public.inbox_phone10(p_phone);
      end if;
      if cardinality(v_wl_ids) = 1 then
        v_wl := v_wl_ids[1];
      end if;
    end if;
    if v_booking is null and v_wl is null then
      return null;
    end if;
    -- A chave da reserva do site é o id: o número do pedido não é único.
    if v_wl is not null then
      v_value := v_wl::text;
    end if;
  elsif p_kind = 'email' then
    v_value := lower(v_value);
    if v_value !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      return null;
    end if;
  else
    v_value := public.inbox_phone10(v_value);
    if length(v_value) < 10 then
      return null;
    end if;
  end if;

  insert into public.inbox_thread_link as k
         (thread_id, kind, value, booking_id, wl_booking_id, source, created_by)
  values (p_thread, p_kind, v_value, v_booking, v_wl, p_source, p_actor)
  on conflict (thread_id, kind, value) do update
     set deleted_at = null, source = excluded.source, created_by = excluded.created_by
   where p_source = 'equipe' or k.deleted_at is null
  returning k.id into v_id;

  if v_id is null then
    select id into v_id from public.inbox_thread_link
     where thread_id = p_thread and kind = p_kind and value = v_value and deleted_at is null;
  end if;
  return v_id;
end;
$$;

create or replace function public.inbox_thread_link_remove(p_thread text, p_id uuid)
returns boolean
language sql
security definer
set search_path = public, pg_temp
as $$
  with x as (
    update public.inbox_thread_link set deleted_at = now()
     where id = p_id and thread_id = p_thread and deleted_at is null
    returning 1
  )
  select exists (select 1 from x);
$$;

revoke all on function public.inbox_booking_rows(text[], text[], uuid[], uuid[], text, int) from public, anon, authenticated;
revoke all on function public.inbox_thread_customer(text, text) from public, anon, authenticated;
revoke all on function public.inbox_customer_search(text) from public, anon, authenticated;
revoke all on function public.inbox_thread_link_add(text, text, text, text, uuid, text) from public, anon, authenticated;
revoke all on function public.inbox_thread_link_remove(text, uuid) from public, anon, authenticated;
grant execute on function public.inbox_booking_rows(text[], text[], uuid[], uuid[], text, int) to service_role;
grant execute on function public.inbox_thread_customer(text, text) to service_role;
grant execute on function public.inbox_customer_search(text) to service_role;
grant execute on function public.inbox_thread_link_add(text, text, text, text, uuid, text) to service_role;
grant execute on function public.inbox_thread_link_remove(text, uuid) to service_role;
