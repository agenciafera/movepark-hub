-- pgTAP: catálogo de templates do WhatsApp, telefones de teste só pela tela e consentimento padrão
-- do cliente novo. Migrations 20261211210000_whatsapp_template_catalogo e
-- 20261211220000_marketing_consentimento_padrao. Spec: docs/specs/whatsapp-meta-templates.md.
--   node scripts/pgtap-vivo.mjs supabase/tests/whatsapp_template_catalogo.test.sql

begin;
select plan(11);

-- ── Fixture: um hub_admin, um cliente e um template ─────────────────────────
do $$
declare
  adm uuid := gen_random_uuid();
  cli uuid := gen_random_uuid();
begin
  insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at) values
    (adm, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'wa-adm@ex.com', now(), now()),
    (cli, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'wa-cli@ex.com', now(), now());
  insert into public.profiles(id, role) values (adm, 'hub_admin'), (cli, 'customer')
    on conflict (id) do update set role = excluded.role;
  insert into public.whatsapp_template(name, language, status, category)
    values ('teste_pgtap_wa', 'pt_BR', 'APPROVED', 'UTILITY');
  perform set_config('test.adm', adm::text, false);
  perform set_config('test.cli', cli::text, false);
end $$;

-- ── 1. Consentimento padrão do cliente novo ─────────────────────────────────
insert into public.marketing_contact (contact_key, marketing_email) values ('wa-novo@ex.com', 'wa-novo@ex.com');
select ok((select email_consent and whatsapp_consent from public.marketing_contact where contact_key = 'wa-novo@ex.com'),
  'contato novo nasce com e-mail e WhatsApp aceitos');
select ok((select consent_source like 'aviso no checkout%' from public.marketing_contact where contact_key = 'wa-novo@ex.com'),
  'a origem do aceite é o aviso do checkout');

-- ── 2. Botão da conta liga e desliga os dois canais ─────────────────────────
insert into public.marketing_contact (contact_key, profile_id, marketing_email)
  values (public.marketing_contact_key('wa-cli@ex.com', null, current_setting('test.cli')::uuid),
          current_setting('test.cli')::uuid, 'wa-cli@ex.com')
  on conflict (contact_key) do nothing;
update public.profiles set preferences = '{"notifications": {"email_offers": false}}'::jsonb
 where id = current_setting('test.cli')::uuid;
select ok((select not email_consent and not whatsapp_consent from public.marketing_contact
            where profile_id = current_setting('test.cli')::uuid),
  'desligar ofertas na conta tira e-mail e WhatsApp');
update public.profiles set preferences = '{"notifications": {"email_offers": true}}'::jsonb
 where id = current_setting('test.cli')::uuid;
select ok((select email_consent and whatsapp_consent from public.marketing_contact
            where profile_id = current_setting('test.cli')::uuid),
  'religar ofertas na conta devolve os dois canais');

-- ── 3. Telefones de teste só pela tela ──────────────────────────────────────
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select throws_like(
  $$select public.marketing_set_dispatch_config(p_test_phones => '11999990000')$$,
  '%só mudam pela tela do Manager%',
  'pela IA (service_role) a lista de telefones de teste não muda');

select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('test.adm'), 'role', 'authenticated')::text, true);
select throws_like(
  $$select public.marketing_set_dispatch_config(p_test_phones => '123')$$,
  '%Telefone de teste inválido%',
  'telefone sem DDD é recusado');
select is(public.marketing_set_dispatch_config(p_test_phones => '(11) 99999-0000') -> 'test_phones',
  '["final 0000"]'::jsonb,
  'o hub_admin grava pela tela e a config mostra só os 4 finais');
select is((select value from public.app_setting where key = 'marketing_test_phones'), '5511999990000',
  'o telefone é gravado com 55 e só dígitos');

-- ── 4. Leitura do catálogo ──────────────────────────────────────────────────
set local role authenticated;
select is((select count(*)::int from public.whatsapp_template where name = 'teste_pgtap_wa'), 1,
  'quem gerencia marketing lê o catálogo');
select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('test.cli'), 'role', 'authenticated')::text, true);
select is((select count(*)::int from public.whatsapp_template), 0,
  'cliente não lê o catálogo');
select throws_like(
  $$insert into public.whatsapp_template(name, language, status) values ('x', 'pt_BR', 'APPROVED')$$,
  '%permission denied%',
  'ninguém grava no catálogo pela API: só as Edges');
reset role;

select * from finish();
rollback;
