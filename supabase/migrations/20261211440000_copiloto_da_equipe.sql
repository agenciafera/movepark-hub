-- Copiloto da equipe na caixa de Conversas (08/12/2026). Ver docs/specs/copiloto-da-equipe.md.
--
-- Um agente de IA (tenant movepark-equipe, no beast-bots) que conversa com o hub_admin sobre UMA
-- conversa de cliente: resume, consulta reservas, cota troca de datas e grava nota interna. O
-- resto (responder o cliente, devolver para a Mia, cancelar, trocar datas, trocar veículo) vira
-- proposta, e só o clique na Edge team-assistant executa, pelas mesmas Edges dos botões da tela.
--
-- Mesmo molde dos assistentes do operador e da Automação: o Hub é a fronteira de confiança e o
-- beast-bots nunca recebe o JWT. Recebe um token mpt_ que vale um turno, para um admin e uma
-- conversa, só na superfície /team do MCP.

-- ── Escopo de plataforma do agente ─────────────────────────────────────────────
insert into public.api_scope (scope, module, description, assignable_to_api_key, is_platform_scope)
values (
  'team:assist', 'assistente',
  'Copiloto da equipe do beast-bots: usa a superfície /team do MCP em nome do admin logado, sobre uma conversa da caixa de Conversas (uso interno).',
  true, true
)
on conflict (scope) do nothing;

-- ── Token do turno (mpt_) ──────────────────────────────────────────────────────
-- Vale 30 minutos, um admin e uma conversa de cliente (thread do beast-bots, texto). Guardado em
-- sha256 e apagado no fim do turno.
create table public.team_assist_session (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  thread_id text not null check (char_length(thread_id) between 1 and 300),
  -- Os códigos das reservas ligadas à conversa no início do turno. A proposta numa reserva fora
  -- desta lista sai com aviso no cartão: é o que denuncia uma ação puxada por texto do cliente.
  booking_codes text[] not null default '{}',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index team_assist_session_profile_idx on public.team_assist_session (profile_id, expires_at);
alter table public.team_assist_session enable row level security;
revoke all on table public.team_assist_session from anon, authenticated;

-- ── Conversa com o copiloto ────────────────────────────────────────────────────
-- Uma por admin e conversa de cliente; "limpar" abre outra (conversation_id novo).
create table public.team_assistant_message (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  thread_id text not null,
  conversation_id uuid not null,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  used_tools text[] not null default '{}',
  action_ids uuid[] not null default '{}',
  error text,
  created_at timestamptz not null default now()
);
create index team_assistant_message_owner_idx
  on public.team_assistant_message (profile_id, thread_id, created_at desc);
alter table public.team_assistant_message enable row level security;
revoke all on table public.team_assistant_message from anon, authenticated;

-- ── Propostas ──────────────────────────────────────────────────────────────────
-- reply e return_to_mia agem na conversa; cancel, change_dates e change_vehicle na reserva.
create table public.team_assistant_action (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  thread_id text not null,
  booking_id uuid references public.booking(id) on delete cascade,
  kind text not null check (kind in ('reply', 'return_to_mia', 'cancel', 'change_dates', 'change_vehicle')),
  params jsonb not null default '{}'::jsonb,
  summary text not null,
  effect_cents integer,
  status text not null default 'proposed'
    check (status in ('proposed', 'executing', 'executed', 'failed', 'dismissed', 'expired')),
  result jsonb,
  error text,
  expires_at timestamptz not null default now() + interval '10 minutes',
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check ((kind in ('reply', 'return_to_mia')) = (booking_id is null))
);
create index team_assistant_action_owner_idx
  on public.team_assistant_action (profile_id, thread_id, created_at desc);
alter table public.team_assistant_action enable row level security;
revoke all on table public.team_assistant_action from anon, authenticated;

-- ── Resolve o token ────────────────────────────────────────────────────────────
-- O papel é recalculado a cada chamada: quem deixou de ser hub_admin perde o acesso na hora.
create or replace function public.team_assist_resolve(p_token_hash text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
  s public.team_assist_session;
  v_role public.user_role;
  v_name text;
  v_email text;
begin
  select * into s from public.team_assist_session
  where token_hash = p_token_hash and expires_at > now();
  if s.id is null then
    return jsonb_build_object('ok', false, 'reason', 'token_invalido');
  end if;

  select p.role,
         coalesce(nullif(trim(p.full_name), ''), nullif(trim(concat_ws(' ', p.first_name, p.last_name)), ''))
    into v_role, v_name
  from public.profiles p where p.id = s.profile_id and p.deleted_at is null;
  if v_role is distinct from 'hub_admin' then
    return jsonb_build_object('ok', false, 'reason', 'sem_papel');
  end if;

  select u.email into v_email from auth.users u where u.id = s.profile_id;

  return jsonb_build_object(
    'ok', true, 'profile_id', s.profile_id, 'thread_id', s.thread_id,
    'booking_codes', to_jsonb(s.booking_codes), 'user_name', v_name, 'email', v_email);
end; $$;
revoke all on function public.team_assist_resolve(text) from public, anon, authenticated;
grant execute on function public.team_assist_resolve(text) to service_role;

-- ── Liga e desliga, teto de uso ────────────────────────────────────────────────
insert into public.app_setting (key, value)
values ('team_assistant', '{"enabled": true, "max_messages_per_user_hour": 60}')
on conflict (key) do nothing;
