# Spec Técnica — Fundação SEO + Agent-Readiness

> Spec de implementação para o Movepark Hub (React 18 + Vite 5 + react-router-dom v6, deploy Cloudflare Pages).
> Baseada em pesquisa de jun/2026 (fontes ao final). A decisão de arquitetura de renderização é do
> Kallef (com Pedro). Esta spec recomenda e justifica; o "como" final é dele.

> **✅ Status (jun/2026) — fundação implementada e no ar.** Renderização rastreável via
> **`vite-react-ssg`** (`getStaticPaths` + `loader` puxando do Supabase no build), `head`/JSON-LD
> por rota (`src/lib/jsonld.ts`), descoberta (`robots.txt` com Content Signals, `llms.txt`,
> sitemap dinâmico, `.well-known/*`) e **Markdown content negotiation** em `src/worker.ts`.
> **Deploy ativo no Cloudflare Pages** (conectado ao GitHub). A arquitetura de renderização adotada
> foi `vite-react-ssg` (não Vike); o `head` usa `react-helmet-async` (a spec sugeria `@unhead/react`
> — escolha legítima do Kallef). Pendente apenas o scan recorrente do `isitagentready.com` como
> acompanhamento, agora que o site está no ar.

## Problema (por que isso é prioridade zero)

O projeto hoje é um **SPA client-rendered**: o HTML servido é uma casca (`<div id="root">` + JS),
e todo o conteúdo é montado no navegador. Medições primárias mostram que **os crawlers de IA não
executam JavaScript**: o estudo Vercel+MERJ analisou >500 milhões de fetches do GPTBot e não achou
**nenhuma** evidência de execução de JS; ClaudeBot/GPTBot às vezes baixam o `.js`, mas não o rodam.

**Consequência:** para GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, PerplexityBot, Bytespider,
CCBot e Meta-ExternalAgent, as páginas da Movepark são **brancas**. Só o Googlebot reconstrói o
conteúdo (render em 2 ondas, com atraso). Ou seja: para ser **citado por IA** (a tese do hub),
HTML rastreável é o **bloqueador nº 1** — sem isso, schema, llms.txt e conteúdo são inúteis.

## Decisão de renderização (recomendação)

**Recomendado: `vite-react-ssg` (SSG/prerender no build).** É a menor mudança a partir do stack atual
— mantém `react-router-dom` v6, gera HTML real no build (resolve crawlers de IA, Googlebot e cards
sociais de uma vez) e tem o gancho certo para rotas data-driven: `getStaticPaths()` lista os paths a
pré-renderizar (aeroportos, unidades, posts de blog) e o `loader` do react-router roda **em build time**,
buscando o conteúdo do Supabase. Deploy = estático no Cloudflare Pages, **sem servidor para manter**.

Alternativas avaliadas:
- **Vike** (ex vite-plugin-ssr): permite SSG/SSR/SPA por página e roda em Cloudflare Pages/Workers.
  Mais flexível (SSR seletivo), mas é framework próprio → migração maior. Reservar para rotas que
  exijam frescor por request.
- **@prerenderer/puppeteer**: prerender via Chrome headless, bom até ~centenas de páginas; tapa-buraco.
- **react-snap**: ❌ morto, quebra no React 18 (`createRoot`/`hydrateRoot`). Não usar.
- **Dynamic rendering / prerender.io**: ❌ o Google desencorajou oficialmente; Rendertron foi arquivado.
  Só como último recurso para um bot específico.

⚠️ **Atenção Cloudflare:** o plugin oficial `@cloudflare/vite-plugin` **não** suporta SPA mode +
prerendering. O prerender/SSG tem que vir da ferramenta de build (vite-react-ssg/Vike) e ser publicado
como estático; o plugin Cloudflare não resolve isso.

### Frescor dos dados (Supabase)
Não há ISR nativo ("revalidate: 60") no Vite/Cloudflare. Padrão: **build-time fetch + rebuild via
webhook** (Supabase dispara deploy no Cloudflare Pages quando o conteúdo muda). Só promover rotas
específicas para **SSR em Worker** (Vike) se medir que o rebuild não acompanha a frequência. **Começar
por SSG, não por SSR.** (POC recomendado para validar o ciclo webhook→deploy.)

## SEO por página

### A meta description tem uma estrutura só, e ela vale para o site inteiro

Toda `<meta name="description">` e todo `description:` de gêmeo Markdown do Movepark têm a
mesma forma, em três partes e nesta ordem, dentro de 120 a 160 caracteres:

