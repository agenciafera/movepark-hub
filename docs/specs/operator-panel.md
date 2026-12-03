# Operator Panel — Spec

> Painel para os estacionamentos parceiros gerenciarem suas próprias operações.  
> Design base: Airbnb design system (a ser recolorido com brand Movepark).

---

## 1. Visão Geral

O **Operator Panel** é o painel de cada empresa parceira (ex: Nationpark, Aerovalet). O operador enxerga **apenas os dados da sua própria empresa** — sem acesso a outras empresas ou configurações globais da plataforma.

**Acesso:** usuários com role `company_operator` vinculados a uma empresa.

---

## 2. Roles & Permissões

### Modelo de papéis da plataforma (decisão jun/2026 — Pedro/PO)

O Hub tem **três papéis** no enum `user_role`, que cobrem as três audiências do produto:

| Role | Audiência | Onde loga | Painel |
|---|---|---|---|
| `customer` | Cliente final (usuário comum) | `/entrar` (passwordless) | Conta do cliente (`/account`) |
| `company_operator` | **Dono do estacionamento** (parceiro) | `/login` (senha) | Operator Panel (`/operator`) |
| `hub_admin` | **Super admin Movepark** (equipe interna) | `/login` (senha) | Manager (`/manager`) |

> **Por quê só esses três:** as três figuras de negócio — usuário comum, dono do
> estacionamento e super admin da Movepark — **já estão resolvidas pelo login**: cada
> papel cai no seu painel via `RequireRole`/`effectiveRole`, com RLS isolando por
> empresa (`current_company_ids()`) e `is_hub_admin()` para o backoffice. Não há
> distinção formal **dono vs. operacional** *dentro* de uma mesma empresa hoje:
> todo usuário vinculado a uma `company` via `profile_company` é `company_operator`
> com acesso total à empresa.

**Sub-papéis dentro da empresa (dono vs. operacional) — adiado.** Quando o parceiro
precisar de usuários com permissões diferentes (ex.: operacional sem acesso a
financeiro/repasses), será preciso um modelo de staff: coluna de papel em
`profile_company` (ou enum estendido), reflexo em `effectiveRole`/escopo, RLS de
escrita por papel e UI de "Usuários da Empresa". Planejado em atividade dedicada
(ver Backlog) e na pendência do `CLAUDE.md` ("Decisão sobre modelo de staff/backoffice").

| Role | Descrição |
|---|---|
| `company_operator` | Acesso total à própria empresa — único role neste painel |

> Isolamento por empresa é garantido no backend — o token JWT carrega o `company_id`
> e o RLS resolve a empresa via `current_company_ids()`.

---

## 3. Navegação

### Sidebar (desktop)

```
Logo Movepark Hub
[Nome da Empresa]
────────────────
Dashboard
Reservas
Localizações
  └─ Tipos de Vaga
Ocupação
Serviços
Cupons
FAQ
Relatórios
Configurações
────────────────
[Avatar] Operador name
```

### Top Bar

- Logo + nome da empresa (breadcrumb leve)
- Seletor de localização (se a empresa tiver mais de uma) — dropdown pill
- Ícone de notificações
- Avatar + menu

---

## 4. Screens

---

### 4.1 Dashboard

**Rota:** `/operator` · ✅ implementado (design "Dashboard Operador v2", jul/2026)

**Objetivo:** o parceiro abre o painel e sabe, sem clicar, como o período foi e o que
acontece hoje.

**Filtro de período:** o mesmo `PeriodPicker` do Manager (§4.0 de
[manager-panel.md](./manager-panel.md)): hoje, ontem, semana, mês, ano, intervalo no
calendário e comparação. Ele fica no cabeçalho e vale para todos os blocos de período.

**Escopo (ADR-005):** o painel espelha o escopo, igual à sidebar. `finance:read` libera
receita, gráfico e RevPAR; `payouts:read` libera o saldo; `reviews:read` libera avaliações;
`finance:write` libera editar a meta. O papel Operação não vê dinheiro, e desde 23/11/2026 isso vale
nos dados, não só na tela: sem `finance:read` a reserva vem pelas RPCs do balcão (`operator_*`), que não
devolvem valor (ver `permissions.md`, "Dinheiro da reserva").

#### Linha 1

| Bloco | O que mostra |
|---|---|
| **Leitura do período** | Uma frase sobre o que os números dizem, em card navy |
| **Receita do período** | Realizado em card violeta, com a barra de meta |
| **Ocupação** | Medidor de meia-lua dos próximos 7 dias (hoje até hoje + 6), em média por dia: vagas ocupadas de quantas a unidade tem, e a folga diária |
| **Ocupação por dia** | Barras por dia do período com os carros no pátio, Hub e site empilhados (o site só para quem tem white-label), a linha da capacidade, a ocupação média e o dia mais cheio. Vale para todo papel com `occupancy:read`; não mostra dinheiro |

> **A ocupação conta o que o pátio vende, não só o Hub.** Desde 13/11/2026 o dashboard lê a RPC
> `location_occupancy_daily`, que conta direto das reservas: `booking` (Hub) e `wl_booking` (o
> espelho do site). Antes a parte do site vinha de `external_booked_count`, que só existe para
> empresa com a sincronização de disponibilidade ligada, e a Aerovalet Congonhas, com 182 reservas
> pagas no site em 30 dias, aparecia zerada. Onde a sincronização existe os números batem
> (Virapark, 05/11: 1.064 pelo espelho, ~1.077 pela sincronização). A regra de datas é a do
> `booked_count`, então o gráfico bate com a grade de `/operator/occupancy`. O card mostra a **média por dia**, não o
> total vaga-dia do período: em 08/10/2026 a Abbapark aparecia com "53 de 1.720 vaga-dia"
> (3%), que eram três tipos de vaga (80 + 120 + 15) somados em 8 dias e só as reservas do
> Hub. Contando o WL, a semana estava em 45% (97 de 215 vagas por dia). O RevPAR continua
> dividindo pela capacidade vaga-dia do período, que é a base certa dele.

> **A leitura nunca é escrita à mão.** `periodInsight()` escolhe entre um conjunto fechado
> de frases, cada uma com a condição que a torna verdadeira: nada pago, receita empilhada
> no fim do período, conversão baixa, ou o retrato sem adjetivo. Quando nenhuma condição se
> sustenta, a função devolve `null` e o card diz que ainda não há leitura. Frase genérica
> sobre número é pior que nenhuma frase.

#### Linha 2

- **Receita por dia do pagamento:** área no período escolhido, com o melhor dia destacado no
  cabeçalho. Alternância **Pagamento | Check-in** (23/11/2026, `?data=checkin` no endereço; o
  **padrão é Pagamento**). Antes o gráfico só agrupava por check-in, então a venda de hoje para
  viajar na semana que vem caía num dia futuro, fora do período, e o gráfico de hoje ficava parado
  o dia inteiro. Por pagamento, a reserva conta no dia em que o pagamento caiu (`payment.paid_at`
  com `kind = 'booking'`, fuso de Brasília), só nas **diárias** (sem o plano da Movepark, a mesma
  base da visão por check-in); cobrança em dobro conta uma vez. O total do gráfico sai do próprio
  gráfico; o card "Receita do período", a meta e a leitura do período seguem por check-in. No
  white-label vale a data da compra. A consulta recarrega a cada 60 s com a tela aberta
  (`useRevenueByPaymentDay`, também usada pelo Manager). **Quem vê:** só quem tem `finance:read`
  (Dono, Gerente e Financeiro). O balcão (papel Operação) não vê o gráfico nem o seletor, e a tela
  nem pede os valores (23/11/2026). A contagem do período (reservas, diárias vendidas, permanência,
  canal, próximas reservas, agenda do dia) vem da RPC `operator_booking_facts`, só com datas e status.
