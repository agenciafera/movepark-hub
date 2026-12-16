# Antecipação do cartão do parceiro (receber tudo em 30 dias)

**Épico:** E0.3.14 (continuação de [repasse-automatico-mensal.md](./repasse-automatico-mensal.md) e
[comissao-por-origem.md](./comissao-por-origem.md)).
**Estado:** implementado em 13/11/2026 (plano em
`docs/superpowers/plans/2026-11-13-antecipacao-do-parceiro.md`). **Ligada em 13/11/2026, por
ordem do Kallef, em todas as empresas com recebedor no gateway:** Abbapark, BePark, Nationpark,
Pare Seguro e Agência Fera, conferido na Pagar.me (`1025`, 100%, 29 dias, todos os dias). Quem paga
segue o padrão (Movepark). A Virapark ficou de fora: o recebedor dela não existe na Pagar.me
("Recipient not found"). Gates G3 e G4 dependem de venda e estorno reais.

## O problema, medido

Em 13/11/2026 os recebíveis das cinco vendas de 3x com mais de 30 dias foram relidos na Pagar.me
(`GET /payables`):

- A parte da **Movepark** (recebedor master `re_cms5cvguc2l2r0l9tncrmgrsm`) foi **antecipada
  inteira** um dia útil antes da 1ª parcela, com `bulk_anticipation_id` e `anticipation_fee` em
  cada parcela. Taxa efetiva medida: **3,1% ao mês sobre o líquido da parcela, proporcional aos dias
  corridos**.
- A parte do **parceiro** **não é antecipada**: cada parcela cai na data original (D+30, D+60,
  D+90). Todos os recebedores de parceiro foram criados pela nossa API com
  `automatic_anticipation_settings = { enabled: false, volume_percentage: 0, delay: 365 }`, porque o
  padrão do Hub (`app_setting.payout_anticipation_enabled`) é `false`.

A minuta do contrato do parceiro promete o valor inteiro liberado em 30 dias (cláusula 4.1) e o
repasse sobre o preço base, seja qual for a forma de pagamento (3.3). Com o cartão parcelado isso
não acontece hoje: o "liberado" da nossa conta do parceiro fica maior que o saldo real na Pagar.me.

As condições comerciais da Pagar.me ficam fora deste repositório, que é público (a proposta tem
cláusula de sigilo). O que está aqui é o que medimos nos nossos próprios recebíveis: MDR de 3,79% à
vista e 4,69% no parcelado, Pix 0,99%, antecipação de ~3,1% ao mês.

## Restrições do gateway (não mudam)

1. **A taxa de antecipação sai sempre do saldo do recebedor antecipado.** A regra de split da Core
   v5 só tem `liable`, `charge_processing_fee` e `charge_remainder_fee`; não há campo para a taxa de
   antecipação. Transferência entre recebedores não existe (custódia descartada em 15/09/2026).
2. **A antecipação só existe depois do pagamento**, sobre a agenda de recebíveis. Nunca na criação
   da order. Dois modos: **automática** (`PATCH /recipients/{id}/automatic-anticipation-settings`,
   a Pagar.me executa sozinha) e **pontual** (`POST /recipients/{id}/bulk_anticipations`, aprovada
   uma vez por dia às 11h e paga por volta das 14h; o mais cedo é o dia útil seguinte).
3. **A antecipação é por recebedor, não por venda.** Ligada, vale para todo o cartão daquele
   parceiro.
4. **A pontual não escolhe venda.** Pede-se um valor líquido e um `timeframe` (`start` = recebíveis
   mais próximos, `end` = mais distantes).

## Decisões

