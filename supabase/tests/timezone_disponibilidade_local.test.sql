-- pgTAP: disponibilidade lida pelo dia local da unidade (19/12/2026).
-- Migration: 20261219120000_timezone_disponibilidade_local.sql. Spec: shared-availability.md.
-- Fixtures próprias, criadas dentro da transação (o seed do CI não tem unidade externa).
--
-- O que este arquivo protege:
--   1. entrada entre 21:00 e 23:59 de Brasília conta o dia local da entrada (o bug pulava esse
--      dia, e a Plenty Park esgotada em 19/12 aparecia com vaga);
--   2. saída entre 21:00 e 23:59, ou exatamente à meia-noite, não inclui o dia seguinte;
--   3. a data mínima é comparada com o dia local da entrada;
--   4. cada vaga usa o fuso da própria unidade, inclusive no availability_batch com várias vagas;
--   5. fuso vazio ou inválido vira America/Sao_Paulo, sem derrubar a leitura;
--   6. o fail-open segue contando os dias do período, agora os locais.
begin;
select plan(30);

do $$
declare
  v_co uuid; v_pt uuid; v_cpt uuid; v_loc uuid; v_lpt uuid; v_todas text := '';
  r record;
begin
  -- Os três campos de white-label são cobrados pelo pré-voo do checkout externo.
  insert into public.company(name, slug, wl_public_domain, wl_domain, wl_tenant_key, wl_sync_enabled,
                             status, onboarding_status)
    values ('Fuso Parceiro', 'tzdisp-parceiro', 'https://tzdisp.movepark.co/', 'tzdisp-app.movepark.co',
            'tzdisp', false, 'active', 'active')
    returning id into v_co;
  insert into public.parking_type(code, name) values ('tzdisp_coberta', 'Fuso Coberta') returning id into v_pt;
  insert into public.company_parking_type(company_id, parking_type_id, base_price, default_capacity)
    values (v_co, v_pt, 40, 50) returning id into v_cpt;

  -- sp: externa em Brasília, esgotada no WL em 19/12.  manaus: a mesma leitura, em outro fuso.
  -- saida: externa esgotada só em 22/12.  fuso: externa com fuso vazio (depois, inválido).
  -- hub: unidade do Hub com a capacidade cheia em 19/12.
  for r in
    select * from (values
      ('sp',     'external', 'America/Sao_Paulo', 50),
      ('manaus', 'external', 'America/Manaus',    50),
      ('saida',  'external', 'America/Sao_Paulo', 50),
      ('fuso',   'external', '',                  50),
      ('hub',    'hub',      'America/Sao_Paulo', 5)
    ) as t(k, modo, tz, cap)
  loop
    -- A foto é obrigatória: sem ela o gatilho trg_photo_gate_location grava is_listed = false já
    -- no INSERT, e a leitura de disponibilidade deixa de enxergar a unidade.
    insert into public.location(company_id, name, slug, checkout_mode, timezone, is_listed, photos)
      values (v_co, 'Fuso ' || r.k, 'tzdisp-' || r.k, r.modo, r.tz, true,
              '["/Estacionamentos/seed/foto-de-teste.webp"]'::jsonb) returning id into v_loc;
    insert into public.location_parking_type(location_id, company_parking_type_id, capacity, is_active,
                                             wl_category_slug, wl_product_slug)
      values (v_loc, v_cpt, r.cap, true, 'tzdisp-' || r.k, 'vaga-coberta') returning id into v_lpt;
    perform set_config('test.' || r.k, v_lpt::text, false);
    perform set_config('test.' || r.k || '_lo', 'tzdisp-' || r.k, false);
    v_todas := v_todas || case when v_todas = '' then '' else ',' end || v_lpt::text;
  end loop;

  update public.location_parking_type set has_minimum_date = true, minimum_date = date '2026-12-19'
   where id = current_setting('test.sp')::uuid;

  perform set_config('test.co', 'tzdisp-parceiro', false);
  perform set_config('test.pt', 'tzdisp_coberta', false);
  perform set_config('test.todas', v_todas, false);
end $$;

-- Leitura do WL feita agora. sp, manaus e fuso: 0 em 19/12 e vaga em 20, 21 e 22/12.
insert into public.location_parking_availability
  (location_parking_type_id, date, booked_count, external_booked_count, wl_capacity, wl_available, reconciled_at)
select current_setting('test.' || u.k)::uuid, d.dia, 0, 0, 40, d.livres, now()
  from (values ('sp'), ('manaus'), ('fuso')) as u(k)
 cross join (values (date '2026-12-19', 0), (date '2026-12-20', 12),
                    (date '2026-12-21', 9), (date '2026-12-22', 7)) as d(dia, livres);
-- saida: vaga em 20 e 21/12, 0 em 22/12.
insert into public.location_parking_availability
  (location_parking_type_id, date, booked_count, external_booked_count, wl_capacity, wl_available, reconciled_at)
