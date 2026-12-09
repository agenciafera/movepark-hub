-- Canal de aquisição da reserva: uma regra só, no banco, para o dashboard e para as ferramentas.
--
-- Até aqui a Atribuição agrupava por `utm_source` cru, e o mesmo canal aparecia em várias grafias
-- (a Pare Seguro teve três em um mês; o Google Ads chega como `google/cpc` no Hub e como
-- `google/organic` com `gclid` no white-label). A lista fechada abaixo é a que o dashboard mostra,
-- derivada dos pares que existem no banco em 08/12/2026 (Hub e `wl_booking.utm`). Grafia nova cai
-- em "Outro" e aparece: nada é escondido, e a regra cresce aqui, nunca na tela.
--
-- Ordem de decisão (a primeira que casar vence):
--   1. origin de agente (whatsapp-bot, webchat-bot, mcp) ou utm de bot          → mia
--   2. automação de CRM (abandono, primeira compra, e-mail, WhatsApp)            → crm
--   3. click id do Google (gclid/gbraid/wbraid) ou google + meio pago            → google_ads
--   4. click id da Meta (fbclid) ou facebook/instagram/meta + meio pago           → meta_ads
--   5. assistentes de IA (chatgpt, perplexity, gemini, claude, copilot)           → ia
--   6. fonte ou referrer do próprio site da Movepark (incl. *.movepark.co)       → site_movepark
--   7. fonte ou referrer com o nome do estacionamento, ou widget do site dele     → site_parceiro
--   8. busca orgânica (google, bing, duckduckgo, perfil da empresa no Google)     → busca_organica
--   9. facebook/instagram sem click id                                           → social_organico
--  10. direct/none, ou nada                                                      → direto
--  11. o resto                                                                   → outro
--
-- `p_company_keys` são as chaves da empresa dona da unidade (slug e nome, só letras e números em
-- minúsculo), para "site do parceiro" não depender de uma lista fixa de domínios: `pareseguro.com`
-- casa `pare-seguro`, `aeroparking.com.br` casa `aeropark`. A chave da Movepark nunca entra aí.

create or replace function public.marketing_channel_key(p text)
returns text
language sql
immutable
set search_path to 'pg_catalog', 'pg_temp'
as $$
  select nullif(regexp_replace(lower(coalesce(p, '')), '[^a-z0-9]', '', 'g'), '')
$$;
comment on function public.marketing_channel_key(text) is
  'Só letras e números, em minúsculo: "Pare Seguro", "pare-seguro" e "pareseguro.com" viram chaves comparáveis.';

create or replace function public.marketing_channel(
  p_origin text,
  p_utm_source text,
  p_utm_medium text,
  p_referrer text,
  p_click_id_type text,
  p_company_keys text[] default '{}'
)
returns text
language plpgsql
immutable
set search_path to 'pg_catalog', 'pg_temp'
as $$
declare
  src text := nullif(lower(trim(coalesce(p_utm_source, ''))), '');
  med text := nullif(lower(trim(coalesce(p_utm_medium, ''))), '');
  org text := nullif(lower(trim(coalesce(p_origin, ''))), '');
  cid text := nullif(lower(trim(coalesce(p_click_id_type, ''))), '');
  -- host do referrer sem esquema, www, porta e caminho
  host text := nullif(regexp_replace(regexp_replace(
                 split_part(split_part(regexp_replace(lower(trim(coalesce(p_referrer, ''))), '^[a-z][a-z0-9+.-]*://', ''), '/', 1), ':', 1),
                 '^www\.', ''), '\.$', ''), '');
  -- primeiro rótulo da fonte ou do host ("virapark.com.br" → "virapark", "garageinn.fera.ag" → "garageinn")
  src_label text;
  host_label text;
  k text;
  paid boolean := med in ('cpc', 'ppc', 'paid', 'paid_social', 'paidsocial', 'cpm', 'display', 'rmkt', 'remarketing', 'retargeting', 'ads', 'adwords');
