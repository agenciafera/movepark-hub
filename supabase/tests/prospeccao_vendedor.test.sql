-- pgTAP: kanban de prospecção com vendedor, responsável e lembretes.
-- Migration: 20261211680000_prospeccao_kanban_vendedor.sql
-- Spec: docs/specs/prospeccao-b2b.md
--
-- O que este arquivo protege, em ordem de importância:
--   1. o vendedor só alcança a prospecção. Ele tem papel `customer` e ganha prospects:* por
--      `platform_member_scope`; um cliente qualquer continua recusado em toda RPC, e o vendedor
--      não importa CSV nem dá acesso a outra pessoa (isso é de hub_admin);
--   2. escopo de empresa não entra em `platform_member_scope` (o trigger recusa);
--   3. o movimento no kanban é livre e deixa apontamento com a troca de etapa;
--   4. responsável só entre quem tem acesso, e o save sem a chave não apaga o responsável;
--   5. lembrete aberto aparece na lista como próximo lembrete, e concluído some dela.
--
-- Roda em transação com rollback.

begin;
select plan(29);

do $$
declare
  ucust uuid := gen_random_uuid();
  usell uuid := gen_random_uuid();
  uadm  uuid := gen_random_uuid();
  lead  uuid := gen_random_uuid();
  cmp   uuid := gen_random_uuid();
begin
  insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at) values
    (ucust,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','pv-cust@ex.com', now(),now()),
    (usell,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','pv-sell@ex.com', now(),now()),
    (uadm, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','pv-adm@ex.com',  now(),now());
  insert into public.profiles(id, role, avatar_url) values
    (ucust,'customer',null),(usell,'customer','https://ex.com/pv-sell.webp'),(uadm,'hub_admin',null)
    on conflict (id) do update set role = excluded.role, avatar_url = excluded.avatar_url;

  -- Empresa convertida com segredo de webhook: o detalhe não pode devolvê-lo ao vendedor.
  insert into public.company(id, name, slug, wps_webhook_secret)
  values (cmp, 'Co PV', 'co-pv', 'segredo-pv');

  insert into public.business_prospect(id, nome_fantasia, cnpj, aeroporto, socio_admin,
                                       converted_company_id, converted_at)
  values (lead, 'Lote PV', '00.000.000/0001-91', 'PVT', 'Sócio PV', cmp, now());

  perform set_config('test.ucust', ucust::text, false);
  perform set_config('test.usell', usell::text, false);
  perform set_config('test.uadm',  uadm::text,  false);
  perform set_config('test.lead',  lead::text,  false);
end $$;

create or replace function pg_temp.as_user(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid)::text, true);
end $$;

-- ── 1. Permissões das funções ───────────────────────────────────────────────
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and (p.proname like 'manager\_business\_prospect%' or p.proname like 'manager\_prospect\_team'
           or p.proname like 'manager\_prospect\_seller%' or p.proname = 'has_platform_scope'
           or p.proname = 'my_platform_scopes')
      and has_function_privilege('anon', p.oid, 'execute')),
  0,
  'nenhuma RPC da prospecção é executável por anon');

-- ── 2. Escopo de empresa não vira escopo de pessoa ──────────────────────────
select throws_ok(
  $$ insert into public.platform_member_scope (user_id, scope)
     values (current_setting('test.usell')::uuid, 'bookings:read') $$,
  'P0001', null,
  'platform_member_scope recusa escopo de empresa');

-- ── 3. hub_admin dá acesso de vendedor ──────────────────────────────────────
set local role authenticated;

select pg_temp.as_user(current_setting('test.usell'));
select throws_ok(
  $$ select public.manager_prospect_seller_grant('pv-cust@ex.com') is not null $$,
  'PERM1', null,
  'vendedor não dá acesso a outra pessoa');

select pg_temp.as_user(current_setting('test.uadm'));
select is(
  public.manager_prospect_seller_grant('PV-Sell@ex.com'),
  current_setting('test.usell')::uuid,
  'hub_admin dá acesso de vendedor pelo e-mail, sem diferenciar maiúscula');

select throws_ok(
  $$ select public.manager_prospect_seller_grant('ninguem-pv@ex.com') is not null $$,
  'P0002', null,
  'e-mail sem conta é recusado');

-- ── 4. Cliente qualquer continua de fora ────────────────────────────────────
select pg_temp.as_user(current_setting('test.ucust'));
select is(public.has_platform_scope('prospects:read'), false, 'cliente não tem prospects:read');
select throws_ok(
  $$ select count(*) from public.manager_business_prospects() $$,
  'PERM1', null, 'cliente não lista leads');
select throws_ok(
  $$ select public.manager_business_prospect_move(current_setting('test.lead')::uuid, 'ganho') $$,
  'PERM1', null, 'cliente não move lead');
select throws_ok(
  $$ select count(*) from public.manager_prospect_team() $$,
  'PERM1', null, 'cliente não vê a equipe');

