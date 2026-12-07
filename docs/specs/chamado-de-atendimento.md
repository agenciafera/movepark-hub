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
  chamado aberto ou pedido de atendimento, recortado no servidor. Ao lado da conversa fica a
  **reserva** do telefone (a do chamado primeiro) com as ações que um chamado costuma pedir:
  alterar datas, upgrade, proteção de voo, voucher, estornar e cancelar, pelos mesmos diálogos
  e Edges da tela da reserva. **Sugerir resposta** pede ao Gemini três rascunhos a partir da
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
(as 10 últimas reservas do telefone, pelos últimos 10 dígitos, com chamados abertos) e
`support_ticket_close_by_thread(text, uuid)`. As duas são `SECURITY DEFINER` e só
`service_role` executa: quem chama é a `mia-inbox`, depois de conferir `hub_admin`. pgTAP
`chamado_conversa.test.sql` (8). `admin_close_support_ticket` continua no banco, sem tela.

## Código

- Edge `open-support-ticket` (JWT do cliente; `logic.ts` valida e monta a confirmação).
- beast-bots: ação `abrir-chamado` do `/inbox` (`platform/channels/inbox-route.ts`), campo
  `chamado` na lista (`inbox-sql.ts`); `devolver` limpa o chamado.
- Edges `support-handoff` (pedido de pessoa vindo da Mia) e `mia-inbox` (ações `sugerir`,
  reservas no `abrir`, fecha o chamado no `devolver`; `sugestoes.ts` monta o prompt).
- Front da conversa: `src/features/inbox/ReservaNaConversa.tsx` + `reservaNaConversa.logic.ts`.
- Front: `src/features/support/` (diálogo, card do Manager, hooks, lógica), seção na
  `src/routes/bookings-detail.tsx`, selo e ordem em `src/features/inbox/`.
- E-mails: `tplSupportTicketTeam` e `tplSupportTicketCustomer` em `_shared/email.ts`.
- Segredo `WHATSAPP_SUPPORT_TICKET_TEMPLATE = movepark_chamado_aberto` (WABA 449333654922434).
