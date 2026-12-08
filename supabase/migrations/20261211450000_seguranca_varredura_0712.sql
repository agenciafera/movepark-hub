-- Furos achados na varredura automatizada de 07-08/12/2026 (relatório do incidente no Claude Docs).
-- Spec: docs/specs/permissions.md (§ Colunas de company) e docs/specs/booking-flow.md (§ Origem).
--
-- Medido em produção em 08/12/2026, antes desta migration:
--
--   1. `payment_method` dava INSERT/UPDATE/DELETE/TRUNCATE de tabela a anon e authenticated, com
--      a policy `payment_method_write` (ALL, dono) por trás. O atacante criou e editou 16 cartões
--      com token, bandeira e final inventados e titular de 120 caracteres. Cartão de verdade só
--      nasce nas Edges de cobrança (service_role); a tela do cliente só marca padrão e remove.
--      Agora authenticated só faz UPDATE de `is_default` e `deleted_at`, no cartão vivo dele.
--   2. A policy `catalog_read_company` libera a LINHA de toda empresa ativa ao usuário logado, e o
--      privilégio por coluna (20261129090500) dava ao authenticated 18 colunas internas: o
--      `wl_domain` (que levou o atacante aos backoffices em October), a meta de faturamento de 4
--      parceiros, quem aceitou o contrato, a config de repasse e parcelamento, a URL do webhook WPS.
--      Privilégio de coluna não enxerga linha, então essas colunas saem do authenticated (ele passa a
--      ler o mesmo que o anon) e o parceiro e a equipe as recebem por `company_private_fields`, que
--      devolve só a empresa do próprio usuário (todas, para o hub_admin).
--   3. O CPF/CNPJ da reserva e do perfil aceitava qualquer texto (3 reservas com 11111111111). O
--      gate de cobrança olha só o comprimento, de propósito; agora a gravação feita pelo cliente
--      exige dígito verificador. A ORIGEM forjada é fechada na Edge `create-booking`.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. payment_method
-- ─────────────────────────────────────────────────────────────────────────────
revoke all on table public.payment_method from anon;
revoke insert, update, delete, truncate, references, trigger on table public.payment_method from authenticated;
grant update (is_default, deleted_at) on public.payment_method to authenticated;

drop policy if exists payment_method_write on public.payment_method;
drop policy if exists payment_method_owner_update on public.payment_method;
-- Só o cartão vivo do próprio dono. Cartão removido não volta pela tela (o USING o esconde).
create policy payment_method_owner_update on public.payment_method
  for update to authenticated
  using (profile_id = (select auth.uid()) and deleted_at is null)
  with check (profile_id = (select auth.uid()));

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. company: colunas internas saem do usuário logado
-- ─────────────────────────────────────────────────────────────────────────────
revoke select (
  wl_domain, wl_sync_enabled, wl_public_domain, hub_relationship,
  wps_webhook_url, wps_webhook_enabled,
  contract_accepted_at, contract_version, contract_sha256, contract_accepted_by,
  monthly_revenue_goal_cents, gateway_split_enabled,
  payout_release_days, payout_auto_day, payout_auto_enabled,
  installments_max, installments_interest_free, anticipation_fee_payer
) on public.company from authenticated;

create or replace function public.company_private_fields(p_company_ids uuid[])
returns table (
  id uuid,
  wl_domain text,
  wl_sync_enabled boolean,
  wl_public_domain text,
  hub_relationship text,
  wps_webhook_url text,
  wps_webhook_enabled boolean,
  contract_accepted_at timestamptz,
  contract_version text,
  contract_sha256 text,
  contract_accepted_by uuid,
  monthly_revenue_goal_cents integer,
  gateway_split_enabled boolean,
  payout_release_days integer,
  payout_auto_day integer,
  payout_auto_enabled boolean,
  installments_max integer,
  installments_interest_free integer,
  anticipation_fee_payer text
)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  -- Membro (qualquer papel) lê a própria empresa; hub_admin lê todas. Empresa de outro não volta,
  -- sem erro: a lista do Manager pede todas e o parceiro pede as dele, pelo mesmo caminho.
  select c.id, c.wl_domain, c.wl_sync_enabled, c.wl_public_domain, c.hub_relationship::text,
         c.wps_webhook_url, c.wps_webhook_enabled,
         c.contract_accepted_at, c.contract_version, c.contract_sha256, c.contract_accepted_by,
         c.monthly_revenue_goal_cents::integer, c.gateway_split_enabled,
         c.payout_release_days::integer, c.payout_auto_day::integer, c.payout_auto_enabled,
         c.installments_max::integer, c.installments_interest_free::integer,
         c.anticipation_fee_payer::text
    from public.company c
   where c.id = any (coalesce(p_company_ids, '{}'::uuid[]))
     and (public.is_hub_admin() or c.id in (select public.current_company_ids()));
