# Índice de preços (/precos)

> **Superfície pública de referência de preço**: quanto custa estacionar perto de cada
> destino, em 1, 7, 15 e 30 diárias, no preço real do motor de reservas. Existe para
> disputar a consulta "quanto custa estacionamento no aeroporto X" no Google e nas IAs
> (GEO), com uma vantagem estrutural sobre índices de concorrente coletados à mão:
> aqui o valor publicado é o valor cobrado no checkout, em toda publicação.

Back-ref: pedido de 14/08/2026 (benchmark xpark.ai/indice-de-precos e
/calculadora-estacionamento-aeroporto). Decisões de renderização seguem
[agent-readiness-seo.md](./agent-readiness-seo.md); domínio canônico segue
[seo-indexacao.md](./seo-indexacao.md).

## O que o cliente vê

Duas rotas SSG no `ConsumerAppShell`, pré-renderizadas no build (crawler de IA não
executa JS):

| Rota | Conteúdo |
|---|---|
| `/precos` | Índice editorial que cobre **todos os aeroportos publicados** (decidido em 14/08/2026): retrato em 4 números, **lateral de filtros** (busca sem acento por nome/cidade/UF/código, select de estado, "Só com reserva online", atalho por aeroporto; sticky no desktop, empilhada no mobile) e **uma tabela por aeroporto com até 5 estacionamentos**: vagas de parceiro primeiro (ordenadas pela diária avulsa, colunas Diária avulsa / 7 dias (R$/dia + total) / 15 dias (R$/dia + total), "Parceiro Movepark" + **botão Reservar**), e **lotes mapeados sem contrato completam o corte sem preço** (ADR-010: "consulte a tabela no local" + link Ver ficha para `/estacionamentos/<destino>/<lote>`). Aeroporto sem parceiro e sem lote mapeado entra mesmo assim, com aviso de mapeamento e link para `/seja-parceiro`. Linha de fonte com as datas, link "Tabela completa" (ou "Página do destino"); metodologia. Filtros nascem vazios no build, então o HTML pré-renderizado sai completo |
| `/precos/<slug>` | Página do destino (matriz completa, **inclui 30 diárias**): breadcrumb, **Resposta rápida** (menor preço por duração, com quem pratica), tabela unidades × durações com balcão riscado e economia %, estadia mínima explicada, seção de moto quando existe, metodologia, cross-link com os outros destinos |
| `/calculadora-estacionamento-aeroporto` | Calculadora (pedida em 14/08/2026, benchmark da calculadora do concorrente): destino + diárias (1 a 60, atalhos 1/7/15/30) viram o ranking do motor com balcão, economia e botão Reservar. Durações da matriz padrão respondem com o dado do build (SSG abre já calculada: primeiro destino, 7 diárias); outras vão à RPC com uma duração só, memoizada por consulta (`calculadora.logic.ts` + `fetchPriceForDays`). Estadia mínima sai da conta com o motivo visível. O select cobre **todos os destinos publicados** (decidido em 15/08/2026): sem parceiro precificado, a lista mostra os lotes mapeados ("consulte a tabela no local") ou o aviso de mapeamento, com CTA seja-parceiro; a sidebar de filtros fica sticky no desktop e o resultado ("N de M com reserva online") vive no próprio formulário. A MESMA página carrega o **comparador de app ou de carro** (centralizado aqui em 15/08/2026, sem URL própria; a antiga `/uber-ou-estacionamento-aeroporto` redireciona): duas corridas (ida + volta) contra o menor estacionamento da duração. Uber e 99 **não têm API de preço para terceiros** (a do Uber proíbe comparação nos termos), então o lado do app é **estimativa declarada** (`comparadorApp.logic.ts`). Desde 24/11/2026 a referência é o **preço médio do UberX que a Uber publica na página de cada aeroporto** (`uber.com/global/pt-br/r/airports/<iata>/`, último mês) dividido pela distância média da mesma página, o que dá um R$ por km por praça (`REFERENCIAS_UBER`: GRU R$ 100/30 km, CGH R$ 43/11 km, VCP R$ 38/17 km, CNF R$ 96/41 km, CWB R$ 40/19 km, consultados em 23/11/2026); destino sem página (Tietê) usa a média das cinco; piso de R$ 10 em trajeto curto. A fórmula anterior (bandeirada + km + minuto da Calculauto) dava R$ 73 para 30 km contra os R$ 100 publicados e divergia do post `vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber`, que usa os mesmos números. Os valores mudam todo mês: ao atualizar, reconfira as cinco páginas e troque `UBER_CONSULTADO_EM`. A nota abaixo do veredito cita a praça, o número e a data, com distância em km, tarifa dinâmica (1x-2x), campo para a corrida real do usuário e combustível opcional; break-even por diárias e metodologia aberta com aviso de marcas na própria página. Os dois cálculos são separados por uma pergunta explícita no topo ("O que você quer calcular?", decidida em 16/08/2026): o modo estacionamento (default, pré-renderizado) mostra só o ranking; o modo app habilita os campos e a conta específicos, e `?modo=app` (usado pelo redirect da URL antiga) pré-seleciona. Quando estacionar vence, o veredito recomenda a vaga do menor total com CTA de reserva que leva a duração calculada para a página da vaga via `?from/to` (`reservaWindow`: entrada D+1 às 22h, saída +N às 08h, que fecha N diárias no motor). Link no rodapé do consumer |

