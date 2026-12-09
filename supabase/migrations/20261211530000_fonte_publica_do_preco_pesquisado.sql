-- A fonte do preço pesquisado passa a ser pública, linha a linha, no índice de preços.
--
-- O que muda de decisão. A 20261107090000 deixou `research_source` fora do grant público
-- ("rastro de auditoria, não conteúdo"). O índice em JSON (/precos.json) passou a publicar o
-- preço pesquisado de lote mapeado ao lado do preço de parceiro, e preço de terceiro sem a
-- fonte escrita na própria linha é o que o índice do concorrente já resolve: lá cada linha diz
-- de onde saiu e quando. Publicar o número e calar a origem deixava a nossa linha mais fraca
-- que a dele justamente onde a gente tem o dado melhor guardado.
--
-- O que NÃO muda. A coluna continua FORA do grant de `anon`: quem lê a tabela pelo PostgREST
-- segue sem enxergar a fonte de ficha despublicada, convertida, sem preço ou vencida. A porta
-- é esta função, security definer, que devolve só a fonte das linhas que a vitrine já mostra
-- com preço: destino publicado, ficha publicada e não convertida, pelo menos um valor e a
-- pesquisa dentro dos 90 dias (`preco_pesquisado_fresco`). Fonte de ficha "Lote fica sem
-- preço" não sai, porque não acompanha número nenhum.
--
-- Uma chamada para o catálogo inteiro: o gerador do build junta pela `id` com o que a
-- `destination_prospect_cards` já devolveu, sem mexer na assinatura dela.
--
-- Ver docs/specs/indice-precos.md e docs/specs/lote-mapeado-vitrine.md.

create or replace function public.prospect_researched_sources()
returns table (
  prospect_id uuid,
  research_source text,
  researched_at date
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.id, btrim(p.research_source), p.researched_at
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
    );
$$;

comment on function public.prospect_researched_sources() is
  'Fonte do preço pesquisado, só das fichas que a vitrine mostra com preço válido. Alimenta fonte_da_linha do /precos.json. A coluna research_source segue fora do grant público.';

-- `from public, anon` e não só `from public`: função nova neste projeto nasce com grant
-- direto a anon por default privilege, e o revoke de public não alcança esse grant.
revoke all on function public.prospect_researched_sources() from public, anon;
grant execute on function public.prospect_researched_sources() to anon, authenticated, service_role;
