-- pgTAP: devolução permanente e reclamação de spam da SES bloqueiam o e-mail de marketing do contato.
-- Migration 20261210210000_marketing_supressao_ses. Spec: docs/specs/marketing-automation.md § 7.3.
--   node scripts/pgtap-vivo.mjs supabase/tests/marketing_supressao_ses.test.sql

begin;
select plan(6);

insert into public.marketing_contact (contact_key, marketing_email, display_name)
values (public.marketing_contact_key('sup-a@ex.com', null, null), 'Sup-A@Ex.com', 'A'),
       (public.marketing_contact_key('sup-b@ex.com', null, null), 'sup-b@ex.com', 'B'),
       (public.marketing_contact_key('sup-c@ex.com', null, null), 'sup-c@ex.com', 'C');

insert into public.email_event (sns_message_id, event_type, recipient, bounce_type, occurred_at)
values ('sup-1', 'bounce', 'sup-a@ex.com', 'Permanent', now()),
       ('sup-2', 'bounce', 'sup-b@ex.com', 'Transient', now()),
       ('sup-3', 'complaint', 'sup-c@ex.com', 'abuse', now()),
       ('sup-4', 'delivery', 'sup-c@ex.com', null, now()),
       ('sup-5', 'bounce', 'sup-sem-contato@ex.com', 'Permanent', now());

select ok(exists (select 1 from public.marketing_suppression
                  where contact_key = public.marketing_contact_key('sup-a@ex.com', null, null) and channel = 'email'),
          'devolução permanente bloqueia o e-mail, mesmo com o contato gravado em maiúsculas');
select ok(not exists (select 1 from public.marketing_suppression
                      where contact_key = public.marketing_contact_key('sup-b@ex.com', null, null)),
          'devolução temporária (caixa cheia) não bloqueia');
select ok(exists (select 1 from public.marketing_suppression
                  where contact_key = public.marketing_contact_key('sup-c@ex.com', null, null) and channel = 'email'),
          'reclamação de spam bloqueia o e-mail');
select is((select count(*)::int from public.marketing_suppression
           where contact_key = public.marketing_contact_key('sup-c@ex.com', null, null)),
          1, 'entrega depois da reclamação não desfaz nem duplica o bloqueio');
select ok(exists (select 1 from public.marketing_suppression
                  where contact_key = public.marketing_contact_key('sup-sem-contato@ex.com', null, null) and channel = 'email'),
          'endereço sem contato ainda fica bloqueado para quando ele aparecer');
select ok(not exists (select 1 from public.marketing_suppression
                      where contact_key = public.marketing_contact_key('sup-c@ex.com', null, null) and channel = 'whatsapp'),
          'o bloqueio é só do e-mail: o WhatsApp não muda');

select * from finish();
rollback;
