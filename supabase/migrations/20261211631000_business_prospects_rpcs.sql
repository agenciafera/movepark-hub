-- ============================================================================
-- RPCs para Business Prospects (Manager)
-- Criada em: 2026-12-09
--
-- Funções para o painel /manager/prospeccao: listar, detalhar, editar leads
-- B2B e adicionar apontamentos. Todas SECURITY DEFINER para controle de acesso
-- centralizado e todas exigem is_hub_admin().
-- ============================================================================

-- ── 1. Listar leads com filtros ─────────────────────────────────────────
create or replace function public.manager_business_prospects(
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
  converted_company_id uuid,
  converted_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  note_count bigint
)
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not public.is_hub_admin() then
    raise exception 'Acesso negado: somente hub_admin pode listar leads de prospecção'
      using errcode = 'PERM1';
  end if;

  return query
  select
    bp.id,
    bp.nome_fantasia,
    bp.razao_social,
    bp.cnpj,
    bp.aeroporto,
    bp.destination_id,
    d.name as destination_name,
    bp.whatsapp_comercial,
    bp.email,
    bp.status,
    bp.converted_company_id,
    bp.converted_at,
    bp.created_at,
    bp.updated_at,
    count(bpn.id) as note_count
  from public.business_prospect bp
  left join public.destination d on d.id = bp.destination_id
  left join public.business_prospect_note bpn on bpn.prospect_id = bp.id
  where
    (p_aeroporto is null or lower(bp.aeroporto) = lower(p_aeroporto))
    and (p_status is null or bp.status = p_status)
    and (p_destination_id is null or bp.destination_id = p_destination_id)
  group by bp.id, d.name
  order by bp.created_at desc;
end $$;

comment on function public.manager_business_prospects is
  'Lista leads de prospecção B2B com filtros opcionais. Retorna contagem de '
  'apontamentos por lead. SECURITY DEFINER, só hub_admin.';

-- ── 2. Detalhar um lead com todas as colunas e notas ────────────────────
create or replace function public.manager_business_prospect_detail(p_prospect_id uuid)
returns json
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_prospect json;
  v_notes json;
  v_result json;
begin
  if not public.is_hub_admin() then
    raise exception 'Acesso negado: somente hub_admin pode ver detalhes de lead'
      using errcode = 'PERM1';
  end if;

  -- Busca o prospect com destination e company relacionados
  select to_json(sub) into v_prospect
  from (
    select
      bp.*,
      row_to_json(d.*) as destination,
      row_to_json(c.*) as company,
      row_to_json(pl.*) as prospect_location
    from public.business_prospect bp
    left join public.destination d on d.id = bp.destination_id
    left join public.company c on c.id = bp.converted_company_id
    left join public.prospect_location pl on pl.id = bp.prospect_location_id
    where bp.id = p_prospect_id
  ) sub;

  if v_prospect is null then
    raise exception 'Lead não encontrado' using errcode = '02000';
  end if;

  -- Busca as notas com autor
  select coalesce(json_agg(note_row order by created_at desc), '[]'::json)
  into v_notes
  from (
    select
      bpn.id,
      bpn.content,
      bpn.created_at,
      bpn.updated_at,
      json_build_object(
        'id', p.id,
        'full_name', p.full_name,
        'email', u.email
      ) as author
    from public.business_prospect_note bpn
    join auth.users u on u.id = bpn.author_id
    left join public.profiles p on p.id = bpn.author_id
    where bpn.prospect_id = p_prospect_id
  ) note_row;

  v_result := json_build_object(
    'prospect', v_prospect,
    'notes', v_notes
  );

  return v_result;
end $$;

comment on function public.manager_business_prospect_detail is
  'Retorna um lead completo com todas as colunas, relacionamentos (destination, '
  'company, prospect_location) e apontamentos com autor. SECURITY DEFINER, só hub_admin.';

