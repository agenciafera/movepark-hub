-- pgTAP: meta de contatos da prospecção.
-- Migration: 20261212150000_prospect_meta_de_contatos.sql
-- Spec: docs/specs/prospeccao-b2b.md
--
-- O que este arquivo protege:
--   1. ninguém de fora da prospecção registra contato nem lê a meta; anon não executa nada;
--   2. vale um contato por lead por dia: clicar de novo no mesmo lead não conta;
--   3. o contato que conta deixa apontamento no lead;
--   4. a meta nasce 5 por semana e só o hub_admin ajusta, com período e número válidos;
--   5. o vendedor vê só a própria linha; o admin vê o vendedor e não vê admin que não prospecta.
--
-- Roda em transação com rollback.

begin;
select plan(19);

do $$
declare
  ucust uuid := gen_random_uuid();
  usell uuid := gen_random_uuid();
  uadm  uuid := gen_random_uuid();
  uidle uuid := gen_random_uuid();
  l1    uuid := gen_random_uuid();
  l2    uuid := gen_random_uuid();
begin
  insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at) values
    (ucust,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','pm-cust@ex.com', now(),now()),
    (usell,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','pm-sell@ex.com', now(),now()),
    (uadm, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','pm-adm@ex.com',  now(),now()),
    (uidle,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','pm-idle@ex.com', now(),now());
  insert into public.profiles(id, role) values
    (ucust,'customer'),(usell,'customer'),(uadm,'hub_admin'),(uidle,'hub_admin')
    on conflict (id) do update set role = excluded.role;
  insert into public.platform_member_scope (user_id, scope) values
    (usell, 'prospects:read'), (usell, 'prospects:write');

  insert into public.business_prospect(id, nome_fantasia, cnpj, aeroporto, responsible_id) values
    (l1, 'Lote PM 1', '00.000.000/0002-72', 'PMT', uadm),
    (l2, 'Lote PM 2', '00.000.000/0003-53', 'PMT', usell);

  -- Começa do padrão, qualquer que seja o valor no banco de quem roda o teste.
  delete from public.app_setting where key = 'prospect_contact_goal';

  perform set_config('test.ucust', ucust::text, false);
  perform set_config('test.usell', usell::text, false);
  perform set_config('test.uadm',  uadm::text,  false);
  perform set_config('test.uidle', uidle::text, false);
  perform set_config('test.l1', l1::text, false);
  perform set_config('test.l2', l2::text, false);
end $$;

create or replace function pg_temp.as_user(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid)::text, true);
end $$;

-- ── 1. Permissões ───────────────────────────────────────────────────────────
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('manager_business_prospect_contact_add', 'manager_prospect_goal',
                        'manager_prospect_goal_config', 'manager_prospect_goal_set',
                        'prospect_goal_config', 'prospect_goal_bounds')
      and has_function_privilege('anon', p.oid, 'execute')),
  0,
  'nenhuma função da meta é executável por anon');

select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('prospect_goal_config', 'prospect_goal_bounds')
      and has_function_privilege('authenticated', p.oid, 'execute')),
  0,
  'as funções internas da meta não são chamáveis direto');

set local role authenticated;

select pg_temp.as_user(current_setting('test.ucust'));
select throws_ok(
  $$ select public.manager_business_prospect_contact_add(current_setting('test.l1')::uuid, 'whatsapp') $$,
  'PERM1', null,
  'cliente não registra contato');
select throws_ok(
  $$ select count(*) from public.manager_prospect_goal() $$,
  'PERM1', null,
  'cliente não lê a meta');

-- ── 2. Um contato por lead por dia ──────────────────────────────────────────
select pg_temp.as_user(current_setting('test.usell'));
select is(
  public.manager_business_prospect_contact_add(current_setting('test.l1')::uuid, 'whatsapp'),
  true,
  'primeiro contato do dia com o lead conta');
select is(
  public.manager_business_prospect_contact_add(current_setting('test.l1')::uuid, 'manual'),
  false,
  'segundo contato no mesmo lead e no mesmo dia não conta de novo');
select is(
  public.manager_business_prospect_contact_add(current_setting('test.l2')::uuid, 'manual'),
  true,
  'contato à mão em outro lead conta');
select throws_ok(
  $$ select public.manager_business_prospect_contact_add(current_setting('test.l2')::uuid, 'email') $$,
  '22023', null,
  'canal desconhecido é recusado');

-- ── 3. Apontamento ──────────────────────────────────────────────────────────
reset role;
select is(
  (select array_agg(content order by content) from public.business_prospect_note
    where author_id = current_setting('test.usell')::uuid),
  array['Contato pelo WhatsApp', 'Contato registrado à mão'],
  'cada contato que conta deixa um apontamento, e o repetido não');
set local role authenticated;

-- ── 4. Configuração ─────────────────────────────────────────────────────────
select pg_temp.as_user(current_setting('test.usell'));
select results_eq(
  $$ select period, target from public.manager_prospect_goal_config() $$,
  $$ values ('week'::text, 5) $$,
  'a meta nasce 5 contatos por semana');
select throws_ok(
  $$ select public.manager_prospect_goal_set('week', 10) $$,
  'PERM1', null,
  'vendedor não ajusta a meta');

-- ── 5. Quem aparece ─────────────────────────────────────────────────────────
select results_eq(
  $$ select user_id, done, target from public.manager_prospect_goal() $$,
  $$ values (current_setting('test.usell')::uuid, 2, 5) $$,
  'o vendedor vê só a própria linha, com os dois contatos que contaram');

select pg_temp.as_user(current_setting('test.uadm'));
select is(
  (select done from public.manager_prospect_goal()
    where user_id = current_setting('test.usell')::uuid),
  2,
  'o admin vê o progresso do vendedor');
select is(
  (select done from public.manager_prospect_goal()
    where user_id = current_setting('test.uadm')::uuid),
  0,
  'admin com lead aberto tem meta, mesmo sem contato ainda');
select is(
  (select count(*)::int from public.manager_prospect_goal()
    where user_id = current_setting('test.uidle')::uuid),
  0,
  'admin que não prospecta não aparece com barra vermelha');

-- ── 6. Ajuste ───────────────────────────────────────────────────────────────
select lives_ok(
  $$ select public.manager_prospect_goal_set('day', 3) $$,
  'admin ajusta a meta para 3 por dia');
select results_eq(
  $$ select distinct period, target, period_end - period_start
       from public.manager_prospect_goal() $$,
  $$ values ('day'::text, 3, 1) $$,
  'a meta nova vale na hora, com período de um dia');
select throws_ok(
  $$ select public.manager_prospect_goal_set('year', 3) $$,
  '22023', null,
  'período desconhecido é recusado');
select throws_ok(
  $$ select public.manager_prospect_goal_set('week', 0) $$,
  '22023', null,
  'meta zero é recusada');

select * from finish();
rollback;
