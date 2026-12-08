-- pgTAP: canal de aquisição (docs/specs/canais-de-aquisicao.md).
--
-- `marketing_channel` é a regra única que classifica uma venda (Hub ou white-label) num canal
-- fechado, e `marketing_channel_summary` é a RPC do card "De onde vêm as vendas" e da tool
-- `get_acquisition_channels`. Os casos de classificação são pares reais do banco (dez/2026).
-- Gate: is_hub_admin() ou service_role (ADR-005/ADR-012); customer é barrado com 42501.
-- Transação com rollback.

begin;
set local time zone 'UTC';
select plan(45);

-- ── Assinatura e privilégios ───────────────────────────────────────────────────
select has_function('public', 'marketing_channel', ARRAY['text', 'text', 'text', 'text', 'text', 'text[]'],
  'marketing_channel(origin, utm_source, utm_medium, referrer, click_id_type, company_keys) existe');
select has_function('public', 'marketing_channel_summary',
  ARRAY['timestamptz', 'timestamptz', 'timestamptz', 'timestamptz', 'uuid[]', 'text'],
  'marketing_channel_summary(from, to, compare_from, compare_to, location_ids, source) existe');
select is(
  (select prosecdef from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'marketing_channel_summary'),
  true, 'marketing_channel_summary é SECURITY DEFINER');
select ok(not has_function_privilege('anon',
  'public.marketing_channel_summary(timestamptz, timestamptz, timestamptz, timestamptz, uuid[], text)', 'EXECUTE'),
  'anon NÃO executa marketing_channel_summary');
select ok(has_function_privilege('authenticated',
  'public.marketing_channel_summary(timestamptz, timestamptz, timestamptz, timestamptz, uuid[], text)', 'EXECUTE'),
  'authenticated executa (o gate é o is_hub_admin lá dentro)');
select ok(has_function_privilege('service_role',
  'public.marketing_channel_summary(timestamptz, timestamptz, timestamptz, timestamptz, uuid[], text)', 'EXECUTE'),
  'service_role executa (tool do MCP)');
select is((select is_platform_scope from public.api_scope where scope = 'dashboard:read'), true,
  'dashboard:read é escopo de plataforma');
select is((select count(*)::int from public.company_role_scope where scope = 'dashboard:read'), 0,
  'dashboard:read não entra em papel de empresa');

-- ── Classificação: pares reais ─────────────────────────────────────────────────
-- Mia antes de tudo (origem do bot vence qualquer UTM colado na conversa).
select is(public.marketing_channel('whatsapp-bot', null, null, null, null), 'mia', 'origin whatsapp-bot → mia');
select is(public.marketing_channel('mcp', 'google', 'cpc', null, null), 'mia', 'origin mcp vence utm pago → mia');
select is(public.marketing_channel('web', 'chatbot-movepark', 'bot', null, null), 'mia', 'utm do chatbot → mia');
-- Google Ads: click id ou meio pago.
select is(public.marketing_channel('web', 'google', 'organic', null, 'gclid'), 'google_ads', 'gclid vence o medium organic → google_ads');
select is(public.marketing_channel('web', 'google', 'cpc', null, null), 'google_ads', 'google/cpc → google_ads');
select is(public.marketing_channel('web', 'Google', 'CPC', null, null), 'google_ads', 'caixa alta não importa');
-- Meta Ads.
select is(public.marketing_channel('web', 'fb', 'paid_social', null, null), 'meta_ads', 'fb/paid_social → meta_ads');
select is(public.marketing_channel('web', 'ig', 'organic', null, 'fbclid'), 'meta_ads', 'fbclid → meta_ads');
select is(public.marketing_channel('web', 'facebook_ads', 'cpc', null, null), 'meta_ads', 'facebook_ads → meta_ads');
-- CRM e automação.
select is(public.marketing_channel('web', 'abandoned_order', 'automacao', null, null), 'crm', 'abandono de carrinho → crm');
select is(public.marketing_channel('web', 'newsletter', 'email', null, null), 'crm', 'newsletter/email → crm');
select is(public.marketing_channel('web', 'abandoned_order', 'automacao', null, 'gclid'), 'crm', 'régua de abandono vence o gclid que sobreviveu → crm');
-- Assistentes de IA.
select is(public.marketing_channel('web', 'chatgpt.com', 'referral', null, null), 'ia', 'chatgpt.com → ia');
select is(public.marketing_channel('web', null, null, 'https://www.perplexity.ai/search/x', null), 'ia', 'referrer perplexity → ia');
-- Site Movepark e site do parceiro.
select is(public.marketing_channel('web', 'movepark.co', 'referral', null, null), 'site_movepark', 'movepark.co → site_movepark');
select is(public.marketing_channel('web', 'pareseguro.com', 'referral', null, null, ARRAY['pareseguro']), 'site_parceiro',
  'pareseguro.com com chave da empresa → site_parceiro');