1. **palavra-chave da página**, na abertura, na forma em que a pessoa digita ("Estacionamento
   Aeroporto Guarulhos (GRU)"). É o trecho que o Google marca em negrito no snippet;
2. **menor preço real**, com o período ("A partir de R$ 18,49 a diária"). O número sai do motor
   de reservas, o mesmo do checkout, e é o mesmo que a página mostra;
3. **CTA no imperativo**, escolhido pela capacidade da página (ADR-009).

Quem monta é `buildMetaDescription` em [`src/lib/seo.ts`](../../src/lib/seo.ts): o `<title>` e a
description de toda rota indexável passam por ele ou por um texto literal que obedece à mesma
regra. Quando a frase estoura os 160, a ordem de descarte é fixa: sai o complemento, depois o
preço; a palavra-chave e o CTA nunca saem, porque são os dois motivos de a frase existir.

**O catálogo de CTA não é livre**, porque cada um declara o que a Movepark entrega ali:

| CTA | Quando |
|---|---|
| `Reserve online em 2 minutos.` | A reserva fecha no Hub (`checkout_mode = 'hub'`) |
| `Compare e reserve pela Movepark.` | Vitrine com preço, inclusive checkout externo |
| `Veja as opções e como chegar.` | Página sem preço e sem reserva (lote mapeado, ADR-010) |
| `Confira a tabela atualizada.` | Conteúdo: blog e FAQ sem parceiro precificado |

**Página sem preço não inventa um.** No lugar do número entra a prova que ela sustenta (quantos
parceiros compara, quantos lotes mapeados, a distância medida), e o CTA cai para o que ela
consegue cumprir. Publicar no snippet o que a página não entrega é a mesma quebra do ADR-009,
só que antes do clique: a oferta vincula onde quer que seja publicada, e o snippet é publicação.

Quem impede a regra de envelhecer é
[`src/seo-meta.contract.test.ts`](../../src/seo-meta.contract.test.ts): ele varre os arquivos de
rota, cobra tamanho, palavra-chave na abertura, CTA no fim e ausência de travessão em todo texto
literal, e exige que a rota de description dinâmica importe o construtor. Rota fora da regra
precisa estar na lista de exceções, com o motivo escrito.

Nos artefatos GEO a mesma estrutura é reimplementada em
[`scripts/generate-geo-artifacts.mjs`](../../scripts/generate-geo-artifacts.mjs) (`metaDescricao`),
porque o script roda em Node puro, fora do bundle do Vite. No blog, a frase é escrita à mão e
cobrada pelo analisador da skill `blogpost-seo-geo`.

**O teste de contrato não vê tudo, e é por isso que existe um segundo passo.** Ele lê texto
literal; metade das descriptions é montada em runtime com o preço do motor, e o `<title>` de
página gerada muda de tamanho conforme o nome do aeroporto e o texto da pergunta. Depois de um
deploy que mexeu em copy de SERP, rode **`bun run lint:meta`**
([`scripts/check-meta-producao.mjs`](../../scripts/check-meta-producao.mjs)), que busca uma URL de
cada formato no ar e cobra a mesma regra sobre o HTML renderizado. Foi ele que achou, depois do
commit `f83c53b4`, o título de `/mais-barato` com 71 caracteres e a description da calculadora com
107. Para o `<title>` variável use `pickTitle`, que recebe as variações da mais completa para a
mais enxuta e devolve a primeira que cabe nos 62.

**Título institucional não recebe palavra-chave enfiada.** "Termos de Uso" e "Política de
Privacidade" são a consulta de quem procura por elas; escrever "Termos de Uso de estacionamento"
seria stuffing. As duas estão na lista `SEM_PALAVRA_CHAVE` do script, e seguem obrigadas a
tamanho, CTA e ausência de travessão.


### Head por rota e structured data

- **Head por rota:** migrar para **`@unhead/react`** (componente `<Head>`/`useHead`, com shim `<Helmet>`
  drop-in). Motivo: `react-helmet-async` teve >1 ano sem manutenção e só voltou na v3 (mar/2026) — risco.
  Gerencia `title`, `meta description`, `canonical` e Open Graph por rota. Para SSG, envolver com `<UnheadProvider>`.
- **JSON-LD / structured data** por página de unidade:
  - `LocalBusiness`/`ParkingFacility` para **contexto** (name, address, geo, openingHours, image, priceRange, telefone). Não garante rich result, mas alimenta IA e Maps.
  - **`Product` + `Offer`** para **preço** (`price`/`priceCurrency`/`availability`). Importante: a regra
    "self-serving" do Google **não exibe estrelas** para review em `LocalBusiness` no próprio site; modelar
    a vaga como `Product` é o caminho para snippet de preço e, eventualmente, de rating.
  - `BreadcrumbList` para a trilha (ainda suportado no SERP).
  - `FAQPage` por **GEO** (o rich result de FAQ foi aposentado em 7/mai/2026, mas o schema segue valioso para extração por LLM).
  - Ressalva honesta: schema **não é fator de ranking direto** (John Mueller); o ganho comprovado é
    **acurácia de extração** por IA, não citação garantida.
- **Toda escrita de JSON-LD passa por `serializarJsonLd`** (`src/lib/jsonld-seguro.ts`), nunca por
  `JSON.stringify` direto (05/11/2026). O build escreve o head com `helmet.script.toString()`, e o
  `react-helmet-async` 1.3 cola o conteúdo entre as tags sem escape. Como o `JSON.stringify` não escapa
  `<`, um `</script>` dentro de qualquer texto do schema fechava o script no HTML publicado, e o resto
  rodava como código em movepark.co, o mesmo domínio da sessão do cliente e do Manager. Esses textos não
  são só da equipe: o parceiro com `locations:write` grava nome, endereço, telefone e fotos da unidade, e
  qualquer membro da empresa grava a FAQ da unidade, e o trigger republica a página em minutos. A função
  troca `<`, `>`, `&`, U+2028 e U+2029 pelo escape `\uXXXX`, que é o mesmo caractere para quem lê o
  JSON. A guarda `src/lib/jsonld-seguro.contract.test.ts` reprova `JSON.stringify` e
  `dangerouslySetInnerHTML` dentro de `<script type="application/ld+json">`, e
  `jsonld-seguro.test.tsx` reproduz a quebra pelo mesmo caminho do build. Na correção, nenhuma linha
  de `location`, `location_parking_type`, `company`, `faq`, `faq_i18n`, `destination`,
  `prospect_location`, `blog_post` e `review` tinha tag `script` (conferido no banco em 05/11/2026).

## Descoberta (robots, sitemap, llms.txt)

> **Decisão (15/08/2026):** os bots de treino (GPTBot, ClaudeBot, CCBot, Google-Extended,
> Applebot-Extended, Bytespider) passaram a **Allow** e o Content Signal virou `ai-train=yes`.
> A meta declarada do negócio é liderar citação em LLM, e presença no treinamento é parte
> disso; o custo aceito é o uso do conteúdo sem referral. Reverter é editar `public/robots.txt`.

- **`robots.txt`** com regras de bots de IA — separar **treino** de **retrieval ao vivo**:
  - *Permitir* (geram tráfego de citação): `OAI-SearchBot`, `ChatGPT-User`, `Claude-Web`, `PerplexityBot`, `Perplexity-User`, `Applebot`.
  - *Decidir* (treino, sem referral): `GPTBot`, `ClaudeBot`, `CCBot`, `Google-Extended`, `Applebot-Extended`, `Bytespider`.
  - Recomendado: **permitir os de retrieval** (queremos ser citados); avaliar bloquear os de treino.
  - Incluir diretiva `Sitemap:`. Usar o repo `ai-robots-txt/ai.robots.txt` como fonte viva da lista de user-agents.
  - Nota: robots.txt é **cooperação, não enforcement** — bloqueio real exige WAF/bot management da Cloudflare.
- **`sitemap.xml`:** usar **`vite-plugin-sitemap`** (gera sitemap.xml **e** robots.txt no build). Alimentar
  `dynamicRoutes` com função async que busca unidades/aeroportos/posts do Supabase no build. Sitemap index se passar de 50k URLs.
- **`llms.txt` / `llms-full.txt`:** implementar como **baixo esforço / baixo risco**, sem expectativa de
  impacto mensurável em 2026. Contexto honesto: Google rejeita publicamente; nenhuma big AI se comprometeu;
  tráfego real ao arquivo é marginal (~0,1% dos hits de bots). Tração real existe em ferramentas de dev.
  Formato: Markdown, H1 (nome) + blockquote (resumo) + seções H2 com listas de links descritos.

## Recursos agênticos Cloudflare (isitagentready.com)

A ferramenta (lançada 17/abr/2026) pontua 4 dimensões. Priorizar os **maduros/produção**, que casam com a tese do MCP-rail:
- **Markdown content negotiation** ("Markdown for agents"): servir markdown limpo quando o agente manda `Accept: text/markdown` (até ~80% menos tokens). Em Cloudflare dá pra fazer via Rule/Snippet (reescrever `/index.md`). Adoção baixa = oportunidade de diferenciação.
- **Content Signals** no robots.txt (`ai-train`/`ai-input`/`search`) via **AI Crawl Control** (managed robots.txt) da Cloudflare.
- **API Catalog** (`/.well-known/api-catalog`, RFC 9727): arquivo estático trivial.
- **MCP Server Card** (`/.well-known/mcp/server-card.json`): **on-thesis** — descreve o MCP da Movepark para agentes. Barato (JSON estático + o MCP que já existe).
- Experimentais (deixar para depois): Web Bot Auth, WebMCP, Agent Skills discovery, e todo o bloco de **comércio agêntico** (x402/ACP/UCP) — ACP (OpenAI+Stripe) é o mais avançado, mas é roadmap, não fundação.

## TLDR-first na página de unidade (E3.2)

> **✅ Implementado (jul/2026).** Cada página de unidade (`/p/...`) lidera com um bloco **"Em
> resumo"** — a "TLDR" que os LLMs extraem primeiro. É **gerado dos dados que já existem** (sem
> campo curado / migration): preço "a partir de", terminal mais perto + distância (view
> `location_point_proximity`, DAT-05), traslado, avaliação agregada e prazo de cancelamento grátis.

