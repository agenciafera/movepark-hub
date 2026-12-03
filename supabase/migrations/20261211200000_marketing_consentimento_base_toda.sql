-- Consentimento de e-mail e WhatsApp para a base inteira (03/12/2026, decisão do Kallef).
--
-- "Todos aceitam receber: são bases que já vieram como clientes com opt-in da base antiga. Pode
-- atualizar o cadastro e manter todos como aceito." Em 02/12 a base ganhou o consentimento de
-- e-mail (20261210200000); o de WhatsApp ficou de fora, e por isso o abandono por WhatsApp não
-- alcançava ninguém (das 15 pessoas do abandono da Pare Seguro, 9 com telefone e 0 com WhatsApp).
--
-- Medido antes: 855 contatos ativos, 0 descadastrados, 0 que desligaram ofertas na conta, 68 sem
-- e-mail e 852 sem WhatsApp. Quem se descadastrou fica de fora: pedido de saída não se desfaz.
-- O estado anterior fica em backup_consentimento_20261203.marketing_contact, para voltar se
-- precisar. A sincronização nunca desliga consentimento (só liga), então a mudança se mantém.

create schema if not exists backup_consentimento_20261203;
revoke all on schema backup_consentimento_20261203 from public, anon, authenticated;

create table if not exists backup_consentimento_20261203.marketing_contact as
  select id, email_consent, whatsapp_consent, consent_source, consent_at, now() as copiado_em
  from public.marketing_contact;

revoke all on all tables in schema backup_consentimento_20261203 from public, anon, authenticated;

do $$
declare
  v_n integer;
begin
  update public.marketing_contact
     set email_consent = true,
         whatsapp_consent = true,
         consent_source = 'opt-in na ferramenta de marketing anterior, e-mail e WhatsApp (confirmado pelo Kallef em 03/12/2026)',
         consent_at = coalesce(consent_at, now())
   where deleted_at is null
     and unsubscribed_at is null
     and (not email_consent or not whatsapp_consent
          or consent_source is distinct from 'opt-in na ferramenta de marketing anterior, e-mail e WhatsApp (confirmado pelo Kallef em 03/12/2026)');
  get diagnostics v_n = row_count;
  raise notice 'consentimento de e-mail e WhatsApp gravado em % contatos', v_n;
end $$;
