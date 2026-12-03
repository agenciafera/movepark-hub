-- Cliente novo também nasce aceito (03/12/2026, decisão do Kallef).
-- Spec: docs/specs/whatsapp-meta-templates.md D2; muda marketing-automation.md § 1.5.
--
-- Em 02/12 (20261210230000) o contato novo nascia sem consentimento e só entrava pela caixa
-- "Quero receber ofertas" do checkout ou pelo botão da conta. Agora:
-- 1. o contato novo nasce com e-mail e WhatsApp aceitos, com origem "aviso no checkout";
-- 2. o checkout troca a caixa por uma linha de aviso e registra o aceite sempre
--    (marketing_registrar_opt_in passa a gravar a origem nova);
-- 3. o botão "Ofertas e promoções" da conta nasce ligado e vale para os dois canais: desligar tira
--    e-mail e WhatsApp, religar devolve os dois.
-- Descadastro e supressão continuam valendo como antes.

alter table public.marketing_contact alter column email_consent set default true;
alter table public.marketing_contact alter column whatsapp_consent set default true;
alter table public.marketing_contact alter column consent_source set default 'aviso no checkout (regra de 03/12/2026)';
alter table public.marketing_contact alter column consent_at set default now();

-- ─────────────────────────────────────────────────────────────────────────────
-- Checkout: registra o aceite de toda reserva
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

  -- Quem já pediu para sair (descadastro ou botão da conta desligado) não volta por aqui: o aviso
  -- do checkout vale para quem chega, não reverte uma escolha.
  insert into public.marketing_contact as c
    (contact_key, profile_id, marketing_email, marketing_phone, display_name, source,
     email_consent, whatsapp_consent, consent_source, consent_at)
  values
    (v_key, b.profile_id, nullif(btrim(b.customer_email), ''), nullif(btrim(b.customer_phone), ''),
     b.customer_first_name, 'booking',
     b.customer_email is not null, b.customer_phone is not null,
     'aviso no checkout (regra de 03/12/2026)', now())
  on conflict (contact_key) do update set
    profile_id = coalesce(c.profile_id, excluded.profile_id),
    marketing_email = coalesce(excluded.marketing_email, c.marketing_email),
    marketing_phone = coalesce(excluded.marketing_phone, c.marketing_phone);
end;
$$;

revoke all on function public.marketing_registrar_opt_in(text) from public, anon;
grant execute on function public.marketing_registrar_opt_in(text) to authenticated, service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- Botão da conta: nasce ligado e vale para e-mail e WhatsApp
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.marketing_sync_offer_preference()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  -- Sem a preferência gravada, o botão aparece ligado (regra de 03/12/2026).
  v_quer boolean := coalesce((new.preferences -> 'notifications' ->> 'email_offers')::boolean, true);
  v_email text;
  v_key text;
begin
  if coalesce((old.preferences -> 'notifications' ->> 'email_offers')::boolean, true) = v_quer then
    return new;
  end if;

  select u.email into v_email from auth.users u where u.id = new.id;
  v_key := public.marketing_contact_key(v_email, null, new.id);
  if v_key is null then return new; end if;

  if v_quer then
    insert into public.marketing_contact as c
      (contact_key, profile_id, marketing_email, source, email_consent, whatsapp_consent,
       consent_source, consent_at)
    values (v_key, new.id, nullif(btrim(v_email), ''), 'account', true, true, 'conta', now())
    on conflict (contact_key) do update set
      profile_id = coalesce(c.profile_id, excluded.profile_id),
      email_consent = true,
      whatsapp_consent = true,
      consent_source = 'conta',
      consent_at = now();
  else
    update public.marketing_contact
       set email_consent = false,
           whatsapp_consent = false,
           consent_source = 'conta (desligou ofertas)',
           consent_at = now()
     where contact_key = v_key or profile_id = new.id;
  end if;

  return new;
end;
$$;

revoke all on function public.marketing_sync_offer_preference() from public, anon, authenticated;
