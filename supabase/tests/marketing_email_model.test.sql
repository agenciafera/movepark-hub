-- pgTAP: modelos de e-mail de campanha e bucket de imagens. Migration 20261211110000.
-- Spec: docs/specs/email-de-campanha-em-blocos.md § 3.3 e § 5.
--   node scripts/pgtap-vivo.mjs supabase/tests/marketing_email_model.test.sql

begin;
select plan(9);
select set_config('request.jwt.claims', '{"role":"service_role"}', true);

select ok((select count(*) from public.marketing_email_model where deleted_at is null
           and name in ('Abandono', 'Segunda compra', 'Feriado')) = 3,
  'os três modelos prontos existem');
select lives_ok($$ select public.marketing_save_email_model(null, 'Teste pgTAP', null, 'Oi {{nome}}', null,
  '[{"type":"titulo","texto":"Oi"}]'::jsonb, null) $$, 'grava modelo novo');
select throws_like($$ select public.marketing_save_email_model(null, '', null, 'Oi', null, '[]'::jsonb, null) $$,
  '%precisa de nome%', 'modelo sem nome é recusado');
select throws_like($$ select public.marketing_save_email_model(null, 'X', null, 'Oi', null, '{"a":1}'::jsonb, null) $$,
  '%lista de blocos%', 'blocos fora de lista são recusados');
select is((select count(*)::int from public.marketing_audit_log where action = 'email_model.create'
           and entity_id = (select id from public.marketing_email_model where name = 'Teste pgTAP')), 1,
  'a gravação fica na auditoria');
select lives_ok($$ select public.marketing_delete_email_model(
  (select id from public.marketing_email_model where name = 'Teste pgTAP'), null) $$, 'apaga sem perder o registro');
select is((select deleted_at is not null from public.marketing_email_model where name = 'Teste pgTAP'), true,
  'o modelo apagado continua na tabela, marcado');
select is((select public from storage.buckets where id = 'marketing-media'), true, 'bucket de imagens é público');
select is((select allowed_mime_types from storage.buckets where id = 'marketing-media'),
  array['image/jpeg', 'image/png'], 'bucket só aceita JPG e PNG');

select * from finish();
rollback;
