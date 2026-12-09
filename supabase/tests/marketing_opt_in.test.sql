-- pgTAP: consentimento de oferta vindo do aviso do checkout e do switch da conta.
-- Migrations 20261210230000_marketing_opt_in e 20261211220000_marketing_consentimento_padrao
-- (regra de 03/12/2026: o contato novo nasce aceito, informado por uma linha no checkout, e o
-- botão da conta nasce ligado). Spec: docs/specs/marketing-automation.md § 1.5.
--   node scripts/pgtap-vivo.mjs supabase/tests/marketing_opt_in.test.sql

begin;
select plan(9);

do $$
declare
  cli uuid := gen_random_uuid();
  outro uuid := gen_random_uuid();
  v_loc uuid := (select id from public.location where deleted_at is null order by created_at limit 1);
begin
  insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at)
    values (cli, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'optin-cli@ex.com', now(), now()),
           (outro, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'optin-outro@ex.com', now(), now());
  insert into public.profiles(id, role) values (cli, 'customer'), (outro, 'customer')
    on conflict (id) do nothing;
  insert into public.booking (code, profile_id, location_id, status, total_amount, customer_email,
                              customer_phone, created_at, check_in_at, check_out_at)
    values ('MP-OPTIN-1', cli, v_loc, 'pending', 150, 'optin-cli@ex.com', '+55 11 99999-0001',
            now(), now() + interval '2 days', now() + interval '5 days'),
           ('MP-OPTIN-2', outro, v_loc, 'pending', 150, 'optin-outro@ex.com', null,
            now(), now() + interval '2 days', now() + interval '5 days');
  perform set_config('test.cli', cli::text, false);
  perform set_config('test.outro', outro::text, false);
end $$;

-- ── 1. Contato novo nasce aceito (regra de 03/12/2026) ──────────────────────
insert into public.marketing_contact (contact_key, marketing_email) values ('optin-novo@ex.com', 'optin-novo@ex.com');
select is((select email_consent from public.marketing_contact where contact_key = 'optin-novo@ex.com'), true,
  'contato novo nasce com consentimento de e-mail, pelo aviso do checkout');

-- ── 2. Aviso do checkout ─────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', current_setting('test.cli'), 'role', 'authenticated')::text, true);
select lives_ok($$ select public.marketing_registrar_opt_in('MP-OPTIN-1') $$,
  'o cliente registra o opt-in da própria reserva');
select throws_ok($$ select public.marketing_registrar_opt_in('MP-OPTIN-2') $$, 'P0001', null,
  'ninguém registra opt-in na reserva de outra pessoa');
reset role;

select is((select email_consent from public.marketing_contact where contact_key = 'optin-cli@ex.com'), true,
  'o checkout liga o e-mail');
select is((select whatsapp_consent from public.marketing_contact where contact_key = 'optin-cli@ex.com'), true,
  'o checkout liga o WhatsApp de quem informou telefone');
select is((select consent_source from public.marketing_contact where contact_key = 'optin-cli@ex.com'),
  'aviso no checkout (regra de 03/12/2026)',
  'a origem fica registrada');
-- O botão "Ofertas e promoções" lê a preferência com padrão ligado: sem nada gravado, aparece ligado.
select is((select coalesce((preferences -> 'notifications' ->> 'email_offers')::boolean, true)
             from public.profiles where id = current_setting('test.cli')::uuid), true,
  'a conta mostra Ofertas e promoções ligado');

-- ── 3. Switch da conta ───────────────────────────────────────────────────────
update public.profiles
   set preferences = coalesce(preferences, '{}'::jsonb)
                     || jsonb_build_object('notifications',
                          coalesce(preferences -> 'notifications', '{}'::jsonb) || '{"email_offers": false}'::jsonb)
 where id = current_setting('test.cli')::uuid;
select is((select email_consent from public.marketing_contact where contact_key = 'optin-cli@ex.com'), false,
  'desligar Ofertas e promoções na conta tira o e-mail');

update public.profiles
   set preferences = coalesce(preferences, '{}'::jsonb)
                     || jsonb_build_object('notifications',
                          coalesce(preferences -> 'notifications', '{}'::jsonb) || '{"email_offers": true}'::jsonb)
 where id = current_setting('test.cli')::uuid;
select is((select consent_source from public.marketing_contact where contact_key = 'optin-cli@ex.com'), 'conta',
  'religar na conta devolve o consentimento com a origem conta');

select * from finish();
rollback;
