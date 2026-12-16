# Chamado de atendimento na reserva

> Decidido em 25/09/2026 com o Kallef. Substitui, por ora, o "suporte prioritário" da Superflex:
> sem demanda fora do horário comercial, um SLA de 15 minutos não se sustenta. O atendimento
> humano passa a ter horário declarado e um caminho único de entrada.

## O que é

Na tela da reserva do cliente (`/bookings/<código>`), a seção **Falar com a Movepark** tem o
botão **Abrir chamado**. O cliente escolhe o motivo (reclamação, dúvida ou outro assunto), conta o
que houve, e:

1. O Hub grava o chamado (`support_ticket`, código `CH-XXXXXX`).
2. O beast-bots abre (ou reaproveita) a conversa do cliente no WhatsApp da Movepark **já marcada
   como chamado**: o agente fica mudo até uma pessoa devolver. A fala do cliente e a confirmação
   entram na conversa, para a caixa de Conversas não mostrar um chamado vazio.
3. O cliente recebe o template `movepark_chamado_aberto` no WhatsApp (nome, reserva, código, e o
   horário: de segunda a sexta, das 9h às 18h).
4. A equipe recebe e-mail em `app_setting.support_inbox` (contato@movepark.co), com motivo,
   mensagem, reserva, telefone, e-mail e os botões para a reserva no Manager e para Conversas.
   O `replyTo` é o cliente.

Sem telefone na conta nem na reserva, o cliente recebe a confirmação por e-mail e a equipe
responde por e-mail. O chamado existe do mesmo jeito.

## Onde a equipe vê

- **Telegram da equipe** (07/12/2026): todo chamado aberto manda um aviso com a mensagem do
  cliente, reserva, unidade, contato e o link direto para a conversa. É `avisarNoTelegram` em
  `_shared/telegram.ts`, chamado pela `open-support-ticket` e pela `support-handoff`. Precisa
  dos segredos de Edge `TELEGRAM_BOT_TOKEN` e `TELEGRAM_CHAT_ID`; sem eles o aviso não sai e o
  chamado segue normal (o Telegram nunca derruba a abertura).
- **Conversas** (`/manager/conversas`): a conversa sobe para o topo com o selo **Chamado
  CH-XXXXXX** enquanto o cliente espera resposta. O filtro **Chamados** mostra só as que têm
  chamado aberto ou pedido de atendimento, recortado no servidor. Ao lado da conversa fica o
  painel **Cliente** (ver a seção abaixo), com as reservas do cliente e as ações que um chamado
  costuma pedir: alterar datas, upgrade, proteção de voo, voucher, estornar e cancelar, pelos
  mesmos diálogos e Edges da tela da reserva. **Sugerir resposta** pede ao Gemini três rascunhos a partir da
  conversa e das reservas; tocar num deles põe o texto na caixa, e nada sai sem o Enviar.
- **Encerrar chamado** existe só na conversa: é o mesmo botão de devolver, que tira o selo,
  libera a Mia e fecha o chamado no Hub (`support_ticket_close_by_thread`, chamado pela
  `mia-inbox`). Até 07/12/2026 a reserva também encerrava, e isso deixava a conversa muda: o
  chamado fechava e a Mia seguia calada porque ninguém devolvia.
- **Reserva no Manager** (`/manager/bookings/<código>`): card **Chamados do cliente** com motivo,
  mensagem, estado e **Ir para a conversa**, que abre a conversa daquele chamado
  (`/manager/conversas?c=<thread>`). Sem conversa (o WhatsApp não saiu), responde por e-mail.
- O estacionamento **não** vê chamados: eles são da Movepark.

## Cliente pede uma pessoa à Mia (07/12/2026)