begin
  -- 1. agentes da Movepark: a venda fechou na conversa
  if org in ('whatsapp-bot', 'webchat-bot', 'mcp')
     or src in ('whatsapp-bot', 'webchat-bot', 'chatbot-movepark', 'mia')
     or med = 'bot' then
    return 'mia';
  end if;

  -- 2. CRM e automação: quem fechou a venda foi a régua (abandono de carrinho, primeira compra,
  --    e-mail, WhatsApp), mesmo que o click id do anúncio de origem tenha sobrevivido no UTM
  if med in ('automacao', 'automation', 'email', 'e-mail', 'sms', 'whatsapp', 'crm', 'push')
     or src in ('abandoned_order', 'abandono_carrinho', 'abandoned-cart', 'primeiracompra', 'crm', 'newsletter', 'email') then
    return 'crm';
  end if;

  -- 3. Google Ads: o click id prova o anúncio, mesmo quando o UTM diz "organic"
  if cid in ('gclid', 'gbraid', 'wbraid', 'dclid')
     or (src in ('google', 'googleads', 'google-ads', 'adwords', 'youtube') and paid)
     or (src = 'google' and med = 'cpc') then
    return 'google_ads';
  end if;

  -- 4. Meta Ads
  if cid = 'fbclid'
     or src in ('fbc', 'facebookads', 'facebook-ads', 'facebook_ads', 'instagram_ads', 'instagramads', 'meta_ads', 'meta-ads', 'metaads')
     or src like 'fbc\_%'
     or (src in ('facebook', 'fb', 'ig', 'instagram', 'meta') and paid) then
    return 'meta_ads';
  end if;

  -- 5. assistentes de IA
  if coalesce(src, '') ~ '(chatgpt|openai|perplexity|gemini|bard|claude|anthropic|copilot|bing\.com/chat|you\.com|mistral|deepseek)'
     or coalesce(host, '') ~ '(chatgpt\.com|openai\.com|perplexity\.ai|gemini\.google\.com|claude\.ai|copilot\.microsoft\.com|you\.com|deepseek\.com)' then
    return 'ia';
  end if;

  -- 6. o próprio site da Movepark trouxe (vitrine → white-label, redirect de subdomínio, bolinha)
  if coalesce(src, '') ~ '(^|[^a-z])movepark($|[^a-z])' or coalesce(src, '') like '%.movepark.co'
     or coalesce(host, '') = 'movepark.co' or coalesce(host, '') like '%.movepark.co' then
    return 'site_movepark';
  end if;

  -- 7. site do estacionamento: nome da empresa na fonte ou no host, ou widget do site dele
  src_label := public.marketing_channel_key(split_part(coalesce(src, ''), '.', 1));
  host_label := public.marketing_channel_key(split_part(coalesce(host, ''), '.', 1));
  if src in ('header-site', 'footer-site', 'box-preco-site', 'site') and coalesce(med, '') in ('referral', 'site', 'link') then
    return 'site_parceiro';
  end if;
  -- O host do referrer só decide quando a fonte não diz nada (vazia, direct, nao-identificado):
  -- "ig/social" vindo do site do parceiro continua sendo Instagram, não site do parceiro.
  foreach k in array coalesce(p_company_keys, '{}') loop
    continue when k is null or length(k) < 4;
    if (src_label is not null and (src_label = k or src_label like k || '%' or k like src_label || '%'))
       or ((src is null or src in ('direct', '(direct)', 'nao-identificado', 'none'))
           and host_label is not null
           and (host_label = k or host_label like k || '%' or k like host_label || '%')) then
      return 'site_parceiro';
    end if;
  end loop;

  -- 8. busca orgânica
  if (src in ('google', 'bing', 'duckduckgo', 'yahoo', 'ecosia', 'google-meu-negocio', 'gmb', 'gbp')
      and (med is null or med in ('organic', 'referral', 'unknown', 'none')))
     or src like 'com.google.android.%'
     or coalesce(host, '') ~ '(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|search\.yahoo\.com|ecosia\.org)$' then
    return 'busca_organica';
  end if;

  -- 9. social sem anúncio
  if src in ('facebook', 'fb', 'ig', 'instagram', 'meta', 'tiktok', 'linkedin', 'youtube', 'twitter', 'x', 'pinterest')
     or coalesce(host, '') ~ '(facebook\.com|instagram\.com|tiktok\.com|linkedin\.com|youtube\.com|t\.co)$' then
    return 'social_organico';
  end if;

  -- 10. direto ou sem nada que diga de onde veio
  if (src is null and host is null) or src in ('direct', '(direct)', 'nao-identificado', 'none') then
    return 'direto';
  end if;

  return 'outro';
end
$$;
comment on function public.marketing_channel(text, text, text, text, text, text[]) is
  'Canal de aquisição (lista fechada) a partir de origin, utm_source, utm_medium, referrer, tipo de click id e chaves da empresa. Ver docs/specs/canais-de-aquisicao.md.';

