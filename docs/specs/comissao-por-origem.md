# Comissão por origem da venda (E0.3.12)

> Status: **implementado em 18/09/2026 (fases 1 a 7 e 9). Falta a fase 8: as compras reais do
> roteiro de validação, que dependem de um cliente pagando.** A regra de teste da Agência Fera já
> está cadastrada em produção (`utm_source = agenciafera`, 10%, taxa por conta do parceiro).
> Decisões tomadas pelo Kallef em conversa, registradas na seção "Decisões".
> Specs relacionadas: [payment-split.md](./payment-split.md),
> [split-dinamico-e-divida-do-parceiro.md](./split-dinamico-e-divida-do-parceiro.md),
> [estorno-hibrido.md](./estorno-hibrido.md), [conta-do-parceiro.md](./conta-do-parceiro.md).

## O problema

A Movepark cobra uma comissão única por empresa (`company.take_rate_bps`, 20% em todas hoje). Há
estacionamento que vai vender pelo Hub trazendo o próprio cliente: link no site dele, anúncio
pago por ele, rede social dele. Cobrar dessa venda os mesmos 20% de uma venda que a Movepark
trouxe (Google, campanha nossa, busca do Hub) é injusto e desestimula o parceiro a investir.

O "afiliado" é o próprio estacionamento. Ele continua recebendo pelo split da Pagar.me, na conta
da Movepark, como hoje. O que muda por origem é um **pacote**: a comissão, quem paga a taxa do
gateway e quem arca com chargeback. Não existe afiliado terceiro neste épico.

## Decisões

| # | Pergunta | Decisão |
|---|---|---|
| 1 | O que identifica a venda trazida pelo parceiro | `utm_source` com valor **cadastrado para a empresa** no Manager. Venda pelo site white-label da empresa conta sozinha, sem UTM. Desde 18/11/2026, também o **site de onde o cliente veio** (domínio cadastrado na regra), com ou sem UTM |
| 2 | Cliente tocou nos dois lados | **Último clique, janela de 7 dias** |
| 3 | Quem define os valores | **Tudo configurável pela Movepark**: quais UTMs, qual comissão, quem paga a taxa do gateway, quem arca com chargeback. Regra global como padrão, regra por empresa como exceção. Nenhum pacote fixo em código |
| 4 | Quantos canais | Quantas regras a Movepark cadastrar. Sem regra que case, vale o padrão do Hub |
| 5 | Chargeback configurável | Três opções por regra: **cada um com a sua parte** (hoje), **tudo do parceiro**, **tudo da Movepark**. No gateway o `liable` segue no master; a regra decide o acerto no razão |
| 6 | Quando a regra é decidida | **Na criação da reserva**, e fica congelada nela |
| 7 | Afiliado terceiro | **Fora.** Não existe neste épico |

Risco aceito na decisão 1: UTM é texto na URL e qualquer pessoa escreve. Mitigações que fazem
parte do desenho: o valor precisa estar cadastrado para a empresa, só reduz comissão em unidade
**daquela** empresa, a reserva guarda a prova da origem, o Manager corrige o canal de uma reserva
com auditoria, e há alerta de concentração anormal no canal do parceiro.

## Modelo de dados

### `commission_rule`

Uma linha por regra. `company_id` nulo = regra global.

| Coluna | Tipo | Observação |
|---|---|---|
| `id` | uuid | |
| `company_id` | uuid null | FK `company`. Nulo = vale para todas as empresas |
| `name` | text | Rótulo que aparece nas telas ("Site do parceiro", "Anúncios da Virapark") |
| `utm_sources` | text[] | Valores aceitos, normalizados (minúsculas, sem espaço nas pontas). Pode ser vazio se a regra for só de white-label ou só de site |
| `referrer_domains` | text[] | Sites de origem (18/11/2026), normalizados por `commission_domain` (sem esquema, caminho, porta e `www.`). Casa o domínio e os subdomínios dele |
| `match_white_label` | boolean | Casa venda cuja origem é o site white-label da empresa |
| `hides_site_navigation` | boolean | Quem chega por esta origem vê a ficha das unidades da empresa sem cabeçalho e rodapé (16/12/2026). Só em regra de empresa |
| `take_rate_bps` | integer | Comissão da Movepark nesta origem, 0 a 10000 |
| `gateway_fee_payer` | text | `movepark` ou `partner` |
| `chargeback_bearer` | text | `each` (cada um com a sua parte), `partner`, `movepark` |
| `priority` | integer | Desempate quando duas regras casam; maior vence |
| `is_active` | boolean | |
| `valid_from`, `valid_until` | timestamptz null | Vigência opcional |
| `created_by`, `created_at`, `updated_at`, `deleted_at` | | Convenção do schema |

Restrições: `gateway_fee_payer` e `chargeback_bearer` por `CHECK`; regra global não pode ter
`match_white_label` (white-label é sempre de uma empresa); um mesmo `utm_source` não pode estar
ativo em duas regras da mesma empresa (índice único parcial sobre o valor desaninhado, ou trigger).
RLS: leitura e escrita só `hub_admin`. O parceiro não lê a tabela; ele vê a regra aplicada pela
reserva.

### Padrão do Hub

