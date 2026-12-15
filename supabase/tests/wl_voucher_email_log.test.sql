-- Voucher de reserva do site por e-mail (15/12/2026): o rastro de ações aceita a ação nova e
-- segue recusando o que não conhece. O escopo da tool é o `bookings:resend`, coberto em
-- booking_resend_scope.test.sql.
begin;
select plan(3);

select ok(
  (select pg_get_constraintdef(oid) from pg_constraint
    where conrelid = 'public.wl_booking_action_log'::regclass
      and conname = 'wl_booking_action_log_action_check') like '%voucher_email%',
  'o rastro aceita a ação voucher_email'
);
select ok(
  (select pg_get_constraintdef(oid) from pg_constraint
    where conrelid = 'public.wl_booking_action_log'::regclass
      and conname = 'wl_booking_action_log_action_check') like '%attendance%license_plate%',
  'e as duas ações que já existiam continuam valendo'
);
select throws_ok(
  $$insert into public.wl_booking_action_log (wl_booking_id, company_id, action, result)
    values (gen_random_uuid(), gen_random_uuid(), 'qualquer_coisa', 'ok')$$,
  '23514',
  null,
  'ação desconhecida é recusada pela constraint'
);

select * from finish();
rollback;
