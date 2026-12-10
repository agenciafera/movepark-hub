-- Pesquisa de preço de concorrente: publicação automática, com prova e com desfazer.
--
-- A `20261112090000` desenhou o robô como "propõe, nunca publica". Em 10/12/2026 o saldo
-- era 97 aplicadas, 2 recusadas, 115 falhas e 3 pendentes, e só 5 das 97 aplicadas tinham
-- vindo do robô: as outras 92 foram releitura manual por migration. A fila só alcançou
-- fichas de A a F (a ordem desempatava por nome), 14 fichas de Portugal ocupavam vaga e
-- geravam euro, e toda falha gravava texto livre, sem dizer se valia tentar de novo.
--
-- Decisão do responsável pelo produto (10/12/2026): a pesquisa é feita E publicada sem
-- aprovação manual. O que segura a qualidade deixa de ser a pessoa e passa a ser a
-- validação: moeda, plausibilidade, valor presente no trecho de prova, trecho presente na
-- página, confiança e variação contra o preço anterior. Quem falha em qualquer uma fica
-- pendente, com o motivo. Toda publicação automática guarda o valor anterior, e desfazer é
-- uma chamada.
--
-- Este arquivo é o lado do banco:
--   1. colunas de motivo de falha, origem, validação e histórico na fila;
--   2. `research_source_type` na ficha (preço de índice agregado nunca se passa por preço
--      publicado pelo próprio lote);
--   3. aplicar com histórico, publicação automática, desfazer e faxina de pendente;
--   4. leitura da fila, das publicações recentes e da cobertura por praça;
--   5. política em `app_setting` e cron diário;
--   6. backfill do motivo de falha e limpeza das pendentes em euro.
--
-- Não muda o ADR-010 no que importa: nada vira `Offer`, nada toca booking, fare, cupom ou
-- payout, e a escrita na ficha segue fora do alcance de parceiro.
--
-- Ver docs/specs/pesquisa-de-preco-concorrente.md.

-- ── 1. A fila ────────────────────────────────────────────────────────────────────────

alter table public.prospect_price_research
  add column if not exists failure_kind text,
  add column if not exists source_type text,
  add column if not exists currency text,
  add column if not exists vehicle_type text,
  add column if not exists min_stay_days integer,
  add column if not exists confidence numeric(3, 2),
  add column if not exists review_reason text,
  add column if not exists published_by text,
  add column if not exists previous jsonb,
  add column if not exists reverted_at timestamptz,
  add column if not exists reverted_by uuid references auth.users(id);

alter table public.prospect_price_research
  drop constraint if exists prospect_price_research_status_check;
alter table public.prospect_price_research
  add constraint prospect_price_research_status_check
  check (status in ('pending', 'applied', 'rejected', 'failed', 'expired', 'reverted'));

alter table public.prospect_price_research
  drop constraint if exists price_research_failure_kind_check;
alter table public.prospect_price_research
  add constraint price_research_failure_kind_check check (
    failure_kind is null or failure_kind in (
      'no_site', 'social_only', 'invalid_site_url', 'spa_no_text', 'no_price_page',
      'institutional_site', 'quote_only', 'foreign_currency', 'invalid_place_id',
      'fetch_blocked', 'fetch_error', 'out_of_scope', 'manual_reread'
    )
  );

alter table public.prospect_price_research
  drop constraint if exists price_research_source_type_check;
alter table public.prospect_price_research
  add constraint price_research_source_type_check check (
    source_type is null or source_type in ('own_site', 'aggregated_index', 'official_table')
  );

alter table public.prospect_price_research
  drop constraint if exists price_research_published_by_check;
alter table public.prospect_price_research
  add constraint price_research_published_by_check check (
    published_by is null or published_by in ('auto', 'manual')
  );

comment on column public.prospect_price_research.failure_kind is
  'Motivo estruturado da falha. price_research_failure_is_permanent diz se vale tentar de novo logo.';
