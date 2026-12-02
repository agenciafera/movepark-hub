-- Consentimento de e-mail da base atual e remetente das campanhas (02/12/2026).
-- Spec: docs/specs/marketing-automation.md § 10.
--
-- 1. Todo contato de marketing nascia com email_consent = true e sem origem, o que a Política de
--    Privacidade v3 não sustenta. Em 02/12/2026 o Kallef confirmou que a base inteira já deu
--    opt-in de e-mail na ferramenta de marketing anterior. A origem e a data ficam registradas em
--    cada contato que existe hoje. Contato que chegar depois desta migration não entra aqui: o
--    consentimento dele vem da caixa de oferta do checkout e da conta.
-- 2. O remetente das campanhas era um Gmail pessoal, que não sai pela SES. Passa a ser
--    ofertas@movepark.co (o domínio já é verificado na SES), com as respostas indo para
--    contato@movepark.co.

update public.marketing_contact
   set email_consent = true,
       consent_source = 'opt-in na ferramenta de marketing anterior (confirmado pelo Kallef em 02/12/2026)',
       consent_at = coalesce(consent_at, now())
 where deleted_at is null
   and consent_source is null
   and created_at < '2026-12-03 00:00:00-03';

insert into public.app_setting (key, value)
values ('marketing_email_from', 'Movepark <ofertas@movepark.co>'),
       ('marketing_email_reply_to', 'contato@movepark.co')
on conflict (key) do update set value = excluded.value;
