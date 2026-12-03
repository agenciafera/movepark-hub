-- O endereço da campanha cai para o login quando a reserva não trouxe contato (03/12/2026).
-- Spec: docs/specs/marketing-automation.md § 1.1.
--
-- A base de marketing copia e-mail e telefone do que a pessoa digitou na reserva. Quem estava
-- logado e largou o checkout antes de preencher o contato ficava com a chave uid:<perfil> e sem
-- endereço: 453 dos 876 contatos em 03/12/2026, todos com e-mail ou telefone verificado no login.
-- Nas três campanhas de abandono, 12 das 31 pessoas não receberam nada por isso.
--
-- ADR-006: e-mail e telefone verificados moram em auth.users e são lidos ao vivo, por função
-- security definer, nunca copiados para tabela editável. Por isso marketing_contact continua como
-- está e o endereço é resolvido na hora: primeiro o da reserva, depois o do login, e só o
-- verificado (confirmed_at), de conta não apagada nem bloqueada.
--
-- O bloqueio acompanha o endereço resolvido. O "parar" do WhatsApp grava tel:<número> e a
-- devolução da SES grava o próprio e-mail; os dois passam a valer também para quem é alcançado
-- pelo login, que não tem marketing_phone nem marketing_email para casar.
--
-- O documento do contato ganha o mesmo endereço (o alcance da prévia bate com o envio) e o nome do
-- perfil quando a reserva não trouxe nome.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Endereço verificado do login
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.marketing_login_address(p_profile_id uuid)
returns table (email text, phone text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    case when u.email_confirmed_at is not null then lower(nullif(btrim(u.email), '')) end,
    case when u.phone_confirmed_at is not null
          and nullif(regexp_replace(coalesce(u.phone, ''), '\D', '', 'g'), '') is not null
         then '+' || regexp_replace(u.phone, '\D', '', 'g') end
  from auth.users u
  where p_profile_id is not null
    and u.id = p_profile_id
    and u.deleted_at is null
    and (u.banned_until is null or u.banned_until <= now());
$$;
revoke all on function public.marketing_login_address(uuid) from public, anon, authenticated;
grant execute on function public.marketing_login_address(uuid) to service_role;

comment on function public.marketing_login_address(uuid) is
  'E-mail e telefone verificados do login (auth.users), lidos ao vivo. Reserva do marketing quando a reserva não trouxe contato (ADR-006). Só serviço.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Endereço do contato para envio: reserva, senão login; bloqueio pelo endereço resolvido
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.marketing_contact_address(p_contact_id uuid)
returns table (email text, phone text, email_suppressed boolean, whatsapp_suppressed boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with c as (
    select ct.contact_key,
           coalesce(nullif(btrim(ct.marketing_email), ''), lg.email) as email,
           coalesce(nullif(btrim(ct.marketing_phone), ''), lg.phone) as phone
      from public.marketing_contact ct
      left join lateral public.marketing_login_address(ct.profile_id) lg on true
     where ct.id = p_contact_id
  )
  select c.email,
         c.phone,
         exists (select 1 from public.marketing_suppression s
                  where s.channel = 'email'
                    and s.contact_key in (c.contact_key, lower(c.email))),
         exists (select 1 from public.marketing_suppression s
                  where s.channel = 'whatsapp'
                    and s.contact_key in (c.contact_key, 'tel:' || public.marketing_phone_match_key(c.phone)))
    from c;
$$;
revoke all on function public.marketing_contact_address(uuid) from public, anon, authenticated;
grant execute on function public.marketing_contact_address(uuid) to service_role;

comment on function public.marketing_contact_address(uuid) is
  'Para onde vai a mensagem do contato: e-mail e telefone da reserva, senão os verificados do login, e se cada canal está bloqueado pelo contato ou pelo próprio endereço. Só serviço.';

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Quem está na vez: corpo igual ao da 20261211100000, com o endereço resolvido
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
    a.email,
    a.phone,
    e.status,
    e.current_node_id,
    c.email_consent,
    c.whatsapp_consent,
    a.email_suppressed,
    a.whatsapp_suppressed,
    coalesce(d.doc, '{}'::jsonb)
  from public.marketing_enrollment e
  join public.marketing_contact c on c.id = e.contact_id
  cross join lateral public.marketing_contact_address(c.id) a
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
-- 4. Teste de mesa: corpo igual ao da 20261211100000, com o mesmo endereço do envio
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
                 a.email,
                 a.phone,
                 ct.email_consent,
                 ct.whatsapp_consent,
                 a.email_suppressed,
                 a.whatsapp_suppressed,
                 l.name as location_name,
                 el.doc
          from el
          join public.marketing_contact ct on ct.id = el.contact_id
          cross join lateral public.marketing_contact_address(ct.id) a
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
-- 5. Documento do contato: corpo igual ao da 20261210240000, com endereço e nome do login
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.marketing_contact_doc(
  p_location_ids uuid[] default null
) returns table (contact_key text, doc jsonb)
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select
    m.contact_key,
    jsonb_build_object(
      'display_name', coalesce(c.display_name, m.display_name, nullif(btrim(p.full_name), '')),
      'bookings_count', m.bookings_count,
      'cancelled_count', m.cancelled_count,
      'total_spent', m.total_spent,
      'avg_ticket', m.avg_ticket,
      'last_ticket', m.last_ticket,
      'days_since_last', m.days_since_last,
      'days_since_first', m.days_since_first,
      'bookings_30', m.bookings_30,
      'bookings_90', m.bookings_90,
      'bookings_180', m.bookings_180,
      'bookings_365', m.bookings_365,
      'avg_stay_days', m.avg_stay_days,
      'avg_lead_days', m.avg_lead_days,
      'distinct_locations', m.distinct_locations,
      'top_location_id', m.top_location_id,
      'top_dow', m.top_dow,
      'weekend_share', m.weekend_share,
      'vacation_bookings', m.vacation_bookings,
      'vacation_share', m.vacation_share,
      'avg_gap_days', m.avg_gap_days,
      'cycle_overdue_days', case when m.avg_gap_days is not null and m.days_since_last is not null
        then round(m.days_since_last - m.avg_gap_days, 1) end,
      'has_second_booking', (m.second_booking_at is not null),
      'vehicle_model', m.vehicle_model,
      'vehicle_brand', m.vehicle_brand,
      'vehicle_origin', m.vehicle_origin,
      'vehicle_color', m.vehicle_color,
      'abandoned', m.abandoned,
      'cohort', m.cohort::text,
      'growth_stage', m.growth_stage::text,
      'subscription_candidate', m.subscription_candidate,
      'r_score', r.r_score,
      'f_score', r.f_score,
      'm_score', r.m_score,
      'rfm_segment', r.rfm_segment,
      'last_location_id', m.last_location_id,
      'email', coalesce(m.email, lg.email),
      'phone', coalesce(m.phone, lg.phone),
      'tags', coalesce(to_jsonb(c.tags), '[]'::jsonb),
      'email_consent', coalesce(c.email_consent, false),
      'whatsapp_consent', coalesce(c.whatsapp_consent, false),
      'unsubscribed', (c.unsubscribed_at is not null),
      'has_contact_record', (c.id is not null)
    ) || coalesce(x.extras, '{}'::jsonb) as doc
  from public.marketing_contact_metrics(p_location_ids) m
  left join public.marketing_contact_rfm(p_location_ids) r on r.contact_key = m.contact_key
  left join public.marketing_contact c
    on c.contact_key = m.contact_key and c.deleted_at is null
  left join public.marketing_contact_extras(p_location_ids) x on x.contact_key = m.contact_key
  left join public.profiles p on p.id = m.profile_id
  left join lateral public.marketing_login_address(m.profile_id) lg on true;
$$;

revoke all on function public.marketing_due_enrollments(uuid, integer) from public, anon, authenticated;
grant execute on function public.marketing_due_enrollments(uuid, integer) to service_role;
revoke all on function public.marketing_simulate_campaign(uuid, integer) from public, anon, authenticated;
grant execute on function public.marketing_simulate_campaign(uuid, integer) to service_role;
