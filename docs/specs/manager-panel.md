# Manager Panel — Spec

> Painel interno da Movepark Hub para controle total da plataforma.  
> Design base: Airbnb design system (a ser recolorido com brand Movepark).

---

## 1. Visão Geral

O **Manager Panel** é o backoffice da equipe Movepark. Ele permite gerenciar empresas parceiras, visualizar receita consolidada, controlar configurações globais e auditar qualquer operação da plataforma.

**Acesso:** somente usuários internos da Movepark (role `hub_admin`).

---

## 2. Roles & Permissões

| Role | Descrição |
|---|---|
| `hub_admin` | Acesso total — único role neste painel |

---

## 3. Navegação

### Sidebar (desktop)

```
Logo Movepark Hub
────────────────
Dashboard
Empresas
  └─ Localizações
  └─ Tipos de Vaga
Destinos
Lotes mapeados
Destaques da home
Reservas
Financeiro
  └─ Faturamento
  └─ Comissões
  └─ Tarifas
Usuários
Configurações
────────────────
[Avatar] Admin name
```

### Top Bar

- Logo (collapsed em mobile → hamburger)
- Barra de busca global (reservas, empresas, usuários) — pill-shaped, estilo `{component.search-bar-pill}`
- Ícone de notificações
- Avatar + menu do usuário

---

## 4. Screens

---

### 4.0 Filtros do painel (período e unidade)

O painel abre no consolidado da rede, e por muito tempo era só isso que dava para ver. Duas
peças compartilhadas resolvem: **unidade** e **período**, iguais em toda tela de dado.

**Onde mora.** O estado (`ManagerFilterProvider`, montado no `ManagerLayout`) vale para todo o
painel, então trocar de página não zera o recorte: quem olhou julho no Dashboard continua em
julho ao abrir Reservas. Fica em `sessionStorage`, que dura a aba. Uma preferência de análise
não deve sobreviver a semanas e fazer o painel abrir num recorte antigo sem ninguém lembrar
por quê. A barra é `<ManagerFilterBar />`, colocada no `actions` do `PageHeader`.

**Unidade.** Multi-seleção com busca, agrupada por empresa. Nenhuma marcada quer dizer
**todas** (o consolidado), que é o estado inicial. Unidade apagada sai da seleção salva
sozinha, senão um id morto filtraria a tela para zero sem nada marcado explicando o vazio.

**Período.** Atalhos por horizonte, mais intervalo escolhido no calendário:

| Grupo | Opções |
|---|---|
| Dia | Hoje · Ontem |
| Semana | Esta semana · Semana passada · Últimos 7 dias |
| Mês | Este mês · Mês passado · Últimos 30 dias |
| Ano | Últimos 90 dias · Este ano · Ano passado · Personalizado |

O mesmo `PeriodPicker` serve fora da barra compartilhada, com estado próprio (03/12/2026): na
lista de parceiros (`/manager/partners`, data de criação, na linha principal dos filtros, com a
opção "Todas as datas"), na lista de reservas do Operator (check-in, no endereço) e na Ocupação
do Operator, que usa o horizonte de **futuro** (`horizon="future"`: amanhã, semana que vem,
próximos 7, 14, 30 e 90 dias, mês que vem). Dois campos de data soltos ("de" e "até") não
voltam a aparecer em filtro: o operador preenchia o primeiro, esperava o segundo e achava que a
tela tinha travado.

A semana começa na **segunda**: o painel lê operação, e a semana de trabalho fecha de segunda
a domingo. O intervalo é `from` inclusivo e `to` **exclusivo** (`>= from` e `< to`), a mesma
leitura das RPCs; a UI mostra a ponta final como o dia inclusivo que a pessoa escolheu.

**Comparação.** Período anterior (mesmo tamanho, colado no início) · mesmo período do ano
passado · datas à mão · sem comparação. Sem comparação escolhida o card não mostra variação:
um "+12%" sem base declarada é pior que nenhum número. O card diz contra o quê está comparando
("vs. período anterior", "vs. ano passado").

**Onde está aplicado:**

| Tela | Unidade | Período | Comparação |
|---|---|---|---|
| Dashboard (§4.1) | sim | sim | sim |
| Reservas (§4.5) | sim | sim (o filtro de busca por código passa por cima) | não |
| Faturamento (§4.6) | sim | sim | não |
| Atribuição (§4.11) | sim | sim | não |
| Avaliações (§4.9) | sim | não (moderação é fila, não recorte de tempo) | não |

No servidor, o recorte viaja como `p_location_ids uuid[]` nas RPCs (`null` ou `{}` = toda a
rede) e como `.in("location_id", ids)` nas leituras diretas.

---

### 4.1 Dashboard