select is(public.marketing_channel('web', 'header-site', 'referral', null, null), 'site_parceiro', 'header-site → site_parceiro');
select is(public.marketing_channel('web', null, null, 'https://www.aeroparkgru.com.br/reservar', null, ARRAY['aeroparkgru', 'aeropark']),
  'site_parceiro', 'referrer do site do parceiro (chave) → site_parceiro');
select is(public.marketing_channel('web', 'direct', 'none', 'https://aeroparking.com.br/', null, ARRAY['aeroparking']), 'site_parceiro',
  'direct/none vindo do site do parceiro → site_parceiro');
select is(public.marketing_channel('web', 'ig', 'social', 'https://aeroparking.com.br/', null, ARRAY['aeroparking']), 'social_organico',
  'ig/social vindo do site do parceiro continua Instagram');
-- Busca orgânica e social orgânico.
select is(public.marketing_channel('web', 'google', 'organic', null, null), 'busca_organica', 'google/organic → busca_organica');
select is(public.marketing_channel('web', 'com.google.android.googlequicksearchbox', 'referral', null, null), 'busca_organica',
  'app de busca do Android → busca_organica');
select is(public.marketing_channel('web', null, null, 'https://www.bing.com/search?q=x', null), 'busca_organica', 'referrer bing → busca_organica');
select is(public.marketing_channel('web', 'instagram', 'social', null, null), 'social_organico', 'instagram/social → social_organico');
select is(public.marketing_channel('web', null, null, 'https://l.instagram.com/', null), 'social_organico', 'referrer instagram → social_organico');
-- Direto e outro.
select is(public.marketing_channel('web', null, null, null, null), 'direto', 'nada → direto');
select is(public.marketing_channel('web', 'direct', 'none', null, null), 'direto', 'direct/none → direto');
select is(public.marketing_channel('web', 'parceiro-desconhecido', 'banner', null, null), 'outro', 'fonte desconhecida → outro');
select is(public.marketing_channel_label('mia'), 'Mia (WhatsApp e chat)', 'rótulo da Mia');
select is(public.marketing_channel_label('xpto'), 'Outro', 'canal fora da lista cai em Outro');

-- ── Fixture: hub_admin, customer, empresa, unidade, reservas Hub e WL ──────────
do $$
declare
  ua uuid := gen_random_uuid();
  uc uuid := gen_random_uuid();
  v_company uuid;
  v_loc uuid;
  v_code text := 'MCH' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_from timestamptz := '2030-01-01 00:00+00';