- **Reservas pagas:** o número, a conversão sobre o criado e a quebra por situação. O
  denominador é toda reserva criada no período, então `expired` (abandono) aparece do lado
  de `cancelled` em vez de sumir.

#### Linha 3

- **Qualidade da operação:** antecedência, permanência, no-show e cancelamento, com a
  referência de mercado ([dashboardMetrics.logic](../../src/features/dashboard/dashboardMetrics.logic.ts)).
- **Cards de apoio:** RevPAR, reservas futuras, saldo a repassar e avaliações, cada um sob
  o seu escopo.
- **Origem das reservas:** site x API.
- **Agenda do dia (refeita em 11/11/2026, `DayAgendaPanel`):** tira de 7 dias navegável e a
  lista do dia agrupada por hora, **só nas horas que têm evento** (a grade de hora em hora vazia
  era o scroll comprido). Entra só o que vai acontecer no pátio: `confirmed`, `checked_in`,
  `completed` e `no_show` (`AGENDA_STATUSES`); pendente, expirada e cancelada ficam fora.
  Chegada e saída são eventos separados, cada um no seu horário e com ícone próprio (antes a
  saída aparecia no horário da chegada, com o rótulo "Chegada"), e a data é comparada no fuso
  local (chegada às 22h não cai mais no dia seguinte). Os contadores de chegadas e saídas filtram
  a lista; hoje, ela abre rolada na próxima hora; cada linha abre a reserva, e o rodapé leva à
  lista de reservas com as chegadas do dia.

#### Meta de receita

A meta é da empresa (`company.monthly_revenue_goal_cents`, em centavos) e nula quer dizer
"sem meta": o card mostra só o realizado, sem barra, em vez de inventar um alvo. Quem tem
`finance:write` edita direto no card. A escrita passa pela RPC `operator_set_revenue_goal`
(SECURITY DEFINER, gate `member_has_scope`), e valor zero limpa a meta em vez de gravar
R$ 0,00. Migration `20260918000000_company_revenue_goal.sql`, pgTAP `revenue_goal.test.sql`.

> A linha `('owner', 'finance:write')` em `company_role_scope` não é opcional:
> `member_has_scope`, que é o gate real das RPCs, lê o pacote do papel e **não** dá o
> catálogo inteiro ao dono como o `current_member_scopes` faz. Sem ela o próprio dono seria
> barrado. Todo escopo novo de empresa precisa da linha do dono.

---

### 4.2 Reservas

**Tela da reserva (18/09/2026): `/operator/bookings/:code`.** Clicar numa linha abre a mesma
tela do Manager (`BookingDetailView`), no lugar da ficha lateral: os dois status (o da reserva e o
do dinheiro), Reserva, Linha do tempo, **Valores** e as ações. O que muda para o estacionamento:
em Valores o número grande é o **valor das diárias**, e "Sua parte" fecha a conta diárias menos
comissão (e cupom, abatimento de dívida e taxa do gateway quando forem dele) no que ele recebe e
quando entra no saldo. O total cobrado do cliente sai do destaque e vira uma nota pequena, com plano
e juros somados como "taxas e custos da plataforma"; a coluna da Movepark e o rastro da Pagar.me
não aparecem. Na ficha, "Valor total" vira "Valor das diárias".

**Visão de parceiro (08/10/2026).** Na reunião de 08/10 apareceu o risco de o parceiro questionar
a comissão ao ver R$ 136,50 (total com plano) no lugar de R$ 111,60 (diárias). Regra: toda tela do
operador fala em **diárias e líquido**, nunca no total cobrado. Valem a tela da reserva
(`partnerMoneyView`), a coluna "Diárias" da lista, o relatório (Diárias no período, Você recebe,
CSV com `diarias` e `voce_recebe`) e a receita do dashboard (`bookingParkingAmount`). A lista
mostra só reserva que virou venda (`partnerSeesBooking`): expirada, aguardando pagamento, recusada
e cancelada sem pagamento ficam só para o time Movepark. O funil de status agregado do dashboard e
do relatório segue contando todos os status (é a base da taxa de conversão). O bloco **Operação** traz confirmar, check-in, check-out, não compareceu e trocar
placa; **Cancelar** pede confirmação e o servidor decide a elegibilidade. Devolução pendente
avisa que é com a equipe da Movepark, sem ação para ele.

**O balcão (papel Operação) não vê dinheiro nesta tela (23/11/2026).** O servidor só entrega valor
de reserva e de pagamento a quem tem `finance:read` (Dono, Gerente, Financeiro; ver `permissions.md`,
"Dinheiro da reserva"), então para a Operação a lista e o detalhe vêm das RPCs `operator_bookings_by_ids`
e `operator_booking_by_code` e a tela **não mostra**: a coluna "Diárias" da lista, o "Valor das
diárias" na ficha, o card de Valores (com "Sua parte", comissão e taxa do gateway), o card de
comissão, o valor nos textos de estorno e o resumo de recebido. O que o balcão precisa fica: cliente,
telefone, placa, datas, situação e forma do pagamento, a proteção de voo (com o excedente que ele
cobra) e as operações (confirmar, check-in, check-out, não compareceu, trocar placa), que gravam pela
RPC `operator_set_booking_status` (escopo `bookings:write` ou `bookings:checkin`). A agenda do dia
(`operator_day_agenda`), a contagem do período, o funil e o check-in por QR (§4.6b) seguem o mesmo
caminho. Quem tem `finance:read` vê e usa tudo como descrito acima.

**Operação com valores (papel `operator_amounts`, 03/12/2026) vê só as diárias.** Pedido da Pare
Seguro: o balcão deles confere a reserva por quantas diárias, quanto cada uma e a soma, e não pode
ver valor pago, plano, comissão ou repasse. O papel é o pacote de Operação mais o escopo
`bookings:amounts`; a pessoa continua no caminho do balcão, mas as RPCs devolvem o `price_breakdown`
reduzido às linhas de vaga, então a lista mostra a coluna "Diárias" (com "4 × R$ 27,90" embaixo), o
detalhe mostra "Valor das diárias", e nada mais de dinheiro aparece: sem "Valor pago", sem card de
Valores, sem comissão, sem botão de taxas. A planilha sai com `Diárias (R$)`, `Qtd. diárias` e
`Valor da diária (R$)`, sem `Valor pago (R$)`. Para a Operação pura, a lista e a planilha não têm
coluna de dinheiro nenhuma (até 03/12/2026 a lista mostrava o total pago, e a planilha saía com
"Diárias (R$)" em 0,00: era a reserva sem preço entrando nas colunas de valor). Ver `permissions.md`,
"Dinheiro da reserva". O hook é `useSeesBookingAmounts()`.


**Rota:** `/operator/bookings`

