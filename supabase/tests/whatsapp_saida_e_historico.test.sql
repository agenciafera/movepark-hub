-- pgTAP: saída por "parar" no WhatsApp (bloqueio por telefone) e histórico dos templates.
-- Migration 20261211240000_whatsapp_gestao_e_saida. Spec: docs/specs/whatsapp-meta-templates.md.
--   node scripts/pgtap-vivo.mjs supabase/tests/whatsapp_saida_e_historico.test.sql

begin;
select plan(9);

insert into public.marketing_contact (contact_key, marketing_email, marketing_phone)
values ('saida-a@ex.com', 'saida-a@ex.com', '+55 (41) 99876-5432');

select is(public.marketing_phone_match_key('554198765432'), public.marketing_phone_match_key('+55 41 99876-5432'),
  'o número sem o 9 e com o 9 dão a mesma chave');

select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select is((public.marketing_whatsapp_opt_out('554198765432', '{"kind":"api_key","label":"Mia"}'::jsonb) ->> 'contatos')::int, 1,
  'pedir para parar pelo número sem o 9 tira o contato que tem o 9');
select ok((select not whatsapp_consent from public.marketing_contact where contact_key = 'saida-a@ex.com'),
  'o contato fica sem WhatsApp');
select ok((select email_consent from public.marketing_contact where contact_key = 'saida-a@ex.com'),
  'o e-mail continua: parar no WhatsApp vale só para o WhatsApp');
select ok(exists (select 1 from public.marketing_suppression
                   where contact_key = 'saida-a@ex.com' and channel = 'whatsapp'),
  'a supressão do contato entra para o disparo ver');

insert into public.marketing_contact (contact_key, marketing_email, marketing_phone)
values ('saida-b@ex.com', 'saida-b@ex.com', '41998765432');
select ok((select not whatsapp_consent from public.marketing_contact where contact_key = 'saida-b@ex.com'),
  'contato criado depois com o mesmo telefone já nasce sem WhatsApp');

select throws_like(
  $$select public.marketing_whatsapp_opt_out('123')$$,
  '%Telefone inválido%',
  'telefone sem DDD é recusado');

-- ── Quem pode chamar ────────────────────────────────────────────────────────
reset role;
set local role authenticated;
select throws_like(
  $$select public.marketing_whatsapp_opt_out('41998765432')$$,
  '%permission denied%',
  'usuário logado não chama a saída direto: só a Edge do MCP, com o escopo do agente');
select is((select count(*)::int from public.whatsapp_template_event), 0,
  'sem papel de marketing, a história dos templates não aparece');
reset role;

select * from finish();
rollback;