values (current_setting('test.saida')::uuid, date '2026-12-20', 0, 0, 40, 5, now()),
       (current_setting('test.saida')::uuid, date '2026-12-21', 0, 0, 40, 5, now()),
       (current_setting('test.saida')::uuid, date '2026-12-22', 0, 0, 40, 0, now());
-- hub: capacidade (5) cheia em 19/12.
insert into public.location_parking_availability (location_parking_type_id, date, booked_count)
values (current_setting('test.hub')::uuid, date '2026-12-19', 5);

create function pg_temp.ca(p_k text, p_in timestamptz, p_out timestamptz) returns jsonb language sql as $$
  select public.check_availability(
    current_setting('test.co'), current_setting('test.' || p_k || '_lo'), current_setting('test.pt'), p_in, p_out)
$$;
create function pg_temp.esgotado(p_k text, p_in timestamptz, p_out timestamptz) returns boolean language sql as $$
  select (pg_temp.ca(p_k, p_in, p_out) ->> 'sold_out')::boolean
$$;
-- O lote é sempre chamado com as cinco vagas juntas: cada asserção prova o fuso por vaga.
create function pg_temp.esgotado_lote(p_k text, p_in timestamptz, p_out timestamptz) returns boolean language sql as $$
  select b.sold_out
    from public.availability_batch(string_to_array(current_setting('test.todas'), ',')::uuid[], p_in, p_out) b
   where b.location_parking_type_id = current_setting('test.' || p_k)::uuid
$$;

-- ── sanidade: as fixtures estão listadas ─────────────────────────────────────
-- Unidade não listada some de check_availability e availability_batch, e todo o resto do arquivo
-- falharia com "have: NULL" sem dizer por quê.
select is(
  (select count(*)::int from public.location l
     join public.company c on c.id = l.company_id
    where c.slug = current_setting('test.co') and l.is_listed and l.status = 'active' and l.deleted_at is null),
  5, 'sanidade: as cinco unidades fixture estão ativas e listadas (is_listed)');

-- ── 0. o fuso da unidade ─────────────────────────────────────────────────────
select is(
  array[public.availability_tz(' America/Manaus '), public.availability_tz(''), public.availability_tz(null),
        public.availability_tz('Marte/Olimpo')],
  array['America/Manaus', 'America/Sao_Paulo', 'America/Sao_Paulo', 'America/Sao_Paulo'],
  'fuso da unidade vale; vazio, nulo ou inválido vira America/Sao_Paulo');

-- ── 1. entrada à noite conta o dia local da entrada ──────────────────────────
select is(pg_temp.esgotado('sp', '2026-12-19T21:00:00-03:00', '2026-12-22T18:00:00-03:00'), true,
  'entrada 19/12 21:00 de Brasília: check_availability vê o 19/12 esgotado no WL');
select is(pg_temp.esgotado_lote('sp', '2026-12-19T21:00:00-03:00', '2026-12-22T18:00:00-03:00'), true,
  'e o availability_batch também');
select is(pg_temp.esgotado('sp', '2026-12-19T23:59:00-03:00', '2026-12-22T18:00:00-03:00'), true,
  'entrada 19/12 23:59 de Brasília: check_availability esgota');
select is(pg_temp.esgotado_lote('sp', '2026-12-19T23:59:00-03:00', '2026-12-22T18:00:00-03:00'), true,
  'idem no availability_batch');
select is(pg_temp.esgotado('sp', '2026-12-20T00:00:00-03:00', '2026-12-22T18:00:00-03:00'), false,
  'entrada 20/12 00:00 de Brasília: o 19/12 fica de fora e há vaga');
select is(pg_temp.esgotado_lote('sp', '2026-12-20T00:00:00-03:00', '2026-12-22T18:00:00-03:00'), false,
  'idem no availability_batch');

-- ── 2. saída à noite ou à meia-noite não inclui o dia seguinte ───────────────
select is(pg_temp.esgotado('saida', '2026-12-20T10:00:00-03:00', '2026-12-21T22:00:00-03:00'), false,
  'saída 21/12 22:00 de Brasília não inclui o 22/12 (check_availability)');
select is(pg_temp.esgotado_lote('saida', '2026-12-20T10:00:00-03:00', '2026-12-21T22:00:00-03:00'), false,
  'idem no availability_batch');
select is(pg_temp.esgotado('saida', '2026-12-20T10:00:00-03:00', '2026-12-22T00:00:00-03:00'), false,
  'saída exatamente 22/12 00:00 de Brasília não inclui o dia da saída (check_availability)');
select is(pg_temp.esgotado_lote('saida', '2026-12-20T10:00:00-03:00', '2026-12-22T00:00:00-03:00'), false,
  'idem no availability_batch');
