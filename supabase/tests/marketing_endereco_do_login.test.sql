-- pgTAP: o endereço da campanha cai para o login quando a reserva não trouxe contato.
-- Migration 20261211300000_marketing_endereco_do_login. Spec: marketing-automation.md § 1.1.
-- Roda no banco de produção sem deixar rastro:
--   node scripts/pgtap-vivo.mjs supabase/tests/marketing_endereco_do_login.test.sql

begin;
select plan(11);

create temp table el_ctx (loc uuid);
insert into el_ctx (loc)
  select l.id from public.location l where l.deleted_at is null order by l.created_at limit 1;

create temp table el_user (k text primary key, uid uuid, contato uuid);

do $$
declare
  v_uid uuid;
begin
  -- Logado com e-mail verificado, largou o checkout sem preencher o contato.
  v_uid := gen_random_uuid();
  insert into auth.users(id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
    values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'El-Login@Ex.com', now(), now(), now());
  insert into public.profiles(id, role) values (v_uid, 'customer') on conflict (id) do nothing;
  update public.profiles set first_name = 'Lia', last_name = 'Souza' where id = v_uid;
  insert into el_user values ('email', v_uid, null);

  -- Entrou pelo WhatsApp: só o telefone verificado.
  v_uid := gen_random_uuid();
  insert into auth.users(id, instance_id, aud, role, phone, phone_confirmed_at, created_at, updated_at)
    values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            '5541999990001', now(), now(), now());
  insert into public.profiles(id, role) values (v_uid, 'customer') on conflict (id) do nothing;
  insert into el_user values ('tel', v_uid, null);

  -- E-mail que nunca foi verificado não serve de endereço.
  v_uid := gen_random_uuid();
  insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at)
    values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'el-sem-verificar@ex.com', now(), now());
  insert into public.profiles(id, role) values (v_uid, 'customer') on conflict (id) do nothing;
  insert into el_user values ('nao_verificado', v_uid, null);

  -- A reserva trouxe e-mail: ele vale mais que o do login.
  v_uid := gen_random_uuid();
  insert into auth.users(id, instance_id, aud, role, email, email_confirmed_at, created_at, updated_at)
    values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'el-login-2@ex.com', now(), now(), now());
  insert into public.profiles(id, role) values (v_uid, 'customer') on conflict (id) do nothing;
  insert into el_user values ('reserva', v_uid, null);
end $$;

with c as (
  insert into public.marketing_contact (contact_key, profile_id, marketing_email, source)
  select case when k = 'reserva' then 'el-reserva@ex.com' else 'uid:' || uid end,
         uid,
         case when k = 'reserva' then 'el-reserva@ex.com' end,
         'booking'
  from el_user
  returning id, profile_id
)
update el_user u set contato = c.id
from c
where c.profile_id = u.uid;

create temp table el_end as
  select u.k, a.*
  from el_user u cross join lateral public.marketing_contact_address(u.contato) a;

select is((select email from el_end where k = 'email'), 'el-login@ex.com',
          'sem contato na reserva, o e-mail verificado do login é o endereço');
select is((select phone from el_end where k = 'tel'), '+5541999990001',
          'o telefone do login sai no formato do envio');
select is((select email from el_end where k = 'nao_verificado'), null,
          'e-mail não verificado do login não vira endereço');
select is((select email from el_end where k = 'reserva'), 'el-reserva@ex.com',
          'o e-mail da reserva vale mais que o do login');
select is((select email_suppressed from el_end where k = 'email'), false,
          'sem bloqueio, o e-mail do login está livre');

-- O "parar" do WhatsApp grava tel:<número> e a devolução da SES grava o próprio e-mail.
insert into public.marketing_suppression (contact_key, channel, reason) values
  ('tel:' || public.marketing_phone_match_key('5541999990001'), 'whatsapp', 'pediu para parar no WhatsApp'),
  ('el-login@ex.com', 'email', 'devolução permanente na SES');

select ok((select whatsapp_suppressed from public.marketing_contact_address(
             (select contato from el_user where k = 'tel'))),
          'quem pediu para parar pelo telefone do login fica de fora');
select ok((select email_suppressed from public.marketing_contact_address(
             (select contato from el_user where k = 'email'))),
          'e-mail do login devolvido pela SES fica de fora');

-- O documento do contato traz o mesmo endereço e o nome do perfil.
insert into public.booking (code, profile_id, location_id, status, total_amount,
                            created_at, check_in_at, check_out_at, fare_tier, origin)
select 'MP-EL-' || u.k, u.uid, (select loc from el_ctx), 'pending'::public.booking_status, 150,
       now() - interval '2 hours', now() + interval '3 days', now() + interval '6 days',
       'basica'::public.fare_tier, 'hub_direct'
from el_user u where u.k in ('email', 'tel');

create temp table el_doc as
  select d.contact_key, d.doc
  from public.marketing_contact_doc((select array[loc] from el_ctx)) d
  where d.contact_key in (select 'uid:' || uid from el_user);

select is((select doc ->> 'email' from el_doc where contact_key = (select 'uid:' || uid from el_user where k = 'email')),
          'el-login@ex.com', 'o documento traz o e-mail do login');
select is((select doc ->> 'phone' from el_doc where contact_key = (select 'uid:' || uid from el_user where k = 'tel')),
          '+5541999990001', 'o documento traz o telefone do login');
select is((select doc ->> 'display_name' from el_doc where contact_key = (select 'uid:' || uid from el_user where k = 'email')),
          'Lia Souza', 'sem nome na reserva, o nome vem do perfil');

-- A função lê auth.users: fica só para o serviço.
select ok(not has_function_privilege('authenticated', 'public.marketing_contact_address(uuid)', 'execute')
          and not has_function_privilege('anon', 'public.marketing_login_address(uuid)', 'execute'),
          'ninguém de fora chama as funções de endereço');

select * from finish();
rollback;