$function$;

revoke all on function public.company_private_fields(uuid[]) from public, anon;
grant execute on function public.company_private_fields(uuid[]) to authenticated, service_role;

-- Lia `wl_domain` com a permissão de quem chamava; sem a coluna, quebraria para o logado. Devolve
-- só um booleano, então roda como dono.
alter function public.company_has_wl(uuid) security definer set search_path = public, pg_temp;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. CPF/CNPJ com dígito verificador na gravação do cliente
-- ─────────────────────────────────────────────────────────────────────────────
-- Gêmeo de `src/lib/documents.ts` e de `_shared/payments/documents.ts` (hasValidCheckDigits).
create or replace function public.tax_document_is_valid(p_value text)
returns boolean
language plpgsql
immutable
set search_path to 'public', 'pg_temp'
as $function$
declare
  d text := regexp_replace(coalesce(p_value, ''), '\D', '', 'g');
  w int[];
  s int;
  r int;
  i int;
begin
  if length(d) = 11 then
    if d ~ '^(\d)\1{10}$' then return false; end if;
    for k in 9..10 loop
      s := 0;
      for i in 1..k loop
        s := s + substr(d, i, 1)::int * (k + 2 - i);
      end loop;
      r := (s * 10) % 11;
      if r = 10 then r := 0; end if;
      if r <> substr(d, k + 1, 1)::int then return false; end if;
    end loop;
    return true;
  elsif length(d) = 14 then
    if d ~ '^(\d)\1{13}$' then return false; end if;
    for k in 12..13 loop
      w := case when k = 12 then array[5,4,3,2,9,8,7,6,5,4,3,2]
                else array[6,5,4,3,2,9,8,7,6,5,4,3,2] end;
      s := 0;
      for i in 1..k loop
        s := s + substr(d, i, 1)::int * w[i];
      end loop;
      r := s % 11;
      r := case when r < 2 then 0 else 11 - r end;
      if r <> substr(d, k + 1, 1)::int then return false; end if;
    end loop;
    return true;
  end if;
  return false;
end $function$;

revoke all on function public.tax_document_is_valid(text) from public, anon;
grant execute on function public.tax_document_is_valid(text) to authenticated, service_role;

-- Só quando o CLIENTE grava (o mesmo corte do booking_guard_write_allowlist): importação do
-- white-label e Edges (service_role) seguem livres, porque registro antigo não pode travar.
create or replace function public.guard_customer_tax_id()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $function$
declare
  v text;
  v_old text;
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_table_name = 'booking' then
    v := new.customer_tax_id;
    v_old := case when tg_op = 'UPDATE' then old.customer_tax_id end;
  else
    v := new.tax_id;
    v_old := case when tg_op = 'UPDATE' then old.tax_id end;
  end if;
  if v is distinct from v_old and nullif(btrim(coalesce(v, '')), '') is not null
     and not public.tax_document_is_valid(v) then
    raise exception 'CPF ou CNPJ inválido.' using errcode = '22023';
  end if;
  return new;
end $function$;

drop trigger if exists booking_guard_customer_tax_id on public.booking;
create trigger booking_guard_customer_tax_id
  before insert or update of customer_tax_id on public.booking
  for each row execute function public.guard_customer_tax_id();

drop trigger if exists profiles_guard_tax_id on public.profiles;
create trigger profiles_guard_tax_id
  before insert or update of tax_id on public.profiles
  for each row execute function public.guard_customer_tax_id();