A Mia dizia que não existia atendimento humano, e quem insistia ficava preso num laço. Agora
ela tem a tool `chamar_atendente` (beast-bots, `tenants/movepark-hub/tools/atendente.ts`):
marca a conversa como assumida (`inbox_assumida_por = 'chamado'`, `inbox_humano_pedido_em`,
`inbox_humano_motivo` e a reserva, se houver), o que cala a Mia, e avisa o Hub pela Edge
`support-handoff` (token `WHATSAPP_EVENTS_TOKEN`), que manda o Telegram. A persona só promete
uma pessoa chamando a tool, e responde com o horário da equipe. Em Conversas a linha aparece
com o selo **Pediu atendimento** e o motivo; encerrar devolve à Mia e limpa o pedido.

## Cliente da conversa (07/12/2026)

Motivo: num chamado real o cliente mandou o e-mail da compra para cancelar, e as reservas dele
eram do site do parceiro, com outro telefone. A conversa só achava reservas do Hub pelo
telefone do WhatsApp, então a equipe não via nada.

- **De onde vêm as reservas.** Do Hub (`booking`) e do site do parceiro (`wl_booking`), juntas
  em `inbox_booking_rows`: pelo telefone da conversa (DDD + os 8 últimos dígitos, então o número com e sem o nono dígito é o mesmo cliente; ver abaixo), pelos e-mails e
  reservas **vinculados** à conversa. Cada reserva diz por que está ali (mesmo telefone, pelo
  e-mail, vinculada). A do site abre em `/manager/bookings/site/<id>` e não tem ações:
  cancelar e estornar não passam pelo Hub.
- **Vínculo** (`inbox_thread_link`, um por conversa, tipo e valor): `email`, `telefone` ou
  `reserva` (código MP, ou o **id** da reserva do site, porque o número do pedido se repete
  entre empresas). Três origens: `auto` (o cliente escreveu: ao abrir a conversa, a `mia-inbox`
  tira e-mail, código MP e número de pedido das falas do cliente, `cliente.ts`), `mia` (a Mia
  passou e-mail ou reserva ao chamar uma pessoa, pela `support-handoff`) e `equipe`. Número de
  pedido do site só vincula sem ambiguidade (o telefone da conversa desempata); o que não acha
  ou fica em dúvida não grava nada. Reabrir a conversa não troca a origem de um vínculo vivo, e
  vínculo desfeito pela equipe só a equipe refaz.
- **Buscar cliente.** Botão no painel abre uma busca geral por telefone, e-mail, código MP,
  número do pedido do site ou nome (`inbox_customer_search`, mínimo 3 caracteres), que agrupa
  por cliente. **Vincular cliente** liga pelo e-mail (pega todas as reservas dele) ou, sem
  e-mail, pelo telefone; **Vincular esta** liga uma reserva só. O X ao lado do vínculo desfaz.
- **Detalhes** abre a reserva num popup (as ações, para a do Hub; o resumo, para a do site) e
  **Abrir** leva à tela da reserva em outra aba.
- **O que ajuda a decidir** (07/12/2026): a lista mostra plano, total, pago (com a forma) e
  estorno, e até quando a reserva cancela grátis; o popup abre isso linha a linha (diárias,
  plano, serviços, cupom, juros, pela mesma conta da tela da reserva), os benefícios que o plano
  dá e os que não dá, e placa, veículo, passageiros, voo, entrada e saída no pátio, proteção de
  voo já usada e, na do site, a presença marcada. Vem no campo `detalhes` de
  `inbox_booking_rows` (`20261211380000`); a conta está em `resumoDaReserva`.
- **Nono dígito (08/12/2026).** O WhatsApp entrega alguns celulares antigos sem o 9 (`553183468838`) e a
  reserva do mesmo cliente está com ele (`(31) 98346-8838`). A chave `inbox_phone10` passou a ser DDD + os 8
  últimos dígitos (a mesma de `marketing_phone_match_key`), e a busca do popup e o selo de suporte prioritário
  usam a mesma chave. Celular e fixo não colidem: depois do 9, celular começa com 6 a 9 e fixo com 2 a 5. Do
  lado da Mia, `digitosDoTelefone` (`_shared/booking-actor.ts`) põe o 9 no celular que chega sem ele, e
  `formatosDoTelefone` procura o snapshot da reserva nos dois jeitos. Migration `20261211460000`.
