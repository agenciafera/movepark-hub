-- Gestão de templates do WhatsApp pelo Hub e saída por "parar" na Mia (fase 1, 03/12/2026).
-- Spec: docs/specs/whatsapp-meta-templates.md § 4 (fase 1).
--
-- 1. `whatsapp_template_event`: a história de cada template (criado, enviado, mudança de status,
--    de categoria e de qualidade, duplicado, apagado), para a tela contar e o agente consultar.
-- 2. `whatsapp_template.hub_form`: o formulário do rascunho feito no Hub (texto, botões, exemplos),
--    de onde saem os componentes que vão para a Meta.
-- 3. Saída pelo WhatsApp: quem pede para parar na conversa com a Mia fica bloqueado POR TELEFONE
--    (DDD e os 8 últimos dígitos, porque a Meta às vezes manda o número sem o 9), o que vale também
--    para contato criado depois. Escopo de plataforma `marketing:optout`, só para o agente de
--    atendimento: ele não lê nem grava nada além disso.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Histórico
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.whatsapp_template_event (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.whatsapp_template(id) on delete cascade,
  kind text not null check (kind in ('criado', 'editado', 'enviado', 'status', 'categoria', 'qualidade', 'duplicado', 'apagado')),
  de text,
  para text,
  motivo text,
  via text not null check (via in ('sync', 'tela', 'mcp', 'assistente', 'webhook')),
  actor_label text,
  created_at timestamptz not null default now()
);

create index if not exists whatsapp_template_event_template_idx
  on public.whatsapp_template_event (template_id, created_at desc);

alter table public.whatsapp_template_event enable row level security;
drop policy if exists whatsapp_template_event_select on public.whatsapp_template_event;
create policy whatsapp_template_event_select on public.whatsapp_template_event
  for select to authenticated
  using (public.marketing_can_manage());
revoke all on public.whatsapp_template_event from public, anon, authenticated;
grant select on public.whatsapp_template_event to authenticated;
grant all on public.whatsapp_template_event to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Rascunho
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.whatsapp_template add column if not exists hub_form jsonb;
comment on column public.whatsapp_template.hub_form is
  'Formulário do template feito no Hub (cabeçalho, corpo, rodapé, botões, exemplos). Rascunho (status RASCUNHO) edita aqui; depois de enviado à Meta fica só leitura.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Saída pelo WhatsApp
-- ─────────────────────────────────────────────────────────────────────────────
-- DDD + 8 últimos dígitos. "+55 (11) 99999-0000", "5511999990000" e "551199990000" (sem o 9) dão
-- a mesma chave. Número sem DDD não tem chave.
create or replace function public.marketing_phone_match_key(p_phone text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  with d as (select regexp_replace(coalesce(p_phone, ''), '\D', '', 'g') as dig),
       r as (select case when length(dig) >= 12 and left(dig, 2) = '55' then substr(dig, 3) else dig end as resto from d)
  select case when length(resto) between 10 and 11 then left(resto, 2) || right(resto, 8) end from r;
$$;

create or replace function public.marketing_whatsapp_opt_out(p_phone text, p_actor jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_key text := public.marketing_phone_match_key(p_phone);
  v_n integer;
begin
  if v_key is null then
    raise exception 'Telefone inválido: precisa de DDD e número.';
  end if;

  -- O bloqueio por telefone vale para contato que ainda nem existe (gatilho abaixo).
  insert into public.marketing_suppression (contact_key, channel, reason)
  values ('tel:' || v_key, 'whatsapp', 'pediu para parar no WhatsApp')
  on conflict (contact_key, channel) do nothing;

  insert into public.marketing_suppression (contact_key, channel, reason)
  select c.contact_key, 'whatsapp', 'pediu para parar no WhatsApp'
    from public.marketing_contact c
   where c.deleted_at is null and public.marketing_phone_match_key(c.marketing_phone) = v_key
  on conflict (contact_key, channel) do nothing;

  update public.marketing_contact
     set whatsapp_consent = false,
         consent_source = 'WhatsApp (pediu para parar)',
         consent_at = now()
   where deleted_at is null
     and public.marketing_phone_match_key(marketing_phone) = v_key
     and whatsapp_consent;
  get diagnostics v_n = row_count;

  perform public.marketing_audit_write(p_actor, 'contact.whatsapp_opt_out', 'marketing_contact', null, null,
    jsonb_build_object('telefone_final', right(v_key, 4), 'contatos', v_n));
  return jsonb_build_object('ok', true, 'contatos', v_n);
end;
$$;

-- Contato novo ou que troca de telefone: se o número pediu para parar, nasce sem WhatsApp.
create or replace function public.marketing_contact_respeita_saida_whatsapp()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.marketing_phone is not null and exists (
       select 1 from public.marketing_suppression s
        where s.channel = 'whatsapp'
          and s.contact_key = 'tel:' || public.marketing_phone_match_key(new.marketing_phone)) then
    new.whatsapp_consent := false;
  end if;
  return new;
end;
$$;

drop trigger if exists marketing_contact_respeita_saida_whatsapp on public.marketing_contact;
create trigger marketing_contact_respeita_saida_whatsapp
  before insert or update of marketing_phone on public.marketing_contact
  for each row execute function public.marketing_contact_respeita_saida_whatsapp();

revoke all on function public.marketing_phone_match_key(text) from public, anon, authenticated;
grant execute on function public.marketing_phone_match_key(text) to service_role;
revoke all on function public.marketing_whatsapp_opt_out(text, jsonb) from public, anon, authenticated;
grant execute on function public.marketing_whatsapp_opt_out(text, jsonb) to service_role;
revoke all on function public.marketing_contact_respeita_saida_whatsapp() from public, anon, authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Escopo do agente de atendimento
-- ─────────────────────────────────────────────────────────────────────────────
insert into public.api_scope (scope, module, description, assignable_to_api_key, is_platform_scope) values
  ('marketing:optout', 'marketing',
   'Registrar que o cliente pediu, na conversa do WhatsApp, para parar de receber mensagens (uso do agente de atendimento da Movepark).',
   true, true)
on conflict (scope) do update set
  module = excluded.module,
  description = excluded.description,
  assignable_to_api_key = excluded.assignable_to_api_key,
  is_platform_scope = excluded.is_platform_scope;

-- A chave ativa da Mia e a da automação (as duas de plataforma). No replay do CI não existem.
update public.api_key
   set scopes = array_append(scopes, 'marketing:optout')
 where id in ('6901ab69-eb55-42ea-b36f-e2b71bf72094', '9107c91c-e9c2-4ff7-a19e-a19f57b9e9b1')
   and company_id is null
   and not ('marketing:optout' = any(scopes));
