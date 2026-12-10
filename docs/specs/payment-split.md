# Gateway de pagamento com split — Recebedores (E0.1 · ADR-004)

> **Status:** E0.1.1 (camada de vínculo) + E1.3 (coleta de KYC) implementadas. Cobrança PIX/cartão
> com split (E0.1.2/.3) e webhooks de `booking.status` (E0.1.4) são as próximas subtarefas.

## ADR-004 — Gateway = Pagar.me (recebedores), atrás de uma camada de abstração

Regra fixa do projeto:

- O gateway é o **Pagar.me**. Split por **Recebedores** geridos na conta da Movepark — o parceiro
  **não cria conta** no gateway nem é abordado por ele (**fica invisível**).
- **PIX + cartão, PIX-first.**
- KYC do recebedor é coletado na **UI da Movepark** (E1.3), **nunca** redirecionando pro Pagar.me.
- **Camada de abstração obrigatória:** o domínio fala apenas pela interface `PaymentGateway`
  (`supabase/functions/_shared/payments`); o Pagar.me existe só no adapter. Trocar de gateway no
  futuro = novo adapter, sem tocar no domínio.

> **15/09/2026: a custódia acabou.** A Pagar.me não liberou a transferência entre recebedores,
> então o modelo abaixo (split desligado + repasse manual) fica desligado no repo e o split volta a
> ir ao gateway em toda cobrança. O que a custódia expunha passa a ser tratado pelo razão de dívida
> e pelo split dinâmico: ver
> [split-dinamico-e-divida-do-parceiro.md](./split-dinamico-e-divida-do-parceiro.md).

## Transição para custódia — o split no gateway virou interruptor (jul/2026)

**Estado atual: o split NÃO é enviado ao Pagar.me.** A chave `app_setting.pagarme_split_enabled`
nasce como `'false'` (migration `20260920000000_pagarme_split_toggle.sql`). Com ela desligada, as
quatro Edges que cobram (`create-pix-charge`, `create-card-charge`, `create-fare-upgrade`,
`change-booking-dates-paid`) omitem a chave `split` do pedido e o valor cai inteiro na conta da
Movepark. A Pagar.me abriu uma conta escrow para a Movepark, e o repasse ao parceiro passa a ser
operação nossa.

Detalhe que não é opcional: a chave precisa ser **omitida**, nunca enviada como array vazio. A API
valida o array e recusa o pedido. Está resolvido em `buildOrderBody` e `buildCardOrderBody` com
spread condicional, e coberto por teste.

**O snapshot `payment.split` continua sendo gravado nos dois modos.** Ele deixou de ser instrução
para o gateway e passou a ser o razão de quanto devemos ao parceiro. É dele que `payout_statement`
e `payout_balance` derivam, então o extrato do parceiro continua correto: o que muda é onde o
dinheiro está, não a conta.

**Como o repasse sai daqui: `POST /transfers` tem DUAS semânticas, definidas pelo CORPO.** Esta é a
armadilha central da rota, e custou caro descobrir: o endpoint é o mesmo, o que muda é o payload.

| Corpo | O que faz |
|---|---|
| `{ amount, recipient_id }` | **Saque.** O recebedor é a ORIGEM e o destino é a conta bancária dele |
| `{ amount, source_id, target_id }` | **Repasse entre recebedores.** É o que serve à custódia |

O saque está **provado** em produção (31/07/2026, transfer `539328550`): saiu com `source_type:
recipient` apontando para a Agência Fera e `target_type: bank_account`, e o saldo dela caiu de 11329
para 9962 (1000 do saque mais 367 de taxa), sem o master se mover.

O repasse entre recebedores está **documentado** em
<https://docs.pagar.me/page/transferência-entre-recebedores>, com dois pré-requisitos: pelo menos um
dos lados (`source_id` ou `target_id`) precisa ser o **recebedor principal da conta**, e recebedor
com id no formato antigo (`rp_`) não é aceito, tem que recriar. Os nossos são `re_`.

Consequência para a arquitetura: **o modelo de custódia fecha inteiro dentro do Pagar.me.** Cobrança
sem split cai no master, a Movepark segura e calcula, e o repasse vira `POST /transfers` com
`source_id` (master) e `target_id` (parceiro). Ou seja, **o recebedor, o KYC e a prova de vida
continuam necessários**: sem recebedor ativo não existe `target_id`.

Reprodutível no workflow n8n `80lgEb2uOYQqSPzn` ("Pagarme - Transferencia (probe)"), com o nó de
transferência desligado por padrão porque move dinheiro real.

> **Lição de método, registrada de propósito.** A conclusão anterior desta seção dizia que não
> existia rota para creditar recebedor. Ela veio de um teste que usou `recipient_id`, montado a
> partir da suposição que se queria verificar, e o resultado foi então usado para confirmar a
> suposição. O teste estava certo sobre o que testou e errado sobre a pergunta. Antes de declarar
> que uma capacidade não existe no gateway, varra o índice de endpoints E as páginas de guia
> (`/page/...`), não só a referência (`/reference/...`): esta rota só aparece descrita em `/page`.

**Também validado no mesmo dia: a cobrança sem split funciona.** MP-BE2E2B (R$ 102,90) saiu sem a
chave `split` e caiu inteira no master da Movepark; o saldo do parceiro não recebeu nada; e o
`payment.split` foi gravado com as duas pernas (7650 parceiro / 2640 Movepark), mantendo o extrato
de pé. Payload sem split, razão preservado.

**Medido em produção (31/07/2026), o que já é fato:**

- Saldo é **por recebedor**: `GET /recipients/{id}/balance` responde 200 com `available_amount`,
  `waiting_funds_amount` e `transferred_amount`. `GET /balance` no nível da conta dá **404**.
- O dinheiro da Movepark cai no recebedor master (`app_setting.pagarme_movepark_recipient_id`).
- **A taxa do gateway é R$ 1,46 numa venda de R$ 147,90 (0,99%)** e hoje sai inteira do parceiro:
  a perna dele recebeu 11475 e ficou com 11329 disponível, enquanto a perna da Movepark recebeu
  3315 e ficou com 3315. É o custo que nunca entrou no nosso banco e que a custódia transfere
  para a Movepark.
- `POST /transfers` tem rate limit apertado (`x-ratelimit-limit: 7`). Repasse em lote precisa
  respeitar isso, e a rota aceita header `Idempotency-Key` (usar desde o início, senão retry vira
  transferência duplicada).

**Reverter é trocar a chave para `'true'`.** O código dos dois modos convive.

### Pontos abertos que a custódia expõe

- `payout_withdrawal` só é alimentada pelos webhooks `transfer.*`. Sem saldo do parceiro no
  gateway, ela para de receber linhas e o "já transferido" da tela do parceiro congela.
- ~~Não existe código que execute o repasse.~~ **Resolvido em 11/09/2026:** o repasse entrou em
  [repasse-ao-parceiro.md](./repasse-ao-parceiro.md) (E0.3.4). `payout_balance.balance_cents` mudou
  de significado junto: deixou de ser "líquido menos saques" e passou a ser "quanto a Movepark ainda
  deve", com o saque saindo da conta da dívida (ele é o parceiro tirando dinheiro que já é dele).
