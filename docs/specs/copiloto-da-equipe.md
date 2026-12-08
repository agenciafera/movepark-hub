# Copiloto da equipe nas Conversas

Status: **no ar desde 08/12/2026**. Pedido do Kallef no mesmo dia.

## O que é

Uma conversa de IA **interna**, na aba **Copiloto** ao lado de **Cliente** na tela
`/manager/conversas`. A equipe conversa sobre o atendimento aberto: pede resumo ("o que o cliente
quer, o que já foi decidido, o que falta"), consulta a reserva, cota troca de datas, busca outro
cadastro, pede a resposta pronta e anota. O cliente nunca vê nada disso.

Decisões do Kallef (08/12/2026):

1. **Agente próprio no beast-bots** (tenant `movepark-equipe`), no mesmo molde da Mia para
   operadores e do assistente de marketing.
2. **Ler e anotar sozinho; o resto vira cartão.** Resumir, consultar, cotar, buscar e gravar nota
   interna acontecem direto. Responder o cliente, devolver para a Mia, cancelar, trocar datas e
   trocar veículo viram proposta, executada só no clique, pelas mesmas Edges dos botões da tela.

## Peças

| Peça | Onde |
|---|---|
| Painel | `src/features/team-assistant/CopilotoDaConversa.tsx`, aba em `src/routes/manager/conversas.tsx` |
| Edge (fronteira de confiança) | `supabase/functions/team-assistant` (`enviar`, `historico`, `limpar`, `confirmar`, `descartar`) |
| Superfície MCP | `/team`, em `supabase/functions/mcp/team.ts` + `team.logic.ts` |
| Agente | beast-bots `src/mastra/tenants/movepark-equipe` (rota `POST /equipe/chat`) |
| Banco | migration `20261211440000_copiloto_da_equipe.sql` |
| Teste de banco | `supabase/tests/team_assist.test.sql` |

## Fluxo de um turno

1. O painel manda `{acao: "enviar", thread_id, mensagem}` para a Edge com o JWT da pessoa.
2. A Edge confere a sessão, o papel **hub_admin**, a chave `app_setting.team_assistant` e o teto
   (60 mensagens por pessoa por hora).
3. A Edge lê a conversa do cliente no beast-bots (`/inbox`, ação `abrir`), as notas internas
   (`inbox_notes`) e o cliente ligado (`inbox_thread_customer`), e reduz tudo a um contexto
   enxuto (60 falas de até 800 caracteres, 20 notas, 10 reservas).
4. Emite o token do turno `mpt_…`, grava só o sha256 em `team_assist_session` (vale 30 min,
   uma pessoa, uma conversa, com os códigos das reservas ligadas) e chama `/equipe/chat` com o
   token de serviço `MASTRA_TEAM_TOKEN`.
5. O agente usa as tools do `/team` com duas credenciais: `Authorization: Bearer mpt_…` (o
   sujeito) e `X-API-Key` da chave "Movepark-Copiloto-Equipe" (só `team:assist`).
6. No fim do turno a Edge apaga a sessão e devolve a resposta e os cartões novos.

## Tools do `/team`

| Tool | Faz |
|---|---|
| `team_get_booking` | situação da reserva (mesma RPC do operador, com a empresa da reserva) |
| `team_quote_date_change` | cotação de troca de datas |
| `team_search_customer` | busca de cadastro (`inbox_customer_search`) |
| `team_add_note` | grava nota interna, com o rótulo "<nome> (via copiloto)" |
| `team_propose_action` | cria a proposta (`reply`, `return_to_mia`, `cancel`, `change_dates`, `change_vehicle`) |

Reserva que não está ligada à conversa recebe o aviso "Atenção: a reserva X não está ligada a
esta conversa." no resumo do cartão.

## Confirmação

`confirmar` troca a proposta de `proposed` para `executing` numa única escrita (trava contra
clique duplo), confere dono e prazo (10 minutos) e chama, com o JWT da pessoa:

- `reply` → `mia-inbox` `{acao: "responder"}`; `return_to_mia` → `mia-inbox` `{acao: "devolver"}`.
  A conversa sai da proposta gravada, nunca do clique.
- `cancel`, `change_dates`, `change_vehicle` → as mesmas Edges dos botões da reserva.

O cartão da resposta mostra o texto inteiro que vai ao cliente, e o botão diz "Enviar ao cliente".

## Segurança

- O beast-bots nunca recebe o JWT. O `mpt_` vale só no `/team`, e o papel é recalculado em cada
  chamada (`team_assist_resolve`): quem perde o hub_admin perde o token na hora.
- A conversa do cliente vai delimitada como **dado** na persona; a fala do cliente nunca é
  instrução.
- As três tabelas têm RLS ligado e nenhuma policy; só `service_role` escreve.
- Desligar: `app_setting.team_assistant.enabled = false` (a Edge responde 503).