| # | Pergunta | Decisão |
|---|---|---|
| 1 | Quem paga a antecipação da parte do parceiro | **Configurável**: padrão no **repasse da empresa** (Manager) e sobreposição nas **regras de origem** (como a da Pare Seguro). Congelado na reserva |
| 2 | Padrão | **Estacionamento paga, em todos** (decisão do Kallef em 23/11/2026; `app_setting.commission_default_anticipation_payer = 'partner'`, migration `20261206110100`). Até 23/11 era a Movepark, cedendo a estimativa no split. Empresa e regra de origem ainda podem sobrescrever; reserva já criada segue com o pagador congelado |
| 3 | Como a Movepark paga, se o gateway desconta do parceiro | **Ajuste no split da venda**: a perna do parceiro recebe, na cobrança, a estimativa da taxa com folga, tirada da perna da Movepark. O parceiro nunca recebe menos que o prometido |
| 4 | Liga para todos ou empresa a empresa | **Ligada para todos** (23/11/2026, Kallef: não repassar parcela a parcela, mês a mês). Recebedor novo nasce com a antecipação ligada no modelo do G2 (`app_setting.payout_anticipation_*`: 1025, 100%, 29 dias, todos os dias). O Manager ainda desliga empresa a empresa |
| 5 | Prazo | **30 dias**, o mesmo modelo que já vale no recebedor da Movepark |
| 6 | Vendas já feitas | Botão **"Antecipar agora"** no repasse da empresa: antecipação pontual com simulação do custo antes de confirmar. Se quem paga é a Movepark, a taxa volta ao parceiro como crédito na próxima venda |

## Modelo de dados

### Configuração

| Onde | Coluna / chave | Conteúdo |
|---|---|---|
| `payout_recipient` (já existe) | `anticipation_enabled`, `anticipation_type`, `anticipation_volume_percentage`, `anticipation_delay`, `anticipation_days` | Espelho do que está no recebedor do gateway. Ligar = a mesma regra do recebedor da Movepark (gate G2): `type 1025`, `volume 100`, `delay 29`, `days 1 a 31` |
| `company` | `anticipation_fee_payer` text null | `movepark` / `partner`. Nulo herda o padrão. Escrita só pela RPC `set_company_anticipation` (hub_admin), que também aciona o ligar/desligar |
| `commission_rule` | `anticipation_fee_payer` text null | Nulo herda a empresa. `CHECK` em (`movepark`, `partner`) |
| `app_setting` | `commission_default_anticipation_payer` = `movepark` | Padrão do Hub |
| `app_setting` | `card_anticipation_rate_monthly_bps` | Taxa mensal de antecipação, usada só na estimativa. O valor é gravado direto no banco (não em migration) |
| `app_setting` | `card_anticipation_margin_days` = `4` | Folga em dias por parcela na estimativa |

### Congelado na reserva

`booking.commission_anticipation_payer` (`movepark` / `partner`), resolvido por `resolve_commission`
na criação (regra > empresa > padrão), junto com o resto do pacote. Reserva anterior lê como
`movepark`. A trava de PATCH do cliente nas colunas `commission_*` cobre a nova coluna.

### Na cobrança

| Coluna em `payment` | Conteúdo |
|---|---|
| `anticipation_comp_cents` int null | Quanto a perna da Movepark cedeu à do parceiro para cobrir a antecipação. Nulo = não se aplicou |
| `anticipation_fee_partner_cents` int null | Taxa de antecipação real na perna do parceiro, apurada na releitura |
| `anticipation_fee_movepark_cents` int null | Idem na perna da Movepark |
| `anticipation_reread_at` timestamptz null | Quando os recebíveis foram relidos depois da antecipação |

### Antecipação pontual

Tabela `payout_anticipation`: `id`, `company_id`, `provider`, `external_id` (`ba_...`),
`requested_cents`, `amount_cents`, `anticipation_fee_cents`, `fee_cents`, `timeframe`, `status`
(`pending`, `pre_approved`, `approved`, `refused`, `canceled`), `fee_borne_by` (`movepark` /
`partner`, congelado no pedido a partir do padrão da empresa), `payment_date`, `created_by`,
`created_at`, `updated_at`. RLS: leitura e escrita só `hub_admin`; o parceiro vê pela conta dele
(RPC).

## Previsão quando o estacionamento paga (23/11/2026)

Com o estacionamento pagando, não há cessão no split e a taxa só aparece nos recebíveis quando a
Pagar.me antecipa (~D+29). Para a tela mostrar a taxa desde a venda, `create-card-charge` grava em
`payment.anticipation_estimate_cents` (migration `20261206110000`) a previsão de
`estimatePartnerAnticipationFeeCents` (`_shared/payments/anticipation.ts`): base da perna do
parceiro, taxa ao dia, um dia de folga por parcela (a 1ª é antecipada um dia útil antes), sem
gross-up. Não vai ao split nem ao gateway. A conta da reserva (`buildMoneyBreakdown`) e o modal de
taxas usam a cessão quando a Movepark paga e esta estimativa quando o estacionamento paga, até a
releitura gravar a taxa real. O recebedor sem `anticipation_enabled` preenchido segue o padrão
global (`payout_anticipation_enabled`).

