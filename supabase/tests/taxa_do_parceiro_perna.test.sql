-- pgTAP: a taxa que o razão desconta do parceiro é só a da perna dele (11/12/2026).
--
-- Depois da releitura, `payment.gateway_fee_cents` é o custo da cobrança inteira: MDR e antifraude
-- mais a antecipação das DUAS pernas. O razão descontava esse total do parceiro quando a perna dele
-- pagava o MDR. Regra nova (migration 20261211660000):
--   taxa do cartão = paga o MDR ? gateway_fee - antecipação das duas pernas : 0
--   taxa do razão  = taxa do cartão + (antecipação paga pelo parceiro ? a da perna dele : 0)
-- O extrato desconta na venda só a taxa do cartão; a antecipação dele sai na linha própria.
--
-- Caso real: MP-D1A204 (Pare Seguro), 809 = 788 de MDR na perna do parceiro + 18 de antecipação
-- dele + 3 de antecipação da Movepark, pagador da antecipação = Movepark.
--
-- Transação com rollback.

begin;
select plan(14);

-- ── helpers puros ───────────────────────────────────────────────────────────
create or replace function pg_temp.split(p_partner int, p_partner_pays boolean) returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('role','partner','type','flat','amount',p_partner,'liable',false,
                       'chargeProcessingFee',p_partner_pays,'chargeRemainderFee',p_partner_pays),
    jsonb_build_object('role','movepark','type','flat','amount',2495,'liable',true,
                       'chargeProcessingFee',not p_partner_pays,'chargeRemainderFee',not p_partner_pays))
$$;

select is(public.payment_partner_card_fee_cents(pg_temp.split(18295, true), 809, 18, 3), 788::bigint,
  'MP-D1A204: a taxa do cartão na perna do parceiro tira a antecipação das duas pernas');
select is(public.payment_partner_fee_cents(pg_temp.split(18295, true), 809, 18, 3, null), 788::bigint,
  'antecipação paga pela Movepark (pagador nulo) não sai do razão do parceiro');
select is(public.payment_partner_fee_cents(pg_temp.split(18295, true), 809, 18, 3, 'movepark'), 788::bigint,
  'antecipação paga pela Movepark (explícito) não sai do razão do parceiro');
select is(public.payment_partner_fee_cents(pg_temp.split(18295, true), 809, 18, 3, 'partner'), 806::bigint,
  'antecipação paga pelo parceiro: MDR + a antecipação da perna dele, nunca a da Movepark');
select is(public.payment_partner_fee_cents(pg_temp.split(10000, false), 900, 50, 5, 'partner'), 50::bigint,
  'MDR pago pela Movepark e antecipação pelo parceiro: sai só a antecipação dele');
select is(public.payment_partner_fee_cents(pg_temp.split(10000, false), 900, 50, 5, 'movepark'), 0::bigint,
  'MDR e antecipação pagos pela Movepark: nada sai do parceiro');
select is(public.payment_partner_fee_cents(pg_temp.split(10000, true), null, null, null, 'partner'), 0::bigint,
  'taxa ainda não apurada (nula) desconta zero');

-- ── fixture ─────────────────────────────────────────────────────────────────
do $$
declare
  adm  uuid := gen_random_uuid();
  cust uuid := gen_random_uuid();
  cid  uuid := gen_random_uuid();
  loc  uuid := gen_random_uuid();
  bk   uuid;
