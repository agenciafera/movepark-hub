# Página de detalhe da vaga — `/p/:operatorSlug/:locationSlug/:parkingTypeCode`

> O equivalente Movepark do "listing detail" do Airbnb.
> Aqui o usuário decide entre **Reservar** ou voltar pra busca.

---

## 1. URL e params

```
/p/aerovalet/aeroporto-guarulhos/covered?from=2026-06-10T22:00:00Z&to=2026-06-15T08:00:00Z&pax=2
```

Os query params **vêm da busca** e populam o `reservation-card`. Se vazios, o card pede que o usuário escolha datas antes de ver o preço.

`operatorSlug + locationSlug + parkingTypeCode` é unique no banco — resolve pro `location_parking_type` específico.

---

## 2. Layout (desktop)

```
┌─────────────────────────────────────────────────────────────────┐
│  Topbar com search bar colapsada (sticky)                       │
├─────────────────────────────────────────────────────────────────┤
│  [‹ Voltar pra busca]                                           │
├─────────────────────────────────────────────────────────────────┤
│  Vaga coberta · Aerovalet Aeroporto de Guarulhos                │  display-lg
│  ★ 4,81 · 248 avaliações · 1,2 km do terminal · GRU             │
├─────────────────────────────────────────────────────────────────┤
│  ┌───────────┬───────────┬───────────┐                          │
│  │           │   foto 2  │   foto 3  │                          │
│  │  foto 1   ├───────────┼───────────┤   [Ver todas as fotos ▭] │  Photo
│  │  hero     │   foto 4  │   foto 5  │                          │  grid
│  │           │           │           │                          │
│  └───────────┴───────────┴───────────┘                          │
├──────────────────────────────────────┬──────────────────────────┤
│                                      │  ┌────────────────────┐  │
│  Coberta. Próxima do terminal.       │  │ R$ 159,50          │  │
│  Operada por Aerovalet (5 anos)      │  │ 5 diárias × R$ 31,90│  │
│                                      │  │                    │  │
│  ── divider ──                       │  │ Check-in           │  │
│                                      │  │ [10 jun · 22:00]   │  │  Reservation
│  Sobre essa vaga                     │  │ Check-out          │  │  card (sticky)
│  Texto curto da estacionamento            │  │ [15 jun · 08:00]   │  │  width 360 px
│                                      │  │ Passageiros [2 ▾]  │  │
│  ── divider ──                       │  │                    │  │
│                                      │  │ ▼ Detalhes do preço│  │
│  O que essa vaga oferece             │  │                    │  │
│  ▢ Coberta  ▢ 24 horas  ▢ Câmeras    │  │ [Reservar agora]   │  │  primary CTA
│  ▢ Shuttle  ▢ Self-park              │  │                    │  │
│                                      │  │ Cancele grátis até │  │  micro-copy
│  ── divider ──                       │  │ 24h antes          │  │
│                                      │  └────────────────────┘  │
│  Avaliações (248)                    │                          │
│  ★ 4,81 — quebrado por critério      │                          │
│  ...                                 │                          │
│                                      │                          │
│  ── divider ──                       │                          │
│                                      │                          │
│  Onde fica                           │                          │
│  [mapa pequeno + endereço]           │                          │
│                                      │                          │
│  ── divider ──                       │                          │
│                                      │                          │
│  Política de cancelamento            │                          │
│                                      │                          │
│  ── divider ──                       │                          │
│                                      │                          │
│  Conheça a estacionamento                 │                          │
│  Aerovalet · 5 anos na Movepark      │                          │
│  Outras localizações desta estacionamento │                          │
└──────────────────────────────────────┴──────────────────────────┘
```

**Largura do conteúdo**: `--container-narrow` (1080 px). Coluna esquerda ~64% do conteúdo, coluna direita ~32% com gutter de 4%.

---

## 3. Cabeçalho

### Linha 1 — h1
`display-lg` (22 px / 500). Padrão: `"{parking_type.name} · {operator.name} {location.name}"`. Ex.: "Vaga coberta · Aerovalet Aeroporto de Guarulhos".

### Linha 2 — meta
`body-md` muted. Padrão: `★ {rating} · {n_reviews} avaliações · {distance_km}km do terminal · {IATA}`.

Ícone estrela em ink (4×4), rating com vírgula. Sem avaliações: oculta a parte de rating (não mostra "sem avaliações").