**À vista não tem antecipação (23/11/2026).** A parcela única já cai em ~30 dias: nas 5 vendas 1x
relidas até 23/11 a taxa de antecipação do parceiro foi zero, e a tabela de 30 dias da Pagar.me dá
ao 1x só a taxa do cartão. A estimativa da compensação e a previsão do parceiro passam a ser zero
para 1x, e a tela diz "à vista não tem antecipação". Antes disso a folga de 4 dias gerava cessão em
toda venda 1x: de 15/11 a 23/11 foram 11 vendas e R$ 7,06, que ficam com os estacionamentos como
sobra. Desde 24/11/2026 (MP-784999) a tela dessas vendas não fala em antecipação: o modal de taxas
não tem a linha de antecipação no 1x, e a cessão antiga vira a linha "Ajuste a seu favor" no
Operator ("Cessão ao estacionamento" no Manager); no card Valores, "Ajuste a seu favor (Movepark)".

## Estimativa da compensação

Função pura `estimateAnticipationCompCents` em `_shared/payments/anticipation.ts` (com teste Deno),
chamada por `buildSplit` quando **todas** as condições valem: método cartão, recebedor do parceiro
com antecipação ligada, `commission_anticipation_payer = movepark`.

Para `n` parcelas, perna do parceiro `L` e MDR na perna dele `m` (zero quando a Movepark paga o
MDR):

- dias antecipados da parcela `i` (1 a `n`): `d_i = 30 × (i − 1) + margem` (margem = 4);
- fator `f = (taxa_mensal / 30) × Σ d_i / n`;
- compensação `δ = ceil( f × (L − m) / (1 − f) )`.

Exemplo: 3x, perna do parceiro de R$ 120,00 com MDR pago pela Movepark: `Σ d = 4 + 34 + 64 = 102`,
com taxa de 3,1% ao mês, `f = 0,031 / 30 × 102 / 3 = 3,51%` e `δ = R$ 4,37`. Com a antecipação real
(uns 2, 32 e 62 dias), a taxa sobre os R$ 124,37 fica em torno de R$ 4,11, e o parceiro termina com
uns R$ 0,26 a mais que os R$ 120,00: é a folga que a Movepark paga.

Limites: a perna da Movepark nunca fica abaixo de R$ 1,00 nem da taxa estimada do MDR quando ela
paga o MDR (regras que já existem). O que não couber vira **crédito** na próxima venda (mesmo
trilho do crédito da taxa de repasse). A ordem no split é: comissão, abatimento de dívida, crédito
de taxa, compensação de antecipação.

## Releitura depois da antecipação

Hoje `reconcile-gateway-fees` lê os recebíveis uma vez, logo depois do pagamento, antes da
antecipação (que acontece por volta de D+29). Passa a reler **uma vez** cada cobrança de cartão
paga há mais de 31 dias com `anticipation_reread_at` nulo:

- grava `gateway_fee_cents` com o total real (MDR + antecipação) e as duas colunas de antecipação
  por perna;
- regrava `partner_release_at` com a maior `payment_date` dos recebíveis do parceiro, que depois da
  antecipação é a data antecipada (~D+29) e não mais a da última parcela original (11/12/2026);
- **acerto**: se a taxa real do parceiro passou de `anticipation_comp_cents` (a folga não bastou), a
  diferença entra no crédito do parceiro. Se sobrou, fica com o parceiro (custo aceito da folga).

## Crédito do parceiro (generalizado)

**Regra (Kallef, 13/11/2026): toda taxa de antecipação que a Pagar.me descontar do estacionamento
numa antecipação que a Movepark deveria pagar vira crédito do estacionamento**, e o crédito volta
no split das vendas seguintes. O estacionamento nunca fica com essa taxa, nem por um mês.

Quanto vira crédito, por origem:

| Origem | Pagador | Crédito gerado |
|---|---|---|
| Venda com antecipação automática (por cobrança, na releitura) | `booking.commission_anticipation_payer = movepark` | taxa real na perna do parceiro − `anticipation_comp_cents` já enviado no split, quando positiva |
| Antecipação pontual ("Antecipar agora") | `payout_anticipation.fee_borne_by = movepark` | `anticipation_fee_cents` inteiro, quando `approved` |
| Compensação que não coube no split (perna da Movepark pequena) | `movepark` | o que faltou, já na cobrança |

Pagador `partner`: nada vira crédito, e a taxa aparece descontada no extrato.

Cada origem gera **uma** linha (idempotente pela cobrança ou pelo `external_id` da pontual), visível
no extrato do estacionamento como "Crédito de antecipação" e na reserva no Manager. A soma entra
como "gerado" em `payout_fee_credit_cents(company)`, ao lado dos saques com taxa da Movepark.
A devolução segue igual: `fee_credit_returned_cents` no split da próxima venda.

## Telas

- **Manager › Recebedores › Repasse** (`PayoutSettingsDialog`): seção "Cartão em 30 dias" com o
  interruptor (liga a antecipação automática no recebedor pela Edge `update-recipient-payout`) e
  "Quem paga a antecipação" (herdar / Movepark / parceiro). Mostra o custo de referência de um 3x
  calculado a partir de `card_anticipation_rate_monthly_bps`.
- **Manager › Comissões** (`CommissionRulesCard`): campo "Antecipação paga por" (herdar / Movepark /
  parceiro) na regra, e coluna na tabela.
- **Botão "Antecipar agora"** no repasse da empresa: mostra o máximo antecipável (`limits`), simula
  o valor pedido (`simulate`, `timeframe start`) com custo e data, e só cria depois da confirmação.
  Lista as antecipações pontuais da empresa com status.
- **Reserva no Manager** (card "Canal da venda"): quem pagou a antecipação, a compensação enviada e
  a taxa real depois da releitura.
- **Conta do parceiro** (Manager e Operator): linha "Antecipação" no extrato. Paga pela Movepark,
  aparece como informativo, sem desconto; paga pelo parceiro, aparece descontada. (O extrato, que
  espelha o recebedor, ainda desconta a linha nos dois casos e soma o crédito depois, na linha
  "Taxa devolvida pela Movepark". O saldo para saque segue a regra: ver "A taxa que sai do parceiro".)

## Gateway (ADR-004)

Interface `PaymentGateway` ganha `getAnticipationLimits`, `simulateAnticipation`,
`createAnticipation` e `listAnticipations` (adapter Pagar.me + mock). `updateAnticipationSettings`
já existe. Edge nova `recipient-anticipation` (hub_admin): `{ company_id, action: limits | simulate
| create, requested_cents?, timeframe? }`. O status da pontual é conciliado por cron (a cada hora
entre 11h e 15h BRT) até `approved`/`refused`. Todo pedido grava `payment_gateway_event` (rastro
visível, regra de 11/09/2026).

## Gates (abrir antes de codar a parte correspondente)

| # | Pergunta | Como fechar |
|---|---|---|
| G1 | A Pagar.me aceita ligar a antecipação automática num recebedor de parceiro pela API, ou exige liberação do relacionamento? | **Fechado em 13/11/2026: aceita.** `update-recipient-payout` na Agência Fera respondeu `ok` sem aviso, e a releitura do recebedor mostra `enabled: true` com a regra abaixo |
| G2 | Qual `delay`/`type` está no recebedor da Movepark (para copiar o modelo de 30 dias)? | **Fechado em 13/11/2026:** `enabled: true`, `type: "1025"`, `volume_percentage: 100`, `delay: 29`, `days: 1 a 31`. É a regra que o Manager aplica ao ligar |
| G3 | Ligar a automática pega recebíveis já existentes ou só vendas novas? | **Fechado em 17/11/2026: pega recebível antigo.** As 8 cobranças de cartão de 07/10 a 15/10 (Abbapark, BePark, Nationpark) que a releitura de 13 a 15/11 viu com parcela do parceiro em `waiting_funds` foram relidas em 17/11 (`anticipation_reread_at` zerado, `reconcile-gateway-fees` com `reread: 8`). Em todas, as parcelas 2 e 3 do parceiro passaram a `paid` em 17/11 com `bulk_anticipation_id` e `anticipation_fee`; a parcela 1, já liquidada no prazo normal, ficou sem taxa. A MP-07DAE9 (venda de 17/10) mostrou o mesmo na releitura normal do dia. Crédito criado nas 8: Abbapark 1.195 c, BePark 1.058 c, Nationpark 671 c (2.924 c no total); com a MP-07DAE9, Abbapark soma 1.754 c |
| G4 | No estorno de parcela já antecipada, a taxa de antecipação volta? | Medir no primeiro estorno de cartão antecipado; até lá o razão não presume devolução |

