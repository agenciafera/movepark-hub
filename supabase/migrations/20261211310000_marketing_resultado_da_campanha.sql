-- Resultado da campanha: entrega, abertura, clique e reservas pagas (03/12/2026).
-- Spec: docs/specs/marketing-resultado-da-campanha.md. Decisões D1 a D3 do Kallef no mesmo dia.
--
--   marketing_link                     um link rastreado por URL de cada mensagem (/r/<código>)
--   marketing_message.track_code       o código do pixel de abertura do e-mail (/o/<código>)
--   marketing_message.opened_at/open_count  a abertura do e-mail
--   marketing_link_click / marketing_message_open  chamadas pelo worker do site com a chave anon
--   email_event_marca_mensagem         o aviso da SES marca a mensagem de e-mail (entrega, devolução)
--   marketing_campaign_results         engajamento + reservas pagas pelo último toque (tela e tool)
--
-- Sai `marketing_campaign_result` (comparação antes e depois sem último toque), trocada pela nova.

-- ── 1. Colunas da mensagem ──────────────────────────────────────────────────
alter table public.marketing_message
  add column if not exists track_code text,
  add column if not exists opened_at timestamptz,
  add column if not exists open_count integer not null default 0;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'marketing_message_track_code_formato') then
    alter table public.marketing_message
      add constraint marketing_message_track_code_formato check (track_code ~ '^[A-Za-z0-9]{10}$');
  end if;
end $$;
create unique index if not exists marketing_message_track_code_key
  on public.marketing_message (track_code) where track_code is not null;

comment on column public.marketing_message.track_code is
  'Código do pixel de abertura do e-mail (movepark.co/o/<código>). Sorteado pelo motor; não deriva do id.';
comment on column public.marketing_message.opened_at is
  'Primeira abertura do e-mail pelo pixel. Estimativa: o Apple Mail baixa a imagem sozinho.';

-- ── 2. Links rastreados ─────────────────────────────────────────────────────
create table if not exists public.marketing_link (
  id               uuid primary key default gen_random_uuid(),
  code             text not null,
  message_id       uuid not null references public.marketing_message (id) on delete cascade,
  campaign_id      uuid not null references public.marketing_campaign (id) on delete cascade,
  url              text not null,
  position         smallint not null default 0,
  click_count      integer not null default 0,
  first_clicked_at timestamptz,
  last_clicked_at  timestamptz,
  created_at       timestamptz not null default now(),
  constraint marketing_link_code_key unique (code),
  constraint marketing_link_code_formato check (code ~ '^[A-Za-z0-9]{10}$'),
  constraint marketing_link_url_http check (url ~* '^https?://' and length(url) <= 2048)
);
comment on table public.marketing_link is
  'Link rastreado de mensagem de campanha (movepark.co/r/<código>): a URL de destino e os cliques. Ver 20261211310000.';

create index if not exists marketing_link_message_idx on public.marketing_link (message_id);
create index if not exists marketing_link_campaign_idx on public.marketing_link (campaign_id);

alter table public.marketing_link enable row level security;
drop policy if exists "marketing_link_leitura" on public.marketing_link;
create policy "marketing_link_leitura" on public.marketing_link
  for select to authenticated using (public.marketing_can_manage());
revoke all on table public.marketing_link from public, anon, authenticated;
grant select on table public.marketing_link to authenticated;
grant all on table public.marketing_link to service_role;

-- ── 3. O worker do site: clique e abertura ──────────────────────────────────
-- Chamadas com a chave anon, porque o link e o pixel abrem sem login. Recebem só o código, recusam
-- formato estranho antes de consultar e devolvem só a URL gravada: não existe redirecionamento para
-- uma URL que veio na requisição. p_count = false é o robô (prévia do WhatsApp, leitor de link do
-- e-mail): leva para a página sem contar.
create or replace function public.marketing_link_click(p_code text, p_count boolean default true)
returns text
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_url text;
begin
  if p_code is null or p_code !~ '^[A-Za-z0-9]{10}$' then
    return null;
  end if;
  if coalesce(p_count, true) then
    update public.marketing_link
       set click_count = click_count + 1,
           first_clicked_at = coalesce(first_clicked_at, now()),
           last_clicked_at = now()
     where code = p_code
    returning url into v_url;
  else
    select l.url into v_url from public.marketing_link l where l.code = p_code;
  end if;
  return v_url;