- Até 07/12/2026 a conversa usava `inbox_bookings_for_phone` (só Hub, só telefone), apagada pela
  `20261211360000`.

## Nota interna (08/12/2026)

Pedido do Kallef, no modelo do Chatwoot: a equipe anota na própria conversa o que aconteceu e o que
foi decidido, em forma de mensagem. Embaixo da conversa há duas abas, **Responder** e **Nota
interna**. A nota aparece no meio das falas, pela hora, centralizada e em amarelo, com o nome de
quem escreveu.

- **Nunca chega ao cliente nem à Mia.** A nota mora no Hub (`inbox_note`), e a conversa, no banco do
  beast-bots. A Edge `mia-inbox` resolve `anotar` e `apagar-nota` sem passar pelo beast-bots, e o
  `abrir` devolve `notas` junto com as reservas.
- **Não precisa assumir a conversa.** Anotar não fala com o cliente, então não atropela a Mia.
- **O nome do autor é gravado na hora** (`author_label`), para a nota não trocar de autor se o
  perfil mudar. Só o autor apaga a própria nota, e apagar é soft delete.
- **Agente de IA também anota** pelo MCP do Manager: `inbox_list_notes` e `inbox_add_note`, escopo
  de plataforma `inbox:notes`, que nenhuma chave tem por padrão. A nota sai assinada com o nome da
  chave (ADR-012).
- Banco: `20261211430000_inbox_nota_interna.sql` (tabela, RPCs `inbox_notes`, `inbox_note_add`,
  `inbox_note_remove`, só `service_role`) e pgTAP em `supabase/tests/inbox_nota.test.sql`.

### A equipe envia imagem e arquivo (16/12/2026)

Pedido do Peu. A resposta da equipe era só texto: foto, voucher em PDF e mapa saíam pelo celular
de alguém, sem registro na conversa. Agora a caixa de resposta tem um clipe.

- **Na tela.** O clipe abre o seletor; colar um print na caixa de texto também anexa. O arquivo
  escolhido aparece acima da caixa (miniatura ou ícone, nome, tamanho, remover), e o texto vira a
  legenda, que é opcional. Um arquivo por mensagem.
- **O que passa.** Imagem JPG ou PNG até 5 MB (limite do WhatsApp; WebP lá é figurinha).
  Documento PDF, Word, Excel, PowerPoint ou texto até 10 MB: o arquivo atravessa a Edge em base64
  dentro de um JSON, e o que passa disso tem que ir por link. Vídeo e áudio ficam de fora.
- **Caminho.** A tela manda `anexo { nome, mime, dados }` no `responder` da Edge `mia-inbox`, que
  confere a forma e repassa ao beast-bots. Lá o arquivo sobe para a Meta
  (`/{phone-number-id}/media`) e sai como `image` ou `document` pelo id. A janela de 24 horas vale
  igual: fora dela a caixa de resposta nem aparece.
- **Só conta como enviado com confirmação.** O beast-bots responde `anexo: true`. Sem isso a Edge
  devolve erro, porque uma versão antiga de lá ignoraria o campo e mandaria só o texto.
- **Na conversa.** O anexo enviado aparece como os do cliente, pelo mesmo verbo `anexo`. No
  beast-bots ele fica em `content.metadata.inbox_anexo`, fora de `parts[]`, para não ir ao modelo
  quando a conversa volta para a Mia; ela lê só a linha `[A equipe enviou o arquivo "..."]`.
- Código: `AnexoParaEnviar.tsx` e `anexoParaEnviar.logic.ts` (Hub), `inbox-anexo.ts` e
  `whatsapp/meta-cloud.ts` (beast-bots).

### Onde o carro está, no topo da conversa (16/12/2026)

Pedido do Peu, depois de um atendimento em que a estadia já estava em andamento e ninguém viu. O
status da reserva ("Paga") e as duas datas obrigavam quem atende a fazer a conta. Agora a conta
vira um selo, no topo da conversa e em cada reserva do painel do cliente
(`situacaoDaReserva.logic.ts`).

