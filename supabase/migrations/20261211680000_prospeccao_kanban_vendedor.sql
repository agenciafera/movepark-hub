-- Prospecção B2B: kanban de vendas, vendedor com acesso só à prospecção, responsável e lembretes.
--
-- Pedido de 11/12/2026: a aba Prospecção ganha um kanban como o de Solicitações, mas com movimento
-- livre entre colunas, e um vendedor da Movepark passa a mover os leads, trocar a etapa da
-- negociação e marcar lembretes. Esse vendedor NÃO é hub_admin: hub_admin vê o Manager inteiro
-- (reservas, financeiro, repasses), e o vendedor só precisa dos leads.
--
-- 1. Acesso por pessoa a escopo de plataforma. O ADR-005 já tinha a categoria (is_platform_scope),
--    mas só uma chave de API conseguia carregá-la. `platform_member_scope` concede o escopo a um
--    usuário, e `has_platform_scope(scope)` é o gate (hub_admin passa sempre). O vendedor continua
--    com papel `customer` em profiles: não ganha nada de empresa nem do Manager.
-- 2. Etapas fixas da negociação, que são as colunas do kanban: `contatado` vira `primeiro_contato`
--    (renomear preserva os leads que já estavam nela) e entram `reuniao` e `proposta_enviada`.
-- 3. Responsável por lead (`responsible_id`), só entre quem tem prospects:write ou é hub_admin.
-- 4. Lembretes por lead (`business_prospect_reminder`), avisados só na tela.
-- 5. Troca de etapa vira apontamento automático, para o histórico do lead contar o caminho.
--
-- A importação de CSV continua só de hub_admin. Ver docs/specs/prospeccao-b2b.md.

-- ── 1. Escopo de plataforma por pessoa ──────────────────────────────────

create table public.platform_member_scope (
  user_id uuid not null references auth.users (id) on delete cascade,
  scope text not null references public.api_scope (scope) on delete cascade,
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, scope)
);

comment on table public.platform_member_scope is
  'Escopo de PLATAFORMA (api_scope.is_platform_scope) concedido a uma pessoa da equipe Movepark '
  'que não é hub_admin, como o vendedor da prospecção B2B. Escrita só por RPC de hub_admin.';

create or replace function public.assert_platform_member_scope()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.api_scope s
                 where s.scope = new.scope and s.is_platform_scope) then
    raise exception 'só escopo de plataforma pode ser concedido a pessoa (%)', new.scope
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function public.assert_platform_member_scope() from public, anon, authenticated;

create trigger platform_member_scope_only_platform
  before insert or update on public.platform_member_scope
  for each row execute function public.assert_platform_member_scope();

alter table public.platform_member_scope enable row level security;

-- Cada um lê os próprios escopos; hub_admin lê todos. Escrita não tem policy: só RPC.
create policy platform_member_scope_read on public.platform_member_scope
  for select using (user_id = auth.uid() or public.is_hub_admin());

create or replace function public.has_platform_scope(p_scope text)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select public.is_hub_admin()
      or exists (select 1 from public.platform_member_scope
                  where user_id = auth.uid() and scope = p_scope)
$$;

comment on function public.has_platform_scope(text) is
  'O usuário logado tem este escopo de plataforma? hub_admin sempre tem.';

create or replace function public.my_platform_scopes()
returns text[]
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select coalesce(array_agg(scope order by scope), '{}')
    from public.platform_member_scope
   where user_id = auth.uid()
$$;

comment on function public.my_platform_scopes() is
  'Escopos de plataforma concedidos ao usuário logado (sem os implícitos de hub_admin).';

revoke all on function public.has_platform_scope(text) from public, anon;
revoke all on function public.my_platform_scopes() from public, anon;
grant execute on function public.has_platform_scope(text) to authenticated;
grant execute on function public.my_platform_scopes() to authenticated;

-- ── 2. Etapas da negociação ─────────────────────────────────────────────

alter type public.prospect_status rename value 'contatado' to 'primeiro_contato';
alter type public.prospect_status add value if not exists 'reuniao' after 'primeiro_contato';
alter type public.prospect_status add value if not exists 'proposta_enviada' after 'reuniao';