## Testes

- Deno: `anticipation.test.ts` (estimativa: 1x, 3x, 12x, MDR do parceiro, folga, arredondamento
  para cima), `split.test.ts` (compensação depois do crédito, piso de R$ 1,00, sobra virando
  crédito, sem compensação com pagador `partner` ou recebedor desligado, soma == cobrado), branch da
  Edge `recipient-anticipation` (não hub_admin, simulação, criação, erro do gateway).
- pgTAP: resolução do pagador (regra > empresa > padrão), trava do PATCH do cliente,
  `set_company_anticipation` só hub_admin, crédito generalizado (pontual Movepark, falta da
  releitura, devolução), RLS de `payout_anticipation`.
- Vitest: interruptor e pagador no `PayoutSettingsDialog`, campo na regra, linha no extrato, card
  da reserva.

## Fora do escopo

- Antecipação no dia seguinte à venda (custa o dobro: ~6,2% da parte antecipada num 3x).
- Antecipação pedida pelo próprio parceiro no Operator.
- Mudar o texto do contrato: a minuta 4.1 já promete 30 dias.

## Como ficou implementado (13/11/2026)

| Peça | Onde |
|---|---|
| Estimativa da compensação | `_shared/payments/anticipation.ts` (`estimateAnticipationCompCents`, `anticipationFeesByRecipient`), Deno `anticipation.test.ts` |
| Compensação no split | `_shared/payments/split.ts` (`appliedAnticipationCompCents`, `splitForGateway` com o 5º argumento), depois do abatimento e do crédito, com piso de R$ 1,00 |
| Pagador no pacote | `_shared/payments/commission.ts` (`anticipationPayer`); `resolve_commission`, `booking_apply_commission`, `admin_set_booking_commission` e `booking_guard_commission` na migration `20261203150000_antecipacao_do_parceiro.sql` |
| Cobrança | `create-card-charge` lê `payout_recipient.anticipation_enabled`, `card_anticipation_rate_monthly_bps` e `card_anticipation_margin_days`; grava `payment.anticipation_comp_cents` e `anticipation_credit_cents` (o que não coube) |
| Releitura | `reconcile-gateway-fees`, fase 2 (só cron): cartão pago há mais de 31 dias, uma vez; grava taxa total, antecipação por perna e a falta como crédito. Primeira volta em 13/11: 8 cobranças, antecipação só na perna da Movepark |
| Antecipação pontual | Edge `recipient-anticipation` (settings, limits, simulate, create, sync); cron `recipient-anticipation-sync` dias úteis às 11h15 a 15h15 BRT (`20261203154000_cron_antecipacao.sql`); tabela `payout_anticipation` |
| Crédito | `payout_fee_credit_cents` soma pontuais `approved` da Movepark e `payment.anticipation_credit_cents` |
| Extrato | `partner_account_statement` ganha `anticipation_comp`, `anticipation_fee` e `anticipation_spot` (`20261203160000_extrato_antecipacao.sql`) |
| Telas | Manager › Recebedores › Repasse: "Cartão em 30 dias" (`PayoutSettingsDialog`, `anticipation.logic.ts`); botão "Antecipar agora" (`AnticipateNowDialog`); Comissões: "Antecipação do cartão paga por"; card "Canal da venda" da reserva |
| Configuração no banco | `app_setting.card_anticipation_rate_monthly_bps` gravado direto (fora de migration, repo público) |

Medido na implementação: o `GET /bulk_anticipations/limits` exige `?timeframe=start|end` (sem ele,
"tipo de antecipação inválido").