comment on column public.prospect_price_research.source_type is
  'own_site (site do próprio lote), official_table (tabela oficial do aeroporto ou da operadora) ou aggregated_index (índice público de terceiro).';
comment on column public.prospect_price_research.review_reason is
  'Por que a proposta não foi publicada sozinha. Nulo numa pendente quer dizer que ela ainda não passou pela validação.';
comment on column public.prospect_price_research.previous is
  'O que a ficha publicava antes desta aplicação (os quatro preços, a data, a fonte e a origem). É o que o desfazer restaura.';

/**
 * Falha permanente não volta à fila toda semana: o lote sem site continua sem site.
 * Temporária usa espera crescente (no robô). O que não está aqui é temporário.
 */
create or replace function public.price_research_failure_is_permanent(p_kind text)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select p_kind in (
    'no_site', 'social_only', 'invalid_site_url', 'no_price_page', 'institutional_site',
    'quote_only', 'foreign_currency', 'invalid_place_id', 'out_of_scope'
  );
$$;

revoke all on function public.price_research_failure_is_permanent(text) from public, anon;
grant execute on function public.price_research_failure_is_permanent(text) to authenticated, service_role;

-- ── 2. A origem na ficha ─────────────────────────────────────────────────────────────
--
-- Cabe na regra de crescimento do ADR-010 porque aparece na superfície publicada: é o
-- `tipo_fonte` de cada linha do /precos.json. Toda ficha com preço até hoje foi lida no
-- canal do próprio lote, por isso o default.
alter table public.prospect_location
  add column if not exists research_source_type text not null default 'own_site';

alter table public.prospect_location
  drop constraint if exists prospect_research_source_type_check;
alter table public.prospect_location
  add constraint prospect_research_source_type_check
  check (research_source_type in ('own_site', 'aggregated_index', 'official_table'));

comment on column public.prospect_location.research_source_type is
  'De onde veio o preço pesquisado: site do próprio lote, tabela oficial ou índice público de terceiro. Vira tipo_fonte no /precos.json.';

-- ── 3. Aplicar, publicar sozinho, desfazer ───────────────────────────────────────────

/**
 * O único lugar que escreve preço pesquisado na ficha a partir de uma proposta.
 *
 * Guarda o retrato anterior na própria proposta antes de substituir: é o histórico que o
 * desfazer usa. Os quatro valores entram de uma vez, nulos inclusive, pelo motivo da
 * 20261112090000 (a linha descreve UMA leitura, de uma fonte, numa data).
 *
 * Interna: nenhum papel de cliente executa. Só as funções definer abaixo.
 */