-- ── 3. Salvar/criar lead ────────────────────────────────────────────────
create or replace function public.manager_business_prospect_save(
  p_id uuid,
  p_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_prospect_id uuid;
  v_cnpj text;
begin
  if not public.is_hub_admin() then
    raise exception 'Acesso negado: somente hub_admin pode editar leads'
      using errcode = 'PERM1';
  end if;

  v_cnpj := p_data->>'cnpj';

  if p_id is null then
    -- Criar novo
    insert into public.business_prospect (
      nome_fantasia,
      razao_social,
      cnpj,
      aeroporto,
      destination_id,
      endereco,
      endereco_no_cnpj,
      endereco_cnpj_bate,
      whatsapp_comercial,
      tel_cnpj,
      tel_cnpj_difere_do_site,
      email,
      socio_admin,
      linkedin_socio,
      outras_empresas_socio,
      candidato_contato_direto_decisor,
      site,
      nota_google,
      mensagem_sugerida,
      ja_mapeado_antes,
      fontes,
      observacoes,
      status,
      prospect_location_id,
      situacao_cadastral,
      data_abertura,
      created_by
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
      auth.uid()
    )
    returning id into v_prospect_id;

  else
    -- Atualizar existente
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
      data_abertura = coalesce((p_data->>'data_abertura')::date, data_abertura)
    where id = p_id
    returning id into v_prospect_id;

    if not found then
      raise exception 'Lead não encontrado' using errcode = '02000';
    end if;
  end if;

  return v_prospect_id;
end $$;

comment on function public.manager_business_prospect_save is
  'Cria ou atualiza um lead de prospecção. p_id = null cria novo, senão atualiza. '
  'SECURITY DEFINER, só hub_admin.';

-- ── 4. Adicionar nota/apontamento ───────────────────────────────────────
create or replace function public.manager_business_prospect_add_note(
  p_prospect_id uuid,
  p_content text
)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_note_id uuid;
begin
  if not public.is_hub_admin() then
    raise exception 'Acesso negado: somente hub_admin pode adicionar apontamentos'
      using errcode = 'PERM1';
  end if;

  if trim(p_content) = '' then
    raise exception 'Apontamento não pode ser vazio' using errcode = '22023';
  end if;

  insert into public.business_prospect_note (prospect_id, content, author_id)
  values (p_prospect_id, p_content, auth.uid())
  returning id into v_note_id;

  return v_note_id;
end $$;

comment on function public.manager_business_prospect_add_note is
  'Adiciona um apontamento ao lead. SECURITY DEFINER, só hub_admin.';

-- ── 5. Importar leads do CSV (idempotente por CNPJ) ─────────────────────
create or replace function public.manager_business_prospect_import_csv(
  p_leads jsonb
)
returns json
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_lead jsonb;
  v_created_count int := 0;
  v_updated_count int := 0;
  v_skipped_count int := 0;
  v_prospect_id uuid;
  v_existing_id uuid;
begin
  if not public.is_hub_admin() then
    raise exception 'Acesso negado: somente hub_admin pode importar leads'
      using errcode = 'PERM1';
  end if;

  for v_lead in select * from jsonb_array_elements(p_leads)
  loop
    -- Verifica se já existe pelo CNPJ
    select id into v_existing_id
    from public.business_prospect
    where cnpj = v_lead->>'cnpj';

    if v_existing_id is not null then
      -- Atualiza se houver mudanças significativas
      update public.business_prospect
      set
        nome_fantasia = coalesce(v_lead->>'nome_fantasia', nome_fantasia),
        razao_social = coalesce(v_lead->>'razao_social', razao_social),
        aeroporto = coalesce(v_lead->>'aeroporto', aeroporto),
        endereco = coalesce(v_lead->>'endereco', endereco),
        whatsapp_comercial = coalesce(v_lead->>'whatsapp_comercial', whatsapp_comercial),
        tel_cnpj = coalesce(v_lead->>'tel_cnpj', tel_cnpj),
        email = coalesce(v_lead->>'email', email),
        socio_admin = coalesce(v_lead->>'socio_admin', socio_admin),
        site = coalesce(v_lead->>'site', site),
        nota_google = coalesce(v_lead->>'nota_google', nota_google),
        fontes = coalesce(v_lead->>'fontes', fontes),
        mensagem_sugerida = coalesce(v_lead->>'mensagem_sugerida', mensagem_sugerida),
        observacoes = coalesce(v_lead->>'observacoes', observacoes),
        linkedin_socio = coalesce(v_lead->>'linkedin_socio', linkedin_socio),
        outras_empresas_socio = coalesce(v_lead->>'outras_empresas_socio', outras_empresas_socio),
        ja_mapeado_antes = coalesce((v_lead->>'ja_mapeado_antes')::boolean, ja_mapeado_antes),
        candidato_contato_direto_decisor = coalesce(
          (v_lead->>'candidato_contato_direto_decisor')::boolean,
          candidato_contato_direto_decisor
        ),
        situacao_cadastral = coalesce(v_lead->>'situacao_cadastral', situacao_cadastral),
        endereco_no_cnpj = coalesce(v_lead->>'endereco_no_cnpj', endereco_no_cnpj),
        endereco_cnpj_bate = coalesce(
          (v_lead->>'endereco_cnpj_bate')::boolean,
          endereco_cnpj_bate
        ),
        data_abertura = coalesce((v_lead->>'data_abertura')::date, data_abertura),
        tel_cnpj_difere_do_site = coalesce(
          (v_lead->>'tel_cnpj_difere_do_site')::boolean,
          tel_cnpj_difere_do_site
        )
      where id = v_existing_id;

      v_updated_count := v_updated_count + 1;
    else
      -- Cria novo
      insert into public.business_prospect (
        nome_fantasia,
        razao_social,
        cnpj,
        aeroporto,
        endereco,
        whatsapp_comercial,
        tel_cnpj,
        tel_cnpj_difere_do_site,
        email,
        socio_admin,
        linkedin_socio,
        outras_empresas_socio,
        site,
        nota_google,
        fontes,
        mensagem_sugerida,
        ja_mapeado_antes,
        candidato_contato_direto_decisor,
        situacao_cadastral,
        endereco_no_cnpj,
        endereco_cnpj_bate,
        data_abertura,
        observacoes,
        created_by
      )
      values (
        v_lead->>'nome_fantasia',
        v_lead->>'razao_social',
        v_lead->>'cnpj',
        v_lead->>'aeroporto',
        v_lead->>'endereco',
        v_lead->>'whatsapp_comercial',
        v_lead->>'tel_cnpj',
        (v_lead->>'tel_cnpj_difere_do_site')::boolean,
        v_lead->>'email',
        v_lead->>'socio_admin',
        v_lead->>'linkedin_socio',
        v_lead->>'outras_empresas_socio',
        v_lead->>'site',
        v_lead->>'nota_google',
        v_lead->>'fontes',
        v_lead->>'mensagem_sugerida',
        (v_lead->>'ja_mapeado_antes')::boolean,
        (v_lead->>'candidato_contato_direto_decisor')::boolean,
        v_lead->>'situacao_cadastral',
        v_lead->>'endereco_no_cnpj',
        (v_lead->>'endereco_cnpj_bate')::boolean,
        (v_lead->>'data_abertura')::date,
        v_lead->>'observacoes',
        auth.uid()
      );

      v_created_count := v_created_count + 1;
    end if;
  end loop;

  return json_build_object(
    'created', v_created_count,
    'updated', v_updated_count,
    'skipped', v_skipped_count
  );
end $$;

comment on function public.manager_business_prospect_import_csv is
  'Importa array de leads do CSV. Idempotente por CNPJ: atualiza se já existe, '
  'cria se não existe. Retorna contadores de criados/atualizados. SECURITY DEFINER, só hub_admin.';

-- ── 6. Conceder funções a authenticated ─────────────────────────────────
-- As funções são SECURITY DEFINER e checam is_hub_admin(), então authenticated
-- pode executá-las (o gate é interno). anon e public ficam revogados explicitamente.

revoke execute on function public.manager_business_prospects from public, anon;
revoke execute on function public.manager_business_prospect_detail from public, anon;
revoke execute on function public.manager_business_prospect_save from public, anon;
revoke execute on function public.manager_business_prospect_add_note from public, anon;
revoke execute on function public.manager_business_prospect_import_csv from public, anon;

grant execute on function public.manager_business_prospects to authenticated;
grant execute on function public.manager_business_prospect_detail to authenticated;
grant execute on function public.manager_business_prospect_save to authenticated;
grant execute on function public.manager_business_prospect_add_note to authenticated;
grant execute on function public.manager_business_prospect_import_csv to authenticated;