end;
$$;
revoke all on function public.marketing_link_click(text, boolean) from public;
grant execute on function public.marketing_link_click(text, boolean) to anon, authenticated, service_role;

create or replace function public.marketing_message_open(p_code text, p_count boolean default true)
returns boolean
language plpgsql
volatile
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  if p_code is null or p_code !~ '^[A-Za-z0-9]{10}$' or not coalesce(p_count, true) then
    return false;
  end if;
  update public.marketing_message
     set opened_at = coalesce(opened_at, now()),
         open_count = open_count + 1
   where track_code = p_code
  returning id into v_id;
  return v_id is not null;
end;
$$;
revoke all on function public.marketing_message_open(text, boolean) from public;
grant execute on function public.marketing_message_open(text, boolean) to anon, authenticated, service_role;

-- ── 4. O aviso da SES marca a mensagem de e-mail ────────────────────────────
-- O motor grava em provider_id o id que a SES devolve no SMTP; o evento traz o mesmo id. Falha
-- aberta: um erro aqui vira WARNING e nunca derruba a gravação do evento.
create or replace function public.email_event_marca_mensagem()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.ses_message_id is null then
    return new;
  end if;
  if new.event_type = 'delivery' then
    update public.marketing_message
       set delivered_at = coalesce(delivered_at, new.occurred_at),
           provider_status = coalesce(provider_status, 'delivered')
     where channel = 'email' and provider_id = new.ses_message_id;
  elsif new.event_type in ('bounce', 'complaint') then
    update public.marketing_message
       set provider_status = case new.event_type when 'bounce' then 'bounced' else 'complaint' end
     where channel = 'email' and provider_id = new.ses_message_id;
  end if;
  return new;
exception when others then
  raise warning 'email_event_marca_mensagem: %', sqlerrm;
  return new;
end;
$$;
revoke all on function public.email_event_marca_mensagem() from public, anon, authenticated;

drop trigger if exists email_event_marca_mensagem on public.email_event;
create trigger email_event_marca_mensagem
  after insert on public.email_event
  for each row execute function public.email_event_marca_mensagem();

-- Reconstrução: e-mail enviado antes desta migration não tem provider_id. Liga ao aviso de entrega
-- do mesmo destinatário, com o mesmo assunto, em até 30 minutos depois do envio.
with par as (
  select m.id, e.ses_message_id, e.occurred_at
  from public.marketing_message m
  cross join lateral (
    select ev.ses_message_id, ev.occurred_at
    from public.email_event ev
    where ev.event_type = 'delivery'
      and ev.recipient = lower(btrim(m.to_address))
      and ev.occurred_at >= m.sent_at - interval '1 minute'
      and ev.occurred_at <= m.sent_at + interval '30 minutes'
      and (ev.subject is null or m.subject is null or ev.subject = m.subject)
    order by ev.occurred_at
    limit 1
  ) e
  where m.channel = 'email'
    and m.status = 'sent'
    and m.sent_at is not null
    and m.provider_id is null
    and m.delivered_at is null
)
update public.marketing_message m
   set delivered_at = par.occurred_at,
       provider_id = par.ses_message_id,
       provider_status = coalesce(m.provider_status, 'delivered')
  from par
 where par.id = m.id;

-- ── 5. Resultado da campanha ────────────────────────────────────────────────
drop function if exists public.marketing_campaign_result(uuid, integer);

create or replace function public.marketing_campaign_results(
  p_campaign_id uuid,
  p_window_days integer default 7
) returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_janela int := greatest(1, least(coalesce(p_window_days, 7), 90));
  v_intervalo interval;
  v_nome text;
  v_empresas uuid[];
  v_cupons text[];
  v_engajamento jsonb;
  v_por_canal jsonb;
  v_resultado jsonb;
  v_ultimo_envio timestamptz;