- **As frases.** "Carro no pátio", "Carro no pátio, saída vencida", "Período em andamento",
  "Entra hoje às 14:00" (ou amanhã, ou em N dias), "Já saiu", "Estadia encerrada", "Período
  encerrado", "Não compareceu", "Aguardando pagamento", "Cancelada", "Expirou sem pagamento".
- **"No pátio" só com registro.** Vale o check-in do Hub (`checked_in` ou `entrou_em`) ou a
  presença marcada no site do parceiro (`compareceu`). Dentro do período e sem registro, o selo
  diz "Período em andamento" e o complemento avisa que a entrada não foi registrada, porque muito
  parceiro não marca. O site não registra saída: passada a data, vira "Estadia encerrada".
- **Qual reserva vai ao topo** (`reservaDaVez`). A do chamado manda. Sem chamado: a que tem carro
  no pátio, depois a que está no período, depois a próxima a entrar, depois a mais recente que
  passou. Cancelada e expirada ficam por último.
- Só tela: usa o que o `abrir` já devolve em `reservas`. Nenhuma RPC nova.

### Troca de atendente vira nota sozinha (16/12/2026)

Pedido do Peu. A equipe escrevia à mão "Diego assumiu" para avisar quem estava com a conversa. O
servidor já sabe quem atendeu por último, então a nota passou a nascer sozinha:
**"<nome> assumiu o atendimento"**.

- **Quando nasce.** Quem responde ao cliente, clica em assumir ou manda o "Retomar conversa" passa a
  ser o atendente. Se for outra pessoa (ou a primeira daquele atendimento), a nota é gravada. A
  mesma pessoa escrevendo de novo não gera nada. Escrever nota interna não conta como atender.
- **Devolver à Mia zera.** Encerrar o chamado ou devolver a conversa apaga o registro, e o próximo
  atendimento humano ganha nota mesmo que seja da mesma pessoa.
- **Onde mora.** O último atendente fica no Hub (`inbox_thread_attendant`), junto da nota, para a
  troca e a nota mudarem na mesma transação: dois envios ao mesmo tempo geram uma nota só. A RPC é
  a `inbox_attend`, só `service_role`. O atendente sai do JWT, nunca do corpo.
- **Conversa antiga.** A que já estava assumida no beast-bots é semeada sem nota ao abrir
  (`inbox_attend_seed`), para quem já atendia não ganhar um aviso de troca que não houve.
- **Na tela** ela é um cartão próprio, diferente da nota amarela: a foto de quem assumiu (ou as
  iniciais), o nome, de quem a conversa veio ("Antes com Diego"), o e-mail e a hora. É
  `inbox_note.kind = 'assumiu'`, nasce sem autor e ninguém apaga. A nota guarda o uid do atendente
  (`attendant_id`) e o nome do anterior (`previous_label`); a foto e o e-mail são lidos na consulta
  (`inbox_notes` devolve `atendente`), e o e-mail sai do `auth.users` só por essa RPC (ADR-006).
- **Agente de IA.** A tool `inbox_resume_conversation` do MCP passa pela mesma regra (a chave do
  atendente é `api_key:<id>`), porque a retomada é a função compartilhada
  `_shared/inbox-retomada.ts`.
- Banco: `20261216180000_inbox_troca_de_atendente.sql` e
  `20261216190000_inbox_nota_de_assumir_com_atendente.sql`; pgTAP no mesmo `inbox_nota.test.sql`.

## A regra das 24 horas da Meta

A equipe só consegue mandar texto livre no WhatsApp se o cliente escreveu nas últimas 24 horas.
O template abre a conversa do lado da Movepark, mas não abre essa janela; ela abre quando o
cliente responde. Se ele não responder, a resposta da equipe em texto livre pode ser recusada pela
Meta. Escolha do Kallef em 25/09/2026, conhecendo esse custo; a alternativa (o cliente mandar a
primeira mensagem por um link `wa.me`) fica registrada como caminho de volta se isso doer.

