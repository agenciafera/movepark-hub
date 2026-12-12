-- pgTAP: meta de contatos da equipe.
-- Migration: 20261212183000_prospect_meta_da_equipe.sql
-- Spec: docs/specs/prospeccao-b2b.md
--
-- O que este arquivo protege:
--   1. só quem tem acesso à prospecção lê; anon não executa;
--   2. o vendedor lê o total do time (não só o próprio);
--   3. a meta do time é a meta por pessoa vezes quem tem meta, e o feito é a soma dos contatos.
-- Mede por diferença contra o estado antes do seed, para não depender de quem já existe no banco.
--
-- Roda em transação com rollback.

begin;
select plan(6);

do $$
declare
  ucust uuid := gen_random_uuid();
  ua uuid := gen_random_uuid();
  ub uuid := gen_random_uuid();
  l1 uuid := gen_random_uuid();
  l2 uuid := gen_random_uuid();
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  antes record;
begin
  delete from public.app_setting where key = 'prospect_contact_goal';

  -- Retrato de antes do seed, lido direto das tabelas.
  select count(*)::int as people from (
    select pms.user_id from public.platform_member_scope pms where pms.scope = 'prospects:write'
    union
    select bp.responsible_id from public.business_prospect bp
      join public.profiles p on p.id = bp.responsible_id and p.role = 'hub_admin'
     where bp.status not in ('ganho', 'perdido')
  ) t into antes;
  perform set_config('test.people0', antes.people::text, false);
  perform set_config('test.done0', (select count(*) from public.business_prospect_contact c
    where c.contact_day >= date_trunc('week', hoje::timestamp)::date)::text, false);

  insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at) values
    (ucust,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','pe-cust@ex.com', now(),now()),
    (ua,   '00000000-0000-0000-0000-000000000000','authenticated','authenticated','pe-a@ex.com',    now(),now()),
    (ub,   '00000000-0000-0000-0000-000000000000','authenticated','authenticated','pe-b@ex.com',    now(),now());
  insert into public.profiles(id, role) values (ucust,'customer'),(ua,'customer'),(ub,'customer')
    on conflict (id) do update set role = excluded.role;
  insert into public.platform_member_scope (user_id, scope) values
    (ua,'prospects:read'),(ua,'prospects:write'),(ub,'prospects:read'),(ub,'prospects:write');
  insert into public.business_prospect(id, nome_fantasia, cnpj, aeroporto, responsible_id) values
    (l1, 'Lote PE 1', '00.000.000/0008-68', 'PET', ua),
    (l2, 'Lote PE 2', '00.000.000/0009-49', 'PET', ub);
  insert into public.business_prospect_contact (prospect_id, user_id, channel, contact_day) values
    (l1, ua, 'whatsapp', hoje), (l2, ua, 'manual', hoje), (l2, ub, 'whatsapp', hoje);

  perform set_config('test.ucust', ucust::text, false);
  perform set_config('test.ua', ua::text, false);
end $$;

create or replace function pg_temp.as_user(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid)::text, true);
end $$;

select is(
  has_function_privilege('anon', 'public.manager_prospect_team_goal()', 'execute'),
  false,
  'anon não executa a meta da equipe');

set local role authenticated;

select pg_temp.as_user(current_setting('test.ucust'));
select throws_ok(
  $$ select count(*) from public.manager_prospect_team_goal() $$,
  'PERM1', null,
  'cliente não lê a meta da equipe');

select pg_temp.as_user(current_setting('test.ua'));
select is(
  (select count(*)::int from public.manager_prospect_team_goal()),
  1,
  'devolve uma linha só, sem dado por pessoa');
select is(
  (select people from public.manager_prospect_team_goal()),
  current_setting('test.people0')::int + 2,
  'os dois vendedores novos entram na conta do time');
select is(
  (select team_target - target_per_person * people from public.manager_prospect_team_goal()),
  0,
  'a meta do time é a meta por pessoa vezes quem tem meta');
select is(
  (select done from public.manager_prospect_team_goal()),
  current_setting('test.done0')::int + 3,
  'o vendedor vê a soma dos contatos do time, não só os dele');

select * from finish();
rollback;
