-- Nota interna na conversa (08/12/2026, pedido do Kallef, no modelo do Chatwoot).
--
-- A equipe anota no meio da conversa o que aconteceu e o que foi decidido, em forma de mensagem.
-- A nota NUNCA vai ao cliente nem à Mia: ela mora no Hub, e a conversa (com o que o cliente lê)
-- mora no banco do beast-bots. A tela junta as duas pela hora.
--
-- Quem escreve: a equipe pela tela (Edge mia-inbox, hub_admin) ou um agente pela tool
-- `inbox_add_note` do MCP do Manager (escopo `inbox:notes`). O nome de quem escreveu é gravado na
-- hora, para a nota não mudar de autor se o perfil mudar de nome. Apagar é soft delete, e só o
-- autor apaga a própria nota. Tudo só para service_role, como os vínculos da conversa.
-- Spec: docs/specs/chamado-de-atendimento.md.

create table public.inbox_note (
  id uuid primary key default gen_random_uuid(),
  thread_id text not null check (btrim(thread_id) <> ''),
  body text not null check (char_length(btrim(body)) between 1 and 4000),
  author_id uuid,
  author_label text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid
);

create index inbox_note_thread_idx on public.inbox_note (thread_id, created_at) where deleted_at is null;
create trigger inbox_note_set_updated_at before update on public.inbox_note
  for each row execute function public.set_updated_at();

alter table public.inbox_note enable row level security;
revoke all on table public.inbox_note from public, anon, authenticated;
grant all on table public.inbox_note to service_role;

create or replace function public.inbox_notes(p_thread text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', n.id, 'texto', n.body, 'autor', n.author_label, 'autor_id', n.author_id, 'em', n.created_at
  ) order by n.created_at), '[]'::jsonb)
  from public.inbox_note n
  where n.thread_id = p_thread and n.deleted_at is null;
$$;

create or replace function public.inbox_note_add(p_thread text, p_body text, p_actor uuid, p_actor_label text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v public.inbox_note;
begin
  if coalesce(btrim(p_thread), '') = '' then
    raise exception 'Faltou a conversa.' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 4000 then
    raise exception 'A nota precisa ter de 1 a 4000 caracteres.' using errcode = '22023';
  end if;
  insert into public.inbox_note (thread_id, body, author_id, author_label)
  values (p_thread, btrim(p_body), p_actor, coalesce(nullif(btrim(p_actor_label), ''), 'Equipe'))
  returning * into v;
  return jsonb_build_object('id', v.id, 'texto', v.body, 'autor', v.author_label, 'autor_id', v.author_id, 'em', v.created_at);
end;
$$;

-- Só o autor apaga a própria nota. Devolve false se a nota não existe, já foi apagada ou é de outro.
create or replace function public.inbox_note_remove(p_thread text, p_id uuid, p_actor uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.inbox_note
     set deleted_at = now(), deleted_by = p_actor
   where id = p_id and thread_id = p_thread and deleted_at is null
     and author_id is not distinct from p_actor and p_actor is not null;
  return found;
end;
$$;

revoke all on function public.inbox_notes(text) from public, anon, authenticated;
revoke all on function public.inbox_note_add(text, text, uuid, text) from public, anon, authenticated;
revoke all on function public.inbox_note_remove(text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.inbox_notes(text) to service_role;
grant execute on function public.inbox_note_add(text, text, uuid, text) to service_role;
grant execute on function public.inbox_note_remove(text, uuid, uuid) to service_role;

-- Escopo da tool do MCP do Manager (ADR-012). Plataforma: a conversa é de cliente de qualquer
-- empresa. Escreve só no Hub e nada chega ao cliente, mas nenhuma chave nasce com ele.
insert into public.api_scope (scope, module, description, assignable_to_api_key, is_platform_scope) values
  ('inbox:notes', 'inbox',
   'Ler e escrever notas internas nas conversas da caixa de Conversas. A nota fica só para a equipe da Movepark e nunca chega ao cliente.',
   true, true)
on conflict (scope) do update set
  module = excluded.module,
  description = excluded.description,
  assignable_to_api_key = excluded.assignable_to_api_key,
  is_platform_scope = excluded.is_platform_scope;