## Horário de atendimento

`HORARIO_SUPORTE` em `src/lib/suporte.ts` ("de segunda a sexta, das 9h às 18h") é a fonte no
front; o template da Meta e o e-mail de confirmação repetem o mesmo texto. Fora do horário o
chamado fica registrado e entra na fila.

## Suporte prioritário fora do catálogo

`fare.benefits.priority_support` passou a `false` em todas as tarifas (migration
`20261125100000`). A linha some do comparativo e das tooltips. Reserva vendida antes com o
benefício congelado em `booking.fare_benefits` continua com o selo e a prioridade em Conversas:
o que se vendeu se honra. O código da prioridade (`booking_priority_for_phones`,
`priority_support_sla_minutes`) fica, desligado pelo catálogo, para voltar quando houver demanda.

## Banco

`supabase/migrations/20261125100000_chamado_de_atendimento.sql`: tabela `support_ticket`
(RLS: cliente lê os seus, hub_admin tudo; inserção pela Edge), `support_ticket_code()`,
`admin_close_support_ticket(uuid)`, `open_support_ticket_count()`, `app_setting.support_inbox`.
pgTAP `support_ticket.test.sql` (12).

`20261211340000_chamado_conversa_reservas.sql` (07/12/2026): `inbox_bookings_for_phone(text)`
(as 10 últimas reservas do telefone, pela chave DDD + 8 dígitos, com chamados abertos) e
`support_ticket_close_by_thread(text, uuid)`. As duas são `SECURITY DEFINER` e só
`service_role` executa: quem chama é a `mia-inbox`, depois de conferir `hub_admin`. pgTAP
`chamado_conversa.test.sql` (8). `admin_close_support_ticket` continua no banco, sem tela.

`20261211350000_inbox_cliente_da_conversa.sql` (07/12/2026): tabela `inbox_thread_link` (RLS
ligado, sem grant para `anon`/`authenticated`), índices de telefone e e-mail em `wl_booking`
(`inbox_phone10`, imutável, executável por todos porque entra no índice),
`inbox_booking_rows`, `inbox_thread_customer`, `inbox_customer_search`,
`inbox_thread_link_add` e `inbox_thread_link_remove`, todas só `service_role` (a `mia-inbox`
confere `hub_admin` antes). `20261211360000` apaga `inbox_bookings_for_phone`;
`20261211370000` impede a pista automática de trocar a origem de um vínculo. pgTAP
`inbox_cliente.test.sql` (20). `20261211380000` acrescenta o campo `detalhes` (dinheiro,
plano, benefícios, carro e pátio) às reservas da conversa.

## Código

- Edge `open-support-ticket` (JWT do cliente; `logic.ts` valida e monta a confirmação).
- beast-bots: ação `abrir-chamado` do `/inbox` (`platform/channels/inbox-route.ts`), campo
  `chamado` na lista (`inbox-sql.ts`); `devolver` limpa o chamado.
- Edges `support-handoff` (pedido de pessoa vindo da Mia, com e-mail e reserva que viram
  vínculo) e `mia-inbox` (ações `sugerir`, `buscar-cliente`, `vincular`, `desvincular`; cliente,
  reservas e pistas no `abrir`; fecha o chamado no `devolver`; `sugestoes.ts` monta o prompt e
  `cliente.ts` acha as pistas).
- Front da conversa: `src/features/inbox/ClienteDaConversa.tsx` + `reservaNaConversa.logic.ts`.
- Front: `src/features/support/` (diálogo, card do Manager, hooks, lógica), seção na
  `src/routes/bookings-detail.tsx`, selo e ordem em `src/features/inbox/`.
- E-mails: `tplSupportTicketTeam` e `tplSupportTicketCustomer` em `_shared/email.ts`.
- Segredo `WHATSAPP_SUPPORT_TICKET_TEMPLATE = movepark_chamado_aberto` (WABA 449333654922434).