---

## 4. Photo grid

Inspirado no Airbnb. **5 fotos** visíveis no desktop: 1 grande (esquerda, 2 colunas e 2 linhas) + 4 pequenas em grid 2×2 à direita.

- Aspect ratio do bloco: ~16:9 no total.
- Hover: foto escurece levemente; ícone "ampliar" aparece bottom-right.
- Botão **"Ver todas as fotos"** flutuante bottom-right do bloco, com badge `{contador} fotos`.
- Click → modal gallery em scroll vertical com todas as fotos em qualidade alta.

**Mobile**: carrossel horizontal full-bleed com aspect 4:5, dots indicators.

**Ordem das fotos (05/11/2026).** O tipo de vaga é escolhido dentro da ficha (`?vaga=`), então a
galeria abre com as fotos **do tipo em evidência** (`location_parking_type.photos`) e segue com as
**da unidade** (`location.photos`: fachada, recepção, traslado, moto), que valem para qualquer vaga.
Trocar a vaga troca as primeiras fotos: quem escolhe Descoberta vê o pátio aberto, quem escolhe
Coberta vê o toldo. Tipo sem foto própria (o padrão, `[]`) fica com a galeria da unidade, como
antes. A mesma foto nas duas listas aparece uma vez, na posição do tipo. A ordem mora em
`galeriaDaFicha` (`src/features/listing/fotos.logic.ts`) e também decide o `og:image` (a primeira
foto da galeria). O `image` do JSON-LD leva as fotos da unidade **e de todos os tipos**
(`fotosDaUnidade`), porque o nó descreve o estacionamento inteiro. A capa do card da busca continua
sendo `location.photos[0]`. Ainda não há tela para editar as fotos por tipo: hoje entram por SQL,
como as da unidade importadas do legado. Migration `20261201200000_fotos_por_tipo_de_vaga.sql`.

**Vídeo da vaga (16/12/2026).** Com `location_parking_type.video_url` preenchido, o vídeo do
YouTube da vaga em evidência entra no lugar da foto grande (desktop) e como primeiro item do
carrossel (celular), em fachada leve que só carrega o player no clique. As fotos seguem nos outros
slots, a partir da primeira; o lightbox, o contador, o `og:image` e a capa da busca continuam só
com fotos. Editável no formulário da unidade. Ver
[chegada-e-video-por-vaga.md](../chegada-e-video-por-vaga.md).

---

## 5. Coluna esquerda (conteúdo)

### 5.1 Sub-cabeçalho compacto
Logo abaixo das fotos, antes do divider:

```
Coberta · 100 vagas disponíveis · Operada por Aerovalet · GRU
```

`title-md`, `ink`. Se a estacionamento tem badge "Operador verificado", aparece como pill ao final.

### 5.2 Sobre essa vaga
Parágrafo curto (1-3 frases) cadastrado pela estacionamento em `location.notice` ou similar. Limitado a ~200 chars; "Ler mais" expande inline.

Default genérico se a estacionamento não preencheu: usa um texto baseado no tipo de vaga ("Vaga coberta, protegida do sol e chuva, ideal pra estadias longas.").

### 5.3 O que essa vaga oferece
Lista 2 colunas de amenidades com ícone outline 24 px à esquerda e label em `body-md ink`.

Ícones-chave: Coberto, 24h, Câmeras, Shuttle, Self-park, Valet, Lavagem, Acessível PCD, Vagas para motos, Carregador elétrico.

Botão "Ver todas as N comodidades" abre modal se houver mais de 8.

### 5.4 Avaliações
`display-md` "Avaliações (N)". A seção só existe com N > 0: sem avaliação Movepark ela não renderiza,
sem empty state, e a ficha fica só com as avaliações do Google (ver [reviews.md](../reviews.md) §2).

Rating display canônico do design system (`{component.rating-display-card}`):
```
★ 4,81
Coral favorita  · 248 avaliações
```

Quebra por critério em grid 2-col com barra horizontal:
- Localização ★ 4,9
- Limpeza ★ 4,8
- Atendimento ★ 4,9
- Custo-benefício ★ 4,7
- Facilidade de acesso ★ 4,8

Lista de avaliações em **2 colunas** (desktop), cards com:
```
[avatar 40×40]  Maria S.
                Junho 2026
"Estacionei 5 dias. Chegada com shuttle rapidíssima…"
                              [Ler mais]
```

