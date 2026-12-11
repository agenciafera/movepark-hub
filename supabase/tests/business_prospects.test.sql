-- ============================================================================
-- Testes pgTAP: business_prospects (Prospecção B2B)
-- ============================================================================

begin;

select plan(19);

-- ── 1. Tabelas e colunas ────────────────────────────────────────────────
select has_table('public'::name, 'business_prospect'::name, 'Tabela business_prospect existe');
select has_table('public'::name, 'business_prospect_note'::name, 'Tabela business_prospect_note existe');

select has_column('public'::name, 'business_prospect'::name, 'cnpj'::name, 'Coluna cnpj existe');
select has_column('public'::name, 'business_prospect'::name, 'status'::name, 'Coluna status existe');
select has_column('public'::name, 'business_prospect_note'::name, 'content'::name, 'Coluna content existe');

-- ── 2. Constraints ───────────────────────────────────────────────────────
select col_is_unique('public'::name, 'business_prospect'::name, 'cnpj'::name, 'CNPJ é unique');

-- Conversão exige carimbo
prepare violate_converted_pair as
  insert into public.business_prospect (
    nome_fantasia,
    cnpj,
    aeroporto,
    converted_company_id
  )
  values (
    'Teste Prospect',
    '12.345.678/0001-90',
    'GRU',
    gen_random_uuid()
  );

select throws_ok(
  'violate_converted_pair',
  '23514',
  null,
  'Converter sem carimbar a data é recusado por constraint'
);

-- ── 3. RLS ───────────────────────────────────────────────────────────────
select policies_are('public', 'business_prospect', array['business_prospect_admin_all'], 'RLS de business_prospect só tem policy de admin');
select policies_are('public', 'business_prospect_note', array['business_prospect_note_admin_all'], 'RLS de business_prospect_note só tem policy de admin');

-- ── 4. RPCs ───────────────────────────────────────────────────────────────
select has_function('public'::name, 'manager_business_prospects'::name, 'RPC manager_business_prospects existe');
select has_function('public'::name, 'manager_business_prospect_detail'::name, 'RPC manager_business_prospect_detail existe');
select has_function('public'::name, 'manager_business_prospect_save'::name, 'RPC manager_business_prospect_save existe');
select has_function('public'::name, 'manager_business_prospect_add_note'::name, 'RPC manager_business_prospect_add_note existe');
select has_function('public'::name, 'manager_business_prospect_import_csv'::name, 'RPC manager_business_prospect_import_csv existe');

-- ── 5. Escopos ───────────────────────────────────────────────────────────
select is(
  (select count(*)::int from public.api_scope where scope = 'prospects:read'),
  1,
  'Escopo prospects:read existe'
);

select is(
  (select count(*)::int from public.api_scope where scope = 'prospects:write'),
  1,
  'Escopo prospects:write existe'
);

-- São escopos de plataforma: da equipe Movepark, nunca de papel de empresa (ADR-005).
select is(
  (select count(*)::int from public.api_scope
    where scope in ('prospects:read', 'prospects:write') and is_platform_scope),
  2,
  'prospects:read e prospects:write são escopo de plataforma'
);

select is_empty(
  $$ select role, scope from public.company_role_scope
      where scope in ('prospects:read', 'prospects:write') $$,
  'nenhum papel de empresa tem escopo de prospecção'
);

select throws_ok(
  $$ insert into public.company_role_scope (role, scope) values ('manager', 'prospects:read') $$,
  'P0001',
  null,
  'o guard recusa conceder prospects:read a um papel de empresa'
);

select * from finish();
rollback;
