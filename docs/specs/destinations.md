# Destinos (Destinations)

> Status: ✅ Implementado — migration `20260609120000_destination_seo.sql`, CRUD no
> Manager, índice SSG `/destinos` + página pública SSG `/destinos/<slug>` (ambos no sitemap),
> menu "Destinos" no header do consumer.
>
> **Vínculo com lotes:** cada `location` aponta para o seu destino-âncora via
> `location.destination_id`, e a proximidade lote→destino sai por **PostGIS** `ST_Distance`
> (ADR-001) — ver [location-destination-proximity.md](./location-destination-proximity.md) (DAT-04).
>
> **Pontos (terminais):** destinos multi-terminal (GRU: T1/T2/T3) têm pontos próprios em
> `destination_point`, com distância por terminal e badge "mais perto do Tx" — ver
> [destination-points.md](./destination-points.md) (DAT-05).

## O que é

Um **destino** é um ponto de referência geográfico em torno do qual o cliente busca
estacionamento — tipicamente um **aeroporto** (GRU, CGH, SDU…), mas também rodoviária,
centro de cidade ou bairro. Os destinos cumprem dois papéis:

1. **Busca:** alimentam o seletor "Onde" da home/busca e servem de âncora geográfica
   (lat/lng) para o ranking por distância em `search`.
2. **SEO / conteúdo:** cada destino publicado é uma **página de conteúdo própria**
   (`/destinos/<slug>`) pré-renderizada no build (SSG), com texto, lista de
   estacionamentos próximos, FAQ, mapa e dados estruturados — capturando busca orgânica
   do tipo "estacionamento perto do aeroporto de Guarulhos".

A entidade já existia (catálogo de aeroportos da busca, lido pela Edge Function `search`
e pela home). Esta feature adicionou a camada de **conteúdo/SEO** e o **CRUD de gestão**.

## Modelo de dados

Tabela `public.destination` (singular, convenção do schema). Colunas de catálogo já
existiam; a migration `20260609120000_destination_seo` adicionou o bloco de SEO/conteúdo:

```
destination
├── id uuid pk
├── code            text        — código curto/IATA (GRU, CGH, SDU)
├── name            text        — nome completo ("Aeroporto de Guarulhos")
├── short_name      text|null   — rótulo curto ("Guarulhos") p/ chips e menu
├── type            text        — airport | bus_terminal | city_center | district | custom
├── city, state, country        — localização administrativa (country default "BR")
├── latitude, longitude         — âncora geográfica p/ ranking por distância
├── is_popular      bool        — destaca na home e no topo do menu ("Mais buscados")
├── sort_order      int         — ordenação no menu/listagens
│   ── colunas SEO/conteúdo (migration 20260609120000) ──
├── slug            text unique not null — segmento da URL /destinos/<slug>
├── seo_label       text|null   : rótulo de SEO na ordem de busca ("Aeroporto Curitiba, Afonso Pena (CWB)")
├── meta_title      text|null   : override do <title>/og:title; vazio usa o seo_label
├── meta_description text|null  — meta description / og:description
├── intro           text|null   — corpo da página; parágrafos separados por linha em branco
├── hero_image_url  text|null   — imagem de topo (opcional; ver procedencia-imagens.md)
├── is_published    bool not null default true — controla visibilidade pública/SSG
└── created_at, updated_at, deleted_at
```

**Slug.** Único (`destination_slug_key`). Backfill na migration a partir de `slugify(name)`
com desempate por sufixo `-2`/`-3` em colisões. Um trigger `destination_set_slug_trg`
(BEFORE INSERT) preenche o slug a partir do nome quando vier vazio — assim o `seed.sql`
e inserts manuais sem slug continuam funcionando. Índice `destination_published_idx
(is_published, sort_order)` para o caminho de leitura pública.

### RLS

| Política | Regra |
|---|---|
| `destination_select` | `SELECT USING (true)` — leitura pública (catálogo é informação pública). |
| `destination_admin_write` | `ALL USING/WITH CHECK is_hub_admin()` — só `hub_admin` cria/edita/exclui. |

> `is_published` **não** é filtrado na RLS — a policy de leitura é `true`. A exclusão de
> rascunhos do público é feita na **camada de query** (`.eq("is_published", true)` nos
> fetchers públicos e no `getStaticPaths`), não na RLS. Isso é intencional: o Manager
> (hub_admin) precisa enxergar rascunhos pela mesma policy.

## Rotas e UI

| Rota | Shell / Role | Descrição |
|---|---|---|
| `/destinos` | `ConsumerAppShell` (público) | **Índice** de destinos (`src/routes/destinos.tsx`). Página-hub que lista os destinos publicados (populares + demais), com link interno para cada `/destinos/<slug>` — alvo do breadcrumb e ponto de descoberta para o crawler. SSG via `loader` (`destinosLoader`). |
| `/destinos/:slug` | `ConsumerAppShell` (público) | Página de conteúdo SEO. SSG: `getStaticPaths` busca slugs publicados; `loader` busca o destino por slug+publicado. |
| `/manager/destinations` | `ManagerLayout` / `hub_admin` | Lista + criar/editar/excluir destinos (`DestinationForm`). |

- **Página pública** (`src/routes/destino.tsx`): `<Helmet>` com title/description (fallbacks),
  canonical e og para `<SITE_URL>/destinos/<slug>` (host de `@/lib/site`); três blocos **JSON-LD**
  (`destinationSchema` → `@type: Place`, `breadcrumbSchema`, `faqSchema`); H1
  "Estacionamento <seo_label sem o código>" (ver "Estrutura de palavra-chave" abaixo); `intro` dividido em parágrafos; hero opcional;
  **lista de estacionamentos** via `useSearchResults({ dest: code, … })` (próximos 7 dias,
  ordenado por preço) — o Edge `search` restringe ao destino pelo vínculo
  `location.destination_id` (DAT-04), listando só os lotes **ancorados** àquele destino, não o
  catálogo inteiro; módulo **"Mais bem avaliados em <name>"** (PRD-08.6) — 2ª chamada de busca
  com `sort=rating_desc`/`min_rating`, filtrada por `review_count > 0` (`topRated()`), acima da
  lista geral e oculta sem dados; **FAQ em camadas** (`global + destination`, ADR-002) via
  `useFaqCombined({ destinationId })` — a Edge `get-faq` mescla e deduplica, e o `faqSchema`
  é montado do mesmo conjunto (um único `FAQPage`, respostas idênticas às visíveis); **mapa** do
  Google (Maps Embed API via `GoogleMapEmbed`) centrado em lat/lng, zoom 13 para pegar o entorno
  do aeroporto.

### Busca: destino é escopo (topo), sidebar refina

