-- pgTAP: esgotado do white-label nas unidades de checkout externo (19/12/2026).
-- Migration: 20261219100000_wl_disponibilidade_externas.sql. Spec: shared-availability.md.
-- Transação com rollback (sync e mapeamento mudam só dentro dela).
--
-- O que este arquivo protege:
--   1. a unidade externa mapeada entra na reconciliação mesmo com o sync desligado;
--   2. sem sync, `wl_reconcile_apply` NÃO toca em `external_booked_count` nem escreve log,
--      e grava o que o WL diz do dia (ausente vira NULL, nunca 0);
--   3. o WL só esgota a unidade externa com TODOS os dias lidos há menos de 60 minutos e com
--      `wl_available` informado (fail-open estrito);
--   4. unidade `hub` ignora o sinal, e o esgotado de sempre nunca é desfeito;
--   5. com sync, `external_booked_count` e o log seguem como eram.
begin;
select plan(25);

do $$
declare v_ext uuid; v_hub uuid; v_cid uuid; v_hub_cid uuid; v_pt uuid; v_cpt uuid; v_loc uuid; r record;
begin
  -- Fixtures próprias: o seed do CI não tem unidade de checkout externo, e o teste não pode
  -- depender dele. Tudo nasce e morre dentro desta transação.
  insert into public.parking_type(code, name) values ('wlext_coberta', 'WLExt Coberta') returning id into v_pt;

  -- Unidade externa, listada e ativa, mapeada e com o sync desligado. Os três campos de
  -- white-label da empresa são cobrados pelo pré-voo do checkout externo.
  insert into public.company(name, slug, wl_public_domain, wl_domain, wl_tenant_key, wl_sync_enabled,
                             status, onboarding_status)
    values ('WLExt Parceiro', 'wlext-parceiro', 'https://wlext.movepark.co/', 'wlext-app.movepark.co',
            'wlext', false, 'active', 'active')
    returning id into v_cid;
  insert into public.company_parking_type(company_id, parking_type_id, base_price, default_capacity)
    values (v_cid, v_pt, 40, 50) returning id into v_cpt;
  -- A foto é obrigatória: sem ela o gatilho trg_photo_gate_location grava is_listed = false já
  -- no INSERT, e a leitura de disponibilidade deixa de enxergar a unidade.
  insert into public.location(company_id, name, slug, checkout_mode, is_listed, photos)
    values (v_cid, 'WLExt Externa', 'wlext-externa', 'external', true,
            '["/Estacionamentos/seed/foto-de-teste.webp"]'::jsonb) returning id into v_loc;
  insert into public.location_parking_type(location_id, company_parking_type_id, capacity, is_active,
                                           wl_category_slug, wl_product_slug)
    values (v_loc, v_cpt, 50, true, 'wlext-cat', 'wlext-prod') returning id into v_ext;

  -- Unidade hub, listada e ativa, de OUTRA empresa (a de cima fica com o sync desligado).
  insert into public.company(name, slug, status, onboarding_status)
    values ('WLExt Hub', 'wlext-hub', 'active', 'active')
    returning id into v_hub_cid;
  insert into public.company_parking_type(company_id, parking_type_id, base_price, default_capacity)
    values (v_hub_cid, v_pt, 40, 50) returning id into v_cpt;
  insert into public.location(company_id, name, slug, checkout_mode, is_listed, photos)
    values (v_hub_cid, 'WLExt Unidade Hub', 'wlext-unidade-hub', 'hub', true,
            '["/Estacionamentos/seed/foto-de-teste.webp"]'::jsonb) returning id into v_loc;
  insert into public.location_parking_type(location_id, company_parking_type_id, capacity, is_active)
    values (v_loc, v_cpt, 50, true) returning id into v_hub;

  perform set_config('test.ext', v_ext::text, false);
  perform set_config('test.hub', v_hub::text, false);
  perform set_config('test.cid', v_cid::text, false);

  for r in
    select 'ext' as k, lpt.id, c.slug as co, l.slug as lo, pt.code as pt
      from public.location_parking_type lpt
      join public.location l on l.id = lpt.location_id
      join public.company c on c.id = l.company_id
      join public.company_parking_type cpt on cpt.id = lpt.company_parking_type_id
      join public.parking_type pt on pt.id = cpt.parking_type_id
     where lpt.id = v_ext
    union all
    select 'hub', lpt.id, c.slug, l.slug, pt.code
      from public.location_parking_type lpt
      join public.location l on l.id = lpt.location_id
      join public.company c on c.id = l.company_id
      join public.company_parking_type cpt on cpt.id = lpt.company_parking_type_id
      join public.parking_type pt on pt.id = cpt.parking_type_id
     where lpt.id = v_hub
  loop
    perform set_config('test.' || r.k || '_co', r.co, false);
    perform set_config('test.' || r.k || '_lo', r.lo, false);
    perform set_config('test.' || r.k || '_pt', r.pt, false);
  end loop;
