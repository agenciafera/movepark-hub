-- Catálogo de templates do WhatsApp sincronizado com a Meta (fase 0, 03/12/2026).
-- Spec: docs/specs/whatsapp-meta-templates.md § 4 e § 5.
--
-- 1. `whatsapp_template`: o espelho da conta da Meta (status, categoria da Meta e a pedida,
--    qualidade, componentes e onde estão as variáveis). Leitura para quem gerencia marketing;
--    escrita só pelas Edges, com a chave de serviço.
-- 2. `marketing_message.provider_id`: o id da mensagem na Meta (wamid), que liga o aviso de
--    entrega da fase 2 à mensagem do Hub.
-- 3. Config: a conta (WABA) e a lista fechada de telefones de teste, que só muda pela tela.
-- 4. Custo: a categoria de autenticação entra na base.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Catálogo
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.whatsapp_template (
  id uuid primary key default gen_random_uuid(),
  meta_id text,
  name text not null,
  language text not null default 'pt_BR',
  status text not null,
  category text,
  requested_category text,
  previous_category text,
  sub_category text,
  quality_score text,
  rejected_reason text,
  parameter_format text,
  components jsonb not null default '[]'::jsonb,
  variables jsonb not null default '[]'::jsonb,
  origin text not null default 'meta' check (origin in ('meta', 'hub')),
  created_by uuid references public.profiles(id) on delete set null,
  submitted_at timestamptz,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint whatsapp_template_name_language_key unique (name, language)
);

comment on table public.whatsapp_template is
  'Templates do WhatsApp da conta da Meta, sincronizados pela rotina de campanhas e pelo botão da tela. category é a da Meta (é ela que define o custo); requested_category é a que o Hub pediu ao criar. Spec: whatsapp-meta-templates.md.';

drop trigger if exists whatsapp_template_set_updated_at on public.whatsapp_template;
create trigger whatsapp_template_set_updated_at
  before update on public.whatsapp_template
  for each row execute function public.set_updated_at();

alter table public.whatsapp_template enable row level security;

drop policy if exists whatsapp_template_select on public.whatsapp_template;
create policy whatsapp_template_select on public.whatsapp_template
  for select to authenticated
  using (public.marketing_can_manage());

revoke all on public.whatsapp_template from public, anon, authenticated;
grant select on public.whatsapp_template to authenticated;
grant all on public.whatsapp_template to service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Id da mensagem na Meta
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.marketing_message add column if not exists provider_id text;
create index if not exists marketing_message_provider_id_idx
  on public.marketing_message (provider_id) where provider_id is not null;
comment on column public.marketing_message.provider_id is
  'Id da mensagem no provedor (wamid da Meta, no WhatsApp). Liga o aviso de entrega à mensagem.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Config
-- ─────────────────────────────────────────────────────────────────────────────
insert into public.app_setting (key, value, is_public) values
  ('whatsapp_waba_id', '449333654922434', false),
  -- Começa com o cliente fixo de teste do projeto (peu+teste1). Sem ele (replay do CI), vazio.
  ('marketing_test_phones',
   coalesce((select u.phone from auth.users u
              where u.email = 'peu+teste1@fera.ag' and coalesce(u.phone, '') <> '' limit 1), ''),
   false)
on conflict (key) do nothing;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Custo: autenticação
-- ─────────────────────────────────────────────────────────────────────────────
update public.app_setting
   set value = (value::jsonb || jsonb_build_object(
         'whatsapp_autenticacao_usd', 0.0068,
         'fonte_whatsapp', 'Meta: tabela do Brasil desde 01/10/2026, cobrada por mensagem entregue (marketing US$ 0,0625, utilidade US$ 0,0068, autenticação US$ 0,0068). Vale a categoria em que a Meta classificou o template'
       ))::text,
       updated_at = now()
 where key = 'marketing_cost_basis'
   and not (value::jsonb ? 'whatsapp_autenticacao_usd');

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Telefones de teste na config do disparo (só pela tela)
-- ─────────────────────────────────────────────────────────────────────────────
-- Os telefones aparecem só com os 4 finais: a config também é lida pela IA.
create or replace function public.marketing_test_phones_masked()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg('final ' || right(regexp_replace(t, '\D', '', 'g'), 4)), '[]'::jsonb)
  from unnest(string_to_array(coalesce((select value from public.app_setting
                                        where key = 'marketing_test_phones'), ''), ',')) as t
  where length(regexp_replace(t, '\D', '', 'g')) >= 10;
$$;

create or replace function public.marketing_dispatch_config()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_cap text := (select value from public.app_setting where key = 'marketing_daily_send_cap');
  v_dia timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  perform public.marketing_require_manage();
  return jsonb_build_object(
    'enabled', lower(coalesce((select value from public.app_setting
                               where key = 'marketing_dispatch_enabled'), 'false')) = 'true',
    'daily_cap', case when v_cap ~ '^\d+$' then v_cap::int else 200 end,
    'run_cap', public.marketing_run_audience_cap(),
    'test_recipient', nullif((select value from public.app_setting
                              where key = 'marketing_test_recipient'), ''),
    'test_addresses', to_jsonb(public.marketing_test_addresses()),
    'test_phones', public.marketing_test_phones_masked(),
    'email_from', nullif((select value from public.app_setting
                          where key = 'marketing_email_from'), ''),
    'cost_basis', public.marketing_cost_basis(),
    -- Meia-noite de Brasília, igual ao teto do motor (run.ts). Antes contava da meia-noite UTC.
    'sent_today', (select count(*) from public.marketing_message
                   where status = 'sent' and sent_at >= v_dia));