create or replace function public.marketing_channel_label(p_channel text)
returns text
language sql
immutable
set search_path to 'pg_catalog', 'pg_temp'
as $$
  select case p_channel
    when 'google_ads'      then 'Google Ads'
    when 'busca_organica'  then 'Busca orgânica'
    when 'meta_ads'        then 'Meta Ads'
    when 'social_organico' then 'Redes sociais'
    when 'ia'              then 'Assistentes de IA'
    when 'site_parceiro'   then 'Site do estacionamento'
    when 'site_movepark'   then 'Site Movepark'
    when 'mia'             then 'Mia (WhatsApp e chat)'
    when 'crm'             then 'CRM e automação'
    when 'direto'          then 'Direto ou sem origem'
    else 'Outro'
  end
$$;
comment on function public.marketing_channel_label(text) is 'Rótulo humano do canal de aquisição; a mesma lista de marketing_channel.';

-- ── A leitura por canal: dashboard do Manager e tool do MCP ──────────────────────────────────
--
-- Eixo: a data em que a reserva foi criada (Hub: `created_at`; white-label: `wl_created_at`),
-- porque aquisição é sobre quando o cliente chegou, não sobre quando estaciona. Venda paga: no Hub
-- `confirmed`/`checked_in`/`completed` com `total_amount`; no white-label `confirmed` sem duplicada,
-- com `paid_total_cents` (a mesma régua de `manager_dashboard_overview`). O período anterior sai
-- junto (o informado, ou o de mesmo tamanho logo antes) para o card mostrar a variação, e a série
-- semanal alimenta a mistura ao longo do tempo. `p_source` segue o filtro de origem do dashboard.
-- Quem pode: hub_admin na tela e service_role pela tool do Manager (ADR-012).

create or replace function public.marketing_channel_summary(
  p_from timestamptz,
  p_to timestamptz,
  p_compare_from timestamptz default null,
  p_compare_to timestamptz default null,
  p_location_ids uuid[] default null,
  p_source text default 'all'
)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_locs uuid[];
  v_hub boolean;
  v_wl boolean;
  v_prev_from timestamptz;
  v_prev_to timestamptz;
  v_result jsonb;