O `<slug>` é o mesmo da `destination` (contrato de URL compartilhado com
`/destinos/<slug>`). Só destino publicado com pelo menos uma unidade listada e
precificada ganha página.

### Regras de exibição (as que não se negociam)

- **Nada "sob consulta".** Unidade sem preço em nenhuma duração fica fora (filtro na
  própria RPC). É o diferencial contra o índice do concorrente, cheio de célula vazia.
- **Balcão só quando maior.** `old_price` igual ou menor que o online não é economia e
  não renderiza riscado (`economyPct` devolve null).
- **Estadia mínima aparece como regra, não como buraco.** Célula abaixo do piso mostra
  "entrada a partir de N diárias" (o motor devolve null abaixo da primeira faixa; ver
  [espelhamento-preco-wl.md](./espelhamento-preco-wl.md)). **Desde 02/12/2026 a própria RPC
  zera o preço abaixo de `min_stay_days`** (migration
  `20261210180000_price_index_respeita_estadia_minima.sql`): quando a tabela começa no dia 1 e a
  vaga exige mínimo maior, o motor devolvia valor, e a Pare Seguro (descoberta, mínimo de 2)
  aparecia em toda a vitrine como "1 diária a partir de R$ 15,90", tomando a diária avulsa da
  Aerovalet (R$ 16,90), que é quem de fato vende 1 dia.
- **O menor preço por dia abre o resumo.** Total da faixa dividido pelas diárias, o menor entre
  as durações comparadas (`src/lib/menor-por-dia.mjs`, usado pela página e pelo gerador dos
  gêmeos). Sai como primeira linha da resposta rápida do destino e de `/precos`, na primeira
  frase da página "mais barato" (só quando nenhum preço pesquisado de terceiro é menor por dia,
  em nenhuma duração) e no llms.txt, por praça e para a rede. Motivo: em 02/12/2026 o menor
  preço de Guarulhos era o pacote de 30 diárias da Pare Seguro, R$ 6,66 por dia, e nenhuma
  superfície dizia esse número; a IA extraía "a partir de R$ 15,90 a diária". A description da
  "mais barato" passa a carregar o mesmo número ("A partir de R$ 6,66 por dia em 30 diárias"),
  com a duração escrita para o "a partir de" não esconder a condição.
- **A description do destino e de `/precos` também abre pelo menor por dia** (02/12/2026), na
  página React e no gêmeo Markdown (`ganchosMenorPorDia`). Antes dizia "A partir de R$ 16,90 a
  diária" na página mais procurada de Guarulhos. O gancho completo ("A partir de R$ 6,66 por dia
  em 30 diárias.") estoura 160 caracteres com a abertura escrita no banco, então
  `buildMetaDescription` aceita uma lista de variações e usa a primeira que couber; a curta é
  "R$ 6,66 por dia em 30 diárias.". O preço só sai da frase quando nem ela cabe. Onde a diária
  avulsa já é o menor por dia, a frase continua "A partir de R$ X a diária.".
- **Moto compara com moto, van com van.** `parking_type_code = motorcycle` e
  `large_vehicle` (Vaga Max, vans e utilitários, desde 23/11/2026) saem da tabela de carro,
  dos resumos e do "mais barato" (`carUnits`; nos scripts de build, `price-index-json.mjs` e
  `generate-geo-artifacts.mjs`); cada um ganha seção própria quando existe. Sem isso a diária
  de R$ 70 da Vaga Max da Pare Seguro virava a vaga de carro mais cara de Guarulhos.
- **Data à vista.** "Conferido no motor de reservas em <data do build>" e a data da
  tabela de parceiro mais recente (`max(pricing_rule.updated_at)`), nas duas páginas e no
  rodapé de metodologia do índice. Essa segunda data é a que o `dateModified` do schema
  publica, e as duas saem do mesmo valor: schema mais novo que o visível é frescor
  inventado. Ver "Carimbo de frescor" abaixo.
- **ADR-009:** preço exibido é fato da tabela do parceiro (o mesmo da vitrine/busca); o
  CTA "Reservar" leva para `/p/...`, onde as promessas de transação já são gateadas por
  capacidade. Esta página não promete cancelamento, vaga garantida nem serviço.

