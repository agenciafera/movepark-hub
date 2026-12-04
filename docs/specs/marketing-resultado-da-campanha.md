# Resultado da campanha: entrega, abertura, clique e reservas pagas

**Status:** implementado em 03/12/2026. Decisões do Kallef no mesmo dia (D1 a D3).
**Épico:** E3.1 (Automação de marketing). Base: [`marketing-automation.md`](./marketing-automation.md),
[`marketing-mcp.md`](./marketing-mcp.md), [`email-eventos-ses.md`](./email-eventos-ses.md) e
[`whatsapp-meta-templates.md`](./whatsapp-meta-templates.md).
**Referência:** a tela de campanha do white-label (`plugins/movepark/marketing`, só leitura), com o
placar de envio e o bloco "Resultado (janela de 7 dias, último toque)".

## 1. Por que

Até 03/12/2026 a tela da campanha mostrava quanto saiu e quanto custou, e a entrega e a leitura só
para o WhatsApp. Não dava para responder "a campanha trouxe reserva?". O e-mail não tinha nem a
entrega ligada à mensagem: o aviso da SES chegava em `email_event`, mas o `sendEmail` não devolvia o
id da SES, então nada ligava um ao outro. Clique não era medido em canal nenhum.

A medição antiga (`marketing_campaign_result`) comparava as reservas de quem entrou na campanha nos
N dias antes e depois da entrada. Sem clique e sem último toque, ela dava à campanha toda reserva que
a pessoa faria de qualquer jeito, inclusive em outra empresa. Saiu.

## 2. Decisões (03/12/2026)

| # | Decisão | Por quê |
|---|---|---|
| D1 | Clique medido por **link nosso por mensagem**: `movepark.co/r/<código>`, que conta e leva para a mesma página | Sem UTM: a regra de comissão olha o `utm_source` no último clique e uma UTM de campanha mudaria a comissão da Pare Seguro (decisão de 03/12). O teste de mesa e o envio de teste seguem com o link normal |
| D2 | Conta como resultado a **reserva paga da mesma empresa até 7 dias depois da mensagem, pelo último toque** | É a regra do WL. Não dá à campanha a compra em outra empresa nem a compra que outra campanha da mesma empresa tocou por último |
| D3 | Abertura de e-mail por **pixel nosso** (`movepark.co/o/<código>`), mostrada como **estimativa**; a **Política de Privacidade v5** diz que medimos entrega, abertura e clique | O Apple Mail baixa as imagens sozinho e infla a abertura. No WhatsApp a "lida" da Meta vale como abertura |

## 3. O que se mede e de onde vem

| Medida | WhatsApp | E-mail |
|---|---|---|
| Enviada | `marketing_message.status = 'sent'` | igual |
| Entregue | `delivered_at`, do aviso da Meta (Edge `whatsapp-events`) | `delivered_at`, do aviso de entrega da SES: o gatilho `email_event_marca_mensagem` liga `email_event.ses_message_id` ao `marketing_message.provider_id` |
| Aberta | `read_at` (lida) | `opened_at`, do pixel. Clicou sem abrir (imagem bloqueada) conta como aberta |
| Clicou | `marketing_link.click_count > 0` em algum link da mensagem | igual |
| Devolvida | `provider_status = 'failed'` | `provider_status = 'bounced'` ou `'complaint'`, pelo mesmo gatilho |

Todas as taxas da tela são **sobre as enviadas**. O WL usa as entregues como base da abertura e do
clique; aqui a entrega do e-mail anterior a 03/12 veio de reconstrução (§ 6) e uma base menor que a
real daria taxa acima de 100%.

## 4. Link rastreado (`/r/<código>`)