Não é linha da tabela. É o comportamento de hoje, e é o que vale quando nenhuma regra casa:
comissão = `company.take_rate_bps`, `gateway_fee_payer = movepark`, `chargeback_bearer = each`.
Os dois últimos ficam em `app_setting` (`commission_default_fee_payer`,
`commission_default_chargeback_bearer`) para a Movepark poder mudar sem deploy.

### Congelado na reserva (`booking`)

| Coluna | Conteúdo |
|---|---|
| `commission_rule_id` | Regra aplicada, ou nulo no padrão do Hub |
| `commission_channel` | Rótulo congelado (`hub` ou o `name` da regra) |
| `commission_take_rate_bps` | Comissão aplicada |
| `commission_fee_payer` | `movepark` ou `partner` |
| `commission_chargeback_bearer` | `each`, `partner` ou `movepark` |
| `attribution` | jsonb com a prova: `utm_source`, `utm_medium`, `utm_campaign`, `clicked_at`, `landing_url`, `referrer`, `origin` e, quando houver, `referrals` (chegadas sem UTM vindas de outro site: `referrer`, `arrived_at`, `landing_url`) |

Reserva anterior ao épico fica com as colunas nulas e é lida como padrão do Hub.

### Correção manual

`booking_commission_override` (histórico): `booking_id`, de qual pacote para qual, `reason`,
`changed_by`, `created_at`. A RPC `admin_set_booking_commission` (só `hub_admin`) grava o
histórico e atualiza as colunas congeladas, e **recusa** reserva que já tem pagamento pago: depois
de cobrado, o split já foi ao gateway e a correção é financeira, por fora.

## Resolução da regra

Função SQL `resolve_commission(p_location_id, p_attribution jsonb)`, chamada na criação da
reserva (server-authoritative; o navegador só informa a atribuição):

1. Descobre a empresa da unidade.
2. Candidatas: regras ativas, dentro da vigência, da **empresa** ou **globais**, que casem por
   `utm_source` (valor normalizado presente em `utm_sources`) ou pelo site de origem (domínio do
   `referrer` em `referrer_domains`, ou subdomínio dele), com o clique dentro da janela, ou por
   `match_white_label` quando a origem é o white-label da empresa.
3. Ordena por: regra da empresa antes de global, depois `priority` decrescente, depois a mais
   recente. Pega a primeira.
4. Sem candidata: padrão do Hub.

Regra global com `utm_sources` serve para origem que não é de um parceiro só (ex.: um parceiro de
mídia da própria Movepark com comissão diferente). UTM cadastrado na empresa A nunca casa em
unidade da empresa B, porque o passo 2 só olha regras da empresa da unidade e as globais.

## Atribuição (último clique, 7 dias)

Hoje `src/lib/utm.ts` guarda o último UTM em `sessionStorage`, só durante a visita, e a Edge
`create-booking` grava `utm_*` na reserva depois de criá-la. Muda:

- O armazenamento vai para `localStorage` com `clicked_at`, `landing_url` e `referrer`, e expira
  em 7 dias. Último clique sobrescreve.
- Chegada **sem** UTM não apaga o que está guardado (o cliente que clicou no link do parceiro
  ontem e hoje digita o endereço continua sendo do parceiro, até vencer a janela).
- Chegada com UTM **da Movepark** (campanha nossa) sobrescreve, como qualquer último clique.
- `create-booking` recebe o objeto de atribuição, valida o formato, chama `resolve_commission` e
  grava o pacote congelado na mesma transação da reserva. `utm_source/medium/campaign` seguem
  sendo gravados nas colunas que já existem, para a tela de Atribuição.
- White-label: a origem já chega distinta (`origin`); a regra casa por `match_white_label`.
- A Public API e o MCP (agente de WhatsApp) criam reserva sem navegador: entram no padrão do Hub,
  salvo regra global futura por `origin`. Fora do primeiro corte.

## Cobrança

`create-pix-charge` e `create-card-charge` passam a ler o pacote da reserva:

- `takeRateBps` = `booking.commission_take_rate_bps` (nulo = `company.take_rate_bps`).
- `buildSplit` ganha `feePayer`. `partner` marca `charge_processing_fee` e
  `charge_remainder_fee` na perna dele; `movepark` na perna da Movepark, com a exceção de
  segurança que já existe (perna da Movepark menor que a taxa estimada devolve a taxa ao parceiro).
- Tudo que depende de quem pagou a taxa (extrato, dívida, estorno híbrido, piso do abatimento,
  tela de valores) já lê a flag gravada em `payment.split`, então acompanha sem mudança.
- Comissão 0% é válida: sem perna da Movepark, o parceiro fica `liable` e paga a taxa, como o
  `buildSplit` já faz.

## Chargeback

No gateway nada muda: `liable` no master (E0.3.5), porque a Pagar.me debita sem olhar saldo. A
regra congelada decide o razão quando o webhook de chargeback chega:

| `chargeback_bearer` | Efeito no razão |
|---|---|
| `each` | Como hoje: a perna do parceiro vira dívida, a Movepark perde a parte dela |
| `partner` | A dívida é o valor **inteiro** contestado |
| `movepark` | Não nasce dívida |