- ~~A tela do parceiro lê só a dívida, então venda com split enviado aparece como zero.~~
  **Resolvido em 15/09/2026:** migration `20261117153000`. `payout_balance` ganhou
  **`gateway_credited_cents`**, a parte do parceiro nas vendas que foram ao gateway, pelo mesmo
  rateio proporcional de estorno do resto da função. É o complemento exato de `owed_cents` sobre o
  mesmo conjunto, então `owed + gateway_credited = net_partner` (invariante coberta em
  `payout_owed.test.sql`). O card de saldo passa a falar do crédito do gateway quando ele existe
  (`resumoSaldo`, em `saldo.logic.ts`), e fica idêntico ao de hoje enquanto a custódia estiver
  ligada. O problema estava vivo, não latente: **Virapark (R$ 525,00) e Motion Park (R$ 283,05)**
  vendiam com split enviado em jun/jul e a tela dos dois mostrava R$ 0,00.
  **O título fala de crédito acumulado, de propósito, e não de saldo parado no recebedor:**
  `payout_withdrawal` só é alimentada pelo webhook `transfer.*`, que nunca chegou nesta conta, e o
  recebedor da Virapark tem transferência automática mensal (dia 10), então o dinheiro vai para o
  banco dela sem passar por nós. Afirmar "no seu recebedor" seria afirmar um saldo que ninguém leu.
- ~~Mostrar o saldo real do recebedor exige ler `GET /recipients/{id}/balance`.~~ **Feito em
  15/09/2026:** migration `20261117170000`. O cron `refresh-recipients` passou a ler o saldo dos
  recebedores ativos na mesma volta (recuo de 1h, `BALANCE_TTL_MINUTES`) e guarda os três números do
  gateway em `payout_recipient`: `balance_available_cents`, `balance_waiting_cents` e
  `balance_transferred_cents`, com `balance_synced_at`. O terceiro fecha o buraco do
  `payout_withdrawal`, porque é o que o gateway já mandou para o banco do parceiro, inclusive por
  transferência automática. Resposta ruim nunca vira zero (`decidirSaldo` devolve `null` e a foto
  anterior fica), senão um 401 escreveria "disponível R$ 0,00" e o parceiro leria que o dinheiro
  sumiu.

### 15/09/2026: cinco dos seis recebedores não existem no gateway

A primeira leitura de saldo devolveu **404 para 5 dos 6 recebedores ativos**. A sonda seguinte, em
`GET /recipients/{id}`, respondeu `{"message": "Recipient not found."}` para os cinco:
**Gaita Park, Lisboa Park, Maxi Park, Motion Park e Virapark**. O único que existe é o da Agência
Fera (`re_cms7…`), que é também o único criado pela nossa Edge `sync-recipient`. Os cinco só têm
evento de `webhook` no histórico de `payout_recipient_event`, ou seja, o id veio de fora.

Por que importa: `payout_recipient.status = 'active'` é o que diz que o parceiro está pronto para
receber. Com o recebedor inexistente, um repasse morre em 404 e uma venda com split apontaria para
um id que o gateway não reconhece. A tela mostrava tudo verde, inclusive o botão **Repassar**.

O que foi feito (migration `20261117183000`): a Edge grava `payout_recipient.gateway_missing_at`
quando a sonda confirma o 404 e limpa o carimbo na primeira leitura boa; `payout_owed_overview`
passa a trazer `recipient_missing` e a listar a empresa **mesmo sem dívida aberta** (senão o caso
sumiria justamente de quem vende com split, que tem dívida zero por desenho); o card do Manager
mostra "Recebedor não existe no gateway" e não oferece o botão.

O que **não** foi feito, de propósito: o `status` continua `active`. A listagem pública depende de
recebedor ativo, então rebaixá-lo tiraria cinco parceiros do ar por causa de uma leitura de API.
Recriar o recebedor pela `sync-recipient` (`action: "create"`) é o caminho de conserto, mas envolve
reenviar KYC ao gateway e avisar o parceiro por e-mail, então é decisão de quem toca o negócio.

### Corrigido em 11/09/2026: o extrato passou a devolver só o que é devido

Migration `20261114101500_extrato_repasse_so_o_que_e_devido.sql`, pgTAP
`payout_statement_correcao.test.sql`. Duas contas erradas em `payout_statement`/`payout_balance`:

**Receita de serviço da Movepark entrava como dívida com o parceiro.** `create-fare-upgrade` e
`change-booking-dates-paid` cobram valor 100% nosso e gravam o split com **uma perna**, apontando
para o recebedor master, com `liable: true`. Esse `true` é exigência do gateway (o split precisa de
um responsável por chargeback), não titularidade do dinheiro. Como a leitura classificava parceiro
por `liable`, a Tarifa e a diferença de datas viravam repasse devido. Quem separa os casos agora é
**`payment.kind`**: só `booking` tem perna de parceiro (desde 17/11/2026 também `date_change`, cuja
diferença é da vaga e grava as duas pernas, ver `booking-modifications.md` §8). Comparar o `recipientId` com
`app_setting.pagarme_movepark_recipient_id` foi descartado, porque trocar o recebedor master
reescreveria o passado de todo extrato já emitido.

Medido em produção no dia da correção: **R$ 224,00** saíram da coluna de devido (Motion Park R$
149,40 em 6 upgrades; Virapark R$ 24,90 em 2 upgrades mais R$ 49,70 de uma troca de datas).

**Estorno parcial não era descontado.** O total muda o status para `refunded` e some do líquido
sozinho; o parcial (evento `charge.partial_canceled`, hoje feito no painel da Pagar.me) deixa o
pagamento em `paid` com `refunded_amount` preenchido, e o valor seguia contando inteiro. Com
custódia isso é repasse indevido em dinheiro. O desconto agora é **proporcional nas duas pernas**,
espelhando a reversão do gateway, e a identidade `bruto − estornado = líquido` continua fechando.
Medido: **R$ 87,60** a menos no saldo do Virapark, de uma reserva de R$ 149,50 com R$ 109,50
estornados.

A linha do extrato (`p_include_lines`) passou a mostrar o valor já líquido do estorno parcial. Os
nomes dos campos do JSON não mudaram, então o front não muda.

### Corrigido em 11/09/2026: a taxa do gateway virou lançamento

Migration `20261114143000_taxa_do_gateway_vira_lancamento.sql`, pgTAP `gateway_fee.test.sql`.

Antes da custódia o desconto da taxa acontecia dentro do Pagar.me, pelo `charge_processing_fee` na
perna do parceiro, e nunca precisou existir no nosso banco. Com o split desligado a cobrança
inteira cai na Movepark e a taxa virou custo nosso, sem lançamento: o Faturamento mostrava comissão
bruta e a margem real era sempre menor que a da tela.