**Objetivo:** gestão completa das reservas da empresa.

#### Filtros

- Localização (se múltiplas)
- Status: `pending` · `confirmed` · `active` · `completed` · `cancelled`
- Tipo de vaga
- Check-in: o mesmo `PeriodPicker` do dashboard (03/12/2026), com os atalhos (hoje, semana, mês)
  e o calendário que fecha o intervalo em dois cliques. Abre em "Todas as datas", que é o padrão
  da lista (o pátio vê quem chega sem recorte). No endereço vai `periodo=<atalho>`, ou
  `periodo=custom&de=&ate=` no personalizado. Substituiu os dois campos de data "Check-in entre",
  em que o operador preenchia a entrada e esperava a lista filtrar enquanto a saída seguia vazia:
  link antigo só com `de`/`ate` continua valendo e vira personalizado.
- Linha do recorte, entre os filtros e a tabela (03/12/2026): quantas reservas e de que
  datas ("62 reservas · check-in nesta semana (30 de novembro a 6 de dezembro de 2026)"). É o
  que o Exportar vai levar, e aparece também na lista padrão ("check-in em todas as datas"),
  porque o operador clicava em Exportar sem saber de que período era a planilha. A lista do
  Manager tem a mesma linha, pela data da compra.
- Busca por nome, e-mail ou ID

#### Tabela de Reservas

Colunas padrão: `Reserva` · `Criada em` · `Canal` · `Cliente` · `Unidade` · `Tipo de vaga` ·
`Estadia` · `Pagamento` · `Diárias` · `Valor pago` · `Status` · `Voucher`. Opcionais: `Placa`, `Telefone`, `E-mail`.
Por escopo (03/12/2026): `Valor pago` só com `finance:read`; `Diárias` só com `bookings:amounts`
(Dono, Gerente, Financeiro e Operação com valores). A Operação pura não vê nenhuma das duas.