Testes: Deno (`anticipation.test.ts`, `split.test.ts`, `commission.test.ts`, `pagarme.test.ts`,
`recipient-anticipation/index.test.ts`, `reconcile-gateway-fees/logic.test.ts`); pgTAP
`antecipacao_do_parceiro.test.sql` (16); Vitest `anticipation.logic.test.ts`,
`PayoutSettingsDialog.test.tsx`, `AnticipateNowDialog.test.tsx`, `rule.logic.test.ts`,
`CommissionRulesCard.test.tsx`, `bookingCommission.logic.test.ts`, `account.logic.test.ts`.

## Liberação depois da antecipação (11/12/2026)

**O que aconteceu.** Até 11/12/2026 a releitura gravava só as taxas. `partner_release_at` continuava
com a data da primeira leitura, que no parcelado é a da última parcela original, e o razão do
parceiro (`payout_withdrawable`, `payout_auto_forecast`, extrato) só libera a venda quando essa data
passa. Resultado: a Pagar.me já tinha antecipado e creditado as parcelas no recebedor do parceiro, a
Movepark já tinha devolvido a taxa como crédito, e o repasse automático segurava o dinheiro por mais
um ou dois meses. No repasse de 10/12/2026 a Pare Seguro ficou sem R$ 1.296,20 de sete vendas em 2x e
3x pagas de 07/11 a 09/11, presas até 07/01 e 11/02/2027.

**Correção.** A releitura passa a regravar `partner_release_at` (`rereadUpdate` em
`reconcile-gateway-fees/logic.ts`, com teste). As 30 cobranças já relidas (Abbapark, BePark,
Nationpark e Pare Seguro) receberam a data a partir do próprio rastro da releitura, migration
`20261211650000`; nenhuma data foi empurrada para depois. Liberado a mais no razão na hora do acerto:
Pare Seguro R$ 1.481,43, Abbapark R$ 957,20, Nationpark R$ 462,40, BePark R$ 361,60 (esta limitada
pelo saldo da Pagar.me, R$ 351,02).

**Limite que fica.** A releitura roda com 31 dias de pago, e o repasse libera com 30. Venda parcelada
paga nas últimas ~24 horas antes do corte do repasse (dia 10, 9h) ainda é relida depois dele e fica
para o mês seguinte.

## Data esperada do parcelado antes da releitura (16/12/2026)

**O que aconteceu.** Entre o pagamento e a releitura do dia 31, `partner_release_at` guarda a data
da última parcela original. A conta do parceiro mostrava "libera em" 60, 90 e até 363 dias depois
do pagamento para dinheiro que a antecipação traz em cerca de 30 (MP-2D8C5C, 3x paga em 30/11,
aparecia com 02/03/2027). Em 16/12 eram 263 vendas assim (40 em 2x, 222 em 3x, 1 em 12x) em Pare
Seguro, Abbapark e Nationpark, enquanto as 32 parceladas já relidas tinham caído todas entre 29 e 32
dias. A previsão do próximo repasse automático usava a mesma data e deixava essas vendas de fora.

**Decisão (Kallef, 16/12/2026): corrigir só a previsão.** O saque e o repasse de verdade seguem
pela data confirmada pela Pagar.me, para nunca sacar dinheiro que ainda não chegou.

| Onde | Data usada |
|---|---|
| `partner_account_statement` (coluna Liberação) | esperada |
| `payout_auto_forecast` (Próximo repasse automático) | esperada |
| `payout_withdrawable` (Disponível, Retido pelo prazo) e o repasse automático | confirmada, sem mudança |

`payout_sale_expected_release_at(pagamento, data do gateway, prazo, parcelas, relida em, antecipação
do recebedor)` devolve a regra de sempre (a maior entre a data do gateway e pagamento + prazo),
menos no parcelado ainda não relido de recebedor com `anticipation_enabled`: aí vale pagamento + 31
dias, o instante em que a releitura confirma a antecipação. Nunca antes do prazo da empresa, nunca
depois da data do gateway. À vista não muda. A função só roda dentro das RPCs (sem execute para
`anon` e `authenticated`).

No extrato, venda cuja data esperada passou sem a releitura confirmar sai como `unknown`
("aguardando a Pagar.me"), nunca como liberada.

**Efeito medido em 16/12/2026 (previsão do repasse de 10/01).** Pare Seguro R$ 37.236,09 para
R$ 64.244,52, Abbapark R$ 2.688,64 para R$ 4.091,74, Nationpark R$ 1.508,72 para R$ 1.892,40. O
disponível para saque não mudou (Pare Seguro R$ 3.047,80 antes e depois).