Implementação: `payment.chargeback_debt_cents` (nulo fora de chargeback) gravado pelo webhook
conforme o `bearer`, e `payout_debt_cents` passa a somar essa coluna quando preenchida, em vez da
fórmula da perna, para os pagamentos de chargeback. Estorno por cancelamento **não** muda: segue a
regra do híbrido.

## Telas

- **Manager › Financeiro › Comissões** (`/manager/finance/commissions`): o card "Comissão por
  origem da venda" cadastra as regras (globais e por empresa: UTMs aceitos, white-label, pacote,
  vigência, prioridade), mostra o exemplo em reais e avisa quando a comissão não cobre a taxa que
  a Movepark prometeu pagar. Abaixo, a comissão padrão por empresa (o que já existia) e o relatório
  "Vendas por canal" com o alerta de concentração. Componentes em `src/features/commission/`.
- **Tela da reserva (Manager)**: card "Canal da venda" com o canal, o pacote, a prova da origem e
  "Corrigir canal" enquanto não há pagamento pago (RPC com histórico).
- **Tela da reserva (Operator)**: o mesmo card com canal e comissão. Sem taxa, chargeback nem prova.
- **Operator › Repasses**: card "Vendas que você traz", com as regras da empresa dele (RPC
  `my_commission_channels`, escopo `finance:read`) e o link de cada unidade já com o UTM. Some
  quando a empresa não tem regra.
- **Janela de atribuição por regra (22/09/2026):** cada regra pode ter o próprio prazo entre o
  clique e a reserva (`commission_rule.attribution_window_days`, 1 a 90); vazio herda
  `app_setting.commission_attribution_window_days` (7). É característica do canal: link de
  Instagram merece dias, link de WhatsApp para cliente decidido merece menos. O Operator vê o prazo
  de cada canal no card de links.
- **Alerta de concentração:** `commission_partner_share_alert_pct` é editável no cabeçalho do
  relatório "Vendas por canal". É vigilância da Movepark sobre a empresa, não parâmetro de regra.
- **Padrões do Hub** (`commission_default_fee_payer`, `commission_default_chargeback_bearer`) ficam
  só em `app_setting`, de propósito: valem para toda venda sem regra e mudam por decisão de
  política geral, que merece registro na spec, não um campo na tela.

## Contra abuso

- Alerta no Manager quando, em 30 dias, mais de X% das vendas de uma empresa caem no canal dela
  (X em `app_setting.commission_partner_share_alert_pct`, começa em 60).
- A prova (`attribution`) fica na reserva para disputa.
- A correção manual tem histórico.

## Permissões

Escrita de regra: só `hub_admin`, pela RLS de `commission_rule` (policy única com
`is_hub_admin()`); o trigger normaliza os UTMs e recusa UTM repetido no mesmo dono. Correção de
reserva: RPC `admin_set_booking_commission`, só `hub_admin`. Sem escopo novo de empresa. Leitura
pelo parceiro: o pacote pela própria reserva (a RLS já deixa), e as regras dele por
`my_commission_channels`, que exige `finance:read` e nunca devolve regra global nem de outra empresa.
`resolve_commission` e `booking_apply_commission` só rodam para `service_role` e `hub_admin`.

**Guarda de escrita (achado na revisão de segurança):** a RLS de `booking` deixa o dono e qualquer
membro da empresa darem UPDATE na linha, e o `booking_guard_status_transition` libera o membro da
empresa sem olhar coluna. Com o pacote na reserva isso viraria caminho de dinheiro (PATCH em
`commission_take_rate_bps = 0` antes do cliente pagar, ou troca de `utm_source` numa reserva ainda
sem pacote). O trigger `booking_guard_commission` recusa, em escrita direta, mudança em
`commission_*`, `attribution`, `origin` e `utm_*`, inclusive de hub_admin: a correção é só pela RPC.

## Como ficou implementado

| Peça | Onde |
|---|---|
| Regras, resolução, congelamento, correção | `20261121050000_comissao_por_origem.sql`, pgTAP `commission_rule.test.sql` (49) |
| Chargeback pela regra | `20261121060000_chargeback_pela_regra.sql`, pgTAP `payout_debt.test.sql` (37), `_shared/payments/commission.ts` (`chargebackDebtCents`), `pagarme-webhook` |
| Canais do parceiro | `20261121070000_canais_de_venda_do_parceiro.sql` |
| Relatório e alerta | `20261121080000_relatorio_por_canal.sql` |
| Prova do clique no front | `src/lib/utm.ts` (localStorage, `clicked_at`, página de entrada, referrer sem query; descarta depois de 30 dias, quem decide a janela é o banco) |
| Criação da reserva | `create-booking`: `montarAtribuicao` (só campos nomeados e conferidos) e `booking_apply_commission` sempre, mesmo sem UTM |
| Cobrança | `create-pix-charge` e `create-card-charge`: `commissionForCharge` lê o pacote; reserva que nasceu sem ele (MCP, API, falha na criação) é congelada ali, antes do split; o rastro do gateway grava canal, comissão e pagador da taxa |
| Split | `buildSplit({ feePayer })` |

Duas decisões de implementação que o desenho não previa:

1. **Congelamento tardio.** A reserva criada por MCP ou pela Public API não passa pelo
   `create-booking`. Em vez de espalhar a chamada, a Edge de cobrança congela quem chega sem
   pacote. O resultado é o mesmo (a regra olha `created_at` da reserva, não a hora da cobrança).
