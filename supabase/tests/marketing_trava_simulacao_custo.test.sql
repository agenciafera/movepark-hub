-- pgTAP: campanha não mistura estacionamento, respeita o teto por execução, simula sem gravar e
-- guarda o custo. Migration 20261211100000_marketing_trava_simulacao_custo.
-- Spec: docs/specs/marketing-automation.md § 7.5 a § 7.8.
--   node scripts/pgtap-vivo.mjs supabase/tests/marketing_trava_simulacao_custo.test.sql

begin;
select plan(16);

-- ── Fixture: duas empresas, uma unidade cada, quatro clientes ───────────────
-- a1 e a2 só compraram na A, b1 só na B, ab comprou 1 vez na A e 3 na B.
do $$
declare
  ca uuid := gen_random_uuid();
  cb uuid := gen_random_uuid();
  la uuid := gen_random_uuid();
  lb uuid := gen_random_uuid();
  seg uuid := gen_random_uuid();
  seg_ab uuid := gen_random_uuid();
  u uuid;
  i int;
  rec record;
begin
  insert into public.company(id, name, slug, status, onboarding_status) values
    (ca, 'Trava Empresa A', 'trava-empresa-a', 'active', 'active'),
    (cb, 'Trava Empresa B', 'trava-empresa-b', 'active', 'active');
  insert into public.location(id, company_id, name, slug, status, photos, checkout_mode) values
    (la, ca, 'Trava Unidade A', 'trava-unidade-a', 'active', '["/Estacionamentos/seed/foto-de-teste.webp"]'::jsonb, 'hub'),
    (lb, cb, 'Trava Unidade B', 'trava-unidade-b', 'active', '["/Estacionamentos/seed/foto-de-teste.webp"]'::jsonb, 'hub');

  for rec in
    select * from (values
      ('trava-a1@ex.com', 1, 0), ('trava-a2@ex.com', 1, 0), ('trava-b1@ex.com', 0, 1), ('trava-ab@ex.com', 1, 3)
    ) as t(email, em_a, em_b)
  loop
    u := gen_random_uuid();
    insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at)
      values (u, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
              rec.email, now(), now());
    insert into public.profiles(id, role) values (u, 'customer') on conflict (id) do nothing;
    for i in 1..rec.em_a loop
      insert into public.booking(code, profile_id, location_id, status, total_amount, customer_email,
                                 created_at, check_in_at, check_out_at)
      values ('MP-TRAVA-A-' || split_part(rec.email, '@', 1) || i, u, la, 'completed', 100, rec.email,
              now() - interval '3 days', now() - interval '2 days', now() - interval '1 day');
    end loop;
    for i in 1..rec.em_b loop
      insert into public.booking(code, profile_id, location_id, status, total_amount, customer_email,
                                 created_at, check_in_at, check_out_at)
      values ('MP-TRAVA-B-' || split_part(rec.email, '@', 1) || i, u, lb, 'completed', 100, rec.email,
              now() - interval '3 days', now() - interval '2 days', now() - interval '1 day');
    end loop;
    insert into public.marketing_contact (contact_key, marketing_email, email_consent)
      values (rec.email, rec.email, true)
      on conflict (contact_key) do update set email_consent = true, marketing_email = excluded.marketing_email;
  end loop;

  insert into public.marketing_segment(id, name, slug, definition) values
    (seg, 'Trava todos', 'trava-todos',
     '{"match":"all","rules":[{"field":"bookings_count","op":"gte","value":1}]}'::jsonb),
    (seg_ab, 'Trava ab', 'trava-ab',
     '{"match":"all","rules":[{"field":"email","op":"eq","value":"trava-ab@ex.com"}]}'::jsonb);

  perform set_config('test.la', la::text, false);
  perform set_config('test.lb', lb::text, false);
  perform set_config('test.seg', seg::text, false);
  perform set_config('test.seg_ab', seg_ab::text, false);
end $$;

-- ── 1. Escopo ────────────────────────────────────────────────────────────────
select ok(public.marketing_scope_problem(null) is not null, 'campanha sem unidade tem problema de escopo');
select is(public.marketing_scope_problem(array[current_setting('test.la')::uuid]), null,
  'uma unidade de uma empresa é escopo válido');
select ok(public.marketing_scope_problem(array[current_setting('test.la')::uuid, current_setting('test.lb')::uuid])
            like '%empresas diferentes%',
  'unidades de duas empresas são recusadas');

select throws_ok(
  format($$insert into public.marketing_campaign(name, slug, segment_id, location_ids)
           values ('Trava mista', 'trava-mista', %L, array[%L, %L]::uuid[])$$,
         current_setting('test.seg'), current_setting('test.la'), current_setting('test.lb')),
  'P0001', null,
  'gravar campanha com unidades de duas empresas é recusado');