end $$;

-- Esgotado de uma vaga no período [hoje+500, hoje+502): dois dias (hoje+500 e hoje+501).
-- Os limites são a meia-noite LOCAL da unidade (as fixtures usam o fuso padrão, America/Sao_Paulo).
-- `(current_date + N)::timestamptz` seria meia-noite em UTC, 21:00 do dia anterior em Brasília, e
-- desde a 20261219120000 o período viraria [hoje+499, hoje+501], com um dia sem linha lida.
create function pg_temp.esgotado(p_k text) returns boolean language sql as $$
  select (public.check_availability(
    current_setting('test.' || p_k || '_co'), current_setting('test.' || p_k || '_lo'),
    current_setting('test.' || p_k || '_pt'),
    ((current_date + 500)::timestamp at time zone 'America/Sao_Paulo'),
    ((current_date + 502)::timestamp at time zone 'America/Sao_Paulo')) ->> 'sold_out')::boolean
$$;
create function pg_temp.esgotado_lote(p_k text) returns boolean language sql as $$
  select sold_out from public.availability_batch(
    array[current_setting('test.' || p_k)::uuid],
    ((current_date + 500)::timestamp at time zone 'America/Sao_Paulo'),
    ((current_date + 502)::timestamp at time zone 'America/Sao_Paulo'))
$$;
create function pg_temp.dia(p_n int) returns text language sql as $$ select (current_date + p_n)::text $$;

-- ── sanidade: as fixtures estão listadas ─────────────────────────────────────
-- Unidade não listada some de check_availability e availability_batch, e os blocos 3 e 4
-- falhariam com "have: NULL" sem dizer por quê.
select is(
  (select count(*)::int from public.location l
     join public.location_parking_type lpt on lpt.location_id = l.id
    where lpt.id in (current_setting('test.ext')::uuid, current_setting('test.hub')::uuid)
      and l.is_listed and l.status = 'active' and l.deleted_at is null),
  2, 'sanidade: as duas unidades fixture estão ativas e listadas (is_listed)');

-- ── 1. colunas e alvo ────────────────────────────────────────────────────────
select has_column('public', 'location_parking_availability', 'wl_available', 'wl_available existe');
select has_column('public', 'location_parking_availability', 'wl_capacity', 'wl_capacity existe');
select has_column('public', 'location_parking_availability', 'reconciled_at', 'reconciled_at por dia existe');
select is(
  (select wl_sync_enabled from public.wl_reconcile_target where location_parking_type_id = current_setting('test.ext')::uuid),
  false, 'unidade externa mapeada entra na reconciliação com o sync desligado');
select ok(
  not has_table_privilege('anon', 'public.wl_reconcile_target', 'select')
  and not has_table_privilege('authenticated', 'public.wl_reconcile_target', 'select'),
  'a view de alvos segue fechada para anon e authenticated');

-- ── 2. sem sync: só o que o WL diz ───────────────────────────────────────────
insert into public.location_parking_availability (location_parking_type_id, date, booked_count, external_booked_count)
values (current_setting('test.ext')::uuid, current_date + 500, 1, 3);

select is(
  public.wl_reconcile_apply(current_setting('test.ext')::uuid, jsonb_build_array(
    jsonb_build_object('date', pg_temp.dia(500), 'external', 40, 'capacity', 40, 'available', 0),
    jsonb_build_object('date', pg_temp.dia(501), 'external', 0, 'capacity', 40, 'available', 12),
    jsonb_build_object('date', pg_temp.dia(510), 'external', 9),
    jsonb_build_object('date', pg_temp.dia(511), 'external', 9, 'capacity', null, 'available', 'muitas'))),
  0, 'sem sync a reconciliação não conta mudança de external');
select is(
  (select array[booked_count, external_booked_count, wl_capacity, wl_available]
     from public.location_parking_availability
    where location_parking_type_id = current_setting('test.ext')::uuid and date = current_date + 500),
  array[1, 3, 40, 0], 'sem sync: booked e external ficam como estavam, entra só a leitura do WL');
