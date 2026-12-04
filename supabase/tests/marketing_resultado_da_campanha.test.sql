-- pgTAP: resultado da campanha (entrega, abertura, clique e reservas pagas pelo último toque).
-- Migration 20261211310000_marketing_resultado_da_campanha. Spec: marketing-resultado-da-campanha.md.
-- Roda no banco de produção sem deixar rastro:
--   node scripts/pgtap-vivo.mjs supabase/tests/marketing_resultado_da_campanha.test.sql

begin;
select plan(26);

-- ── Preparo ──────────────────────────────────────────────────────────────────
-- Duas unidades de empresas diferentes. Campanhas A e B da empresa 1, campanha C da empresa 2.
create temp table rc (k text primary key, v uuid);

do $$
declare
  v_la uuid;
  v_lb uuid;
  v_email text;
  v_uid uuid;
begin
  select l.id into v_la from public.location l where l.deleted_at is null order by l.created_at limit 1;
  select l.id into v_lb from public.location l
   where l.deleted_at is null
     and l.company_id <> (select company_id from public.location where id = v_la)
   order by l.created_at limit 1;
  insert into rc values ('la', v_la), ('lb', v_lb);

  insert into rc values ('camp_a', gen_random_uuid()), ('camp_b', gen_random_uuid()), ('camp_c', gen_random_uuid());
  insert into public.marketing_campaign (id, name, slug, location_ids, canvas) values
    ((select v from rc where k = 'camp_a'), 'RC A', 'rc-a-pgtap', array[v_la],
     '{"nodes":[{"id":"e","type":"email","data":{"blocks":[{"type":"cupom","codigo":"rcvolta10"}]}}],"edges":[]}'::jsonb),
    ((select v from rc where k = 'camp_b'), 'RC B', 'rc-b-pgtap', array[v_la], '{"nodes":[],"edges":[]}'::jsonb),
    ((select v from rc where k = 'camp_c'), 'RC C', 'rc-c-pgtap', array[v_lb], '{"nodes":[],"edges":[]}'::jsonb);

  foreach v_email in array array['rc1@ex.com', 'rc2@ex.com', 'rc3@ex.com', 'rc4@ex.com'] loop
    v_uid := gen_random_uuid();
    insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at)
      values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_email, now(), now());
    insert into public.profiles(id, role) values (v_uid, 'customer') on conflict (id) do nothing;
    insert into rc values ('uid:' || v_email, v_uid);
    insert into public.marketing_contact (contact_key, marketing_email, source)
      values (v_email, v_email, 'booking')
      on conflict (contact_key) do update set marketing_email = excluded.marketing_email;
    insert into rc values ('k:' || v_email, (select id from public.marketing_contact where contact_key = v_email));
  end loop;
end $$;

-- Toques. rc1: B há 5 dias e A há 3 dias (clicou). rc2: A há 10 dias. rc3: A há 3 dias e B há 1 dia.
-- rc4: A há 2 dias, comprou com o cupom da campanha sem clicar. Um e-mail de A falhou.
insert into public.marketing_message (id, campaign_id, contact_id, node_id, channel, status, to_address,
                                      sent_at, cost_brl, provider_id, track_code)
select gen_random_uuid(), (select v from rc where k = t.camp), (select v from rc where k = 'k:' || t.email), 'e',
       'email', t.status::public.marketing_message_status, t.email, now() + t.quando, t.custo, t.ses, t.trk
from (values
  ('camp_a', 'rc1@ex.com', 'sent', interval '-3 days', 0.01, 'ses-rc-1', 'RcTrack001'),
  ('camp_a', 'rc2@ex.com', 'sent', interval '-10 days', 0.01, 'ses-rc-2', null),
  ('camp_a', 'rc3@ex.com', 'sent', interval '-3 days', 0.01, null, null),
  ('camp_b', 'rc3@ex.com', 'sent', interval '-1 day', 0.01, null, null),
  ('camp_b', 'rc1@ex.com', 'sent', interval '-5 days', 0.01, null, null),
  ('camp_a', 'rc4@ex.com', 'sent', interval '-2 days', 0.01, null, null),
  ('camp_a', 'rc4@ex.com', 'failed', interval '-2 days', null, null, null),
  ('camp_c', 'rc2@ex.com', 'sent', interval '-1 day', 0.01, null, null)
) as t(camp, email, status, quando, custo, ses, trk);