create or replace function public.price_research_apply_row(
  p_id uuid,
  p_published_by text,
  p_actor uuid,
  p_note text
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r public.prospect_price_research;
  antes jsonb;
begin
  select * into r from public.prospect_price_research where id = p_id for update;
  if not found then
    raise exception 'Proposta não encontrada.' using errcode = 'P0001';
  end if;
  if coalesce(r.daily_brl, r.weekly_brl, r.biweekly_brl, r.monthly_brl) is null then
    raise exception 'Proposta sem nenhum valor não pode ser aplicada.' using errcode = 'P0001';
  end if;
  if r.source_url is null or r.fetched_at is null then
    raise exception 'Proposta sem fonte e sem data não pode ser aplicada.' using errcode = 'P0001';
  end if;

  select jsonb_build_object(
           'daily_brl', p.researched_daily_brl,
           'weekly_brl', p.researched_weekly_brl,
           'biweekly_brl', p.researched_biweekly_brl,
           'monthly_brl', p.researched_monthly_brl,
           'researched_at', p.researched_at,
           'research_source', p.research_source,
           'research_source_type', p.research_source_type
         )
    into antes
    from public.prospect_location p
   where p.id = r.prospect_location_id
     for update;

  update public.prospect_location
     set researched_daily_brl    = r.daily_brl,
         researched_weekly_brl   = r.weekly_brl,
         researched_biweekly_brl = r.biweekly_brl,
         researched_monthly_brl  = r.monthly_brl,
         researched_at           = (r.fetched_at at time zone 'America/Sao_Paulo')::date,
         research_source         = r.source_url,
         research_source_type    = coalesce(r.source_type, 'own_site'),
         last_reviewed_at        = now()
   where id = r.prospect_location_id;

  update public.prospect_price_research
     set status = 'applied',
         published_by = p_published_by,
         previous = antes,
         decided_by = p_actor,
         -- clock_timestamp, e não now(): duas aplicações na mesma transação empatariam, e
         -- "a mais recente" (a única que pode ser desfeita) deixaria de existir.
         decided_at = clock_timestamp(),
         decision_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = p_id;
end;
$$;

revoke all on function public.price_research_apply_row(uuid, text, uuid, text)
  from public, anon, authenticated;
grant execute on function public.price_research_apply_row(uuid, text, uuid, text) to service_role;

create or replace function public.manager_price_research_decide(
  p_id uuid,
  p_action text,
  p_note text default null
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r public.prospect_price_research;
begin
  if not public.is_hub_admin() then
    raise exception 'Sem permissão para a pesquisa de preço.' using errcode = '42501';
  end if;

  if p_action not in ('apply', 'reject') then
    raise exception 'Ação inválida: %', p_action using errcode = 'P0001';
  end if;

  select * into r from public.prospect_price_research where id = p_id for update;
  if not found then
    raise exception 'Proposta não encontrada.' using errcode = 'P0001';
  end if;
  if r.status not in ('pending', 'failed') then
    raise exception 'Proposta já decidida (%).', r.status using errcode = 'P0001';
  end if;

  if p_action = 'apply' then
    perform public.price_research_apply_row(p_id, 'manual', auth.uid(), p_note);
    return;
  end if;

  update public.prospect_price_research
     set status = 'rejected',
         decided_by = auth.uid(),
         decided_at = now(),
         decision_note = nullif(btrim(coalesce(p_note, '')), '')
   where id = p_id;
end;
$$;

revoke all on function public.manager_price_research_decide(uuid, text, text) from public, anon;
grant execute on function public.manager_price_research_decide(uuid, text, text) to authenticated, service_role;

/**
 * Publicação automática. Só o robô (service_role) chama, e só depois de a proposta passar
 * na validação dele. O banco confere de novo o mínimo que não depende de julgamento:
 * proposta pendente, sem motivo de revisão, em reais, de praça brasileira, com trecho de
 * prova. É a segunda porta: um robô com defeito não publica euro nem número sem origem.
 */
create or replace function public.price_research_auto_apply(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r public.prospect_price_research;
  pais text;
begin
  select * into r from public.prospect_price_research where id = p_id for update;
  if not found then
    raise exception 'Proposta não encontrada.' using errcode = 'P0001';
  end if;
  if r.status <> 'pending' then
    raise exception 'Só proposta pendente é publicada (%).', r.status using errcode = 'P0001';
  end if;
  if r.review_reason is not null then
    raise exception 'Proposta marcada para revisão não é publicada sozinha.' using errcode = 'P0001';
  end if;
  if coalesce(r.currency, '') <> 'BRL' then
    raise exception 'Só preço em reais é publicado.' using errcode = 'P0001';
  end if;
  if nullif(btrim(coalesce(r.evidence, '')), '') is null then
    raise exception 'Proposta sem trecho de prova não é publicada sozinha.' using errcode = 'P0001';
  end if;

  select d.country into pais
    from public.prospect_location p
    join public.destination d on d.id = p.destination_id
   where p.id = r.prospect_location_id;
  if coalesce(pais, '') <> 'BR' then
    raise exception 'Só praça brasileira entra na publicação automática.' using errcode = 'P0001';
  end if;

  perform public.price_research_apply_row(p_id, 'auto', null, null);
end;
$$;

revoke all on function public.price_research_auto_apply(uuid) from public, anon, authenticated;
grant execute on function public.price_research_auto_apply(uuid) to service_role;

/**
 * Desfaz uma aplicação: a ficha volta ao que publicava antes.
 *
 * Só a aplicação mais recente da ficha pode ser desfeita. Desfazer uma antiga por cima de
 * outra mais nova restauraria um retrato de duas leituras atrás.
 */
create or replace function public.manager_price_research_revert(
  p_id uuid,
  p_note text default null
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r public.prospect_price_research;
begin
  if not public.is_hub_admin() then
    raise exception 'Sem permissão para a pesquisa de preço.' using errcode = '42501';
  end if;

  select * into r from public.prospect_price_research where id = p_id for update;
  if not found then
    raise exception 'Proposta não encontrada.' using errcode = 'P0001';
  end if;
  if r.status <> 'applied' then
    raise exception 'Só aplicação em vigor pode ser desfeita (%).', r.status using errcode = 'P0001';
  end if;
  if r.previous is null then
    raise exception 'Esta aplicação é anterior ao histórico e não tem o que restaurar.'
      using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.prospect_price_research o
     where o.prospect_location_id = r.prospect_location_id
       and o.status = 'applied'
       and o.decided_at > r.decided_at
  ) then
    raise exception 'Já existe aplicação mais recente nesta ficha. Desfaça a mais recente primeiro.'
      using errcode = 'P0001';
  end if;

  update public.prospect_location
     set researched_daily_brl    = (r.previous ->> 'daily_brl')::numeric,
         researched_weekly_brl   = (r.previous ->> 'weekly_brl')::numeric,
         researched_biweekly_brl = (r.previous ->> 'biweekly_brl')::numeric,
         researched_monthly_brl  = (r.previous ->> 'monthly_brl')::numeric,
         researched_at           = (r.previous ->> 'researched_at')::date,
         research_source         = r.previous ->> 'research_source',
         research_source_type    = coalesce(r.previous ->> 'research_source_type', 'own_site'),
         last_reviewed_at        = now()
   where id = r.prospect_location_id;

  update public.prospect_price_research
     set status = 'reverted',
         reverted_at = now(),
         reverted_by = auth.uid(),
         decision_note = nullif(btrim(coalesce(p_note, decision_note, '')), '')
   where id = p_id;
end;
$$;

revoke all on function public.manager_price_research_revert(uuid, text) from public, anon;
grant execute on function public.manager_price_research_revert(uuid, text) to authenticated, service_role;

comment on function public.manager_price_research_revert(uuid, text) is
  'Desfaz a aplicação mais recente de uma ficha, restaurando o preço, a data e a fonte anteriores.';

/**
 * Faxina de pendente. Roda no começo de cada passada do robô.
 *
 * Expira a pendente que passou do prazo e a que já foi coberta por uma aplicação mais nova
 * na mesma ficha: a página já mostra pesquisa mais recente do que aquela proposta.
 */
create or replace function public.price_research_housekeeping(p_pending_days integer default 30)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  n integer;
begin
  with alvo as (
    update public.prospect_price_research r
       set status = 'expired',
           decided_at = now(),
           decision_note = case
             when exists (
               select 1 from public.prospect_price_research a
                where a.prospect_location_id = r.prospect_location_id
                  and a.status = 'applied'
                  and a.decided_at > r.created_at
             ) then 'Coberta por pesquisa mais recente já aplicada.'
             else 'Pendente há mais de ' || p_pending_days || ' dias.'
           end
     where r.status = 'pending'
       and (
         r.created_at < now() - make_interval(days => p_pending_days)
         or exists (
           select 1 from public.prospect_price_research a
            where a.prospect_location_id = r.prospect_location_id
              and a.status = 'applied'
              and a.decided_at > r.created_at
         )
       )
    returning 1
  )
  select count(*)::int into n from alvo;
  return n;
end;
$$;

revoke all on function public.price_research_housekeeping(integer) from public, anon, authenticated;
grant execute on function public.price_research_housekeeping(integer) to service_role;

-- ── 4. O que a tela lê ───────────────────────────────────────────────────────────────

drop function if exists public.manager_price_research_pending();

/**
 * A fila de decisão: só o que espera uma pessoa.
 *
 * Mudou em 10/12/2026: tentativa sem preço (`failed`) deixou de aparecer aqui. Com o motivo
 * estruturado ela é registro, não decisão, e 115 linhas de "Dispensar" escondiam as três
 * que tinham número. O retrato das falhas está na cobertura por praça.
 */
create function public.manager_price_research_pending()
returns table (
  id uuid,
  prospect_location_id uuid,
  prospect_name text,
  destination_name text,
  status text,
  source_url text,
  fetched_at timestamptz,
  daily_brl numeric,
  weekly_brl numeric,
  biweekly_brl numeric,
  monthly_brl numeric,
  evidence text,
  model text,
  notes text,
  created_at timestamptz,
  atual_daily_brl numeric,
  atual_weekly_brl numeric,
  atual_biweekly_brl numeric,
  atual_monthly_brl numeric,
  atual_researched_at date,
  source_type text,
  review_reason text,
  confidence numeric,
  min_stay_days integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_hub_admin() then
    raise exception 'Sem permissão para a pesquisa de preço.' using errcode = '42501';
  end if;

  return query
  select
    r.id, r.prospect_location_id, p.name, d.name, r.status,
    r.source_url, r.fetched_at,
    r.daily_brl, r.weekly_brl, r.biweekly_brl, r.monthly_brl,
    r.evidence, r.model, r.notes, r.created_at,
    p.researched_daily_brl, p.researched_weekly_brl,
    p.researched_biweekly_brl, p.researched_monthly_brl, p.researched_at,
    r.source_type, r.review_reason, r.confidence, r.min_stay_days
  from public.prospect_price_research r
  join public.prospect_location p on p.id = r.prospect_location_id
  join public.destination d on d.id = p.destination_id
  where r.status = 'pending'
  order by r.created_at asc;
end;
$$;

revoke all on function public.manager_price_research_pending() from public, anon;
grant execute on function public.manager_price_research_pending() to authenticated, service_role;

/** O que foi aplicado nos últimos dias, com o valor anterior, para conferir e desfazer. */
create or replace function public.manager_price_research_recent(p_days integer default 30)
returns table (
  id uuid,
  prospect_location_id uuid,
  prospect_name text,
  destination_name text,
  published_by text,
  decided_at timestamptz,
  source_url text,
  source_type text,
  fetched_at timestamptz,
  daily_brl numeric,
  weekly_brl numeric,
  biweekly_brl numeric,
  monthly_brl numeric,
  evidence text,
  confidence numeric,
  anterior_daily_brl numeric,
  anterior_weekly_brl numeric,
  anterior_researched_at date,
  pode_desfazer boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_hub_admin() then
    raise exception 'Sem permissão para a pesquisa de preço.' using errcode = '42501';
  end if;

  return query
  select
    r.id, r.prospect_location_id, p.name, d.name, r.published_by, r.decided_at,
    r.source_url, r.source_type, r.fetched_at,
    r.daily_brl, r.weekly_brl, r.biweekly_brl, r.monthly_brl,
    r.evidence, r.confidence,
    (r.previous ->> 'daily_brl')::numeric,
    (r.previous ->> 'weekly_brl')::numeric,
    (r.previous ->> 'researched_at')::date,
    (r.previous is not null and not exists (
      select 1 from public.prospect_price_research o
       where o.prospect_location_id = r.prospect_location_id
         and o.status = 'applied'
         and o.decided_at > r.decided_at
    ))
  from public.prospect_price_research r
  join public.prospect_location p on p.id = r.prospect_location_id
  join public.destination d on d.id = p.destination_id
  where r.status = 'applied'
    and r.decided_at >= now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)))
  order by r.decided_at desc;
end;
$$;

revoke all on function public.manager_price_research_recent(integer) from public, anon;
grant execute on function public.manager_price_research_recent(integer) to authenticated, service_role;

/**
 * Cobertura por praça: quantas fichas, quantas com preço em dia, quantas vencidas, quando
 * foi o último sucesso e qual o motivo de falha mais comum. Só praça publicada.
 */
create or replace function public.manager_price_research_coverage()
returns table (
  destination_code text,
  destination_name text,
  country text,
  fichas integer,
  com_preco integer,
  sem_preco integer,
  vencidas integer,
  vencem_em_30_dias integer,
  nunca_tentadas integer,
  ultimo_sucesso timestamptz,
  falha_mais_comum text
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_hub_admin() then
    raise exception 'Sem permissão para a pesquisa de preço.' using errcode = '42501';
  end if;

  return query
  with ficha as (
    select p.id, p.destination_id, p.researched_at,
           (p.researched_at is not null and public.preco_pesquisado_fresco(p.researched_at)) as fresco
      from public.prospect_location p
     where p.is_published and p.converted_at is null
  ),
  ultima_falha as (
    select distinct on (r.prospect_location_id) r.prospect_location_id, r.failure_kind
      from public.prospect_price_research r
     where r.status = 'failed' and r.failure_kind is not null
     order by r.prospect_location_id, r.created_at desc
  )
  select
    d.code, d.name, d.country,
    count(f.id)::int,
    count(f.id) filter (where f.fresco)::int,
    count(f.id) filter (where f.researched_at is null)::int,
    count(f.id) filter (where f.researched_at is not null and not f.fresco)::int,
    count(f.id) filter (where f.fresco and f.researched_at <= current_date - 60)::int,
    count(f.id) filter (where not exists (
      select 1 from public.prospect_price_research r where r.prospect_location_id = f.id
    ))::int,
    (select max(r.decided_at)
       from public.prospect_price_research r
       join ficha f2 on f2.id = r.prospect_location_id
      where f2.destination_id = d.id and r.status = 'applied'),
    (select uf.failure_kind
       from ultima_falha uf
       join ficha f3 on f3.id = uf.prospect_location_id
      where f3.destination_id = d.id and not f3.fresco
      group by uf.failure_kind
      order by count(*) desc, uf.failure_kind
      limit 1)
  from public.destination d
  left join ficha f on f.destination_id = d.id
  where d.is_published
  group by d.id, d.code, d.name, d.country, d.sort_order
  order by d.sort_order, d.name;
end;
$$;

revoke all on function public.manager_price_research_coverage() from public, anon;
grant execute on function public.manager_price_research_coverage() to authenticated, service_role;

-- A fonte pública passa a dizer a origem, para o /precos.json não chamar de tabela da
-- operadora um preço que veio de índice agregado. Muda o RETURNS TABLE: drop + create.
drop function if exists public.prospect_researched_sources();

create function public.prospect_researched_sources()
returns table (
  prospect_id uuid,
  research_source text,
  researched_at date,
  destination_slug text,
  destination_public_slug text,
  destination_name text,
  destination_short_name text,
  research_source_type text
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    p.id,
    btrim(p.research_source),
    p.researched_at,
    d.slug,
    d.public_slug,
    d.name,
    d.short_name,
    p.research_source_type
  from public.prospect_location p
  join public.destination d on d.id = p.destination_id
  where d.is_published
    and p.is_published
    and p.converted_at is null
    and public.preco_pesquisado_fresco(p.researched_at)
    and nullif(btrim(p.research_source), '') is not null
    and (
      p.researched_daily_brl is not null
      or p.researched_weekly_brl is not null
      or p.researched_biweekly_brl is not null
      or p.researched_monthly_brl is not null
    )
  order by d.sort_order, d.slug, p.name;
$$;

comment on function public.prospect_researched_sources() is
  'Fonte, origem e destino do preço pesquisado, só das fichas que a vitrine mostra com preço válido. Alimenta fonte_da_linha e tipo_fonte do /precos.json e a lista de praças com página de preços. A coluna research_source segue fora do grant público.';

revoke all on function public.prospect_researched_sources() from public, anon;
grant execute on function public.prospect_researched_sources() to anon, authenticated, service_role;

-- ── 5. Política e cron ───────────────────────────────────────────────────────────────
--
-- Config, não código (mesma linha do parcelamento no ADR-004): desligar a publicação
-- automática é um UPDATE aqui, sem deploy. O robô lê a cada passada.
insert into public.app_setting (key, value, is_public)
values (
  'price_research_policy',
  '{"auto_publish":true,"auto_publish_aggregated":false,"max_change_pct":50,"min_confidence":0.8,"pending_expire_days":30,"per_run":8,"priority_codes":["BSB","REC","CGB","NVT","SDU"]}',
  false
)
on conflict (key) do nothing;

-- Diário em vez de semanal. Oito fichas por passada dão 240 em 30 dias, contra 139 fichas
-- elegíveis no Brasil: todo mundo é tentado dentro do ciclo, com folga para a retentativa.
select cron.unschedule('prospect-price-research')
 where exists (select 1 from cron.job where jobname = 'prospect-price-research');

select cron.schedule(
  'prospect-price-research',
  '0 5 * * *',
  $job$
  select net.http_post(
    url := 'https://mgaigbezdalbyuqiofcf.supabase.co/functions/v1/prospect-price-research',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-price-research-key',
      (select decrypted_secret from vault.decrypted_secrets where name = 'prospect_price_research_key')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000
  );
  $job$
);

-- ── 6. Backfill ──────────────────────────────────────────────────────────────────────

update public.prospect_price_research
   set failure_kind = case
     when notes ilike 'Releitura manual%' then 'manual_reread'
     when notes ilike 'O lugar não publica site no Google%' then 'no_site'
     when notes ilike 'Página sem texto legível%' then 'spa_no_text'
     when notes ilike 'O robots.txt%' then 'invalid_site_url'
     when notes ilike '%euro%' or notes like '%€%' then 'foreign_currency'
     when notes ilike '%institucional%' or notes ilike '%visão geral dos serviços%' then 'institutional_site'
     when notes ilike '%cotação%' or notes ilike '%orçamento%' or notes ilike '%simula%' then 'quote_only'
     when notes ilike 'Site respondeu 4%' then 'fetch_blocked'
     when notes ilike 'Site respondeu%' or notes ilike 'Places %' or notes ilike 'Gemini %'
       or notes ilike '%aborted%' or notes ilike '%error%' then 'fetch_error'
     else 'no_price_page'
   end
 where status = 'failed' and failure_kind is null;

-- Ficha de fora do Brasil não entra mais na fila; o que ficou pendente dela é preço em
-- outra moeda gravado em coluna de real (a Check-in Park, de Lisboa, virou "R$ 6,00").
update public.prospect_price_research r
   set status = 'rejected',
       failure_kind = 'foreign_currency',
       decided_at = now(),
       decision_note = 'Praça fora do Brasil: o valor lido está em outra moeda.'
  from public.prospect_location p
  join public.destination d on d.id = p.destination_id
 where p.id = r.prospect_location_id
   and r.status = 'pending'
   and coalesce(d.country, '') <> 'BR';

update public.prospect_price_research r
   set failure_kind = 'out_of_scope'
  from public.prospect_location p
  join public.destination d on d.id = p.destination_id
 where p.id = r.prospect_location_id
   and r.status = 'failed'
   and coalesce(d.country, '') <> 'BR'
   and r.failure_kind is distinct from 'foreign_currency';

-- Pendente já coberta por releitura posterior (DR Park e Confort Park, 74 dias paradas).
select public.price_research_housekeeping(30);