Modelo tipo Booking/Airbnb: o **destino é o escopo macro** da busca (escolhido no topo, no
combobox), e a **barra lateral refina dentro** do destino escolhido. O catálogo de destinos vive
**só no autocomplete** (`DestinationCombobox`), nunca como lista chapada na sidebar.

- **Busca no header (sticky)** — em páginas de consumer que **não** são a home, o `ConsumerTopbar`
  renderiza o **mesmo `SearchBarPill`** (variant `compact`) no centro, **persistente no scroll**
  (header `sticky`). Ele é semeado com o escopo da URL (`initialDest`/`initialFrom`/`initialTo`/
  `initialVehicle`; `key` força re-seed quando o escopo muda) e usa `preserveParams`, então re-buscar
  **mantém os filtros já aplicados** (estacionamento, comodidades, ordenação, categoria, distância) e só
  sobrescreve o escopo — lógica pura testada em `SearchBarPill.logic.ts` (`buildSearchParams`). Em
  mobile, o header mostra uma pill compacta que leva pra busca grande na home. Na home, a barra é o
  hero (`preserveParams` off, busca do zero); não há barra duplicada no corpo da `/search`. É a
  única forma de trocar destino — não há combobox de destino na sidebar.
- **Sidebar (`SearchFilters.tsx`)** — só refinamentos dentro do destino: **estacionamento** (faceta),
  **distância do destino**, **comodidades**, **categoria** (pills). **Não** há filtro de destino na
  sidebar.
- **Estacionamento** — vem da faceta `facets.operators` (estacionamentos que de fato têm lote no resultado
  atual, com contagem). Antes listava **todas** as empresas ativas globalmente, então escolher uma
  estacionamento sem lote no destino zerava a busca; agora só aparece quem tem resultado. A seção só
  renderiza com 2+ estacionamentos.
- **`ResultsHeader`** vira só resumo (H1 "N vagas em <destino>" + datas/duração + ordenação) — sem
  editar busca (quem edita é o `SearchBarPill`). O `Hero` da home também semeia o pill com os params
  da URL, então qualquer link pra `/?dest=…&from=…&to=…` chega preenchido.

**Facetas (Edge `search`):** cada eixo é agregado considerando os demais filtros, mas **não a si
mesmo** (`facets.ts` · `aggregate*`/`filterBy*`), pra lista não colapsar ao selecionar. Estacionamento e
destino deixam de ser filtrados antes da precificação e recortam o resultado só no fim (passo
10b/10c de `supabase/functions/search/index.ts`). A faceta/param `destinations` (multi) continua
disponível na Edge (capacidade de backend / Public API), mas o front de consumidor não usa —
busca é escopada a **um** destino via `dest`.

**Ícones de tipo de destino:** registro central em `src/lib/destination-types.ts`
(`destinationTypeMeta` → `{ label, icon }` por tipo; `destinationTypeIcon`/`destinationTypeLabel`
com fallback `MapPin`). Fonte única usada pelo `DestinationCombobox` (autocomplete + header) — ao
adicionar um tipo novo ao enum `destination.type`, atualize esse mapa.

### FAQ por destino (GEO-07 · ADR-002)

A FAQ é resolvida por **escopo** e mesclada na renderização — **nunca duplicada**:

- **`global`** — vale pro hub inteiro (cancelamento, PIX, como reservar). Escrita uma vez,
  referenciada em toda página.
- **`destination`** — específica do aeroporto (traslado, voo atrasado, coberto/descoberto, valet
  vs self-park, segurança, gabarito). Camada adicionada por GEO-07.
- **`location`** — exceção da unidade, só quando o lote diverge do padrão do destino.

**Render:** página de destino = `global + destination`; detalhe da unidade
(`src/routes/listing.tsx`) = `global + destination + location` (+ `auto`), agrupado por
`FaqList`/`FaqList.logic`. A Edge `get-faq` resolve o `destination` da `location` via
`location.destination_id`, deduplica por pergunta mantendo a camada mais específica
(`location > destination > global`) e ordena por categoria → `sort_order`.

**Schema:** enum `faq_scope` inclui `destination`; `faq.destination_id` (FK → `destination`, nullable)
com `CHECK` de consistência por escopo. RLS: leitura pública de FAQ publicada; escrita de
`destination` é do `hub_admin`. Migration `20260621000000_faq_destination_scope.sql`.

**Páginas por pergunta (ago/2026):** toda FAQ `global`/`destination` publicada tem URL própria em
**`/faq/<slug>`** (answer-first), pré-renderizada no build com `FAQPage` + `BreadcrumbList` no HTML.
A estrutura da página segue o padrão de mercado e vai além: **palavra-chave de tráfego de
aeroporto no title e no primeiro parágrafo** ("estacionamento aeroporto guarulhos", helpers em
`faqPagina.logic.ts`), resposta rápida, `body_md` opcional, seção **"Quanto custa estacionar"**
com a tabela 1/7/15/30 diárias do índice de preços (dado do motor, o mesmo de `/precos/<slug>`),
"Como reservar com a Movepark", checklist do que conferir e **dois CTAs** (reservar no destino +
comparar preços). **Coerência pós-resposta (ago/2026):** aeroporto **sem parceiro precificado**
não promete reserva pela Movepark depois da resposta rápida: a intro não anuncia "preços logo
abaixo", o fechamento vira "Como escolher o estacionamento no <aeroporto>" (cotar direto, com a
página do destino como mapa da região), o checklist ganha variante sem vitrine e os CTAs viram
"Ver estacionamentos" + "Comparar preços em outros aeroportos" (`/precos/<slug>` não existe sem
unidade precificada). A mesma regra vale no gêmeo Markdown, e as respostas `destination` desses
aeroportos falam "confirme com o estacionamento" em vez de apontar pra página de oferta.
**Contexto por pergunta (ago/2026):** os blocos de preço do motor, "Como reservar/escolher" e o
checklist só renderizam em página de **categoria `pagamentos`** (onde preço é o assunto); nas
demais perguntas, quem sustenta a página depois da resposta rápida é o **`body_md` específico do
tema**. Todas as perguntas têm corpo: as 6 base de cada aeroporto (traslado, voo atrasado,
coberta/descoberta, valet, segurança, gabarito) com H2 de palavra-chave e fato real da praça
(nomes de lotes, preços coberta vs descoberta, tipo do oficial) mais links internos entre as
perguntas do mesmo aeroporto, e as 8 globais com o detalhe do produto (passo a passo, tolerâncias,
PIX). A intro tem três fechos, sempre batendo com o que a página renderiza: "preços e o passo a
passo" (pagamentos com parceiro), "o comparativo da região" (pagamentos sem parceiro) e "os
detalhes" (demais). A página do lote mapeado (`/estacionamentos/*`) mostra o FAQ do **aeroporto**
(escopo `destination`, nunca global: a global fala de reserva pela Movepark, que o lote não
oferece), com o mesmo `FAQPage` espelhando o visível. O `slug` é preenchido
por trigger no insert (`faq_slug_autofill`; FAQ de destino ganha o nome do aeroporto no slug) e é
**contrato de URL**: não muda quando a pergunta é editada. Migrations
`20260814145144_faq_slug_pages.sql` + `20260814145303_faq_slug_destination_suffix.sql`. O hub
`/faq` lista globais por categoria e uma seção por destino, com `ItemList` das páginas; o FAQ das
três superfícies sai no HTML do build (loaders SSG) e cada pergunta tem versão Markdown no mesmo
endereço via `Accept: text/markdown` (`scripts/generate-geo-artifacts.mjs`).