- **Lógica pura e testável:** `src/features/listing/tldr.logic.ts` (`buildListingTldr`,
  `nearestTerminal`, `shuttleLabel`) → `{ summary, facts[] }`. Cada fato só entra quando o dado
  existe (terminal/traslado/avaliação são opcionais; preço e cancelamento sempre presentes).
- **Extração dupla:** o mesmo `summary` aparece **(1)** como texto real no bloco visível
  (`TldrCard.tsx`, HTML que o crawler lê) e **(2)** no **JSON-LD** — vira o `description` de
  `Product` e `LocalBusiness` (parâmetro opcional em `jsonld.ts`, com fallback pra descrição do
  tipo de vaga) e a `<meta name="description">` da rota.
- **Sem fetch extra:** reusa a query `useLocationTerminals` do bloco "Distância aos terminais"
  (cache compartilhado). Testes: `tldr.logic.test.ts` + casos de `description` em `jsonld.test.ts`.
- **v2 (curadoria):** coluna `tldr` editável no Manager, sobrescrevendo o gerado — fora deste escopo.

## FAQ answer-first e superfície GEO do FAQ

> **✅ Implementado (ago/2026).** O FAQ saiu do client-side e virou superfície GEO completa:
> antes, `dist/faq.html` e as páginas de destino/unidade saíam do build com skeletons e **zero**
> `FAQPage`; crawler que não executa JS (GPTBot, ClaudeBot, PerplexityBot) não via pergunta alguma.