comment on type public.prospect_status is
  'Etapa da negociação do lead B2B, que é a coluna do kanban: novo, primeiro_contato, reuniao '
  '(reunião ou visita), proposta_enviada, em_negociacao, ganho, perdido. O movimento entre '
  'etapas é livre.';

-- Rótulo da etapa para o apontamento automático. Compara texto porque os valores novos do enum
-- não podem ser usados na mesma transação que os criou.
create or replace function public.prospect_status_label(p_status public.prospect_status)
returns text
language sql
immutable
set search_path to 'public', 'pg_temp'
as $$
  select case p_status::text
    when 'novo' then 'Novo'
    when 'primeiro_contato' then 'Primeiro contato'
    when 'reuniao' then 'Reunião ou visita'
    when 'proposta_enviada' then 'Proposta enviada'
    when 'em_negociacao' then 'Em negociação'
    when 'ganho' then 'Ganho'
    when 'perdido' then 'Perdido'
    else p_status::text
  end
$$;

-- ── 3. Responsável e data da etapa ──────────────────────────────────────

alter table public.business_prospect
  add column responsible_id uuid references auth.users (id) on delete set null,
  add column status_changed_at timestamptz not null default now();

update public.business_prospect set status_changed_at = coalesce(updated_at, created_at);

create index business_prospect_responsible_idx on public.business_prospect (responsible_id);

comment on column public.business_prospect.responsible_id is
  'Vendedor responsável pelo lead: alguém com prospects:write ou hub_admin. Todos os vendedores '
  'veem todos os leads; o responsável serve para filtrar.';
comment on column public.business_prospect.status_changed_at is
  'Quando o lead entrou na etapa atual (o card mostra há quantos dias está nela).';

