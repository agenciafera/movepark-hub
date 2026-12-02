-- Campanha com trava de estacionamento, teto por execução, simulação e custo (02/12/2026).
-- Spec: docs/specs/marketing-automation.md § 7.5 a § 7.8.
--
-- Pedido do Kallef antes de executar a primeira campanha de abandono: não disparar para muita gente
-- por engano, nunca misturar estacionamentos, poder fazer um teste de mesa e ver o custo.
--
-- 1. Uma empresa por campanha. Campanha sem unidade pegava a base inteira (o rascunho de abandono
--    juntava 32 clientes da Pare Seguro e 2 da Abbapark). Agora: salvar unidades de empresas
--    diferentes é recusado (gatilho), e matricular sem unidade também (a matrícula é a porta de
--    toda execução, da tela, do MCP e da rotina).
-- 2. O documento do contato na hora do envio passa a ser o da unidade da campanha. Antes era o da
--    rede inteira: a condição "já comprou?" e as etiquetas {{reservas}} e {{total_gasto}} contavam
--    reserva de outro estacionamento.
-- 3. Teto de pessoas por execução (`marketing_run_audience_cap`, 50). Acima dele a matrícula
--    recusa em vez de cortar calado. Só muda pela tela do Manager, nunca pela IA.
-- 4. Simulação sem gravar nada (`marketing_simulate_campaign`), para o motor montar o teste de mesa.
-- 5. Custo: base de preço configurável (`marketing_cost_basis`), custo gravado em cada mensagem
--    enviada e leituras de gasto por campanha e da operação.
-- 6. Lista fechada de endereços que recebem o envio de teste (`marketing_test_addresses`).

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. Configuração
-- ─────────────────────────────────────────────────────────────────────────────
insert into public.app_setting (key, value, is_public) values
  ('marketing_run_audience_cap', '50', false),
  ('marketing_test_addresses', 'kallef@orbitaldev.com.br, leo.henrique@movepark.co', false),
  ('marketing_cost_basis', jsonb_build_object(
      'email_usd_por_mil', 0.10,
      'whatsapp_marketing_usd', 0.0625,
      'whatsapp_utilidade_usd', 0.0068,
      'dolar_brl', 5.5912,
      'cotacao_em', '2026-12-02',
      'fonte_email', 'Amazon SES: US$ 0,10 por mil e-mails (preço público, conta da Fera em sa-east-1)',
      'fonte_whatsapp', 'Meta: tabela do Brasil desde 01/10/2026, cobrada por mensagem entregue (marketing US$ 0,0625, utilidade US$ 0,0068)',
      'fonte_dolar', 'PTAX do Banco Central em 02/12/2026'
    )::text, false)
on conflict (key) do nothing;

create or replace function public.marketing_run_audience_cap()
returns integer
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select case when value ~ '^\d+$' then value::int end
       from public.app_setting where key = 'marketing_run_audience_cap'),
    50);
$$;

create or replace function public.marketing_test_addresses()
returns text[]
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(array(
    select lower(btrim(x))
    from unnest(regexp_split_to_array(
      coalesce((select value from public.app_setting where key = 'marketing_test_addresses'), ''),
      '[,;[:space:]]+')) x
    where btrim(x) <> ''
  ), '{}');
$$;

create or replace function public.marketing_cost_basis()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  return coalesce(
    (select value::jsonb from public.app_setting where key = 'marketing_cost_basis'),
    '{}'::jsonb);
exception when others then
  -- Valor quebrado no app_setting não pode derrubar execução nem simulação.
  return '{}'::jsonb;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Uma empresa por campanha
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.marketing_scope_problem(p_location_ids uuid[])
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when p_location_ids is null or cardinality(p_location_ids) = 0 then
      'A campanha não tem estacionamento. Escolha as unidades de uma empresa: sem isso ela pegaria clientes de todos os estacionamentos.'
    when exists (
      select 1 from unnest(p_location_ids) u(id)
      where not exists (select 1 from public.location l where l.id = u.id and l.deleted_at is null)
    ) then
      'Uma das unidades da campanha não existe mais. Escolha as unidades de novo.'
    when (select count(distinct l.company_id) from public.location l
           where l.id = any(p_location_ids)) > 1 then
      'A campanha mistura estacionamentos de empresas diferentes. Uma campanha fala com clientes de uma empresa só: crie uma campanha para cada empresa.'
  end;