**Rota:** `/manager` · ✅ implementado (design "Dashboard Manager v2", jul/2026)

**Objetivo:** a visão da rede. O Manager abre e sabe quanto entrou, de onde veio e
qual unidade está parada.

**Filtros:** unidade e período vêm da barra compartilhada (§4.0), com comparação.

**Origem (Hub, white-label ou os dois), 16/11/2026.** Todos os cards seguem a origem escolhida
no seletor do cabeçalho (`?origem=`). Antes, só a receita e o gráfico liam o site, e o resto
(leitura, rede com receita, concentração, ticket, permanência, ranking, clientes, destino, fluxo
por hora e reservas recentes) sumia com "White-label" ou ficava só com o Hub com "Hub e
white-label". Uma unidade que vende só pelo site aparecia vazia. As RPCs
`manager_dashboard_overview` e `manager_daily_flow` ganharam `p_source` ('hub' | 'wl' | 'all',
padrão 'hub') e juntam as linhas de `wl_booking` no mesmo formato das do Hub (migration
`20261203180000_manager_dashboard_com_wl.sql`):

- Valor do site é `paid_total_cents` e venda é `status = 'confirmed'` fora as duplicadas, a mesma
  regra do card de receita (`wl_revenue`); o status sai no vocabulário do Hub
  (`wl_booking_hub_status`).
- Cliente novo ou recorrente casa pelo e-mail ou, sem ele, pelos dígitos do telefone (40% das
  reservas do site não têm e-mail). Com só o Hub, segue perfil e depois e-mail, como antes. A
  primeira compra de cada cliente é a menor por `(created_at, id)`: só pela data, reservas gravadas
  na mesma transação empatavam e todas contavam como primeira (corrigido em
  `20261203190000_manager_dashboard_desempate_recorrente.sql`).
- **Comissão, repasse e tarifas continuam só do Hub**: o dinheiro do site cai direto na conta do
  estacionamento e tarifa não existe no site. Com "White-label", o card de receita diz isso e o
  card de tarifas não aparece.
- `current` traz a quebra por origem (`hub_*`, `wl_*`): o card de receita soma o site pela RPC
  `wl_revenue` e usa `hub_revenue` para não contar o site duas vezes.
- "Reservas recentes" usa a lista única (`bookings_list_page`) na origem escolhida.
- O painel "Vendas no white-label por estacionamento" saiu: o ranking por unidade já mostra o site.

Com `p_source = 'hub'` as duas RPCs devolvem exatamente o que devolviam antes (conferido no banco
vivo em 16/11/2026, resumo de 30 dias e fluxo de 16 dias seguidos).

#### Rede ou unidade (16/11/2026)