- **Tipo de vaga (27/11/2026).** Coluna nova, ligada por padrão, logo depois de Unidade (no Manager,
  de Estacionamento), também para quem já tinha salvo a escolha de colunas. Na reserva do Hub o nome
  vem do item de vaga (`booking_item` com `item_type = parking` → `parking_type.name`: "Vaga
  Coberta", "Vaga Descoberta"...), pelo select da lista (`items:booking_item(item_type,
  parking_type(name))`); na do site, de `parking_type_name` do pedido. O balcão, que não lê
  `booking_item`, recebe os itens pela RPC `operator_bookings_by_ids`, que passou a pedir
  `counter_booking_json(id, true)`: só o tipo do item e o nome do tipo de vaga, sem preço. O CSV
  ganha a coluna `Tipo de vaga` depois de `Unidade`. Na mesma entrega o cliente perdeu a escrita em
  `booking_item` (ver permissions.md, "Dinheiro da reserva"). Migration `20261209120000`, pgTAP
  `tipo_de_vaga_na_lista`.

- **Diária e o que explica o valor pago (26/11/2026).** "Diárias" e "Valor pago" pareciam o mesmo
  número com valores diferentes. Embaixo das diárias sai quantas e quanto cada uma ("8 × R$ 18,90");
  no pacote, que não fecha na multiplicação, "29 diárias, média de R$ 12,07". Embaixo do valor pago
  sai o que leva das diárias a ele: "+ plano Flex R$ 12,90", "- cupom R$ 10,00". Tudo sai do
  `price_breakdown` (`dailyRate`, `paidNote` em `unifiedBookingRow.logic.ts`); a reserva do site não
  tem esse detalhe. O CSV ganha `Qtd. diárias`, `Valor da diária (R$)` e `Valor pago (R$)`. O Manager
  passou a usar as mesmas duas colunas (antes tinha só `Valor`, o total). Desde 03/12/2026 a planilha
  espelha a tela por escopo: `Valor pago (R$)` sai para quem lê dinheiro (`finance:read`; a decisão
  de 02/12 de dar a coluna só ao hub_admin foi revista, porque o Gerente e o Dono perdiam na planilha
  o que a tela mostra a eles), as três colunas de diárias saem para quem tem `bookings:amounts`, e o
  balcão puro não leva coluna de dinheiro (`valueMode: "none"`).

- **Colunas por pessoa (11/11/2026).** O botão **Colunas** liga, desliga e reordena as colunas
  (`Reserva` não sai). A escolha fica **no usuário, no banco** (`profiles.preferences.ui`, chave
  `bookings_table.operator`; no Manager, `bookings_table.manager`), gravada pela RPC
  `set_my_ui_preference`, que mexe só nessa chave e não apaga o resto do JSON. Vale em qualquer
  navegador. Coluna que deixar de existir é descartada; coluna nova entra logo depois da vizinha
  que vem antes dela no catálogo, com o padrão dela (desde 13/11/2026; antes entrava no fim).
  "Restaurar padrão" apaga a escolha. Regra pura em `bookingColumns.logic.ts`.
- **Voucher na lista (11/11/2026).** Botão **Abrir** na coluna Voucher, nos mesmos status do
  detalhe (`canDownloadVoucher`). Reserva do Hub gera o PDF na Edge `voucher-pdf`; reserva do
  site abre o PDF que o site emitiu (buscado no clique por `wl_booking_detail`). A aba abre no
  clique, antes do PDF ficar pronto, para o navegador não bloquear como popup.

- **Ordem fixa: data da compra, mais recente primeiro** (`created_at desc`, 05/10/2026). O filtro de
  período continua recortando pelo check-in; só a ordem segue a compra, para a reserva recém-feita
  aparecer no topo.
- Export CSV: a mesma consulta da tela, página a página no teto da RPC (`bookings_list_page`
  corta em 200 por chamada), andando pelo total que ela informa. Até 03/12/2026 o export pedia 500,
  recebia 200 e parava: uma lista de 250 reservas saía com 200 na planilha.
  **Dizer antes, não depois (03/12/2026):** o botão mostra quantas vão sair ("Exportar 250
  reservas") e fica desligado com zero; acima do teto de 10.000 a decisão vem antes do download,
  num diálogo com duas saídas (encurtar o período, ou levar as 10.000 mais recentes); o andamento
  aparece num toast enquanto a planilha é montada; e o nome do arquivo carrega o recorte
  (`reservas-checkin-30-11-2026-a-06-12-2026.csv`, `reservas-checkin-todas-as-datas-ate-03-12-2026.csv`),
  porque metadado dentro do CSV quebra importação. Vale igual no Manager (`reservas-rede-compra-…`).
  Exportação no servidor, sem teto e assíncrona por e-mail, fica para quando uma lista real bater
  em 10.000 (ver backlog).
- Click na linha → drawer lateral (ver 4.2.1)
- Ações inline: confirmar · cancelar (com permissão)

#### Dias a mais na reserva (26/11/2026)

Card **Dias a mais** no detalhe da reserva do Hub (Operator e Manager), em reserva confirmada, no
pátio ou concluída. Serve para o balcão cobrar quem sai depois do combinado: mostra a estadia
reservada e cada dia seguinte (uma semana aberta, até 30 no botão) com o total de tabela e o valor a
cobrar, e um campo **Saída real** que conta as diárias com a tolerância da unidade e diz quanto
cobrar. A conta é a da troca de datas (`booking-modifications.md` §8.6): diferença entre as durações
pela tabela da compra (`booking.price_by_days`), ou pela de hoje em reserva anterior a 17/11/2026.
**O balcão vê o card**, porque é ele quem cobra: a RPC `booking_extra_days_table` devolve só preço
de tabela, nunca o que a reserva pagou. Com a proteção de voo acionada o card sai, porque o
excedente segue a conta dela (diária congelada a partir da saída coberta). A ficha mostra também a
diária ao lado do "Valor das diárias" (Manager: campo "Diária"). Código em `ExtraDaysCard.tsx` e
`extraDays.logic.ts`.

**Cobrar pelo Hub (26/11/2026, parte 2).** Depois do horário de entrada, quem tem `bookings:write`
vê, embaixo do valor a cobrar, o botão **Cobrar pelo Hub**: a saída da reserva passa para a saída
escolhida e a diferença vai num PIX dividido como a reserva (`ExtendStayPanel`, regra em
`booking-modifications.md` §8.8). Cobrar na retirada, por fora do Hub, continua valendo. Em unidade
cuja cancela recebe as reservas (Cloudpark), a tela avisa que a cancela só libera a placa até a
folga de saída (1 hora) e que, depois disso, a portaria valida a saída no sistema da Cloudpark sem
cobrar de novo.

#### Alterar reserva pelo cliente (26/11/2026)

Card **Alterar reserva** no detalhe da reserva do Hub (Operator e Manager), em reserva confirmada,
antes da entrada, para quem tem `bookings:write` (Dono, Gerente, Operação): **Alterar datas**, com a
diferença pela tabela da compra cobrada por PIX ou devolvida na hora, e **Fazer upgrade** de plano,
por PIX. Na Básica, alterar datas cobra junto o upgrade para o Flex. O PIX aparece com QR, código
para copiar e mensagem pronta para o WhatsApp, e a tela avisa quando ele entra. O balcão vê só a
diferença, nunca o total. Cancelar passou a exigir `bookings:cancel` e Trocar placa
`bookings:write` também no Operator (antes todo membro via os dois, e o Financeiro cancelava com
estorno). Regra completa em `booking-modifications.md` §8.7.

#### 4.2.1 Drawer — Detalhe da Reserva

Layout em 2 colunas:

**Esquerda — Dados do Cliente**
- Nome, e-mail, telefone
- Foto do veículo (se disponível)
- Placa
- Observações

**Direita — Dados da Reserva**
- Tipo de vaga, localização
- Datas e horários
- Valor total + breakdown de taxas
- Timeline de status (histórico de eventos)

**Ações no drawer:**
- Confirmar reserva
- Marcar como check-in realizado
- Marcar como check-out realizado
- Cancelar (com motivo) — abre modal de confirmação
- Adicionar nota interna

---

### 4.2b Reservas não concluídas (`/operator/recovery`, 12/11/2026) ✅

A lista de **Reservas** só mostra o que virou venda (`partnerSeesBooking`). Abandono fica numa tela
à parte, pedida pela Pare Seguro: quem começou uma reserva, não pagou e ainda vai viajar, para o
parceiro ligar. É a regra **Recuperável** de [booking-flow.md](./booking-flow.md), calculada na RPC
`operator_recoverable_bookings`: uma linha por pessoa, sem quem comprou depois, ordenada pela entrada
mais próxima.

- **Colunas:** pessoa (nome, telefone com atalho do WhatsApp, e-mail), código, tipo de vaga e
  diárias, tentativas, entrada, saída, valor, onde parou e origem (Site, Página do destino, Mia no
  WhatsApp). Origem `whatsapp-bot` ganha o selo "Falou com a Mia".
- **CSV:** "Baixar lista (CSV)" chama a RPC de novo com `p_export = true`, que registra a exportação
  em `booking_recovery_export`. Mesmo formato dos outros CSVs (`;`, BOM, valor com vírgula).
- **Aviso de uso** na tela: os contatos são de quem ainda não é cliente; uma conversa por pessoa,
  só sobre a reserva que ela começou.
- **Acesso:** escopo `bookings:recovery` (Dono e Gerente) na rota, no item "Não concluídas" da
  sidebar e na RPC. O Manager vê a mesma lista em Empresas › "Não concluídas"
  (`/manager/companies/:companyId/recovery`), com o código levando à tela da reserva.

### 4.3 Localizações

**Rota:** `/operator/locations`

**Objetivo:** visualizar e editar dados das próprias localizações.

#### Lista de Localizações

Cards com: nome · endereço · status · capacidade total · ocupação atual

> Criar/deletar localização não está disponível para o operador — apenas a Movepark gerencia isso.

#### Editar Localização

Campos editáveis pelo operador:
- `name` (nome de exibição)
- `address`
- Horários de funcionamento (abertura/fechamento por dia da semana)
- Instruções de acesso (texto livre — exibido ao cliente após reserva)
- Fotos (upload, ordenável)

---

### 4.4 Tipos de Vaga

**Rota:** `/operator/locations/:id/parking-types`

**Objetivo:** visualizar e ajustar preços dos próprios tipos de vaga.

#### Lista de Tipos de Vaga

Tabela com: `Nome` · `Code` · `Estratégia` · `Preço` · `Status`

> Operador pode **editar preços** e **ativar/desativar** tipos de vaga, mas não pode criar novos codes — apenas a Movepark cria codes novos.

#### Editar Tipo de Vaga

Campos editáveis:
- `name` (nome de exibição para o cliente)
- `status` — toggle
- **Capacidade** (`capacity`) — edição inline.
- **Regras de reserva** (diálogo "Regras de reserva", ✅ implementado): `near_capacity_threshold` +
  `near_capacity_message` (aviso de quase-lotação), `has_minimum_stay`/`minimum_stay_value`/
  `minimum_stay_unit` (estadia mínima) e `has_minimum_date`/`minimum_date` (data mínima de entrada).
  Persistem via UPDATE direto (RLS `lpt_operator_update`); são aplicados no `create_booking_atomic`
  e exibidos ao cliente via `check_availability`. Ver [capacity-rules.md](./capacity-rules.md).
- **Precificação** (dependendo da estratégia configurada pela Movepark):
  - `fixed_daily`: edita `price_per_day`
  - `fixed_bracket`: edita tabela de faixas

---

### 4.4b Ocupação

**Rota:** `/operator/occupancy` (nav "Ocupação"). ✅ implementado — ver [capacity-rules.md](./capacity-rules.md).

Seletor de unidade + período → tabela/heatmap de **vagas reservadas por data**
(`booked/capacity`, % cheio) por tipo de vaga, via RPC `operator_location_occupancy(location_id,
from, to)` (`SECURITY DEFINER`, gateada por `profile_company`/`hub_admin`). Reservas `pending`
seguram a vaga até pagar ou expirar (o cron `expire-pending-bookings` libera abandonadas).

**Período (03/12/2026):** o mesmo `PeriodPicker` do dashboard, no horizonte de **futuro**
(`horizon="future"`: hoje, amanhã, esta semana, semana que vem, próximos 7, 14, 30 e 90 dias, este
mês, mês que vem, personalizado), porque a tela programa o que vem e não mede o que passou. Abre em
"Próximos 14 dias", os mesmos 14 dias que os dois campos "De"/"Até" abriam. Vai no endereço
(`periodo=next14`, ou `periodo=custom&de=&ate=`). Um dia só ("Hoje") consulta com `from = to`.

---

### 4.5 Serviços Adicionais

**Rota:** `/operator/addons`

**Objetivo:** o operador gerencia o catálogo de serviços extras da empresa (ex: lava-jato) e habilita/precifica cada um por unidade — fora do onboarding.

#### Catálogo (tabela)

Colunas: `Serviço` (nome + descrição) · `Preço base` · `Unidades ativas` · `Status` · `Ações`.

- **Novo serviço / Editar** → dialog com `name` (obrigatório), `description`, `base_price`, `is_active` (toggle) e `sort_order`. Persiste via RPC `operator_upsert_addon` (o `code` é slugificado do nome na criação).
- **Disponibilidade** → dialog que lista todas as unidades da empresa, cada uma com toggle de ativação e preço opcional por unidade (em branco = usa o `base_price`). Persiste via RPC `operator_set_location_addon` (`price_override`).
- **Excluir** → RPC `operator_delete_addon`. Bloqueado se o serviço já foi usado em alguma reserva (`booking_item`) — nesse caso, oriente a desativar em vez de excluir.

> **Escopo & escrita:** as tabelas `add_on_service` / `location_add_on_service` não têm RLS de escrita direta. Toda escrita passa pelas RPCs `SECURITY DEFINER` acima, que validam o vínculo `profile_company` (ou `hub_admin`) via `addon_assert_company_access`. Leitura: o operador vê os próprios serviços (inclusive inativos); o catálogo público (`anon`) só vê `is_active = true`.

> Os serviços selecionados pelo cliente entram na reserva como `booking_item` (`item_type = 'add_on'`) — ver [booking-flow.md](./booking-flow.md) e [database-schema.md](./database-schema.md).

---

### 4.6 Promoções (Cupons & Descontos)

**Rota:** `/operator/coupons` — página "Promoções" com **abas Cupons | Descontos** (item de nav "Promoções"). ✅ implementado.

**Objetivo:** o operador gere as promoções da empresa em dois pilares — **cupons** (código que o cliente digita) e **descontos automáticos** (regra aplicada direto no preço, sem código). Motor: [coupon-rules.md](./coupon-rules.md) + [discount-rules.md](./discount-rules.md).

#### Aba Cupons — `/operator/coupons`

#### Catálogo (tabela)

Colunas: `Código` · `Desconto` (ex: `10%` ou `R$ 5,00`) · `Validade` (janela `valid_from`–`valid_until`) · `Usos` (`times_used / max_uses`) · `Status` · `Ações`.

- **Novo cupom / Editar** → dialog: `code` (UPPERCASE, único na empresa), `description`, `discount_type` (percent/fixed), `discount_value` (percent ≤ 100), `valid_from`/`valid_until` (opcionais), `max_uses` (opcional), `is_active`. Persiste via RPC `operator_upsert_coupon`.
- **Ativar/Desativar** → RPC `operator_set_coupon_active` (toggle rápido sem abrir o form).
- **Excluir** → RPC `operator_delete_coupon`. **Bloqueado** se o cupom já foi usado em reserva (`booking_coupon`, FK `RESTRICT`) — nesse caso, oriente a desativar.
- (Fase 2) campos de elegibilidade: `min_amount`, `min_days`, `per_user_limit` e restrição por tipo de vaga.

> **Escopo & escrita:** `coupon` não tem RLS de escrita direta. Toda escrita passa pelas RPCs `SECURITY DEFINER` acima, que validam o vínculo via `coupon_assert_company_access` (operator da empresa ou `hub_admin`). O cliente aplica o cupom no checkout (`validate_coupon` → desconto) e ele entra na reserva como `booking_coupon` com `discount_applied` (snapshot). O contador `times_used` incrementa quando o pagamento é confirmado.

#### Aba Descontos automáticos (✅)

Promoções aplicadas **direto no preço**, sem código — o cliente vê o valor já reduzido com o preço original **riscado** (`old_price`) e um selo "-20%". Ver [discount-rules.md](./discount-rules.md).

Colunas: `Nome` · `Desconto` (% ou R$) · `Unidade` (todas/uma) · `Janela` · `Acumula c/ cupom?` · `Status` · `Ações`.

- **Novo/Editar** → dialog: nome, unidade (todas ou uma), `discount_type`+valor, janela `valid_from`/`valid_until`, condições (`min_days`, `min_amount`, `advance_days`), `allow_coupon_stack`, prioridade, tipos de vaga, ativo. Persiste via `operator_upsert_discount`.
- **Ativar/Desativar** → `operator_set_discount_active`. **Excluir** → `operator_delete_discount` (bloqueado se já usado em reserva — `booking_discount`).
- A regra é avaliada no `simulate_price` (best-pick: uma só, a de maior valor) e o snapshot vai para `booking_discount`. Empilha com cupom quando `allow_coupon_stack = true`.

---

### 4.6b Check-in por QR (`/voucher/validate`)

✅ implementado — ver [voucher-qrcode.md](./voucher-qrcode.md). O operador escaneia o QR do voucher no
portão e cai em `/voucher/validate?code=<code>` (rota pública, conteúdo por papel). Logado como operador,
vê a validação (código, veículo, datas, status + janela prevista) e o botão **"Registrar entrada"**
(confirmed → `checked_in` + `checked_in_at`, via RLS `booking_operator_update`). A **saída** continua no
drawer de Reservas (§4.2.1). Cliente que abrir a URL vê um aviso e link para a própria reserva.

---

### 4.7 Avaliações

**Rota:** `/operator/reviews` (nav "Avaliações"). ✅ implementado — ver [reviews.md](./reviews.md).

Lista as avaliações publicadas das unidades da empresa (nota, autor, data, comentário) e permite **responder publicamente** via RPC `operator_respond_review`. A resposta aparece no bloco de avaliações da página da unidade. Moderação (despublicar) é da equipe Movepark (hub_admin).

---

### 4.8 Relatórios

**Rota:** `/operator/reports`

**Objetivo:** análise de desempenho da empresa.

#### Abas

**Receita**
- Gráfico de linha — receita diária no período
- Selector de período: últimos 7d · 30d · 90d · personalizado
- Breakdown por tipo de vaga (stacked bar)
- Total do período, média diária, crescimento vs. período anterior
- **Base da aba (23/11/2026, implementado):** alternância **Pagamento | Check-in** no topo da aba
  (`?data=checkin` no endereço; o **padrão é Pagamento**), a mesma do dashboard. Por pagamento, a
  reserva conta no dia em que o pagamento caiu (`payment.paid_at`, `kind = 'booking'`, fuso de
  Brasília), nos últimos N dias até agora; por check-in, vale a janela de antes (check-in desde N
  dias, sem teto, que já incluía viagens futuras). Os três cards (diárias, o que você recebe,
  reservas), o gráfico e o CSV "Receita diária" seguem a base escolhida; o CSV por pagamento sai
  como `receita-pagamento-<N>d.csv`. No white-label vale a data da compra. A aba, o CSV e as
  consultas que os alimentam exigem `finance:read`: o balcão (papel Operação) fica só com a aba
  Reservas, cujo funil de status conta pela RPC `operator_booking_facts`, sem valor.

**Ocupação**
- Taxa de ocupação por localização e tipo de vaga
- Heatmap por dia da semana × hora do dia

**Reservas**
- Total de reservas por status no período
- Funil: criadas → confirmadas → concluídas → canceladas
- Tempo médio de estadia

**Export**
- Download CSV / XLSX para qualquer relatório
- Período configurável

---

### 4.9 Configurações

**Rota:** `/operator/settings`

#### Aba — Perfil da Empresa

- Nome de exibição
- Logo
- E-mail de contato
- Telefone de suporte

#### Aba — Notificações

- Toggle por tipo de evento:
  - Nova reserva criada → notificar por e-mail
  - Cancelamento → notificar por e-mail / push
  - Check-in pendente (X min antes) → notificar

### 4.10 Usuários da empresa ✅ (E1.6 + E1.7 + E1.8 · ADR-005)

Tela `/operator/users` (item "Usuários" na sidebar, gateada por `team:read`). Lista os
membros vinculados à empresa em escopo (`company_list_members`).

**4 papéis fixos (`company_role`):** Dono (`owner`), Gerente (`manager`), Operação
(`operator`), Financeiro (`finance`). Cada um é um pacote fixo de escopos (seed
`company_role_scope`) — ver a matriz completa em [permissions.md](./permissions.md). Não há
construtor de regras.

**Gestão (E1.7):** quem tem **`team:write`** (Dono) vê o botão **"Convidar usuário"** (Edge
`invite-company-member`: e-mail + papel → magic link), o **seletor de papel** dos 4 presets
(`company_set_member_role`) e o **remover** (`company_remove_member`). Tudo gateado por escopo
no servidor e espelhado no client por `useAuth().hasScope("team:write")`. **Guarda de "último
dono"** atualizada: rebaixar o único dono para **qualquer** papel não-Dono é bloqueado.
`hub_admin` (inclusive impersonando) conta como dono.

**Gating por papel (E1.8):** a sidebar e as rotas do operador são filtradas por escopo
(`<RequireScope>` + `filterNavByScopes`): Financeiro/Repasses (`finance:read`), Promoções
(`coupons:write`), Serviços (`addons:write`), Ocupação (`occupancy:read`), Chaves de API
(`api-keys:write`), Avaliações (`reviews:read`). As escritas correspondentes são bloqueadas no
servidor (RPC/RLS) — a UI nunca é a única barreira.

**Compat:** o backfill da E1.6 deixou `owner` por padrão, então vínculos pré-existentes seguem
com acesso total; só membros explicitamente não-Dono ficam restritos.

---

### 4.10 Chaves de API (Desenvolvedores)

**Rota:** `/operator/api-keys` (nav "API"). 📝 Especificado — ver [public-api.md](./public-api.md) §8.

**Objetivo:** o operador cria e gerencia **chaves de API** da empresa para integrar sistemas externos
(ex.: WPS — E2.6) com a Public API do Hub. Cada chave carrega **escopos** (permissões por módulo:
`bookings:read`, `bookings:write`, `locations:read`, …) — princípio do menor privilégio.

#### Catálogo (tabela)

Colunas: `Nome` · `Prefixo` (ex.: `mp_live_8Kf2c1…`) · `Ambiente` (live/test) · `Escopos` (chips) ·
`Último uso` · `Status` · `Ações`.

- **Criar chave** → dialog: `name`, `environment`, seleção de **escopos** (catálogo §7 da spec),
  `expires_at` opcional. O **segredo é exibido uma única vez** (copiar + aviso). Persiste via RPC
  `operator_create_api_key`.
- **Rotacionar** → `operator_rotate_api_key`. **Revogar** → `operator_revoke_api_key` (imediato).
  **Editar escopos** → `operator_update_api_key_scopes`.

> **Escopo & escrita:** `api_key` não tem RLS de escrita direta — tudo passa pelas RPCs
> `SECURITY DEFINER` acima (validam o vínculo com a empresa). A UI **nunca** recebe `key_hash` nem o
> segredo após a criação. Ver [public-api.md](./public-api.md).

---

## 5. Componentes Adaptados do Design System

| Airbnb Token | Uso no Operator Panel |
|---|---|
| `{colors.primary}` | substituir por `{colors.mp-primary}` |
| `{colors.canvas}` (#ffffff) | mantém |
| `{colors.surface-soft}` (#f7f7f7) | sidebar, rows pares de tabela |
| `{rounded.md}` (14px) | cards de KPI, drawer, modais |
| `{rounded.sm}` (8px) | botões, inputs, badges |
| `{component.reservation-card}` | KPI cards do dashboard |
| `{component.date-picker-day}` | filtros de período |
| `{typography.display-xl}` | número destacado de KPI |
| `{typography.body-sm}` | meta de tabelas e timelines |
| `{component.button-primary}` | confirmar reserva, check-in/out |
| `{component.button-secondary}` | cancelar, exportar |

---

## 6. Estados de UI

- **Loading:** skeleton nas tabelas, KPI cards e timeline
- **Empty state:** por contexto
  - Sem reservas hoje: "Nenhuma reserva para hoje — aproveite para organizar sua localização" + ilustração
  - Sem dados no relatório: "Selecione um período com movimentação"
- **Error state:** toast de erro com mensagem clara
- **Success:** toast bottom-right, auto-dismiss 4s
- **Real-time:** badge de "atualizado agora" na timeline do dia

---

## 7. Responsividade

| Breakpoint | Comportamento |
|---|---|
| Mobile < 744px | Sidebar → bottom navigation (ícones); drawer vira full-screen sheet; tabelas viram lista de cards |
| Tablet 744–1128px | Sidebar colapsa para ícones; drawer ocupa 60% da tela |
| Desktop > 1128px | Sidebar completa (240px); drawer lateral (480px) |

---

## 8. Fluxos Críticos

### Fluxo — Confirmar Check-in

```
Timeline do dia
  → Clica na reserva
    → Drawer abre
      → Botão "Registrar Check-in"
        → Modal de confirmação (placa, observações)
          → Confirma
            → Status atualiza para `active`
              → Toast "Check-in registrado"
