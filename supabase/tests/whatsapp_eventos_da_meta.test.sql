-- pgTAP: avisos de entrega da Meta na mensagem da campanha (entregue, lida, falhou, cobrança).
-- Migration 20261211250000_whatsapp_eventos_da_meta. Spec: docs/specs/whatsapp-meta-templates.md.
--   node scripts/pgtap-vivo.mjs supabase/tests/whatsapp_eventos_da_meta.test.sql

begin;
select plan(10);

do $$
declare
  camp uuid := '22222222-0000-4000-8000-000000000001';
  k uuid;
begin
  insert into public.marketing_campaign(id, name, slug) values (camp, 'Eventos Meta', 'eventos-meta-pgtap');
  insert into public.marketing_contact(contact_key, marketing_phone) values ('5541900000001', '5541900000001')
    returning id into k;
  insert into public.marketing_message(campaign_id, contact_id, node_id, channel, status, to_address, sent_at, cost_brl, provider_id)
  values (camp, k, 'wa', 'whatsapp', 'sent', '5541900000001', now(), 0.34945, 'wamid.A'),
         (camp, k, 'wa', 'whatsapp', 'sent', '5541900000001', now(), 0.34945, 'wamid.B'),
         (camp, k, 'wa', 'whatsapp', 'sent', '5541900000001', now(), 0.34945, 'wamid.C');
end $$;

select set_config('request.jwt.claims', '{"role":"service_role"}', true);

select is(
  (public.marketing_whatsapp_status_apply('[
    {"id":"wamid.A","status":"delivered","timestamp":"1764770000","pricing":{"billable":true,"category":"utility"}},
    {"id":"wamid.A","status":"read","timestamp":"1764770100"},
    {"id":"wamid.B","status":"failed","timestamp":"1764770000","errors":[{"code":131049,"title":"Mensagem não entregue para manter o ecossistema saudável"}]},
    {"id":"wamid.C","status":"delivered","timestamp":"1764770000","pricing":{"billable":false,"category":"service"}},
    {"id":"wamid.NAO_E_CAMPANHA","status":"read","timestamp":"1764770000"}
  ]'::jsonb) ->> 'achados')::int,
  4, 'aplica os avisos das mensagens de campanha e ignora o que não é campanha');

select is((select provider_status from public.marketing_message where provider_id = 'wamid.A'), 'read',
  'lida depois de entregue fica lida');
select ok((select delivered_at is not null and read_at is not null from public.marketing_message where provider_id = 'wamid.A'),
  'guarda quando chegou e quando foi lida');
select is((select cost_brl from public.marketing_message where provider_id = 'wamid.A'), 0.038020::numeric,
  'custo passa a ser o da categoria cobrada (utilidade), não o estimado como marketing');
select is((select status::text from public.marketing_message where provider_id = 'wamid.B'), 'failed',
  'falha na Meta vira falha na campanha');
select is((select cost_brl from public.marketing_message where provider_id = 'wamid.B'), 0::numeric,
  'mensagem que falhou não custa');
select ok((select error like 'meta 131049%' from public.marketing_message where provider_id = 'wamid.B'),
  'guarda o código e o motivo da Meta');
select is((select cost_brl from public.marketing_message where provider_id = 'wamid.C'), 0::numeric,
  'mensagem não cobrada (janela aberta) fica com custo zero');

select is(public.marketing_whatsapp_status_apply('[{"id":"wamid.A","status":"delivered","timestamp":"1764770200"}]'::jsonb) ->> 'achados',
  '1', 'aviso atrasado de entregue não volta a lida para trás');
select is((select provider_status from public.marketing_message where provider_id = 'wamid.A'), 'read',
  'continua lida');

select * from finish();
rollback;