## Dado: RPC `destination_price_index`

Migration `20260814154329_destination_price_index.sql`. Função pública
(`security invoker`, executável por `anon`), uma chamada devolve o índice inteiro:

```
destination_price_index(p_days int[] default '{1,7,15,30}', p_destination text default null)
  → { days: int[], destinations: [{ slug, code, name, short_name, type, city, state,
      units: [{ company_slug, company_name, location_slug, location_name,
                parking_type_code, parking_type_name, checkout_mode,
                review_avg, review_count, has_shuttle, shuttle_minutes,
                shuttle_frequency_minutes, distance_m, min_stay_days, price_updated_at,
                prices: [{ days, total, old_total }] }] }] }
```

- `shuttle_minutes` é o **tempo de trajeto** da van até o terminal
  (`location.shuttle_to_terminal_minutes`), e `shuttle_frequency_minutes` é de quanto em quanto
  tempo ela sai (`location.shuttle_frequency_minutes`, nulo quando a ficha não declara). São
  números diferentes: o llms.txt publicou o trajeto como frequência até 10/2026 (Conteúdo 41,
  migration `20261128150000_price_index_frequencia_da_van.sql`). O texto dos artefatos sai de
  `scripts/traslado.mjs`.
- O preço vem de `simulate_price` (motor no Postgres, ADR: nunca recalcular em TS);
  `old_total` é o balcão (`old_price_strategy`).
- `distance_m` é `ST_Distance(location.geog, destination.geog)` (PostGIS, ADR-001).
- Filtros espelham a RLS de catálogo: destino publicado, unidade listada/ativa, empresa
  ativa com onboarding ativo, vaga ativa com `pricing_rule`.
- Guarda anti-abuso: no máximo 8 durações, entre 1 e 60; fora disso a função recusa.
- pgTAP: `supabase/tests/price_index.test.sql` (grants, matriz 4 entradas, motor real,
  balcão, piso de estadia, unidade não listada/destino oculto fora, leitura como anon).

## Frontend

- `src/features/price-index/priceIndex.logic.ts`: lógica pura testada (ordenação por
  7 diárias, melhor preço por coluna, economia, resumos answer-first, meta description
  derivada do dado; `buildAirportSections` monta a seção de cada aeroporto com parceiro
  na frente e lote mapeado completando o corte de 5, `matchesAirportFilter` resolve a
  lateral de filtros). `api.ts` só transporta a RPC.
- `src/routes/precos.tsx` e `src/routes/precos-destino.tsx`: páginas finas; loaders em
  `routes.tsx` (`precosLoader`/`precosDestinoLoader` + `fetchAllPrecosPaths`). O loader
  do destino busca o índice inteiro porque o fim da página cruza com os demais. O
  `precosLoader` soma o catálogo de aeroportos publicados e os lotes mapeados de cada um
  (RPC `destination_prospect_cards`, em blocos de 6 para não esbarrar no statement
  timeout do anon durante o build).
- Tabela responsiva com um DOM só: `<table>` real no desktop (semântica para crawler);
  no mobile as linhas viram cartões via CSS (`block`/`grid` até `tablet:`), com o rótulo
  da duração dentro da célula.

## SEO / GEO