- **Onde nasce.** No motor (`_shared/marketing/run.ts`), só para mensagem que vai sair de verdade
  (`decideSend` = `queued`). A função pura `_shared/marketing/rastreio.ts` troca:
  - no e-mail, todo `href` http(s) do HTML montado, menos o link de descadastro (que tem que
    funcionar sem passar por nós);
  - no WhatsApp, todo parâmetro do template (cabeçalho, corpo, botão) cujo valor inteiro é uma URL
    http(s), e a mesma URL no texto guardado em `marketing_message.body`.
- **Código.** 10 caracteres de `[A-Za-z0-9]` sorteados com `crypto.getRandomValues` (62^10, não dá
  para adivinhar). Um código por link, guardado em `marketing_link` com a URL de destino.
- **Falha.** Se gravar os links falhar, a mensagem sai com os links normais e o corpo guardado volta
  ao original: rastreio nunca segura um envio.
- **Redirecionamento.** O worker do site (`src/worker.ts`) atende `/r/<código>` antes de qualquer
  outra regra, chama a RPC `marketing_link_click(p_code, p_count)` com a chave anon e responde `302`
  para a URL **gravada** (nunca para uma URL que veio na requisição, então não existe redirecionamento
  aberto). Código desconhecido ou banco fora do ar: `302` para a home. A resposta leva
  `X-Robots-Tag: noindex` e `Cache-Control: no-store`.
- **Robô não conta.** A pré-visualização do link no WhatsApp, os leitores de link do e-mail e os
  buscadores abrem a URL sem ninguém clicar. O worker manda `p_count = false` para user agent de robô
  (`ehRobo` em `src/worker.ts`) e para `HEAD`; o robô ainda é redirecionado, para a prévia mostrar a
  página certa.

## 5. Abertura do e-mail (`/o/<código>`)

- O motor sorteia um código por e-mail (`marketing_message.track_code`) e põe no fim do HTML uma
  imagem de 1x1 apontando para `movepark.co/o/<código>`.
- O worker responde o GIF transparente com `Cache-Control: no-store` e chama
  `marketing_message_open(p_code, p_count)`, que grava `opened_at` (primeira abertura) e soma
  `open_count`. O proxy de imagem do Gmail conta: ele só busca quando a pessoa abre.
- A tela escreve "estimativa" ao lado da abertura de e-mail.

## 6. Entrega do e-mail

- `sendEmail` (`_shared/email.ts`) passa a devolver `providerId`, o id que a SES devolve na resposta
  do SMTP (`250 Ok <id>`), e o motor grava em `marketing_message.provider_id`.
- O gatilho `email_event_marca_mensagem` (depois de inserir em `email_event`) marca a mensagem de
  e-mail com esse `provider_id`: `delivery` grava `delivered_at`; `bounce` e `complaint` gravam
  `provider_status`.
- **Reconstrução de 03/12/2026.** As mensagens de e-mail enviadas antes não tinham `provider_id`. A
  migration liga cada uma ao aviso de entrega do mesmo destinatário com o mesmo assunto em até 30
  minutos depois do envio, e copia o `ses_message_id` para o `provider_id`.

## 7. Atribuição (último toque, 7 dias, mesma empresa)

Função `marketing_campaign_results(p_campaign_id, p_window_days default 7)`, `security definer` com
`marketing_require_manage()`, para a tela e para a tool.

1. **Empresa da campanha:** a das unidades em `marketing_campaign.location_ids` (desde 02/12 uma
   campanha não mistura empresa).
2. **Toques:** toda mensagem `sent` de qualquer campanha da mesma empresa.
3. **Reservas:** as pagas (`marketing_booking_fact.is_purchase`) da mesma empresa. O momento da compra
   é o primeiro `payment.paid_at` do tipo `booking`; sem pagamento registrado (reserva importada do
   WL), vale o `created_at`. Reserva criada antes da mensagem e paga depois conta: é o caso do
   lembrete que recupera um PIX pendente.
4. **A pessoa da reserva é a do toque** quando bate qualquer um: `contact_key`, `profile_id`, o
   e-mail de marketing do contato contra o `customer_email`, ou o telefone de marketing contra o
   `customer_phone` (pela `marketing_phone_match_key`). O `to_address` não entra: no ensaio ele é o
   endereço de teste.