2. **Comissão baixa e taxa por conta da Movepark.** A exceção de segurança do `buildSplit` continua
   valendo: com 5% de comissão no cartão (taxa estimada de 6%) a taxa volta para a perna do
   parceiro, senão a Movepark pagaria para vender. A tela avisa isso na hora de cadastrar a regra.

## Plano de ação

Cada fase fecha com typecheck, lint, `bun run test` e os testes da própria fase verdes, migration
aplicada e spec atualizada. Nenhuma fase muda comportamento para quem não tem regra cadastrada.

| Fase | Entrega | Testes | Aceite |
|---|---|---|---|
| 1. Modelo e resolução | `commission_rule`, `resolve_commission`, colunas congeladas em `booking`, `app_setting` dos padrões | pgTAP: casa por UTM, empresa vence global, prioridade, vigência, UTM de outra empresa não casa, white-label, sem regra = Hub, RLS | Toda reserva nova nasce com pacote = padrão do Hub |
| 2. Atribuição 7 dias | `utm.ts` em `localStorage` com `clicked_at`, URL e referrer; `create-booking` grava `attribution` e chama a resolução | Vitest: janela, último clique, chegada sem UTM não apaga, expiração. Deno: validação do objeto, UTM lixo ignorado | Reserva criada 3 dias depois do clique casa a regra; 8 dias depois, não |
| 3. Cobrança pelo pacote | Edges de PIX e cartão leem a reserva; `buildSplit` com `feePayer` | Deno: split com `partner` e `movepark`, exceção da perna pequena, comissão 0%, regressão sem regra | Split no gateway bate com o pacote congelado |
| 4. Chargeback por regra | `payment.chargeback_debt_cents`, webhook e `payout_debt_cents` | pgTAP nos três `bearer`; Deno do webhook | Dívida conforme a regra; `each` idêntico a hoje |
| 5. Manager | Cadastro de regras, tela da reserva, correção com auditoria | Testes de componente, contrato de mutations, cenário de rota | Cadastrar regra e ver aplicada numa reserva nova |
| 6. Operator | Canal e comissão na reserva e no extrato; link rastreado | Testes de componente | Parceiro gera o link e vê a comissão que valeu |
| 7. Relatórios e alerta | Recorte por canal; alerta de concentração | pgTAP da RPC de relatório | Número por canal confere com as reservas |
| 8. Validação em produção | Roteiro abaixo | | Quatro compras conferidas no gateway |
| 9. Docs | Esta spec, payment-split, painéis, ADR se virar regra de arquitetura | | |

### Roteiro de validação em produção (Agência Fera)

Regra de teste (já cadastrada, pela própria tela do Manager): empresa Agência Fera,
`utm_source = agenciafera`, comissão 10%, taxa por conta do parceiro, chargeback `each`. Link:
`/estacionamentos/jardim-paulista/agencia-fera?utm_source=agenciafera&utm_medium=parceiro`.

Já conferido sem compra: a regra resolve ao vivo (com UTM 10% e taxa no parceiro; sem UTM ou com
clique de 9 dias, padrão do Hub); o front grava a prova do clique e ela sobrevive a outra
navegação; `booking_apply_commission` numa reserva real não paga da Fera devolve o pacote da
regra, e numa já paga não muda nada (rodado em transação revertida).

1. Compra **sem UTM**: split 80/20, taxa na Movepark. Reserva com canal `hub`.
2. Compra entrando por `?utm_source=agenciafera`: split 90/10, taxa na perna da Fera. Reserva com
   a regra, a prova da origem e o `clicked_at`.
3. Compra com `?utm_source=qualquer-coisa` (não cadastrado): canal `hub`, 80/20.
4. Clique com `agenciafera` hoje, compra **amanhã** sem UTM na URL: ainda casa a regra.
5. Cancelar a compra do passo 2: o híbrido devolve a perna dele conforme o que ele recebeu
   (90% menos a taxa que ele pagou).
6. Conferir em cada uma: gateway trail (split e `charge_processing_fee`), tela da reserva, extrato
   do parceiro, recebíveis apurados.

Chargeback não dá para provocar em produção; fica coberto por pgTAP e pelo teste do webhook.

## Parcelamento por origem (09/11/2026)

Há estacionamento que não aceita o 3x sem juros da plataforma: ou não parcela, ou parcela com os
juros pagos pelo cliente. E isso pode mudar pela origem da venda. Decisões do Kallef em 09/11/2026:

| # | Pergunta | Decisão |
|---|---|---|
| 1 | Onde configura | Na **regra de repasse** e num **padrão por empresa** (para a venda que não casa com regra nenhuma). A regra vence a empresa, a empresa vence a plataforma |
| 2 | O que configura | Dois números opcionais: **máximo de parcelas** e **até quantas sem juros**. Os dois vazios = herda. Máximo 1 = só à vista. Sem juros até 1 = juros desde a 2ª, pagos pelo cliente. A taxa de juros segue a da plataforma |
| 3 | Os Termos de uso | **Nova versão (v4) publicada em 09/11/2026**: o 5.3 deixa de prometer "até 3 vezes sem juros" e remete à condição do checkout da reserva |