**A taxa não vem na order nem na charge.** O único lugar da Core v5 que traz é
**`GET /payables?charge_id=…`**, um recebível por parcela, com `fee`, `anticipation_fee` e
`fraud_coverage_fee` ([doc](https://docs.pagar.me/reference/retornando-receb%C3%ADveis)). O
recebível também não nasce no mesmo instante do `charge.paid`, então a apuração é assíncrona.

| Peça | Onde |
|---|---|
| Leitura no gateway | `listPayables(chargeId)` na interface `PaymentGateway`; `buildPayablesResult` no adapter |
| Soma do custo | `_shared/payments/fees.ts` (`totalGatewayFeeCents`), fora do adapter porque opera no tipo agnóstico |
| Persistência | `payment.gateway_fee_cents` + `gateway_fee_synced_at`, com índice parcial do que falta apurar |
| Apuração | Edge `reconcile-gateway-fees`, cron de 30 min, lote de 25, janela de 10 min a 90 dias, **recuo de 6 h** entre tentativas da mesma cobrança e quem nunca foi tentado primeiro |
| Exibição | Manager › Repasses: taxa e **margem** (comissão menos taxa) ao lado da comissão |

**Nulo é "ainda não apurado", e isso não é detalhe.** Gravar zero quando o recebível não existe
esconderia justamente o que falta apurar. A Edge carimba `gateway_fee_synced_at` na tentativa e
deixa o valor nulo, e o extrato soma só o que tem valor.

Provado na primeira execução: **MP-BE2E2B**, a venda real de R$ 102,90 de 31/07/2026, apurou
**R$ 1,02**, ou 0,99%, exatamente a taxa medida por saldo de recebedor naquele dia. As outras 24
cobranças do lote são da fase de sandbox e não têm recebível, então ficaram nulas.

**Recuo entre tentativas (15/09/2026).** O filtro original ignorava `gateway_fee_synced_at`: as mesmas 25 cobranças sem recebível voltavam a cada 30 minutos (190 execuções, uns 4.750 `GET /payables` inúteis em quatro dias) e as outras pagas nunca entravam no lote. Agora só entra quem nunca foi tentado ou foi tentado há mais de 6 horas, com o nunca-tentado primeiro.

**Armadilha do cron:** o default de `timeout_milliseconds` do `pg_net` é 5 s, e o lote são até 25
consultas sequenciais. Com o default a Edge roda até o fim, mas o `pg_net` desiste antes e grava
`Timeout of 5000 ms reached` em `net._http_response`, deixando a apuração sem resposta para olhar.
O job envia `timeout_milliseconds := 60000`. Os outros crons de reconciliação usam o default e têm
o mesmo risco quando o lote cresce.

### Corrigido em 11/09/2026: vender não depende mais de ter recebedor

Com a custódia ligada o split **não** vai ao gateway e a cobrança cai inteira na conta da Movepark.
Mesmo assim, `create-pix-charge` e `create-card-charge` recusavam com **409** qualquer unidade cujo
parceiro não tivesse `payout_recipient.external_recipient_id`. Exigiam um recebedor que aquele
caminho não usa.

Isso contradizia duas decisões do próprio projeto: a separação entre "publicar no catálogo" e
"estar apto a receber" (a razão de `payout_recipient.status` existir à parte do `onboarding_status`,
logo abaixo), e o E1.9, que deixa o parceiro publicar **antes** do KYC de propósito. Na prática,
todo parceiro que publicasse e recebesse reserva antes de concluir o KYC via o cliente chegar até a
tela de pagamento e travar ali, depois de preencher tudo.

O gate passou a ser condicional (`splitEnabled && !recipient`), e `buildSplit` ganhou
`requireRecipients`: com o split indo ao gateway os ids seguem obrigatórios (ele precisa saber para
quem mandar); em custódia a perna do parceiro nasce com `recipientId: null`. O snapshot continua
sendo gravado, porque é o razão do que devemos, e quem lê esse razão (`payout_owed_cents`,
`payout_statement`) usa `liable` e o valor, **nunca** o `recipientId`; o repasse pega o destino em
`payout_recipient`. Resultado: vende agora, paga quando o KYC sair, e a
[RPC do repasse](./repasse-ao-parceiro.md) continua exigindo recebedor `active` na hora de mover o
dinheiro.

Cinco unidades estavam nesse estado em produção (Airpark Faro e Lisboa, Redpark Lisboa, Skypark
Lisboa e Moveparking Nova Iguaçu, todas do seed de 27/05/2026).

## Por que um estado próprio de "ficha para receber"

`company.onboarding_status` (`pending_review→approved→in_progress→active→rejected`) é sobre
**publicar no catálogo** (go-live). Estar **apto a receber** é outro concern (análise do gateway,
KYC, dados bancários) — por isso tem ciclo próprio em `payout_recipient.status`. Uma empresa pode
estar `active` no catálogo e ainda `pending`/`action_required` para receber.

## Modelo de dados (migration `20260627000000_payout_recipients.sql`)

Separa três conceitos:

| Tabela / coluna | Concern | Agnóstico ao gateway? |
|---|---|---|
| `company.take_rate_bps` | Comissão da Movepark retida no split (basis points; default global `app_setting.default_take_rate_bps` = `2000` = **20%**, e o mesmo valor no default da coluna). Nasceu 1500 na migration `20260627000000` e foi para 2000 **à mão em produção**, sem migration; o repo só se alinhou em 11/09/2026 (`20261116093000`), até então um stack novo nascia cobrando 5 pontos a menos sem ninguém notar. Por **empresa**. Editável em **Manager › Financeiro › Comissões** (`/manager/finance/commissions`), via RPC `set_company_take_rate` (gate `is_hub_admin`, valida 0..10000; migration `20260723000000`). O **Faturamento** (`finance-billing`) calcula a comissão com essa taxa real por empresa (não há mais taxa fixa). | ✅ |
| `company_payout_account` (1:1 com company) | Dados de **banco/KYC** do parceiro (CNPJ/CPF, conta, titular). Preenchido na UI da Movepark (E1.3). **Nunca** exposto ao front. | ✅ |
| `payout_recipient` (único por `(company_id, provider)`) | Registro do recebedor **no gateway**: `external_recipient_id`, `status`, `last_provider_status` (cru), `kyc_url`, `requirements` (pendências). | ❌ (por provider) |
| `payout_recipient_event` (append-only) | **Log** de cada interação com o gateway (`create`/`refresh`/`webhook`): `http_status`, `request` (redigido), `response` cru. Fonte das pendências a comunicar ao parceiro. | — |

**RLS:** `hub_admin` full nas três; `company_operator` só **SELECT** das próprias linhas (via
`current_company_ids()`); **nenhuma escrita por RLS** — toda escrita passa pela Edge `sync-recipient`
(service_role). Espelha o padrão de `api_request_log`/`company_onboarding`.

### Ciclo de vida `payout_recipient_status`

```
draft ──────────→ pending ──────────→ active        (apto a receber)
(criado na        (enviado ao          ↑
 Movepark,         gateway, em          │
 não enviado)      análise)             │
                      │                 │
                      └→ action_required ┘   (gateway pediu verificação: kyc_url + requirements)
                      └→ refused             (recusado)
active ───────────────→ suspended            (bloqueado depois de ativo)
```

## Camada de abstração — `supabase/functions/_shared/payments/`

- **`types.ts`** — `PaymentGateway` (interface), `RecipientInput` (dados agnósticos),
  `RecipientResult` (`externalId`/`status`/`rawStatus`/`kycUrl`/`requirements`/`raw`/`httpStatus`),
  `RecipientStatus` (espelha o enum SQL), `GatewayConfigError`. Cobranças (`createCharge`/`refund`)
  entram em E0.1.2/.3 — a interface reserva o lugar.
- **`pagarme.ts`** — `PagarmeGateway` + helpers puros testáveis: `pagarmeBaseUrl` (host ÚNICO da
  Core v5 `api.pagar.me`; o ambiente é definido pela **chave**, não por host: só o teste tem prefixo
  (`sk_test_`), a chave viva é `sk_<hash>` (**não** existe `sk_live_`; `sdx-api` é da skill de
  Checkout e **não** atende a Core v5), `pagarmeAuthHeader`
  (Basic `base64(secret:)`), `mapRecipientStatus`, `normalizeRequirements`, `extractKycUrl`,
  `buildCreateRecipientBody`, `buildRecipientResult`.
- **`mock.ts`** — `MockGateway` (aprova na hora; paridade com `payment.provider='mock'`).
- **`index.ts`** — `getGateway(provider)`: **único ponto de dispatch** por provider.

> ⚠️ O **corpo exato** de `POST /recipients` e a forma do link de KYC dependem da **Recipients API
> doc** do Pagar.me (a confirmar). `buildCreateRecipientBody` monta o que já temos (banco + código +
> dados básicos); os campos completos de KYC chegam com E1.3 — até lá o gateway responde com
> `requirements`, que é justamente o fluxo de verificação. Toda a lógica pura já é testável sem rede.

## Edge Function — `supabase/functions/sync-recipient`

`POST /functions/v1/sync-recipient` · `Authorization: Bearer <JWT hub_admin>` ·
`{ company_id, action: "create" | "refresh", provider?: "pagarme" }`

- Restrito a **hub_admin** (mesmo padrão de `approve-partner`: `userClient` p/ auth + `admin`
  service-role p/ escrita; `runBg` para o evento de log; nunca loga segredo).
- Garante a linha `payout_recipient` (`draft`).
- `create`: lê `company_payout_account` → `getGateway(provider).createRecipient(...)` → grava
  `external_recipient_id`/status/`kyc_url`/`requirements` e registra `payout_recipient_event`.
- `refresh`: `getRecipient(externalId)` → atualiza status/pendências/link e registra evento.
- Resposta: `{ ok, status, external_recipient_id, kyc_url, requirements }`.

### Prova de vida (KYC link)

O `PagarmeGateway` resolve o link de prova de vida **dentro do adapter** (domínio fica limpo): ao
criar/sincronizar, se o status normalizado ainda pode exigir KYC (`recipientCanNeedKyc` → `pending`
ou `action_required`), chama `POST /recipients/{id}/kyc_link`. Se o gateway devolve um link (200),
o resultado vira `action_required` com `kyc_url`; se devolve **404** (prova de vida não aplicável —
o caso de **staging, que aprova automaticamente**), segue sem link. Não há cenário de produção ainda,
então é só isto: aprovou → `active` sem link; precisa de prova de vida → guardamos o `kyc_url`.

O parceiro vê e clica no link pelo **`RecipientKycBanner`** (status `action_required` + `kyc_url`),
exibido na **dashboard do operador** e no **passo "Recebimento"** do wizard; o hub_admin também vê o
link no `RecipientPanel`.

### Fluxo (como o parceiro fica vinculado)

1. Parceiro aprovado no Manager (`approve-partner`) → existe `company`.
2. Dados de banco/KYC entram em `company_payout_account` (manual para o recebedor de teste; UI = E1.3).
3. hub_admin aciona **Criar recebedor** no painel → `sync-recipient` `create` → recebedor criado no
   gateway, `external_recipient_id` gravado, status refletido.
4. Se o gateway pede verificação → `status = action_required`, `kyc_url` + `requirements` exibidos no
   Manager para o parceiro resolver. **Sincronizar status** (`refresh`) reavalia.

## Frontend (Manager) — `src/features/payouts/`

- `api.ts` — `useRecipient(companyId)`, `useSyncRecipient()` (invalida `payoutKeys.all`),
  `useRecipientsOverview()` (todas as empresas + recebedor embutido, para a visão consolidada).
- `status.ts` — `payoutStatusLabel`/`payoutStatusTone` (espelha `onboarding/status.ts`).
- `RecipientPanel.tsx` — badge de status, link de verificação, lista de pendências e botão
  **Criar/Sincronizar recebedor**; embutido no `ApplicationDrawer` quando o parceiro está
  `approved`/`in_progress`/`active`.

### Visão consolidada — Manager → **Recebedores** (`/manager/finance/recipients`)

Painel de manutenção (hub_admin) que lista **todas as empresas com o status do recebedor** no
gateway e permite **criar/sincronizar** por linha (mesma Edge `sync-recipient`) + **Editar KYC**
(`PayoutKycDialog`). Resolve a dor operacional do checkout falhar com *"o estacionamento ainda não
tem recebedor ativo no gateway"*: empresas publicadas sem recebedor `active` sobem como **"precisa de
atenção"** (`needsAttention` = vende no catálogo mas `recipient_status != 'active'`). Lógica pura
testável em `src/routes/manager/finance-recipients.logic.ts` (mapeamento, ordenação, resumo).
A ação **Criar recebedor** só aparece quando a empresa **já tem KYC** (`company_payout_account`);
sem KYC, o botão vira **Preencher KYC**. Quando há `external_recipient_id`, vira **Sincronizar**.

### Sincronização do status do recebedor (3 caminhos)

O `payout_recipient.status` é um snapshot local; é mantido fresco por:

1. **Webhook (push)** — `pagarme-webhook` trata `recipient.*` (`recipient.updated`/`created`): casa por
   `external_recipient_id`, mapeia o status cru (`mapRecipientStatus`) e atualiza `status` +
   `last_provider_status` (log em `payout_recipient_event` kind `webhook`). Self-healing — vira
   "Apto a receber" sozinho quando o gateway aprova. Cadastrar o evento no painel do Pagar.me.
2. **Cron (poll de segurança)** — Edge `refresh-recipients` (`verify_jwt=false`, header
   `x-refresh-recipients-key` do Vault) reavalia via `getRecipient` os que estão `pending`/
   `action_required` com `external_recipient_id`; pg_cron `refresh-recipients` a cada 15 min
   (migration `20260719000000`).
3. **Manual** — botão **Sincronizar** na linha (`sync-recipient` action `refresh`).

> **Hardening (E2.8):** o `create` do `sync-recipient` **não** avança o status quando o gateway não
> devolve `external_recipient_id` (falha) — antes isso deixava um recebedor "Em análise" fantasma sem
> id, que não dava pra sincronizar nem recriar. Agora mantém `draft` e devolve erro com as pendências.

## Testes

- **Deno** (`bun run test:edge`): mapeamento de status, base URL por prefixo, Basic auth,
  normalização de `requirements`, `buildCreateRecipientBody`, `redactRecipientBody`, `parseSyncInput`,
  `MockGateway`.
- **pgTAP** (`bun run test:db`): tabelas/enum, default de `take_rate_bps`, unique `(company,provider)`,
  RLS (operator só lê o próprio e não escreve; hub_admin full).
- **Vitest**: `payouts/status.ts` + `RecipientPanel` (gating + estados).

## Coleta de KYC do recebedor (E1.3) — formulários do parceiro

O Pagar.me exige, para criar o recebedor PJ, um `register_information` completo + `default_bank_account`.
Os campos são coletados na **UI da Movepark** (ADR-004), distribuídos assim:

- **Onboarding 1 (lead, `/seja-parceiro`)** — mantido **leve**: só máscara/validação de **CNPJ** no
  campo que já existia (`tax_id`). Nenhum campo novo de KYC.
- **Onboarding 2 (wizard)** — **novo passo "Recebimento"** (`StepPayout`, passo 6; Revisão passou a 7).
  Coleta todo o KYC. É **opcional para o go-live** (o operador pode "Pular por enquanto"); estar apto
  a receber é rastreado por `payout_recipient.status`, separado do catálogo.
- **Manager** — `RecipientPanel` ganhou **"Editar dados (KYC)"** (`PayoutKycDialog`), reusando o mesmo
  formulário; o hub_admin grava direto pela RLS `admin_all`. O `CompanyForm` do Manager e o
  `Step1Company` também passaram a mascarar/validar o CNPJ.

**Modelo escolhido:** **PJ (corporation)**, **um representante legal** (managing_partner). Campos:

| Bloco | Campos |
|---|---|
| Empresa | razão social (`trading_name`), nome fantasia (`company_name`), CNPJ, tipo societário (`corporation_type`), e-mail, telefone, faturamento anual (`annual_revenue`), data de fundação (`founding_date`) |
| Endereço da empresa | CEP, rua, número, complemento, bairro, cidade, UF, ponto de referência |
| Representante legal | nome, CPF, e-mail, telefone, nascimento, renda mensal, ocupação, nome da mãe, **declaração de representante legal** (`self_declared_legal_representative`) + endereço do representante |
| Conta bancária | banco, agência (+dígito), conta + dígito, tipo (corrente/poupança), titular |

**Fonte única de validação:** `src/features/payouts/kyc.ts` (schema Zod, pt-BR; CNPJ/CPF com dígito
verificador, datas, CEP, telefone). Máscaras puras em `src/lib/masks.ts`; validação de documentos em
`src/lib/documents.ts`. O form reutilizável é `PayoutKycForm` (react-hook-form + zodResolver).

**Persistência:** colunas planas de banco/identidade em `company_payout_account` + **`kyc_details` (jsonb)**
com o restante do `register_information` (endereço, telefone, faturamento, fundação, tipo societário,
representante). Dinheiro é guardado em **reais** (inteiro). Escrita pelo operador via RPC
`onboarding_upsert_payout_account` (guarda `onboarding_assert_editable` + bump do passo 6); pelo
hub_admin direto na tabela (RLS). O adapter `pagarme.ts` monta o `register_information` (corporation,
`main_address`, `phone_numbers`, `managing_partners[0]`) a partir do `kyc_details` na hora de criar o
recebedor (`founding_date` convertido para `YYYY-MM-DD`).

## Cobrança PIX com split (E0.1.2)

Migration `20260629000000_pix_charges.sql`: colunas em `payment` (`method`, `pix_qr_code`,
`pix_qr_code_url`, `expires_at`, `split` jsonb), `app_setting.pagarme_movepark_recipient_id`
(editável no Manager → Configurações → Pagamentos) e `payment_webhook_event` (idempotência, só
service_role).

**Fluxo:**
1. Cliente no checkout → Edge **`create-pix-charge`** (JWT). Carrega a reserva (dona, pendente, não
   expirada), o recebedor do parceiro (`payout_recipient.external_recipient_id`, precisa existir) e o
   `company.take_rate_bps`.
2. **Split** (`_shared/payments/split.ts`, puro/testado): comissão = `round(total * take_rate_bps/10000)`
   → recebedor master da Movepark; restante → recebedor do parceiro. **A Movepark paga a taxa do
   gateway (decisão de 18/09/2026):** `charge_processing_fee` e `charge_remainder_fee` = true na
   perna da Movepark e false na do parceiro, que recebe a perna cheia. Até 17/09/2026 era o
   contrário (o parceiro absorvia); as vendas antigas ficam como foram cobradas, e todo cálculo
   que depende disso (líquido do extrato, dívida, estorno híbrido, piso do abatimento) lê a flag
   gravada no `payment.split`, então convive com os dois. **Exceção:** se a perna da Movepark é
   menor que a taxa estimada (`estimatedGatewayFeeCents`: 1,5% no PIX, 6% no cartão; acontece com
   take_rate muito baixo ou cupom de plataforma), ou não existe, a taxa volta para a perna do
   parceiro: o gateway cobra de quem está marcado e uma perna menor que a taxa ficaria negativa.
   `liable` (chargeback) segue na Movepark desde 15/09/2026.
   `type: "flat"` em centavos; a soma é sempre o total. Comissão 0 → só a perna do parceiro.
   **Comissão por origem (E0.3.12, 18/09/2026):** o `take_rate` e o pagador da taxa deixaram de
   vir direto da empresa. A Edge lê o pacote congelado na reserva (`booking.commission_*`, via
   `commissionForCharge`): sem regra é o padrão acima (`company.take_rate_bps`, Movepark paga); com
   regra, a comissão e o `feePayer` dela. A exceção da perna pequena continua valendo. Ver
   [comissao-por-origem.md](./comissao-por-origem.md).
3. `getGateway("pagarme").createPixCharge(...)` → `POST /orders` com `payments[].pix` (`expires_in`)
   + `payments[].split[]`. Grava `payment` (provider=pagarme, `provider_payment_id`=order id, QR,
   `expires_at`, snapshot do split) e devolve `qr_code` (copia-e-cola) + `qr_code_url`.
4. Front: aba **PIX** do `Step3Payment` gera a cobrança real e renderiza o QR (via `lib/qr`); cartão
   segue no `mock-payment` até a E0.1.3.

> **Validade do QR = janela de hold (E0.3.1-a, ADR-005).** A validade do QR (`expires_in`) deixou de
> ser fixa em 1 h e passa a ser **a config única** `app_setting.booking_hold_minutes` (default 30,
> via `get_booking_hold_minutes()`), a **mesma** que governa `booking.expires_at`. Gerar o
> PIX/cartão **renova** `booking.expires_at = now() + hold`, então o hold sempre cobre a validade do
> QR, e acaba o desencontro que deixava dinheiro capturado sem vaga. Ver
> [booking-flow.md](./booking-flow.md).
>
> **Vale para as quatro cobranças desde 11/09/2026.** `create-fare-upgrade` e
> `change-booking-dates-paid` tinham ficado para trás, com `PIX_EXPIRES_IN_SECONDS = 3600` cravado
> no arquivo. Na troca de datas isso não era cosmético: o `payment.expires_at` que sai de lá é o que
> o cron `expire-date-change-holds` usa para soltar a vaga nova, então o QR e o hold da vaga eram
> dois relógios diferentes. A conversão vive em `_shared/payments/hold.ts`
> (`pixExpiresInSeconds`), que espelha a faixa da RPC (5 a 1440 minutos, default 30) para uma RPC
> sem resposta não virar `NaN` no `expires_in` da cobrança.

> **Recebedor master da Movepark:** configurável em `app_setting.pagarme_movepark_recipient_id`
> (Manager). Use o de staging agora; trocar para produção é só editar o valor.

### Webhook de status (E0.1.2/.4)

Edge **`pagarme-webhook`** (`verify_jwt=false`, deploy com `--no-verify-jwt`): valida **Basic auth**
(secret `PAGARME_WEBHOOK_BASIC_AUTH` = `user:pass`, configurado no painel do Pagar.me) com **comparação
em tempo constante** e **fail-closed em produção** (`isProductionKey()`: qualquer chave que não seja
`sk_test_` exige o secret; sem ele → 401. Em staging `sk_test_` continua opcional. A checagem nasceu
como `startsWith("sk_live_")`, prefixo que a Core v5 não usa, e deixava o webhook aberto em produção).
**Idempotência** por id do evento (`payment_webhook_event`),
casa o `payment` por `provider_payment_id` (order id, ou `metadata.booking_id`) e decide a ação pelo
**TIPO do evento** via `webhookIntentFromType()` — **não** pelo `data.status` (num estorno de PIX a
Pagar.me manda `charge.refunded` com `data.status:"paid"`; confiar no status fazia o estorno nunca
refletir). `charge.paid`/`order.paid` → `payment.paid` + confirma via **`confirm_or_refund_booking`** (E0.3.1-a:
reconfirma se há vaga, senão estorna automático no **caso 4c** — pago sobre reserva já expirada;
idempotente, `noop` se já `confirmed`);
`charge.refunded` → `payment.refunded` (**sem** cancelar o booking — estorno ≠ cancelamento);
**`charge.chargedback`** (desde 15/09/2026) → mesmo trilho do estorno total, com `refund_reason =
"chargeback (contestação no banco)"` e log de erro: é dinheiro que saiu sem ninguém pedir, estado
final na Pagar.me, sem estorno por API depois. No razão o devido ao parceiro cai e, se já foi
repassado, vira `overpaid_cents`. Até então o evento caía no default e era ignorado;
`charge.partial_canceled` → registra `refunded_amount`. Idempotência **resiliente** por `processed_at`
(evento que falhou reprocessa na reentrega). **Redes de segurança:** Edge **`reconcile-refunds`** (cron
15 min) recupera estornos pendentes cujo webhook nunca chegou, e **`reconcile-confirmations`** (cron
15 min) recupera confirmações perdidas (pago sem vaga → reconfirma ou estorna). O polling do checkout
(`useCheckoutBooking`) detecta a confirmação no banco.

> **O pagamento que fica em `pending` para sempre (varredura de 15/09/2026).** As duas redes acima
> partem de um pagamento que o nosso banco JÁ tem como `paid`, ou de um estorno já pedido. Nenhuma
> perguntava ao gateway o que houve com um pagamento **pendente**. Com o `charge.paid` perdido, o
> cron expira a reserva e a linha fica pendente para sempre: se o cliente pagou, entrou dinheiro que
> ninguém no sistema sabe que entrou, sem tela e sem rotina que olhe. Fecha a Edge
> **`reconcile-pending-charges`** (cron `7 */6 * * *`, chave no Vault), que faz `GET /orders/{id}` e
> escreve só status: **pago** vira `paid` pela mesma RPC monotônica do webhook, **recusada/cancelada/
> estornada** encerram a linha, e **pendente com validade vencida** (mais 15 min de margem) vira
> `failed`. Erro de consulta nunca encerra linha: não conseguir perguntar não é ouvir "não foi pago",
> e marcar `failed` esconderia justamente o pagamento recebido. `POST` com `{"dry_run": true}` relata
> sem escrever. Duas peças acompanham: `confirm_or_refund_booking` **não reconfirma estadia já
> terminada** (devolver o dinheiro é o único desfecho quando a diária passou, senão a descoberta
> viraria dívida com o parceiro por uma vaga que ninguém usou), e `reconcile-confirmations` passa a
> olhar também reserva **`expired`**, que é onde essas linhas caem. Primeira execução: 5 PIX de
> agosto, todos presos desde a criação; o gateway respondeu **nenhum pago**, e as 5 linhas foram
> encerradas.

> **`authorized` populado (E0.3.1-a).** O `mapChargeStatus` passa a emitir **`authorized`** para
> cartão em análise/antifraude (`authorized`/`analyzing`/`in_analysis`/`pending_review`) — habilita a
> blindagem do cron (ADR-005): `payment.status = authorized` = dinheiro comprometido, o cron não
> expira. **PIX ocioso** (`waiting_payment`) permanece em `pending` e continua expirando.

**Emissão do voucher no `pago` (E0.1.4):** ao confirmar, o webhook **pré-gera o voucher** com service
role e persiste `booking.voucher_url`, sem segurar o 2xx (`EdgeRuntime.waitUntil`). A geração do PDF
mora em `_shared/voucher/` (`fields.ts` puro + `pdf.ts` com `buildVoucherPdf`/`generateAndStoreVoucher`),
**reutilizada** pela Edge `voucher-pdf` (download sob demanda, leitura RLS pelo dono/operador). Falha de
voucher é logada e **não** derruba o webhook (status já refletido).

**Cartão salvo (`card.*`), desde 11/09/2026.** Os eventos chegavam e caíam no vazio: 29 recebidos,
nenhum tratado. `card.deleted` marca `payment_method.deleted_at`, porque cartão morto no gateway
que continua na nossa lista faz o cliente escolher no checkout algo que a cobrança vai recusar;
`card.updated` atualiza bandeira, fim e validade, e só sobrescreve o que veio no payload;
`card.created` é ignorado de propósito (o cartão salvo nasce em `create-card-charge`, com o id lido
da resposta da própria cobrança). Tipo desconhecido não vira escrita cega.

**Idempotência de verdade em todos os ramos.** `recipient.*`, `transfer.*` e os casos de "não
casou" retornavam sem gravar `processed_at`, então a idempotência ali era nominal: numa reentrega o
evento era reprocessado inteiro. Agora todo caminho que decidiu alguma coisa carimba o evento; só
falha de escrita (que devolve 500 e pede reentrega) segue sem carimbo.

**Setup:** cadastrar a URL do webhook + Basic auth no painel do Pagar.me e setar o secret.

### Estorno / refund (E0.3.2)

`refundCharge` na interface `PaymentGateway` → `PagarmeGateway` faz `DELETE /charges/{chargeId}` (body
`{ amount }` só no parcial; aqui sempre **total**). **Não** reenvia split — a Pagar.me reverte
proporcionalmente. O `provider_charge_id` é gravado na criação da cobrança (`create-pix-charge`); a Edge
resolve via `getCharge(orderId)` como fallback. A orquestração mora na Edge **`cancel-booking`**
(dono ou staff; política por ator — ver `booking-flow.md`). O **webhook** `charge.refunded` confirma:
reflete `payment.refunded` (com `refunded_at`/`refunded_amount` via `coalesce`, preservando o que a Edge
marcou) e chama a RPC idempotente `cancel_booking_with_release`. Colunas novas em `payment`:
`provider_charge_id`, `refunded_amount`, `refunded_at`, `refund_reason` (migration `20260630000000`).

### Cartão de crédito + parcelamento (E0.1.3)

**Cobrança** `createCardCharge` na interface → `PagarmeGateway.buildCardOrderBody` monta `POST /orders`
com `payments[0] = { payment_method:"credit_card", credit_card:{ installments, statement_descriptor,
card:{token} | card_id, split[] } }`. **Tokenização é client-side** (`src/lib/pagarme-tokenize.ts` →
`POST api.pagar.me/core/v5/tokens?appId=<pk>`): o PAN **nunca** toca nosso backend; trafegamos só o token
(single-use) ou o `card_id` (cartão salvo).

**Incidente: cartão recusado com 409 para toda empresa com split (23/09 a 04/10/2026).** A trava
"recebedor ativo no gateway" ganhou a condição `recipient.status !== "active"` nas duas Edges de
cobrança em 23/09, mas só o `create-pix-charge` passou a selecionar a coluna `status`. No
`create-card-charge` ela chegava `undefined` e toda cobrança de cartão com split caía em 409 antes
de chamar a Pagar.me (sem rastro em `payment_gateway_event`). Como as primeiras empresas com split
(Nationpark e Abbapark) entraram em 01/10, o cartão nunca funcionou para elas: 14 tentativas de 6
clientes em 02 e 03/10, R$ 1.225,50 em reservas que expiraram. Achado pelos logs da Edge, não pelo
rastro do gateway. Guarda: `_shared/payments/recipient-gate.contract.test.ts` (toda Edge que trava
por `status` tem que selecionar `status`).

**Telefone do pagador no cartão (05/10/2026).** Assim que o 409 acima saiu do caminho, a primeira
cobrança de cartão com split (MP-200728) caiu no gateway com 412 "At least one customer phone is
required": o `create-card-charge` nunca selecionou `customer_phone` nem o enviou, enquanto o PIX
sempre enviou. O cliente só fechou por PIX. A Edge do cartão passou a espelhar a do PIX: exige o
telefone do snapshot (422 com instrução quando falta) e manda `customer.phones` ao gateway. Guarda:
`_shared/payments/phone-gate.contract.test.ts`.

**Endereço de cobrança (17/09/2026).** O antifraude da Pagar.me exige `billing_address` em todo
pedido de cartão, e o endereço não entra no token: vai em `credit_card.card.billing_address`
(`line_1` = "número, rua, bairro", `zip_code`, `city`, `state`, `country`). Sem ele a transação
volta `validation_error | billing | "value" is required` (e, antes disso, `412 The item Code is
required` sem `code` nos itens); nenhuma venda no cartão tinha passado em produção até então. O
checkout pede só **CEP e número** (mais complemento) no formulário do cartão novo; rua, bairro,
cidade e UF vêm do ViaCEP (`src/features/checkout/billingAddress.logic.ts`), aparecem para
conferir e ficam em `profiles.preferences.billing_address` para pré-preencher a próxima compra.
A Edge (`parseBillingAddress`) exige o endereço com `card_token` e dispensa com
`payment_method_id`, porque o cartão salvo já carrega o endereço no gateway. Falha do adquirente
por validação (`chargeFailureDetail`: 400/412/422) é erro nosso e o cliente lê "Não conseguimos
processar o pagamento agora", nunca "cartão recusado"; o gateway trail guarda o motivo.

**Antifraude reprovando o que o banco aprova (04/11/2026).** De 06/10 a 19/10, 15 de 17 reservas no
cartão passaram no antifraude da Pagar.me; de 20/10 a 03/11, só 2 de 13. Em quase toda recusa o
adquirente devolveu `acquirer_return_code 0000` e quem barrou foi `antifraud_response`
(`provider_name: pagarme`, score `moderated`/`high`/`very_high`). O corpo do pedido não mudou no
período; ele ia sem `ip` e sem `customer.address`. Perda medida: 8 clientes, R$ 2.117,50, uma só
salva pelo PIX. Mudanças: (1) o pedido de cartão leva `ip` (do `cf-connecting-ip`/`x-forwarded-for`,
`clientIp` em `create-card-charge/logic.ts`) e `customer.address` igual ao endereço de cobrança;
(2) retentar piora: o score sobe a cada tentativa e nenhuma retentativa passou depois de 20/10.
Depois de **2** reprovações do antifraude na mesma reserva (`ANTIFRAUD_RETRY_LIMIT`, contadas pela
nota do `charge_failed` no rastro) a Edge responde 402 `antifraud_limit` sem chamar o gateway;
(3) a tela, ao receber `antifraud_reproved` ou `antifraud_limit`, mostra o aviso com o botão
"Pagar com PIX", que troca de aba e gera o código. A regra do antifraude em si é da Pagar.me e foi
levada a ela por chamado.

**Parcelamento — política dinâmica (resolve a Q-001):** vive em `app_setting.card_installment_policy`
(JSON), editável no **Manager → Configurações → Pagamentos** sem code change: `enabled`, `maxInstallments`,
`interestFreeUpTo`, `monthlyInterestPct` (PMT/Price), `minInstallmentCents`, `absorb`
(`customer` = juros no preço | `movepark`/`partner` = preço fixo). A lógica pura
`computeInstallmentPlan` vive em `_shared/payments/installments.ts` (verdade) com **espelho** em
`src/lib/installments.ts` (exibição) e teste de paridade. **Server-authoritative:** a Edge
**`create-card-charge`** revalida a parcela escolhida e **recalcula** o valor financiado — o cliente nunca
informa o valor.

**Split com juros:** `buildSplit({ chargedCents, baseCents, ... })` — o parceiro recebe sempre sobre o
**preço base** (`baseCents − comissão`); o **excedente** (juros, quando `absorb=customer`) vai pra
Movepark. PIX passa `chargedCents == baseCents` → comportamento idêntico. Invariante: soma do split ==
valor cobrado.

> **Juros de 2,99% a.m. acima de 3x, desde 11/09/2026** (migration
> `20261114120000_parcelamento_com_juros_acima_de_3x.sql`). A política estava em
> `monthlyInterestPct: 0` com `maxInstallments: 12`, `interestFreeUpTo: 3` e `absorb: 'customer'`,
> combinação que dizia cobrar juros do cliente e não cobrava de ninguém: eram 12x sem juros, com o
> custo de parcelamento caindo na Movepark, e o `interestFreeUpTo` como config morta. Nunca doeu
> porque nunca houve venda no cartão, mas era o que estava armado para a primeira. O default das
> duas cópias de `installments.ts` subiu junto, para a política sumir do banco e o comportamento
> não regredir, e um guarda nos dois espelhos (mais o pgTAP `card_installment_policy.test.sql`
> sobre o valor gravado) reprova a combinação inerte. A taxa segue editável no Manager.
>
> **O `absorb` promete mais do que entrega.** Só `customer` muda alguma coisa: `movepark` e
> `partner` se comportam igual, porque nada no código reduz a perna do parceiro pelos juros.
> Decidido em 11/09/2026 manter os três valores e registrar aqui, em vez de implementar o desconto
> no parceiro (que seria mudança de contrato comercial) ou remover o valor.

**Config pública:** a Edge **`get-payment-config`** (sem auth, service_role) devolve `{ public_key,
installment_policy }` — o `app_setting` é bloqueado por RLS pro consumidor. **Cartão salvo:** opt-in no
checkout grava `payment_method` (provider=pagarme, `card_id`, brand/last4 — nunca PAN). Coluna nova:
`payment.installments` (migration `20260702000000`).

### Google Pay no cartão (08/12/2026)

A carteira do Google entra **no mesmo pedido de cartão** (`POST /orders`, `payment_method: credit_card`):
split em `payments[].split`, parcelamento revalidado na Edge, IP e endereço para o antifraude, rastro e
trava de envio iguais. Só muda de onde vem o cartão: no lugar do `card.token`, vai
`credit_card.payload = { type: "google_pay", google_pay: { signature, intermediate_signing_key,
version, signed_message, merchant_identifier } }`, que a **Pagar.me decifra** (doc "Google Pay™" da API
v5). O número do cartão não passa pela Movepark nem pelo navegador.

- **Config:** `app_setting.google_pay` (JSON): `enabled`, `environment` (`TEST`/`PRODUCTION`),
  `merchant_id` (do Google Pay & Wallet Console, obrigatório em produção), `merchant_name`,
  `gateway_merchant_id` (id da conta Pagar.me, `acc_`) e `allowed_card_networks`. Lida por
  `_shared/payments/google-pay.ts` (`parseGooglePayConfig`): desligada ou incompleta vira `null`, e o
  botão não aparece. Nasceu **desligada** (migration `20261211470000_google_pay_config.sql`).
- **Front:** `get-payment-config` devolve `google_pay`; o checkout carrega o `pay.js` oficial só com
  ela ligada, pergunta `isReadyToPay` e mostra o botão do Google abaixo do "Pagar com cartão", com o
  valor da parcela escolhida (juros incluídos). Pede endereço de cobrança completo à carteira
  (`src/lib/google-pay.ts`); se vier incompleto, usa o endereço do formulário.
- **Edge:** `create-card-charge` aceita `google_pay_token` (exclusivo com `card_token` e
  `payment_method_id`), exige `billing_address`, completa o token com o `gateway_merchant_id` e grava
  `wallet: "google_pay"` no rastro de recusa. Só vale na compra da reserva (troca de datas e upgrade
  recusam) e **nunca** salva o cartão.
- **Público (10/12/2026):** `audience` = `"testers"` (padrão quando ausente) ou `"all"`. Com
  `testers`, a `get-payment-config` só devolve `google_pay` para quem `is_tester()` com o JWT do próprio
  usuário (o front manda o `Authorization`; a resposta vira `private, no-store`) e a `create-card-charge`
  recusa a carteira para quem não é testador (`googlePayLiberado`). Serve para tirar os prints que o
  Google exige sem nenhum cliente ver o botão.
- **Estado em 10/12/2026:** comerciante criado no Google Pay & Wallet Console, `merchant_id =
  BCR2DN6D6DNNLTD4`, `enabled = true`, `audience = testers`, `environment = TEST`, à espera da
  aprovação dos prints.
- **Ligar em produção (depois da aprovação do Google):** `environment = PRODUCTION`, `audience = all`.
- **Aberto:** a doc da Pagar.me não diz se o split por recebedor vale para carteira. A primeira venda
  real tem que ser conferida no extrato do recebedor, como no MP-6CFA4B (17/09/2026).
- **Apple Pay** ficou para depois: exige conta paga de desenvolvedor Apple, certificados na Pagar.me
  (`/apple-pay/key-pairs` e `/apple-pay/certificates`, vencem a cada 25 meses), arquivo de verificação
  do domínio e validação de sessão do comerciante a cada compra.

### Reconciliação do split + extrato de repasses (E0.3.3)

**Reconciliação INTERNA** (nossos registros, confirmada pelos webhooks — sem Balance API). A RPC
**`payout_statement(p_from, p_to, p_company_id?, p_include_lines?)`** (SECURITY DEFINER; hub_admin → todas,
operator → só as suas, senão `42501`) deriva o repasse do snapshot `payment.split`: o **parceiro** é a perna
`liable=true`, a **Movepark** `liable=false` (robusto, não depende do `app_setting`). Por empresa/período
(`coalesce(paid_at, refunded_at)`): `gross_partner` (paid+refunded), `refunded_partner`, `net_partner`
(= só paid), `movepark_commission`. **`payout_balance(company)`** = líquido − saques pagos. Exclui
`provider='mock'`. Tudo em **centavos** (o front divide por 100). Surface: hooks `usePayoutStatement`/
`usePayoutBalance`/`usePayoutWithdrawals` + view **Manager → Repasses** (`finance/payouts`); o painel do
parceiro + NFs é a E1.5.2.

**Saques reais:** tabela **`payout_withdrawal`** (RLS: operator lê o seu, escrita só service_role)
alimentada pelos eventos **`transfer.*`** do Pagar.me no `pagarme-webhook` (upsert idempotente por
`(provider, external_transfer_id)`; casa empresa por `external_recipient_id`). **Diluir a taxa** (R$3,67,
`app_setting.payout_withdrawal_fee_cents`): `transfer_settings` (cadência agregada) no recebedor.
**Correção:** o webhook deixou de zerar `paid_at` em estorno (preserva a data do pagamento para a
reconciliação por período). Migration `20260703000000`.

**Config de repasse POR EMPRESA (E0.3.3, migration `20260729000000`).** A cadência de transferência
(`Daily/Weekly/Monthly` + dia + on/off) e a **antecipação automática** deixam de ser só globais:
viram **colunas em `payout_recipient`** (`transfer_*`, `anticipation_*`; **NULL = herda** o default
global do `app_setting` — `payout_transfer_*` / novos `payout_anticipation_*`). O valor **efetivo**
(`coluna ?? global ?? hard`) é resolvido em `_shared/payments/payoutConfig.ts` e aplicado no
recebedor: no **create** pelo `sync-recipient`, e no **update** pela Edge nova **`update-recipient-payout`**
(hub_admin) → `gateway.updateTransferSettings` / `updateAnticipationSettings`
(PATCH `/recipients/{id}/transfer-settings` e `/automatic-anticipation-settings`, ADR-004; mock no-op).
UI: **não há mais** (17/09/2026). O botão do Manager → Recebedores virou **Prazo de saque** e o
`PayoutSettingsDialog` edita só `company.payout_release_days` (E0.3.8): o saque é sempre manual e
ninguém religa a transferência automática por engano. A Edge `update-recipient-payout` continua
existindo para uso administrativo por API, sem tela. **Antecipação** segue desligada e exige
**liberação prévia** da Pagar.me. `take_rate_bps` segue por empresa na `company`.

**Atualização de 26/09/2026 (E0.3.13):** o diálogo virou **Repasse** e edita também `company.payout_auto_day` e `company.payout_auto_enabled`; o saque deixou de ser só manual: existe o **repasse automático mensal** (nosso cron, dia 10 por padrão, sem taxa para o parceiro), e o manual continua com a taxa dele. A transferência automática nativa da Pagar.me segue desligada. Ver [repasse-automatico-mensal.md](./repasse-automatico-mensal.md).

**Antecipação do cartão do parceiro (E0.3.14, 13/11/2026):** a antecipação automática deixou de ser
só uma coluna sem uso. Ligada por empresa no Manager (Repasse › Cartão em 30 dias), com a mesma regra
do recebedor da Movepark; quem paga a taxa vem do pacote da comissão e, quando é a Movepark, o split
manda a estimativa a mais na perna do parceiro (`splitForGateway`, 5º argumento). Ver
[antecipacao-do-parceiro.md](./antecipacao-do-parceiro.md).

**Default global vigente (jul/2026): transferência automática DESLIGADA**, Mensal/dia 1
(`app_setting.payout_transfer_enabled = 'false'`). O recebedor do parceiro **nasce sem repasse
automático**: o saldo fica na Pagar.me e sai por **saque** (`payout_withdrawal`, escopo
`payouts:write`, exclusivo do Dono), limitado pelo disponível calculado pelo Hub
(`payout_withdrawable`, ver `conta-do-parceiro.md`).

**Armadilha:** o `PATCH /recipients/{id}/transfer-settings` responde **404 "Recipient not found"**
enquanto o recebedor está em `affiliation` (KYC em análise) — só aceita alteração depois de `active`.
Por isso a cadência que vale é a enviada **no create**; recebedor criado com o default errado precisa
ser corrigido quando virar `active`.

## Estorno parcial: o valor é o `canceled_amount` (07/12/2026)

No `charge.partial_canceled` o `pagarme-webhook` gravava em `payment.refunded_amount` o `amount`
da cobrança, não o que voltou. Toda troca de datas mais barata deixava o pagamento "todo
estornado" no banco. Na MP-BE8913 (R$ 301,40 pagos, R$ 3,90 devolvidos) a corrente foi: o
cancelamento da cliente calculou que não restava nada a devolver e não estornou os R$ 297,50; o
pagamento ficou `paid` sem `refund_reason`; e o `reconcile-confirmations`, vendo pagamento pago em
reserva cancelada, reconfirmou a reserva duas vezes.

- O webhook grava o `canceled_amount` (total devolvido da cobrança, somando os parciais), nunca
  diminui o que já estava gravado e, sem o campo, não sobrescreve (`refundedAmountFromPartial`).
- O `reconcile-confirmations` não reavalia reserva com `booking_modification` do tipo `cancel`
  (cancelada pelo cliente ou pela equipe; a expiração automática não grava esse tipo). O pagamento
  que sobrar fica no log para a equipe (`motivoParaPular`).
- `20261211390000` devolveu o valor certo aos quatro pagamentos afetados (MP-3A8F64, MP-00BB0B,
  MP-8F9590, MP-BE8913), lido do último `charge.partial_canceled` do rastro.

## Tarifa de flexibilidade como receita Movepark (E2.8)

A **Tarifa** (Básica/Flex/Superflex — ver [fares.md](./fares.md)) é **receita de serviço da Movepark**,
**fora do split da vaga**: nunca toca o `take_rate` nem o repasse do parceiro. O roteamento reusa o
mecanismo de **excedente** do `buildSplit`: `create-pix-charge` e `create-card-charge` descontam
`booking.fare_price_cents` do **base do parceiro** (`baseCents = total − tarifa`) e cobram o total
(`chargedCents = total [+ juros]`), de modo que a tarifa cai inteira na **perna da Movepark**
(junto com a comissão e o excedente de juros). Invariante mantida: soma do split == cobrado.

## Fora de escopo (próximas subtarefas)

3DS com challenge/redirect (assume cartão sem challenge nesta fase), **estorno parcial**
(interface/coluna já prontos), `api_cancel_booking` (public API) ainda sem refund, trigger automático de
criação do recebedor ao concluir o KYC, e o `base64_qrcode` da prova de vida (hoje exibimos só a `url`).

## Prova de vida gerada pela Movepark (28/09/2026)

Enquanto a equipe faz o cadastro no lugar do estacionamento, o link de verificação de identidade da
Pagar.me (válido por 20 minutos) precisa sair do Manager, e não só do Operator. Em Recebedores, a
linha de recebedor ainda não apto ganhou o botão **Prova de vida**: abre `KycLinkDialog` com o link
vigente (contagem regressiva e "Copiar link") ou, se não houver ou tiver expirado, gera um novo pela
mesma Edge `sync-recipient` (`action: reissue_kyc`). O rótulo de status passou a distinguir o estágio
cru do gateway: `registration`/`affiliation` (o "Afiliação" do painel deles) aparece como
**"Aguardando prova de vida"** em vez do genérico "Em análise" (`recipientStatusLabel` em
`src/features/payouts/status.ts`; o overview passou a carregar `last_provider_status`).