-- ── 2. Matrícula sem escopo ──────────────────────────────────────────────────
insert into public.marketing_campaign(id, name, slug, segment_id, send_cap)
  values ('11111111-0000-4000-8000-000000000001', 'Trava sem unidade', 'trava-sem-unidade',
          current_setting('test.seg')::uuid, 10);
select throws_like(
  $$select public.marketing_enroll_campaign('11111111-0000-4000-8000-000000000001')$$,
  '%não tem estacionamento%',
  'matricular campanha sem unidade é recusado (nunca pega a rede inteira)');
select is((select count(*)::int from public.marketing_campaign_eligible('11111111-0000-4000-8000-000000000001')), 0,
  'sem escopo ninguém é elegível, nem chamando a função direto');

-- ── 3. Simulação não grava ───────────────────────────────────────────────────
insert into public.marketing_campaign(id, name, slug, segment_id, send_cap, location_ids)
  values ('11111111-0000-4000-8000-000000000002', 'Trava A', 'trava-a',
          current_setting('test.seg')::uuid, 10, array[current_setting('test.la')::uuid]);
select set_config('request.jwt.claims', '{"role":"service_role"}', true);

select is((public.marketing_simulate_campaign('11111111-0000-4000-8000-000000000002') ->> 'eligible_total')::int, 3,
  'a simulação conta só os clientes da empresa A (a1, a2 e ab)');
select is((select count(*)::int from public.marketing_enrollment
            where campaign_id = '11111111-0000-4000-8000-000000000002'), 0,
  'simular não matricula ninguém');
select ok(public.marketing_simulate_campaign('11111111-0000-4000-8000-000000000001') -> 'scope' ->> 'problem' is not null
          and (public.marketing_simulate_campaign('11111111-0000-4000-8000-000000000001') ->> 'eligible_total')::int = 0,
  'a simulação sem unidade mostra o problema e não lista ninguém');

-- ── 4. Teto por execução ─────────────────────────────────────────────────────
update public.app_setting set value = '2' where key = 'marketing_run_audience_cap';
select throws_like(
  $$select public.marketing_enroll_campaign('11111111-0000-4000-8000-000000000002')$$,
  '%acima do teto de 2 por execução%',
  'três pessoas com teto de 2 por execução: recusa em vez de cortar calado');
update public.marketing_campaign set send_cap = 2 where id = '11111111-0000-4000-8000-000000000002';
select is((public.marketing_enroll_campaign('11111111-0000-4000-8000-000000000002') ->> 'enrolled')::int, 2,
  'com o teto da campanha em 2, a execução cabe e matricula 2');
select is((select count(*)::int from public.marketing_enrollment e
             join public.marketing_contact c on c.id = e.contact_id
            where e.campaign_id = '11111111-0000-4000-8000-000000000002'
              and c.contact_key = 'trava-b1@ex.com'), 0,
  'cliente só da empresa B nunca entra na campanha da A');

-- ── 5. O envio lê o documento da unidade da campanha ────────────────────────
insert into public.marketing_campaign(id, name, slug, segment_id, send_cap, location_ids)
  values ('11111111-0000-4000-8000-000000000003', 'Trava ab', 'trava-ab-camp',
          current_setting('test.seg_ab')::uuid, 10, array[current_setting('test.la')::uuid]);
select public.marketing_enroll_campaign('11111111-0000-4000-8000-000000000003');
select is((select (doc ->> 'bookings_count')::int
             from public.marketing_due_enrollments('11111111-0000-4000-8000-000000000003', 10)),
  1,
  'reservas do contato contam só a empresa da campanha (1 na A, não as 3 da B)');

-- ── 6. Custo ─────────────────────────────────────────────────────────────────
insert into public.marketing_message (campaign_id, contact_id, node_id, channel, status, to_address, sent_at, cost_brl)
  select '11111111-0000-4000-8000-000000000003', c.id, 'n1', 'email', 'sent', 'trava-ab@ex.com', now(), 0.000559
  from public.marketing_contact c where c.contact_key = 'trava-ab@ex.com';
select is((public.marketing_campaign_cost('11111111-0000-4000-8000-000000000003') ->> 'custo_brl')::numeric, 0.000559,
  'o gasto da campanha soma o custo gravado em cada envio');
select ok((public.marketing_cost_basis() ->> 'dolar_brl')::numeric > 0,
  'a base de custo tem cotação do dólar');

-- ── 7. A IA não mexe no teto por execução ────────────────────────────────────
select throws_like(
  $$select public.marketing_set_dispatch_config(p_run_cap => 500)$$,
  '%só muda pela tela do Manager%',
  'teto por execução não muda fora da tela do Manager');

select * from finish();
rollback;