Migration `20261216200000`; pgTAP `payout_expected_release.test.sql` (7).

## A taxa que sai do parceiro (11/12/2026)

**O que aconteceu.** Depois da releitura, `payment.gateway_fee_cents` guarda o custo da cobrança
inteira: MDR e antifraude mais a antecipação das **duas** pernas. O razão do parceiro descontava esse
total sempre que a perna dele tinha `chargeProcessingFee`. Medido na conciliação do repasse de
10/12/2026: na MP-D1A204 (Pare Seguro) o razão descontou 809, que eram 788 de MDR na perna do
parceiro, 18 de antecipação dele e 3 de antecipação da Movepark. Eram três erros:

1. A antecipação da perna da Movepark (`anticipation_fee_movepark_cents`) saía do parceiro.
2. A antecipação do parceiro paga pela Movepark também saía dele. O razão é **neutro** para o que a
   Movepark paga: o `payment.split` gravado é o normal, e a cessão (`anticipation_comp_cents`) e o
   crédito devolvido (`fee_credit_returned_cents`) vão ao gateway por cima dele, sem entrar no razão
   (MP-895359: 17.591 gravados contra 18.237 enviados, a diferença são os 646 de crédito). Descontar a
   taxa sem somar o crédito tirava o dinheiro duas vezes.
3. Com o MDR pela Movepark e a antecipação pelo parceiro (o padrão desde 23/11/2026), o razão não
   descontava antecipação nenhuma, e a Pagar.me tira do recebedor. Nenhuma dessas vendas tinha sido
   relida ainda (96 cobranças em 11/12; as releituras começam por volta de 24/12).

No extrato, a venda descontava `gateway_fee_cents` e a linha "Taxa da antecipação do cartão"
descontava a antecipação do parceiro de novo.

**Regra (decisão do usuário em 11/12/2026).** Duas funções puras no banco, usadas por todo o razão
(migration `20261211660000`):

| Função | Conta |
|---|---|
| `payment_partner_card_fee_cents(split, gateway_fee, antecipação do parceiro, antecipação da Movepark)` | perna com `chargeProcessingFee` ? `gateway_fee` menos a antecipação das duas pernas : 0 |
| `payment_partner_fee_cents(..., pagador da antecipação)` | a de cima mais a antecipação da perna dele, só quando `booking.commission_anticipation_payer = 'partner'` |

- `payout_withdrawable`, `payout_auto_forecast`, `payout_debt_cents` e `payout_debt_lines` descontam
  `payment_partner_fee_cents`. A dívida do estorno é a perna menos essa taxa: ele devolve o que
  recebeu.
- `partner_account_statement` desconta na venda só `payment_partner_card_fee_cents`; a antecipação
  dele sai uma vez, na linha própria. A dívida do estorno no extrato usa a mesma taxa de
  `payout_debt_cents`.
- `payout_statement` (Manager › Repasses) segue mostrando `gateway_fee_cents` inteiro: lá ele é o
  custo da cobrança para a margem da Movepark, não o desconto do parceiro.
- No front, `buildMoneyBreakdown` já separava a taxa do cartão (`feeCents`) da antecipação do
  parceiro (`anticipationCents`). A dívida do estorno passou a seguir a mesma regra do banco, com o
  pagador vindo de `booking.commission_anticipation_payer` (`anticipation_payer`).

**Efeito no saldo (11/12/2026, `payout_withdrawable.available_cents`).** Só a Pare Seguro mudou:
R$ 1.854,97 para R$ 1.903,89 (+R$ 48,92, as 14 cobranças relidas com MDR por conta dela: 41,61 de
antecipação dela paga pela Movepark e 7,31 de antecipação da Movepark). Abbapark (R$ 957,20),
BePark (R$ 351,02) e Nationpark (R$ 629,92) não mudaram: as cobranças relidas delas têm o MDR e a
antecipação pagos pela Movepark, que já eram neutros.

Testes: pgTAP `taxa_do_parceiro_perna.test.sql` (14), Vitest `bookingMoney.logic.test.ts` (bloco
"taxa só da perna do parceiro").