Lista paginada **6 por vez** (`ReviewsBlock`): botão "Ver mais avaliações (N restantes)" amplia a
lista in-place (substituiu o modal "ver todas"). Quando há >1 review, um **toggle de ordenação**
("Mais recentes" ↔ "Melhor avaliadas") reordena a lista — recentes primeiro é o default (freshness
para GEO). Ordenação é lógica pura testável (`reviews.logic.ts → sortReviews`).

O **selo de rating no topo do detalhe** é um link-âncora (`#avaliacoes`) que rola até este bloco
(`RatingBadge href`). A seção tem `id="avaliacoes"` + `scroll-mt`.

> **Contexto de estadia no card ("estacionou de X a Y") — ✅ PRD-08.8.** As datas da reserva são
> denormalizadas em `review.stay_check_in/stay_check_out` (preenchidas no `submit_review` + backfill),
> porque o RLS de `booking` bloqueia o join público a partir do read anônimo de reviews. O card
> renderiza "Estacionou de DD/MM a DD/MM" (ou "Estacionou em DD/MM" no mesmo dia) via
> `reviews.logic.ts → stayContextLabel`; some quando faltam datas. Migration
> `20260723000001_review_stay_context.sql`.

### 5.5 Como chegar ✅ (PRD-11)

> **Regra:** o estruturado responde **O QUÊ/ONDE** (já existia: `address`, geo, contato); o texto
> aberto responde **COMO** (o delta do PRD-11). Esse bloco mata a "ansiedade de chegada" (dor nº 1),
> derruba suporte e é conteúdo único → SEO/GEO. Componente puro `HowToArrive` (+ `howToArrive.logic.ts`
> pro traslado); a distância por terminal (DAT-04) é renderizada à parte logo abaixo.

Ordem de renderização dentro da seção "Como chegar":

1. **Aviso crítico de entrada** — `location.notice` (gate `has_notice`) num alerta destacado
   (border/ícone `error`). É o "o GPS erra a entrada", **não** mais o parágrafo "sobre a vaga"
   (que passou a usar só `parking_type.description`). Ex.: "Use a Rua Padre Celestino Pavan — o GPS
   erra a entrada."
2. **Passo-a-passo**: `location_parking_type.directions_text` da vaga em evidência quando
   preenchido (16/12/2026, substitui o da unidade só naquela vaga; ver
   [chegada-e-video-por-vaga.md](../chegada-e-video-por-vaga.md)), senão `location.directions_text` (markdown leve; hoje renderizado preservando
   quebras com `whitespace-pre-line`, sem dependência de parser — upgrade pós-MVP). O COMO chegar /
   o que fazer ao chegar. Ex.: "Entre pela rua lateral (não a entrada principal). Recepção à direita."
3. **Traslado** — linha honesta composta de `shuttle_frequency_minutes` + `shuttle_to_terminal_minutes`
   via `formatShuttle()` → "a cada 15 min · ~6 min ao terminal". Cada parte é opcional; sem dados, a
   linha some. Números positivos garantidos por CHECK no banco.