select is(
  (select array[booked_count, external_booked_count, wl_available]
     from public.location_parking_availability
    where location_parking_type_id = current_setting('test.ext')::uuid and date = current_date + 501),
  array[0, 0, 12], 'sem sync: o dia sem venda no WL ganha linha, para guardar o wl_available');
select is(
  (select count(*)::int from public.location_parking_availability
    where location_parking_type_id = current_setting('test.ext')::uuid
      and date in (current_date + 510, current_date + 511)
      and wl_available is null and wl_capacity is null and reconciled_at = now()),
  2, 'available e capacity ausentes ou não numéricos viram NULL, nunca 0');
select is(
  (select count(*)::int from public.wl_reconcile_log
    where location_parking_type_id = current_setting('test.ext')::uuid and date >= current_date + 500),
  0, 'sem sync não há log de divergência');
select ok(
  (select reconciled_at = now() from public.wl_sync_state where location_parking_type_id = current_setting('test.ext')::uuid),
  'a vaga externa também ganha o carimbo de leitura boa');

-- ── 3. o esgotado do WL, com fail-open estrito ───────────────────────────────
select is(pg_temp.esgotado('ext'), true, 'todos os dias lidos agora e um com 0: check_availability esgota a externa');
select is(pg_temp.esgotado_lote('ext'), true, 'e o availability_batch também');

update public.location_parking_availability set wl_available = null
 where location_parking_type_id = current_setting('test.ext')::uuid and date = current_date + 501;
select is(pg_temp.esgotado('ext'), false, 'um dia sem wl_available: o WL não esgota nada');
select is(pg_temp.esgotado_lote('ext'), false, 'idem no availability_batch');

update public.location_parking_availability set wl_available = 12, reconciled_at = now() - interval '61 minutes'
 where location_parking_type_id = current_setting('test.ext')::uuid and date = current_date + 501;
select is(pg_temp.esgotado('ext'), false, 'um dia lido há mais de 60 minutos: o WL não esgota nada');

delete from public.location_parking_availability
 where location_parking_type_id = current_setting('test.ext')::uuid and date = current_date + 501;
select is(pg_temp.esgotado('ext'), false, 'um dia sem linha: o WL não esgota nada');
select is(pg_temp.esgotado_lote('ext'), false, 'idem no availability_batch');

-- ── 4. hub ignora o sinal, e o esgotado de sempre fica ───────────────────────
insert into public.location_parking_availability
  (location_parking_type_id, date, booked_count, external_booked_count, wl_capacity, wl_available, reconciled_at)
values (current_setting('test.hub')::uuid, current_date + 500, 0, 0, 40, 0, now()),
       (current_setting('test.hub')::uuid, current_date + 501, 0, 0, 40, 0, now());
select is(pg_temp.esgotado('hub'), false, 'unidade hub não esgota pelo wl_available');
select is(pg_temp.esgotado_lote('hub'), false, 'idem no availability_batch');

update public.location_parking_availability
   set booked_count = 50, wl_available = 30, reconciled_at = now()
 where location_parking_type_id = current_setting('test.ext')::uuid and date = current_date + 500;
select is(pg_temp.esgotado('ext'), true, 'capacidade do Hub cheia segue esgotando, mesmo com o WL dizendo que há vaga');

-- ── 5. com sync, external e log seguem como eram ─────────────────────────────
update public.company set wl_sync_enabled = true where id = current_setting('test.cid')::uuid;
select is(
  public.wl_reconcile_apply(current_setting('test.ext')::uuid, jsonb_build_array(
    jsonb_build_object('date', pg_temp.dia(515), 'external', 7, 'capacity', 40, 'available', 33),
    jsonb_build_object('date', pg_temp.dia(516), 'external', 0, 'capacity', 40, 'available', 40))),
  1, 'com sync: só o dia com venda no WL conta como mudança');
select is(
  (select array[external_booked_count, wl_available] from public.location_parking_availability
    where location_parking_type_id = current_setting('test.ext')::uuid and date = current_date + 515),
  array[7, 33], 'com sync: external_booked_count = sold_wl, e o wl_available do dia junto');
select is(
  (select array[
      (select count(*)::int from public.wl_reconcile_log
        where location_parking_type_id = current_setting('test.ext')::uuid and date = current_date + 515),
      (select count(*)::int from public.wl_reconcile_log
        where location_parking_type_id = current_setting('test.ext')::uuid and date = current_date + 516),
      (select external_booked_count from public.location_parking_availability
        where location_parking_type_id = current_setting('test.ext')::uuid and date = current_date + 516)]),
  array[1, 0, 0], 'com sync: dia sem venda não loga, e a linha nasce com external 0');

select * from finish();
rollback;
