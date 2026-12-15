-- pgTAP: ranking dos vendedores da prospecção.
-- Migration: 20261212170000_prospect_ranking_vendedores.sql
-- Spec: docs/specs/prospeccao-b2b.md
--
-- O que este arquivo protege:
--   1. só quem tem acesso à prospecção lê o ranking; anon não executa;
--   2. contatados conta leads distintos no período, vendidos conta Fechado no período;
--   3. venda de antes do período não entra na semana, mas entra em "desde o início";
--   4. a ordem é por vendas e depois por contatos; o vendedor vê o time inteiro.
--
-- Roda em transação com rollback.

begin;
select plan(9);

do $$
declare
  ucust uuid := gen_random_uuid();
  ua    uuid := gen_random_uuid();
  ub    uuid := gen_random_uuid();
  l1 uuid := gen_random_uuid();
  l2 uuid := gen_random_uuid();
  l3 uuid := gen_random_uuid();
  l4 uuid := gen_random_uuid();
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at) values
    (ucust,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','pr-cust@ex.com', now(),now()),
    (ua,   '00000000-0000-0000-0000-000000000000','authenticated','authenticated','pr-a@ex.com',    now(),now()),
    (ub,   '00000000-0000-0000-0000-000000000000','authenticated','authenticated','pr-b@ex.com',    now(),now());
  -- full_name é coluna gerada (first_name + last_name) desde 20260804000001: gravar nela aborta o teste.
  insert into public.profiles(id, role, first_name, last_name) values
    (ucust,'customer','Cliente','PR'),(ua,'customer','Vendedor','A'),(ub,'customer','Vendedor','B')
    on conflict (id) do update set role = excluded.role, first_name = excluded.first_name, last_name = excluded.last_name;
  insert into public.platform_member_scope (user_id, scope) values
    (ua,'prospects:read'),(ua,'prospects:write'),(ub,'prospects:read'),(ub,'prospects:write');

  insert into public.business_prospect(id, nome_fantasia, cnpj, aeroporto, responsible_id) values
    (l1, 'Lote PR 1', '00.000.000/0004-34', 'PRT', ua),
    (l2, 'Lote PR 2', '00.000.000/0005-15', 'PRT', ua),
    (l3, 'Lote PR 3', '00.000.000/0006-04', 'PRT', ub),
    (l4, 'Lote PR 4', '00.000.000/0007-87', 'PRT', ub);

  -- A: três contatos em dois leads (um repetido em outro dia). B: um contato.
  insert into public.business_prospect_contact (prospect_id, user_id, channel, contact_day) values
    (l1, ua, 'whatsapp', hoje), (l1, ua, 'manual', hoje - 1), (l2, ua, 'whatsapp', hoje),
    (l3, ub, 'whatsapp', hoje);

  -- B vendeu hoje; A vendeu há 40 dias (fora da semana e do mês).
  update public.business_prospect set status = 'ganho' where id in (l3, l1);
  update public.business_prospect set status_changed_at = now() - interval '40 days' where id = l1;

  perform set_config('test.ucust', ucust::text, false);
  perform set_config('test.ua', ua::text, false);
  perform set_config('test.ub', ub::text, false);
end $$;

create or replace function pg_temp.as_user(p_uid text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid)::text, true);
end $$;

select is(
  has_function_privilege('anon', 'public.manager_prospect_ranking(text)', 'execute'),
  false,
  'anon não executa o ranking');

set local role authenticated;

select pg_temp.as_user(current_setting('test.ucust'));
select throws_ok(
  $$ select count(*) from public.manager_prospect_ranking('week') $$,
  'PERM1', null,
  'cliente não lê o ranking');

select pg_temp.as_user(current_setting('test.ua'));
select throws_ok(
  $$ select count(*) from public.manager_prospect_ranking('year') $$,
  '22023', null,
  'período desconhecido é recusado');

select is(
  (select contacted from public.manager_prospect_ranking('all')
    where user_id = current_setting('test.ua')::uuid),
  2,
  'contatados conta leads distintos, não cliques');

select is(
  (select sold from public.manager_prospect_ranking('week')
    where user_id = current_setting('test.ub')::uuid),
  1,
  'venda de hoje entra na semana');

select is(
  (select sold from public.manager_prospect_ranking('week')
    where user_id = current_setting('test.ua')::uuid),
  0,
  'venda de 40 dias atrás não entra na semana');

select is(
  (select sold from public.manager_prospect_ranking('all')
    where user_id = current_setting('test.ua')::uuid),
  1,
  'desde o início conta a venda antiga');

select is(
  (select array_agg(r.uid order by r.ord)
     from public.manager_prospect_ranking('week')
          with ordinality r(uid, full_name, email, avatar_url, contacted, sold, ord)
    where r.uid in (current_setting('test.ua')::uuid, current_setting('test.ub')::uuid)),
  array[current_setting('test.ub')::uuid, current_setting('test.ua')::uuid],
  'na semana, quem vendeu fica acima de quem só contatou');

select is(
  (select count(*)::int from public.manager_prospect_ranking('week')
    where user_id in (current_setting('test.ua')::uuid, current_setting('test.ub')::uuid)),
  2,
  'o vendedor vê o time inteiro, não só a própria linha');

select * from finish();
rollback;
