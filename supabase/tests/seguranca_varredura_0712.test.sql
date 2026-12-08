-- pgTAP: furos da varredura automatizada de 07-08/12/2026.
-- Migration: 20261211450000_seguranca_varredura_0712.sql.
--
-- O que este arquivo protege:
--   1. cartão salvo não nasce nem muda de token, bandeira, final ou titular pelo cliente: ele só
--      marca padrão e remove o próprio cartão vivo;
--   2. as colunas internas de `company` chegam ao parceiro só da empresa dele (todas ao hub_admin),
--      e o cliente comum não recebe nenhuma; `company_has_wl` segue funcionando para o logado;
--   3. CPF/CNPJ gravado pelo cliente exige dígito verificador.
-- A origem forjada da reserva é coberta no `deno test` da create-booking.

begin;
select plan(18);

do $$
declare
  v_admin uuid := gen_random_uuid();
  v_cust uuid := gen_random_uuid();
  v_outro uuid := gen_random_uuid();
  v_parc uuid := gen_random_uuid();
  v_company uuid;
  v_company2 uuid;
  v_pm uuid;
  v_pm_outro uuid;
begin
  insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at) values
    (v_admin,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','sv-admin@ex.com',now(),now()),
    (v_cust,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','sv-cust@ex.com',now(),now()),
    (v_outro,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','sv-outro@ex.com',now(),now()),
    (v_parc,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','sv-parc@ex.com',now(),now());
  insert into public.profiles(id, role) values
    (v_admin,'hub_admin'), (v_cust,'customer'), (v_outro,'customer'), (v_parc,'company_operator')
    on conflict (id) do update set role = excluded.role;

  insert into public.company(name, slug, wl_domain, monthly_revenue_goal_cents)
    values ('SV Parceiro', 'sv-parceiro', 'sv-app.movepark.co', 500000) returning id into v_company;
  insert into public.company(name, slug, wl_domain, monthly_revenue_goal_cents)
    values ('SV Outro', 'sv-outro', 'sv2-app.movepark.co', 900000) returning id into v_company2;
  insert into public.profile_company(profile_id, company_id, role) values (v_parc, v_company, 'operator');

  insert into public.payment_method(profile_id, provider, provider_token, brand, last4, is_default)
    values (v_cust, 'pagarme', 'card_real', 'visa', '4242', false) returning id into v_pm;
  insert into public.payment_method(profile_id, provider, provider_token, brand, last4, is_default)
    values (v_outro, 'pagarme', 'card_outro', 'visa', '1111', true) returning id into v_pm_outro;

  perform set_config('test.admin', v_admin::text, false);
  perform set_config('test.cust', v_cust::text, false);
  perform set_config('test.parc', v_parc::text, false);
  perform set_config('test.company', v_company::text, false);
  perform set_config('test.company2', v_company2::text, false);
  perform set_config('test.pm', v_pm::text, false);
  perform set_config('test.pm_outro', v_pm_outro::text, false);
end $$;

-- ── 1. payment_method ────────────────────────────────────────────────────────
select ok(
  not has_table_privilege('anon', 'public.payment_method', 'select')
  and not has_table_privilege('anon', 'public.payment_method', 'insert'),
  'anon não lê nem grava cartão');
select ok(
  not has_table_privilege('authenticated', 'public.payment_method', 'insert')
  and not has_table_privilege('authenticated', 'public.payment_method', 'delete')
  and not has_column_privilege('authenticated', 'public.payment_method', 'provider_token', 'update')
  and not has_column_privilege('authenticated', 'public.payment_method', 'last4', 'update')
  and has_column_privilege('authenticated', 'public.payment_method', 'is_default', 'update')
  and has_column_privilege('authenticated', 'public.payment_method', 'deleted_at', 'update'),
  'logado só atualiza is_default e deleted_at');

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.cust'))::text, true);

select throws_ok(
  format($$ insert into public.payment_method(profile_id, provider, provider_token, brand, last4)
            values (%L, 'pagarme', 'card_FORGED1', 'visa', '0000') $$, current_setting('test.cust')),
  '42501', null, 'regressão: cliente não cria cartão forjado');
select throws_ok(
  format($$ update public.payment_method set holder_name = repeat('X', 120) where id = %L $$, current_setting('test.pm')),
  '42501', null, 'regressão: cliente não edita titular, token ou final');
select lives_ok(
  format($$ update public.payment_method set is_default = true where id = %L $$, current_setting('test.pm')),
  'cliente marca o próprio cartão como padrão');

update public.payment_method set is_default = false where id = current_setting('test.pm_outro')::uuid;
reset role;
select is(
  (select is_default from public.payment_method where id = current_setting('test.pm_outro')::uuid),
  true, 'cartão de outro cliente não muda');
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.cust'))::text, true);

select lives_ok(
  format($$ update public.payment_method set deleted_at = now() where id = %L $$, current_setting('test.pm')),
  'cliente remove o próprio cartão');
update public.payment_method set deleted_at = null where id = current_setting('test.pm')::uuid;
reset role;
select isnt(
  (select deleted_at from public.payment_method where id = current_setting('test.pm')::uuid),
  null, 'cartão removido não volta pela tela');

-- ── 2. company ───────────────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.cust'))::text, true);
select throws_ok(
  $$ select wl_domain from public.company limit 1 $$,
  '42501', null, 'regressão: cliente não lê o domínio do backoffice do white-label');
select throws_ok(
  $$ select monthly_revenue_goal_cents from public.company limit 1 $$,
  '42501', null, 'regressão: cliente não lê a meta de faturamento do parceiro');
select is(
  (select count(*)::int from public.company_private_fields(
     array[current_setting('test.company')::uuid, current_setting('test.company2')::uuid])),
  0, 'cliente não recebe campo interno de empresa nenhuma pela RPC');
select is(
  public.company_has_wl(current_setting('test.company')::uuid),
  true, 'company_has_wl segue funcionando para o logado');

select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.parc'))::text, true);
select is(
  (select string_agg(wl_domain || '|' || monthly_revenue_goal_cents, ',')
     from public.company_private_fields(
       array[current_setting('test.company')::uuid, current_setting('test.company2')::uuid])),
  'sv-app.movepark.co|500000', 'parceiro recebe só a própria empresa');

select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.admin'))::text, true);
select is(
  (select count(*)::int from public.company_private_fields(
     array[current_setting('test.company')::uuid, current_setting('test.company2')::uuid])),
  2, 'hub_admin recebe todas');
reset role;

-- ── 3. CPF/CNPJ ──────────────────────────────────────────────────────────────
select is(
  array[public.tax_document_is_valid('529.982.247-25'), public.tax_document_is_valid('11.222.333/0001-81'),
        public.tax_document_is_valid('11111111111'), public.tax_document_is_valid('52998224726'),
        public.tax_document_is_valid('123')],
  array[true, true, false, false, false], 'validador confere o dígito verificador');

set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.cust'))::text, true);
select throws_ok(
  format($$ update public.profiles set tax_id = '11111111111' where id = %L $$, current_setting('test.cust')),
  '22023', null, 'regressão: cliente não grava CPF falso no perfil');
select lives_ok(
  format($$ update public.profiles set tax_id = '52998224725' where id = %L $$, current_setting('test.cust')),
  'CPF válido passa');
reset role;

select ok(
  exists (select 1 from pg_trigger where tgname = 'booking_guard_customer_tax_id'
            and tgrelid = 'public.booking'::regclass),
  'o mesmo guarda cobre o CPF da reserva');

select * from finish();
rollback;