**Modelo.** `commission_rule.installments_max` / `installments_interest_free` e as mesmas colunas em
`company` (escrita só pela RPC `set_company_installments`, hub_admin). A reserva congela o par em
`booking.commission_installments_max` / `commission_installments_interest_free`, junto com o resto
do pacote (`resolve_commission` devolve `installments_max` e `installments_interest_free`;
`booking_apply_commission` e `admin_set_booking_commission` gravam). O par vem sempre junto e "sem
juros até" nunca passa do máximo, por constraint nas três tabelas. A guarda `booking_guard_commission`
recusa PATCH do cliente nessas colunas: sem ela, quem reservou parcelava sem juros onde o
estacionamento não aceita.

**Cobrança e checkout.** `applyInstallmentOverride` (em `_shared/payments/installments.ts`, com
espelho em `src/lib/installments.ts`) aplica o par sobre `app_setting.card_installment_policy`: o teto
de parcelas e as sem juros vêm da reserva, e acima delas o juros é do cliente. A Edge
`create-card-charge` resolve o pacote **antes** de calcular as parcelas e recusa a parcela que a
condição da reserva não oferece; o rastro do gateway grava `installments_override`. O checkout usa o
mesmo cálculo, e a frase do topo (`paymentMethodsLine`) sai da política da reserva: quem não parcela
lê "cartão de crédito à vista", e quem parcela com juros não lê "sem juros" (ADR-009).

**Telas.** Manager › Comissões: a regra ganhou "Parcelamento no cartão" (com prévia do que o cliente
verá) e a coluna "Parcelamento" na tabela; a tabela por empresa ganhou o parcelamento padrão. O card
"Canal da venda" da reserva mostra o parcelamento que valeu.

**Onde a promessa morava.** Em 09/11/2026 o único texto público que prometia "3x sem juros" era o
item 5.3 dos Termos (e o 4.2 (b), que remetia a ele). O código não tinha a promessa fixa, o FAQ e o
blog não falam de parcelamento no pagamento ("parcela" nos posts é parcela de conta), e a Mia (repo
beast-bots) não promete parcelamento.

**Testes.** pgTAP `parcelamento_por_regra.test.sql` (18); Deno `installments.test.ts`,
`commission.test.ts`; Vitest `installments.test.ts`, `installments.logic.test.ts` (frase),
`Step4Payment.test.tsx` (checkout só à vista e com juros desde a 2ª), `rule.logic.test.ts`,
`CompanyInstallmentsCell.test.tsx`, `api.test.tsx`, `bookingCommission.logic.test.ts`.

**Fora deste corte.** O painel do parceiro (`my_commission_channels`) não mostra o parcelamento dos
canais dele.

**Primeiro uso em produção (17/12/2026).** A regra "Site do Pare Seguro" herdava o padrão (até 12x,
3x sem juros) com a taxa do gateway por conta do parceiro. De 07/11 a 17/12, 232 das 385 vendas no
cartão dessa origem foram parceladas, e na reunião de 16/12 o parceiro reclamou da taxa maior do
parcelado. Decisão do Kallef, no mesmo dia: **máximo 3, sem juros até 1, antecipação por conta da
Movepark** (`anticipation_fee_payer = 'movepark'` na regra). O cliente parcela em até 3x e paga o
juros desde a 2ª parcela. Esse juros cai na perna da Movepark, então é ela que banca a antecipação:
o parceiro recebe a perna dele sem esse desconto. Antes, quem recebia o juros não era quem pagava o
custo de adiantar (MP-DC0953, 12x: R$ 46,04 de juros na Movepark, R$ 30,28 de antecipação estimada
no parceiro). O teto é 3x porque até aí o juros cobre antecipação e diferença do cartão com folga
(estimativa: juros de ~4,5% no 2x e ~6% no 3x contra custo de ~2,9% e ~4,4%); em 12x fica no limite.
A taxa do cartão segue com o parceiro, calculada sobre o valor com juros. Vale para reserva nova.
Migrations `20261217150000` e `20261217160000`.

## Canal de parceiro sem o WhatsApp da Movepark (12/11/2026)

**Pedido da Pare Seguro.** Quem chega ao Hub pelo site do parceiro é cliente que ele trouxe, e a
bolinha flutuante de WhatsApp da Movepark (`WhatsappBubble`) puxava a conversa para o nosso
atendimento no meio da venda dele. Para essas visitas a bolinha não aparece.

- **Quem conta como canal:** a lista `canais` no script do `index.html`, hoje só `pareseguro`
  (é o `utm_source` das 44 reservas da Pare Seguro até 12/11/2026). Comparação sem diferença de
  caixa. Desde 18/11/2026 há também `dominios` (hoje `pareseguro.com`): quem chega desse site, com
  ou sem UTM, também conta. Parceiro novo que peça o mesmo entra nessas listas.
- **Atribuição:** a mesma da comissão, lida da chave `mp_utm` de `src/lib/utm.ts`. Vale a UTM da
  URL; sem UTM na URL, vale a guardada, por até `MAX_AGE_DAYS` (30). Último clique: quem volta por
  outra campanha vê a bolinha de novo.