- **Pré-render nas 3 superfícies:** loaders SSG buscam o FAQ no build (`/faq` via `fetchFaqIndex`,
  destino/unidade via `fetchFaqCombined` na `get-faq`); respostas e `FAQPage` saem no HTML gerado.
  O accordion (`FaqList`) usa `forceMount`: resposta fechada fica no DOM, escondida via display.
- **Página por pergunta `/faq/<slug>`** (modelo xpark): answer-first ("Resposta rápida" +
  `body_md` + relacionadas + CTA), `FAQPage` com `dateModified` + `BreadcrumbList`, data de
  revisão visível. Slug autogerado por trigger; FAQ de destino carrega o aeroporto no slug
  (`...-voo-atrasar...-guarulhos`), que é a forma como as pessoas perguntam a uma IA.
- **Markdown negotiation do FAQ:** `scripts/generate-geo-artifacts.mjs` gera `dist/faq/<slug>.md`
  e `dist/faq.md` no build; o worker os serve com `Accept: text/markdown` (e ganhou a checagem de
  content-type que impedia HTML da SPA de sair rotulado como markdown).
- **`llms-full.txt`:** FAQ integral + destinos + índice do blog inline, gerado a cada build;
  `llms.txt` ganhou desambiguação de marca, data de atualização e ponteiros.

## Paridade fechada com os benchmarks (26/08/2026)

> Auditoria completa de xpark.ai e bandeirapark.com.br fechou os gaps de schema e
> citabilidade que restavam (fora multi-idioma, adiado por decisão):

- **Escada de tarifa progressiva** no `AggregateOffer` das páginas de unidade:
  `UnitPriceSpecification` por janela de diárias com `eligibleQuantity`, do
  `PriceShowcase.porDuracao` (motor). Desde 16/09/2026 a mesma escada sai nas páginas de
  preço, que também carimbam `validFrom` e `priceValidUntil` (janela de 90 dias; ver
  [indice-precos.md](./indice-precos.md)).
- **`Dataset` CC-BY-4.0** + bloco visível "Para imprensa e citação" no `/precos`.
- **`Organization` com lastro**: `sameAs` (redes de `src/lib/redes.ts`), contato e
  slogan da garantia. `taxID`/`foundingDate` aguardam fonte verificável.
- **`WebSite` + `SearchAction`** na home (`/search?dest={dest}`) e
  **`WebApplication`** na calculadora.
- **Sitemap com dicas calibradas por seção** (split sobrescreve o `daily/1.0`
  uniforme do plugin; home 1.0/weekly, dinheiro 0.9/weekly, institucional 0.6).
- **Desambiguação visível** ("O que a Movepark não é") no `/sobre`.
- **Praça completa na página de mais-barato**: lotes mapeados (inclusive o
  oficial) por link, sem preço (ADR-010), na página e no gêmeo Markdown.
- **Achados citáveis do índice** repetidos com a mesma redação nos gêmeos
  Markdown e no `llms-full.txt`, mais `tags` no frontmatter do FAQ.

## `speakable` (set/2026) — nenhum concorrente auditado emite isso

`/faq/<slug>` (o modelo answer-first, uma pergunta por URL) ganhou `speakable` no
`webPageSchema` (`speakable: true`), apontando via `cssSelector` para
`[data-speakable="question"]` (o H1) e `[data-speakable="answer"]` (a Resposta rápida) —
atributo, não classe do Tailwind, porque classe muda com o design e o schema quebraria em
silêncio. É o trecho que um assistente de voz (Google Assistant) ou uma IA que responde em
áudio lê sozinho, sem o resto da página. Auditoria de xpark.ai e bandeirapark.com.br em
set/2026 não achou `speakable` em nenhum dos dois. Candidato natural para estender a
`/precos` e `/destinos` quando essas páginas ganharem um bloco de resposta rápida
equivalente ao do FAQ.

## Auditoria de paridade 28/09/2026: xpark.ai, bandeirapark.com.br e o Hub, lado a lado