begin
  insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at) values
    (adm ,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','perna-adm@ex.com',now(),now()),
    (cust,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','perna-cust@ex.com',now(),now());
  insert into public.profiles(id, role) values (adm,'hub_admin'), (cust,'customer')
    on conflict (id) do update set role = excluded.role;

  insert into public.company(id, name, slug) values (cid, 'Perna Empresa', 'perna-empresa');
  insert into public.location(id, company_id, name, slug) values (loc, cid, 'Perna Loc', 'perna-loc');

  -- A: MP-D1A204, parceiro paga o MDR, Movepark paga a antecipação (pagador nulo).
  bk := gen_random_uuid();
  insert into public.booking(id, code, profile_id, location_id, check_in_at, check_out_at, status, total_amount)
    values (bk,'MP-PERNA-A',cust,loc,'2026-05-10T12:00:00Z','2026-05-12T12:00:00Z','confirmed',207.90);
  insert into public.payment(booking_id, provider, method, kind, amount, installments, status, paid_at,
                             partner_release_at, split_sent_to_gateway, split, gateway_fee_cents,
                             anticipation_fee_partner_cents, anticipation_fee_movepark_cents, anticipation_reread_at)
    values (bk,'pagarme','card','booking',207.90,2,'paid','2026-05-10T13:00:00Z','2026-06-08T13:00:00Z',true,
            pg_temp.split(18295, true), 809, 18, 3, '2026-06-11T00:00:00Z');

  -- B: MDR pela Movepark, antecipação pelo parceiro (o padrão desde 23/11/2026).
  bk := gen_random_uuid();
  insert into public.booking(id, code, profile_id, location_id, check_in_at, check_out_at, status, total_amount,
                             commission_anticipation_payer)
    values (bk,'MP-PERNA-B',cust,loc,'2026-05-14T12:00:00Z','2026-05-16T12:00:00Z','confirmed',124.95,'partner');
  insert into public.payment(booking_id, provider, method, kind, amount, installments, status, paid_at,
                             partner_release_at, split_sent_to_gateway, split, gateway_fee_cents,
                             anticipation_fee_partner_cents, anticipation_fee_movepark_cents, anticipation_reread_at)
    values (bk,'pagarme','card','booking',124.95,3,'paid','2026-05-14T13:00:00Z','2026-06-12T13:00:00Z',true,
            pg_temp.split(10000, false), 900, 50, 5, '2026-06-15T00:00:00Z');

  -- C: estorno que a Movepark absorveu, parceiro paga MDR e antecipação: a dívida é a perna menos a
  -- taxa da perna dele (sem a antecipação da Movepark).
  bk := gen_random_uuid();
  insert into public.booking(id, code, profile_id, location_id, check_in_at, check_out_at, status, total_amount,
                             commission_anticipation_payer)
    values (bk,'MP-PERNA-C',cust,loc,'2026-05-18T12:00:00Z','2026-05-20T12:00:00Z','confirmed',124.95,'partner');
  insert into public.payment(booking_id, provider, method, kind, amount, installments, status, paid_at, refunded_at,
                             refunded_amount, refund_absorbed_by_master, partner_release_at, split_sent_to_gateway,
                             split, gateway_fee_cents, anticipation_fee_partner_cents, anticipation_fee_movepark_cents,
                             anticipation_reread_at)
    values (bk,'pagarme','card','booking',124.95,3,'refunded','2026-05-18T13:00:00Z','2026-06-20T13:00:00Z',
            124.95,true,'2026-06-16T13:00:00Z',true,
            pg_temp.split(10000, true), 600, 40, 7, '2026-06-19T00:00:00Z');

  perform set_config('test.adm', adm::text, false);
  perform set_config('test.cid', cid::text, false);
end $$;

set local role authenticated;
select set_config(
  'request.jwt.claims',
  json_build_object('sub', current_setting('test.adm'), 'role', 'authenticated')::text,
  true
);

-- ── saldo e dívida ──────────────────────────────────────────────────────────
-- Liberado: A (18295 - 788) + B (10000 - 50) + C (10000 - 553 - 40, liberado porque a Movepark
-- absorveu o estorno inteiro). Antes da correção: A descontava 809 e B não descontava nada.
select is(
  (public.payout_withdrawable(current_setting('test.cid')::uuid) ->> 'released_cents')::bigint,
  (17507 + 9950 + 9407)::bigint,
  'o saldo liberado desconta só a taxa da perna do parceiro');

select is(
  public.payout_debt_cents(current_setting('test.cid')::uuid),
  9407::bigint,
  'a dívida do estorno é a perna menos a taxa dele (553 de MDR + 40 de antecipação), sem os 7 da Movepark');

select is(
  (public.payout_debt_lines(current_setting('test.cid')::uuid) -> 'origins' -> 0 ->> 'cents')::bigint,
  9407::bigint,
  'a origem da dívida usa a mesma taxa');

-- ── extrato ─────────────────────────────────────────────────────────────────
create or replace function pg_temp.mov(p_code text, p_kind text, p_campo text) returns bigint language sql as $$
  select (m ->> p_campo)::bigint
    from jsonb_array_elements(public.partner_account_statement(
           current_setting('test.cid')::uuid, '2026-05-01T00:00:00Z', '2026-07-01T00:00:00Z') -> 'movements') m
   where m ->> 'booking_code' = p_code and m ->> 'kind' = p_kind
$$;

select is(pg_temp.mov('MP-PERNA-A', 'sale', 'fee_cents'), 788::bigint,
  'extrato: a venda desconta só o MDR da perna dele');
select is(pg_temp.mov('MP-PERNA-A', 'sale', 'net_cents'), 17507::bigint,
  'extrato: o líquido da venda não leva a antecipação de nenhuma perna');
select is(pg_temp.mov('MP-PERNA-A', 'anticipation_fee', 'net_cents'), -18::bigint,
  'extrato: a antecipação dele sai uma vez, na linha própria');
select is(
  pg_temp.mov('MP-PERNA-C', 'debt', 'debt_delta_cents'),
  public.payout_debt_cents(current_setting('test.cid')::uuid),
  'extrato: a dívida do estorno bate com payout_debt_cents');

reset role;
select * from finish();
rollback;