insert into public.marketing_link (code, message_id, campaign_id, url)
select 'RcLink0001', m.id, m.campaign_id, 'https://movepark.co/estacionamentos/x'
from public.marketing_message m
where m.campaign_id = (select v from rc where k = 'camp_a') and m.to_address = 'rc1@ex.com';

-- Reservas pagas (valores quebrados para nenhuma reserva real casar).
insert into public.booking (code, profile_id, location_id, customer_email, status, total_amount,
                            created_at, check_in_at, check_out_at, fare_tier, origin)
select b.code, (select v from rc where k = 'uid:' || b.email), (select v from rc where k = b.loc), b.email,
       b.status::public.booking_status, b.total, now() + b.criada, now() + interval '5 days',
       now() + interval '8 days', 'basica'::public.fare_tier, 'hub_direct'
from (values
  ('MP-RC-1', 'rc1@ex.com', 'la', 'completed', 201.13, interval '-1 day'),
  ('MP-RC-2', 'rc2@ex.com', 'la', 'completed', 152.17, interval '-1 hour'),
  ('MP-RC-3', 'rc3@ex.com', 'la', 'completed', 303.19, interval '-12 hours'),
  ('MP-RC-4', 'rc4@ex.com', 'la', 'completed', 404.23, interval '-1 day'),
  ('MP-RC-5', 'rc2@ex.com', 'lb', 'completed', 99.29, interval '-1 hour'),
  ('MP-RC-6', 'rc1@ex.com', 'la', 'pending', 55.31, interval '-1 hour')
) as b(code, email, loc, status, total, criada);

insert into public.coupon (code, discount_type, discount_value, is_active, funded_by)
values ('RCVOLTA10', 'percent', 10, true, 'platform');
insert into public.booking_coupon (booking_id, coupon_id, discount_applied)
select b.id, c.id, 40.42 from public.booking b, public.coupon c where b.code = 'MP-RC-4' and c.code = 'RCVOLTA10';

-- ── 1. Clique e abertura pelo worker (chave anon) ───────────────────────────
set local role anon;
select is(public.marketing_link_click('RcLink0001', false), 'https://movepark.co/estacionamentos/x',
  'robô recebe a URL gravada para a prévia');
select is(public.marketing_link_click('RcLink0001', true), 'https://movepark.co/estacionamentos/x',
  'o clique de gente devolve a URL gravada');
select is(public.marketing_link_click('naoexiste1', true), null, 'código desconhecido não leva a lugar nenhum');
select is(public.marketing_link_click('x''; drop--', true), null, 'formato estranho é recusado antes da consulta');
select ok(public.marketing_message_open('RcTrack001', true), 'o pixel marca a abertura');
select ok(not public.marketing_message_open('RcTrack001', false), 'robô no pixel não conta');
reset role;

select is((select click_count from public.marketing_link where code = 'RcLink0001'), 1,
  'só o clique de gente conta');
select ok((select first_clicked_at is not null from public.marketing_link where code = 'RcLink0001'),
  'guarda o primeiro clique');
select is((select open_count from public.marketing_message where track_code = 'RcTrack001'), 1,
  'a abertura conta uma vez por chamada de gente');

-- O clique de rc1 foi antes da compra (há 1 dia): volta o relógio do clique para o teste.
update public.marketing_link set first_clicked_at = now() - interval '2 days' where code = 'RcLink0001';

-- ── 2. O aviso da SES marca a mensagem de e-mail ─────────────────────────────
insert into public.email_event (sns_message_id, event_type, recipient, ses_message_id, occurred_at)
values ('sns-rc-1', 'delivery', 'rc1@ex.com', 'ses-rc-1', now() - interval '3 days'),
       ('sns-rc-2', 'bounce', 'rc2@ex.com', 'ses-rc-2', now() - interval '10 days');
