# Lote mapeado: `prospect_location` (E0.17)

> **Épico:** [E0.17](https://app.clickup.com/t/86ajyp580) · **Fase:** 0 · **Depende de:** E0.15 (capacidades / ADR-009)
> **Q/D:** [Q-021](https://app.clickup.com/t/86ajyp5pu) telefone **decidido em 11/08/2026: guardar, não exibir** · [Q-022](https://app.clickup.com/t/86ajz8n1j) **decidido → ADR-010** · [D-009](https://app.clickup.com/t/86ajyp5w7) deduplicação
> **ADR:** ADR-010 (lote não-parceiro não vive na tabela transacional)
> **Status:** especificado em 10/08/2026. **a, b, c, d, e, f no ar** e **g na versão curta** (referência + carimbo), tudo em 11/08/2026, com Q-021 decidido. Em 13/08/2026 entrou o **h** (painel) e o **301 da ficha convertida**, que era a parte da **i** que não estava adiada por decisão, só à espera de existir conversão. Falta da **i** só a prova de titularidade (HMAC + OTP), adiada enquanto a aprovação humana no board for o portão.
> **Case de referência:** Talentos Park, Recife. Todo exemplo aqui usa dados reais dele.

Este arquivo é **autossuficiente**: quem for implementar não precisa abrir o ClickUp nem `gestao/`. O ClickUp serve só para saber qual atividade puxar e em que ordem.

## Atividades

| ID | Atividade | Seção aqui | ClickUp |
|---|---|---|---|
| E0.17-a | ✅ Criar a tabela `prospect_location` | [§ A tabela](#a-tabela) | [86ajyp71u](https://app.clickup.com/t/86ajyp71u) |
| E0.17-b | ✅ Higienizar os registros obsoletos em `location` | [§ Higiene do legado](#higiene-dos-registros-legados-e017-b) | [86ajyp7bj](https://app.clickup.com/t/86ajyp7bj) |
| E0.17-c | ✅ Cadastrar o Talentos Park como case-piloto | [§ O cadastro](#o-cadastro-com-o-talentos-park-e017-c) | [86ajyp7xu](https://app.clickup.com/t/86ajyp7xu) |
| E0.17-d | ✅ Cards do lote mapeado na página de destino | [§ Página de destino](#página-de-destino-e017-d) | [86ajyp87t](https://app.clickup.com/t/86ajyp87t) |
| E0.17-e | ✅ Single sem caminho para reserva | [§ Single](#single-e017-e) | [86ajyp8jn](https://app.clickup.com/t/86ajyp8jn) |
| E0.17-f | ✅ JSON-LD `ParkingFacility` | [§ JSON-LD](#json-ld-e017-f) | [86ajyp8u6](https://app.clickup.com/t/86ajyp8u6) |
| E0.17-g | 🟡 Conversão da reivindicação (referência + carimbo; falta o OTP) | [§ Conversão](#conversão-e017-g) | [86ajyp96d](https://app.clickup.com/t/86ajyp96d) |
| E0.17-h | ✅ Painel administrativo | [§ Painel](#painel-administrativo-e017-h) | [86ajz8mvz](https://app.clickup.com/t/86ajz8mvz) |
| E0.17-i | 🟡 301 da ficha convertida no ar; HMAC + OTP adiados | [§ Conversão](#conversão-e017-g) | [86ajzdx41](https://app.clickup.com/t/86ajzdx41) |

**a** destrava **c**, **g** e **h**; **c** destrava **d**, **e** e **f**. A **b** é independente. Q-021 foi decidido em 11/08/2026, então a **e** não está mais bloqueada.

## Por quê

Em 06/08/2026 o WordPress publicou **41 páginas de estacionamento que não são parceiros**, só para posicionamento orgânico. Elas rankeiam, e o WordPress vai ser desligado no cutover.

Hoje o Hub tem 29 unidades e o WordPress tem 41. **O site que vai morrer cobre mais mercado que o que vai ficar.** Sem este épico o cutover perde 41 URLs e a cobertura de Recife, Confins, Galeão, Santos Dumont e Navegantes inteira.

---

## 🔒 ADR-010 — lote não-parceiro não vive na tabela transacional

> Estacionamento que a Movepark mapeou e que não tem contrato mora em **`prospect_location`**, nunca em `company` + `location`. A tabela não tem preço, tipo de vaga, `checkout_mode`, `is_listed` nem recebedor: **o estado impossível é impossível por ausência de coluna, não por trigger.** Ele só entra em `location` pela conversão.

### A medição que decidiu

A primeira versão desta spec propunha reusar `company` + `location` com um estágio `prospect` no enum e um trigger de guarda. Foi descartada no mesmo dia depois de medir o acoplamento:

| Medição | Número |
|---|---|
| Funções que fazem `from public.location` | **52** |
| Dessas, quantas filtram `is_listed` | **2** |
| Que **não** filtram | **50** |
| Funções que mencionam `location` | 93 de 211 |
| Policies tocando `location`/`company` | 42 de 135 |
| Tabelas com FK para `location` | 11, incluindo **`booking`** |
| Tabelas com FK para `company` | 17, incluindo **`payout_recipient`**, `company_payout_account`, `payout_withdrawal` |

O trigger protegia `checkout_mode` e `is_listed` — duas colunas — e deixava 50 funções descobertas, sem impedir que `booking.location_id` apontasse para lote sem contrato. Regra que não precisa existir é melhor que regra bem testada.

**Ganho secundário:** criar uma unidade hoje exige empresa → unidade → tipo de vaga, três entidades e 64 colunas para guardar ~10 fatos sobre um lote que só aparece numa página de destino.

---

## A tabela

**(E0.17-a)** · ✅ no ar em 11/08/2026. Migration `20261008000000_prospect_location.sql`, pgTAP `supabase/tests/prospect_location.test.sql`, tipo curado `ProspectLocation` em `src/types/domain.ts`.

```sql
create table prospect_location (
  id                    uuid primary key default gen_random_uuid(),
  destination_id        uuid not null references destination(id) on delete restrict,
  name                  text not null,
  slug                  text not null unique,
  address               text,
  phone                 text,
  latitude              numeric not null,
  longitude             numeric not null,
  geog                  geography(Point,4326)
                          generated always as
                          (st_setsrid(st_makepoint(longitude, latitude), 4326)::geography) stored,
  google_place_id       text unique,
  google_maps_url       text,
  amenities             jsonb not null default '[]'::jsonb,
  description           text,
  data_source           text not null default 'manual'
                          check (data_source in ('manual','google_places','import_wp')),
  is_published          boolean not null default false,
  notified_owner_at     timestamptz,
  last_reviewed_at      timestamptz,
  converted_location_id uuid references location(id) on delete set null,
  converted_at          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index on prospect_location using gist (geog);
create index on prospect_location (destination_id) where is_published;
create unique index on prospect_location (converted_location_id)
  where converted_location_id is not null;
```

~18 colunas contra as 64 de `company` + `location`.

**RLS:** leitura pública só com `is_published = true and converted_at is null`. Escrita só `is_hub_admin()`. **Não existe papel de parceiro aqui** — enquanto a ficha é mapeada, ninguém de fora edita.

### As três colunas que carregam o desenho

- **`is_published`** — o liga/desliga de exibição na página de destino. Nasce `false` de propósito: cadastro entra rascunho e só aparece depois de revisado. Publicar um lote com dado errado queima o contato comercial antes da primeira conversa.
- **`converted_location_id` + `converted_at`** — a procedência, gravada **na tabela enxuta** para `location` não engordar. Responde num `select` a pergunta que vai ser feita em toda reunião: quantos dos mapeados viraram parceiro.
- **`google_place_id` unique** — a chave de deduplicação (ver [§ Deduplicação](#deduplicação-d-009)), e o único campo do Places que pode ser armazenado indefinidamente.

### O que a tabela NÃO tem, e é o ponto

`checkout_mode`, `is_listed`, `take_rate_bps`, preço, tipo de vaga, recebedor, `is_24h`, FK de `booking`, FK de `review`, FK de `payout_*`.

Isto é impossível de escrever, não apenas proibido:

```sql
update prospect_location set checkout_mode = 'hub' where ...;
-- ERROR: column "checkout_mode" does not exist
```

E `booking.location_id` não tem como apontar para um lote mapeado, porque a FK aponta para `location` e o registro não está lá.

### Notas de implementação

- `geog` é **generated stored**, igual à de `location`. O índice GiST é o que mantém o **ADR-001** valendo: distância ao terminal continua sendo `ST_Distance` em tempo de consulta, nunca coluna.
- `destination_id` é `NOT NULL`, mas dá para sugerir o valor com a função **`nearest_destination()`** que já existe, a partir de lat/long — mesmo espírito do trigger `location_set_destination`. Preencher destino à mão em dezenas de lotes é onde entra erro.
- **Nunca** adicionar FK de `booking`, `review`, `fare` ou `payout_*` apontando para cá. Quem precisar disso converte primeiro. É a regra inteira.
- **Regra de crescimento:** a tabela tem que resistir a engordar. Campo novo só entra se aparecer na página de destino. Se alguém pedir horário, tem que vir **nullable** — em `location`, `is_24h` é `NOT NULL DEFAULT true`, e emitir schema a partir dele faria o Hub afirmar ao Google um horário que ninguém verificou.
- O `slug` é unique nesta tabela, mas **precisa ser unique também contra `location.slug`** (ver [§ Single](#single-e017-e)).

### O que a entrega tem além do DDL

Três guardas que o SQL acima não trazia escritas, e que a implementação fechou:

- **`prospect_location_guard_slug_trg`** (BEFORE INSERT OR UPDATE OF slug) recusa slug que já pertence a uma `location` **viva**. Postgres não tem unique entre tabelas, e slug repetido não dá erro em lugar nenhum: ele some a ficha, e some justamente a URL que tinha ranking. Só conta `location` com `deleted_at is null`, de propósito: a higiene do legado (E0.17-b) vai aposentar lotes mortos que podem voltar como ficha mapeada **com a mesma URL**. Se a E0.17-b resolver por `status = 'inactive'` em vez de `deleted_at`, esses slugs continuam bloqueados, e aí a decisão dela vira decisão daqui.
- **`prospect_location_set_destination_trg`** (BEFORE INSERT) preenche o `destination_id` pelo `nearest_destination()` quando vier nulo, igual ao trigger de `location`. Sem destino publicado por perto o insert falha (`23502`), que é o certo: ficha órfã não tem página onde aparecer. Conferido no banco vivo com a geo do Talentos Park: sugeriu **REC** e deu **1.012 m** até o terminal, o número da spec.
- **`prospect_location_converted_pair_check`**: apontar `converted_location_id` sem carimbar `converted_at` é recusado. É o `converted_at is null` que tira a ficha da página de destino, então meia-conversão deixaria a ficha e a unidade nova disputando a mesma busca. A implicação é de mão única porque o `on delete set null` pode zerar a FK de uma ficha já convertida, e aí só o carimbo sobrevive.

A RLS de leitura ficou `(is_published and converted_at is null) or is_hub_admin()`: o filtro de convertida mora na **policy**, não só na query, e o `hub_admin` enxerga rascunho e convertida pela segunda condição, que é o que o painel do E0.17-h precisa.

---

## O cadastro, com o Talentos Park

**(E0.17-c)**

Fonte: `https://maps.google.com/?cid=4598899734266939223`

```sql
insert into prospect_location (
  destination_id, name, slug, latitude, longitude,
  google_maps_url, data_source, is_published
) values (
  'ee60459f-0a19-4177-8d3b-c121c899939f',   -- REC
  'Talentos Park',
  'talentos-park-aeroporto-recife',
  -8.1309368, -34.9156297,
  'https://maps.google.com/?cid=4598899734266939223',
  'google_places',
  false
);
```

Uma linha, uma tabela.

**A preencher, não chutar:** `address`, `phone` e `google_place_id` saem da Places API ou de verificação humana. Deixar `null` é informação; preencher errado é dívida.

### O que ficou gravado (11/08/2026)

Resolvido na Places API (Text Search, viés de 2 km na geo acima), não chutado. Migration `20261010000000_prospect_location_pilot_recife.sql`.

| Campo | Valor | Nota |
|---|---|---|
| `google_place_id` | `ChIJyRH1jmMfqwcRV4eeOvGS0j8` | chave de dedup (D-009) |
| `address` | R. Projetada, 169 - Boa Viagem, Recife - PE, 51150-650 | sem o sufixo "Brasil", igual ao formato de `location.address` |
| `phone` | `+5581986929632` | E.164, **guardado e não exibido** (Q-021) |
| `name` | Talentos Park | e não o "Talentos Park Aeroporto - Estacionamento" do Google: nome de exibição é copy nossa |
| `is_published` | `false` | publica na E0.17-d, quando existir seção onde aparecer |
| `description` | `null` | texto factual escrito por nós, ainda a fazer |

O CID devolvido pela API bate com o da spec (`4598899734266939223`), o que confirma que é o mesmo lugar. `businessStatus` veio `OPERATIONAL`, então o lote não fechou (o que não vale para boa parte dos 41 do WordPress). Distância medida com o `geog`: **1.012 m** até o REC, o número que a spec previa.

**Por que um piloto:** carregar em volume sem ter validado um é como a Movepark descobre, em produção, que faltou um campo. Se o Talentos Park renderiza certo na página de Recife e não tem nenhum caminho para reserva, o resto é repetição.

Recife é o destino certo para o piloto: acabou de ser criado e tem **zero** unidades vendáveis, então não há parceiro para canibalizar.

### Notas de implementação

- `geog` é coluna gerada. Não tentar inserir.
- São **1.012 m** até o terminal do REC. Esse número **não vai para o banco**.
- O **CID** (`4598899734266939223`) fica em `google_maps_url` porque é estável e não expira. O `google_place_id` continua sendo o campo canônico de deduplicação.
- `is_published` nasce `false`. Não pular a revisão só porque é um registro só: o hábito é o que protege quando forem dezenas.
- ⚠️ **Nunca mapear lote em Viracopos.** Vale zero e ofende o dono de ~80% da receita da empresa.

---

## Fotos e conteúdo

**Nenhuma foto do lote.** Três razões, na ordem de peso:

1. **Comercial.** Foto do pátio dele numa página que não vende é o que transforma "exposição grátis" em "tira meu nome do ar". A Aerovalet sozinha tem 3 lotes na base; esses donos se falam.
2. **Google Places.** Conteúdo do Places não pode ser pré-buscado, cacheado nem armazenado. A exceção única é o `place_id`. Foto do Places precisa ser renderizada via API a cada request, com atribuição do autor, o que não indexa e não escala.
3. **Lei 9.610/98.** O titular da foto do site dele é a pessoa para quem vamos ligar.

**No lugar:** mapa estático (licenciado para exibição), diagrama de distância ao terminal a partir do `geog`, e a hero do destino, que é ativo próprio. Google não precisa de foto do pátio para rankear. Foto é conversão, e conversão é o que a ficha mapeada não tem. **Foto é o presente de quem reivindica.**

⚠️ **Risco maior que o das fotos, e já ativo no WordPress:** as descrições parecem copiadas do marketing do próprio lote ("A Aero Park Locadora é uma empresa preocupada com a mobilidade dos seus clientes..."). Cópia de obra protegida **e** duplicate content. A `description` tem que ser **escrita por nós**, em texto factual.

---

## Página de destino

**(E0.17-d)** · ✅ no ar em 11/08/2026. É aqui que mora o custo de ter duas tabelas, e é a atividade que paga esse custo uma vez só.

> ### O que mudou na execução: não deu para fazer o `union all`
>
> A spec pedia **uma** RPC com `union all` e um discriminador `kind`, para o front consumir uma lista só. Foi descartado ao encostar no código: **o lado vendável desta página não é um `select from location`**. É a Edge `search`, que devolve preço calculado na janela, disponibilidade, comodidades, nota e os selos de vantagem. Um `union all` em SQL teria que largar tudo isso para caber na mesma linha do lado mapeado, que não tem preço nenhum.
>
> O que a RPC única compraria era um fetch a menos. O que ela custaria era o preço sumir do card do parceiro que paga 20%. Ficaram duas leituras, e o custo é pequeno porque as duas seções já são separadas na tela, paginam separado e ordenam por critérios diferentes, que é o que a própria spec exige logo abaixo.
>
> Entregue: **`destination_prospect_cards(p_destination_slug)`** (`20261012000000`), `SECURITY INVOKER` de propósito. Definer contornaria o grant de coluna e devolveria o telefone sem querer, que é justamente o que Q-021 fechou. A distância sai de `ST_Distance` sobre `geog`, com o terminal como referência quando o destino tem `destination_point` cadastrado e o centro do destino quando não tem: em aeroporto de um terminal só (todos, menos GRU) a geo do destino **é** a do terminal.
>
> **Emenda de 18/12/2026: o selo diz com quem a reserva não existe.** Onde esta spec escreve
> "Sem reserva online", o texto publicado passou a ser **"Sem reserva online em parceria com a
> Movepark"** (selo da ficha, títulos de grupo, Markdown e `llms.txt`). Em espaço estreito (linha
> da lista de distância, selo da tabela de preços, cabeçalho de coluna do lado a lado, gaveta da
> calculadora) sai o rótulo curto **"Sem reserva pela Movepark"**, com a frase completa no `title`
> ou na legenda logo abaixo. Em inglês: "No online booking in partnership with Movepark" e "no
> Movepark booking"; em espanhol: "Sin reserva en línea en alianza con Movepark" e "sin reserva
> por Movepark". O motivo: o lote pode ter reserva online no canal dele, e o selo antigo se lia
> como afirmação sobre o negócio do terceiro. Junto do selo da ficha vai o link **"Comparar
> estacionamentos parceiros em <aeroporto>"**, para `/estacionamentos/<destino>/precos`; em
> destino sem parceiro o texto vira "Comparar estacionamentos em <aeroporto>" e o link vai para
> `/estacionamentos/<destino>`, porque a página de preços dos parceiros não existe ali. Continua
> proibido botão "reservar" com o nome do lote e link para o site dele. "Sem reserva online" sem
> complemento segue valendo só para a praça que ainda não tem parceiro.

> **Os cards saem no HTML do build.** O `loader` da rota chama a RPC, então o selo "Sem reserva online" está no HTML pré-renderizado e não depende do JS rodar. Conferido no `dist`: o selo, o nome, o endereço e a linha de apoio estão lá, e o telefone não aparece em lugar nenhum do build.

O desenho original, mantido aqui como registro:

```sql
create or replace function destination_cards(p_destination_slug text)
returns table (
  kind text,            -- 'bookable' | 'prospect'
  id uuid,
  name text,
  slug text,
  distance_m numeric,   -- ST_Distance, nunca coluna (ADR-001)
  ...
)
-- select 'bookable', ... from location
--   where is_listed and destination_id = d.id and deleted_at is null
-- union all
-- select 'prospect', ... from prospect_location
--   where is_published and converted_at is null and destination_id = d.id
```

O front renderiza **duas seções**, não uma lista misturada:

1. **"Com reserva pela Movepark"** — `kind = 'bookable'`, ordenação atual, cards completos com preço.
2. **"Outros estacionamentos na região"** — `kind = 'prospect'`, card menor, selo **"Sem reserva online"**, sem preço, sem badge de vantagem.

A busca geral (home, resultados, disponibilidade) continua lendo **só `location`** e não muda em nada.

**Por quê:** o parceiro que paga 20% vai olhar essa página e perguntar por que está ao lado de quem não paga nada. A separação e a ordem são a resposta, e são literalmente o produto que ele compra — presença é de graça, conversão é paga. E cada clique que um card mapeado rouba de um parceiro ativo no mesmo aeroporto é GMV que já era nosso, trocado por nada.

### Notas de implementação

- **Não paginar as duas seções juntas.** A proporção varia demais: em Confins vão ser 7 mapeados e 0 vendáveis, em GRU o inverso.
- **`is_popular` só ordena dentro da seção 1.** Não existe em `prospect_location` e não deve ser inventado.
- Filtrar `converted_at is null` **sempre**: ficha convertida virou `location` e apareceria duas vezes.
- A distância vem de `ST_Distance` sobre `geog` nas duas fontes, **com o mesmo formato de exibição** — senão o card mapeado parece de outro sistema.
- Selo "Sem reserva online" é **texto no HTML**, não tooltip. Precisa estar lá para o crawler ler.
- A regra de não canibalizar vale para **link interno** também: não construir link de card vendável para card mapeado no mesmo aeroporto.
- **Estado vazio da seção 1 é o caso normal em destino novo**, não exceção — vale para REC, NVT, CNF, GIG e SDU. O texto de topo precisa funcionar assim: *"Ainda não temos reserva online no Recife. Estes são os estacionamentos que mapeamos na região."*

> **Atualização (19/08/2026, redesenho da página de destino).** A seção 2 deixou de ser uma
> grade de cards e virou **a lista de proximidade**, que já existia logo abaixo dela. O lote
> mapeado aparecia **duas vezes** na mesma página: em card (nome, endereço, distância, nota do
> Google) e de novo na lista de distância (nome e distância), com informação diferente em cada
> aparição, e a segunda parecia um resumo quebrado da primeira. A lista absorveu o que o card
> tinha de próprio: endereço, nota do Google rotulada "no Google" e o selo em texto. Nada da
> regra comercial mudou. A separação continua: parceiro e mapeado na **mesma lista** porque a
> régua é a distância medida, e cada linha carrega o selo que diz de qual lado ela está
> ("Reserva online" contra "Sem reserva online"); a **vitrine com preço fica acima**, sozinha,
> e mapeado nenhum entra nela. O componente `ProspectCard` saiu do repositório junto, porque
> ele não tinha outro uso. Ver `DestinationProximity` em
> [`src/features/destinations/DestinationPrices.tsx`](../../src/features/destinations/DestinationPrices.tsx).
>
> Uma mudança de comportamento veio junto: **lote sem distância medida não some mais da
> página**. Antes a lista filtrava quem não tinha medida, o que era inofensivo enquanto o card
> existia; agora ele iria para o limbo, então entra no fim da lista, sem número.

---

## Single

**(E0.17-e)** · Q-021 **decidido em 11/08/2026: o telefone é guardado e não exibido.** Destravada.

> **Q-021.** O número entra no banco porque é a prova de titularidade mais barata que existe para a reivindicação (E0.17-g é OTP no telefone mapeado), e não aparece na página nem no JSON-LD, pela mesma razão que a single não linka o site do lote: quem liga direto vira cliente dele de graça, e a venda dos 20% morre ali.
>
> A decisão virou **permissão, não layout**: a migration `20261009000000_prospect_location_public_columns.sql` revoga o `select` da tabela e concede só as colunas que a página de destino renderiza. A RLS devolve a linha inteira da ficha publicada, então sem esse corte um `select=*` com a anon key leria o telefone que a tela não mostra. RLS corta por linha; coluna é grant. Exibir passa a exigir decisão nova, não um `select` a mais.
>
> Efeito colateral aceito: `authenticated` cai junto, porque grant de coluna não separa `hub_admin` de cliente logado. O painel do E0.17-h lê o telefone por RPC `SECURITY DEFINER`, no molde de `manager_external_exit_clicks`.
>
> **Atualização (avaliações do Google, `20261024093000_prospect_cards_google_rating.sql`).** Essa migration reabriu uma fresta no grant fechado acima: `select (google_place_id)` voltou para `anon` e `authenticated`. O motivo é técnico, não uma mudança de decisão. `destination_prospect_cards` continua `SECURITY INVOKER` de propósito (virar `definer` contornaria o grant de coluna e devolveria o telefone sem querer), e função invoker cobra do chamador o privilégio de coluna mesmo quando a coluna só aparece na condição do join, que é como a RPC encontra o snapshot de avaliação (`google_place_snapshot.place_id = p.google_place_id`). Sem o grant, a nota do Google simplesmente não carregava para quem não está logado como `hub_admin`. O telefone segue fora do grant, então o propósito de Q-021 (esconder o telefone) continua intacto. A exposição de fato é **nula hoje**: o `google_maps_url` que a página já mostra embute o mesmo place_id, em texto claro, no formato `?q=place_id:ChIJ...`, então liberar a coluna não entrega ao cliente nada que ele já não lesse no link do mapa. Essa equivalência é convenção de dado, não garantia estrutural: o piloto de Recife (`20261010000000_prospect_location_pilot_recife.sql`) gravou o `google_maps_url` originalmente no formato CID (`?cid=...`), e as linhas foram reescritas para place_id depois. Se algum dia o `google_maps_url` voltar a usar CID, o grant de `google_place_id` passa a ser uma divulgação nova de verdade, e cabe reabrir a decisão, não presumir que continua nula.

> **Atualização (`lastmod` do sitemap, `20261028130000_prospect_location_updated_at_para_lastmod.sql`).** `select (updated_at)` entrou no grant de `anon` e `authenticated`. O sitemap passou a levar data real por URL, e a data honesta de uma ficha é a da última mexida nela. Sem o grant, a consulta do build recebia `permission denied for table prospect_location` com `data` nulo, e as 43 fichas sumiam do sitemap inteiro em silêncio (o guarda de seção vazia do `split-sitemap.mjs` derrubou o build em vez de publicar o índice sem elas). `updated_at` é timestamp de linha, sem dado pessoal, e o GRANT é nominal por coluna: o telefone continua fora, então Q-021 segue intacto. Diferente do caso do `google_place_id` acima, aqui não há nem discussão de equivalência, porque a coluna não descreve o lote, descreve a linha.

Rota `/estacionamentos/{destino}/{slug}` resolve **`location` primeiro**, depois `prospect_location` com `is_published` e `converted_at is null`.

Com o ADR-010 a página fica quase trivial: **não existe caminho de reserva para esconder, porque não existe dado de reserva.** O que a página tem:

- Nome, endereço, mapa estático, distância ao terminal calculada do `geog`.
- `"Preço: não informado. Este estacionamento ainda não publica tarifas na Movepark."`
- **CTA primário:** "Quero reservar aqui, me avise quando abrir" (captura e-mail/WhatsApp).
- **CTA secundário:** "É o administrador? Reivindique esta página" — bloco próprio, com botão.
- Telefone: **não entra na página** (Q-021). Ele existe no banco e é ilegível para a anon key.

**Proibido:** botão de reserva, seletor de datas, widget de WhatsApp de reserva, e **link para o site ou o motor de reserva do lote**.

### O que ficou no ar (11/08/2026)

Rota **`/estacionamentos/:destino/:slug`**, pré-renderizada (`getStaticPaths` sobre as fichas publicadas e não convertidas), em [`src/routes/estacionamento-mapeado.tsx`](../../src/routes/estacionamento-mapeado.tsx). Entra no **sitemap** junto: sem isso a página dependeria só do link interno da página de destino. O card da seção de baixo passou a linkar para cá, e é o único link que ele tem: sem link interno a página nasce órfã, e é ela que carrega o JSON-LD e a reivindicação.

Duas decisões que a spec deixou em aberto e a execução teve de fechar:

- **O "me avise quando abrir" NÃO pede e-mail nem telefone.** A spec pede captura de contato e, três linhas depois, manda gravar só evento em GA4/Posthog, "não em tabela nova". As duas coisas não cabem juntas: pedir contato para descartar é coletar PII sem finalidade nem guarda. Ficou o clique como sinal (`prospect_demand_signal` no dataLayer, via `src/lib/analytics.ts`) e a confirmação não promete avisar ninguém, porque não temos como. O campo de contato entra junto com a tabela, no dia em que o volume justificar.
- **A reivindicação leva a `/seja-parceiro`, não a um link assinado.** O fluxo com HMAC e OTP é a E0.17-g, que ainda não existe. A spec é explícita: "não deixar o botão levar a um beco". Enquanto o caminho verificado não existe, o botão leva ao caminho real que existe, e dispara `prospect_claim_intent`.

O **301 da ficha convertida ficou para a E0.17-g**, e não é adiamento: hoje não existe conversão, então não existe `location` para onde redirecionar. Enquanto isso, ficha convertida simplesmente deixa de ser gerada (a RPC filtra `converted_at is null`), e quem cria o redirect é quem cria a conversão.

**Por que não linkar o canal dele:** no dia em que ele abre o Analytics e vê referral da Movepark, já está recebendo de graça exatamente o que íamos cobrar 20%. A venda morre ali.

**Por que não deixar o widget de reserva:** hoje, no WordPress, a página do não-parceiro tem um *"Olá! Gostaria de fazer uma reserva?"* flutuante sobre um lote onde não existe reserva. Cliente pede, ninguém entrega. Isso é CDC art. 30/31 e é pogo-stick puro na SERP.

O produto desta página não é a reserva, é **prova de demanda**: em 60 dias dá para chegar no dono com *"sua página teve N visitas e M pessoas pediram para reservar aqui, e você converteu zero porque não está listado"*.

### Vizinhas do aeroporto na ficha (02/12/2026)

Logo depois do "Quer reservar neste estacionamento?", a ficha lista as outras unidades do
mesmo destino em "Outros estacionamentos perto do <destino>". O motivo é de busca: as fichas de
lote mapeado aparecem na consulta pela marca do estacionamento e só linkavam a FAQ, enquanto o
comparador concorrente liga cada ficha a todas as vizinhas (auditoria em
[agent-readiness-seo.md](./agent-readiness-seo.md)). E é de produto: quem não pode reservar
aqui vê onde pode.

- Dois grupos, como a página de destino: **"Com reserva online"** (parceiro, preço do motor em
  7 diárias, tipo de carro mais barato) e **"Sem reserva online, preço pesquisado por nós"**
  (lote mapeado, valor e data da pesquisa). Preço vencido não sai; sem preço, a linha mostra a
  distância.
- Os links vão para as fichas do próprio Movepark. Continua proibido linkar o site ou o motor
  de reserva de qualquer lote.
- Montado no loader (`vizinhosDoLote.logic.ts`) a partir do `destination_price_index`
  (single-flight, uma chamada no build inteiro) e dos cards do destino, que o loader já lia.

### Resumo, perguntas do lote e título de marca (07/12/2026)

Atividade do ClickUp "Revisar a Single de Estacionamento pra deixar otimizado pra SEO e GEO"
(`17tn9ea7a0m`). Na consulta "virapark", a ficha da xpark sai como "Virapark Viracopos: preço,
endereço e traslado" e responde logo de cara quanto custa e onde fica. A ficha do Bandeira Park
tinha os mesmos dados (preço pesquisado, endereço, distância do PostGIS e nota do Google), mas
espalhados, com o título "Estacionamento Bandeira Park, em Campinas" e com 17 perguntas, todas do
aeroporto. O que mudou:

- **`<title>` no formato da consulta de marca**, o mesmo da ficha do parceiro:
  "<marca> <lugar>: preço, endereço e avaliações | Movepark". "preço" só entra com preço
  pesquisado em dia, "avaliações" só com nota do Google; o lugar não se repete quando a marca já o
  traz ("MultiPark Viracopos"). Sem traslado no título porque a tabela não guarda esse fato.
- **Abertura answer-first**: onde fica, a que distância (em linha reta) e de quem é a reserva,
  com a data da tabela.
- **"<marca> em resumo"**: endereço, distância, nota no Google, comodidades (quando o campo tiver
  algo) e "Reserva: direto com o estacionamento". Embaixo, "Quanto custa?" em tabela (diárias,
  total, por diária) com a origem e a data. Sem preço, a frase "Preço: não informado" continua.
- **Perguntas do próprio lote**, antes das do aeroporto: "Quanto custa o estacionamento X?",
  "Onde fica o estacionamento X?" e "Dá para reservar o estacionamento X pela Movepark?". Só fato
  que a página já mostra. Entram no mesmo `FAQPage` das perguntas do aeroporto (um só por página,
  ADR-002) e não ganham `/faq/<slug>`, porque não são linha do banco. A resposta de reserva só
  manda a pessoa para os parceiros quando o destino tem unidade vendável. A nota do Google fica
  fora das perguntas, pela mesma regra que a tira do JSON-LD.
- O H2 do mapa virou "Como chegar ao estacionamento X?", a pergunta que o Google mostra na SERP
  da marca.
- **O gêmeo Markdown dizia o contrário da página** ("o preço se confirma na cotação"). Título,
  abertura e perguntas agora saem de [`src/lib/ficha-lote-mapeado.mjs`](../../src/lib/ficha-lote-mapeado.mjs),
  lido pela página e pelo `generate-geo-artifacts.mjs`, e a description do gêmeo é a da página.

O que segue faltando para igualar a xpark é **dado, não template**: comodidades, traslado e
descrição estão vazios nos lotes mapeados (os 12 de Viracopos, em 07/12/2026). A ficha já
renderiza `amenities` e `description` quando o painel `/manager/lotes-mapeados` os preencher.
Traslado e horário pedem coluna nova, nullable, e só entram pela regra de crescimento do ADR-010.

### Blueprint da ficha: parceiros no topo, comparativo e origem dos dados (18/12/2026)

Atividade do ClickUp "Single de unidades não parceiras: blueprint SEO, GEO e conversão"
(`17tn9eadx4u`). O diagnóstico veio da ficha do Bandeira Park: 2.029 impressões e 3 cliques no
Search Console entre 20/11 e 16/12/2026 (CTR de 0,15%, posição média 9,4), 313 impressões sem
clique nas buscas por avaliação e confiabilidade, 18 sessões no GA4 sem nenhum evento-chave. Na
página, o primeiro caminho para um parceiro vinha depois de cinco comentários do Google, como
link de texto. A ficha tinha o dado e não o cruzava.

A regra é a mesma de [ficha-unidade-modelo.md](./ficha-unidade-modelo.md): **nenhum texto é
escrito à mão por lote**. Todo bloco sai de dado que já existe, vale para as fichas de todos os
destinos no mesmo deploy, e a que não tem o dado só não ganha o bloco. Não houve migration.

#### Os blocos, na ordem da página

| Bloco | Fonte | Some quando |
|---|---|---|
| Trilha e H1 "<marca> <lugar>: preço, endereço e avaliações" | `h1DoLoteMapeado` | nunca (cada palavra só entra com o dado) |
| Selo "Sem reserva online" e abertura | `aberturaDoLoteMapeado` | nunca |
| "Com reserva online perto do <destino>": aviso de que o lote não vende pela Movepark e cartões dos parceiros com "Ver preço e reservar" | `vizinhos.comReserva` (até 3) | destino sem unidade vendável |
| "<marca> em resumo", com a linha "Traslado, horário e vaga coberta: não informados" | cadastro do lote | nunca |
| "Quanto custa?" | `precoPesquisado` | vira "Preço: não informado" |
| "<marca> ou um estacionamento com reserva online?": o lote, até 3 parceiros e o estacionamento oficial, em 1, 7, 15 e 30 diárias | `ladoALado` | lote sem preço em dia, ou ninguém para comparar |
| "Como o estacionamento <marca> fica entre os estacionamentos do <destino>?" (posição, mediana, distância) | `comparativoDoDestino` | menos de 3 estacionamentos na duração |
| Avaliações do Google | snapshot | sem snapshot |
| Mapa, "Traçar rota no Google Maps" e "Abrir no Waze" | `linksDeRota` | nunca |
| "Pontos fortes e pontos de atenção" | `pontosDoLote` | nunca (os de atenção sempre existem) |
| "Sobre os dados desta página", com o link de correção para `/contato` | `sobreOsDadosDoLote` | nunca |
| Perguntas do lote: preço, endereço, traslado, reserva e alternativas | `perguntasDoLoteMapeado` | a de alternativas, sem parceiro no destino |
| "Alternativas ao estacionamento <marca> com reserva online" e, separado, os lotes sem reserva | `VizinhosDoLoteBlock` | destino sem vizinho |
| "Quer reservar neste estacionamento?" e "Reivindicar esta página" | como antes | nunca |
| FAQ do destino e posts | como antes | sem FAQ ou sem post |
| Barra fixa do celular "Ver opções com reserva online" | `BarraDeReservaOnline` | destino sem unidade vendável |

No desktop o bloco dos parceiros vira coluna lateral, grudada na rolagem (o mesmo nó do DOM,
reposicionado por grade, para não duplicar link). A lógica é pura e mora em
`src/features/destinations/fichaDoLote.logic.ts`; os componentes, em
`src/features/destinations/FichaDoLote.tsx`. O loader (`fichaMapeadaLoader`, em `src/routes.tsx`)
calcula o comparativo e a tabela lado a lado no build.

#### Decisões

**O cartão do parceiro não é botão de reserva deste lote.** As proibições da single seguem
valendo: sem botão de reserva do lote, sem seletor de data, sem link para o site dele. O cartão
leva à ficha do parceiro, onde a reserva existe, e o texto diz antes que este estacionamento não
vende pela Movepark.

**Comparativo (ADR-010).** `comparativoDoDestino` passou a aceitar o lote mapeado como "esta
unidade": o preço dele na conta é o pesquisado, e os outros lotes entram como já entravam. A
tabela lado a lado põe a data no cabeçalho de toda coluna de preço pesquisado, e a nota embaixo
diz que só o preço de quem tem reserva online fecha na hora.

**Estacionamento oficial.** É o lote mapeado do mesmo destino cujo nome traz "oficial", com preço
pesquisado em dia. Entra como última coluna da tabela e rende a frase da diferença em reais
("R$ 274,07 a menos, pelos preços pesquisados"). Destino sem esse lote mapeado não ganha a
coluna: a pesquisa é uma por aeroporto e vale para todas as fichas dele.

**"Não informado" em vez de silêncio.** Traslado, horário e vaga coberta não têm coluna nem
fonte. A página diz que a Movepark não conferiu, no resumo, nos pontos de atenção, em "Sobre os
dados" e na pergunta "tem traslado?". Não afirma nem nega: a regra de crescimento do ADR-010
continua valendo, e a linha vira fato no dia em que a coluna existir.

**Pontos fortes e de atenção.** Só o que a página já afirma em outro bloco: posição de preço,
distância contra a mediana e nota do Google (forte a partir de 4,5 com 50 avaliações, atenção
abaixo de 4). Nada vem de texto de avaliação.

**Links externos.** Entraram os de rota (Google Maps e Waze), que levam ao endereço. Site e
motor de reserva do lote seguem proibidos, e o teste da página só aceita `google.com` e
`waze.com`.

**Description.** Quando há nota do Google, ela abre a prova ("Nota 4,1 no Google (1.403
avaliações). Preço pesquisado em ..."), porque as buscas por avaliação não tinham resposta no
snippet. Se não couber, valem as variações antigas, só de preço. O gêmeo Markdown monta a mesma
frase.

**Gêmeo Markdown.** A versão que a IA lê (`Accept: text/markdown`) leva os mesmos blocos, na
mesma ordem: lado a lado, posição no destino, rota, pontos fortes e de atenção e a origem dos
dados. No primeiro dia ela saiu só com o resumo, o preço e as perguntas, e o comparativo existia
só no HTML. O script de pós-build não importa TS, então a conta é refeita em
`blocosDoLoteEmMarkdown` ([`ficha-lote-mapeado.mjs`](../../src/lib/ficha-lote-mapeado.mjs)), e
[`ficha-lote-mapeado.paridade.test.ts`](../../src/lib/ficha-lote-mapeado.paridade.test.ts) monta
os dois lados com o mesmo dado e exige que cada frase da página esteja no Markdown. Mudou a
regra em `fichaDoLote.logic.ts` ou em `comparativoDoDestino`, o teste cobra a mudança no
`.mjs`. Duas diferenças são de propósito: o Markdown leva a nota do Google sem o texto das
avaliações, e não tem os cartões de parceiro (as alternativas saem na tabela e na pergunta).

A seção "Estacionamento mapeado, sem reserva online" do `public/llms.txt` dizia que a ficha
"não tem preço nem reserva", o que deixou de ser verdade quando o preço pesquisado entrou. Ela
agora descreve o que a página traz: preço pesquisado com data e validade de 90 dias, o
comparativo e o que não foi conferido.

**Medição.** Quatro eventos novos no dataLayer (`src/lib/analytics.ts`), todos com
`prospect_slug` e `destination_slug`: `prospect_partner_click` (com `partner_path` e `position`;
a barra fixa manda `position: 0`), `prospect_reviews_click` (uma vez por visita),
`prospect_comparison_view` (a tabela lado a lado entrou na tela) e `prospect_route_click` (com
`app`). Somam-se a `prospect_demand_signal` e `prospect_claim_intent`. **Chegam ao dataLayer;
para virarem evento no GA4 precisam do acionador no GTM**, como os dois antigos.

#### O que a atividade pedia e não entrou, e por quê

| Pedido | Por que ficou de fora |
|---|---|
| `telephone` no `ParkingFacility` | Q-021: o telefone é guardado e não exibido, nem na tela nem no schema. O grant de coluna nem deixa o build ler. Mudar exige reabrir o Q. |
| `Product` + `AggregateOffer` com o preço pesquisado | ADR-010: preço pesquisado nunca vira `Offer`. O preço está em tabela HTML visível, com data, e na resposta do `FAQPage`. |
| `openingHoursSpecification` e `amenityFeature` | Sem fonte. `amenities` está vazio em todos os lotes e não existe coluna de horário. |
| `Organization` da operadora com CNPJ | Não há razão social nem CNPJ conferidos em `prospect_location`. |
| Resumo temático das avaliações ("é confiável?") | A Places API entrega cinco avaliações, as que o Google destaca. Um resumo de temas sobre cinco textos seria amostra apresentada como retrato, o mesmo problema registrado em [ficha-unidade-modelo.md](./ficha-unidade-modelo.md). Pede histórico de avaliações guardado, que é decisão de produto e do termo de uso da API. |
| Série histórica do preço pesquisado | As colunas `researched_*` guardam só o valor vigente. Pede tabela de histórico, alimentada a cada pesquisa. |
| Tempo de rota de carro e ponto da van no terminal | Sem fonte. Tempo de rota calculado entraria pelo PostGIS ou por API de rotas, nunca no front (ADR-001). |
| Marcas no mesmo pátio (Bandeira Park, Aerovalet, MultiPark) | Hoje é nota de curadoria, não dado estruturado. Pede relação explícita entre fichas. |
| Preço do parceiro para as datas do visitante | A ficha do lote não tem seletor de data, por regra. O cartão leva à ficha do parceiro, onde a cotação por data existe. |
| Versão em inglês com `hreflang` | [multilingue.md](./multilingue.md) deixa a ficha de unidade fora da primeira fase (E3.10, Q-024). |
| Tabela para o clique em "me avise quando abrir" | Segue como evento, pela decisão desta spec ("instrumentação, não mecanismo"). |

#### Testes

- `src/features/destinations/fichaDoLote.logic.test.ts`: lado a lado, frase contra o oficial,
  comparativo com o lote mapeado como unidade atual, pontos, origem dos dados e CEP.
- `src/lib/ficha-lote-mapeado.test.ts`: H1 e as perguntas de traslado e de alternativas.
- `src/routes/estacionamento-mapeado.test.tsx`, bloco "blueprint da ficha": ordem do aviso
  contra o resumo, clique medido, schema sem telefone nem oferta, description com a nota.

### Notas de implementação

- **Colisão de slug entre as duas tabelas é possível e precisa ser impedida na origem.** Resolver `location` primeiro na rota, e garantir unicidade cruzada na hora de gerar o slug do prospect (checar contra `location.slug` antes de gravar).
- **Teste de componente é entregável:** renderizar a single de um `prospect_location` e afirmar que não existe nenhum elemento com ação de reserva na árvore. É o que impede alguém de reintroduzir o botão numa refatoração de layout.
- O "me avise quando abrir" grava **evento em GA4/Posthog**, não em tabela nova. É instrumentação, não mecanismo. Vira tabela se provar valor.
- Mapa estático do Google é licenciado para exibição; foto do Places **não pode ser cacheada nem re-hospedada**. Não confundir os dois.
- **Nada de FAQ da unidade do banco nesta página:** `faq.location_id` aponta para `location` e não existe para prospect. É por desenho, não é falta. Desde 07/12/2026 a página tem três perguntas do lote geradas na renderização (ver acima), como as automáticas da `get-faq` para a unidade parceira. Desde ago/2026 a página mostra o **FAQ do aeroporto** (escopo `destination`, via loader + `get-faq`): traslado, segurança e gabarito são fato do destino e não prometem transação deste lote. A `global` fica fora, porque fala de reserva pela Movepark.
- Se `converted_at` não for nulo: **301 para a `location` que nasceu dela.** A URL antiga é justamente a que tinha ranking, e é o motivo de todo este épico existir.

---

## JSON-LD

**(E0.17-f)**

`ParkingFacility` (subtipo de `LocalBusiness`) na single, servindo as duas fontes:

- Sempre: `name`, `address` (PostalAddress), `geo` (GeoCoordinates), `url`, `amenityFeature`.
- Desde 18/12/2026: `address.postalCode` (o CEP escrito no endereço mapeado), `hasMap` (`google_maps_url`) e `containedInPlace` com `Airport` e `iataCode`, o mesmo nó da ficha do parceiro. São fato do lugar.
- `WebPage.dateModified` e `lastReviewed` levam a data da pesquisa de preço, com `reviewedBy` apontando para a organização. Sem preço em dia, os três não saem: data de build seria frescor inventado.
- `ItemList` com nome e URL de quem reserva online no mesmo destino, uma entrada por ficha. Não é `Product` nem `Offer`.
- `telephone`: **não sai em prospect** (Q-021: guardado, não exibido); em parceiro também não entra (lá o caminho é a reserva).
- `openingHoursSpecification`: **não sai em prospect**, porque não existe campo de horário na tabela. É proposital.
- `aggregateRating`: só com avaliação real. Não existe em prospect.
- **`Offer` / `priceRange`: nunca em prospect.** `Offer` é promessa, e ADR-009 vale para dado estruturado também.

**Por quê:** a página no ar hoje no WordPress emite só `WebPage` e `ImageObject` do Yoast. Nenhum `LocalBusiness`, nenhum endereço estruturado, nenhum `geo`. **Isto é ganho líquido sobre o que existe**, não paridade. E é o item de maior peso em GEO: LLM cita a fonte que tem dado estruturado.

```jsonc
{
  "@context": "https://schema.org",
  "@type": "ParkingFacility",
  "name": "Talentos Park",
  "geo": { "@type": "GeoCoordinates",
           "latitude": -8.1309368, "longitude": -34.9156297 },
  "address": { "@type": "PostalAddress", "addressLocality": "Recife",
               "addressRegion": "PE", "addressCountry": "BR" }
  // sem "offers"            → não vende
  // sem "openingHours"      → o campo nem existe na tabela
  // sem "aggregateRating"   → não há avaliação
}
```

### Notas de implementação

- A geração é **no build** (SSG/prerender do E0.4), então o dado precisa estar no banco antes do deploy.
- Corrigir junto o **canonical duplicado** que existe hoje nas páginas do WordPress (duas tags `<link rel="canonical">` na mesma página). Não repetir isso no Hub.
- Validar no Rich Results Test **e** buscando a página com user-agent de retrieval bot.
- O `robots.txt` do Hub já libera `OAI-SearchBot`, `PerplexityBot` e `Claude-Web` e bloqueia treinamento (`Google-Extended`, `CCBot`, `Bytespider`). **Manter essa config no cutover, removendo só o `noindex`** — ver `seo-indexacao.md`.

---

## Conversão

**(E0.17-g)**

Link assinado na single: `/parceiro/onboarding?claim=<prospect_location_id>&sig=<hmac>`

1. Valida a assinatura, resolve o `prospect_location` e **pré-preenche** o wizard com nome, endereço, telefone e coordenadas.
2. **Prova de titularidade: OTP no telefone mapeado**, reusando a tabela `identifier_otp` que já existe.
3. `convert_prospect_location(p_prospect_id, ...)`, transacional:
   - cria `company` em `onboarding_status = 'pending_review'`
   - cria `location` copiando os campos, **sem `location_parking_type` e com `is_listed = false`**
   - grava `converted_location_id` e `converted_at` na ficha mapeada
   - cria a linha em `company_onboarding` (a PK é `company_id`, e ela **é** o vínculo — não existe tabela de claim)
4. Daí em diante é o wizard do **E1.9**, sem desvio, sem tela especial.
5. A ficha mapeada **não é apagada**: some da página de destino pelo filtro `converted_at is null`, e a URL antiga faz 301.

**Por quê:** a conversão explícita é melhor que um `update status` porque força decidir, uma vez e por escrito, quais campos migram do dado que a Movepark levantou para o dado que o parceiro passa a ser dono. Um update arrastaria tudo, inclusive o que foi chute nosso.

### O que entrou em 11/08/2026 (versão curta), e o que ficou

Decidido com o time: o link assinado com HMAC e o OTP no telefone **ficam para quando o volume tornar a triagem manual cara**. O valor deles é impedir que o concorrente reivindique o lote alheio, e com aprovação humana no board isso é defesa em profundidade, não o único portão. Não existe `convert_prospect_location()` transacional: o estacionamento passa pelo funil inteiro do mesmo jeito.

O que **não** dava para adiar é o carimbo da procedência, e é ele que entrou (migration `20261014000000`):

- **`company_onboarding.prospect_location_id`** (`on delete set null`, para excluir a ficha seguir sendo delete de verdade). Mora aqui, e não em `partner_lead`, porque quem cria empresa é o `submit_partner_lead`, e ele grava contato, cidade e UTM nesta tabela.
- **A referência é validada, não confiada.** Chega de um parâmetro de URL, então uuid inventado ou de ficha já convertida é descartado, e o lead entra assim mesmo: perder atribuição é aceitável, recusar um parceiro real por causa de um parâmetro não é.
- **O carimbo entra no `onboarding_upsert_location`**, o único ponto onde existe um `location.id` para apontar. Só no ramo de INSERT e só uma vez, então a ficha converte para a **primeira** unidade criada e a segunda não rouba o vínculo. Converter continua não publicando oferta: a unidade nasce inativa e sem tipo de vaga.
- **O `?lote=` no "Seja parceiro"** preenche o nome que a Places API já resolveu e mostra de qual página a pessoa veio. Só preenche o que está vazio: quem digitou manda mais que a URL.

Sem esse carimbo, a ficha mapeada e a unidade nova passariam a renderizar as duas, disputando a mesma busca. É o estado que o filtro `converted_at is null` da RLS foi feito para impedir, e ele só vale se alguém escrever o carimbo.

**Sobre o OTP:** sem ele, qualquer um reivindica o lote do concorrente. Em aeroporto, onde 6 ou 7 lotes disputam a mesma vaga de SERP, isso não é risco teórico. O telefone que já está na ficha é a prova mais barata que existe. Não substitui a aprovação humana, que continua no board.

### O 301 da ficha convertida (E0.17-i), no ar em 13/08/2026

O adiamento do 301 tinha uma razão que deixou de valer: *"hoje não existe conversão, então não existe `location`
para onde redirecionar"*. A **g** passou a carimbar `converted_at`, então a ficha convertida virou estado
alcançável, e o que sobrou foi um buraco pior que o adiamento sugeria.

**O que acontecia sem o redirecionamento.** Convertida, a ficha some da RPC de cards, deixa de ser gerada pelo
`getStaticPaths` e sai do sitemap. O `wrangler.jsonc` tem `not_found_handling: "single-page-application"`, então
a URL que rankeava passa a responder **200 com o shell vazio da SPA**. Isso é soft 404: pior que 404, porque o
Google registra uma página viva e sem conteúdo, e muito pior que redirecionar. E existe uma segunda janela, entre
a conversão e o deploy seguinte, em que o HTML antigo continua no ar **renderizado inteiro**, dizendo que o lote
não tem reserva quando ele já é parceiro. Só o Worker cobre essa janela, porque ele roda antes dos assets
(`run_worker_first: true`).

**Como ficou.** RPC `prospect_redirect_target(destino, slug)` e um ramo novo no
[`src/worker.ts`](../../src/worker.ts), logo depois do `blogRedirect` e **antes** da negociação de Markdown, senão
um agente pedindo `Accept: text/markdown` receberia o `.md` velho em vez do redirecionamento.

| Situação da ficha | Resposta | Por quê |
|---|---|---|
| Não existe, ou não foi convertida | segue como hoje | a página é legítima, não há para onde mandar |
| Convertida, unidade já listada | **301** para `/p/<empresa>/<unidade>/<código>` | é o endereço definitivo, e é ele que herda o ranking |
| Convertida, unidade ainda não listada | **302** para `/destinos/<slug>` | converter não publica oferta: a unidade nasce inativa e sem tipo de vaga |

O 302 é a parte que não estava na spec e a execução teve de decidir. Cravar 301 para a página do destino
gravaria no cache do navegador e do Google um endereço de passagem, que muda assim que o parceiro publica, e 301
é justamente o que ninguém revisita. Enquanto a unidade não está listada, o redirecionamento é honestamente
temporário.

A função é `SECURITY DEFINER` e concedida a `anon` de propósito: quem consulta é o Worker, com a anon key, e a
RLS esconde ficha convertida justamente de quem tem essa chave. O que ela revela é só a URL pública da unidade
que nasceu dali. A consulta é **fail-open**: RPC fora do ar devolve `null` e o request segue, porque um
redirecionamento que não resolve não pode derrubar a página.

**O que continua adiado:** o link assinado com HMAC e o OTP no telefone mapeado. A decisão do time não mudou, e
a razão dela também não: com aprovação humana no board, a prova de titularidade é defesa em profundidade, não o
único portão.

### Notas de implementação

- HMAC com segredo de servidor **e validade**. Sem validade, o link vaza num grupo de WhatsApp e vira porta aberta.
- A função é `SECURITY DEFINER` e **idempotente**: chamar duas vezes com o mesmo `prospect_location` tem que falhar limpo, não criar duas companies. **Checar `converted_at is not null` na entrada** é mais barato que tratar a violação do índice unique.
- **Converter não publica oferta.** A `location` sobe quando houver tipo de vaga e preço, que é o wizard do E1.9.
- **Nunca copiar a `description` que a Movepark escreveu como se fosse do parceiro sem ele revisar** — o texto passa a ser responsabilidade dele.
- Se o telefone estiver vazio (é o caso do Talentos Park hoje), o claim precisa de caminho alternativo: e-mail no domínio do lote ou triagem manual. **Não deixar o botão levar a um beco** — sem forma de verificar, o CTA vira "fale com a gente".

---

## Painel administrativo

**(E0.17-h)**

Tela no admin, **separada de "Unidades"**, para não misturar inventário vendável com mapeamento. Reaproveita a casca que já existe (`admin_search`, `manager_*`) — é CRUD, não módulo novo.

**Lista**, filtrável por destino e por estado:

| Coluna | Nota |
|---|---|
| Nome / destino | |
| **Publicado** | toggle direto na linha, é a ação mais frequente |
| Endereço · telefone | vazio precisa ser **visualmente óbvio**, é o que trava a publicação |
| `google_place_id` | preenchido ou não |
| Dono notificado em | `notified_owner_at`, a campanha B2B |
| Revisado em | `last_reviewed_at` |
| Convertido | link para a `location` que nasceu dela |

**Ações:** criar, editar, publicar/despublicar, marcar como notificado, marcar como revisado, excluir. Sem aprovação em duas etapas — é dado nosso, não submissão de terceiro.

**Três estados que a lista precisa deixar na cara:** rascunho (`is_published = false`), publicado, e convertido (`converted_at` preenchido).

**Por quê:** sem tela, o cadastro vira SQL na mão, e aí ninguém que não seja dev consegue mapear um estacionamento, e o `is_published` de segurança vira letra morta porque quem insere já insere publicado. O mapeamento é feito **por aeroporto** e boa parte dos estacionamentos cadastrados em julho já fechou: isto não é carga única, é **curadoria recorrente**. Trabalho recorrente sem tela não acontece.

### Notas de implementação

- Ao criar, **sugerir o `destination_id` com `nearest_destination()`** a partir de lat/long.
- **Gate de publicação: não deixar publicar sem endereço.** Ficha sem endereço na página de destino é thin content e queima a credibilidade da seção inteira.
- **Avisar quando o `google_place_id` colidir com uma `location` existente** — é o caso de parceiro ativo, que não deve ser mapeado.
- **Ficha convertida entra em modo leitura.** Editar depois da conversão dessincroniza do que o parceiro já vê.
- Excluir é `delete` de verdade (não há FK de booking apontando para cá, e essa é a graça), mas **exigir confirmação**: a URL tinha ranking.

### O que ficou no ar (13/08/2026)

Rota **`/manager/lotes-mapeados`**, separada de Unidades como a spec pede, em
[`src/routes/manager/lotes-mapeados.tsx`](../../src/routes/manager/lotes-mapeados.tsx), com a feature em
`src/features/prospect-locations/`. Migration `20261017090000_manager_prospect_location.sql`, pgTAP
`prospect_location_admin.test.sql`.

> #### O que mudou na execução: a tela inteira fala por RPC, inclusive a escrita
>
> A spec dizia "reaproveita a casca que já existe, é CRUD, não módulo novo", e a leitura por RPC já estava
> prevista desde Q-021. O que a execução descobriu é que **a escrita também tem que vir para a RPC**, e não é
> preferência: o `.select()` que o supabase-js emite depois de um `insert`/`update` pede `RETURNING`, e
> `RETURNING` precisa de `select` nas colunas devolvidas. Como `20261009000000` revogou o `select` da tabela e
> reconcedeu 13 colunas, um `insert().select()` estouraria `42501` mesmo com a RLS liberando a escrita.
>
> O ganho de ter ido por ali: as três regras do painel deixaram de morar só na tela.

| Regra | Onde passou a viver |
|---|---|
| Publicar exige endereço | constraint `prospect_location_publish_needs_address`, mais a mensagem legível na RPC |
| Ficha convertida é somente leitura | `save`, `set_state` e `delete` recusam com `P0001` |
| Só `hub_admin` escreve | `is_hub_admin()` nas cinco, e **recusa** em vez de devolver vazio |

As cinco RPCs: `manager_prospect_locations` (lista com `state` derivado, distância e colisão de place_id),
`manager_prospect_location_precheck` (destino sugerido e avisos), `manager_prospect_location_save`,
`manager_prospect_location_set_state` (as ações de linha, tri-estado: `null` não mexe no campo) e
`manager_prospect_location_delete`.

Três decisões que a spec deixou em aberto e a execução teve de fechar:

- **O gate de publicação virou constraint, não regra na RPC.** A RPC também recusa, mas só para a tela receber
  uma frase em vez do texto do Postgres. Como constraint, o gate vale para qualquer caminho de escrita, e o
  `update is_published = true` na mão deixa de ser uma porta lateral.
- **Ações de linha não passam pelo formulário.** Publicar, marcar notificado e marcar revisado são o trabalho
  recorrente da curadoria; exigir abrir e reenviar o formulário inteiro para carimbar uma data é o tipo de
  atrito que faz o carimbo não acontecer.
- **A deduplicação (D-009) entrou como aviso, e a vizinhança entrou junto do place_id.** A spec pedia aviso de
  colisão de `google_place_id`, mas **nenhuma `location` tem place_id gravado hoje**, então o aviso sozinho
  nunca dispararia. O precheck avisa também quando existe estacionamento a menos de 150 m, que é o caso real.
  Aviso, nunca bloqueio: dois lotes vizinhos existem de verdade em aeroporto, e quem decide é quem mapeia.

---

## Cobertura: de onde vêm os concorrentes

**(E0.17-j)** · ✅ no ar em 29/08/2026.

A seção de lote mapeado existia desde 11/08, mas quase não tinha o que mostrar: **14 dos 26
destinos exibiam zero concorrente** e outros 4 exibiam um ou dois. A página prometia comparação
e entregava vitrine da Movepark. É a comparação que faz um leitor confiar na página e um motor
de IA citá-la, então cobertura aqui não é enfeite, é o produto.

A rodada juntou duas fontes:

1. **24 rascunhos que já existiam**, mapeados na curadoria do WordPress, com endereço, nunca
   publicados. Um `update is_published = true` resolveu.
2. **76 lotes novos do Google Places** (`searchText`), num raio de 12 km do aeroporto e 1,5 km
   dos destinos urbanos, filtrados por `types` conter `parking` e por status operacional.
   Inclui Lisboa, Porto e Faro, que tinham a lista vazia. Fecha em **143 publicados**.

**A curadoria do nome foi manual, entrada por entrada.** A extração automática devolvia
"Estacionamento", "Cgb", "Uber (Bolsão)" e endereço no lugar de marca, e nada disso pode virar
`public_name`, que é título de página. Ficaram de fora locadora, hotel, estacionamento de
universidade, bolsão de aplicativo e o próprio aeroporto, que o Places devolve porque tem pátio.

**Parceiro não entra como concorrente.** O Places devolve Airpark, Redpark e Skypark em Lisboa,
Airpark em Faro e Moveparking em Nova Iguaçu, e os cinco são nossos: já têm ficha vendável.
Quem barrou os três primeiros foi o guarda de `public_slug` (a mesma URL não pode ser de uma
`location` e de um `prospect_location` no mesmo destino), o que é a prova de que o guarda
simétrico do E0.17 vale o que custa. Moveparking saiu na curadoria.

**Lisboa, Porto e Faro entraram com dado, não com página.** Os três destinos estão
`is_published = false`, então o SSG não gera `/estacionamentos/aeroporto-lisboa` e os 14 lotes
de lá não aparecem em lugar nenhum hoje. Estão prontos para o dia em que Portugal for
publicado, e é por isso que a contagem de publicados (143) é maior que a soma das páginas.

### O que ficou curto, e por quê

| Destino | Concorrentes | Motivo |
|---|---|---|
| Maceió | 1 | O Places só devolve o pátio da Estapar. O resto é locadora ou shopping a 13 km. |
| João Pessoa | 1 | Idem. Estapar é o único lote de aeroporto na praça. |
| Teresina | 2 | O pátio oficial que a busca trouxe já era o rascunho "Smartpark Teresina", mesmo `google_place_id`, e o `on conflict` deduplicou. |

Não é falha da busca, é o mercado dessas três praças. Subir de 1 para 3 ali exige pesquisa de
campo, não outra query. Fica registrado para o time decidir.

### Notas de implementação

- A chave do Maps é restrita por **HTTP referrer**, então a chamada ao Places precisa mandar
  `Referer: https://movepark.co/`. É o mesmo motivo pelo qual a Edge `google-place-refresh`
  manda esse header.
- `data_source = 'google_places'` e `google_place_id` preenchidos em todos: a deduplicação é por
  `place_id` (D-009), e foi ela que pegou o caso de Teresina sozinha.
- `public_name` sai de `unit_public_name(marca, destination_id)`, então o nome da página segue o
  padrão `{unidade} - Estacionamento {destino}` sem precisar escrever nada à mão.
- Pátio do próprio aeroporto entra como **"Oficial do Aeroporto"**, não como o nome que o Places
  devolve. "Estacionamento do Aeroporto de Teresina - Estacionamento Aeroporto Teresina" seria o
  resultado do nome cru.

## Preço pesquisado: a tabela passa a existir sem parceiro

**(E0.17-k)** · ✅ no ar em 30/08/2026.

A medição que abriu a entrega: **21 dos 26 destinos não tinham tabela de preço nenhuma**. Ela
só renderiza quando existe unidade vendável, e isso acontece em cinco praças (Guarulhos,
Viracopos, Congonhas, Curitiba e Tietê). Nos outros 21 a página respondia "onde fica" e "a que
distância", e ficava muda na consulta com intenção de compra. Confins era o retrato: seis
concorrentes listados, com endereço e distância, e zero real na tela.

O dado já existia, só não no banco. Vinte posts do blog trazem preço de concorrente pesquisado
à mão, com data e fonte: o guia de Confins compara BePark, Multipark, Park Confins, Central
Park e o pátio oficial com valores de agosto de 2026; o de Viracopos traz o bolsão F e o
edifício garagem "conferidos no site do aeroporto em 28 de agosto de 2026". Pesquisa que vive
em prosa numa URL de blog não entra em tabela, não é comparável e não é citada.

### Isto não afrouxa o ADR-010

O ADR diz que `prospect_location` não tem preço, e continua verdade no sentido que importa:
aqui não existe preço **transacional**. As colunas guardam preço de terceiro **pesquisado por
nós**, com data e fonte. Nenhuma delas cria promessa de transação, vira `Offer` no JSON-LD,
entra em `booking`, `fare`, cupom ou payout, ou passa perto do motor de preço. A regra de
crescimento do próprio ADR-010 ("campo novo só entra se aparecer na página de destino") é o que
autoriza: os seis campos aparecem, e são o motivo da entrega.

### O que a constraint garante, e por quê

`prospect_researched_price_needs_source` recusa qualquer preço sem `researched_at` **e** sem
`research_source`. Não é disciplina, é constraint, porque a tela não é a única porta: migration,
RPC e service role também escrevem. Preço de concorrente sem carimbo de quando foi conferido é
afirmação nossa sobre o negócio do outro, e a reclamação vem dele.
`prospect_researched_price_positive` recusa zero e negativo: num campo de preço, zero não é
"de graça", é campo mal preenchido, e "R$ 0,00 a diária" numa tabela pública é o pior erro
possível aqui. Apagar o preço junto com data e fonte é sempre permitido, senão tirar um valor
obsoleto do ar viraria quebra-cabeça e o time deixaria o valor velho na página.

### A validade: 90 dias, e o vencido some sozinho

A constraint garante que nada entra sem carimbo. Faltava o contrário: garantir que nada
**fica** depois de vencer. Um valor conferido em 29/08/2026 continuaria na tabela em 2027, com
a data ao lado, e a data não conserta o número.

A regra é de 90 dias, contados de `researched_at`, e vale em duas portas. A RPC
`destination_prospect_cards` devolve **nulo** nas quatro colunas de preço e na data quando o
prazo passou (`public.preco_pesquisado_fresco`, migration `20261111091500`), e a página confere
de novo ao montar a linha (`isPesquisaFresca`, em `destinoPrices.logic.ts`). A segunda porta
existe porque a página é SSG: o HTML sai congelado no dia do build, e sem checar na renderização
uma página construída no dia 89 mostraria o preço no dia 200. É o mesmo desenho do
`isSnapshotFresh` da nota do Google.

A segunda porta vale em **toda superfície que mostra o número**, e não só na tabela: a tabela
e a resposta curta do destino (`pesquisadoRows`), a lista de distância e o selo "Menor diária
da região" (`proximityRanking`, que recebe `researched_at` junto da diária) e a ficha do
próprio lote (`precoPesquisado`). Até 27/11/2026 só a tabela conferia. Medido naquele dia, no
90º dia da pesquisa de Confins: a tabela já tinha escondido o preço e a lista logo abaixo
seguia com "a partir de R$ 22,90/dia", sem data, e com o selo de menor diária. A conta é pelo
dia (`researched_at` é `date`); um carimbo com hora conta pelo dia dele em vez de virar data
inválida.

Teste que usa preço pesquisado com data fixa **congela o relógio** (`vi.useFakeTimers({ toFake:
["Date"] })` + `vi.setSystemTime`). Sem isso a data da fixture envelhece e o caso quebra sozinho
no 90º dia: foi o que derrubou três casos de `destino.test.tsx` em 27/11/2026, em qualquer
commit, sem mudança de código.

Vence o **preço**, não a ficha: a linha do lote continua na página com endereço, distância e
link, só sem tarifa. Sumir com a ficha seria esconder um estacionamento que existe.

Por que 90 e não 30 (o prazo da nota do Google): é calibragem, não princípio. Tabela de
estacionamento não muda toda semana. Quando o prazo foi definido a reconferência era manual, uma
a uma, e trinta dias esvaziariam a página antes de alguém dar a volta na lista. Desde
10/12/2026 quem reconfere é o robô, que pesquisa e publica sozinho
([pesquisa-de-preco-concorrente.md](./pesquisa-de-preco-concorrente.md)); o prazo de 90 dias
ficou.

O painel **não** filtra. `manager_prospect_locations` continua devolvendo o valor vencido com a
data, e a lista marca "Preço vencido" na linha: é lá que alguém reconfere, e esconder o número
de quem vai atualizá-lo só faz o trabalho ser refeito do zero. O aviso na lista é o que impede o
vencimento de acontecer em silêncio, já que a página some com o preço sem avisar ninguém.

### O grant é por coluna, e a fonte fica de fora

O `select` em `prospect_location` é concedido **por coluna** desde o Q-021. Coluna nova nasce
fora do grant, e a RPC de vitrine é invoker: sem a linha de `grant select`, ela morre em `42501`
para `anon` e a seção some inteira (foi exatamente o bug da `20261103091500`). Os quatro preços
e a data entram no grant; **`research_source` fica fora**, porque é rastro de auditoria, não
conteúdo. Quem precisa dele é o admin, que lê pela RPC security definer.

**Revisto em 09/12/2026:** a coluna continua fora do grant, mas a fonte passou a ser publicada
no `/precos.json`, no campo `fonte_da_linha` de cada linha pesquisada. A porta é a RPC
`prospect_researched_sources()` (security definer, migration `20261211530000`), que devolve a
fonte só de ficha publicada, não convertida, com preço e dentro dos 90 dias. Consequência para
quem escreve `research_source`: **o texto agora é lido por gente de fora**. Escreva como já se
escreve hoje (onde foi conferido, em que data e o que o canal publica), sem anotação interna.
Ver [indice-precos.md](./indice-precos.md) § "Fonte e data por linha".

### Na tela

O grupo de preço pesquisado é um `<tbody>` próprio dentro da mesma `<table>`, sob o rótulo
"Sem reserva online, preço pesquisado por nós", nunca embaralhado com a linha de parceiro. A
separação é a mesma da lista de distância e pelo mesmo motivo: uma linha leva a uma reserva e a
outra não. Cada linha carrega a data da pesquisa ao lado do nome, e o rodapé repete que não é
oferta da Movepark.

Quando **não há parceiro nenhum**, a página ganha a resposta curta a partir da pesquisa
("Diária mais barata: R$ 22,90 no Central Park, preço pesquisado em 29/08/2026"), que é a frase
que um motor de IA extrai. Com parceiro, essa resposta curta continua sendo a nossa oferta:
duas respostas para "quanto custa" na mesma tela seriam duas verdades.

**A menor diária das estadias longas aparece ao lado da avulsa (27/11/2026).** A lista de
distância e o destaque do topo mostravam só a diária de 1 dia, e o Virapark aparecia por
R$ 40,00 quando o próprio parceiro anuncia R$ 29,90 a partir de 7 dias. Agora cada linha da
lista traz, quando é menor, "R$ 29,90/dia na estadia de 7 dias" (parceiro pelo motor, mapeado
pelos `researched_*` de 7, 15 e 30, com a mesma validade de 90 dias), e o destaque do topo ganha a
mesma frase embaixo do "a partir de". A regra do Conteúdo 40 segue de pé: o "a partir de" sem
rótulo é a avulsa, e a menor diária só sai com a duração ao lado. O selo "Menor diária da região"
continua comparando a avulsa. Código: `menorDiariaLonga` (`destinoPrices.logic.ts`) e
`menorDiariaDoResumo` (`src/routes/destino.logic.ts`).

**Viracopos completo (27/11/2026, migration `20261209150000`).** A página listava 9 lotes; o Google
Maps mostrava mais dois. Entraram o JF Parking (R. Waldemar Amstalden, 250, sem tarifa pública) e o
Ouro Park, que ocupa o endereço do KM64 (o site do KM64 não resolve e a ficha dele no Google sumiu).
O KM64 foi despublicado e `/estacionamentos/aeroporto-viracopos/km64` responde 301 para o Ouro Park
(`LOTE_MAPEADO_QUE_MUDOU` no `src/worker.ts`). O post `km64-viracopos` (pt, en, es) saiu em 02/12/2026 com 301 para a mesma ficha, e os posts de Viracopos trocaram o KM64 pelo Ouro Park (migration `20261211110000`). Multipark e Aerovalet Viracopos anunciam o endereço e
a tabela do Bandeira Park (R. Antônio Luchiari, 1100): é o mesmo pátio e fica uma linha só. Aeroparking,
oficial e Yellow ganharam as durações que publicam (Aeroparking conferido no simulador de reserva).

**Uma linha por marca, mesmo no mesmo pátio (27/11/2026, migration `20261209180000`).** A decisão de
deixar Multipark e Aerovalet fora foi revista: são marcas com site, reserva e tabela próprios, e quem
busca pela marca precisa achá-la na página. As duas entraram com a coordenada do Bandeira e o total
por período cotado no sistema de reserva para onde o site de cada uma encaminha (quando o site
publica um número que a reserva não cobra, vale a reserva). A FAQ "quanto custa" diz que as três
dividem o pátio. Ficaram fora, por motivo verificável: Viracopos Park (o Google marca como fechado
de vez), "Estacionamento Abraça" (ficha sem dono, sem telefone e sem avaliação, na via interna do
aeroporto) e "Estacionamento Aeroporto" na R. Maria Franceliana Braz (sem site nem marca). O
`estacionamentoviracopos.com` é um segundo domínio do Viracopos Aeroparking.

**Site x reserva: vale a reserva (27/11/2026, migration `20261209190000`).** O site do Bandeira Park
anuncia R$ 18,49 a diária em Viracopos, e a reserva para onde ele encaminha cobra R$ 24,99 (7 = R$
125,93, 15 = R$ 233,87, 30 = R$ 323,82, a mesma tabela da MultiPark). A ficha passou ao valor da
reserva, com o do site anotado em `research_source`, e as FAQs "quanto custa" e "qual o mais barato"
(pt, en, es) foram reescritas: a menor avulsa passou a ser o Ouro Park e a estadia longa mais barata,
a Aerovalet. Regra: quando o operador publica um número no site e cobra outro na reserva, a página
mostra o que o cliente paga e diz que o site diverge. Os posts do blog de Viracopos ainda citam o
R$ 18,49 do Bandeira e ficaram para uma rodada própria.

### A primeira carga, e o que ficou de fora

Entrou só o que foi conferido em agosto de 2026: Park Confins, Central Park e Multipark em
Confins, e o bolsão econômico F do pátio oficial de Viracopos. Central Park e Multipark não
estavam mapeados e entraram junto, com ficha do Places.

Ficou de fora, e o motivo importa mais que a lista:

| Fonte | Por que não entrou |
|---|---|
| Pátio oficial de Confins | O post separa Econômico (R$ 26,90 com 72h de antecedência) e Premium (R$ 60,00 a R$ 105,00 no balcão), e o Places devolve P1, P3 e Premium como fichas distintas. Uma linha só não representa os dois. |
| Navegantes | O único valor publicado do comparativo é o da LocaPark, e o que o Places tem com esse nome é locadora. O Dummont Park é pátio de verdade e não publica tabela. |
| Congonhas e Guarulhos | Os valores de concorrente nesses posts são de 2024 e fev/2025. Publicar preço de terceiro com 18 meses como se fosse atual é o risco que a coluna existe para evitar. |

### Pendências

- **Cadência de atualização.** Decidida como "ver no ar primeiro" em 30/08/2026. A data já é
  renderizada em cada linha, então valor velho fica visível em vez de silencioso, mas nada
  esconde ou avisa sobre preço antigo ainda. Ao decidir, o lugar do aviso é o painel.
- **`/estacionamentos/<destino>/precos`** continua só com parceiro: ela lê
  `destination_price_index`, que é outra RPC. A página de destino era a que rankeia e foi a
  que entrou primeiro.

## Higiene dos registros legados

**(E0.17-b)** · ✅ no ar em 11/08/2026, e a apuração mudou a premissa.

> ### Não era prospecção morta, era QA em produção
>
> A spec supunha registros de prospecção abandonados. O banco mostrou outra coisa: **os 11 são execuções do wizard de onboarding feitas pelo time**, todas com dono `leo.henrique+NN@fera.ag` ou `peu+...@fera.ag`, com o plus-address incrementando a cada rodada (+00, +11, +19, +44, +56, +77, +88, +109, +321) e `company_onboarding` preenchido.
>
> Duas consequências. Limpar é mais seguro do que a spec supunha, porque não há contato comercial real para queimar. E **`Max Park`, `Maxi Park` e `Maxxi Park` não são três grafias do mesmo lote**: são três rodadas de teste do mesmo dia (16/07), em três destinos diferentes (OPO, jardim-paulista, centro-sp). Confirmado com o time: o **Maxipark** de verdade é uma rede com várias unidades, incluindo uma em Guarulhos, e **não está no banco**. Ele é candidato a `prospect_location`, não a exclusão.
>
> **O que estava no ar por causa disso:** `Maxi Park`, uma rodada de QA, aparecia no catálogo público (`is_listed = true`, 1 foto, 3 tipos de vaga ativos, capacidade 208) ao lado de Abbapark, Aeropark, Aerovalet, Garageinn, Nationpark, Plenty e Virapark. O cenário que a spec descreve como risco futuro já era presente.
>
> **A regra aplicada, uniforme:** sem reserva vai para `deleted_at` (11 registros); com reserva vai para `status = 'inactive'`, nunca delete (só `Ferapark / Unidade Aeroporto`, 1 reserva). `is_listed = false` entra junto, para o registro não voltar publicado se alguém limpar o `deleted_at` para investigar. O soft delete também libera o slug para a ficha mapeada reusar a mesma URL no remapeamento.
>
> ### O que ficou de fora, e precisa de decisão
>
> A varredura achou **mais três empresas de QA listadas publicamente** que não constam da lista da spec. Não mexi nelas: são fixtures que alguém pode estar usando, e apagar quebraria roteiro de teste em uso.
>
> | Empresa | Dono | Reservas | Situação |
> |---|---|---|---|
> | `Motion Park` | `leo.henrique+123@fera.ag` | **65** | listada; claramente fixture ativa |
> | `Gaita Park` | `peu+gaita@fera.ag` | 1 | listada |
> | `Lisboa Park` | `leo.henrique+145@fera.ag` | 0 | listada |
>
> `Agência Fera` (fixture do E2E, 4 reservas) e `Peu Park` (já `inactive`) seguem intocadas, como a spec pede.
>
> Fica a pergunta para o time: quais dessas fixtures ainda são usadas? As que não forem entram na mesma regra. Enquanto isso, o catálogo público tem 18 unidades, e 4 delas são de teste.

**Isto NÃO é a migração dos lotes antigos para a tabela nova.** O remapeamento é feito por aeroporto, com base na lista do WordPress, porque boa parte desses estacionamentos já fechou. **O remapeamento não tem atividade e não deve ganhar uma.**

O que sobra é limpar os registros mortos que ficaram em `location`:

**Max Park · Maxxi Park · Vita Park · PER Park · Botuquara Park · Eco Park · Pare Park · Nine (Av. 9 de Julho) · Jaragua Park · Cow LAPA · Ferapark (Unidade Aeroporto)**

Para cada um: `deleted_at` (soft delete, que a tabela já suporta) ou `status = 'inactive'`. Decidir qual no PR e aplicar igual em todos.

**Por quê:** esses registros ficaram com `checkout_mode = 'hub'` sem contrato, sem recebedor e sem preço, por herança de default. Enquanto existirem assim, um `update is_listed = true` publica reserva de vaga que ninguém prometeu. A tabela nova resolve daqui para frente; ela não limpa o que já está lá. E qualquer relatório que conte unidades no Hub está somando estacionamentos que provavelmente nem existem mais.

### Notas de implementação

- **`Agência Fera` e `Peu Park` parecem cadastro interno de teste**, não prospecção. Não apagar junto sem confirmar.
- Conferir se alguma tem `location_parking_type` com preço configurado — se tiver, alguém começou a montar oferta ali e não é prospecção morta.
- Conferir se alguma tem `booking`. Se tiver, **não apagar**: é histórico financeiro. Aí é `status = 'inactive'`, nunca delete.
- **`Max Park` / `Maxxi Park` / `Maxi Park`:** três nomes quase idênticos, criados no mesmo dia, 1 location cada, e `Maxi Park` está com `is_listed = true`. Duas quase certamente são duplicata da terceira. **Não resolver por conta própria** — confirmar qual é a real.
- Migration versionada, não SQL solto no editor.

---

## Deduplicação (D-009)

**Em aberto.** Ao mapear por aeroporto com base na lista do WordPress, nada impede criar ficha de um estacionamento que **já é parceiro**: `aeropark-guarulhos`, `aerovalet-*`, `virapark-*`, `garage-inn-*`, `plenty-park` e `abba-park-*` estão na lista do WP **e** são clientes ativos hoje. Ficha fantasma competindo com a página do próprio parceiro pela mesma keyword.

Com o ADR-010 o risco diminuiu (não há como criar `company` duplicada de cliente real), mas duplicidade de conteúdo e de SERP continua.

Candidatas a chave, provavelmente em cascata:

1. **`google_place_id`** — canônico, já unique nesta tabela e existente em `location`. Custa chamada de API para resolver.
2. **Proximidade** — `ST_DWithin` sobre `geog` com raio de 50 a 100 m + similaridade de nome. Pega os casos sem place_id, mas dois lotes vizinhos existem de verdade em aeroporto.
3. **Slug do WordPress** — torna a carga repetível, não detecta unidade já na base com outro nome.

**Encaminhamento provável:** as três em cascata, com **aviso na tela do admin** em vez de decisão automática. Colidiu com parceiro ativo, não mapeia.

---

## O que este épico NÃO entrega

- **O mapeamento em massa dos 41.** Feito por aeroporto, com base na lista do WordPress. **Não tem atividade e não deve ganhar uma.**
- **Tabela de sinal de demanda.** O "me avise quando abrir" grava evento em GA4/Posthog. É instrumentação, não mecanismo.
- **Notificação dos donos.** Trabalho comercial. Vive na task "Campanha B2B de aquisição de parceiro" ([86ajp47c4](https://app.clickup.com/t/86ajp47c4)).
- **Tabela comparativa de todos os lotes do aeroporto.** É a jogada de GEO que decorre disto, mas é E3.2.

## Checklist de aceite

- [x] `prospect_location` criada, com `geog` gerada, índice GiST e RLS.
- [x] Leitura pública só devolve `is_published and converted_at is null`; escrita só `is_hub_admin()`.
- [x] Slug do prospect é unique também contra `location.slug`.
- [x] Talentos Park cadastrado, publicado, visível na seção de baixo de `/destinos/aeroporto-internacional-do-recife-guararapes`.
- [x] As duas fontes na página, vendável primeiro, com o mesmo formato de distância (`formatDistance`). Em duas leituras, não numa RPC com `union all`: ver o bloco acima.
- [x] Seções separadas de ponta a ponta (títulos, ordenação e paginação próprios); `is_popular` não existe no lado mapeado e não foi inventado.
- [x] Teste de componente: single de `prospect_location` não tem nenhum elemento com ação de reserva (`estacionamento-mapeado.test.tsx`), e também não tem link externo nem telefone.
- [x] JSON-LD `ParkingFacility` presente, sem `Offer`, sem `openingHours`, sem `aggregateRating` e sem `telephone`. Conferido no HTML do `dist`, não só no teste.
- [x] Painel admin permite criar, publicar e despublicar sem SQL; sugere destino por `nearest_destination()`.
- [x] Publicação bloqueada sem endereço, por constraint e não só por regra na tela; aviso de colisão de `google_place_id` com `location`, mais aviso de vizinho a menos de 150 m, que é o caso que dispara de verdade enquanto nenhuma `location` tem place_id.
- [x] Ficha convertida em modo leitura no admin, recusada nas três RPCs de escrita.
- [x] A conversão grava a procedência, é idempotente (carimba só a primeira unidade) e **não** publica oferta. Sem `convert_prospect_location()` transacional: o carimbo entra no `onboarding_upsert_location`, e o OTP ficou para quando houver volume.
- [x] URL de ficha convertida faz 301 para a `location`, no Worker, antes dos assets. Enquanto a unidade não está listada o redirecionamento é 302 para a página do destino, porque o endereço definitivo ainda vai existir e 301 é o que ninguém revisita.
- [x] Registros obsoletos resolvidos em `location` (11 soft delete, 1 inativa), preservando o que tem `booking`. Eram QA em produção, não prospecção: ver a seção. **Sobram 3 fixtures de QA listadas publicamente**, fora da lista da spec, aguardando decisão do time.
- [x] Cobertura de concorrente: 23 dos 26 destinos com 3 ou mais lotes mapeados publicados. Maceió, João Pessoa e Teresina ficam abaixo por falta de mercado, não por falta de busca.
- [x] Preço pesquisado do lote mapeado na tabela do destino, com data ao lado, fora do JSON-LD e fora do grant público no caso da fonte. Constraint recusa preço sem data e sem fonte, e recusa zero.
- [x] Validade de 90 dias no preço pesquisado: a RPC devolve nulo no vencido, a página confere de novo na renderização e o painel marca "Preço vencido" para quem vai reconferir (`20261111091500`).
- [x] A segunda porta cobre a lista de distância, o selo de menor diária e a ficha do lote, além da tabela (27/11/2026).