- **Por que no `index.html` e não no React:** a página é SSG e o HTML pré-renderizado já traz a
  bolinha. Decidir depois da hidratação faria ela aparecer e sumir na tela do cliente do parceiro.
  O script marca `<html data-canal-parceiro>` antes do paint e a bolinha some por CSS
  (`[[data-canal-parceiro]_&]:hidden`).
- **O que não muda:** só a bolinha flutuante some. A página de contato, o rodapé e o WhatsApp de
  van da unidade continuam, porque o cliente foi atrás deles. O assistente web (`ChatWidget`, com
  `VITE_WEB_ASSISTANT=on`) não está coberto.

**Testes.** `src/test/canal-parceiro.contract.test.ts` roda o script do template (UTM na URL, caixa,
atribuição guardada, último clique, janela vencida, storage ilegível);
`WhatsappBubble.test.tsx` trava a variante de CSS.

## "Site Pare Seguro" na lista de reservas (13/11/2026)

**Pedido da Pare Seguro.** A coluna Canal da lista de reservas (e a planilha exportada) mostrava
"Site Movepark" para toda venda que fechou no site da Movepark, inclusive as 44 que o site da Pare
Seguro trouxe com `utm_source=pareseguro`. O parceiro leu isso como "meu site não vende".

A regra mora em `partnerSiteLabel()` (`src/features/bookings/bookingList.logic.ts`) e só olha venda de
origem `hub_*`:

1. Reserva que casou regra de comissão (`commission_rule_id`): o Canal é o nome da regra.
2. Senão, se o `utm_source` da reserva (ou o do clique em `attribution`) ou o primeiro rótulo do
   domínio do `attribution.referrer` é o nome ou o slug da empresa da unidade, comparados só por
   letras e números: **"Site <empresa>"**. Nada é fixo para a Pare Seguro; vale para qualquer
   parceiro que mande o cliente com o próprio nome no UTM.
3. Senão, "Site Movepark".

Comparar só com a empresa da própria unidade é o que impede um UTM escrito à mão de rotular reserva
de outro estacionamento. É rótulo de tela: não muda comissão, que continua na regra cadastrada.

**Filtro.** O filtro de Canal continua por `booking.origin` no banco (`bookings_list_page`), então
"Site Movepark" no filtro ainda inclui essas vendas. Para separar, use "Fonte da campanha" em Mais
filtros (`p_utm_source`). Trazer "Site do estacionamento" para o filtro de Canal pede migration na
RPC e ficou para depois.

## Site de origem (18/11/2026)

**Pedido do Kallef.** A regra da Pare Seguro só casava por `utm_source=pareseguro`. Nem todo link
do site deles leva UTM, e o anúncio da própria Pare Seguro repassa `utm_source=google` no link que
sai de pareseguro.com: essa venda caía nos 20% do Hub (havia uma assim no banco em 18/11/2026). A
regra passa a ter **sites de origem**: quem chega de `pareseguro.com` entra no canal dela, com ou
sem UTM, dentro da mesma janela de atribuição.

**De onde sai o site.** Do endereço da página que trouxe o cliente: o cabeçalho Referer da
navegação, que o navegador expõe em `document.referrer`. Com a política padrão dos navegadores
(`strict-origin-when-cross-origin`) ele chega só como origem, `https://pareseguro.com/`, que é o que
a regra precisa. O cabeçalho Origin da chamada que cria a reserva **não** serve: ela parte do
próprio site da Movepark, então a origem que importa é a da chegada, guardada no navegador. Se o
site do parceiro mandar `Referrer-Policy: no-referrer` ou `rel="noreferrer"` no link, não há site a
reconhecer e vale o UTM.

**Como o navegador guarda (`src/lib/utm.ts`).** Duas provas, com o último clique preservado:

- **Clique com UTM** (`mp_utm`): como antes, agora com o `referrer` só quando é outro site. O
  próprio site e a volta de fluxo nosso (login com Google, Supabase Auth, Pagar.me) não contam como
  origem; antes, quem entrava pelo link do parceiro e fazia login com Google ficava com
  `accounts.google.com` como prova (35 reservas da Pare Seguro até 18/11/2026). Voltar do login com o
  mesmo UTM não é clique novo e não troca a prova. Um clique com UTM descarta as chegadas de antes
  dele.
- **Chegadas sem UTM vindas de outro site** (`mp_ref`): até cinco, a mais nova primeiro, uma por
  domínio, por até 30 dias. Elas **não** sobrescrevem o clique com UTM, porque o navegador não sabe
  quais sites estão cadastrados: uma visita vinda da busca do Google não pode apagar o clique no link
  do parceiro. O `document.referrer` só vale na primeira captura de cada carregamento de página.

**Como o banco decide (`booking_apply_commission`).** Primeiro as chegadas sem UTM, da mais nova
para a mais velha: a primeira cujo site esteja numa regra, dentro da janela, vence (chegada sem hora
não prova janela e é ignorada; white-label não casa por este caminho). Sem nenhuma, vale o clique
com UTM, que casa pelo UTM **ou** pelo site de onde veio esse clique. A Edge `create-booking`
(`montarChegadas`) só repassa chegadas com endereço http(s) e hora legível, no máximo cinco.