A tela tem duas grades e escolhe pela quantidade de unidades no filtro (`scopedLocationIds`):
nenhuma ou várias é a **visão da rede**, exatamente uma é a **visão da unidade** (título "Visão da
unidade", com empresa e unidade na descrição). Cada card só aparece onde responde a uma pergunta.

| Card | Rede | Unidade | Por quê |
|---|---|---|---|
| Leitura do período | `networkInsight` | `unitInsight` | As frases da rede ("X sozinha faz 10 de cada 10 reais") não fazem sentido para uma unidade; a da unidade compara a receita com o período do filtro (anterior, ano passado ou comparado), depois recompra, depois o retrato |
| Receita, receita por dia, ocupação por dia, ticket médio, permanência, clientes | sim | sim | Medem a operação nos dois recortes |
| Rede com receita, concentração, ranking | sim | não | Com uma unidade dariam "1 de 1", "100%" e "1º de 1" |
| Por destino | só com 2+ destinos | não | Um destino só seria uma barra de 100% |
| Fluxo de veículos por hora, reservas recentes | não | sim | São da operação de um pátio; somar pátios de cidades diferentes hora a hora não orienta decisão, e a lista da rede já está em Reservas. Na rede as duas consultas nem são feitas |
| Receita de tarifas | só com Hub na origem | só com Hub na origem | Tarifa não existe no site |

**Grade da rede:** leitura, receita e rede com receita (3 colunas); receita por dia e concentração
(2fr/1fr); ocupação por dia e ticket médio (2fr/1fr); ranking e por destino (ou clientes, quando
não há dois destinos); a última linha junta permanência, clientes (se ainda não entrou) e tarifas,
com tantas colunas quanto cards sobraram.

**Grade da unidade:** leitura, receita e ticket médio (3 colunas); receita por dia e clientes
(2fr/1fr); ocupação por dia e permanência (2fr/1fr); fluxo por hora e tarifas (ou o fluxo na linha
inteira, sem Hub); reservas recentes.

A regra é parear cards de altura parecida na mesma linha e deixar todos esticarem (`flex-col`),
para não sobrar área vazia embaixo do card mais baixo. Conferido na tela em 16/11/2026, com estes
acabamentos:

- O ticket médio mostra reservas pagas, diárias vendidas, permanência média e passageiros em
  blocos 2x2 que crescem até a altura da linha (uma lista deixava um vão ao lado da ocupação).
- Ranking e destino têm a mesma altura fixa no desktop (520px) e rolam por dentro.
- Tarifas só aparece com Hub na origem e alguma reserva do Hub no recorte, e fecha com quantas
  reservas do Hub pagaram tarifa.
- A receita com mais de 12 caracteres ("R$ 1.698.146,34") desce um tamanho de fonte para caber no
  card de um terço.
- Na unidade, o card de receita diz "Receita da unidade" e "Reservas recentes" mostra 10 reservas
  sem a coluna Estacionamento, que repetiria o mesmo nome em toda linha.
- Enquanto o resumo carrega, a leitura mostra o esqueleto, e não "Sem unidade ativa".

#### Linha 1

| Bloco | O que mostra |
|---|---|
| **Leitura do período** | Uma frase sobre o que os números dizem, em card navy |
| **Receita da rede** | Realizado em card violeta, com repasse ao parceiro e comissão retida |
| **Rede com receita** | Medidor de meia-lua: quantas unidades venderam, do total ativo |

> **A leitura nunca é escrita à mão.** `networkInsight()` escolhe entre um conjunto
> fechado de frases: rede parada, receita presa numa unidade, muita unidade sem
> reserva, crescimento por recompra, ou o retrato sem adjetivo. Quando nenhuma
> condição se sustenta, devolve `null` e o card diz que ainda não há leitura.

> **Comissão não é a mesma coisa que tarifa.** `money.commission` é o take rate por
> empresa sobre a reserva; `current.fare_revenue` é a tarifa (Básica/Flex/Superflex)
> cobrada do cliente. O painel mostra as duas em cards diferentes de propósito.

#### Linha 2

- **Receita por dia de check-in:** área no período, com o melhor dia no cabeçalho.
  Alternância **Check-in | Pagamento** (09/11/2026, `?data=pagamento` no endereço). Por pagamento,
  a reserva conta no dia em que o pagamento dela caiu (`payment.paid_at` com `kind = 'booking'`,
  fuso de Brasília), com o mesmo valor da visão por check-in (`total_amount`); cobrança em dobro
  conta uma vez, no primeiro pagamento. É a visão que bate com o extrato do gateway. O total do
  gráfico sai do próprio gráfico; o card "Receita da rede" segue por check-in. No white-label não
  há data de pagamento e vale a da compra (`wl_revenue` com `p_date_field = 'created_at'`). A consulta por pagamento recarrega
  a cada 60 s com a tela aberta (23/11/2026), para a venda de hoje aparecer sem F5.
- **Ocupação por dia** (13/11/2026): carros no pátio por dia, Hub e site empilhados, contra a
  capacidade, com a ocupação média e o dia mais cheio. Segue o filtro de origem como a receita
  (com uma origem só, mostra só ela) e vale para unidade que vende só pelo white-label, que antes
  ficava com a tela vazia fora da receita. Fonte: RPC `location_occupancy_daily`, ver
  [operator-panel.md](./operator-panel.md) (Ocupação).
- **Concentração:** participação da unidade líder, barra de participação e o top 3.
  `headCount` responde "quantas unidades somam 80% da receita", que é a leitura de
  risco: se uma cair, quanto do período vai junto.

#### Linha 3

- **Receita de tarifas** e **Ticket médio** (com receita por diária, permanência e
  passageiros) na coluna da esquerda.
- **Ranking do período:** todas as unidades ativas, com a barra medida contra a
  **líder** (não contra o total), que é o que dá leitura de distância. A unidade
  **sem reserva aparece na lista** com zero, porque é ela que o Manager precisa
  enxergar; o rodapé leva pra revisão das unidades paradas.

#### Linha 4

- **Permanência das reservas:** as seis faixas, sempre todas. Faixa vazia continua
  na lista, porque o buraco na distribuição é informação.
- **Clientes:** novos e recorrentes.

#### Blocos fora do design v2

**Por destino** e **Fluxo de veículos por hora** não estão no `Dashboard Manager
v2`, mas vieram da revisão do backoffice legado (jul/2026) e seguem no painel, no
mesmo idioma visual. O fluxo horário é o indicador de escala de equipe e a quebra
por destino desfaz a média da rede. Sai também **Reservas recentes**, com atalho
pra Atribuição.

#### Implementação

Duas RPCs `SECURITY DEFINER` gateadas por `is_hub_admin()`
(`20260916000000_manager_dashboard_rpcs.sql`, ampliadas em
`20260917000000_manager_filters_location_and_compare.sql` e
`20260919000000_manager_dashboard_network.sql`):

| RPC | Devolve |
|---|---|
| `manager_dashboard_overview(p_from, p_to, p_compare_from, p_compare_to, p_location_ids)` | `current`/`previous`, `statuses`, `customers`, `network`, `money`, `by_destination`, `length_of_stay`, `by_fare`, `top_locations` |
| `manager_daily_flow(p_date, p_location_ids)` | `entries` e `exits`, 24 horas cada, com `vehicles`/`passengers`/`pcd` |

`top_locations` é `left join` sobre as unidades ativas, então a unidade parada vem
com zero em vez de sumir. A agregação mora no banco; o front
(`src/features/dashboard/`) só exibe, e a lógica derivada fica em
`managerInsights.logic.ts`. `anon` não tem EXECUTE nas duas. Testes: pgTAP
`manager_dashboard.test.sql`, Vitest `ManagerDashboard.test.tsx` +
`managerInsights.logic.test.ts`.

---

### 4.2 Empresas

**Rota:** `/manager/companies`

**Objetivo:** CRUD de empresas parceiras.

#### Lista de Empresas

- Grid de cards (4 colunas desktop, 2 tablet, 1 mobile) — estilo `{component.property-card}` adaptado
- Cada card: logo da empresa · nome · slug · nº de localizações · receita mês · badge de status
- Filtros: status (active/inactive) · busca por nome/slug
- Botão "+ Nova Empresa" (primary CTA, top-right)

#### Formulário — Criar / Editar Empresa

Campos:
- `name` — texto
- `slug` — texto (auto-gerado, editável)
- `logo` — upload de imagem
- `status` — toggle (active/inactive)
- Integração white-label: `wl_domain` (host do backend), `wl_tenant_key` (header `X-Tenant`), `wl_sync_enabled` e `wl_public_domain` (o campo `whitelabel_key` não existe mais)
- `contact_email` — e-mail
- `contact_phone` — telefone
- `billing_config` — seção colapsável:
  - `commission_rate` — % (número)
  - `billing_cycle` — select (monthly/weekly)

---

### 4.3 Localizações

**Rota:** `/manager/companies/:id/locations`

**Objetivo:** gerenciar unidades de uma empresa.

#### Lista de Localizações

Tabela com: `Nome` · `Slug` · `Endereço` · `Fuso Horário` · `Status` · `Ações`

#### Formulário — Criar / Editar Localização

Campos:
- `name`
- `slug`
- `address`
- `timezone` — select (lista de fusos)
- `status` — toggle

---

### 4.4 Tipos de Vaga

**Rota:** `/manager/companies/:companyId/locations/:locationId/parking-types`

**Objetivo:** gerenciar tipos de vaga e estratégia de precificação por localização.

#### Lista de Tipos de Vaga

Tabela com: `Nome` · `Code` · `Estratégia` · `Preço Base` · `Status` · `Ações`

#### Formulário — Criar / Editar Tipo de Vaga

Campos:
- `name` — texto
- `code` — select (`covered`, `uncovered`, `valet`, `premium`)
- `status` — toggle
- **Seção: Precificação**
  - `strategy` — select:
    - `fixed_daily` — preço fixo por dia
    - `fixed_bracket` — faixas por número de dias (ex: 1-3d R$30, 4-7d R$25)
    - `dynamic` — preço dinâmico (flag para futura implementação)
  - Se `fixed_daily`: campo `price_per_day`
  - Se `fixed_bracket`: tabela de faixas editável (`dias_de` · `dias_ate` · `preco_total`)

---

### 4.5 Reservas

**Rota:** `/manager/bookings`

**Objetivo:** visão centralizada de todas as reservas da plataforma.

#### Filtros

- Empresa (multi-select)
- Localização (multi-select)
- Status
- Período (date range picker — estilo `{component.date-picker-day}`). **Recorta pela data da
  compra (`created_at`), não pelo check-in** (decidido em 16/09/2026): todos os presets olham
  para trás, e a reserva feita hoje para a semana que vem sumia da lista até o dia de chegar. O
  painel do operador segue por check-in, que é o que o pátio precisa (`BookingFilters.dateField`).
- Busca por código, nome, e-mail ou telefone do cliente (snapshot da reserva, ADR-006). A busca
  passa por cima do período.
- **Pagamento** (04/10/2026): PIX, cartão de crédito ou sem pagamento. PIX e cartão viram inner
  join em `payment` filtrado por `method`; "sem pagamento" é o embed nulo. Sem esse filtro o join
  segue left, senão a reserva que nunca teve pagamento sumiria.
- **Canal** (04/10/2026): agrupa `booking.origin` (`hub_*` = site, `whatsapp-bot`, `webchat-bot`,
  `mcp`, `white_label`, `api`), em `bookingList.logic.ts`.
- "Limpar filtros" volta tudo ao padrão.

Acima da tabela, um **resumo do recorte**: reservas, pagas (quantas no PIX e no cartão), valor
pago (sem as devolvidas) e quantas não pagaram (expiradas ou recusadas, mais as aguardando). A
lista traz até 500 linhas; passou disso, a tela avisa que mostra só as mais recentes.

#### Tabela de Reservas

Colunas (04/10/2026, `BookingTable`, a mesma do Operator e do dashboard): `Reserva` ·
`Criada em` (data da compra, com o canal embaixo) · `Cliente` · `Estacionamento` (empresa e
unidade) · `Estadia` (check-in, check-out e dias) · `Pagamento` (forma pelo pagamento mais
recente, "Cartão 3x" quando parcelado, e o estado do dinheiro) · `Diárias` · `Valor pago` · `Status`.
Desde 26/11/2026 o Manager usa as duas colunas de valor do Operator no lugar do `Valor` único:
`Diárias` com quantas e quanto cada uma embaixo, e `Valor pago` com o plano e o cupom que explicam a
diferença (ver `operator-panel.md` §4.2, "Diária e o que explica o valor pago"). O detalhe da reserva
ganhou o card **Dias a mais** (mesma seção).

- Sort em todas as colunas
- Export CSV
- Click na linha → modal de detalhe (ver 4.5.1)

#### 4.5.1 Modal — Detalhe da Reserva

- Dados completos do booking
- Timeline de status (criado → confirmado → em uso → concluído)
- Ações: cancelar reserva, reembolsar (com confirmação)

---


**Tela da reserva (18/09/2026): `/manager/bookings/:code`.** Clicar numa linha (lista ou
dashboard) abre uma página, não mais um popup. O componente é `BookingDetailView`, o mesmo do
Operator (`/operator/bookings/:code`), com `audience` decidindo o que aparece. Blocos: cabeçalho com os dois status (o da
reserva e o do dinheiro, `paymentBadge`); **Reserva** (cliente, contato, documento, veículo,
plano com o limite de cancelamento grátis, datas); **Linha do tempo**; **Valores**; **Cancelar**
(com o aviso da janela de estorno do gateway); **Gateway (Pagar.me)** com o rastro completo.
O bloco **Valores** (`bookingMoney.logic.ts`, puro e testado) destrincha em três colunas: o que o
cliente pagou (diária, plano, cupom ou desconto, juros do parcelamento, total cobrado, meio e
parcelas); o que foi para o **estacionamento** (parte dele, menos abatimento de dívida, menos a
taxa do gateway quando é ele que paga, líquido e data de liberação; em custódia vira "a
repassar"); e o que ficou com a **Movepark** (comissão, plano, juros, dívida recuperada, menos a
taxa quando é dela, líquido). Havendo estorno, uma quarta faixa diz quanto voltou ao cliente,
quanto saiu de cada lado e a dívida gerada. Fontes: `booking.price_breakdown` e o pagamento do
`booking_gateway_trail` (só hub_admin).

### 4.6 Financeiro — Faturamento

**Rota:** `/manager/finance/billing`

**Objetivo:** controle de cobranças às empresas parceiras.

#### Visão Mensal

- Selector de mês/ano
- Tabela por empresa: `Empresa` · `Reservas` · `Receita Bruta` · `Comissão (%)` · `Comissão (R$)` · `Repasse` · `Status Cobrança`

Badge de cobrança: `pending` · `invoiced` · `paid` · `overdue`

#### Ação: Gerar Fatura

- Botão "Gerar Fatura" por empresa ou em lote
- Confirmar com modal

---

### 4.7 Financeiro — Comissões

**Rota:** `/manager/finance/commissions`

**Objetivo:** configurar e auditar taxas de comissão.

- Tabela de rates por empresa com histórico de alterações
- Inline edit da taxa atual
- **Comissão por origem da venda (E0.3.12, 18/09/2026):** card no topo da tela com as regras que
  dão comissão diferente à venda que o estacionamento traz (UTM cadastrado ou site white-label),
  cada uma com comissão, quem paga a taxa do gateway e quem arca com chargeback. Só `hub_admin`.
  A tabela por empresa passa a ser o "padrão", que vale para toda venda sem regra.
- **Vendas por canal:** relatório mensal por empresa e canal, com alerta quando o canal do
  parceiro passa de `commission_partner_share_alert_pct` das vendas dele.
- Na tela da reserva, o card "Canal da venda" mostra o pacote e a prova da origem, e deixa corrigir
  o canal antes do pagamento. Ver [comissao-por-origem.md](./comissao-por-origem.md).

---

### 4.8 Usuários

**Rota:** `/manager/users` ✅ implementado (refeito em 16/09/2026).

**Objetivo:** reconhecer uma conta e decidir o que ela pode: papel de plataforma, vínculo com
empresa e se é testador (vê unidade em Rascunho no site).

#### Tabela

Paginada **no servidor** pela RPC `admin_list_users(p_search, p_limit, p_offset)` (só hub_admin,
migration `20261119140000`), 25 por página, busca por nome, e-mail, telefone (ignora máscara) ou
prefixo do id, com 300 ms de espera depois de digitar. Saiu da leitura direta de `profiles`
porque e-mail e telefone moram em `auth.users` (ADR-006: contato de terceiros só por RPC) e
porque 200 linhas no navegador truncam a lista.

Colunas: `Pessoa` (nome, e-mail, telefone, id curto) · `Papel` (select) · `Empresas` (badges,
clique remove o vínculo) · `Testador` (interruptor; hub_admin mostra "sempre") · `Último login`
(data e canal: E-mail, WhatsApp ou Google) · `Criado em` · `Ações` (Vincular empresa).

**Último canal de login:** o front registra a cada login pela RPC `record_login_channel`
(`profiles.last_login_channel`/`last_login_at`): OTP de e-mail, OTP de WhatsApp ou retorno do
Google. Para logins anteriores a 16/09/2026 a RPC dá um palpite: sessão OAuth é Google; OTP com
uma só identidade (e-mail ou telefone) é ela; senão a tela mostra "canal não registrado". O
Supabase não guarda o canal por sessão e `auth.identities.last_sign_in_at` não acompanha cada
login, por isso o registro é nosso.

Não existe formulário de criar usuário: a conta nasce no `/login` (passwordless) e o convite de
operador vai pela Edge `invite-company-member`.

---

### 4.9 Avaliações (moderação)

**Rota:** `/manager/reviews` (nav "Avaliações"). ✅ implementado — ver [reviews.md](./reviews.md) §5.

Lista **todas** as avaliações (o hub_admin vê até as despublicadas via RLS) com Nota · Autor ·
Unidade/Empresa · Comentário · Status. Toggle **Publicar/Despublicar** (UPDATE gateado por
`review_admin_moderate`; o trigger recomputa a nota da unidade) + filtro "só despublicadas".
Moderação **pós-publicação**: a review já entra publicada; o Manager remove abusos.

---

### 4.10 Configurações

**Rota:** `/manager/settings`

- **Geral:** nome da plataforma, logo, e-mail de suporte
- **Notificações:** configurar templates de e-mail por evento (booking created, cancelled, etc.)
- **Integrações:** tokens de API, webhooks
- **Segurança:** logs de acesso, 2FA obrigatório

---

### 4.11 Tarifas

**Rota:** `/manager/tarifas` (só `hub_admin`)

Editor da tabela global `public.fare` (Básica/Flex/Superflex), a fonte única de tarifa da
plataforma. Um card por tier, com preço, janela de cancelamento grátis, ativo, selo "popular",
rótulo e benefícios. A Básica é sempre grátis (preço não editável). A escrita passa pela RPC
`admin_set_fare` (gate `is_hub_admin()`); a mudança vale para todos os estacionamentos e reflete na
busca e no checkout (que leem `get_unit_fares`). O parceiro não edita tarifa (ver
[operator-panel.md](./operator-panel.md)). Decisão de 23/07 (ClickUp `86ajnxeym` + `86ajnxf04`).

---

### 4.12 Lotes mapeados

**Rota:** `/manager/lotes-mapeados` (só `hub_admin`) · ✅ implementado (E0.17-h, ago/2026)

Curadoria dos estacionamentos que a Movepark mapeou e que **não** têm contrato
(`prospect_location`, ADR-010). Tela **separada de Unidades** de propósito: uma lista é
inventário vendável, a outra é mapeamento que não transaciona, e misturar as duas é como
alguém acaba publicando reserva de vaga que ninguém prometeu.

Lista filtrável por destino, por estado e por busca, com três estados na cara: **rascunho**
(cadastrado, não aparece em lugar nenhum), **publicado** (está na página do destino agora) e
**convertido** (virou parceiro, saiu da vitrine, guarda a procedência). Colunas: lote e
distância ao terminal, endereço e telefone, `google_place_id`, notificado em, revisado em, e o
toggle de publicar, que é a ação mais frequente e por isso mora na própria linha.

Quatro regras que a tela não decide sozinha, porque o servidor recusa:

| Regra | Onde vive |
|---|---|
| Publicar exige endereço | constraint `prospect_location_publish_needs_address` **e** mensagem própria na RPC |
| Ficha convertida é somente leitura | as três RPCs de escrita recusam com `P0001` |
| Excluir é `delete` de verdade | a tabela não tem FK de `booking` apontando para ela, e essa é a graça |
| Só `hub_admin` escreve | `is_hub_admin()` em toda RPC, e recusa em vez de devolver vazio |

**Por que RPC e não PostgREST:** a migration `20261009000000` revogou o `select` da tabela e
reconcedeu 13 colunas, as que a página de destino renderiza (Q-021: o telefone é guardado e
não exibido). Grant de coluna não separa `hub_admin` de cliente logado, então `phone`,
`google_place_id`, `data_source`, os dois carimbos e `converted_location_id` são ilegíveis até
para o admin. A escrita veio junto porque o `.select()` que o supabase-js emite depois de um
insert esbarraria no mesmo corte.

Implementação: `20261017090000_manager_prospect_location.sql` (5 RPCs `manager_prospect_*`),
`src/features/prospect-locations/`, `src/routes/manager/lotes-mapeados.tsx`. Deduplicação
(D-009) aparece como **aviso**, não como bloqueio: colisão de `google_place_id`, colisão de
slug e vizinho a menos de 150 m. Dois lotes vizinhos existem de verdade em aeroporto, então
proximidade não pode barrar sozinha. Ver
[lote-mapeado-vitrine.md](./lote-mapeado-vitrine.md).


### 4.13 Destaques da home

**Rota:** `/manager/destaques` (só `hub_admin`) · ✅ implementado (out/2026)

Curadoria da vitrine da home. A unidade de curadoria é o **tipo de vaga**, não o
estacionamento ("Aeropark > Vaga Coberta"), porque o card da home é uma oferta: escolher só a
unidade deixaria de fora a decisão que muda o preço e a foto do card.

Substituiu o ranking por reservas que alimentava a seção até 31/10/2026. Ele contava `booking`
fechada no Hub, e isso deixou de medir qualquer coisa quando todo o catálogo vivo passou a
fechar no site do parceiro: das 18 unidades listadas, as 9 de empresa ativa são todas de
checkout externo, e o contador delas nasce zero. O efeito visível era o Aeropark Guarulhos, um
dos que mais vendem, nunca aparecer. O histórico completo do banco eram 55 reservas em 4
unidades, a última de 31/07/2026. Ver
[home-and-search.md §6b](./customer/home-and-search.md).

A tela lista os destaques na ordem em que saem na home, com contagem de quantos estão no ar.
Por linha: mover para cima e para baixo, um `Switch` que liga e desliga sem perder a posição,
link para a página pública e remover. Adicionar abre um combobox com busca sobre todo tipo de
vaga ativo de unidade publicável de empresa ativa, já sem o que está na lista (a tabela é
`unique` no tipo de vaga).

Dois avisos que a tela dá e o banco não daria sozinho:

- **"Fora do ar"** na linha cujo destaque deixou de ser publicável depois de curado (empresa
  desativada, unidade despublicada, tipo de vaga desativado). A curadoria é só uma FK, e sem o
  aviso o card sumiria da home sem ninguém entender por quê.
- **"sem tabela de preço"** no candidato que entraria na lista sem virar card, porque o card
  não monta sem o "a partir de".

Sem nenhum destaque ativo a seção não renderiza na home, e a tela diz isso no estado vazio. Não
existe fallback automático de propósito: um fallback traria de volta o ranking que foi retirado.

Implementação: `20261031090000_home_featured_offer.sql` (tabela `home_featured_offer`, RLS só de
`hub_admin`, RPC pública `home_featured_offers` com o gate de publicação),
`src/features/home/featuredApi.ts`, `src/features/home/featured.logic.ts`,
`src/routes/manager/destaques.tsx`. Testes: `supabase/tests/home_featured_offer.test.sql`
(gate + grants), `featured.logic.test.ts` (ordenação) e `featuredApi.test.tsx` (contrato de rede).

---

### 4.14 White-label (08/10/2026)

Rota `/manager/white-label` (`src/routes/manager/white-label.tsx`), item "White-label" na seção
Operação. Mostra a saúde da integração com os sites dos parceiros: resumo com os motivos de
`wl_integration_health`, envios ao site do parceiro que falharam ou estão parados (com o HTTP, o
erro e o botão "Reenviar") e cada vaga mapeada com o estado da leitura de vendas e do espelho de
preço (com a mensagem do último erro e o botão "Conferir preço agora"). Lê tudo da RPC
`manager_wl_health` (hub_admin). Spec: `shared-availability.md` § Saúde da integração.

### 4.15 Automação de marketing (25/11/2026)

Perfis e funil, leads, segmentos, campanhas e cupons, em `/manager/marketing`. Regras em
[marketing-automation.md](./marketing-automation.md) e [marketing-rfm.md](./marketing-rfm.md). Desde
25/11/2026 a mesma Automação está no MCP do Manager ([marketing-mcp.md](./marketing-mcp.md)), e a
bolinha de IA da tela está desenhada em [assistente-marketing.md](./assistente-marketing.md).

## 5. Componentes Adaptados do Design System

| Airbnb Token | Uso no Manager Panel |
|---|---|
| `{colors.primary}` (#ff385c) | substituir por `{colors.mp-primary}` (Movepark brand) |
| `{colors.canvas}` (#ffffff) | mantém white |
| `{colors.ink}` (#222222) | mantém |
| `{colors.surface-soft}` (#f7f7f7) | sidebar background, table rows alternados |
| `{rounded.md}` (14px) | cards de empresa, modais |
| `{rounded.sm}` (8px) | botões, inputs |
| `{component.reservation-card}` | KPI cards do dashboard |
| `{component.date-picker-day}` | filtro de período nas reservas |
| `{typography.display-md}` | títulos de seção |
| `{typography.body-sm}` | meta de tabelas |

---

## 6. Estados de UI

- **Loading:** skeleton screens nas tabelas e KPI cards (retângulos com shimmer em `{colors.surface-soft}`)
- **Empty state:** ilustração + texto encorajador ("Nenhuma reserva encontrada para esse período") + CTA secundário
- **Error state:** inline com `{colors.error}` e ícone de alerta
- **Success toast:** bottom-right, auto-dismiss 4s

---

## 7. Responsividade

| Breakpoint | Comportamento |
|---|---|
| Mobile < 744px | Sidebar colapsa para bottom navigation (ícones) |
| Tablet 744–1128px | Sidebar colapsa para ícones + tooltip on hover |
| Desktop > 1128px | Sidebar completa (240px) |

---

## 8. Open Points

- [ ] Definir paleta de cores Movepark (primary, secondary)
- [ ] Definir fonte (Inter como substituto do Cereal até ter fonte própria)
- [ ] Estratégia de `dynamic` pricing — escopo futuro ou MVP?
- [ ] Integração com gateway de pagamento para faturamento automático
- [ ] Nível de detalhe do log de auditoria

### Link de acesso ao Recebimento (23/09/2026)

Em **Financeiro › Recebedores**, empresa sem KYC tem o botão **Link de acesso**: gera a URL
`movepark.co/acesso/<segredo>` que faz o dono entrar logado e cair no cadastro de recebimento.
A URL fica guardada e pode ser copiada de novo, vale até a empresa terminar ou até ser revogada,
e o diálogo mostra quantas vezes foi aberta. Ver [link-de-acesso-recebimento.md](./link-de-acesso-recebimento.md).

### Chamados do cliente (25/09/2026)

Na reserva do Manager, o card **Chamados do cliente** lista os chamados abertos pela reserva no
site (motivo, mensagem, estado) com **Encerrar chamado** (hub_admin). Em **Conversas**, a conversa
do chamado sobe ao topo com o selo `Chamado CH-XXXXXX` e o agente fica mudo até alguém devolver.
Ver [chamado-de-atendimento.md](./chamado-de-atendimento.md).

## Ficha da reserva: estado em uma frase e origem (02/10/2026)

Achado do Kallef na MP-EE8890: "Expirada" era um selo miúdo no canto e o card de valores dizia
"O cliente pagou" numa reserva nunca paga. Três mudanças na ficha (Manager e Operator):

- **Faixa de estado** logo abaixo do título (`BookingStateBanner`, lógica em
  `bookingState.logic.ts`): título e motivo pelo status da reserva e do dinheiro ("Expirada sem
  pagamento: o cliente não pagou até X e a vaga foi liberada. Nada foi cobrado", "Paga no PIX em X",
  "Cancelada e devolvida: R$ Y devolvidos", "Aguardando pagamento até X"), com a borda na cor do
  estado.
- **Card Valores** só diz "O cliente pagou" quando pagou (`customerBlockCopy`): "O cliente vai
  pagar", "Valor da reserva (não pago: a reserva expirou)", "O cliente pagou e foi devolvido"; o
  bloco do estacionamento diz "não entra: a reserva não foi paga" em vez de "entra quando o
  pagamento for aprovado".
- **Origem** no card Canal da venda: "Onde reservou" com rótulo humano de `booking.origin`
  (`bookingOriginLabel`: site pela busca, pelo destino, por link direto, white-label, API, Mia pelo
  MCP, Mia no WhatsApp, assistente do site), chips com utm_source/medium/campaign e, para o Manager,
  o acordeão "Ver todos os parâmetros de origem" com tudo que `booking.attribution` guarda (página
  de entrada, referrer, data do clique, chave de API). Sem UTM, a ficha diz isso em vez de esconder.