-- ── 5. O vendedor trabalha na prospecção ────────────────────────────────────
select pg_temp.as_user(current_setting('test.usell'));
select is(public.has_platform_scope('prospects:write'), true, 'vendedor tem prospects:write');
select is(public.my_platform_scopes(), array['prospects:read','prospects:write'],
  'my_platform_scopes devolve os dois escopos do vendedor');
select is(
  (select count(*)::int from public.manager_business_prospects() where nome_fantasia = 'Lote PV'),
  1, 'vendedor lista os leads');
-- A lista traz o sócio para o card (antes dos saves abaixo, que mandam payload parcial).
select is(
  (select socio_admin from public.manager_business_prospects() where nome_fantasia = 'Lote PV'),
  'Sócio PV',
  'a lista do vendedor traz o sócio-administrador do lead');
select throws_ok(
  $$ select public.manager_business_prospect_import_csv('[]'::jsonb) is not null $$,
  'PERM1', null, 'vendedor não importa CSV');

-- Movimento livre: de Novo direto para Proposta enviada, e de volta.
select lives_ok(
  $$ select public.manager_business_prospect_move(current_setting('test.lead')::uuid, 'proposta_enviada') $$,
  'vendedor move de Novo direto para Proposta enviada');
select is(
  (select status::text from public.manager_business_prospects() where nome_fantasia = 'Lote PV'),
  'proposta_enviada', 'a etapa mudou');
select is(
  -- Lido pela RPC: a RLS da tabela de apontamentos é só de hub_admin.
  public.manager_business_prospect_detail(current_setting('test.lead')::uuid)->'notes'->0->>'content',
  'Etapa: Novo → Proposta enviada',
  'a troca de etapa virou apontamento com o nome das etapas');
select is(
  (public.manager_business_prospect_detail(current_setting('test.lead')::uuid)
     ->'notes'->0->'author'->>'id')::uuid,
  current_setting('test.usell')::uuid,
  'o apontamento leva o vendedor como autor');

-- ── 6. Responsável ──────────────────────────────────────────────────────────
select throws_ok(
  $$ select public.manager_business_prospect_save(current_setting('test.lead')::uuid,
       jsonb_build_object('responsible_id', current_setting('test.ucust'))) is not null $$,
  '22023', null, 'cliente sem acesso não pode ser responsável');

select lives_ok(
  $$ select public.manager_business_prospect_save(current_setting('test.lead')::uuid,
       jsonb_build_object('responsible_id', current_setting('test.usell'))) is not null $$,
  'vendedor pode ser responsável');

select lives_ok(
  $$ select public.manager_business_prospect_save(current_setting('test.lead')::uuid,
       jsonb_build_object('observacoes', 'sem a chave do responsável')) is not null $$,
  'save sem responsible_id passa');
select is(
  (select responsible_id from public.manager_business_prospects() where nome_fantasia = 'Lote PV'),
  current_setting('test.usell')::uuid,
  'save sem a chave responsible_id não apaga o responsável');
select is(
  (select responsible_avatar_url from public.manager_business_prospects()
    where nome_fantasia = 'Lote PV'),
  'https://ex.com/pv-sell.webp',
  'a lista traz a foto do responsável para o avatar do card');

-- ── 7. Lembretes ────────────────────────────────────────────────────────────
select lives_ok(
  $$ select public.manager_business_prospect_reminder_add(current_setting('test.lead')::uuid,
       '2030-01-15 09:00-03', 'Ligar de novo') is not null $$,
  'vendedor cria lembrete');
select is(
  (select next_reminder_at from public.manager_business_prospects() where nome_fantasia = 'Lote PV'),
  '2030-01-15 09:00-03'::timestamptz,
  'o lembrete aberto aparece como próximo lembrete na lista');

select lives_ok(
  $$ select public.manager_business_prospect_reminder_set_done(
       (public.manager_business_prospect_detail(current_setting('test.lead')::uuid)
          ->'reminders'->0->>'id')::uuid, true) $$,
  'vendedor conclui o lembrete');
select is(
  (select open_reminder_count::int from public.manager_business_prospects()
    where nome_fantasia = 'Lote PV'),
  0, 'lembrete concluído sai da contagem de abertos');

-- ── 8. O detalhe não carrega coluna restrita de empresa nem de lote ─────────
-- A função é SECURITY DEFINER e passa por cima do corte de coluna; o vendedor não é admin.
select is(
  (select array_agg(k order by k) from json_object_keys(
     public.manager_business_prospect_detail(current_setting('test.lead')::uuid)
       ->'prospect'->'company') k),
  array['id','name','slug'],
  'empresa convertida vem só com id, nome e slug (sem segredo de webhook nem comissão)');

-- ── 9. A etapa `ganho` aparece como "Fechado", igual à tela ──────────────
select is(public.prospect_status_label('ganho'), 'Fechado',
  'rótulo da etapa ganho é Fechado (o mesmo da coluna do kanban)');

select * from finish();
rollback;