select ok((select delivered_at is not null from public.marketing_message where provider_id = 'ses-rc-1'),
  'a entrega da SES grava delivered_at na mensagem');
select is((select provider_status from public.marketing_message where provider_id = 'ses-rc-2'), 'bounced',
  'a devolução da SES marca a mensagem');

-- ── 3. Resultado ────────────────────────────────────────────────────────────
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
create temp table rc_res as
  select public.marketing_campaign_results((select v from rc where k = 'camp_a')) as r;

select is((select (r -> 'resultado' ->> 'reservas_atribuidas')::int from rc_res), 2,
  'A leva rc1 (último toque, 2 dias) e rc4 (cupom); rc2 passou da janela e rc3 foi de B');
select is((select (r -> 'resultado' ->> 'receita_atribuida')::numeric from rc_res), 605.36,
  'a receita soma só as reservas atribuídas');
select is((select (r -> 'resultado' ->> 'clicaram_e_reservaram')::int from rc_res), 1,
  'rc1 clicou antes de comprar');
select is((select (r -> 'resultado' ->> 'reservas_com_sinal')::int from rc_res), 2,
  'com sinal: o clique de rc1 e o cupom de rc4');
select is((select (r -> 'resultado' ->> 'desconto_cupom_brl')::numeric from rc_res), 40.42,
  'o desconto do cupom da campanha entra no saldo');
select is((select (r -> 'resultado' ->> 'saldo_brl')::numeric from rc_res), 564.90,
  'saldo = receita com sinal - custo - desconto (605,36 - 0,04 - 40,42)');
select is((select (r -> 'resultado' ->> 'pessoas_com_janela_fechada')::int from rc_res), 1,
  'só rc2 já passou dos 7 dias');
select is((select (r -> 'resultado' ->> 'conversao')::numeric from rc_res), 0::numeric,
  'conversão olha só a janela fechada (rc2 não reservou dentro dela)');
select is((select r -> 'engajamento' ->> 'enviadas' from rc_res)::int, 4, 'A mandou 4 mensagens');
select is((select r -> 'engajamento' ->> 'abertas' from rc_res)::int, 1, 'uma aberta (rc1, pelo pixel)');
select is((select r -> 'engajamento' ->> 'falharam' from rc_res)::int, 1, 'uma falhou');

select is((select (public.marketing_campaign_results((select v from rc where k = 'camp_b')) -> 'resultado' ->> 'reservas_atribuidas')::int),
  1, 'B leva rc3, que tocou por último (rc1 tocou B antes de A, então fica com A)');

-- Migration 20261211310200: a conversão aparece quando a PRIMEIRA pessoa passa da janela.
create temp table rc_b as
  select public.marketing_campaign_results((select v from rc where k = 'camp_b')) as r;
select ok((select (r ->> 'conversao_sai_em')::timestamptz between now() + interval '2 days' - interval '1 minute'
                                                         and now() + interval '2 days' + interval '1 minute'
           from rc_b),
  'conversão de B sai quando fecha a janela de rc1 (5 dias atrás + 7), não a do envio mais recente');
select ok((select (r ->> 'janela_aberta_ate')::timestamptz between now() + interval '6 days' - interval '1 minute'
                                                          and now() + interval '6 days' + interval '1 minute'
           from rc_b),
  'janela_aberta_ate continua sendo o fim da janela do envio mais recente');

-- ── 4. Permissões ───────────────────────────────────────────────────────────
select ok(not has_function_privilege('anon', 'public.marketing_campaign_results(uuid, integer)', 'execute')
          and not has_table_privilege('anon', 'public.marketing_link', 'select')
          and not has_function_privilege('authenticated', 'public.email_event_marca_mensagem()', 'execute'),
  'anônimo não lê resultado nem links; o gatilho não é chamável');

select * from finish();
rollback;