5. **Último toque:** para cada reserva, o toque mais recente da mesma pessoa até 7 dias antes da
   compra. A reserva é da campanha se esse toque for dela.
6. **Com sinal:** a reserva atribuída cuja pessoa clicou num link da campanha entre o toque e a
   compra, ou que usou um cupom do e-mail da campanha (`booking_coupon`).

Números devolvidos:

| Campo | O que é |
|---|---|
| `reservas_atribuidas`, `receita_atribuida` | reservas pelo último toque e a soma do `total_amount` |
| `conversao` | das pessoas alcançadas com janela fechada (último envio da campanha há 7 dias ou mais), quantas têm reserva atribuída. Nula enquanto nenhuma janela fechou |
| `clicaram_e_reservaram`, `receita_com_sinal` | o recorte "com sinal" |
| `custo_brl` | soma do `cost_brl` das enviadas |
| `desconto_cupom_brl` | desconto dado pelos cupons da campanha nas reservas atribuídas |
| `saldo_brl` | `receita_com_sinal - custo_brl - desconto_cupom_brl` |
| `janela_aberta_ate` | quando fecha a janela do envio mais recente |
| `conversao_sai_em` | quando a primeira pessoa passa da janela (o menor "último envio para a pessoa" + N dias), que é quando `conversao` deixa de ser nula. É a data do "Sai em" da tela; nula quando já há janela fechada. Migration `20261211310200` (antes a tela usava `janela_aberta_ate` e dizia uma data mais tarde que a real) |

O engajamento sai junto: alcançadas (pessoas), enviadas, entregues, abertas, clicaram, cliques,
falharam, puladas, fora por bloqueio ou supressão e pendentes, no total e por canal.

## 8. Tela

`/manager/marketing/campanhas/<id>` ganha a aba **Resultado**, primeira quando a campanha já mandou
alguma mensagem: o placar de envio (alcançadas, entregues, abertas, clicaram, falharam, pendentes) e
o bloco do resultado com o texto que explica a regra. A aba **Mensagens** ganha a coluna de cliques,
e o estado do e-mail passa a mostrar entregue e aberto.

## 9. Ferramenta de IA

A tool `marketing_measure_campaign` (escopo `marketing:read`) passa a chamar
`marketing_campaign_results` com `window_days` opcional (padrão 7, até 90). É a mesma função da tela
(ADR-012).

## 10. Segurança

- `marketing_link_click` e `marketing_message_open` são as únicas novas executáveis por `anon`: o
  link e o pixel abrem sem login. Recebem só o código, validam o formato (`^[A-Za-z0-9]{10}$`) antes
  de consultar e devolvem só a URL gravada. Não expõem contato, campanha nem mensagem.
- `marketing_link` tem RLS: leitura só para quem gerencia marketing, escrita só pelo service_role.
- O código não carrega dado pessoal e não é derivado do id da mensagem.

## 11. Testes

- pgTAP `marketing_resultado_da_campanha.test.sql` (no banco vivo, sem rastro): clique conta e
  redireciona, robô não conta, código inválido, abertura, gatilho da SES, último toque entre duas
  campanhas, outra empresa não conta, janela de 7 dias, com sinal por clique e por cupom, permissões.
- `deno test` de `rastreio.ts` (troca de links, descadastro intacto, pixel, parâmetros do WhatsApp),
  do `run.ts` (mensagem gravada com o código e os links, queda para o link normal) e do id da SES.
- Vitest do worker (`/r/` e `/o/`, robô, código desconhecido) e da lógica da tela.

## 12. Fora do escopo

- Grupo de controle (o WL tem holdout opcional). Sem ele, a reserva atribuída é correlação: a pessoa
  poderia reservar sem a mensagem. O texto da tela diz isso.
- UTM nas mensagens (D1).