-- Pode ser responsável quem escreve na prospecção.
create or replace function public.prospect_responsible_eligible(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select exists (select 1 from public.profiles where id = p_user_id and role = 'hub_admin')
      or exists (select 1 from public.platform_member_scope
                  where user_id = p_user_id and scope = 'prospects:write')
$$;

revoke all on function public.prospect_responsible_eligible(uuid) from public, anon, authenticated;

-- Troca de etapa: carimba a data e deixa apontamento com o autor.
create or replace function public.business_prospect_status_changed()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    new.status_changed_at := now();
    -- Importação por service role não tem autor; o apontamento exige um.
    if auth.uid() is not null then
      insert into public.business_prospect_note (prospect_id, content, author_id)
      values (new.id,
              'Etapa: ' || public.prospect_status_label(old.status) || ' → '
                || public.prospect_status_label(new.status),
              auth.uid());
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.business_prospect_status_changed() from public, anon, authenticated;

create trigger business_prospect_status_changed
  before update of status on public.business_prospect
  for each row execute function public.business_prospect_status_changed();

-- ── 4. Lembretes ────────────────────────────────────────────────────────

create table public.business_prospect_reminder (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references public.business_prospect (id) on delete cascade,
  due_at timestamptz not null,
  content text not null check (length(btrim(content)) > 0),
  done_at timestamptz,
  done_by uuid references auth.users (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.business_prospect_reminder is
  'Lembrete de um lead B2B (ligar de novo, mandar proposta). Avisado só na tela: o card mostra '
  'atrasado ou hoje. Concluir grava done_at; reabrir limpa.';

create index business_prospect_reminder_prospect_idx
  on public.business_prospect_reminder (prospect_id, due_at);
create index business_prospect_reminder_open_idx
  on public.business_prospect_reminder (due_at) where done_at is null;

create trigger business_prospect_reminder_set_updated_at
  before update on public.business_prospect_reminder
  for each row execute function public.set_updated_at();

alter table public.business_prospect_reminder enable row level security;

create policy business_prospect_reminder_admin_all on public.business_prospect_reminder
  for all using (public.is_hub_admin());

-- ── 5. RPCs de leitura e escrita, agora por escopo de plataforma ────────

drop function if exists public.manager_business_prospects(text, public.prospect_status, uuid);

create function public.manager_business_prospects(
  p_aeroporto text default null,
  p_status public.prospect_status default null,
  p_destination_id uuid default null
)
returns table (
  id uuid,
  nome_fantasia text,
  razao_social text,
  cnpj text,
  aeroporto text,
  destination_id uuid,
  destination_name text,
  whatsapp_comercial text,
  email text,
  status public.prospect_status,
  status_changed_at timestamptz,
  responsible_id uuid,
  responsible_name text,
  converted_company_id uuid,
  converted_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  note_count bigint,
  open_reminder_count bigint,
  next_reminder_at timestamptz
)
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if not public.has_platform_scope('prospects:read') then
    raise exception 'Acesso negado: sem acesso à prospecção' using errcode = 'PERM1';
  end if;

  return query
  select
    bp.id,
    bp.nome_fantasia,
    bp.razao_social,
    bp.cnpj,
    bp.aeroporto,
    bp.destination_id,
    d.name,
    bp.whatsapp_comercial,
    bp.email,
    bp.status,
    bp.status_changed_at,
    bp.responsible_id,
    coalesce(nullif(btrim(rp.full_name), ''), ru.email::text),
    bp.converted_company_id,
    bp.converted_at,
    bp.created_at,
    bp.updated_at,
    (select count(*) from public.business_prospect_note n where n.prospect_id = bp.id),
    (select count(*) from public.business_prospect_reminder r
      where r.prospect_id = bp.id and r.done_at is null),
    (select min(r.due_at) from public.business_prospect_reminder r
      where r.prospect_id = bp.id and r.done_at is null)
  from public.business_prospect bp
  left join public.destination d on d.id = bp.destination_id
  left join public.profiles rp on rp.id = bp.responsible_id
  left join auth.users ru on ru.id = bp.responsible_id
  where (p_aeroporto is null or lower(bp.aeroporto) = lower(p_aeroporto))
    and (p_status is null or bp.status = p_status)
    and (p_destination_id is null or bp.destination_id = p_destination_id)
  order by bp.created_at desc;
end $$;

comment on function public.manager_business_prospects is
  'Lista leads de prospecção B2B com responsável, contagem de apontamentos e próximo lembrete '
  'aberto. Exige prospects:read (vendedor ou hub_admin).';

create or replace function public.manager_business_prospect_detail(p_prospect_id uuid)
returns json
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_prospect json;
  v_notes json;
  v_reminders json;
begin
  if not public.has_platform_scope('prospects:read') then
    raise exception 'Acesso negado: sem acesso à prospecção' using errcode = 'PERM1';
  end if;

  select to_json(sub) into v_prospect
  from (
    select
      bp.*,
      row_to_json(d.*) as destination,
      row_to_json(c.*) as company,
      row_to_json(pl.*) as prospect_location,
      case when bp.responsible_id is null then null else json_build_object(
        'id', bp.responsible_id,
        'full_name', rp.full_name,
        'email', ru.email
      ) end as responsible
    from public.business_prospect bp
    left join public.destination d on d.id = bp.destination_id
    left join public.company c on c.id = bp.converted_company_id
    left join public.prospect_location pl on pl.id = bp.prospect_location_id
    left join public.profiles rp on rp.id = bp.responsible_id
    left join auth.users ru on ru.id = bp.responsible_id
    where bp.id = p_prospect_id
  ) sub;

  if v_prospect is null then
    raise exception 'Lead não encontrado' using errcode = '02000';
  end if;

  select coalesce(json_agg(note_row order by created_at desc), '[]'::json)
  into v_notes
  from (
    select
      bpn.id,
      bpn.content,
      bpn.created_at,
      bpn.updated_at,
      json_build_object('id', p.id, 'full_name', p.full_name, 'email', u.email) as author
    from public.business_prospect_note bpn
    join auth.users u on u.id = bpn.author_id
    left join public.profiles p on p.id = bpn.author_id
    where bpn.prospect_id = p_prospect_id
  ) note_row;

  -- Abertos primeiro, do mais próximo ao mais distante; concluídos depois.
  select coalesce(json_agg(rem order by (done_at is not null), due_at), '[]'::json)
  into v_reminders
  from (
    select r.id, r.due_at, r.content, r.done_at, r.created_at,
           json_build_object('id', p.id, 'full_name', p.full_name, 'email', u.email) as author
    from public.business_prospect_reminder r
    left join auth.users u on u.id = r.created_by
    left join public.profiles p on p.id = r.created_by
    where r.prospect_id = p_prospect_id
  ) rem;

  return json_build_object('prospect', v_prospect, 'notes', v_notes, 'reminders', v_reminders);
end $$;

comment on function public.manager_business_prospect_detail is
  'Lead completo com responsável, apontamentos e lembretes. Exige prospects:read.';

create or replace function public.manager_business_prospect_save(
  p_id uuid,
  p_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_prospect_id uuid;
  v_cnpj text;
  v_responsible uuid;
begin
  if not public.has_platform_scope('prospects:write') then
    raise exception 'Acesso negado: sem permissão para editar leads' using errcode = 'PERM1';
  end if;

  v_cnpj := p_data->>'cnpj';
  v_responsible := (p_data->>'responsible_id')::uuid;

  if v_responsible is not null and not public.prospect_responsible_eligible(v_responsible) then
    raise exception 'Responsável precisa ter acesso à prospecção' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.business_prospect (
      nome_fantasia, razao_social, cnpj, aeroporto, destination_id, endereco, endereco_no_cnpj,
      endereco_cnpj_bate, whatsapp_comercial, tel_cnpj, tel_cnpj_difere_do_site, email,
      socio_admin, linkedin_socio, outras_empresas_socio, candidato_contato_direto_decisor, site,
      nota_google, mensagem_sugerida, ja_mapeado_antes, fontes, observacoes, status,
      prospect_location_id, situacao_cadastral, data_abertura, responsible_id, created_by
    )
    values (
      p_data->>'nome_fantasia',
      p_data->>'razao_social',
      v_cnpj,
      p_data->>'aeroporto',
      (p_data->>'destination_id')::uuid,
      p_data->>'endereco',
      p_data->>'endereco_no_cnpj',
      (p_data->>'endereco_cnpj_bate')::boolean,
      p_data->>'whatsapp_comercial',
      p_data->>'tel_cnpj',
      (p_data->>'tel_cnpj_difere_do_site')::boolean,
      p_data->>'email',
      p_data->>'socio_admin',
      p_data->>'linkedin_socio',
      p_data->>'outras_empresas_socio',
      (p_data->>'candidato_contato_direto_decisor')::boolean,
      p_data->>'site',
      p_data->>'nota_google',
      p_data->>'mensagem_sugerida',
      (p_data->>'ja_mapeado_antes')::boolean,
      p_data->>'fontes',
      p_data->>'observacoes',
      coalesce((p_data->>'status')::public.prospect_status, 'novo'),
      (p_data->>'prospect_location_id')::uuid,
      p_data->>'situacao_cadastral',
      (p_data->>'data_abertura')::date,
      v_responsible,
      auth.uid()
    )
    returning id into v_prospect_id;
  else
    update public.business_prospect
    set
      nome_fantasia = coalesce(p_data->>'nome_fantasia', nome_fantasia),
      razao_social = p_data->>'razao_social',
      cnpj = coalesce(v_cnpj, cnpj),
      aeroporto = coalesce(p_data->>'aeroporto', aeroporto),
      destination_id = coalesce((p_data->>'destination_id')::uuid, destination_id),
      endereco = p_data->>'endereco',
      endereco_no_cnpj = p_data->>'endereco_no_cnpj',
      endereco_cnpj_bate = (p_data->>'endereco_cnpj_bate')::boolean,
      whatsapp_comercial = p_data->>'whatsapp_comercial',
      tel_cnpj = p_data->>'tel_cnpj',
      tel_cnpj_difere_do_site = (p_data->>'tel_cnpj_difere_do_site')::boolean,
      email = p_data->>'email',
      socio_admin = p_data->>'socio_admin',
      linkedin_socio = p_data->>'linkedin_socio',
      outras_empresas_socio = p_data->>'outras_empresas_socio',
      candidato_contato_direto_decisor = (p_data->>'candidato_contato_direto_decisor')::boolean,
      site = p_data->>'site',
      nota_google = p_data->>'nota_google',
      mensagem_sugerida = p_data->>'mensagem_sugerida',
      ja_mapeado_antes = (p_data->>'ja_mapeado_antes')::boolean,
      fontes = p_data->>'fontes',
      observacoes = p_data->>'observacoes',
      status = coalesce((p_data->>'status')::public.prospect_status, status),
      prospect_location_id = coalesce((p_data->>'prospect_location_id')::uuid, prospect_location_id),
      situacao_cadastral = p_data->>'situacao_cadastral',
      data_abertura = coalesce((p_data->>'data_abertura')::date, data_abertura),
      -- Só mexe no responsável quando a chave vem no payload: tela antiga não apaga o campo.
      responsible_id = case when p_data ? 'responsible_id' then v_responsible else responsible_id end
    where id = p_id
    returning id into v_prospect_id;

    if not found then
      raise exception 'Lead não encontrado' using errcode = '02000';
    end if;
  end if;

  return v_prospect_id;
end $$;

comment on function public.manager_business_prospect_save is
  'Cria ou edita um lead B2B (payload completo; responsible_id só muda se vier). '
  'Exige prospects:write.';

create or replace function public.manager_business_prospect_add_note(
  p_prospect_id uuid,
  p_content text
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_note_id uuid;
begin
  if not public.has_platform_scope('prospects:write') then
    raise exception 'Acesso negado: sem permissão para registrar apontamento' using errcode = 'PERM1';
  end if;

  if p_content is null or btrim(p_content) = '' then
    raise exception 'Apontamento não pode ser vazio' using errcode = '22023';
  end if;

  insert into public.business_prospect_note (prospect_id, content, author_id)
  values (p_prospect_id, p_content, auth.uid())
  returning id into v_note_id;

  return v_note_id;
end $$;

comment on function public.manager_business_prospect_add_note is
  'Adiciona um apontamento ao lead. Exige prospects:write.';

-- Mover no kanban: qualquer etapa para qualquer etapa.
create or replace function public.manager_business_prospect_move(
  p_prospect_id uuid,
  p_status public.prospect_status
)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if not public.has_platform_scope('prospects:write') then
    raise exception 'Acesso negado: sem permissão para mover leads' using errcode = 'PERM1';
  end if;

  update public.business_prospect set status = p_status where id = p_prospect_id;
  if not found then
    raise exception 'Lead não encontrado' using errcode = '02000';
  end if;
end $$;

comment on function public.manager_business_prospect_move is
  'Move o lead para outra etapa do kanban (movimento livre). O trigger registra o apontamento. '
  'Exige prospects:write.';

create or replace function public.manager_business_prospect_reminder_add(
  p_prospect_id uuid,
  p_due_at timestamptz,
  p_content text
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_id uuid;
begin
  if not public.has_platform_scope('prospects:write') then
    raise exception 'Acesso negado: sem permissão para criar lembrete' using errcode = 'PERM1';
  end if;
  if p_due_at is null then
    raise exception 'Lembrete precisa de data' using errcode = '22023';
  end if;
  if p_content is null or btrim(p_content) = '' then
    raise exception 'Lembrete não pode ser vazio' using errcode = '22023';
  end if;
  if not exists (select 1 from public.business_prospect where id = p_prospect_id) then
    raise exception 'Lead não encontrado' using errcode = '02000';
  end if;

  insert into public.business_prospect_reminder (prospect_id, due_at, content, created_by)
  values (p_prospect_id, p_due_at, btrim(p_content), auth.uid())
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.manager_business_prospect_reminder_set_done(
  p_reminder_id uuid,
  p_done boolean
)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if not public.has_platform_scope('prospects:write') then
    raise exception 'Acesso negado: sem permissão para alterar lembrete' using errcode = 'PERM1';
  end if;

  update public.business_prospect_reminder
     set done_at = case when p_done then coalesce(done_at, now()) else null end,
         done_by = case when p_done then coalesce(done_by, auth.uid()) else null end
   where id = p_reminder_id;
  if not found then
    raise exception 'Lembrete não encontrado' using errcode = '02000';
  end if;
end $$;

create or replace function public.manager_business_prospect_reminder_delete(p_reminder_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if not public.has_platform_scope('prospects:write') then
    raise exception 'Acesso negado: sem permissão para apagar lembrete' using errcode = 'PERM1';
  end if;

  delete from public.business_prospect_reminder where id = p_reminder_id;
  if not found then
    raise exception 'Lembrete não encontrado' using errcode = '02000';
  end if;
end $$;

-- ── 6. Vendedores ───────────────────────────────────────────────────────

-- Quem pode ser responsável: vendedores e hub_admins. O vendedor lê para filtrar o kanban.
create or replace function public.manager_prospect_team()
returns table (user_id uuid, full_name text, email text, is_admin boolean, is_seller boolean)
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if not public.has_platform_scope('prospects:read') then
    raise exception 'Acesso negado: sem acesso à prospecção' using errcode = 'PERM1';
  end if;

  return query
  with sellers as (
    select pms.user_id from public.platform_member_scope pms where pms.scope = 'prospects:write'
  ), admins as (
    select p.id as user_id from public.profiles p where p.role = 'hub_admin'
  ), team as (
    select s.user_id from sellers s union select a.user_id from admins a
  )
  select t.user_id,
         nullif(btrim(p.full_name), ''),
         u.email::text,
         t.user_id in (select a.user_id from admins a),
         t.user_id in (select s.user_id from sellers s)
    from team t
    join auth.users u on u.id = t.user_id
    left join public.profiles p on p.id = t.user_id
   order by coalesce(nullif(btrim(p.full_name), ''), u.email::text);
end $$;

comment on function public.manager_prospect_team is
  'Equipe da prospecção (vendedores com prospects:write e hub_admins), para o filtro e o campo '
  'de responsável. Exige prospects:read.';

-- Dá acesso de vendedor a uma conta que já existe. Só hub_admin.
create or replace function public.manager_prospect_seller_grant(p_email text)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_user uuid;
begin
  if not public.is_hub_admin() then
    raise exception 'Acesso negado: só a equipe Movepark dá acesso de vendedor' using errcode = 'PERM1';
  end if;

  select id into v_user from auth.users
   where lower(email) = lower(btrim(p_email)) and deleted_at is null
   limit 1;
  if v_user is null then
    raise exception 'Nenhuma conta com esse e-mail' using errcode = 'P0002';
  end if;

  insert into public.platform_member_scope (user_id, scope, granted_by)
  values (v_user, 'prospects:read', auth.uid()), (v_user, 'prospects:write', auth.uid())
  on conflict (user_id, scope) do nothing;

  return v_user;
end $$;

-- Tira o acesso de vendedor. Os leads de que ele era responsável ficam sem responsável.
create or replace function public.manager_prospect_seller_revoke(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if not public.is_hub_admin() then
    raise exception 'Acesso negado: só a equipe Movepark tira acesso de vendedor' using errcode = 'PERM1';
  end if;

  delete from public.platform_member_scope
   where user_id = p_user_id and scope in ('prospects:read', 'prospects:write');

  if not public.prospect_responsible_eligible(p_user_id) then
    update public.business_prospect set responsible_id = null where responsible_id = p_user_id;
  end if;
end $$;

-- ── 7. Permissões das funções ───────────────────────────────────────────

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.manager_business_prospects(text, public.prospect_status, uuid)',
    'public.manager_business_prospect_detail(uuid)',
    'public.manager_business_prospect_save(uuid, jsonb)',
    'public.manager_business_prospect_add_note(uuid, text)',
    'public.manager_business_prospect_move(uuid, public.prospect_status)',
    'public.manager_business_prospect_reminder_add(uuid, timestamptz, text)',
    'public.manager_business_prospect_reminder_set_done(uuid, boolean)',
    'public.manager_business_prospect_reminder_delete(uuid)',
    'public.manager_prospect_team()',
    'public.manager_prospect_seller_grant(text)',
    'public.manager_prospect_seller_revoke(uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

revoke all on function public.prospect_status_label(public.prospect_status) from public, anon;
