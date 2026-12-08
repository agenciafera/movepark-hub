-- Normaliza o UTM histórico da Pare Seguro para o par que o site dela manda hoje.
--
-- O site pareseguro.com (repo pareseguro-website, assets/js/main.js) trocou o par dos CTAs de
-- reserva três vezes: `pareseguro / site` (05/11/2026), `site / organic` (26/11, commit 7b3338b,
-- um dia só) e `pareseguro.com / referral` (27/11, commit f08d695, vigente). No Hub o mesmo canal
-- aparecia em três linhas da atribuição e em três grafias no filtro "Fonte da campanha".
--
-- Esta migration reescreve as duas grafias antigas para a vigente, nas colunas `utm_source` e
-- `utm_medium` e nas mesmas chaves do jsonb `attribution` (a tela lê o jsonb primeiro). O valor
-- antigo fica no próprio jsonb (`utm_source_original`, `utm_medium_original`,
-- `utm_normalizado_em`), para a prova continuar legível e a troca ser reversível.
--
-- O que NÃO muda: `utm_campaign`, `landing_url` (é a URL crua que o cliente abriu, prova do
-- clique) e todo o pacote de comissão (`commission_*`), que é congelado na reserva; correção de
-- comissão é manual, com histórico, como manda docs/specs/comissao-por-origem.md.
--
-- `site / organic` é grafia genérica, então só entra com prova de que veio da Pare Seguro: referrer
-- em pareseguro.com ou página de entrada na ficha dela. Medido em 08/12/2026: 77 reservas em
-- `pareseguro / site` e 10 em `site / organic`, todas com a ficha da Pare Seguro como entrada.
--
-- Roda como postgres: os guardas `booking_guard_write_allowlist` e `booking_guard_commission`
-- só barram `authenticated`/`anon`. Nenhum trigger de integração escuta estas colunas.

do $norm$
declare
  n_site int;
  n_organic int;
begin
  update public.booking b
     set utm_source = 'pareseguro.com',
         utm_medium = 'referral',
         attribution = case
           when b.attribution is null or jsonb_typeof(b.attribution) <> 'object' then b.attribution
           else b.attribution || jsonb_build_object(
             'utm_source', 'pareseguro.com',
             'utm_medium', 'referral',
             'utm_source_original', b.utm_source,
             'utm_medium_original', b.utm_medium,
             'utm_normalizado_em', '2026-12-08')
         end
   where b.utm_source = 'pareseguro'
     and b.utm_medium = 'site';
  get diagnostics n_site = row_count;

  update public.booking b
     set utm_source = 'pareseguro.com',
         utm_medium = 'referral',
         attribution = case
           when b.attribution is null or jsonb_typeof(b.attribution) <> 'object' then b.attribution
           else b.attribution || jsonb_build_object(
             'utm_source', 'pareseguro.com',
             'utm_medium', 'referral',
             'utm_source_original', b.utm_source,
             'utm_medium_original', b.utm_medium,
             'utm_normalizado_em', '2026-12-08')
         end
   where b.utm_source = 'site'
     and b.utm_medium = 'organic'
     and (coalesce(b.attribution ->> 'referrer', '') ilike '%pareseguro.com%'
          or coalesce(b.attribution ->> 'landing_url', '') ilike '%/pare-seguro%');
  get diagnostics n_organic = row_count;

  -- Num banco sem o histórico (db reset do CI) as duas contagens são zero, e tudo bem.
  raise notice 'utm pareseguro normalizado: % de pareseguro/site, % de site/organic', n_site, n_organic;
end $norm$;
