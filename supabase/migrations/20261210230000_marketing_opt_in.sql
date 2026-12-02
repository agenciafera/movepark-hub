-- Consentimento de oferta de quem chega depois: caixa do checkout e switch da conta (02/12/2026).
-- Spec: docs/specs/marketing-automation.md § 1.5.
--
-- A base de 02/12/2026 ganhou consentimento registrado (opt-in na ferramenta anterior, migration
-- 20261210200000). Para quem chega depois, a Política de Privacidade v3 pede consentimento:
-- 1. contato novo nasce sem consentimento de e-mail (a sincronização nunca informa o campo);
-- 2. a caixa "Quero receber ofertas" do checkout liga e-mail e WhatsApp, com origem "checkout";
-- 3. o switch "Ofertas e promoções" da conta passa a valer para o marketing, com origem "conta".

alter table public.marketing_contact alter column email_consent set default false;

-- ─────────────────────────────────────────────────────────────────────────────
-- Caixa do checkout
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.marketing_registrar_opt_in(p_booking_code text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  b record;
  v_key text;
begin
  select bk.customer_email, bk.customer_phone, bk.profile_id, bk.customer_first_name
    into b
    from public.booking bk
   where bk.code = p_booking_code and bk.profile_id = auth.uid() and bk.deleted_at is null;
  if not found then
    raise exception 'Reserva não encontrada.' using errcode = 'P0001';
  end if;

  v_key := public.marketing_contact_key(b.customer_email, b.customer_phone, b.profile_id);
  if v_key is null then return; end if;

  insert into public.marketing_contact as c
    (contact_key, profile_id, marketing_email, marketing_phone, display_name, source,
     email_consent, whatsapp_consent, consent_source, consent_at)
  values
    (v_key, b.profile_id, nullif(btrim(b.customer_email), ''), nullif(btrim(b.customer_phone), ''),
     b.customer_first_name, 'booking',
     b.customer_email is not null, b.customer_phone is not null, 'checkout', now())
  on conflict (contact_key) do update set
    profile_id = coalesce(c.profile_id, excluded.profile_id),
    marketing_email = coalesce(excluded.marketing_email, c.marketing_email),
    marketing_phone = coalesce(excluded.marketing_phone, c.marketing_phone),
    email_consent = c.email_consent or excluded.email_consent,
    whatsapp_consent = c.whatsapp_consent or excluded.whatsapp_consent,
    consent_source = case when c.email_consent and c.consent_source is not null
                          then c.consent_source else 'checkout' end,
    consent_at = coalesce(c.consent_at, now());

  -- A conta mostra o que a pessoa escolheu. O gatilho de preferências vê o consentimento já ligado
  -- e não troca a origem.
  update public.profiles
     set preferences = coalesce(preferences, '{}'::jsonb)
                     || jsonb_build_object('notifications',
                          coalesce(preferences -> 'notifications', '{}'::jsonb) || '{"email_offers": true}'::jsonb)
   where id = b.profile_id
     and (preferences -> 'notifications' ->> 'email_offers') is distinct from 'true';
end;
$$;

revoke all on function public.marketing_registrar_opt_in(text) from public, anon;
grant execute on function public.marketing_registrar_opt_in(text) to authenticated, service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- Switch da conta
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.marketing_sync_offer_preference()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_quer boolean := coalesce((new.preferences -> 'notifications' ->> 'email_offers')::boolean, false);
  v_email text;
  v_key text;
begin
  if coalesce((old.preferences -> 'notifications' ->> 'email_offers')::boolean, false) = v_quer then
    return new;
  end if;

  select u.email into v_email from auth.users u where u.id = new.id;
  v_key := public.marketing_contact_key(v_email, null, new.id);
  if v_key is null then return new; end if;

  if v_quer then
    insert into public.marketing_contact as c
      (contact_key, profile_id, marketing_email, source, email_consent, consent_source, consent_at)
    values (v_key, new.id, nullif(btrim(v_email), ''), 'account', true, 'conta', now())
    on conflict (contact_key) do update set
      profile_id = coalesce(c.profile_id, excluded.profile_id),
      email_consent = true,
      consent_source = case when c.email_consent and c.consent_source is not null
                            then c.consent_source else 'conta' end,
      consent_at = case when c.email_consent then c.consent_at else now() end;
  else
    update public.marketing_contact
       set email_consent = false
     where contact_key = v_key or profile_id = new.id;
  end if;

  return new;
end;
$$;

revoke all on function public.marketing_sync_offer_preference() from public, anon, authenticated;

drop trigger if exists profiles_sync_offer_preference on public.profiles;
create trigger profiles_sync_offer_preference
  after update of preferences on public.profiles
  for each row execute function public.marketing_sync_offer_preference();