> Três agentes em paralelo (curl cru, sem JS) leram os dois concorrentes e o próprio
> `origin/main`. Achado geral: **estamos à frente nos dois** em `Content-Signal` no
> `robots.txt` (nenhum dos dois declara), `.well-known/mcp/*` + `api-catalog` +
> `security.txt` + `agent-skills` (nenhum dos dois tem nada em `.well-known/`),
> IndexNow, `speakable`, hreflang completo com `x-default` (o xpark não tem hreflang
> nenhum), RSS real (o `/feed` do xpark é fallback de SPA; o do bandeira dá 404), e SSG
> de verdade via `vite-react-ssg` — o "snapshot" do xpark é uma `div` escondida por CSS
> e revelada só em `<noscript>` (funciona, mas é gambiarra de crawler sem JS, não SSR).

Dois gaps reais, fechados na mesma auditoria:

- **`llms-full.txt` sem detalhe por unidade.** Tinha a tabela de preço por destino
  (`tabelaMarkdown`), mas não distância/traslado/nota — o `llms.txt` já tinha isso
  (`linhaUnidade`, criada em 08/09/2026), só não estava compartilhado. Virou função de
  topo em `scripts/generate-geo-artifacts.mjs`, reusada nos dois arquivos, com traslado
  e nota agregada a mais do que já existia. Fecha (e passa) o padrão do xpark, que lista
  as 127 fichas de operadora no `llms-full.txt` dele mas sem traslado/nota nesse nível.
- **`sameAs` para Wikidata nos aeroportos.** `destinationSchema` (`src/lib/jsonld.ts`)
  ganhou um mapa `IATA → QID`, resolvido pela property `P238` direto na SPARQL da
  Wikidata (não digitado à mão), emitindo `sameAs: https://www.wikidata.org/wiki/<QID>`
  em todo aeroporto com QID conhecido. Nenhum dos dois concorrentes declara Wikidata em
  schema nenhum (`sameAs` deles aponta só para rede social e Google Maps) — é o que
  ancora "Aeroporto de Guarulhos" à entidade canônica do grafo de conhecimento em vez de
  depender do buscador desambiguar sozinho.

Achados que ficaram só registrados, sem virar tarefa agora (custo/benefício baixo ou
prematuro): `QAPage`/`HowTo`/`Article` isolados (nenhum dos três usa, inclusive os
concorrentes só têm `FAQPage`); sitemap de imagem/vídeo (nenhum dos três tem); Web Bot
Auth / HTTP Message Signatures (padrão emergente de 2026, adoção zero no mercado);
`Content-Signal` como header HTTP por resposta além do `robots.txt` estático (redundante
na prática); JSON Feed ao lado do RSS (`blog/feed.xml` já existe e nenhum concorrente
tem feed nenhum, então não é gap competitivo, só enriquecimento). O achado mais
interessante do bandeira foi a árvore `/okf/*` (markdown nativo por conceito, granular,
fora do sitemap, só para agente) — o Hub já cobre esse terreno com os `/faq/<slug>` e os
gêmeos Markdown de destino/unidade, com a vantagem de estarem no sitemap (competem por
rank também, não só por citação).

### Fechamento em 28/09/2026: Dataset com DataDownload por unidade, e o engano do "caps.reviews"

O `Dataset` de `/precos` (`datasetSchema`) ganhou uma `DataDownload` por vaga de
parceiro precificada, além dos 3 arquivos de sempre (JSON/Markdown/txt) — espelha o
padrão do xpark, que lista as 127 fichas de operadora como parte formal do `Dataset`
dele. Vem de `itensDePreco(sections)`, já calculado pra `priceTableOffersSchema`; sem
consulta nova.