4. **Endereço + mini-mapa** (`MiniMap`): endereço em `body-md` + mapa do Google (Maps Embed API,
   via `GoogleMapEmbed`) + botão "Ver no Google Maps" para abrir a rota fora. O pin sai do
   `location.google_place_id` quando a unidade tem, e cai para lat/lng ou endereço quando não.
   Sem key ou sem endereço plotável, o bloco degrada para um placeholder neutro do mesmo tamanho.
   Ver [search-results.md §7](search-results.md#stack-do-mapa--decis%C3%A3o-t%C3%A9cnica).

Campos novos do PRD-11 são editáveis no `LocationForm` (admin **e** operador — conteúdo do parceiro).
Distância **não** vem daqui — é proximidade calculada (DAT-04). Migration
`20260620000000_location_directions_prd11.sql`.

### 5.5a Aviso do estacionamento ✅ (23/11/2026)

Seção própria, logo depois de "Como chegar", só quando `location.partner_notice_md` está
preenchido: política do parceiro que o cliente precisa saber antes de chegar (ex.: cobrança por
mala extra), em Markdown restrito renderizado por `MarkdownRestrito`. É **fato da unidade**, não
promessa de transação: aparece também na unidade externa (ADR-009) e fica fora dos blocos de
garantia e cancelamento. Não confundir com o aviso crítico de entrada (`notice`) do item 1 acima.
Ver [aviso-do-estacionamento.md](../aviso-do-estacionamento.md).

### 5.5b Sobre a garantia
✅ **Implementado (PRD-14).** Seção "Sobre a garantia" + selo "Vaga garantida" no reservation card,
**oculto quando esgotado** para o período (amarrado ao `check_availability`). Ver
[spot-guarantee.md](../spot-guarantee.md).

### 5.6 Política de cancelamento
✅ **Implementado (PRD-12).** Regra única de plataforma (decisão PO jun/2026), via
`<CancellationPolicy>` (fonte única `cancellation.logic.ts`):
- **Cancelamento grátis até 24 horas antes do check-in** — reembolso integral.
- Após esse prazo: ainda pode cancelar, **mas sem reembolso**.

Texto-base do operador (`location.reservation_policy`) entra como **adendo**. A janela estendida paga
(**Superflex**, cancelar até 1 min antes) é futura — depende do upsell **MON-11**.

### 5.7 Conheça a estacionamento
Card com:
- Logo da estacionamento (64×64 round)
- Nome + "Membro da Movepark há N anos"
- Selo "Operador verificado"
- 1 linha de descrição
- Botão "Contatar estacionamento" (ghost) → abre modal com telefone + e-mail
- Lista horizontal de **outras localizações da estacionamento** (até 4) — card mini com foto, nome, "Ver vaga"

---

## 6. Reservation card (sticky, direita)

```
┌──────────────────────────────┐
│ R$ 159,50                    │  display-md
│ 5 diárias × R$ 31,90/dia     │  body-sm muted
│                              │
│ ── divider ──                │
│                              │
│ ┌──────────────────────────┐ │
│ │ Check-in                 │ │
│ │ 10 jun · 22:00       [📅]│ │  inline date picker
│ ├──────────────────────────┤ │
│ │ Check-out                │ │
│ │ 15 jun · 08:00       [📅]│ │
│ ├──────────────────────────┤ │
│ │ Passageiros            2 │ │  stepper
│ ├──────────────────────────┤ │
│ │ Veículo            Carro │ │
│ └──────────────────────────┘ │
│                              │
│ ── divider ──                │
│                              │
│ ▼ Detalhes do preço          │
│ Vaga × 5 diárias  R$ 159,50  │  body-sm
│ Capa Protetora    R$  10,00  │  add-ons
│ Cupom (-10%)      -R$ 15,95  │
│ Total            R$ 153,55   │  display-sm bold
│                              │
│ [Reservar agora]             │  primary CTA, full-width, h-48px
│                              │
│ Cancele grátis até 24h antes │  caption muted
│                              │
│ ── divider ──                │
│                              │
│ Cupom de desconto            │
│ [Aplicar cupom →]            │  ghost
└──────────────────────────────┘
```

### Comportamento
- **`position: sticky`** no desktop com top offset = `--nav-height + 16 px`. Fica visível enquanto a coluna esquerda rola.
- Quando o usuário altera datas/passageiros, **re-chama `simulate_price`** (com debounce 300 ms) e atualiza o preço total.
- **Loading state**: skeleton no número grande enquanto recalcula.
- **Old price**: se a regra tem `old_price`, mostra acima do preço atual riscado.
- **Ver preços por duração (PRD-10, ✅):** link "Ver preços por duração" abre um diálogo
  (`PriceTableDialog`) com a tabela **Duração · Total · Por dia** para buckets `[1,2,3,5,7,10,15,30]` +
  a duração buscada (destacada). Reusa `simulate_price` por bucket (`useDurationPrices` via `useQueries`,
  mesma cache key do reservation card) — total + por-dia (ancoragem honesta), `old_price` riscado.
  Ver [pricing-engine.md](../pricing-engine.md).

### Validações antes do botão "Reservar agora"
- `from` e `to` preenchidos e válidos.
- `to > from + advance_booking_minutes`.
- `passenger_count > 0` se a localização exige.
- `vehicle` selecionado (se logado, lista veículos do usuário; se anônimo, deixa o checkout pedir).

### Click "Reservar agora"
- Se anônimo OU logado: navega para `/checkout?…params`.
- (Cria booking no banco com `status='pending'` ao entrar no checkout, não aqui — ver `checkout.md`.)

---

## 7. Mobile (< 744 px)

A reservation card **desaparece da lateral** e é substituída por:

### Bottom bar sticky
```
┌─────────────────────────────────────┐
│ R$ 159,50 · 5 diárias  [Reservar →] │
└─────────────────────────────────────┘
```

Altura 72 px, hairline superior, shadow `tier`. Click **expande pra full-screen sheet** com TODOS os campos da reservation card.

---

## 8. Add-ons (serviços extras)

Se a localização tem `location_add_on_service` ativos, eles aparecem dentro da reservation card como toggle list, antes do "Detalhes do preço":

```
Adicionais opcionais
□ Capa Protetora       + R$ 10,00
□ AutoStart            + R$ 15,00
□ Seguro voo            + R$ 25,00
```

Ao marcar/desmarcar, recalcula preço (não chama RPC, soma client-side dos valores cadastrados).

---

## 9. Estados especiais

> ✅ **Implementado** via RPC `check_availability` (hook `useAvailability`, lógica pura
> `listing/availability.logic.ts`). Os estados abaixo — esgotado, estadia mínima, antecedência —
> desabilitam "Reservar agora" e exibem a mensagem; quase-lotação exibe aviso sem bloquear.
> Ver [capacity-rules.md](../capacity-rules.md).

### Datas não escolhidas
Reservation card mostra:
```
A partir de R$ 31,90 / dia

[Escolher datas]  (primary)
```
Sem total. Click → abre date picker overlay.

### Sem disponibilidade pro período
```
Esgotado pro seu período.

[Ver outras datas]  [Próximas vagas]
```

### Política de antecedência violada
```
Reservas pra essa vaga precisam ser feitas com pelo menos 30 minutos
de antecedência. Tente um horário um pouco mais adiante.
```

### Estadia mínima exigida
Se `location_parking_type.has_minimum_stay`:
```
Essa vaga exige reserva mínima de 3 dias.
Sua reserva atual: 2 dias — não disponível.
```

---

## 10. SEO

- `<title>` = "Vaga coberta · Aerovalet Aeroporto de Guarulhos — Movepark"
- Meta description = primeiras 150 chars do "Sobre essa vaga"
- Open Graph image = primeira foto da vaga
- Schema.org `Product` com `Offer` (preço a partir, currency BRL).

---

## 11. Componentes referenciados

| Componente | Uso |
|---|---|
| `{component.rating-display-card}` | Bloco do rating (64px / 900) |
| `{component.amenity-row}` | Lista de comodidades |
| `{component.reviews-card}` | Grid 2-col de reviews |
| `{component.host-card}` | "Conheça a estacionamento" |
| `{component.reservation-card}` | Sticky right rail |
| `{component.date-picker-day}` | Date inputs no reservation card |
| `{component.button-primary}` | "Reservar agora" |

---

## 12. Open points

- [x] **Galeria de fotos**: resolvido sem tabela própria, com `location.photos` (jsonb) para a unidade e `location_parking_type.photos` para o tipo de vaga (§4).
- [x] **Reviews**: implementado (PRD-08 — ver [reviews.md](../reviews.md)). `review` + agregado `location.review_avg/count`; o bloco e o selo do topo somem sem avaliações.
- [ ] **Geolocalização da estacionamento**: já temos `location.lat/lng`. Mas pra mostrar "1,2 km do terminal" precisamos da coord do **terminal**, não da vaga. Catálogo de aeroportos com lat/lng necessário.
- [ ] **Outras localizações da estacionamento**: query simples `location WHERE company_id = c.id AND id != current.id`. OK.
- [ ] **"Operador verificado"**: precisa de flag `company.is_verified` (boolean). Default true por enquanto, futuro pra moderação.
- [ ] **Política de cancelamento**: hoje `location.reservation_policy` é texto livre. Talvez modelar como estrutura (horas, % reembolso) pra renderizar consistente.
- [ ] **Time-zone display**: reservas pra Portugal (Airpark, Redpark, Skypark) usam `Europe/Lisbon`. Mostrar `22:00 (hora local)` claro.
- [ ] **Add-on display order**: hoje add-ons vêm sem ordem definida. Adicionar `sort_order` em `add_on_service`?