**Cadastro.** Manager › Comissões, campo "Sites de origem" (vírgula separa). O trigger normaliza,
recusa o que não é domínio (`22023`) e o mesmo site em duas regras ativas do mesmo dono (`23505`);
a tela recusa também o domínio da própria Movepark. Regra só de site é válida
(`commission_rule_reconhece_algo`). O Operator vê no card "Vendas que você traz" que a venda de quem
vem do site dele conta mesmo sem UTM (`my_commission_channels` devolve `referrer_domains`).

**Onde mais o site de origem vale.** A bolinha de WhatsApp da Movepark (seção "Canal de parceiro sem
o WhatsApp") lê a mesma prova: a lista `dominios` do script do `index.html` (hoje `pareseguro.com`)
ao lado de `canais`. O rótulo "Site <empresa>" da lista de reservas (`partnerSiteLabel`) olha também
as chegadas sem UTM. A prova aparece no card "Canal da venda" como "Chegou do site".

**Risco.** O mesmo do UTM (decisão 1): o referrer vem do navegador e quem quiser forja. Só reduz
comissão em unidade da empresa dona da regra, e a prova fica na reserva para o alerta de
concentração e a correção manual.

**Testes.** pgTAP `commission_referrer_domain.test.sql` (27); Deno `create-booking/logic.test.ts`
(chegadas); Vitest `utm.test.ts`, `canal-parceiro.contract.test.ts`, `rule.logic.test.ts`,
`CommissionRulesCard.test.tsx`, `PartnerChannelsCard.test.tsx`, `bookingCommission.logic.test.ts`,
`bookingList.logic.test.ts`.

**Fora deste corte.** Reserva já criada não muda de pacote (a do `utm_source=google` vinda de
pareseguro.com segue no Hub; a correção é a manual, com histórico, se ainda não foi paga). A Public
API e o MCP seguem sem atribuição.

## Normalização do UTM da Pare Seguro (08/12/2026)

**Por quê.** O site pareseguro.com trocou o par de UTM dos CTAs de reserva três vezes: `pareseguro /
site` (05/11/2026), `site / organic` (26/11, um dia só, commit 7b3338b do repo `pareseguro-website`)
e `pareseguro.com / referral` (27/11, commit f08d695, vigente; a grafia com `.com` é a mesma que o
GA4 escreve ao ler o Referer, para a visita marcada e a não marcada caírem na mesma linha). No Hub o
mesmo canal virou três linhas na Atribuição e três grafias no filtro "Fonte da campanha".

**O que a migration `20261211420000_normaliza_utm_pareseguro` fez.** Reescreveu as duas grafias
antigas para a vigente em `utm_source`/`utm_medium` e nas mesmas chaves do jsonb `attribution`
(a tela lê o jsonb primeiro). O valor antigo ficou no próprio jsonb (`utm_source_original`,
`utm_medium_original`, `utm_normalizado_em`), que o card "Canal da venda" mostra com rótulo. `site /
organic` só entrou com prova (referrer em pareseguro.com ou entrada na ficha da Pare Seguro).
Medido antes de aplicar: 77 reservas em `pareseguro / site` e 10 em `site / organic`.

**O que não mudou.** `utm_campaign`, `landing_url` (a URL crua é a prova do clique) e o pacote de
comissão congelado. A regra "Site do Pare Seguro" segue com `utm_sources = {pareseguro}` e casa as
vendas novas pelo **site de origem** (`pareseguro.com`); as 4 reservas de `pareseguro.com / referral`
que chegaram sem referrer (28/11 a 07/12) caíram em `hub`. **Resolvido em 16/12/2026:** por
decisão do Kallef, a regra passou a ter `utm_sources = {pareseguro, pareseguro.com}`, então o
clique do site casa pelo UTM mesmo quando o navegador não manda o Referer. A regra sempre aceitou
vários UTMs (campo separado por vírgula na tela, `text[]` no banco).

**Varredura de 16/12/2026: 15 vendas do site da Pare Seguro nos 20%.** De 131 reservas dela no
padrão do Hub, 17 tinham prova do site dela; 2 estavam certas (clique fora da janela de 7 dias:
MP-CB60AD e MP-3A8F64, esta com último clique no Google). As outras 15 somam R$ 2.252,80 e
pagaram 8 pontos a mais de comissão (R$ 180,22), com a Movepark pagando R$ 71,84 de taxa da
Pagar.me que pela regra seria do parceiro. Causas: 11 com `utm_source=pareseguro.com` sem Referer
(MP-39BE4B, MP-9563A1, MP-162D6E, MP-AA9F84, MP-DAB6B2, MP-E8409A, MP-515FEC, MP-306166,
MP-D575E3, MP-EEF54A, MP-A517E9), resolvidas daqui para frente pelo UTM novo; 1 com o par de um
dia `site / organic` (MP-5F459E); e 3 em que o clique tem hora **depois** da criação da reserva
(MP-26C301, MP-FA5C5A, MP-940683). Nessas, o cliente criou a reserva, saiu, voltou pelo link do
parceiro e pagou: `booking_apply_commission` recalcula na cobrança, mas passa `created_at` como a
hora de referência, e `resolve_commission` só aceita clique até 5 minutos depois dela.
**Decisão do Kallef (16/12/2026): não acertar o passado e não mudar essa referência de hora.** As
15 seguem nos 20%, e a venda em que o cliente volta pelo link depois de 5 minutos continua caindo no
padrão do Hub quando não há outra prova que case.

**Regra para a próxima troca.** Troca de UTM no site do parceiro é mudança de contrato de dado:
avisar antes, ou o histórico volta a quebrar em grafias. A leitura por canal (quando existir) deve
agrupar por regra de classificação, não por `utm_source` cru, para não depender de normalizar
histórico de novo.

## Ficha sem navegação para a origem do parceiro (16/12/2026)

**Por quê.** Desde 17/11/2026 a ficha de toda unidade parceira saía sem cabeçalho e sem rodapé, a
pedido da Pare Seguro (ver [capacidades-unidade.md](./capacidades-unidade.md)). O contrato
diferente é só com ela, e só para o tráfego que o site dela manda: ela não quer que a Movepark
aproveite esse cliente para levá-lo a outro estacionamento. Quem chega pela Movepark tem que ver a
navegação inteira, inclusive na ficha da Pare Seguro.

**Onde mora a origem.** Na regra de comissão por origem, que já tem o UTM e o site do parceiro.
`commission_rule.hides_site_navigation` (boolean, default `false`, `CHECK` que proíbe em regra
global) liga o comportamento por regra. A migration `20261216140000` ligou na "Site do Pare
Seguro". No Manager é a chave "Ficha sem cabeçalho e rodapé" do formulário da regra, e a lista
mostra a etiqueta "ficha sem navegação".

**Chegada da visita, não atribuição.** A atribuição dura 7 dias e decide comissão. Para a
navegação vale a **chegada desta aba**: `src/lib/utm.ts` grava em `sessionStorage` (`mp_chegada`)
o `utm_source` e o site de origem de cada chegada com UTM ou vinda de outro site. Chegada nova
substitui; recarregar, voltar do login ou navegar dentro do site não mexe. O `ConsumerAppShell`
apaga a chegada assim que o cliente abre qualquer página fora da ficha (home, busca, destino,
conta): dali em diante ele está navegando pela Movepark, e a próxima ficha que abrir, até a da
Pare Seguro, mostra a navegação. Login e checkout ficam fora desse shell, então a compra não apaga
nada.

| Cenário | Ficha da Pare Seguro |
|---|---|
| Clicou no link do site dela (`utm_source=pareseguro` ou `pareseguro.com`, ou Referer `pareseguro.com`) | Sem cabeçalho e rodapé |
| Recarregou, foi ao login ou ao checkout e voltou | Continua sem |
| Veio do site dela ontem, hoje chega pelo Google ou digitando o endereço | Com navegação |
| Entrou pela Movepark (home, busca, destino) e abriu a ficha | Com navegação |
| Chegou pelo site dela e depois passou pela busca da Movepark | Com navegação |
| Qualquer outra unidade, de qualquer chegada | Com navegação |

**Quem decide.** A RPC pública `ficha_esconde_navegacao(p_location_id, p_utm_source, p_referrer)`,
`SECURITY DEFINER` porque `commission_rule` segue fechada para anon (nem `SELECT`). Devolve só o
booleano, nunca a comissão, o nome da regra ou os UTMs. Casa como `resolve_commission` (UTM
normalizado ou domínio e subdomínios do site, regra ativa e vigente, da empresa da unidade), com
uma diferença de propósito: o UTM que é o próprio domínio do parceiro também casa. O site da Pare
Seguro manda `utm_source=pareseguro.com` desde 27/11 e a regra só tem `pareseguro` nos UTMs; na
comissão esse clique dependia do Referer até 16/12, quando `pareseguro.com` entrou nos UTMs da
regra (ver a seção de 08/12). A exceção segue útil para o próximo parceiro que mandar o domínio
como UTM. Está no inventário
`definer_grants_inventory.test.sql` e na allowlist do `security-scan.yml`.

**No navegador.** `useFichaSemNavegacao` (`src/components/shared/`) lê a chegada com
`useSyncExternalStore` e só pergunta ao banco quando há chegada. O build pré-renderiza a ficha
**com** a navegação, porque no build não há visitante: é o que o Google e quem chega pela Movepark
recebem. Para quem chega pela Pare Seguro, cabeçalho e rodapé somem depois da hidratação e da
resposta da RPC, sem remontar a ficha. Na dúvida (erro, rede), a navegação fica. Não é capacidade
operacional, é apresentação da página, por isso não tem ferramenta de IA (ADR-012).

Testes: `supabase/tests/ficha_esconde_navegacao.test.sql` (19 casos), `src/lib/utm.test.ts`
("chegada da visita"), `ConsumerAppShell.test.tsx`, `listing.capabilities.test.tsx` e
`rule.logic.test.ts`.

## Fora do escopo

- Afiliado terceiro recebendo comissão.
- Regra por `utm_medium` ou `utm_campaign` (as colunas existem e a prova guarda os três; evoluir é
  acrescentar colunas de casamento na regra).
- Regra por origem da Public API e do MCP.
- Preço diferente por origem: o cliente paga o mesmo em qualquer canal.
- Aplicação retroativa: reserva já criada não muda de pacote sozinha.