O segundo item da lista de gaps ("xpark mostra `AggregateRating` sempre, nós escondemos
em checkout externo") **era leitura errada**, corrigida antes de virar código. Existem
duas notas na ficha, não uma: `GoogleReviewsBlock` (a nota pública do Google, `fato da
unidade`) já renderiza sempre, inclusive em unidade externa (comentário no próprio
`listing.tsx`, ver também [avaliacoes-google.md](./avaliacoes-google.md) §7) — bate com
o que xpark/bandeira mostram, não era gap. `caps.reviews` gateia outra coisa: a nota
**própria da Movepark**, coletada de reserva feita pelo Hub. Mostrá-la numa unidade que
reserva fora hoje seria publicar avaliação de "um arranjo que não vale mais para esta
unidade" (comentário original do código) — decisão consciente do Léo em 28/09/2026: não
mexer.

> **Implementado em 16/09/2026** (Conteúdo 25). Antes o arquivo era um mapa de páginas:
> listava o que o site tem e deixava o agente adivinhar como ler aquilo sem raspar HTML.

Duas seções fixas em [`public/llms.txt`](../../public/llms.txt), escritas à mão e servidas
antes do bloco por aeroporto que o build injeta:

- **"Dados legíveis por máquina"**: como pedir Markdown (`Accept: text/markdown`, mesmo
  endereço, sem sufixo), o que vem no frontmatter (`title`, `canonical`, `updated`), o que
  `/precos` e `/estacionamentos/<destino>/precos` devolvem, o `llms-full.txt` como arquivo
  único, a licença CC BY 4.0 do `Dataset` e a afirmação que sustenta tudo: **o preço
  publicado é o cobrado no fechamento**, porque sai do mesmo motor do checkout.
- **"Frequência de atualização"**: retrato do motor a cada build, espelho de parceiro de 3
  em 3 horas, conteúdo do painel no mesmo build, preço pesquisado de lote mapeado com
  validade de 90 dias, e onde ler a data de cada retrato. O `updated` é o campo de
  desempate quando duas fontes divergem, que é a pergunta que um agente faz antes de citar.

A seção de MCP nomeia as tools em vez de descrevê-las em prosa (`search_blog` e
`get_blog_post` inclusive), com link para o
[`server-card.json`](../../public/.well-known/mcp/server-card.json), que é a lista viva.

**O que falta:** o índice de preços em JSON, datado, sem raspar Markdown (Conteúdo 24). Ele
ganha uma linha na seção "Dados legíveis por máquina" quando existir; o ADR-003 se aplica.

**Guarda:** [`src/lib/llms-txt.contract.test.ts`](../../src/lib/llms-txt.contract.test.ts)
exige que todo endereço citado no arquivo case com uma rota de `src/routes.tsx`. O arquivo é
escrito à mão e nada no build o confere: a migração de URL de agosto moveu a intenção "mais
barato" para dentro da pasta do destino e o `llms.txt` seguiu citando
`/estacionamento-mais-barato/<slug>` por semanas. Para quem lê HTML isso é um 301 invisível;
para quem pede `Accept: text/markdown` numa URL que não existe, é o `llms.txt` genérico de
volta em vez da tabela pedida, e a consulta se perde em silêncio.

## Auditoria das fichas de unidade contra a xpark.ai (02/12/2026)

> Pergunta: por que as fichas da xpark (`/aeroportos/<aeroporto>/<lote>`) aparecem na frente
> das nossas em consulta de marca de estacionamento. Comparação do HTML que o Googlebot
> recebe, nas mesmas unidades (Aeropark e Airport Park em Guarulhos), mais o GSC de out/2026.

O volume é o mesmo (136 fichas deles, 139 nossas) e a nossa marcação é mais completa. O que
perde é o resultado na SERP: as 146 fichas ficaram entre as posições 5 e 9 com 0,9% de
cliques (50,5 mil impressões, 462 cliques). Diferenças medidas:

| | xpark | Movepark (antes) |
|---|---|---|
| `<title>` | "Aeropark Guarulhos: preço, endereço e traslado" | "Aeropark - Estacionamento Aeroporto Guarulhos" (lote mapeado com a razão social) |
| Preço no snippet | sim, com data | parceiro sim, mas da vaga padrão; lote mapeado não |
| Estrelas | `AggregateRating` com avaliação de reserva própria | nenhuma (a nota do Google não pode ir no schema) |
| Breadcrumb | Início › Aeroportos › Guarulhos › unidade | parceiro: Início › a própria ficha |
| Links para as vizinhas | todas as do aeroporto, com "a partir de" | parceiro: nenhum (pedido da Pare Seguro) |
| Conteúdo próprio da unidade | ~500 palavras, todas da unidade | ~2.500, a maioria FAQ do destino repetida em toda ficha |

Corrigido no mesmo dia:

- **Vaga padrão pelo motor.** A ficha abre no tipo mais barato por `simulate_price` em 7
  diárias (`tipoPadrao.logic.ts`), não por `base_price`, que é 0 em toda unidade espelhada.
  Antes o Aeropark abria na coberta (R$ 24,90 por dia) com a descoberta a R$ 18,90, e esse
  número ia para card, description e `AggregateOffer`.
- **`<title>` no formato da consulta de marca** (`listingTitle`): "<marca> <lugar>: preço,
  endereço e traslado | Movepark", com "traslado" só quando `location.has_shuttle`. O H1
  continua o nome da ficha.
  **Revisto em 18/12/2026:** esse título era, palavra por palavra, o da ficha do comparador,
  e os dois resultados apareciam iguais na busca. Passou a ser "<marca> <lugar>: preço,
  traslado e reserva | Movepark" (sem van: "preço, endereço e reserva"). "Reserva" é o que
  a nossa página entrega e a dele não. O efeito no clique ainda precisa ser medido no GSC.
- **Breadcrumb do parceiro** com o aeroporto no meio. Só no JSON-LD: a tela segue sem link
  para a praça.
- **Lote mapeado:** razão social fora do título, do H1 e do schema (`nomeDeExibicaoDoLote`),
  e a description leva o preço pesquisado com a origem e a data (`ganchoDoPrecoPesquisado`).

Em aberto, por decisão:

- ✅ **Ligar as fichas de lote mapeado entre si** (02/12/2026): bloco "Outros
  estacionamentos perto do <destino>" (`vizinhosDoLote.logic.ts`, montado no loader a partir
  do `destination_price_index` e dos cards do destino). Dois grupos, como a página do destino:
  "Com reserva online", com o preço do motor em 7 diárias (o tipo de carro mais barato), e
  "Sem reserva online, preço pesquisado por nós", com o valor e a data (ADR-010); sem preço,
  só a distância. Em Guarulhos são 16 links por ficha. Na ficha do parceiro segue em aberto,
  porque esbarra no pedido da Pare Seguro (17/11/2026).