begin
  if not (public.is_hub_admin() or coalesce(auth.role(), '') = 'service_role') then
    raise exception 'Sem permissão para os canais de aquisição.' using errcode = '42501';
  end if;
  if p_source is null or p_source not in ('hub', 'wl', 'all') then
    raise exception 'p_source inválido: %', p_source using errcode = '22023';
  end if;
  if p_from is null or p_to is null or p_to <= p_from then
    raise exception 'Período inválido.' using errcode = '22023';
  end if;

  v_locs := nullif(p_location_ids, '{}'::uuid[]);
  v_hub := p_source in ('hub', 'all');
  v_wl := p_source in ('wl', 'all');
  if p_compare_from is not null and p_compare_to is not null and p_compare_to > p_compare_from then
    v_prev_from := p_compare_from;
    v_prev_to := p_compare_to;
  else
    v_prev_from := p_from - (p_to - p_from);
    v_prev_to := p_from;
  end if;

  with keys as (
    select c.id,
           array_remove(array[public.marketing_channel_key(c.slug), public.marketing_channel_key(c.name)], null) as ks
      from public.company c
  ),
  linhas as (
    select 'hub'::text as origem,
           b.created_at as criado_em,
           public.marketing_channel(b.origin, b.utm_source, b.utm_medium,
                                    b.attribution ->> 'referrer', b.attribution ->> 'click_id_type', k.ks) as channel,
           b.status::text in ('confirmed', 'checked_in', 'completed') as paga,
           coalesce(b.total_amount, 0)::numeric as receita
      from public.booking b
      join public.location l on l.id = b.location_id
      left join keys k on k.id = l.company_id
     where v_hub
       and b.deleted_at is null
       and (v_locs is null or b.location_id = any(v_locs))
       and ((b.created_at >= p_from and b.created_at < p_to)
            or (b.created_at >= v_prev_from and b.created_at < v_prev_to))
    union all
    select 'wl',
           coalesce(w.wl_created_at, w.created_at),
           public.marketing_channel(w.origin, w.utm ->> 'utm_source', w.utm ->> 'utm_medium',
                                    w.utm ->> 'referrer', w.utm ->> 'click_id_type', k.ks),
           w.status = 'confirmed',
           coalesce(w.paid_total_cents, 0) / 100.0
      from public.wl_booking w
      left join public.location l on l.id = w.location_id
      left join keys k on k.id = coalesce(l.company_id, w.company_id)
     where v_wl
       and w.location_id is not null
       -- duplicada é o mesmo pedido importado duas vezes: não é reserva, nem paga nem pendente
       and not coalesce(w.is_duplicate, false)
       and (v_locs is null or w.location_id = any(v_locs))
       and ((coalesce(w.wl_created_at, w.created_at) >= p_from and coalesce(w.wl_created_at, w.created_at) < p_to)
            or (coalesce(w.wl_created_at, w.created_at) >= v_prev_from and coalesce(w.wl_created_at, w.created_at) < v_prev_to))
  ),
  atual as (select * from linhas where criado_em >= p_from and criado_em < p_to),
  anterior as (select * from linhas where criado_em >= v_prev_from and criado_em < v_prev_to),
  por_canal as (
    select channel,
           count(*) as reservas,
           count(*) filter (where paga) as pagas,
           coalesce(sum(receita) filter (where paga), 0) as receita,
           count(*) filter (where paga and origem = 'hub') as pagas_hub,
           count(*) filter (where paga and origem = 'wl') as pagas_wl
      from atual group by channel
  ),
  por_canal_anterior as (
    select channel,
           count(*) filter (where paga) as pagas,
           coalesce(sum(receita) filter (where paga), 0) as receita
      from anterior group by channel
  )
  select jsonb_build_object(
    'source', p_source,
    'from', p_from, 'to', p_to,
    'compare_from', v_prev_from, 'compare_to', v_prev_to,
    'totals', jsonb_build_object(
      'bookings', (select count(*) from atual),
      'paid', (select count(*) filter (where paga) from atual),
      'revenue', (select coalesce(sum(receita) filter (where paga), 0) from atual),
      'prev_paid', (select count(*) filter (where paga) from anterior),
      'prev_revenue', (select coalesce(sum(receita) filter (where paga), 0) from anterior)
    ),
    'channels', coalesce((
      select jsonb_agg(jsonb_build_object(
               'channel', c.channel,
               'label', public.marketing_channel_label(c.channel),
               'bookings', c.reservas,
               'paid', c.pagas,
               'revenue', c.receita,
               'hub_paid', c.pagas_hub,
               'wl_paid', c.pagas_wl,
               'prev_paid', coalesce(p.pagas, 0),
               'prev_revenue', coalesce(p.receita, 0)
             ) order by c.receita desc, c.pagas desc, c.channel)
        from por_canal c
        left join por_canal_anterior p on p.channel = c.channel
    ), '[]'::jsonb),
    'by_week', coalesce((
      select jsonb_agg(jsonb_build_object('week', s.semana, 'channel', s.channel, 'paid', s.pagas, 'revenue', s.receita)
                       order by s.semana, s.channel)
        from (
          select date_trunc('week', criado_em)::date as semana, channel,
                 count(*) filter (where paga) as pagas,
                 coalesce(sum(receita) filter (where paga), 0) as receita
            from atual group by 1, 2
        ) s
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end
$$;
comment on function public.marketing_channel_summary(timestamptz, timestamptz, timestamptz, timestamptz, uuid[], text) is
  'Reservas e receita paga por canal de aquisição no período (eixo: criação), com o período anterior e a série semanal; recorte por unidade e por origem (hub/wl/all). hub_admin e service_role.';

revoke all on function public.marketing_channel_summary(timestamptz, timestamptz, timestamptz, timestamptz, uuid[], text) from public, anon;
grant execute on function public.marketing_channel_summary(timestamptz, timestamptz, timestamptz, timestamptz, uuid[], text) to authenticated, service_role;

revoke all on function public.marketing_channel(text, text, text, text, text, text[]) from public, anon;
grant execute on function public.marketing_channel(text, text, text, text, text, text[]) to authenticated, service_role;
revoke all on function public.marketing_channel_label(text) from public, anon;
grant execute on function public.marketing_channel_label(text) to authenticated, service_role;
revoke all on function public.marketing_channel_key(text) from public, anon;
grant execute on function public.marketing_channel_key(text) to authenticated, service_role;

-- ── Escopo da tool `get_acquisition_channels` do MCP do Manager (ADR-012) ──────────────────────
-- Leitura agregada, sem dado pessoal, mas interna: é de plataforma e nenhuma chave nasce com ele.
insert into public.api_scope (scope, module, description, assignable_to_api_key, is_platform_scope) values
  ('dashboard:read', 'dashboard',
   'Ler os números agregados do dashboard do Manager (canais de aquisição) pelo MCP interno da Movepark.',
   true, true)
on conflict (scope) do update set
  module = excluded.module,
  description = excluded.description,
  assignable_to_api_key = excluded.assignable_to_api_key,
  is_platform_scope = excluded.is_platform_scope;