**Admin:** o **admin central de FAQ** (`/manager/faq`) é a fonte da `global` e lista todos os
escopos (filtro de escopo). A aba **FAQ** do admin do destino (`DestinationFaqDialog`) edita só as
`destination` daquele aeroporto e mostra a `global` como referência somente-leitura.

**Cobertura de conteúdo (ago/2026):** os **22 aeroportos** do catálogo têm pack `destination`
completo de **8 perguntas**: as 6 do padrão (traslado, voo atrasado, coberto/descoberto, valet vs
self-park, segurança, gabarito) mais duas de preço, **"Quanto custa estacionar no <aeroporto>?"**
(comparativo em tabela Markdown no `body_md`, com os principais estacionamentos da região, o
parceiro Movepark destacado em negrito e preço real do motor; concorrentes com valor público
pesquisado em ago/2026 e "Sob consulta" quando o lote não publica tabela) e **"Qual o
estacionamento mais barato perto do <aeroporto>?"**. Nos aeroportos sem parceiro, o comparativo
fecha com CTA de `/seja-parceiro`; nos com parceiro, com links pra `/precos/<slug>` e
`/destinos/<slug>`. O conteúdo mora no banco (admin de FAQ é a fonte); preço de concorrente é
datado no texto ("consultados em agosto de 2026") para não virar promessa congelada.
- **Índice** (`src/routes/destinos.tsx`): `<Helmet>` com title/description próprios,
  canonical/og para `<SITE_URL>/destinos` e dois blocos **JSON-LD**
  (`breadcrumbSchema` Início→Destinos e `itemListSchema` com a coleção de destinos); H1
  "Destinos atendidos pela Movepark"; grade de cards (populares + demais) linkando cada
  `/destinos/<slug>`. Existe para que o breadcrumb das páginas de detalhe aponte para uma
  URL real (não 404) e para dar ao crawler uma página de descoberta dos destinos.
- **Header do consumer** (`ConsumerTopbar`): dropdown **"Destinos"** com item topo
  "Ver todos os destinos" (→ `/destinos`) e submenus — `is_popular` sob "Mais buscados", o
  resto sob "Outros destinos". Some no mobile; escondido se não houver destinos.
- **Manager** (`src/routes/manager/destinations.tsx` + `DestinationForm`): tabela com
  status (Publicado/Rascunho), popular, ordem e link para a página pública; form com
  slug auto-derivado do nome, seletor de tipo, flags `is_popular`/`is_published` e o bloco
  de SEO (meta_title, meta_description, intro). O **hero** usa `ImageUploadField`
  (`@/components/shared/ImageUpload`) → `uploadDestinationImage(code, "hero", file)` sobe em
  `assets-public/destinations/<code>/…` (bucket OPS-05) e grava a URL em `hero_image_url`;
  também aceita colar URL. O envio fica travado até o `code` estar preenchido (define a pasta).
  Ver [storage-buckets.md](./storage-buckets.md).

## Acesso a dados

- `src/features/destinations/api.ts` — TanStack Query:
  - **público:** `useDestinationBySlug(slug)` (slug + `is_published`, `maybeSingle`).
  - **admin:** `useAdminDestinations()` (todos, por `sort_order`), `useCreateDestination`,
    `useUpdateDestination`, `useDeleteDestination` (soft via mutations; invalidam a key raiz).
- `src/features/search/api.ts` — `useDestinations()`/`usePopularDestinations()` passam a
  selecionar `slug` e filtrar `is_published = true` (alimentam home, busca e o menu do header).

## SSG / build

As páginas `/destinos/*` e o índice `/destinos` são **pré-renderizados no build**
(`vite-react-ssg`). Ao publicar/despublicar um destino, o efeito na malha de páginas
estáticas só aparece no **próximo build/deploy** — não é dinâmico em runtime.
`getStaticPaths` (`fetchAllDestinationPaths` em `routes.tsx`) só emite slugs com
`is_published = true`.

**Sitemap** (`vite.config.ts`): além das listagens `/p/...`, `getDestinationRoutes()`
adiciona `/destinos` e uma URL por destino publicado às `dynamicRoutes` do
`vite-plugin-sitemap` — sem isso o Google não descobre as páginas de destino pelo
`sitemap.xml`.

## Testes

| Camada | Arquivo | Cobre |
|---|---|---|
| Unitário (Vitest) | `src/lib/jsonld.test.ts` | `destinationSchema`: `@type: Place`, URL canônica `/destinos/<slug>`, address/geo, coalescing de `state`/`meta_description` nulos; `itemListSchema`: `@type: ItemList`, posições a partir de 1. |
| Componente (Vitest) | `src/routes/destinos.test.tsx` | Índice `/destinos`: H1, separação populares/outros e links internos para cada `/destinos/<slug>`; estado vazio sem destinos. |
| Unitário (Vitest) | `src/lib/destination-types.test.ts` | Registro central de tipos: ícone/label por tipo do enum e fallback (`MapPin`/code) para tipo desconhecido/nulo. |
| Componente (Vitest) | `src/features/search/SearchFilters.test.tsx` | Sidebar de busca: estacionamento vem da faceta (não global) com contagem, some com ≤1 opção, toggle dispara callback; sem seção de destino (destino é escopo, fica no header). |
| Edge (deno test) | `supabase/functions/search/facets.test.ts` | `aggregate*`/`filterBy*`: contagem, ordenação, descarte de destino nulo e independência de eixo (estacionamento reflete destino escolhido). |
| Banco / RLS (pgTAP) | `supabase/tests/destination.test.sql` | Leitura pública (anon lê publicado); escrita bloqueada para anon (42501) e customer (UPDATE filtrado pelo USING); `hub_admin` insere/edita. |

Ambos rodam no CI (`quality` → `test:unit`; `db` → `supabase test db` auto-descobre o
`*.test.sql`). Mudança em regra de destino → atualize esta spec no mesmo PR.