- Title/H1 com a consulta ("Preços de estacionamento em Guarulhos (GRU): diária, 7, 15
  e 30 dias"); meta description derivada do dado (menor diária + 7 dias).
- JSON-LD: `BreadcrumbList` + uma **lista de `Product`** com `AggregateOffer` por
  estacionamento, nas **três** páginas de preço (`/precos`, `/precos/<slug>` e
  `/estacionamento-mais-barato/<slug>`), de uma função só: `priceTableOffersSchema`, em
  `src/lib/jsonld.ts` (testes em `jsonld.test.ts`). O índice mantém, ao lado, o `ItemList`
  de links das páginas e o `Dataset`. O que o bloco publica e o que ele cala:
  - **Array de `Product`, sem invólucro de `ItemList`.** O teste de resultados ricos lê um
    `ItemList` como tentativa de **carrossel**, que só existe para Course, Movie, Recipe e
    Restaurant, e reprovava a página com "Carousels: 1 invalid item" mesmo com os produtos
    válidos ao lado (medido em 16/09/2026). Vários produtos num `script` só é o formato que
    o Google documenta para página que lista produtos, e a ordem do array é a da tabela.
  - `lowPrice`/`highPrice` são o menor e o maior **total** da linha, que é o número que a
    célula mostra; `priceSpecification` traz a **escada** (`UnitPriceSpecification` com a
    diária de cada janela e o `eligibleQuantity` de dias em que ela vale).
  - `validFrom` é a data de conferência que a página exibe, e `priceValidUntil` é ela mais
    **90 dias**, o mesmo teto de frescor que o projeto já aplica a preço pesquisado
    (`preco_pesquisado_fresco`). Não é congelamento: mudou a tabela do parceiro, a
    publicação automática regera a página com janela nova. O campo existe porque quem lê
    só o JSON-LD não enxerga a data na tela, e citação de preço envelhece sem aviso. Isto
    substitui a decisão anterior de deixar `priceValidUntil` fora.
  - Sem `availability`: afirmar `InStock` é prometer vaga garantida, e quem controla o
    estoque da unidade externa é o parceiro (ADR-009). Sem `aggregateRating`: a nota é da
    unidade e mora na página dela.
  - Linha sem preço em duração nenhuma fica fora da lista (segue visível na tabela), e
    lista sem nenhum item precificado não emite bloco: `Product` sem `offers` e `ItemList`
    vazia são itens inválidos para o Google.
  - **Uma entrada por URL.** A tabela tem uma linha por vaga e a ficha é do lote, então
    coberta e descoberta do mesmo estacionamento viram um `Product` só, com a faixa
    cobrindo as duas tabelas e sem a escada (duas tabelas dariam dois preços para a mesma
    janela). Dois `Product` com a mesma URL são a mesma entidade dita duas vezes; no
    formato de lista o Google chegava a reprovar com "Identical property values given, but
    unique values are required", e a página do destino publicava 19 itens para 15 fichas.
    O `destinationOffersSchema` (vitrine do destino) recebeu a mesma junção e também perdeu
    o invólucro de lista, e o guard `bun run lint:schema` passou a reprovar URL repetida em
    `ItemList`, para o caso voltar a aparecer onde a lista ainda existe.
  - A página do destino (`/estacionamentos/<slug>`) usa o `destinationOffersSchema`, que é
    outro bloco (mistura parceiro e lote mapeado), e ganhou a mesma validade.
  - A **calculadora** fica de fora de propósito: o que ela mostra muda com o que a pessoa
    digita, e schema tem que espelhar a tela. Ela emite `WebApplication`.
- Gêmeo Markdown no build (`scripts/generate-geo-artifacts.mjs`): `dist/precos.md` e
  `dist/precos/<slug>.md` com a mesma ordem de blocos e a tabela em Markdown; servidos
  pelo worker via `Accept: text/markdown`. O `precos.md` fecha com a lista de aeroportos
  ainda sem parceiro precificado (link para `/destinos/<slug>`), espelhando a cobertura
  total da página. Tabelas também inline no `llms-full.txt`; seção própria no
  `public/llms.txt`.
- Sitemap: `getPrecosRoutes` em `vite.config.ts` (mesma RPC do loader, sem divergência).
- Cobertura de rota: `e2e/windup/precos.json` e `precos-destino.json`.
- Indexação: vale a regra de host de [seo-indexacao.md](./seo-indexacao.md) (hoje
  o Hub respondia noindex no `hub.movepark.co`; desde 18/08/2026 as páginas estão no ar e indexáveis no `movepark.co`).

## A página "mais barato" responde o mercado (Conteúdo 39, 06/10/2026)

`/estacionamentos/<destino>/mais-barato` respondia só com parceiro, porque só enxergava o motor.
Numa praça de parceiro único ele virava "o mais barato perto do aeroporto": em Confins a página e
o FAQPage diziam R$ 45,00 no BePark enquanto o AeroPark e o Auto Park Brasil cobravam R$ 20,00, e
os nossos próprios posts e FAQs diziam R$ 20,00.

A regra agora, para **toda praça**:

- A resposta direta (e o `acceptedAnswer` do FAQPage, com o mesmo texto) compara o vencedor do
  motor com o menor **preço pesquisado** de lote mapeado na mesma duração (1, 7 e 30 dias). Quando
  o pesquisado é mais barato, a frase nomeia ele, com a data da pesquisa e "sem reserva online
  pela Movepark", e diz em seguida qual é o menor **com reserva pela Movepark**. Empate fica com o
  parceiro.
- O texto sai de um módulo só, [`src/lib/resposta-mais-barato.mjs`](../../src/lib/resposta-mais-barato.mjs),
  usado pela página React e pelo gêmeo Markdown (`scripts/generate-geo-artifacts.mjs`), para os dois
  darem a mesma resposta.
- A tabela do motor passou a se chamar "Menor preço com reserva pela Movepark". Os lotes com preço
  pesquisado ganham tabela própria, "Sem reserva online pela Movepark", com a data em cada linha e
  link para a ficha, sem botão de reserva (ADR-009). Lote sem preço segue na lista "E os outros
  estacionamentos da região?".
- O `Product`/`AggregateOffer` continua só com vaga de parceiro (ADR-010).
- A description cita o menor preço do mercado. Quando ele é de terceiro, o CTA é "Confira a tabela
  atualizada." e não "Compare e reserve pela Movepark.", que prometeria reservar por aquele valor.
- A validade de 90 dias do preço pesquisado vale aqui também (`pesquisadoRows`, conferida de novo
  na renderização porque a página é SSG).

No build de 06/10/2026 a resposta mudou em cinco praças: Confins, Congonhas, Guarulhos, Viracopos e
Tietê. Testes: `maisBarato.logic.test.ts` (praça de parceiro único com os números de Confins) e
`estacionamento-mais-barato.test.tsx` (texto visível igual ao FAQPage, oferta só do parceiro).

## Endpoint JSON, datado (`/precos.json`)

> **Decidido em 16/09/2026 (Conteúdo 24).** O índice responde em JSON **como asset
> estático regerado no build**, e **não** como rota da Public API. A alternativa foi
> avaliada e recusada pelos motivos abaixo; o registro fica aqui e em
> [public-api.md](./public-api.md) §9.1 para a ausência ser decisão, não drift.

| Arquivo | Conteúdo |
|---|---|
| `/precos.json` | o índice inteiro: cada destino com pelo menos uma linha de preço (vaga de parceiro ou lote mapeado com preço pesquisado), cada duração, mais a lista de destinos publicados que não têm linha nenhuma |
| `/estacionamentos/<destino>/precos.json` | o mesmo payload recortado num destino. Existe para todo destino que está no índice, inclusive o que só tem preço pesquisado |

### Por que não é rota da Public API

1. **Quem procuramos não tem chave.** Toda rota do gateway exige
   `Authorization: Bearer mp_live_…` (§5 de `public-api.md`). O consumidor deste
   índice é o crawler de IA e o agente que acabou de ler o `llms.txt`, que não passa
   por cadastro de chave. Atrás de autenticação, o endpoint entrega zero do que o
   Conteúdo 24 quer.
2. **O gateway é tenant-scoped por princípio** (§1, princípio 2): toda chave pertence
   a uma `company` e só enxerga o dado dela. O índice é cross-tenant por definição.
3. **Custo e latência.** São 188 KB planos na borda do Cloudflare (39 KB até 09/12/2026, antes das linhas pesquisadas): nenhuma ida ao
   Postgres, nenhum `simulate_price` por requisição, nada entrando na contabilidade de
   rate-limit por chave.
4. **Uma fonte, três formatos.** Página, gêmeo Markdown e JSON saem do **mesmo retrato
   do build**, então nunca divergem. Uma rota ao vivo responderia um número diferente
   do que a página mostra assim que um parceiro editasse a tabela, e aí a promessa de
   "data como campo de desempate" cai.

Se um parceiro pedir o índice ao vivo por chave, o caminho já existe sem rota nova:
`POST /v1/pricing/simulate` (escopo `pricing:read`), tenant-scoped, é a mesma conta.

### ADR-003 nesta entrega

Não é rota do gateway nem tool de MCP, então não há path no `openapi.yaml` nem escopo
no catálogo `api_scope` (o `lint:openapi` reprovaria um escopo órfão sem rota). A
obrigação de nascer documentado foi cumprida nas três superfícies de descoberta:
esta seção, o `service-desc` do
[`/.well-known/api-catalog`](../../public/.well-known/api-catalog) e a seção "Índice de
preços" do [`public/llms.txt`](../../public/llms.txt).

### Formato

Montado por `scripts/price-index-json.mjs` (puro, sem rede e sem `fs`) e escrito por
`scripts/generate-geo-artifacts.mjs`. Teste: `scripts/price-index-json.test.mjs`, no
gate `bun run test` (o projeto `unit` do Vitest passou a incluir
`scripts/**/*.test.mjs`).

```
{ version: 1, index, scope: "all" | "<slug do destino>", generated_at,
  currency: "BRL", source, source_types, attribution, license, usage, methodology_url,
  html_url, markdown_url, days: int[],
  counts: { destinations, locations, units, partner_units, researched_units, brands },
  destinations: [{ slug, code, name, short_name, type, city, state,
    url, prices_url, prices_json_url, online_booking,
    cheapest: [{ days, total, per_day, company_name, parking_type_name, url }],
    cheapest_market: [{ days, total, per_day, company_name, parking_type_name, url,
                        parceira, tipo_fonte, data_coleta }],
    units: [{ company_slug, company_name, location_slug, location_name,
              parking_type_code, parking_type_name, url, checkout_mode,
              distance_m, has_shuttle, shuttle_minutes, shuttle_frequency_minutes,
              review_avg, review_count, min_stay_days, price_updated_at,
              prices: [{ days, total, old_total, per_day }],
              parceira, tipo_fonte, fonte_da_linha, data_coleta }] }],
  destinations_without_online_booking: [{ slug, code, name, type, city, state, url }] }
```

### Fonte e data por linha (09/12/2026)

Pedido do ClickUp `17tn9ea5y6p` ("o índice só mostra quem reserva na Movepark; o do concorrente
mostra o mercado inteiro, com fonte"). O arquivo tinha 6 destinos e 21 linhas, todas de parceiro,
e deixava 20 praças na lista de cobertura sem número nenhum. O preço pesquisado dos lotes
mapeados já estava no banco e nas páginas; faltava no JSON. No primeiro retrato com a mudança:
**20 destinos, 83 linhas (21 de parceiro e 62 pesquisadas), 65 marcas, 100% das linhas com
`tipo_fonte` e `data_coleta`**. Recife e Fortaleza entraram em `destinations`.

Toda linha de `units` se declara por quatro campos novos, todos aditivos (`version` segue 1):

| Campo | Linha de parceiro | Linha pesquisada (lote mapeado, ADR-010) |
|---|---|---|
| `parceira` | `true` | `false` |
| `tipo_fonte` | `painel_parceira` | `tabela_oficial_operadora` |
| `fonte_da_linha` | texto fixo: motor de reservas da Movepark | o `research_source` da ficha, por extenso |
| `data_coleta` | o `generated_at` do retrato (o motor foi consultado no build) | o `researched_at` da ficha (data, sem hora) |

Regras da linha pesquisada:

- **Só entra completa:** pelo menos um valor, a data e a fonte. Faltou um dos três, a linha
  fica fora do arquivo (`linhasPesquisadas`). Se a RPC da fonte falhar no build, o índice sai
  só com parceiro, que é o lado seguro.
- **Nunca gera link de reserva.** A `url` é a ficha do lote, que não tem botão de compra, e
  `checkout_mode` é `null`. Os campos de catálogo que lote mapeado não tem saem nulos
  (`company_slug`, `parking_type_*`, `has_shuttle`, `min_stay_days`, `price_updated_at`): nulo
  aqui é "não conferimos", e a data da linha está em `data_coleta`.
- **Validade de 90 dias**, a mesma das páginas: a `destination_prospect_cards` já devolve nulo
  no vencido, então a linha some do arquivo no build seguinte ao vencimento.
- **Durações:** 1, 7, 15 e 30 diárias leem as quatro colunas `researched_*`. Duração que o
  estacionamento não publica sai com `total: null`.
- **`tipo_fonte` vem de `prospect_location.research_source_type`** (desde 10/12/2026). Preço
  lido no canal do próprio estacionamento (`own_site`, `official_table`) sai como
  `tabela_oficial_operadora`; preço que veio de índice de terceiro (`aggregated_index`) sai
  como `levantamento_terceiro`, com a atribuição em `fonte_da_linha`. O vocabulário
  (`source_types`) é o mesmo do índice do concorrente, para um agente comparar os dois sem
  traduzir. Ver [pesquisa-de-preco-concorrente.md](./pesquisa-de-preco-concorrente.md).

O que mudou em volta:

- **`destinations` passou a incluir praça sem parceiro** que tenha linha pesquisada, depois das
  praças com reserva online. `online_booking` diz qual é qual. `prices_url` aponta para
  `/estacionamentos/<destino>/precos` nos dois casos, porque a tabela em HTML passou a existir
  também onde não há parceiro (seção abaixo). `destinations_without_online_booking` ficou só com quem não tem
  linha nenhuma.
- **`cheapest` continua só com parceiro** (o menor preço que dá para reservar). O menor da praça
  inteira está em `cheapest_market`, com `parceira` em cada entrada; empate fica com o parceiro,
  a mesma regra da página "mais barato".
- **`counts.units` conta todas as linhas**; `partner_units` e `researched_units` separam, e
  `brands` conta marcas distintas.
- **A fonte saiu por uma porta só.** `research_source` segue fora do grant público de
  `prospect_location`. A RPC `prospect_researched_sources()` (security definer, migration
  `20261211530000_fonte_publica_do_preco_pesquisado.sql`) devolve a fonte só das fichas que a
  vitrine mostra com preço válido. Isto revê a decisão de 07/11/2026 de tratar a fonte só como
  rastro de auditoria; ver [lote-mapeado-vitrine.md](./lote-mapeado-vitrine.md). pgTAP em
  `prospect_preco_pesquisado.test.sql`.
- **Contrato travado em teste.** `scripts/fixtures/precos-json-contrato-2026-12-09.json` é o
  formato do arquivo que estava no ar antes da mudança (caminho e tipo de cada campo). O teste
  reprova campo antigo que suma ou troque de tipo, e exige que a linha de parceiro seja idêntica
  com ou sem pesquisa ao lado.

### Página de preços em praça sem parceiro (09/12/2026)

`/estacionamentos/<destino>/precos` deixou de exigir vaga vendável. Uma praça sem parceiro
ganha a página quando tem pelo menos um lote mapeado com preço pesquisado dentro dos 90 dias.

- **Quem decide quais praças têm página** é a RPC `prospect_researched_sources()`, que desde a
  migration `20261211570000_fonte_do_preco_pesquisado_com_destino.sql` devolve também o destino
  de cada linha. Uma chamada serve as três listas que precisam concordar:
  `fetchAllPrecosPaths` (`routes.tsx`, páginas do build), `getPrecosRoutes` (`vite.config.ts`,
  sitemap, com `lastmod` igual à pesquisa mais recente) e os links entre as páginas de preço.
  No front ela chega por `fetchDestinosComPrecoPesquisado` (`features/price-index/api.ts`).
- **O que a página mostra** (`PrecosSoPesquisados`, em `precos-destino.tsx`): resposta rápida
  com o menor preço pesquisado por duração, quem pratica e a data
  (`pesquisadoPorDuracao`, em `destinoPrices.logic.ts`), a tabela com a data em cada linha
  (`TabelaPrecoPesquisado`, a mesma da página "mais barato") e "De onde vêm estes preços?".
- **O que ela não tem, de propósito (ADR-009 e ADR-010):** botão de reserva, preço de balcão,
  `Product`/`Offer` no JSON-LD e CTA de reserva na meta description (usa "Confira a tabela
  atualizada"). O JSON-LD é só `BreadcrumbList` e `WebPage`, com `dateModified` igual à
  pesquisa mais recente.
- **Validade conferida duas vezes.** A RPC não entrega preço vencido, e a página passa de novo
  por `pesquisadoRows` na renderização, porque o HTML é SSG. Se todos os preços venceram depois
  do build, a página explica isso e sai com `noindex` até o próximo build tirá-la do ar.
- **Praça com parceiro** ganhou a seção "Sem reserva online pela Movepark" abaixo da tabela de
  parceiro, com os lotes mapeados que têm preço pesquisado. A resposta rápida continua só com
  parceiro: duas respostas para a mesma pergunta seriam duas verdades.
- **Índice `/precos`:** o cartão do aeroporto sem parceiro ganhou o link "Ver preços
  pesquisados" quando a página existe (`comPrecoPesquisado` no loader), e o `ItemList` aponta
  para ela.
- **Gêmeo Markdown:** `precos.md` do destino sai com as mesmas linhas e datas, e remete ao
  `precos.json` para a fonte de cada linha.
- Testes: `precos-destino.test.tsx` (relógio parado), `destinoPrices.logic.test.ts`,
  `price-index-json.test.mjs` e o caso 20 do pgTAP `prospect_preco_pesquisado.test.sql`.

- **`price_updated_at` é o campo de desempate**, o que o Conteúdo 24 pede: a data da
  tabela *daquele parceiro*, por unidade, não uma data global do arquivo. O
  `generated_at` diz quando o retrato foi tirado; os dois juntos respondem "qual fonte
  está mais nova" quando o índice divergir de outra.
- Mesmas regras de exibição da página: `old_total` só quando é **maior** que o online,
  `total: null` embaixo do piso de `min_stay_days`, e `cheapest` ignora moto (a vaga de
  moto continua em `units`, com o `parking_type_code` dizendo o que é).
- `per_day` vem calculado para o agente não errar a divisão.
- `version` sobe só em mudança incompatível; campo novo é aditivo.
- `destinations_without_online_booking` só existe no índice completo. Sem ele o JSON
  calaria sobre os destinos publicados que ainda não têm linha de preço, que é a
  leitura errada de cobertura. O gêmeo Markdown traz a mesma lista, só de aeroporto,
  porque lá o bloco é editorial.
- `license` repete a **CC BY 4.0** que o `Dataset` (JSON-LD) da página `/precos` já
  declara, e o `/precos.json` entra como `DataDownload` daquele `Dataset`
  (`datasetSchema` em `src/lib/jsonld.ts`): quem chega pelo schema descobre o JSON, e
  quem chega pelo JSON lê a mesma permissão.
- CORS liberado em `public/_headers` (`Access-Control-Allow-Origin: *`): sem isso o
  arquivo não abre de dentro de um navegador. **Só CORS naquele bloco, nunca
  `Content-Type`**, e isso foi medido em produção em 16/09/2026: o `_headers` é
  aplicado antes do worker, então declarar `application/json` no padrão
  `/estacionamentos/:destino/precos.json` rotulava também o fallback da SPA. Destino
  que não existe caía no `index.html`, a guarda `type.includes("text/html")` do worker
  deixava de reconhecer o HTML, e a resposta saía com 200, content-type de JSON e 94 KB
  da casca do app. O tipo certo já vem da extensão do asset.

## Carimbo de frescor (Conteúdo 26, 17/09/2026)

Frescor é o critério de desempate quando duas fontes publicam o mesmo número, e o carimbo
do concorrente é feito à mão. O nosso sai do banco, então acompanha a revisão do parceiro
sem ninguém editar texto.

| Superfície | O que aparece | O que o schema declara |
| --- | --- | --- |
| `/precos` | Data do build, mais a tabela de parceiro mais recente do índice inteiro | `Dataset.dateModified` = a tabela mais recente (`lastPriceUpdate`), com a data do build como reserva |
| `/precos/<slug>` | Data do build, mais a tabela mais recente daquele destino | `WebPage.dateModified` = a mesma data do cabeçalho (`webPageSchema`) |
| Post do blog que publica preço | "Preços conferidos no motor de reservas em <data>", no cabeçalho, com link para a tabela de hoje | `BlogPosting.dateModified` = a data mais recente entre a edição do texto e essa tabela |
| `blog/<slug>.md` (gêmeo que a IA lê) | Linha "Preços conferidos no motor de reservas em" no cabeçalho | (o gêmeo não emite JSON-LD) |

O dado sai da RPC `destination_price_freshness(p_destination)`, que devolve **duas** datas por
destino publicado, **com o mesmo corte do `destination_price_index`**. São duas funções porque o
índice roda o motor de preço inteiro para montar a matriz, e o post só precisa da data: pagar a
matriz em cada um dos 95 loaders do build seria caro à toa. O pgTAP de `price_index.test.sql`
tranca a igualdade entre as duas, para elas nunca datarem a página por tabelas diferentes.

### As duas datas não são a mesma coisa (corrigido no Conteúdo 29)

| Coluna | O que é | De onde sai |
| --- | --- | --- |
| `price_updated_at` | O dia em que a tabela do parceiro **mudou** | `mirror_sampled_at`, que o espelhamento só reescreve quando o fingerprint da regra muda. Na regra nativa, `updated_at` |
| `price_verified_at` | O dia em que a gente **conferiu** pela última vez | `mirror_verified_at`, reescrito em toda passada do `wl-price-mirror` |

**O defeito que isso conserta** (migration `20261120230000_carimbo_mede_mudanca_nao_batimento.sql`):
o carimbo saía de `max(pricing_rule.updated_at)`, e `updated_at` não é a data da tabela. O
`wl-price-mirror` roda de 3 em 3 horas e reescreve `mirror_verified_at = now()` em **toda**
passada, inclusive quando o preço não mudou; o trigger `set_updated_at_pricing_rule` empurra
`updated_at` junto. Medido em 17/09/2026, antes do conserto: as seis praças precificadas
carimbavam "17/09/2026", enquanto a última mudança real de Viracopos era **10/08**, a de Afonso
Pena **10/08** e a do Tietê **12/08**. No dia seguinte todas carimbariam 18/09, e assim para
sempre. O número publicado era a hora do último cron, não a idade do preço, e ele vazava junto
para o `dateModified` do schema, que é exatamente o frescor inventado que esta seção existe para
impedir.

Tabela parada há um mês não está desatualizada: está **confirmada**. Quem publica escolhe qual
das duas datas mostra, e a /metodologia mostra as duas lado a lado, com o nome certo em cada uma.

Duas regras que evitam frescor inventado:

- **Só post que publica preço ganha carimbo** (`publicaPreco`, valor em reais no corpo). Num
  guia de aeroporto sem tabela a linha seria ruído, e o `dateModified` passaria a se mexer a
  cada revisão de parceiro em post que não fala de preço.
- **O carimbo é cortado no dia.** O visitante lê data, não hora, e cortar no dia faz o schema
  bater exatamente com o texto.

A página se atualiza sozinha porque `pricing_rule` já tem trigger `site_rebuild` (ver
[deploy-automatico.md](./deploy-automatico.md)): preço novo enfileira rebuild, o build
refaz o HTML e o carimbo acompanha.

## Atualização

Sem coleta manual e sem tabela própria: o índice é um retrato do motor a cada build.
Push na `main` (ou rebuild por webhook) republica tudo, incluindo os gêmeos Markdown
e o `precos.json`.
Parceiro novo com preço entra sozinho; destino sem unidade precificada sai sozinho.
Preço pesquisado entra quando um `hub_admin` grava a pesquisa na ficha (`prospect_location`
tem trigger de rebuild) e sai sozinho no build seguinte aos 90 dias.
