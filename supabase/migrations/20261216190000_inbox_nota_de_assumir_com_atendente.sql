-- A nota de "assumiu o atendimento" mostra quem é o atendente (16/12/2026, pedido do Peu).
--
-- A tela desenha a troca como um cartão com a foto de quem assumiu, o e-mail e de quem a conversa
-- veio. Para isso a nota guarda o uid do atendente (`attendant_id`, separado de `author_id` para
-- ela continuar sem dono e ninguém apagar) e o nome de quem atendia antes (`previous_label`,
-- gravado na hora, como o `author_label`). A foto e o e-mail são lidos na consulta: e-mail mora
-- no auth.users (ADR-006) e só sai por esta RPC, que é só de service_role.
-- Spec: docs/specs/chamado-de-atendimento.md.

alter table public.inbox_note
  add column attendant_id uuid,
  add column previous_label text;

create or replace function public.inbox_notes(p_thread text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', n.id, 'texto', n.body, 'autor', n.author_label, 'autor_id', n.author_id, 'em', n.created_at,
      'tipo', n.kind
    ) || case when n.kind = 'assumiu' then jsonb_build_object('atendente', jsonb_build_object(
      'id', n.attendant_id,
      'nome', n.author_label,
      'foto', p.avatar_url,
      'email', u.email,
      'anterior', n.previous_label
    )) else '{}'::jsonb end
  order by n.created_at), '[]'::jsonb)
  from public.inbox_note n
  left join public.profiles p on p.id = n.attendant_id
  left join auth.users u on u.id = n.attendant_id
  where n.thread_id = p_thread and n.deleted_at is null;
$$;

create or replace function public.inbox_attend(p_thread text, p_actor_key text, p_actor_label text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_label text := coalesce(nullif(btrim(p_actor_label), ''), 'Equipe');
  v_uuid constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_anterior text;
  v_anterior_label text;
  v public.inbox_note;
begin
  if coalesce(btrim(p_thread), '') = '' or coalesce(btrim(p_actor_key), '') = '' then
    raise exception 'Faltou a conversa ou o atendente.' using errcode = '22023';
  end if;

  -- Garante a linha e trava: dois envios simultâneos entram um de cada vez.
  insert into public.inbox_thread_attendant (thread_id, attendant_key, attendant_label)
  values (p_thread, p_actor_key, v_label)
  on conflict (thread_id) do nothing;

  if not found then
    select attendant_key, attendant_label into v_anterior, v_anterior_label
      from public.inbox_thread_attendant where thread_id = p_thread for update;
    if v_anterior = p_actor_key then
      return null;
    end if;
    -- Atendente semeado ao abrir a conversa vem sem nome: busca no perfil.
    if v_anterior_label is null and v_anterior ~ v_uuid then
      select nullif(btrim(coalesce(nullif(btrim(full_name), ''), first_name, '')), '') into v_anterior_label
        from public.profiles where id = v_anterior::uuid;
    end if;
    update public.inbox_thread_attendant
       set attendant_key = p_actor_key, attendant_label = v_label
     where thread_id = p_thread;
  end if;

  insert into public.inbox_note (thread_id, body, author_id, author_label, kind, attendant_id, previous_label)
  values (p_thread, v_label || ' assumiu o atendimento', null, v_label, 'assumiu',
    case when p_actor_key ~ v_uuid then p_actor_key::uuid end, v_anterior_label)
  returning * into v;
  return jsonb_build_object('id', v.id, 'texto', v.body, 'autor', v.author_label, 'autor_id', v.author_id,
    'em', v.created_at, 'tipo', v.kind);
end;
$$;

revoke all on function public.inbox_notes(text) from public, anon, authenticated;
revoke all on function public.inbox_attend(text, text, text) from public, anon, authenticated;
grant execute on function public.inbox_notes(text) to service_role;
grant execute on function public.inbox_attend(text, text, text) to service_role;