## Integração com o MCP (`MCP_Movepark_Hub`)

O servidor MCP da Movepark (hospedado no n8n) expõe ferramentas de leitura do catálogo
(`list_companies`, `get_locations`, `get_parking_types`, `get_faq`, `simulate_price`).
Com a entidade de destinos virando conteúdo de primeira classe, o MCP deve ganhar:

- **`list_destinations`** — lista destinos publicados (filtros opcionais por `type`/`is_popular`),
  retornando `code, name, short_name, slug, city, state, type, latitude, longitude`.
- **`get_destination`** — detalhe por `slug` ou `code` (inclui `intro`, `meta_*`, geo) +,
  opcionalmente, os estacionamentos próximos (reusando o `search`).

Fonte de verdade: tabela `public.destination` com `deleted_at is null and is_published = true`.

### SQL pronto para o workflow n8n (turnkey)

O MCP é um workflow n8n com um nó por tool (Postgres/Supabase → Respond). Para adicionar
as duas tools, replique o padrão das existentes (`list_companies` etc.) com estes SELECTs:

```sql
-- list_destinations  (params opcionais: type text, only_popular bool)
select code, name, short_name, slug, type, city, state, country,
       latitude, longitude, is_popular, sort_order
from public.destination
where deleted_at is null
  and is_published = true
  and ($1::text is null or type = $1)         -- type
  and ($2::bool  is null or is_popular = $2)  -- only_popular
order by is_popular desc, sort_order, name;

-- get_destination  (param: identifier text = slug OU code)
select code, name, short_name, slug, type, city, state, country,
       latitude, longitude, is_popular, sort_order,
       meta_title, meta_description, intro, hero_image_url
from public.destination
where deleted_at is null
  and is_published = true
  and (slug = $1 or code = $1)                -- identifier
limit 1;
```

> Ambas só expõem destinos publicados (`is_published = true`) — coerente com a página
> pública e o `getStaticPaths`. Para os estacionamentos próximos em `get_destination`,
> encadeie a Edge Function `search` passando `dest = code` (mesmo caminho da página).

## Estrutura de palavra-chave (title, H1, H2)

Medido no Search Console em 13/08/2026 (propriedade `sc-domain:movepark.co`, 3 meses,
4.260 cliques e 521.377 impressões):

| Padrão da consulta | Cliques | Impressões |
|---|---|---|
| `estacionamento aeroporto <X>` (colado) | 647 | 50.402 |
| `estacionamento <prep> aeroporto <X>` | 177 | 14.061 |
| consulta contendo "aeroporto" | 998 (40,6%) | 97.501 |
| "estacionamento" no singular | 1.480 (60,2%) | 127.017 |
| "estacionamentos" no plural | 71 (2,9%) | 5.473 |
| marca de parceiro (`virapark`, `aeropark`, `congonhas park`…) | 785 | 114.327 |

Daí as três regras, implementadas em [`src/lib/seo.ts`](../../src/lib/seo.ts) e travadas em
`src/lib/seo.test.ts`:

1. **Sem preposição entre "Estacionamento" e o lugar.** O bigrama colado vale 3,7x mais
   clique que a forma com preposição. Singular, nunca plural.
2. **A palavra "aeroporto" entra no rótulo**, porque ela aparece em 40,6% dos cliques e o
   H1 antigo ("Estacionamento em Afonso Pena") não a tinha.
3. **A segunda forma de chamar o aeroporto entra separada por vírgula**, e só quando tem
   volume: pelo menos 15% dos cliques do destino e no mínimo 50 cliques no período. Isso
   deu Afonso Pena (108 cliques em CWB), Campinas (109 em VCP) e Belo Horizonte (56 em CNF).

| Elemento | Forma | Exemplo (CWB) |
|---|---|---|
| `<title>` | `Estacionamento {seo_label} \| Movepark` | Estacionamento Aeroporto Curitiba, Afonso Pena (CWB) \| Movepark |
| H1 | `Estacionamento {seo_label sem código}` | Estacionamento Aeroporto Curitiba, Afonso Pena |
| H2 da lista | `Estacionamentos {primeira forma + código}` | Estacionamentos Aeroporto Curitiba (CWB) |
| H2 do traslado | `Traslado até o {primeira forma}` | Traslado até o Aeroporto Curitiba |
| H2 do mapa | `Onde fica o {primeira forma}` | Onde fica o Aeroporto Curitiba |
| H2 da FAQ | `Perguntas frequentes: estacionamento {primeira forma}` | Perguntas frequentes: estacionamento Aeroporto Curitiba |

Os H2 variam a forma de propósito. Repetir o bigrama exato em título, H1 e todos os H2 da
mesma página é sinal de spam, não de relevância.

**Destino que não é aeroporto** (`type != 'airport'`) não recebe a palavra "aeroporto". O
artigo do H2 vem do tipo (`bus_terminal` é o único feminino do catálogo), e não de um texto
genérico: até 29/08/2026 o traslado e o mapa caíam em "Como funciona o traslado" e
"Localização" só para não escrever "Traslado até o Rodoviária Tietê", e a página perdia a
palavra-chave em dois cabeçalhos. Agora sai "Traslado até a Rodoviária Tietê" e "Onde fica a
Rodoviária Tietê". Tipo novo entra na função `artigo` de [`src/lib/seo.ts`](../../src/lib/seo.ts)
junto com o artigo dele. O Tietê também trocou de rótulo: é buscado como "rodoviária tietê"
(2.842 impressões somadas), não como "terminal rodoviário".

### A intro abre pela consulta que a página responde

