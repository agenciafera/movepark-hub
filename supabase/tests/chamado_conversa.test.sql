-- pgTAP: chamados na caixa de Conversas (07/12/2026). Spec: docs/specs/chamado-de-atendimento.md.
-- Reservas do telefone da conversa e encerramento do chamado ao devolver ao agente.

begin;
select plan(8);

do $$
declare cust uuid := gen_random_uuid(); adm uuid := gen_random_uuid(); outro uuid := gen_random_uuid(); v_lpt uuid; r jsonb; v_ticket uuid;
begin
  insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at) values
    (cust,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','ch-cust@ex.com',now(),now()),
    (adm, '00000000-0000-0000-0000-000000000000','authenticated','authenticated','ch-adm@ex.com',now(),now()),
    (outro,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','ch-outro@ex.com',now(),now());
  insert into public.profiles(id, role) values (cust,'customer'), (outro,'customer') on conflict (id) do nothing;
  insert into public.profiles(id, role) values (adm,'hub_admin') on conflict (id) do update set role = 'hub_admin';
  select lpt.id into v_lpt
    from public.location_parking_type lpt
    join public.location l on l.id = lpt.location_id
    join public.company c on c.id = l.company_id
    join public.pricing_rule pr on pr.location_parking_type_id = lpt.id
   where l.checkout_mode = 'hub' and lpt.is_active and lpt.capacity > 0 and l.status = 'active'
     and c.status = 'active' and c.onboarding_status = 'active' and pr.strategy = 'uniform_by_duration'
   order by c.name, lpt.capacity desc limit 1;
  update public.location set is_listed = true where id = (select location_id from public.location_parking_type where id = v_lpt);
  r := public.create_booking_atomic(cust, v_lpt, now() + interval '5 days', now() + interval '10 days', null, false, null, null, null, null, 'flex');
  insert into public.support_ticket(booking_id, profile_id, kind, message, phone)
    values ((r ->> 'booking_id')::uuid, cust, 'complaint', 'O portão estava fechado quando cheguei.', '5541988149449')
    returning id into v_ticket;
  perform set_config('test.bk', r ->> 'booking_id', false);
  perform set_config('test.ticket', v_ticket::text, false);
  perform set_config('test.cust', cust::text, false);
  perform set_config('test.adm', adm::text, false);
  perform set_config('test.outro', outro::text, false);
end $$;

update public.booking set customer_phone = '(41) 98814-9449' where id = current_setting('test.bk')::uuid;
update public.support_ticket set thread_id = 'movepark-hub:whatsapp:teste-ch' where id = current_setting('test.ticket')::uuid;

-- ── reservas do telefone ─────────────────────────────────────────────────────
-- inbox_bookings_for_phone saiu em 20261211360000; quem acha as reservas do telefone da
-- conversa agora é inbox_thread_customer, que devolve {vinculos, reservas}.
select ok(
  exists (select 1 from jsonb_array_elements(
             public.inbox_thread_customer('movepark-hub:whatsapp:teste-ch', '5541988149449') -> 'reservas') e
           where e ->> 'code' = (select code from public.booking where id = current_setting('test.bk')::uuid)),
  'o telefone da conversa (com DDI) acha a reserva gravada com máscara');
select is(
  (select (e ->> 'open_tickets')::int
     from jsonb_array_elements(
            public.inbox_thread_customer('movepark-hub:whatsapp:teste-ch', '5541988149449') -> 'reservas') e
    where e ->> 'code' = (select code from public.booking where id = current_setting('test.bk')::uuid)),
  1, 'a reserva diz quantos chamados estão abertos');
select is(public.inbox_thread_customer('movepark-hub:whatsapp:sem-vinculo', '123') -> 'reservas', '[]'::jsonb,
  'telefone curto não casa nada');
select is(public.inbox_thread_customer('movepark-hub:whatsapp:sem-vinculo', null) -> 'reservas', '[]'::jsonb,
  'sem telefone, lista vazia');

-- ── devolver encerra o chamado ───────────────────────────────────────────────
select is(public.support_ticket_close_by_thread('movepark-hub:whatsapp:teste-ch', current_setting('test.adm')::uuid), 1,
  'devolver encerra o chamado daquela conversa');
select is((select status from public.support_ticket where id = current_setting('test.ticket')::uuid), 'closed',
  'o chamado fica encerrado');
select is((select closed_by from public.support_ticket where id = current_setting('test.ticket')::uuid),
  current_setting('test.adm')::uuid, 'quem devolveu fica registrado');

-- ── só a Edge chama ─────────────────────────────────────────────────────────
set local role authenticated;
select throws_ok($$ select public.inbox_thread_customer('movepark-hub:whatsapp:teste-ch', '5541988149449') $$, '42501', null,
  'cliente logado não lista reservas de telefone');
reset role;

select * from finish();
rollback;