```

### Fluxo — Cancelar Reserva

```
Tabela de Reservas
  → Ação "Cancelar"
    → Modal: "Tem certeza? Essa ação não pode ser desfeita."
      → Campo obrigatório: motivo (select + texto livre)
        → Confirma
          → Status → `cancelled`
            → Cliente notificado automaticamente
```

---

## 8.y Reservas + status de check-in (E1.5.1)

- O operador vê as reservas da sua unidade em `/operator/bookings` (escopo por `useScopedLocationIds`),
  filtra por **status**, **busca por código** e **período de check-in** (date pickers `from`/`to`).
- No `BookingDrawer` aciona a máquina de estados: confirmar, **check-in** (`checked_in` + `checked_in_at`),
  **check-out** (`completed` + `checked_out_at`), **não compareceu** (`no_show`, terminal, sem estorno) e
  cancelar+estornar (E0.3.2). `StatusBadge` mostra o estado (chegou/em uso/concluída/não-compareceu).
- Check-in por QR também disponível em `/voucher/validate` (escaneando o voucher). Dashboard do operador
  resume check-ins/check-outs do dia.

## 8.z Extrato de repasses (E1.5.2)

- `/operator/finance` ("Repasses") mostra ao parceiro, da **sua** empresa: **saldo a receber**
  (`payout_balance`), o **extrato do mês** (`payout_statement` com `includeLines` — bruto, estornos,
  **líquido a receber**, comissão da Movepark + linhas por reserva) e o **histórico de saques**
  (`payout_withdrawal`, taxa diluída). Consome a reconciliação da **E0.3.3**; o escopo é garantido pelas
  RPCs (operator só a sua empresa) e exibe o **status do recebedor** (`payout_recipient`).
- **Vendas que você traz (E0.3.12, 18/09/2026):** quando a Movepark cadastra uma regra de comissão
  por origem para a empresa, a tela mostra o canal, a comissão reduzida e o link de cada unidade já
  com o `utm_source` (RPC `my_commission_channels`, `finance:read`). Sem regra o card não aparece.
  Na tela da reserva, o card "Canal da venda" mostra de onde veio a venda e a comissão que ela paga.
  Ver [comissao-por-origem.md](./comissao-por-origem.md).
- **NFs** ficam como **placeholder** — dependem da camada fiscal (**E0.2**, em definição com a contabilidade).
- **Repasse automático mensal (E0.3.13, 26/09/2026):** no topo da conta, o card "Próximo repasse automático" diz a data (dia 10 por padrão), o valor previsto e que não há taxa para o parceiro; abaixo do mínimo de R$ 50 explica que acumula; mostra o último ciclo. O botão "Repassar agora" (saque manual) avisa a taxa de R$ 3,67 da Pagar.me. Ver [repasse-automatico-mensal.md](./repasse-automatico-mensal.md).

## 8.x Preço e disponibilidade na extranet (E1.4)

- **Editar preço (E1.4.1):** o operador edita a precificação da sua unidade em
  `/operator/locations/:id/parking-types` → "Configurar precificação". Como `pricing_rule`/`pricing_tier`
  têm RLS só de leitura, a escrita passa pela RPC **`operator_set_pricing`** (SECURITY DEFINER, valida a
  posse via `current_company_ids()`) — grava a regra + as faixas + o `base_price` numa transação. Mesmo
  padrão do `onboarding_set_pricing`.
- **Capacidade (E1.4.2):** edição inline de `location_parking_type.capacity` (RLS `lpt_operator_update`)
  e regras de reserva (estadia/data mínima, near-capacity) via `CapacityRulesForm`.
- **Bloqueio de datas (E1.4.2):** na grade de **Ocupação** (`/operator/occupancy`) o operador clica numa
  data para **bloquear/liberar** reservas (reforma, evento, lotação por fora). Persiste em
  `location_parking_availability.blocked` via RPC **`operator_set_date_blocked`**; o motor de reserva
  (`_create_booking_core`) **rejeita** datas bloqueadas (antes do cálculo de preço). A RPC
  `operator_location_occupancy` devolve `blocked` para a grade exibir o estado.

### Endereço: display read-only + modal de captura

O endereço da unidade tem dois estados. **Display** (padrão): o endereço formatado como texto, o
complemento (se houver) e o mini-mapa com o pin, mais um botão "Editar endereço". Sem endereço, um
estado vazio com "Adicionar endereço". **Modal** (`AddressField` → `AddressEditDialog`): isola a
captura sensível. Dentro dele, a busca do Google Places, o texto do endereço editável (lotes "s/n",
"km 12" que o Places formata errado), o campo de **complemento/ponto de referência** (o Places não
sabe "entrada pela lateral") e o mapa confirmando o pin.

Por que o modal: o `PlaceAutocompleteElement` do Google renderiza como um campo de busca **vazio**,
então o autocomplete inline fazia o endereço atual sumir da tela e uma tecla no lugar errado zerava
lat/lng. Com o padrão display+modal, o endereço fica sempre visível como texto e editar é um ato
explícito.

O modal **não grava no banco**: trabalha num rascunho próprio (cancelar descarta, "Usar este
endereço" devolve), e ao salvar entrega o valor ao formulário-pai via `onChange`. O "Salvar
alterações" da página persiste tudo junto, então continua um caminho de save só e a guarda de saída
(useBlocker) enxerga a mudança pelo `isDirty` (verificado). O complemento mora na coluna nova
`location.address_complement` (migration `20260907000000`); o endereço e lat/lng seguem em `address`
+ `latitude`/`longitude` (geo é coluna gerada, ADR-001).

### Endereço com Google Places + mapa (base)

O campo de endereço da edição da unidade (operator e o dialog do manager) usa o **Google Places
Autocomplete** (o mesmo `GooglePlacesAutocomplete` do onboarding, E1.9). Escolher um resultado captura
endereço **e** lat/lng juntos, que alimentam a proximidade: `location.geog` é **coluna gerada** de
lat/lng (ADR-001), então gravar as coordenadas mantém o geo em dia sem trigger. Editar o texto do
endereço à mão zera lat/lng até uma nova seleção, pra não deixar coordenada de um endereço apontando
para outro. Um `LocationMapPreview` (read-only, reaproveita o bootstrap do Maps já carregado) mostra
o pin.

Sem `VITE_GOOGLE_MAPS_API_KEY` o componente degrada para input comum e aparecem campos manuais de
latitude/longitude; o mapa não renderiza. O operador grava a geo pela mesma RLS de edição da unidade
(`locations:write`); o destino (âncora de proximidade) continua exclusivo do manager.

### Comodidades da unidade (ClickUp 86ajnetje)

O parceiro marca as comodidades da unidade no bloco **Comodidades** da edição
(`/operator/locations/:id/editar`), como checklist sobre o catálogo `amenity` (19 códigos em 4
categorias: `security`, `service`, `access`, `extras`). Não é texto livre: o catálogo é fechado (só
`hub_admin` escreve nele) e é o que a busca usa para filtrar, então texto livre viraria benefício que
ninguém acha. A mudança aparece na busca de graça: a Edge `search` já lê `location_amenity`.

- **Escrita:** RPC **`operator_set_location_amenities(p_location_id, p_codes[])`**, que **substitui o
  conjunto inteiro** (a tela manda a lista final, não um diff, então desmarcar apaga de verdade),
  valida cada código contra o catálogo, e exige **`locations:write`** na empresa dona (ADR-005),
  o mesmo escopo de editar a unidade, porque amenidade é atributo dela.
- **Furo fechado junto:** a policy `location_amenity_write` deixava **qualquer** membro da empresa
  escrever, sem checagem de escopo. Um papel `operator` podia gravar direto pelo PostgREST,
  contornando a RPC. A policy passou a exigir `member_has_scope(company_id, 'locations:write')`,
  alinhada com a RPC. É o mesmo padrão de furo do plano de cancelamento.

Migration `20260906000000_operator_set_location_amenities.sql`, pgTAP `location_amenity.test.sql`
(10 casos, incluindo operador de outra empresa barrado na RPC **e** no insert direto).

**Crescer o catálogo é uma migration de dados, não código.** Toda a superfície lê de `amenity`: o
checklist do parceiro (`AmenityPicker`), o filtro da busca (`useFilterCatalogs`), a lista da unidade
(`AmenityList`) e o formulário de lote mapeado. Uma linha nova aparece nos quatro sem tocar em
componente. Só duas coisas pedem atenção: a `category` tem `CHECK` nos quatro valores existentes, e o
`icon` é resolvido em `AmenityList` traduzindo nome do lucide pro Phosphor (`src/lib/icon-aliases.ts`),
então nome que não existe em nenhuma das duas cai no fallback `Sparkle`. Última adição:
`vending_machine` (máquina de snacks e bebidas, `extras`), migration
`20260819195850_amenity_vending_machine.sql`.

### Editar unidade é página, não modal

O parceiro edita a unidade em **`/operator/locations/:locationId/editar`**. Era um dialog com os 15
campos empilhados num grid de 2 colunas, sem seções: dentro de um modal o parceiro não sabia onde
estava nem o que faltava. A página divide em blocos nomeados, cada um respondendo a uma pergunta:
**Identificação**, **Contato**, **Chegada**, **Fotos** e **Política de reserva**. O bloco
**Catálogo Movepark** (slug, status, fuso, âncora de destino, código WPS) só aparece no escopo
`full`, ou seja, nunca para o parceiro.

- A barra de ações é `sticky` no rodapé: com seis blocos o formulário passa da dobra em qualquer
  tela, e salvar não deve exigir rolar até o fim.
- Estado e submit ficam em `useLocationForm`; a apresentação em `LocationSections`. O dialog
  (`LocationForm`) continua existindo porque o **manager também cria** unidade a partir da empresa,
  e nesse fluxo a sobreposição faz sentido. Os dois consomem as mesmas seções, então não divergem.
- A posse é verificada pela própria listagem: `useOperatorLocations` já vem escopada por empresa, e
  a página resolve a unidade com um `find` nessa lista. Id de outra empresa cai em "não encontrada".
- O deep-link legado `?edit=<id>` (usado pelo "Adicionar mais fotos" do preview) redireciona para a
  página com `replace`, sem deixar a listagem no histórico entre o preview e o editor.

### Tarifa não existe para o parceiro (é do Super Admin, no /manager)

O operador **não tem nenhuma tela de tarifa**. Preço, janela de cancelamento e benefícios das tarifas
(Básica/Flex/Superflex) são produto da Movepark, fonte única global. A edição vive em
**`/manager/tarifas`** (só `hub_admin`), não no painel do operador.

Decisão de 23/07 (ClickUp `86ajnxf04` + `86ajnxeym`): o mecanismo por unidade saiu. A tela
`/operator/fares` (`FareConfigCard`), a RPC `operator_set_unit_fare` e a tabela `location_fare` foram
removidas; o item "Planos de cancelamento" saiu do menu do operador. Antes, o hub_admin editava
entrando como operador via impersonation, o que o Pedro reconheceu como errado: ninguém no nível da
unidade pode tocar nessas taxas.

Agora a escrita é uma RPC **`admin_set_fare`** (`SECURITY DEFINER`, gate `is_hub_admin()`), e o grant
de escrita direta em `public.fare` foi revogado de anon/authenticated: a tabela só é escrita pela
RPC. `get_unit_fares` lê só o catálogo global.

Migrations `20260908000000_admin_set_fare.sql` (editor) e `20260909000000_drop_location_fare.sql`
(remoção do por unidade), pgTAP em `admin_set_fare.test.sql` e `fare_upgrade_unit_price.test.sql`.

### Busca do painel (command palette)

O campo de busca da topbar abre uma **command palette** (`⌘K` no mac, `Ctrl+K` no resto), compartilhada
entre `/operator` e `/manager` pelo `AppShell`. Ela faz duas coisas: acha objetos e pula para telas.

- **Objetos** vêm da RPC **`admin_search(p_query, p_limit)`** (`UNION` entre `booking`, `location` e
  `coupon`). Reserva casa por código, nome e e-mail do cliente; unidade por nome e endereço; cupom por
  código. Termo com menos de 2 caracteres devolve vazio, para uma tecla solta não varrer as tabelas.
- **Escopo por empresa é explícito na query, não herdado do RLS.** As policies são permissivas e se
  somam com `OR`: `location` tem a `catalog_read_location` e `coupon` tem a `catalog_read_coupon`, ambas
  liberando leitura para `anon`/`authenticated` (o site do consumidor precisa listar estacionamentos).
  Uma busca que confiasse só no RLS devolveria unidade e cupom **de outras empresas** para o operador.
  Por isso cada ramo carrega `is_hub_admin() OR company_id = any(current_company_ids())`. A função é
  `SECURITY INVOKER` de propósito: o RLS segue valendo por baixo e o filtro é a segunda camada.
- **Navegação** reaproveita as seções da sidebar e passa pelo mesmo `filterSectionsByScopes`, então a
  palette nunca é atalho para uma tela que o papel do usuário não abre (ADR-005).
- **Destino de cada resultado** (`palette.logic.ts`): reserva abre a listagem com `?q=<código>` já
  semeado (o painel não tem rota de detalhe de reserva); unidade vai para `/operator/locations` ou, no
  manager, para `/manager/companies/:id/locations` (a rota é aninhada na empresa, por isso a RPC
  devolve `company_id`); cupom só existe no operator. Quando o painel não tem rota para o tipo, o
  resultado **não é exibido** em vez de virar link morto.
- Índices de trigrama (`pg_trgm`, GIN) em `booking.code`, `booking.customer_name`,
  `booking.customer_email`, `location.name`, `location.address` e `coupon.code`.

Migration `20260902000000_admin_search.sql`.

## 8.w Mia para operadores (17/11/2026)

Bolinha no canto de todas as telas do `/operator` (`OperatorAssistantWidget`, montada em
`routes/operator/layout.tsx`). Responde dúvida de atendimento: lê a reserva aberta na tela,
consulta a base do operador, escreve a mensagem pronta para o cliente (com "Copiar mensagem") e,
quando cabe, mostra um cartão de ação (cancelar, alterar datas, trocar placa, entrada, saída) com o
efeito em reais. Nada acontece sem o "Confirmar". Usa a empresa ativa do painel e só propõe o que
o papel da pessoa permite. Avisa que a conversa é registrada. Só aparece para empresa liberada no
Manager › Mia para operadores › Empresas (desde 17/11/2026, só a Agência Fera). Spec completa:
[assistente-do-operador.md](./assistente-do-operador.md).

## 9. Open Points

- [ ] Confirmação manual de reservas: fluxo obrigatório ou opcional por empresa?
- [ ] Política de cancelamento: quem define — Movepark ou operador?
- [ ] Integração de acesso (cancela/portão): escopo futuro ou MVP?
- [ ] Operador pode editar uma reserva já confirmada?
- [ ] App mobile para operadores ou apenas web responsivo?

### Proteção de voo: aviso e check-out com saída real (25/09/2026)

Reserva Superflex com a proteção de voo acionada mostra o selo "Proteção de voo" na lista e um
aviso destacado na tela: motivo, voo, até quando sai sem custo e o preço por dia depois disso. O
botão **Check-out** dessa reserva abre um passo a mais: a hora real de retirada e o que foi
cobrado no balcão pelo que passou da saída coberta (ou "não cobrado", com motivo). A Movepark paga
as 24h cobertas; o excedente é do estacionamento e não passa pelo Hub. Ver
[tarifas-operacao.md](./tarifas-operacao.md) §2.7.
