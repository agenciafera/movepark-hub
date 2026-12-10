-- ============================================================================
-- Migration: Business Prospects (Prospecção B2B)
-- Criada em: 2026-12-09
--
-- Integra leads de prospecção de estacionamentos parceiros ao módulo
-- "Parceiros" do Manager, em área separada das solicitações de cadastro
-- (company_onboarding) e dos lotes mapeados (prospect_location).
--
-- Esta estrutura guarda dados coletados pela prospecção B2B — incluindo
-- nome de sócio e fontes de CNPJ de cadastro público — e são para uso
-- **exclusivamente interno** (hub_admin / manager).
-- ============================================================================

-- ── 1. Enum de status comercial ──────────────────────────────────────────
create type public.prospect_status as enum (
  'novo',
  'contatado',
  'em_negociacao',
  'ganho',
  'perdido'
);

comment on type public.prospect_status is
  'Status comercial do lead de prospecção B2B. Novo: ainda não contatado; '
  'Contatado: primeira abordagem feita; Em negociação: negociando proposta; '
  'Ganho: virou parceiro (ligado a company via converted_company_id); '
  'Perdido: recusou ou não deu sequência.';

-- ── 2. Tabela de leads B2B ───────────────────────────────────────────────
create table public.business_prospect (
  id uuid primary key default gen_random_uuid(),

  -- Empresa
  nome_fantasia text not null,
  razao_social text,
  cnpj text not null,
  situacao_cadastral text,
  data_abertura date,

  -- Localização e destino
  aeroporto text not null,  -- tag/slug de destino ou texto livre
  destination_id uuid references public.destination (id) on delete set null,
  endereco text,
  endereco_no_cnpj text,
  endereco_cnpj_bate boolean,

  -- Contato
  whatsapp_comercial text,
  tel_cnpj text,
  tel_cnpj_difere_do_site boolean,
  email text,

  -- Sócio / decisor
  socio_admin text,
  linkedin_socio text,
  outras_empresas_socio text,
  candidato_contato_direto_decisor boolean,

  -- Marketing / prospecção
  site text,
  nota_google text,
  mensagem_sugerida text,
  ja_mapeado_antes boolean,

  -- Procedência e fontes
  fontes text,  -- URLs e referências de onde vieram os dados
  observacoes text,

  -- Status comercial
  status public.prospect_status not null default 'novo',

  -- Ligação opcional com prospect_location (vitrine)
  prospect_location_id uuid references public.prospect_location (id) on delete set null,

  -- Conversão em parceiro
  converted_company_id uuid references public.company (id) on delete set null,
  converted_at timestamptz,

  -- Auditoria
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,

  -- Constraints
  constraint business_prospect_cnpj_key unique (cnpj),
  constraint business_prospect_converted_pair_check
    check (converted_company_id is null or converted_at is not null)
);

comment on table public.business_prospect is
  'Leads de prospecção B2B de estacionamentos parceiros. Dados coletados pela '
  'prospecção, incluindo nome de sócio e fontes de CNPJ, são para uso exclusivamente '
  'interno (hub_admin / manager). Nunca expostos publicamente. Separado de company_onboarding '
  '(solicitações de cadastro do próprio parceiro) e prospect_location (vitrine).';

comment on column public.business_prospect.cnpj is
  'CNPJ do estacionamento. Unique para evitar duplicatas. Pode ser formatado ou limpo.';

comment on column public.business_prospect.fontes is
  'URLs e referências de onde os dados foram coletados (CNPJ, Google Maps, site, etc).';

comment on column public.business_prospect.mensagem_sugerida is
  'Primeira mensagem de abordagem sugerida pela prospecção. Inclui personalização com '
  'nome do sócio, comodidades e posicionamento.';

comment on column public.business_prospect.prospect_location_id is
  'Ligação opcional com prospect_location quando o estacionamento já estiver na vitrine. '
  'Permite cruzar lead comercial com presença no site.';

comment on column public.business_prospect.converted_company_id is
  'Company criada a partir deste lead quando ele virou parceiro. Gravada aqui para '
  'não engordar company. Permite medir taxa de conversão da prospecção.';

-- ── 3. Tabela de apontamentos comerciais ────────────────────────────────
create table public.business_prospect_note (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references public.business_prospect (id) on delete cascade,

  content text not null,
  author_id uuid not null references auth.users (id) on delete restrict,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.business_prospect_note is
  'Apontamentos do time comercial sobre o lead: contatos feitos, objeções, '
  'próximos passos. Auditado por autor e data.';

create index business_prospect_note_prospect_idx
  on public.business_prospect_note (prospect_id, created_at desc);

-- ── 4. Triggers de updated_at ───────────────────────────────────────────
create trigger business_prospect_set_updated_at
  before update on public.business_prospect
  for each row execute function public.set_updated_at();

create trigger business_prospect_note_set_updated_at
  before update on public.business_prospect_note
  for each row execute function public.set_updated_at();

-- ── 5. Índices ──────────────────────────────────────────────────────────
create index business_prospect_destination_idx
  on public.business_prospect (destination_id)
  where destination_id is not null;

create index business_prospect_status_idx
  on public.business_prospect (status);

create index business_prospect_aeroporto_idx
  on public.business_prospect (lower(aeroporto));

create index business_prospect_converted_idx
  on public.business_prospect (converted_company_id)
  where converted_company_id is not null;

-- ── 6. RLS (somente interno: hub_admin / manager) ───────────────────────
alter table public.business_prospect enable row level security;
alter table public.business_prospect_note enable row level security;

-- Acesso exclusivo de hub_admin. Não existe papel de parceiro aqui:
-- são leads da Movepark, não submissão de terceiro.
create policy business_prospect_admin_all on public.business_prospect
  for all using (public.is_hub_admin());

create policy business_prospect_note_admin_all on public.business_prospect_note
  for all using (public.is_hub_admin());

-- ── 7. Escopos de acesso (ADR-005) ──────────────────────────────────────
-- Adiciona escopos ao catálogo para controle de acesso no Manager.
-- São só-internos (assignable_to_api_key = false): não vão para chave de API.

insert into public.api_scope (scope, module, description, assignable_to_api_key, is_platform_scope)
values
  ('prospects:read', 'prospects', 'Ler leads de prospecção B2B', false, false),
  ('prospects:write', 'prospects', 'Criar e editar leads de prospecção B2B', false, false)
on conflict (scope) do nothing;

-- Papéis que têm acesso: owner (todos) e manager (tudo operacional).
-- Operação, Operação com valores e Financeiro ficam de fora.
insert into public.company_role_scope (role, scope)
values
  ('owner', 'prospects:read'),
  ('owner', 'prospects:write'),
  ('manager', 'prospects:read'),
  ('manager', 'prospects:write')
on conflict (role, scope) do nothing;