$$;

create or replace function public.marketing_campaign_scope(p_campaign_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'problem', public.marketing_scope_problem(c.location_ids),
    'company_id', (select case when count(distinct l.company_id) = 1 then max(l.company_id::text) end
                     from public.location l where l.id = any(c.location_ids)),
    'company_name', (select case when count(distinct l.company_id) = 1 then max(co.name) end
                       from public.location l
                       left join public.company co on co.id = l.company_id
                      where l.id = any(c.location_ids)),
    'locations', coalesce((
      select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'company', co.name) order by l.name)
      from public.location l
      left join public.company co on co.id = l.company_id
      where l.id = any(c.location_ids)), '[]'::jsonb))
  from public.marketing_campaign c
  where c.id = p_campaign_id;
$$;

create or replace function public.marketing_campaign_scope_guard()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if cardinality(coalesce(new.location_ids, '{}')) > 0
     and (select count(distinct l.company_id) from public.location l
           where l.id = any(new.location_ids)) > 1 then
    raise exception 'Uma campanha fala com clientes de uma empresa só. As unidades escolhidas são de empresas diferentes: crie uma campanha para cada empresa.';
  end if;
  return new;
end;
$$;

drop trigger if exists marketing_campaign_scope_guard on public.marketing_campaign;
create trigger marketing_campaign_scope_guard
  before insert or update of location_ids on public.marketing_campaign
  for each row execute function public.marketing_campaign_scope_guard();

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Quem entraria: uma regra só para matrícula e simulação
--
-- Sem escopo válido não devolve ninguém. É a defesa final: mesmo que alguém chame a função sem
-- passar pela checagem, ela nunca cai no documento da rede inteira.
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.marketing_campaign_eligible(p_campaign_id uuid)
returns table (contact_id uuid, contact_key text, created_at timestamptz, doc jsonb)
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  with camp as (
    select coalesce(sg.definition, '{"match":"all","rules":[]}'::jsonb) as def,
           c.location_ids as locs
    from public.marketing_campaign c
    left join public.marketing_segment sg on sg.id = c.segment_id and sg.deleted_at is null
    where c.id = p_campaign_id
      and c.deleted_at is null
      and public.marketing_scope_problem(c.location_ids) is null
  )
  select ct.id, ct.contact_key, ct.created_at, d.doc
  from camp
  cross join lateral public.marketing_contact_doc(camp.locs) d
  join public.marketing_contact ct on ct.contact_key = d.contact_key
  where ct.deleted_at is null
    and ct.unsubscribed_at is null
    and public.marketing_eval_definition(d.doc, camp.def)
    and not exists (
      select 1 from public.marketing_enrollment e
      where e.campaign_id = p_campaign_id and e.contact_id = ct.id
    );
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Matrícula com as duas travas
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.marketing_enroll_campaign(p_campaign_id uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'extensions', 'pg_temp'
as $function$
declare
  v_locs uuid[];
  v_send_cap integer;
  v_problem text;
  v_cap integer := public.marketing_run_audience_cap();
  v_already integer;
  v_novos integer;
  v_entram integer;
  v_enrolled integer := 0;
begin
  select c.location_ids, c.send_cap into v_locs, v_send_cap
  from public.marketing_campaign c
  where c.id = p_campaign_id and c.deleted_at is null;
  if not found then
    raise exception 'Campanha não encontrada.' using errcode = 'P0002';
  end if;

  v_problem := public.marketing_scope_problem(v_locs);
  if v_problem is not null then
    raise exception '%', v_problem;
  end if;

  select count(*) into v_already
  from public.marketing_enrollment where campaign_id = p_campaign_id;

  select count(*)::int into v_novos from public.marketing_campaign_eligible(p_campaign_id);
  v_entram := least(v_novos, greatest(0, v_send_cap - v_already));

  -- Recusa em vez de cortar: cortar calado escolheria por ordem de cadastro quem recebe, e quem
  -- montou a campanha acharia que ela pegou todo mundo.
  if v_entram > v_cap then
    raise exception 'Esta execução colocaria % pessoas na campanha, acima do teto de % por execução. Baixe o teto de pessoas da campanha para % ou menos, ou divida o segmento.',
      v_entram, v_cap, v_cap;
  end if;

  with ins as (
    insert into public.marketing_enrollment (campaign_id, contact_id, status)
    select p_campaign_id, e.contact_id, 'active'
    from (
      select el.contact_id from public.marketing_campaign_eligible(p_campaign_id) el
      order by el.created_at
      limit v_entram
    ) e
    on conflict (campaign_id, contact_id) do nothing
    returning 1
  )
  select count(*)::int into v_enrolled from ins;

  return jsonb_build_object(
    'enrolled', v_enrolled,
    'already', v_already,
    'eligible', v_novos,
    'send_cap', v_send_cap,
    'run_cap', v_cap
  );
end;
$function$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. O envio lê o documento da unidade da campanha
--
-- O documento é calculado uma vez por chamada (CTE materializada), não uma vez por pessoa como a
-- versão anterior fazia com o lateral.
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.marketing_due_enrollments(
  p_campaign_id uuid,
  p_limit integer default 100
) returns table (
  enrollment_id uuid,
  contact_id uuid,
  contact_key text,
  display_name text,
  email text,
  phone text,
  status public.marketing_enrollment_status,
  current_node_id text,
  email_consent boolean,
  whatsapp_consent boolean,
  email_suppressed boolean,
  whatsapp_suppressed boolean,
  doc jsonb
)
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $fn$
  with camp as (
    select case when cardinality(location_ids) > 0 then location_ids end as locs
    from public.marketing_campaign
    where id = p_campaign_id
  ),
  docs as materialized (
    select d.contact_key, d.doc
    from camp cross join lateral public.marketing_contact_doc(camp.locs) d
  )
  select
    e.id,
    c.id,
    c.contact_key,
    c.display_name,
    c.marketing_email,
    c.marketing_phone,
    e.status,
    e.current_node_id,
    c.email_consent,
    c.whatsapp_consent,
    exists (
      select 1 from public.marketing_suppression s
      where s.contact_key = c.contact_key and s.channel = 'email'
    ),
    exists (
      select 1 from public.marketing_suppression s
      where s.contact_key = c.contact_key and s.channel = 'whatsapp'
    ),
    coalesce(d.doc, '{}'::jsonb)
  from public.marketing_enrollment e
  join public.marketing_contact c on c.id = e.contact_id
  left join docs d on d.contact_key = c.contact_key
  where e.campaign_id = p_campaign_id
    and e.status in ('active', 'waiting')
    and (e.wait_until is null or e.wait_until <= now())
    and c.deleted_at is null
    and c.unsubscribed_at is null
  order by e.entered_at
  limit greatest(1, least(coalesce(p_limit, 100), 500));
$fn$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Custo
-- ─────────────────────────────────────────────────────────────────────────────
alter table public.marketing_message add column if not exists cost_brl numeric(12, 6);
comment on column public.marketing_message.cost_brl is
  'Custo estimado da mensagem em reais, gravado no envio pela base de marketing_cost_basis do momento. Nulo para o que não saiu.';

-- O que já saiu ganha o custo pela base de hoje.
update public.marketing_message m
   set cost_brl = round(
         case when m.channel::text = 'email'
              then coalesce((b.v ->> 'email_usd_por_mil')::numeric, 0) / 1000
              else coalesce((b.v ->> 'whatsapp_marketing_usd')::numeric, 0) end
         * coalesce((b.v ->> 'dolar_brl')::numeric, 0), 6)
  from (select public.marketing_cost_basis() as v) b
 where m.status = 'sent' and m.cost_brl is null;

create or replace function public.marketing_campaign_cost(p_campaign_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.marketing_require_manage();
  return (
    select jsonb_build_object(
      'mensagens', count(*),
      'email', count(*) filter (where m.channel::text = 'email'),
      'whatsapp', count(*) filter (where m.channel::text = 'whatsapp'),
      'custo_brl', coalesce(sum(m.cost_brl), 0),
      'media_por_mensagem_brl', case when count(*) > 0 then round(coalesce(sum(m.cost_brl), 0) / count(*), 6) end,
      'primeiro_envio', min(m.sent_at),
      'ultimo_envio', max(m.sent_at))
    from public.marketing_message m
    where m.campaign_id = p_campaign_id and m.status = 'sent');
end;
$$;

create or replace function public.marketing_cost_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_mes timestamptz := date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  perform public.marketing_require_manage();
  return (
    select jsonb_build_object(
      'mes', jsonb_build_object(
        'desde', v_mes,
        'mensagens', count(*) filter (where m.sent_at >= v_mes),
        'custo_brl', coalesce(sum(m.cost_brl) filter (where m.sent_at >= v_mes), 0)),
      'total', jsonb_build_object(
        'mensagens', count(*),
        'campanhas', count(distinct m.campaign_id),
        'custo_brl', coalesce(sum(m.cost_brl), 0),
        'media_por_mensagem_brl', case when count(*) > 0 then round(coalesce(sum(m.cost_brl), 0) / count(*), 6) end,
        'media_por_campanha_brl', case when count(distinct m.campaign_id) > 0
          then round(coalesce(sum(m.cost_brl), 0) / count(distinct m.campaign_id), 6) end),
      'base', public.marketing_cost_basis())
    from public.marketing_message m
    where m.status = 'sent');
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. Simulação: tudo o que o teste de mesa precisa, sem gravar nada
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.marketing_simulate_campaign(
  p_campaign_id uuid,
  p_limit integer default 500
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_c record;
  v_scope jsonb;
  v_cap integer := public.marketing_run_audience_cap();
  v_already integer;
  v_novos integer := 0;
  v_contatos jsonb := '[]'::jsonb;
  v_unidades jsonb := '[]'::jsonb;
  v_vencidos jsonb := '[]'::jsonb;
  v_dia timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  v_limit integer := greatest(1, least(coalesce(p_limit, 500), 1000));
begin
  perform public.marketing_require_manage();

  select c.id, c.name, c.status, c.send_cap, c.location_ids, c.canvas, c.segment_id,
         sg.name as segment_name
    into v_c
  from public.marketing_campaign c
  left join public.marketing_segment sg on sg.id = c.segment_id and sg.deleted_at is null
  where c.id = p_campaign_id and c.deleted_at is null;
  if not found then
    raise exception 'Campanha não encontrada.';
  end if;

  v_scope := public.marketing_campaign_scope(p_campaign_id);
  select count(*) into v_already from public.marketing_enrollment where campaign_id = p_campaign_id;

  if v_scope ->> 'problem' is null then
    with el as materialized (
      select * from public.marketing_campaign_eligible(p_campaign_id)
    )
    select
      (select count(*)::int from el),
      coalesce((
        select jsonb_agg(to_jsonb(x) order by x.created_at)
        from (
          select el.contact_id, el.contact_key, el.created_at,
                 coalesce(ct.display_name, el.doc ->> 'display_name') as display_name,
                 ct.marketing_email as email,
                 ct.marketing_phone as phone,
                 ct.email_consent,
                 ct.whatsapp_consent,
                 exists (select 1 from public.marketing_suppression s
                          where s.contact_key = el.contact_key and s.channel = 'email') as email_suppressed,
                 exists (select 1 from public.marketing_suppression s
                          where s.contact_key = el.contact_key and s.channel = 'whatsapp') as whatsapp_suppressed,
                 l.name as location_name,
                 el.doc
          from el
          join public.marketing_contact ct on ct.id = el.contact_id
          left join public.location l on l.id = nullif(el.doc ->> 'last_location_id', '')::uuid
          order by el.created_at
          limit v_limit
        ) x), '[]'::jsonb),
      coalesce((
        select jsonb_agg(jsonb_build_object('location_id', u.lid, 'name', u.name, 'pessoas', u.n)
                         order by u.n desc)
        from (
          select nullif(el.doc ->> 'last_location_id', '')::uuid as lid, l.name, count(*)::int as n
          from el
          left join public.location l on l.id = nullif(el.doc ->> 'last_location_id', '')::uuid
          group by 1, 2
        ) u), '[]'::jsonb)
    into v_novos, v_contatos, v_unidades;

    select coalesce(jsonb_agg(jsonb_build_object(
             'enrollment_id', d.enrollment_id,
             'contact_id', d.contact_id,
             'contact_key', d.contact_key,
             'display_name', coalesce(d.display_name, d.doc ->> 'display_name'),
             'email', d.email,
             'phone', d.phone,
             'current_node_id', d.current_node_id,
             'email_consent', d.email_consent,
             'whatsapp_consent', d.whatsapp_consent,
             'email_suppressed', d.email_suppressed,
             'whatsapp_suppressed', d.whatsapp_suppressed,
             'location_name', l.name,
             'doc', d.doc)), '[]'::jsonb)
      into v_vencidos
    from public.marketing_due_enrollments(p_campaign_id, v_limit) d
    left join public.location l on l.id = nullif(d.doc ->> 'last_location_id', '')::uuid;
  end if;

  return jsonb_build_object(
    'campaign', jsonb_build_object(
      'id', v_c.id, 'name', v_c.name, 'status', v_c.status, 'send_cap', v_c.send_cap,
      'segment_id', v_c.segment_id, 'segment_name', v_c.segment_name),
    'canvas', coalesce(v_c.canvas, '{"nodes":[],"edges":[]}'::jsonb),
    'scope', v_scope,
    'already_enrolled', v_already,
    'eligible_total', v_novos,
    'run_cap', v_cap,
    'contacts', v_contatos,
    'by_location', v_unidades,
    'due', v_vencidos,
    'spent', (
      select jsonb_build_object(
        'mensagens', count(*),
        'email', count(*) filter (where m.channel::text = 'email'),
        'whatsapp', count(*) filter (where m.channel::text = 'whatsapp'),
        'custo_brl', coalesce(sum(m.cost_brl), 0))
      from public.marketing_message m
      where m.campaign_id = p_campaign_id and m.status = 'sent'),
    'dispatch', jsonb_build_object(
      'enabled', lower(coalesce((select value from public.app_setting
                                  where key = 'marketing_dispatch_enabled'), 'false')) = 'true',
      'daily_cap', coalesce((select case when value ~ '^\d+$' then value::int end
                               from public.app_setting where key = 'marketing_daily_send_cap'), 200),
      'sent_today', (select count(*) from public.marketing_message
                      where status = 'sent' and sent_at >= v_dia),
      'test_recipient', nullif((select value from public.app_setting
                                 where key = 'marketing_test_recipient'), ''),
      'test_addresses', to_jsonb(public.marketing_test_addresses())),
    'cost_basis', public.marketing_cost_basis());
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. Config de disparo: teto por execução, endereços de teste e o dia em Brasília
-- ─────────────────────────────────────────────────────────────────────────────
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
    'email_from', nullif((select value from public.app_setting
                          where key = 'marketing_email_from'), ''),
    'cost_basis', public.marketing_cost_basis(),
    -- Meia-noite de Brasília, igual ao teto do motor (run.ts). Antes contava da meia-noite UTC.
    'sent_today', (select count(*) from public.marketing_message
                   where status = 'sent' and sent_at >= v_dia));
end;
$$;

drop function if exists public.marketing_set_dispatch_config(text, integer, text, jsonb);
create or replace function public.marketing_set_dispatch_config(
  p_test_recipient text default null,
  p_daily_cap integer default null,
  p_email_from text default null,
  p_actor jsonb default null,
  p_run_cap integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before jsonb;
  v_after jsonb;
begin
  perform public.marketing_require_manage();
  if p_test_recipient is null and p_daily_cap is null and p_email_from is null and p_run_cap is null then
    raise exception 'Nada para mudar: informe destinatário de ensaio, teto diário, teto por execução ou remetente.';
  end if;
  if p_email_from is not null and not public.is_hub_admin() then
    raise exception 'O remetente só muda pela tela do Manager.';
  end if;
  -- O teto por execução é a trava contra disparo grande por engano. A IA não mexe nele.
  if p_run_cap is not null and not public.is_hub_admin() then
    raise exception 'O teto por execução só muda pela tela do Manager.';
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
  v_after := public.marketing_dispatch_config();

  perform public.marketing_audit_write(p_actor, 'dispatch.config', 'app_setting', null,
                                       v_before - 'sent_today', v_after - 'sent_today');
  return v_after;
end;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 8. Permissões. Função nova no public nasce executável por anon e authenticated (default
-- privileges do Supabase), então o revoke é nominal.
-- ─────────────────────────────────────────────────────────────────────────────
revoke all on function public.marketing_run_audience_cap() from public, anon, authenticated;
revoke all on function public.marketing_test_addresses() from public, anon, authenticated;
revoke all on function public.marketing_cost_basis() from public, anon, authenticated;
revoke all on function public.marketing_scope_problem(uuid[]) from public, anon, authenticated;
revoke all on function public.marketing_campaign_scope(uuid) from public, anon, authenticated;
revoke all on function public.marketing_campaign_scope_guard() from public, anon, authenticated;
revoke all on function public.marketing_campaign_eligible(uuid) from public, anon, authenticated;
revoke all on function public.marketing_enroll_campaign(uuid) from public, anon, authenticated;
revoke all on function public.marketing_due_enrollments(uuid, integer) from public, anon, authenticated;
revoke all on function public.marketing_simulate_campaign(uuid, integer) from public, anon, authenticated;
revoke all on function public.marketing_campaign_cost(uuid) from public, anon;
revoke all on function public.marketing_cost_overview() from public, anon;
revoke all on function public.marketing_dispatch_config() from public, anon;
revoke all on function public.marketing_set_dispatch_config(text, integer, text, jsonb, integer) from public, anon;

grant execute on function public.marketing_run_audience_cap() to service_role;
grant execute on function public.marketing_test_addresses() to service_role;
grant execute on function public.marketing_cost_basis() to service_role;
grant execute on function public.marketing_scope_problem(uuid[]) to service_role;
grant execute on function public.marketing_campaign_scope(uuid) to service_role;
grant execute on function public.marketing_campaign_eligible(uuid) to service_role;
grant execute on function public.marketing_enroll_campaign(uuid) to service_role;
grant execute on function public.marketing_due_enrollments(uuid, integer) to service_role;
grant execute on function public.marketing_simulate_campaign(uuid, integer) to service_role;
grant execute on function public.marketing_campaign_cost(uuid) to authenticated, service_role;
grant execute on function public.marketing_cost_overview() to authenticated, service_role;
grant execute on function public.marketing_dispatch_config() to authenticated, service_role;
grant execute on function public.marketing_set_dispatch_config(text, integer, text, jsonb, integer) to authenticated, service_role;

comment on function public.marketing_simulate_campaign(uuid, integer) is
  'Teste de mesa da campanha: escopo, quem entraria, quem já está com passo vencido, gasto, config de disparo e base de custo. Não grava nada. O motor (simulate.ts) anda o fluxo e calcula as mensagens e o custo.';
comment on function public.marketing_scope_problem(uuid[]) is
  'Por que a campanha não pode rodar com estas unidades (sem unidade, unidade apagada ou empresas diferentes). Nulo quando pode.';