begin
  perform public.marketing_require_manage();
  v_intervalo := make_interval(days => v_janela);

  select c.name,
         array(select distinct l.company_id from public.location l
               where l.id = any(coalesce(c.location_ids, '{}'::uuid[]))),
         array(select distinct upper(btrim(b ->> 'codigo'))
               from jsonb_array_elements(
                      case when jsonb_typeof(c.canvas -> 'nodes') = 'array' then c.canvas -> 'nodes' else '[]'::jsonb end) n
               cross join lateral jsonb_array_elements(
                      case when n ->> 'type' = 'email' and jsonb_typeof(n -> 'data' -> 'blocks') = 'array'
                           then n -> 'data' -> 'blocks' else '[]'::jsonb end) b
               where b ->> 'type' = 'cupom' and nullif(btrim(b ->> 'codigo'), '') is not null)
    into v_nome, v_empresas, v_cupons
  from public.marketing_campaign c
  where c.id = p_campaign_id and c.deleted_at is null;

  if v_nome is null then
    raise exception 'Campanha não encontrada.' using errcode = 'P0001';
  end if;

  -- Engajamento: o que aconteceu com cada mensagem desta campanha.
  with msgs as (
    select m.channel::text as canal, m.status::text as status, m.contact_id, m.delivered_at,
           m.provider_status,
           (m.opened_at is not null or m.read_at is not null or coalesce(lk.cliques, 0) > 0) as aberta,
           coalesce(lk.cliques, 0) as cliques
    from public.marketing_message m
    left join lateral (
      select sum(l.click_count)::int as cliques from public.marketing_link l where l.message_id = m.id
    ) lk on true
    where m.campaign_id = p_campaign_id
  ),
  por_canal as (
    select canal,
           jsonb_build_object(
             'alcancadas', count(distinct contact_id) filter (where status = 'sent'),
             'enviadas', count(*) filter (where status = 'sent'),
             'entregues', count(*) filter (where status = 'sent' and delivered_at is not null),
             'abertas', count(*) filter (where status = 'sent' and aberta),
             'clicaram', count(*) filter (where status = 'sent' and cliques > 0),
             'cliques', coalesce(sum(cliques) filter (where status = 'sent'), 0),
             'devolvidas', count(*) filter (where provider_status in ('bounced', 'complaint', 'failed')),
             'falharam', count(*) filter (where status = 'failed')) as obj
    from msgs
    group by canal
  )
  select
    jsonb_build_object(
      'alcancadas', (select count(distinct contact_id) from msgs where status = 'sent'),
      'enviadas', (select count(*) from msgs where status = 'sent'),
      'entregues', (select count(*) from msgs where status = 'sent' and delivered_at is not null),
      'abertas', (select count(*) from msgs where status = 'sent' and aberta),
      'clicaram', (select count(*) from msgs where status = 'sent' and cliques > 0),
      'cliques', (select coalesce(sum(cliques), 0) from msgs where status = 'sent'),
      'devolvidas', (select count(*) from msgs where provider_status in ('bounced', 'complaint', 'failed')),
      'falharam', (select count(*) from msgs where status = 'failed'),
      'puladas', (select count(*) from msgs where status = 'skipped'),
      'fora', (select count(*) from msgs where status = 'suppressed'),
      'pendentes', (select count(*) from public.marketing_enrollment e
                    where e.campaign_id = p_campaign_id and e.status in ('active', 'waiting'))),
    coalesce((select jsonb_object_agg(canal, obj) from por_canal), '{}'::jsonb)
    into v_engajamento, v_por_canal;

  select max(m.sent_at) into v_ultimo_envio
  from public.marketing_message m
  where m.campaign_id = p_campaign_id and m.status = 'sent';

  -- Resultado: reserva paga da mesma empresa até N dias depois do toque, pelo último toque.
  with toques as (
    select m.id as message_id, m.campaign_id, m.contact_id, m.sent_at, mc.contact_key, mc.profile_id,
           lower(nullif(btrim(mc.marketing_email), '')) as email,
           public.marketing_phone_match_key(nullif(btrim(mc.marketing_phone), '')) as tel_key
    from public.marketing_message m
    join public.marketing_campaign c on c.id = m.campaign_id
    join public.marketing_contact mc on mc.id = m.contact_id
    where m.status = 'sent'
      and m.sent_at is not null
      and exists (select 1 from public.location l
                  where l.id = any(coalesce(c.location_ids, '{}'::uuid[]))
                    and l.company_id = any(v_empresas))
  ),
  compras as (
    select f.booking_id, f.contact_key, f.profile_id,
           lower(f.customer_email) as email,
           public.marketing_phone_match_key(f.customer_phone) as tel_key,
           coalesce(f.total_amount, 0) as valor,
           coalesce((select min(p.paid_at) from public.payment p
                     where p.booking_id = f.booking_id and p.kind = 'booking' and p.paid_at is not null),
                    f.created_at) as pago_em
    from public.marketing_booking_fact f
    where f.is_purchase
      and f.company_id = any(v_empresas)
      and f.created_at >= (select min(t.sent_at) from toques t) - v_intervalo
  ),
  ultimo as (
    select c.booking_id, c.valor, c.pago_em, t.message_id, t.campaign_id, t.contact_id, t.sent_at
    from compras c
    cross join lateral (
      select t.*
      from toques t
      where t.sent_at <= c.pago_em
        and t.sent_at > c.pago_em - v_intervalo
        and (t.contact_key = c.contact_key
             or (t.profile_id is not null and t.profile_id = c.profile_id)
             or (t.email is not null and t.email = c.email)
             or (t.tel_key is not null and t.tel_key = c.tel_key))
      order by t.sent_at desc
      limit 1
    ) t
    where c.pago_em is not null
  ),
  atribuidas as (
    select u.*,
           exists (
             select 1
             from public.marketing_message e
             join public.marketing_link l on l.message_id = e.id
             where e.campaign_id = p_campaign_id
               and e.contact_id = u.contact_id
               and l.first_clicked_at is not null
               and l.first_clicked_at <= u.pago_em
           ) as clicou,
           coalesce((
             select sum(bc.discount_applied)
             from public.booking_coupon bc
             join public.coupon cp on cp.id = bc.coupon_id
             where bc.booking_id = u.booking_id and upper(cp.code) = any(v_cupons)
           ), 0) as desconto,
           exists (
             select 1
             from public.booking_coupon bc
             join public.coupon cp on cp.id = bc.coupon_id
             where bc.booking_id = u.booking_id and upper(cp.code) = any(v_cupons)
           ) as usou_cupom
    from ultimo u
    where u.campaign_id = p_campaign_id
  ),
  alcancadas as (
    select m.contact_id, max(m.sent_at) as ultimo_envio
    from public.marketing_message m
    where m.campaign_id = p_campaign_id and m.status = 'sent'
    group by m.contact_id
  ),
  fechadas as (
    select a.contact_id,
           exists (select 1 from atribuidas x where x.contact_id = a.contact_id) as converteu
    from alcancadas a
    where a.ultimo_envio + v_intervalo <= now()
  ),
  custo as (
    select coalesce(sum(m.cost_brl), 0) as total
    from public.marketing_message m
    where m.campaign_id = p_campaign_id and m.status = 'sent'
  )
  select jsonb_build_object(
    'reservas_atribuidas', (select count(*) from atribuidas),
    'receita_atribuida', (select coalesce(sum(valor), 0) from atribuidas),
    'pessoas_com_janela_fechada', (select count(*) from fechadas),
    'pessoas_que_reservaram', (select count(*) from fechadas where converteu),
    'conversao', (select case when count(*) > 0
                              then round(count(*) filter (where converteu)::numeric / count(*), 4) end
                  from fechadas),
    'clicaram_e_reservaram', (select count(*) from atribuidas where clicou),
    'reservas_com_sinal', (select count(*) from atribuidas where clicou or usou_cupom),
    'receita_com_sinal', (select coalesce(sum(valor), 0) from atribuidas where clicou or usou_cupom),
    'custo_brl', (select round(total, 2) from custo),
    'desconto_cupom_brl', (select coalesce(sum(desconto), 0) from atribuidas),
    'saldo_brl', round(
      (select coalesce(sum(valor), 0) from atribuidas where clicou or usou_cupom)
      - (select total from custo)
      - (select coalesce(sum(desconto), 0) from atribuidas), 2))
    into v_resultado;

  return jsonb_build_object(
    'campanha', v_nome,
    'janela_dias', v_janela,
    'regra', format('Reserva paga da mesma empresa até %s dias depois da mensagem, contando só a última campanha que tocou a pessoa.', v_janela),
    'janela_aberta_ate', case when v_ultimo_envio + v_intervalo > now() then v_ultimo_envio + v_intervalo end,
    'engajamento', v_engajamento || jsonb_build_object('por_canal', v_por_canal),
    'resultado', v_resultado,
    'aviso', 'Atribuição por último toque, sem grupo de controle: a pessoa poderia ter reservado sem a mensagem. A abertura de e-mail é estimativa.'
  );
end;
$$;
revoke all on function public.marketing_campaign_results(uuid, integer) from public, anon;
grant execute on function public.marketing_campaign_results(uuid, integer) to authenticated, service_role;
