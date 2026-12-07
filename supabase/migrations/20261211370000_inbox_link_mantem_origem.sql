-- Vínculo da conversa (07/12/2026): reabrir a conversa não troca a origem de um vínculo vivo.
-- Antes, a pista automática de cada abertura regravava source = 'auto' por cima do que a Mia
-- ou a equipe tinham vinculado. Agora a origem só muda quando a equipe reativa um vínculo desfeito.
-- Spec: docs/specs/chamado-de-atendimento.md.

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
     set deleted_at = null,
         source = case when k.deleted_at is null then k.source else excluded.source end,
         created_by = case when k.deleted_at is null then k.created_by else excluded.created_by end
   where p_source = 'equipe' or k.deleted_at is null
  returning k.id into v_id;

  if v_id is null then
    select id into v_id from public.inbox_thread_link
     where thread_id = p_thread and kind = p_kind and value = v_value and deleted_at is null;
  end if;
  return v_id;
end;
$$;

revoke all on function public.inbox_thread_link_add(text, text, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.inbox_thread_link_add(text, text, text, text, uuid, text) to service_role;
