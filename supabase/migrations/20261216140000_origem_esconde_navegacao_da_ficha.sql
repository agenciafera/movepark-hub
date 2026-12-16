-- Ficha sem cabeçalho e rodapé SÓ para quem chega pela origem do parceiro (16/12/2026).
--
-- Desde 17/11/2026 a ficha de toda unidade parceira saía sem cabeçalho e sem rodapé, a pedido da
-- Pare Seguro: o cliente vinha do site dela e tinha a busca do Hub na mão para trocar de
-- estacionamento no meio da compra. O contrato diferente é só com a Pare Seguro, e só para o
-- tráfego que o site dela manda. Quem chega pela Movepark (Google, busca do Hub, campanha nossa)
-- tem que ver a navegação inteira, inclusive na ficha da Pare Seguro.
--
-- A origem já está cadastrada: é a regra de comissão por origem (`commission_rule`, E0.3.12), com
-- o `utm_source` e o domínio do site do parceiro. Esta migration dá a ela uma chave
-- (`hides_site_navigation`) e uma pergunta pública que o navegador faz na ficha: "quem chegou por
-- esta origem, nesta unidade, fica sem a navegação?". A resposta é só sim ou não: a tabela segue
-- fechada para quem não é hub_admin. Ver docs/specs/comissao-por-origem.md.

alter table public.commission_rule
  add column if not exists hides_site_navigation boolean not null default false;

comment on column public.commission_rule.hides_site_navigation is
  'Quem chega por esta origem vê a ficha da unidade da empresa sem cabeçalho e sem rodapé do site (16/12/2026). Só vale em regra de empresa.';

-- Regra global não esconde nada: a navegação some para proteger o tráfego DE UM parceiro.
alter table public.commission_rule
  drop constraint if exists commission_rule_hides_navigation_company;
alter table public.commission_rule
  add constraint commission_rule_hides_navigation_company
  check (not hides_site_navigation or company_id is not null);

-- Hoje só a Pare Seguro tem esse acordo.
update public.commission_rule r
   set hides_site_navigation = true
  from public.company c
 where c.id = r.company_id
   and c.name = 'Pare Seguro'
   and r.name = 'Site do Pare Seguro'
   and r.deleted_at is null;

/**
 * A ficha desta unidade sai sem navegação para quem chegou por esta origem?
 *
 * `p_utm_source` e `p_referrer` descrevem a CHEGADA da visita atual (o link clicado e o site de
 * onde veio), não a atribuição de 7 dias: quem veio do site do parceiro ontem e hoje busca pela
 * Movepark vê a navegação. Casa como `resolve_commission` casa a origem: UTM normalizado ou
 * domínio (e subdomínios) do site de origem, regra ativa e vigente, da empresa da unidade.
 *
 * Uma diferença de propósito: aqui o UTM que É o domínio do parceiro também casa. O site da Pare
 * Seguro manda `utm_source=pareseguro.com` desde 27/11/2026, e a regra só tem `pareseguro` nos
 * UTMs; na comissão, quem pega esse clique é o Referer, que às vezes não vem (4 reservas entre
 * 28/11 e 07/12). Para a comissão, incluir o domínio nos UTMs é decisão pendente; para esconder a
 * navegação não há dúvida: quem chega dizendo que veio de pareseguro.com veio de lá.
 */
create or replace function public.ficha_esconde_navegacao(
  p_location_id uuid,
  p_utm_source text default null,
  p_referrer text default null
) returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with chegada as (
    select nullif(lower(trim(coalesce(p_utm_source, ''))), '') as utm,
           public.commission_domain(p_referrer) as host
  )
  select exists (
    select 1
      from public.location l
      join public.commission_rule r on r.company_id = l.company_id
      cross join chegada ch
     where l.id = p_location_id
       and l.deleted_at is null
       and r.deleted_at is null
       and r.is_active
       and r.hides_site_navigation
       and (r.valid_from is null or r.valid_from <= now())
       and (r.valid_until is null or r.valid_until > now())
       and (
            (ch.utm is not null and ch.utm = any(r.utm_sources))
         or (ch.utm is not null and public.commission_domain(ch.utm) = any(r.referrer_domains))
         or (ch.host is not null and exists (
               select 1 from unnest(r.referrer_domains) d
                where ch.host = d or right(ch.host, length(d) + 1) = '.' || d))
       )
  );
$$;

comment on function public.ficha_esconde_navegacao(uuid, text, text) is
  'Pública: a ficha da unidade sai sem cabeçalho e rodapé para a chegada desta origem? Devolve só o booleano (16/12/2026).';

-- Função nova no public nasce executável por todo mundo pelo default privilege: deixa explícito.
revoke all on function public.ficha_esconde_navegacao(uuid, text, text) from public;
grant execute on function public.ficha_esconde_navegacao(uuid, text, text) to anon, authenticated, service_role;