begin
  insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at) values
    (ua, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mch-admin@ex.com', now(), now()),
    (uc, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'mch-cust@ex.com', now(), now());
  insert into public.profiles(id, role) values (ua, 'hub_admin'), (uc, 'customer')
    on conflict (id) do update set role = excluded.role;

  insert into public.company (name, slug) values ('Canal Teste Park', 'canal-teste-' || v_code)
    returning id into v_company;
  insert into public.location (company_id, name, slug, timezone)
    values (v_company, 'Canal Teste Loc', 'canal-teste-loc-' || v_code, 'America/Sao_Paulo')
    returning id into v_loc;

  -- Hub: duas pagas no Google Ads (R$ 300), uma pendente (fora da receita), uma da Mia (R$ 150),
  -- e uma paga no período ANTERIOR pela Mia (R$ 50), para a variação.
  insert into public.booking (code, profile_id, location_id, check_in_at, check_out_at, status,
                              total_amount, passenger_count, origin, utm_source, utm_medium, created_at)
  values
    ('MP-' || v_code || '-1', uc, v_loc, v_from + interval '10 days', v_from + interval '12 days', 'confirmed', 100, 1, 'web', 'google', 'cpc', v_from + interval '1 day'),
    ('MP-' || v_code || '-2', uc, v_loc, v_from + interval '10 days', v_from + interval '12 days', 'completed', 200, 1, 'web', 'google', 'cpc', v_from + interval '9 days'),
    ('MP-' || v_code || '-3', uc, v_loc, v_from + interval '10 days', v_from + interval '12 days', 'pending', 999, 1, 'web', 'google', 'cpc', v_from + interval '2 days'),
    ('MP-' || v_code || '-4', uc, v_loc, v_from + interval '10 days', v_from + interval '12 days', 'confirmed', 150, 1, 'whatsapp-bot', null, null, v_from + interval '3 days'),
    ('MP-' || v_code || '-5', uc, v_loc, v_from + interval '10 days', v_from + interval '12 days', 'confirmed', 50, 1, 'whatsapp-bot', null, null, v_from - interval '5 days');

  -- White-label: uma confirmada do site do parceiro (R$ 80), uma duplicada (fora).
  insert into public.wl_booking(company_id, location_id, wl_order_id, wl_order_number, status, check_in_at, check_out_at,
                                wl_created_at, paid_total_cents, is_duplicate, utm)
  values
    (v_company, v_loc, -920001, v_code || '-W1', 'confirmed', v_from + interval '10 days', v_from + interval '12 days',
     v_from + interval '4 days', 8000, false, '{"utm_source": "header-site", "utm_medium": "referral"}'::jsonb),
    (v_company, v_loc, -920002, v_code || '-W2', 'confirmed', v_from + interval '10 days', v_from + interval '12 days',
     v_from + interval '4 days', 8000, true, '{"utm_source": "header-site", "utm_medium": "referral"}'::jsonb);

  perform set_config('test.ua', ua::text, false);
  perform set_config('test.uc', uc::text, false);
  perform set_config('test.loc', v_loc::text, false);
end $$;

-- ── Gate ───────────────────────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.uc'))::text, true);
select throws_ok(
  $$ select public.marketing_channel_summary('2030-01-01', '2030-01-15') $$,
  '42501', null, 'customer não lê os canais');

select set_config('request.jwt.claims', json_build_object('sub', current_setting('test.ua'))::text, true);
select throws_ok(
  $$ select public.marketing_channel_summary('2030-01-01', '2030-01-15', null, null, null, 'xpto') $$,
  '22023', null, 'p_source fora de hub/wl/all é recusado');

-- ── Números, recortados pela unidade da fixture ────────────────────────────────
select is(
  (select jsonb_path_query_first(r, '$.channels[*] ? (@.channel == "google_ads")')
     from public.marketing_channel_summary('2030-01-01', '2030-01-15', null, null,
            array[current_setting('test.loc')::uuid], 'all') r) - 'label',
  '{"channel": "google_ads", "bookings": 3, "paid": 2, "revenue": 300, "hub_paid": 2, "wl_paid": 0, "prev_paid": 0, "prev_revenue": 0}'::jsonb,
  'google_ads: 3 reservas, 2 pagas, R$ 300 (a pendente fica fora da receita)');

select is(
  (select jsonb_path_query_first(r, '$.channels[*] ? (@.channel == "mia")')
     from public.marketing_channel_summary('2030-01-01', '2030-01-15', null, null,
            array[current_setting('test.loc')::uuid], 'all') r) - 'label',
  '{"channel": "mia", "bookings": 1, "paid": 1, "revenue": 150, "hub_paid": 1, "wl_paid": 0, "prev_paid": 1, "prev_revenue": 50}'::jsonb,
  'mia: 1 paga no período e 1 no anterior (período anterior do mesmo tamanho, calculado)');

select is(
  (select jsonb_path_query_first(r, '$.channels[*] ? (@.channel == "site_parceiro")')
     from public.marketing_channel_summary('2030-01-01', '2030-01-15', null, null,
            array[current_setting('test.loc')::uuid], 'all') r) - 'label',
  '{"channel": "site_parceiro", "bookings": 1, "paid": 1, "revenue": 80, "hub_paid": 0, "wl_paid": 1, "prev_paid": 0, "prev_revenue": 0}'::jsonb,
  'site do parceiro: a venda do white-label entra, a duplicada não');

select is(
  (select r -> 'totals' from public.marketing_channel_summary('2030-01-01', '2030-01-15', null, null,
            array[current_setting('test.loc')::uuid], 'hub') r),
  '{"paid": 3, "revenue": 450, "bookings": 4, "prev_paid": 1, "prev_revenue": 50}'::jsonb,
  'p_source = hub deixa o white-label de fora');

select is(
  (select jsonb_array_length(r -> 'by_week') from public.marketing_channel_summary('2030-01-01', '2030-01-15', null, null,
            array[current_setting('test.loc')::uuid], 'all') r),
  4, 'série semanal: semana de 31/12 (google_ads, mia e site) e semana de 07/01 (google_ads) somam 4 pares semana×canal');

reset role;
select * from finish();
rollback;