- ✅ **Fatos da unidade no topo** (02/12/2026): a ficha do parceiro abre o corpo com
  "<marca> em resumo" (`fatosDaUnidade.logic.ts` + `FatosDaUnidade.tsx`), logo abaixo das
  fotos e antes de tudo o que se repete entre as fichas do aeroporto. Fatos: distância a cada
  terminal (em linha reta, PostGIS), transfer (tempo e frequência), tipos de vaga, nota do
  Google com snapshot em dia e de quem é a reserva. Tabela de 1, 7, 15 e 30 diárias por tipo
  de vaga, do `destination_price_index` (o mesmo motor da tabela do destino), com o total, o
  valor por dia, a estadia mínima quando a duração fica abaixo dela e a data da tabela. Tudo
  sai no HTML do build: o loader passou a buscar os terminais, que antes só chegavam depois do
  JavaScript (inclusive o bloco "Distância aos terminais" de "Como chegar"). Ficou de fora:
  **prós e contras**, porque "contra" na página do parceiro é texto que ele não aprovou, e
  **minutos por terminal**, porque o banco só tem o tempo da van até o terminal, um número
  por unidade. A FAQ do destino continua inteira, abaixo; reduzi-la a links mexe no ADR-002.
- ✅ **"A partir de" e FAQ automática respeitam a estadia mínima** (03/12/2026). A vitrine
  da ficha (`fetchPriceShowcase`) consultava o `simulate_price` em 1, 7, 15 e 30 diárias, e
  ele precifica 1 diária mesmo quando o tipo exige mais. A Pare Seguro (descoberta, mínimo de
  2) saía no card, na meta description e no JSON-LD como "a partir de R$ 15,90 a diária", uma
  compra que o checkout recusa. Agora a vitrine começa na estadia mínima e a inclui
  (`diasDaVitrine`): "R$ 15,90 / diária em 2 diárias". O índice de preço já fazia isso desde
  20261210180000. Na mesma rodada, as perguntas automáticas da `get-faq` passaram a levar a
  marca ("Onde fica o estacionamento Pare Seguro?", e não "Onde fica o estacionamento
  Aeroporto de Guarulhos?", que usava o nome interno da unidade), a resposta de tipos de vaga
  perdeu o preço de catálogo (`base_price`, que ignorava o mínimo) e o travessão, e a de
  endereço perdeu fuso horário e coordenadas (`get-faq/marca.ts`).
- ✅ **Ficha de lote mapeado com resumo, perguntas do lote e título de marca** (07/12/2026):
  "Bandeira Park Viracopos: preço, endereço e avaliações", bloco "<marca> em resumo" com a tabela
  pesquisada, e três perguntas do próprio lote no `FAQPage`. O gêmeo Markdown, que negava o preço
  que a página mostrava, passou a sair do mesmo módulo. Ver
  [lote-mapeado-vitrine.md](./lote-mapeado-vitrine.md#resumo-perguntas-do-lote-e-título-de-marca-07122026).
- Perguntas próprias por unidade: 9 das 11 fichas de parceiro já têm de 4 a 12 cadastradas.
  A Pare Seguro não tem nenhuma além das automáticas; a Aerovalet Guarulhos está saindo do Hub.
- Estrelas com a nota de reserva da Movepark, quando o volume sustentar.
- As 6 fotos do Aeropark Guarulhos vêm de `Estacionamentos/bandeirapark/`. É a única unidade
  nessa pasta; confirmar com o parceiro se o pátio é dele.

## Heading em forma de pergunta fecha com "?"

Um H2 escrito como pergunta **tem que terminar em "?"**. Vale nas páginas públicas
(`/estacionamentos/*`, `/p/*`, `/faq/*`, `/precos/*`, calculadora, LPs) e no gêmeo markdown
que o `generate-geo-artifacts.mjs` emite, porque os dois respondem à mesma consulta e não
podem responder com títulos diferentes.

O motivo é o parser, não a gramática. Em pt-BR a pergunta não inverte sujeito e verbo, então
"Quanto custa estacionar no Aeroporto Viracopos" e "Quanto custa estacionar no Aeroporto
Viracopos?" só se distinguem pelo "?". Sem ele o extrator de trecho do buscador e o chunker de
LLM leem a mesma frase como título de seção, e o par pergunta -> parágrafo que sustenta a
citação deixa de existir. O peso é maior no GEO do que no SEO: o Google normaliza pontuação no
casamento de consulta (o "?" não muda ranking), mas quem cita a resposta é a IA, e ela precisa
enxergar a unidade de pergunta e resposta. No gêmeo markdown o efeito é ainda mais direto,
porque ali o heading é a única estrutura que existe.

A regra é estreita de propósito, e o que ela **não** cobre importa tanto quanto o que cobre:

- **Fecha com "?"**: heading que abre com palavra interrogativa e forma pergunta direta
  ("Onde fica o Aeroporto de Confins?", "O que conferir antes de reservar?", "De onde vêm
  estes preços?").
- **Fica como está**: título declarativo ("Distância até o terminal do Aeroporto Guarulhos",
  "Tabela de preços"), título com dois-pontos e fragmento indireto ("Voo atrasou e o carro está
  no estacionamento: o que fazer"), e afirmação que só começa com pronome interrogativo
  ("Quem já é parceiro conta"). Ponto de interrogação em título que não é pergunta não ajuda o
  parser e estraga a leitura.

O H2 nunca repete o H1 palavra por palavra: em `/faq/<slug>` o H1 é a pergunta da FAQ e o bloco
de preço pergunta outra coisa ("Quanto custa estacionar **por período** no ...?"). Dois headings
idênticos na mesma página não somam, só disputam.

Onde a regra mora: `priceHeading()` e `locationHeading()` em [`src/lib/seo.ts`](../../src/lib/seo.ts),
os H2 de `faq-pergunta.tsx` e das demais rotas públicas, e os headings markdown de
[`scripts/generate-geo-artifacts.mjs`](../../scripts/generate-geo-artifacts.mjs). O guarda é
[`src/routes/heading-question.contract.test.ts`](../../src/routes/heading-question.contract.test.ts),
uma varredura de fonte (o drift entra por copy nova e passa por typecheck, lint e render sem
reclamar). Afirmação que abre com pronome interrogativo entra na allowlist do teste, com motivo
escrito.

No conteúdo do banco a regra vale igual, para os headings de `faq.body_md` e de
`blog_post.body_md` (aplicada em set/2026: 203 headings em 36 posts, mais 37 no FAQ). Lá o guarda
não pode ser teste de fonte, porque o texto não mora no repo: quem segura é o portão
`Pergunta sem "?"` do `analisar-post.mjs`, na skill `blogpost-seo-geo`, que reprova o
meio-caminho (abre com palavra interrogativa e não fecha com "?"). Antes ele contava como
pergunta qualquer título que só COMEÇASSE com palavra interrogativa, e foi por esse furo que os
203 passaram.

Trocar o texto do heading é seguro para as âncoras: o `headingId()` de
[`markdown.logic.ts`](../../src/features/blog/markdown.logic.ts) derruba o que não é
alfanumérico e apara o hífen final antes de cortar em 60 caracteres, então acrescentar "?" no fim
não muda o id nem quebra link profundo.

## Sequenciamento (ordem de prioridade)

1. **HTML rastreável** (vite-react-ssg + build-time fetch Supabase) — bloqueador nº 1.
2. **Head por rota + JSON-LD** (@unhead/react; Product/Offer, LocalBusiness, Breadcrumb, FAQ).
3. **TLDR-first + conteúdo no padrão GEO** (ver plano `gestao/plano-organico-geo.md`): resumo
   extraível no topo da unidade (✅), estatísticas com fonte, quotes, FAQ, **datas de atualização
   visíveis** (conteúdo fresco recebe ~3,2× mais citações de IA).
4. **robots.txt + sitemap.xml** (permitir bots de retrieval; sitemap dinâmico).
5. **llms.txt + recursos agênticos** (Markdown negotiation, MCP server card, Content Signals) — baixo custo, on-thesis, payoff incerto.

## Pré-requisito de validação
A `isitagentready.com` precisa do site **no ar** para escanear. Sequência: deploy Cloudflare Pages →
rodar o scan → corrigir o que faltar. Os itens acima já antecipam o que o scanner cobra.

## Fontes (jun/2026)
- Crawlers de IA não executam JS: [Vercel+MERJ](https://vercel.com/blog/the-rise-of-the-ai-crawler)
- vite-react-ssg: [npm](https://www.npmjs.com/package/vite-react-ssg) · Vike Cloudflare: [vike.dev/cloudflare-pages](https://vike.dev/cloudflare-pages)
- Cloudflare vite-plugin não faz SPA prerender: [Cloudflare docs](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/)
- Google desencorajou dynamic rendering: [Search Central](https://developers.google.com/search/docs/crawling-indexing/javascript/dynamic-rendering)
- @unhead/react: [unhead.unjs.io](https://unhead.unjs.io/docs/react/head/guides/get-started/migrate-from-react-helmet)
- Review self-serving rule / Product: [Google Review snippet](https://developers.google.com/search/docs/appearance/structured-data/review-snippet)
- FAQ rich result aposentado (mai/2026): [SEOcrawl](https://seocrawl.ai/blog/faq-structured-data-google-2026)
- robots.txt bots de IA: [ai.robots.txt](https://github.com/ai-robots-txt/ai.robots.txt) · vite-plugin-sitemap: [npm](https://www.npmjs.com/package/vite-plugin-sitemap)
- llms.txt (formato e ceticismo): [llmstxt.org](https://llmstxt.org/) · [State of llms.txt 2026](https://presenc.ai/research/state-of-llms-txt-2026)
- Cloudflare agent-readiness: [blog.cloudflare.com/agent-readiness](https://blog.cloudflare.com/agent-readiness/)
- GEO (o que faz citar): [GEO paper, arXiv](https://arxiv.org/html/2311.09735v3)