select is(pg_temp.esgotado('saida', '2026-12-20T10:00:00-03:00', '2026-12-22T08:00:00-03:00'), true,
  'saída 22/12 08:00 inclui o 22/12, esgotado no WL (check_availability)');
select is(pg_temp.esgotado_lote('saida', '2026-12-20T10:00:00-03:00', '2026-12-22T08:00:00-03:00'), true,
  'idem no availability_batch');

-- ── 3. data mínima pelo dia local da entrada ─────────────────────────────────
select is(
  (pg_temp.ca('sp', '2026-12-19T21:00:00-03:00', '2026-12-22T18:00:00-03:00') ->> 'min_date_ok')::boolean, true,
  'data mínima 19/12 e entrada 19/12 21:00 de Brasília: min_date_ok');
select is(
  (pg_temp.ca('sp', '2026-12-18T21:00:00-03:00', '2026-12-22T18:00:00-03:00') ->> 'min_date_ok')::boolean, false,
  'entrada 18/12 21:00 de Brasília ainda é dia 18: antes da data mínima');
select ok(
  pg_temp.ca('sp', '2026-12-18T21:00:00-03:00', '2026-12-22T18:00:00-03:00') -> 'reasons' ? 'min_date',
  'e o motivo min_date vem na resposta');

-- ── 4. cada vaga no fuso da própria unidade ──────────────────────────────────
-- 20/12 00:30 de Brasília ainda é 19/12 23:30 em Manaus.
select is(pg_temp.esgotado('sp', '2026-12-20T00:30:00-03:00', '2026-12-22T18:00:00-03:00'), false,
  'unidade em Brasília: 20/12 00:30 já é dia 20, há vaga (check_availability)');
select is(pg_temp.esgotado('manaus', '2026-12-20T00:30:00-03:00', '2026-12-22T18:00:00-03:00'), true,
  'unidade em Manaus: o mesmo instante ainda é dia 19, esgotado (check_availability)');
select is(pg_temp.esgotado_lote('sp', '2026-12-20T00:30:00-03:00', '2026-12-22T18:00:00-03:00'), false,
  'no mesmo lote, a vaga de Brasília tem vaga');
select is(pg_temp.esgotado_lote('manaus', '2026-12-20T00:30:00-03:00', '2026-12-22T18:00:00-03:00'), true,
  'e a de Manaus está esgotada');

-- ── 5. fuso vazio ou inválido cai em America/Sao_Paulo ───────────────────────
select is(pg_temp.esgotado('fuso', '2026-12-19T21:00:00-03:00', '2026-12-22T18:00:00-03:00'), true,
  'fuso vazio: lê como Brasília (check_availability)');
select is(pg_temp.esgotado_lote('fuso', '2026-12-19T21:00:00-03:00', '2026-12-22T18:00:00-03:00'), true,
  'idem no availability_batch');
update public.location set timezone = 'Marte/Olimpo' where slug = 'tzdisp-fuso';
select is(pg_temp.esgotado('fuso', '2026-12-19T21:00:00-03:00', '2026-12-22T18:00:00-03:00'), true,
  'fuso inválido: não dá erro e lê como Brasília (check_availability)');
select is(pg_temp.esgotado_lote('fuso', '2026-12-19T21:00:00-03:00', '2026-12-22T18:00:00-03:00'), true,
  'idem no availability_batch, sem derrubar as outras vagas do lote');

-- ── 6. unidade hub: a capacidade também é lida pelo dia local ────────────────
select is(pg_temp.esgotado('hub', '2026-12-19T21:00:00-03:00', '2026-12-22T18:00:00-03:00'), true,
  'hub cheia em 19/12: entrada 19/12 21:00 de Brasília esgota');
select is(pg_temp.esgotado_lote('hub', '2026-12-19T21:00:00-03:00', '2026-12-22T18:00:00-03:00'), true,
  'idem no availability_batch');
select is(pg_temp.esgotado('hub', '2026-12-20T00:00:00-03:00', '2026-12-22T18:00:00-03:00'), false,
  'hub: entrada 20/12 00:00 de Brasília não conta o 19/12');

-- ── 7. fail-open segue por dia do período, agora o local ─────────────────────
-- O 19/12 faz parte do período; lido há mais de 60 minutos, o WL não esgota nada.
update public.location_parking_availability set reconciled_at = now() - interval '61 minutes'
 where location_parking_type_id = current_setting('test.sp')::uuid and date = date '2026-12-19';
select is(pg_temp.esgotado('sp', '2026-12-19T21:00:00-03:00', '2026-12-22T18:00:00-03:00'), false,
  'o dia local da entrada lido há mais de 60 minutos: o WL não esgota nada (check_availability)');
select is(pg_temp.esgotado_lote('sp', '2026-12-19T21:00:00-03:00', '2026-12-22T18:00:00-03:00'), false,
  'idem no availability_batch');

select * from finish();
rollback;
