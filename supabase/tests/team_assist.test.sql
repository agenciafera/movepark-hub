-- Copiloto da equipe (migration 20261211440000): quem o token do turno abre.
-- O token vale para uma pessoa e uma conversa, por 30 minutos, e o papel de
-- hub_admin é conferido a cada chamada: perder o papel fecha o token na hora.
begin;
select plan(9);

-- Perfis de teste: um admin e um cliente comum.
insert into auth.users (id, email, aud, role, instance_id)
values ('00000000-0000-4000-8000-0000000a1001', 'copiloto-admin@teste.invalid', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000'),
       ('00000000-0000-4000-8000-0000000a1002', 'copiloto-cliente@teste.invalid', 'authenticated', 'authenticated', '00000000-0000-0000-0000-000000000000')
on conflict (id) do nothing;
-- O stack do CI não tem o gatilho que cria o perfil junto com o auth.users (ele mora no schema
-- auth do vivo, fora do baseline), então o perfil entra explícito, como nos outros testes.
insert into public.profiles (id, role, first_name, last_name) values
  ('00000000-0000-4000-8000-0000000a1001', 'hub_admin', 'Admin', 'Copiloto'),
  ('00000000-0000-4000-8000-0000000a1002', 'customer', null, null)
on conflict (id) do update
  set role = excluded.role, first_name = excluded.first_name, last_name = excluded.last_name;

insert into public.team_assist_session (token_hash, profile_id, thread_id, booking_codes, expires_at) values
  ('hash-valido',  '00000000-0000-4000-8000-0000000a1001', 'movepark-hub:whatsapp:x:1', array['MP-ABC123'], now() + interval '30 minutes'),
  ('hash-vencido', '00000000-0000-4000-8000-0000000a1001', 'movepark-hub:whatsapp:x:1', '{}', now() - interval '1 minute'),
  ('hash-cliente', '00000000-0000-4000-8000-0000000a1002', 'movepark-hub:whatsapp:x:1', '{}', now() + interval '30 minutes');

select is(public.team_assist_resolve('hash-valido')->>'ok', 'true', 'token válido de hub_admin abre');
select is(public.team_assist_resolve('hash-valido')->>'thread_id', 'movepark-hub:whatsapp:x:1', 'devolve a conversa do token');
select is(public.team_assist_resolve('hash-valido')->'booking_codes', '["MP-ABC123"]'::jsonb, 'devolve as reservas ligadas à conversa');
select is(public.team_assist_resolve('hash-valido')->>'user_name', 'Admin Copiloto', 'devolve o nome de quem pediu');
select is(public.team_assist_resolve('hash-vencido')->>'reason', 'token_invalido', 'token vencido não abre');
select is(public.team_assist_resolve('nao-existe')->>'reason', 'token_invalido', 'token desconhecido não abre');
select is(public.team_assist_resolve('hash-cliente')->>'reason', 'sem_papel', 'perfil sem hub_admin não abre');

update public.profiles set role = 'customer' where id = '00000000-0000-4000-8000-0000000a1001';
select is(public.team_assist_resolve('hash-valido')->>'reason', 'sem_papel', 'admin que perde o papel perde o token na hora');

select ok(not has_function_privilege('authenticated', 'public.team_assist_resolve(text)', 'execute'),
  'authenticated não executa a função');

select * from finish();
rollback;