As 26 intros abriam com um parágrafo enciclopédico sobre o aeroporto ("O Aeroporto
Internacional de Viracopos, o VCP, fica em Campinas...") e **nenhuma citava "estacionamento"
nos primeiros 200 caracteres**. Título, H1 e H2 já falavam a palavra-chave; o corpo respondia
outra pergunta, e o primeiro parágrafo é onde o leitor e o extrator de IA decidem do que a
página trata.

Desde 29/08/2026 (migration `20261105090000`) toda intro tem:

1. **Abertura com a palavra-chave na primeira frase**, dizendo o que a página entrega: preço
   da diária, distância até o terminal e tipo de vaga.
2. **O miolo factual do aeroporto intacto**, que é o que sustenta a página depois da abertura
   e o que responde "onde fica" para quem pergunta a uma IA.
3. **Fecho com o termo no plural** ("os estacionamentos Aeroporto Viracopos da lista abaixo"),
   no lugar do "Nesta página você conhece melhor o aeroporto" que não dizia nada.

A abertura **não promete condição de transação** (ADR-009): ela fala do que a página tem, não
do que a reserva garante, porque na mesma lista convivem unidade que fecha no Hub e lote que
nem vende reserva online.

Medido no `dist` depois da mudança: Viracopos com 2.053 palavras e a frase exata em 6
posições (H1, H2 da lista, nome dos cards, fecho da intro e H2 da FAQ), densidade de 0,58%;
Guarulhos em 0,94%.

**Página da unidade** (`/p/...`) segue a mesma fonte, com a marca na frente:

| Elemento | Forma | Exemplo |
|---|---|---|
| `<title>` | `{Empresa}: Estacionamento {primeira forma}, {tipo de vaga} \| Movepark` | Abbapark: Estacionamento Aeroporto Curitiba, Vaga Coberta \| Movepark |
| H1 | `{Empresa} · {tipo de vaga} · {primeira forma}` | Abbapark · Vaga Coberta · Aeroporto Curitiba |

O tipo de vaga no H1 é o que faz as três páginas da mesma unidade (`covered`, `premium`,
`uncovered`) deixarem de ter cabeçalho idêntico. Elas continuam indexáveis, cada uma com
canonical própria, e por isso precisam de conteúdo de fato diferente (preço, capacidade e
regras do tipo). Enquanto isso não existir, elas seguem competindo entre si.

Migration: `20261019090000_destination_seo_label.sql`.

## A lista de estacionamentos no HTML do build

Medido em 13/08/2026: `dist/destinos/aeroporto-afonso-pena.html` saía com **zero** ocorrências
de `/p/`, nenhum nome de unidade, nenhum preço e 41 skeletons. A lista vinha de
`useSearchResults`, que é fetch no cliente. A página que disputa "estacionamento aeroporto
curitiba" (12.321 impressões no trimestre) chegava ao crawler sem oferta e sem um único link
interno para as unidades. Os lotes mapeados, esses já saíam, porque o `destinoLoader` já os
buscava.

O corte que resolve é entre **fato da unidade** e **o que depende de data**:

| Sai no HTML do build | Continua vindo da busca no cliente |
|---|---|
| a unidade existe naquele destino | vaga restante |
| link para `/p/...`, nome, tipo de vaga | esgotado |
| endereço, distância, terminal mais próximo | escassez ("últimas vagas") |
| nota e número de avaliações | total da janela escolhida |
| preço "a partir de" e estadia mínima | sinal de alta demanda |

A disponibilidade nasce **neutra** na semente. Afirmar "resta 1 vaga" num HTML congelado vira
mentira na hora seguinte, e ADR-009 não permite renderizar promessa que a unidade não
sustenta.

> **O `ItemList` deixou de ser só nome e URL em 17/08/2026.** Enquanto a página não mostrava
> preço, afirmar preço no JSON-LD descrevia algo invisível, e é isso que o Google trata como
> spam. Com a tabela de preços saindo no HTML do build (seção abaixo), o schema passou a
> espelhá-la: `Product` + `AggregateOffer` por vaga com preço na matriz, `ParkingFacility` seco
> por lote mapeado. O que continua fora é `availability`: `InStock` é promessa de vaga
> garantida, e em `checkout_mode = external` quem controla o estoque é o parceiro (ADR-009).
> A **lista** sai da vitrine, não da matriz, para o schema seguir descrevendo a tela quando o
> motor não responde no build; nesse caso o item fica sem `offers`, em vez de chutar preço.
>
> **Em 17/09/2026 o invólucro `ItemList` saiu, e ficou o array de nós.** O teste de resultados
> ricos lia a lista como tentativa de **carrossel**, que só existe para Course, Movie, Recipe e
> Restaurant, e a página aparecia com "Carousels: 1 invalid item" mesmo com os `Product`
> válidos ao lado. Junto saiu a duplicata: o card é por VAGA e a ficha é do LOTE, então
> Guarulhos publicava 19 itens para 15 fichas; as vagas do mesmo lote viram um nó só, com a
> faixa cobrindo as duas tabelas, e o `guaranteedSpot` só sobrevive se valer para todas. A
> oferta passou a carregar `validFrom` e `priceValidUntil` (90 dias), como as páginas de preço.
> Ver [indice-precos.md](./indice-precos.md).
>
> **Em 19/12/2026 a faixa do `AggregateOffer` da página de aeroporto passou a ser a diária.**
> `lowPrice` e `highPrice` saíam como totais de janelas diferentes (7 e 30 diárias no mesmo
> par), e quem lia só o JSON-LD tomava os dois como a mesma unidade. Com `porDuracao`, a
> faixa é a menor e a maior diária, e `priceSpecification` (`UnitPriceSpecification` +
> `eligibleQuantity`) diz em quantos dias cada uma vale. Sem `porDuracao`, a faixa continua
> sendo o menor e o maior total. A página `/precos` não mudou: lá a faixa segue o total, com
> a escada ao lado.
>
> **No mesmo dia o `dateModified` do aeroporto passou a ser a data do retrato.** É a mais
> recente entre a conferência do build, a tabela do parceiro, a pesquisa de lote mapeado e
> a edição do destino. A página mostra a mesma data em "Atualizado em". Sem nenhum desses
> fatos, o campo sai: carimbar o dia do relógio sem dado seria frescor inventado. Os outros
> tipos de destino seguem com a data da tabela de parceiro.

Implementação: `fetchDestinationUnits` em [`src/features/destinations/api.ts`](../../src/features/destinations/api.ts)
(duas leituras: `location_parking_type` com a tabela de preço aninhada, e a RPC
`locations_proximity` para distância, que é PostGIS por ADR-001), mapeada por
[`units.logic.ts`](../../src/features/destinations/units.logic.ts) e semeada no `destinoLoader`.

Três armadilhas que custaram tempo e estão travadas em teste:

1. **Não existe FK direta de `location_parking_type` para `parking_type`.** O caminho passa por
   `company_parking_type`; embutir direto devolve `PGRST200`.
2. **`pricing_rule` tem duas FKs para `location_parking_type`** (a própria e `surcharge_source_id`),
   então o hint `!location_parking_type_id` é obrigatório.
3. **`defaultWindow()` roda no build.** Se `from`/`to` entrarem no href do card, todo link
   publicado aponta para um D+7 do dia do deploy e envelhece até o build seguinte. A janela só
   entra depois que a busca do cliente responde.

**Destino sem unidade vendável** (Recife, Navegantes, Confins) passa a sair com a frase
"Ainda não temos reserva online em ...". Antes ia com 41 skeletons, o que não diz nada a
ninguém. O loader já sabe no build que ali não há reserva online, então o HTML pode dizer.

**Fica de fora da semente** quem usa estratégia de preço que o `calcFromPrice` não cobre
(`tiered_progressive`, `surcharge`, `monthly_remainder`): somar faixas fora do motor viraria
preço errado no card. Hoje são 3 regras no banco. Essas unidades continuam aparecendo pela
busca no cliente, só não estão no HTML estático.

## Quanto custa e distância no HTML do build (17/08/2026)

Auditoria de 17/08/2026 comparando `/destinos/aeroporto-de-viracopos` com a página
equivalente de um comparador concorrente (`xpark.ai/aeroportos/estacionamento-aeroporto-viracopos`):

| | Movepark (antes) | Concorrente |
|---|---|---|
| Palavras visíveis | 1.249 | 2.319 |
| Tabelas `<table>` | **0** | 2 |
| Onde estava o preço | dentro de uma resposta de accordion | duas tabelas comparativas |
| Distância por unidade | só nos lotes mapeados | tabela própria |
| Procedência do número | ausente | fonte e data por linha |
| Links internos no build | 45, **menos os 6 de cross-link** | 15 |

A consulta que a página disputa ("estacionamento aeroporto X") é consulta de **preço**, e a
página respondia em prosa. Quem compara em tabela, com número e data, é citado por LLM; quem
descreve não é.

O que passou a sair no HTML pré-renderizado:

1. **Tabela de preços** (`DestinationPriceTable`), a matriz 1/7/15/30 diárias por vaga de
   parceiro, com total, valor por diária, balcão riscado, economia em % e a marcação de menor
   preço por coluna. Antecedida da resposta rápida (menor preço por duração) e da frase de
   permanência, que mede no dado real quanto a diária cai da estadia curta para a longa.
2. **Ranking de distância** (`DestinationProximity`), parceiro e lote mapeado na mesma régua,
   ordenados pela distância **medida com PostGIS** (ADR-001). O concorrente digita a distância
   à mão e erra: para a mesma unidade em Viracopos ele publica 4,5 km onde a nossa geodésica
   mede 1,3 km. Só entra quem tem medida.
3. **Meta description com número**, derivada do dado (`destinationMetaDescription`). A antiga
   não trazia um único valor ("Compare preços e reserve a sua vaga"). `meta_description`
   escrita à mão no banco continua mandando.
4. **Cross-link entre destinos**, que dependia de `usePublishedDestinations` (hook de cliente)
   e por isso **não existia** no HTML do build. Eram 6 links internos por página que nenhum
   crawler via. Passou para o `destinoLoader`; o hook segue cobrindo a navegação no cliente.
5. **Cobertura de mercado no ranking de distância (28/09/2026).** A mesma lista do item 2
   ganhou três coisas que faltavam para comparar o mercado inteiro, não só a distância:
   - **Diária de referência por linha** (`ProximityRow.dailyFrom`): a de 1 dia do motor no
     parceiro, a pesquisada (`researched_daily_brl`) no lote mapeado (ADR-010). `null` quando
     não dá para saber — nunca um chute.
   - **Nota do Google no parceiro também**, não só no mapeado. Vem do mesmo card da vitrine
     (fresco, fato da unidade), **nunca** a avaliação própria da Movepark
     (`location.review_avg`, gateada por `caps.reviews`/`checkout_mode`): misturar as duas
     inflaria a nota do parceiro externo com um histórico que pode não valer mais para ele —
     o mesmo raciocínio decidido para a ficha em 28/09/2026 (ver `avaliacoes-google.md` §7).
   - **Dois selos de mercado** (`marketSuperlatives`, `destinoPrices.logic.ts`): "Menor diária
     da região" e "Melhor avaliação da região", calculados sobre TODOS os lotes da lista
     (parceiro e mapeado juntos, sem favorecer o parceiro na conta — só no visual, ver abaixo).
     Empate fica com quem está mais perto, porque a lista já vem ordenada por distância.
   - **Destaque visual do parceiro**: fundo tênue na linha inteira e o selo virou "Parceiro
     Movepark · Reserva online". A ORDEM continua 100% por distância medida — um mapeado mais
     perto segue aparecendo acima do parceiro. Reordenar pra empurrar o parceiro pra cima
     seria mentir sobre o mapa, e a régua de distância é precisamente o que diferencia esta
     lista do concorrente (item 2 acima). O destaque é decoração, não reordenação.

**Os números não podem divergir de `/precos/<slug>`.** `buildDestinoPrices` compõe em cima de
`buildMatrix` e `destinationSummary` do índice de preços, sem reimplementar conta nenhuma
(`src/features/destinations/destinoPrices.logic.ts`). O layout das duas páginas difere de
propósito; a aritmética é a mesma função. A auditoria do concorrente mostra por que isso
importa: na mesma página dele, a tabela dizia R$ 25,00/dia para o estacionamento oficial e a
FAQ dizia R$ 75,00/dia, e a data de coleta aparecia como "junho" em três lugares e "julho" em
outros dois.

**Procedência.** A nota sob a tabela carimba "conferido no motor de reservas em <data>" a
partir de `generatedAt` (carimbo do loader) e a tabela de parceiro mais recente a partir de
`price_updated_at`, com link para `/metodologia`. A frase **não** promete "o valor cobrado no
checkout": em unidade com `checkout_mode = external` quem cobra é o parceiro, e prometer o
checkout da Movepark ali seria promessa de transação sem capacidade (ADR-009). Há teste que
falha se essa frase reaparecer.

**Custo no build.** O `destinoLoader` chama `fetchPriceIndex()`, que é single-flight com cache
de 5 minutos: os 27 destinos compartilham **uma** chamada da RPC. Sem isso seriam 27
simultâneas, e o papel `anon` derruba a query por statement timeout.

**Gêmeo Markdown.** `scripts/generate-geo-artifacts.mjs` passou a emitir a mesma matriz por
operadora (antes só o "a partir de" por duração) e a lista de distância, com a linha de
procedência e o link de metodologia. Os lotes mapeados entram via `destination_prospect_cards`,
em blocos de 6 pelo mesmo motivo de timeout.

| Camada | Arquivo | O que trava |
|---|---|---|
| Unitário (Vitest) | `src/features/destinations/destinoPrices.logic.test.ts` | queda por permanência (inclusive o caso "sem desconto", que tem que calar), paridade do resumo com `destinationSummary`, meta description com número e corte em 160 sem quebrar palavra, ranking de distância (ordem, dedupe por location, lote sem medida no fim da lista, endereço e nota que a lista absorveu do card) |
| Componente (Vitest) | `src/routes/destino.test.tsx` | a `<table>` existe com o cabeçalho do período ativo e os demais escondidos por classe (não desmontados), total, valor por diária, balcão e economia; a frase de permanência; a nota de procedência com as duas datas e sem "cobrado no checkout"; a seção some sem parceiro precificado; o ranking de distância na ordem certa; a meta description com número; `AggregateOffer` presente com matriz e ausente sem, e `InStock` nunca emitido em checkout externo |

---

## Redesenho da página (19/08/2026)

Implementa o desenho `Página de destino Movepark.dc.html` do Claude Design (projeto
`51065888-8930-4272-950c-7612f726c3dc`). Mudou o **desenho e o inventário de seções**; o
motor de preço, a Edge de busca, a FAQ em camadas e o JSON-LD continuam iguais.

A página trocou de faixa: era **página de conteúdo** (cabeçalho branco, `max-w-5xl`, foto no
meio do texto) e virou **hero de marketing**, na tabela da skill `harmonizar-paginas`. A
justificativa é a mesma da `/sobre` e da `/como-funciona`: quem abre `/destinos/<slug>` está
decidindo **onde deixar o carro**, e a foto do aeroporto é o que responde "é aqui mesmo?" antes
de qualquer parágrafo. Com o cabeçalho branco a página abria com um h1 solto e a foto só
aparecia depois de rolar.

| Antes | Agora |
|---|---|
| Cabeçalho branco, container 1024, foto abaixo do texto | Hero sangrado com a foto, trilha e h1 em branco sobre ela, container 1280 |
| Preço "a partir de" em uma linha de texto | Cartão flutuante no hero, com o "a partir de" e o CTA para a vitrine (`#parceiros`) |
| Intro corrida | Intro em duas colunas, com a ficha do destino (terminais, quantos parceiros, quantos mapeados, distância mais curta, diária a partir de) |
| Bloco "Mais bem avaliados" + vitrine | Vitrine única |
| Cards de lote mapeado + lista de distância | Lista de distância única, com selo por linha |
| Tabela de preço com 4 colunas de duração | Seletor de período + duas colunas (total e por diária) |
| Seções empilhadas no mesmo fundo | Faixas alternadas (`bg-surface-soft`) em preço, traslado e FAQ |

Três decisões que valem além do layout:

1. **"Mais bem avaliados" saiu.** Ele repetia de 1 a 4 cards da vitrine logo abaixo, e a nota
   já aparece dentro de cada `ResultCard`. Em catálogo pequeno (GRU tem 2 parceiros e 6 vagas)
   os dois blocos mostravam praticamente o mesmo conjunto. `pickTopRated` e a segunda chamada
   da Edge `search` (`sort=rating_desc`) saíram junto, o que é também uma requisição a menos
   por página.
2. **Lote mapeado aparece uma vez só**, na lista de distância. Ver a atualização de 19/08/2026
   em [`lote-mapeado-vitrine.md`](lote-mapeado-vitrine.md).
3. **O seletor de período não desmonta os outros períodos.** Eles ficam no DOM com a classe
   `hidden`, pelo mesmo motivo da `/precos`: a página é pré-renderizada num período só, e
   desmontar os demais tiraria a maior parte dos preços do HTML que buscador e crawler de IA
   leem. É **classe**, não o atributo `hidden`, porque o atributo perde para o
   `tablet:table-cell` que o layout responsivo aplica dentro de media query.

**O que o loader passou a trazer:** `destination_point` (os terminais, para a ficha) e o
"a partir de" de cada destino irmão, calculado por `destinationFromPrice` sobre o índice de
preço que o loader **já** buscava. Nenhuma chamada nova ao banco por página.

**Traslado.** O bloco só renderiza onde existe parceiro. Em destino que a Movepark ainda está
mapeando ele descreveria um serviço que a página não entrega, e "você deixa o carro no
estacionamento parceiro" não teria parceiro para apontar. Onde entra, descreve o modelo sem
prometer preço nem inclusão na diária, porque isso varia por unidade (ADR-009). A abertura do
bloco fala de "quem oferece traslado", não dos parceiros no plural: traslado é comodidade de
cada unidade.

**Rolagem suave.** O CTA do hero e o atalho do estado vazio são âncoras na própria página. O
`scroll-behavior: smooth` entrou em `src/index.css`, dentro de
`@media (prefers-reduced-motion: no-preference)`, e vale para o site inteiro.

## As perguntas do aeroporto viram seção (08/09/2026)

Auditoria contra os dois concorrentes na praça de Viracopos, medida no HTML publicado:

| | Movepark (antes) | xpark | Bandeira Park |
|---|---|---|---|
| Perguntas como cabeçalho com prosa | 0 seções (só accordion) | 7 | **10** |
| Tamanho médio da resposta do destino | ~290 caracteres | seção inteira | seção inteira |
| Palavras visíveis | 2.334 | 2.570 | 2.620 |
| Schema | Airport, Breadcrumb, Product+AggregateOffer, FAQPage | Airport, Breadcrumb, FAQPage, ItemList | só Organization |
| `llms.txt` | 5,9 KB, 9 seções | 16 KB, 16 seções (por aeroporto) | 9,1 KB |

Recuperação em LLM é por **passagem**, e a passagem mais citável é a que tem a pergunta do
usuário no cabeçalho e o argumento inteiro embaixo. Tínhamos a pergunta certa e o texto curto
demais, preso num accordion.

### O corte é por escopo, sem coluna nova

`keyQuestions.logic.ts` divide o que a Edge `get-faq` devolve:

- **`destination` vira seção** (`DestinationKeyQuestions`): `<h2>` com a pergunta literal, a
  `answer` visível como parágrafo de abertura e o `body_md` aberto embaixo.
- **`global` fica no accordion**, sob "Perguntas gerais sobre reservar pela Movepark". São as
  de plataforma (como reservo, prazo do PIX, cancelamento), que se repetem em toda página.

As duas listas são **disjuntas**: sem isso a mesma pergunta sairia duas vezes na página e duas
vezes no `FAQPage`. Isso cai no modelo de camadas do ADR-002 sem migration e sem uma segunda
régua editorial para alguém manter.

**A `answer` continua sendo o que o `FAQPage` afirma, e continua visível palavra por palavra**
(ADR-002). O `body_md` é aprofundamento embaixo dela, nunca substituto. Há teste que falha se a
seção deixar de renderizar a `answer`.

### Duas armadilhas que custaram tempo

1. **A Edge `get-faq` não devolvia `body_md`.** Sem ele a seção tinha o mesmo texto curto do
   accordion, e a mudança não valeria nada. O campo entrou no select e no `FaqCombinedItem`.
2. **Rebaixar o cabeçalho no Markdown não funciona.** `normalizaTitulos`, em
   `markdown.logic.ts`, existe para subir a hierarquia quando o corpo não tem nenhum `h2`, e
   desfazia o rebaixamento na hora. O ajuste tem que ser depois do parse, e por isso o
   `PostBody` ganhou `minHeadingLevel`. Com `3`, o `##` do corpo vira `h3` e o `###` vira `h4`,
   preservando a hierarquia interna em vez de achatar tudo num nível só. `sectionBody` só
   descarta o primeiro `##`, que foi escrito para a página própria da pergunta e aqui
   duplicaria o H2.

### Conteúdo: quatro perguntas que decidem a compra

Escritas para VCP, GRU, CNF e CGH (migration `20261113090000_faq_decisao_por_aeroporto.sql` e
as aplicadas em 08/09/2026):

1. **oficial do aeroporto ou particular**, com a conta por duração e o ponto de virada
2. **o que a diária já inclui**
3. **compensa deixar mais dias**, medido no dado real
4. **dá para acompanhar a van em tempo real**, só onde `location.go2park_enabled` é verdadeiro
   (Virapark e Garageinn em VCP, BePark em CNF)

Mais a reescrita de "coberta ou descoberta" e "é seguro", que respondiam sem um único fato da
praça ("varia por estacionamento"). Como linha de accordion passava; como seção com H2 próprio,
resposta que não afirma nada não sustenta citação nenhuma.

**Ordem editorial answer-first:** preço abre (1), a decisão vem em seguida (2 a 4), a logística
fecha (7 a 14).

**Regras de conteúdo aplicadas.** Todo número sai do motor de preços ou de resposta já
publicada e revisada; distância é a do PostGIS (ADR-001). Sobre concorrente só entra o que o
site dele publica (coberta contra descoberta). Estrutura de pátio e tipo de piso ficaram de
fora por decisão de 08/09/2026: não temos fonte, e o CDC art. 38 põe o ônus da prova em quem
afirma.

### O que ficou de fora, e por quê

**`AggregateRating` continua sem sair.** Não é falta de código: `location.review_count` é 0 em
todas as unidades das quatro praças, menos o Virapark, que tem 1. Emitir estrela com uma
avaliação é fraco e o Google costuma ignorar. Além disso `checkout_mode = 'external'` desliga a
capacidade `reviews` (ADR-009), que é o caso das sete unidades. A nota do Google que aparece no
card é de terceiro e não pode ser emitida como nossa. Reabrir quando houver avaliação própria
em volume.

### Resultado medido em Viracopos

| | Antes | Depois |
|---|---|---|
| H2 em forma de pergunta | 0 | **14** |
| H2 no total | 7 | 22 |
| Tabelas | 1 | 3 |
| Palavras visíveis | 2.334 | **3.589** |
| `llms.txt` | 5,9 KB / 9 seções | **25,5 KB / 6 seções por aeroporto** |

O `llms.txt` passou a trazer, por aeroporto, as unidades com preço por duração e distância
medida, os lotes mapeados e as perguntas da praça com a URL de cada uma. O bloco antigo era uma
linha por aeroporto apontando para `/precos/<slug>`, que virou redirecionamento na migração de
URL. `robots.txt` passou a nomear `anthropic-ai` e `meta-externalagent`, que antes só caíam no
grupo `*`.

## Distância em conteúdo sai do PostGIS, e um guarda cobra isso

Varredura de 08/09/2026 nas 27 praças: **oito afirmações de distância escritas à mão em texto
de FAQ não batiam com a medição do banco**, e a página publicava as duas ao mesmo tempo, uma na
resposta e outra na seção "Distância até o terminal", que lê o dado medido.

| Praça | Unidade | Escrito à mão | Medido |
|---|---|---|---|
| CWB | Nationpark | 510 m | 1.441 m |
| CWB | Abbapark | 580 m | 2.567 m |
| GRU | Aerovalet | 480 m | **4.549 m** |
| GRU | Aeropark | 720 m | 2.672 m |
| CGH | Aerovalet | 290 m | 738 m |
| CGH | Plenty Park | 280 m | 863 m |
| VCP | Garageinn | 330 m | 979 m |
| VCP | Virapark | 1,3 km | 3.695 m |

**A regra:** número de distância em conteúdo sai de `st_distance` sobre a geografia da unidade,
nunca de estimativa. Distância declarada é o campo que um comparador força a favor de quem quer
destacar, e medir é o nosso diferencial; um número que nós mesmos desmentimos na mesma página
custa mais credibilidade do que o número bonito compra.

Algumas frases mudaram além do algarismo, porque a moldura ficou falsa: "colados no aeroporto"
não se sustenta a 2,6 km, nem "pertinho do terminal" a 4,5 km.

### O guarda

`scripts/check-distancias-faq.mjs`, ligado em `bun run lint:distancias` e no job `quality` do
CI. Para cada FAQ de escopo `destination`, procura o nome de cada unidade parceira daquele
destino e compara a distância afirmada ao redor do nome com a medida.

Quatro decisões que o fizeram parar de dar falso positivo, todas travadas em
`src/distancia-faq.contract.test.ts`:

1. **Só o primeiro número depois do nome.** Em "a Aeropark a 2,7 km e a Aerovalet a 4,5 km",
   olhar a janela inteira atribuía à Aeropark a distância da Aerovalet. Toda frase com duas
   unidades virava falso positivo.
2. **Também olha para trás.** O português atribui distância dos dois lados: "738 m na
   Aerovalet". Só olhar para a frente pegava o número da unidade seguinte da lista.
3. **Afirmação de teto é teto.** "os dois a menos de 900 m" não diz que a unidade está a 900 m;
   a comparação vira "cabe embaixo do teto?".
4. **Lista de nomes é lista de distâncias.** "Nationpark e Abbapark ficam fora do aeroporto,
   a 1,4 km e a 2,6 km do terminal" é uma enumeração paralela: quando a contagem de nomes bate
   com a de distâncias ligadas por "e"/",", o par sai pela ordem. A regra 1, sozinha, atribuía
   1,4 km à Abbapark (que mede 2.567 m) e reprovou essa frase correta no CI em 18/09/2026.
   Contagem que não bate volta para a regra 1, porque "os dois a menos de 900 m" é teto
   compartilhado, não par.

Tolerância de 10% com piso de 100 m, de propósito: o texto arredonda ("1,4 km" para 1.441 m) e
o alvo é erro de ordem de grandeza, não a segunda casa. Ausência de número nunca falha, porque
prosa sem distância é escolha editorial legítima. Sem `VITE_SUPABASE_*` o script sai com 0 e
avisa, então PR de fork não quebra.

**O que ele não cobre:** distância de lote que não é parceiro. NVT e FLN têm números em texto
sobre lotes ("Catedral a 100 m", "Floripa Park a 250 m") que não existem em `prospect_location`
com esse nome, então não há medida para conferir. Ficam como pendência editorial.
