-- Troca de atendente vira nota sozinha (16/12/2026, pedido do Peu).
--
-- A equipe vinha escrevendo à mão "Diego assumiu" na conversa. O servidor já sabe quem atendeu por
-- último, então quem escreve para o cliente (ou assume) sendo outra pessoa ganha a nota
-- "<nome> assumiu o atendimento" sem ninguém digitar.
--
-- O último atendente de cada conversa mora aqui (`inbox_thread_attendant`), e não no beast-bots,
-- porque a nota também mora aqui e as duas coisas precisam mudar na mesma transação: com dois
-- envios ao mesmo tempo, a trava da linha garante uma nota só.
--
-- A chave do atendente é texto: o uid de quem está logado ou "api_key:<id>" quando um agente de IA
-- retoma a conversa pelo MCP do Manager.
-- Spec: docs/specs/chamado-de-atendimento.md.

alter table public.inbox_note
  add column kind text not null default 'manual' check (kind in ('manual', 'assumiu'));

comment on column public.inbox_note.kind is
  'manual: escrita pela equipe ou por agente. assumiu: gravada pelo servidor na troca de atendente; ninguém apaga.';

create table public.inbox_thread_attendant (
  thread_id text primary key check (btrim(thread_id) <> ''),
  attendant_key text not null check (btrim(attendant_key) <> ''),
  attendant_label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger inbox_thread_attendant_set_updated_at before update on public.inbox_thread_attendant
  for each row execute function public.set_updated_at();

alter table public.inbox_thread_attendant enable row level security;
revoke all on table public.inbox_thread_attendant from public, anon, authenticated;
grant all on table public.inbox_thread_attendant to service_role;

-- A lista de notas passa a dizer o tipo, para a tela desenhar a automática como marco e não como nota.
create or replace function public.inbox_notes(p_thread text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', n.id, 'texto', n.body, 'autor', n.author_label, 'autor_id', n.author_id, 'em', n.created_at,
    'tipo', n.kind
  ) order by n.created_at), '[]'::jsonb)
  from public.inbox_note n
  where n.thread_id = p_thread and n.deleted_at is null;
$$;

-- Registra quem está atendendo. Se for outra pessoa (ou a primeira), grava a nota e a devolve;
-- se for a mesma, devolve null. A nota automática nasce sem `author_id`: ninguém a apaga.
create or replace function public.inbox_attend(p_thread text, p_actor_key text, p_actor_label text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_label text := coalesce(nullif(btrim(p_actor_label), ''), 'Equipe');
  v_anterior text;
  v public.inbox_note;
begin
  if coalesce(btrim(p_thread), '') = '' or coalesce(btrim(p_actor_key), '') = '' then
    raise exception 'Faltou a conversa ou o atendente.' using errcode = '22023';
  end if;

  -- Garante a linha e trava: dois envios simultâneos entram um de cada vez.
  insert into public.inbox_thread_attendant (thread_id, attendant_key, attendant_label)
  values (p_thread, p_actor_key, v_label)
  on conflict (thread_id) do nothing;

  if found then
    v_anterior := null;
  else
    select attendant_key into v_anterior
      from public.inbox_thread_attendant where thread_id = p_thread for update;
    if v_anterior = p_actor_key then
      return null;
    end if;
    update public.inbox_thread_attendant
       set attendant_key = p_actor_key, attendant_label = v_label
     where thread_id = p_thread;
  end if;

  insert into public.inbox_note (thread_id, body, author_id, author_label, kind)
  values (p_thread, v_label || ' assumiu o atendimento', null, v_label, 'assumiu')
  returning * into v;
  return jsonb_build_object('id', v.id, 'texto', v.body, 'autor', v.author_label, 'autor_id', v.author_id,
    'em', v.created_at, 'tipo', v.kind);
end;
$$;

-- Conversa que já estava assumida antes desta migration: ao abrir, a tela informa quem o beast-bots
-- tem como atendente, e isso entra aqui sem nota. Só vale quando ainda não há registro.
create or replace function public.inbox_attend_seed(p_thread text, p_actor_key text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  insert into public.inbox_thread_attendant (thread_id, attendant_key)
  select p_thread, p_actor_key
   where coalesce(btrim(p_thread), '') <> '' and coalesce(btrim(p_actor_key), '') <> ''
  on conflict (thread_id) do nothing;
$$;

-- A conversa voltou para a Mia: o próximo atendimento humano é um atendimento novo e ganha nota,
-- mesmo que seja da mesma pessoa.
create or replace function public.inbox_attend_clear(p_thread text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  delete from public.inbox_thread_attendant where thread_id = p_thread;
$$;

revoke all on function public.inbox_attend(text, text, text) from public, anon, authenticated;
revoke all on function public.inbox_attend_seed(text, text) from public, anon, authenticated;
revoke all on function public.inbox_attend_clear(text) from public, anon, authenticated;
grant execute on function public.inbox_attend(text, text, text) to service_role;
grant execute on function public.inbox_attend_seed(text, text) to service_role;
grant execute on function public.inbox_attend_clear(text) to service_role;