end;
$$;

drop function if exists public.marketing_set_dispatch_config(text, integer, text, jsonb, integer);
create or replace function public.marketing_set_dispatch_config(
  p_test_recipient text default null,
  p_daily_cap integer default null,
  p_email_from text default null,
  p_actor jsonb default null,
  p_run_cap integer default null,
  p_test_phones text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before jsonb;
  v_after jsonb;
  v_tel text;
  v_tels text[] := '{}';
begin
  perform public.marketing_require_manage();
  if p_test_recipient is null and p_daily_cap is null and p_email_from is null and p_run_cap is null
     and p_test_phones is null then
    raise exception 'Nada para mudar: informe destinatário de ensaio, teto diário, teto por execução, remetente ou telefones de teste.';
  end if;
  if p_email_from is not null and not public.is_hub_admin() then
    raise exception 'O remetente só muda pela tela do Manager.';
  end if;
  -- O teto por execução é a trava contra disparo grande por engano. A IA não mexe nele.
  if p_run_cap is not null and not public.is_hub_admin() then
    raise exception 'O teto por execução só muda pela tela do Manager.';
  end if;
  -- A lista de telefones de teste é o que impede o WhatsApp de teste de ir para um cliente.
  if p_test_phones is not null and not public.is_hub_admin() then
    raise exception 'Os telefones de teste só mudam pela tela do Manager.';
  end if;
  if p_run_cap is not null and (p_run_cap < 1 or p_run_cap > 500) then
    raise exception 'O teto por execução vai de 1 a 500 pessoas.';
  end if;
  if p_daily_cap is not null and (p_daily_cap < 0 or p_daily_cap > 5000) then
    raise exception 'O teto diário vai de 0 a 5000 envios.';
  end if;
  if nullif(btrim(p_test_recipient), '') is not null
     and btrim(p_test_recipient) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'O destinatário de ensaio precisa ser um e-mail.';
  end if;
  if nullif(btrim(p_email_from), '') is not null
     and btrim(p_email_from) !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'O remetente precisa ser um e-mail.';
  end if;
  if p_test_phones is not null then
    foreach v_tel in array string_to_array(p_test_phones, ',') loop
      v_tel := regexp_replace(v_tel, '\D', '', 'g');
      continue when v_tel = '';
      if length(v_tel) < 10 or length(v_tel) > 13 then
        raise exception 'Telefone de teste inválido: use DDD e número, um por vírgula.';
      end if;
      if left(v_tel, 2) <> '55' then v_tel := '55' || v_tel; end if;
      v_tels := array_append(v_tels, v_tel);
    end loop;
    if array_length(v_tels, 1) > 5 then
      raise exception 'A lista de teste aceita até 5 telefones.';
    end if;
  end if;

  v_before := public.marketing_dispatch_config();
  if p_test_recipient is not null then
    insert into public.app_setting (key, value) values ('marketing_test_recipient', btrim(p_test_recipient))
    on conflict (key) do update set value = excluded.value, updated_at = now();
  end if;
  if p_daily_cap is not null then
    insert into public.app_setting (key, value) values ('marketing_daily_send_cap', p_daily_cap::text)
    on conflict (key) do update set value = excluded.value, updated_at = now();
  end if;
  if p_run_cap is not null then
    insert into public.app_setting (key, value) values ('marketing_run_audience_cap', p_run_cap::text)
    on conflict (key) do update set value = excluded.value, updated_at = now();
  end if;
  if p_email_from is not null then
    insert into public.app_setting (key, value) values ('marketing_email_from', btrim(p_email_from))
    on conflict (key) do update set value = excluded.value, updated_at = now();
  end if;
  if p_test_phones is not null then
    insert into public.app_setting (key, value) values ('marketing_test_phones', array_to_string(v_tels, ','))
    on conflict (key) do update set value = excluded.value, updated_at = now();
  end if;
  v_after := public.marketing_dispatch_config();

  perform public.marketing_audit_write(p_actor, 'dispatch.config', 'app_setting', null,
                                       v_before - 'sent_today', v_after - 'sent_today');
  return v_after;
end;
$$;

revoke all on function public.marketing_test_phones_masked() from public, anon, authenticated;
grant execute on function public.marketing_test_phones_masked() to service_role;
revoke all on function public.marketing_dispatch_config() from public, anon;
grant execute on function public.marketing_dispatch_config() to authenticated, service_role;
revoke all on function public.marketing_set_dispatch_config(text, integer, text, jsonb, integer, text) from public, anon;
grant execute on function public.marketing_set_dispatch_config(text, integer, text, jsonb, integer, text) to authenticated, service_role;
