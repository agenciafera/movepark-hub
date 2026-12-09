-- A fonte do preço pesquisado passa a dizer de qual destino é cada linha.
--
-- A 20261211530000 criou `prospect_researched_sources()` para o /precos.json. A página
-- `/estacionamentos/<destino>/precos` passou a existir também para praça sem parceiro, e
-- três lugares precisam da mesma resposta, "quais destinos têm preço pesquisado válido":
-- a lista de páginas do build (`getStaticPaths`), o sitemap e os links entre as páginas de
-- preço. Sem isto cada um chamaria `destination_prospect_cards` uma vez por destino, 27
-- chamadas por página gerada, no papel anon que já esbarra no statement timeout do build.
--
-- O corte é o mesmo de antes (destino publicado, ficha publicada e não convertida, preço e
-- data dentro dos 90 dias, fonte preenchida). Só entram as colunas do destino, que já são
-- públicas. Muda o RETURNS TABLE, então é drop + create com os grants reescritos.
--
-- Ver docs/specs/indice-precos.md.

drop function if exists public.prospect_researched_sources();

create function public.prospect_researched_sources()
returns table (
  prospect_id uuid,
  research_source text,
  researched_at date,
  destination_slug text,
  destination_public_slug text,
  destination_name text,
  destination_short_name text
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
    d.short_name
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
  'Fonte do preço pesquisado e o destino de cada linha, só das fichas que a vitrine mostra com preço válido. Alimenta fonte_da_linha do /precos.json e a lista de praças com página de preços. A coluna research_source segue fora do grant público.';

revoke all on function public.prospect_researched_sources() from public, anon;
grant execute on function public.prospect_researched_sources() to anon, authenticated, service_role;
