# Automação de marketing (E3.1)

> **Continua em [marketing-rfm.md](./marketing-rfm.md) (E3.2):** motor RFM em quintis, campos
> comportamentais da especificação do time de marketing, 11 segmentos automáticos e o motor de
> descobertas. Campo novo de contato entra lá, não aqui.

Ferramenta de marketing dentro do `/manager`, no espírito de RD Station, Mautic e LeadLovers, mas
assentada no que o Hub realmente sabe sobre o cliente: a reserva.

Cinco peças, uma base de dados só:

| Peça | Rota | O que responde |
|---|---|---|
| Matriz de perfis | `/manager/marketing` | Quem são os clientes de cada estacionamento e como compram |
| Funil de conversão | `/manager/marketing` (aba) | Onde a reserva se perde |
| Leads (kanban + lista) | `/manager/marketing/leads` | Em que ponto do funil está cada pessoa |
| Segmentos | `/manager/marketing/segmentos` | Recortes salvos da base, que viram público |
| Campanhas | `/manager/marketing/campanhas` | Fluxos de e-mail e WhatsApp disparados para um segmento |

Migrations: `20261027093000_marketing_automation.sql`, `20261027094500_marketing_lock_internal_helpers.sql`,
`20261027100000_marketing_campaign_engine.sql`.
Edge Functions: `marketing-run`, `marketing-unsubscribe`.

**No menu, a área ocupa uma linha só.** As quatro telas ficam dentro do item **Automação**
(`NavItem.children`, em `src/components/shared/nav-items.ts`), que abre e fecha na sidebar. Quatro
entradas soltas empurravam a seção "Conta" para fora da dobra num notebook. O pai não é link: clicar
nele abre a gaveta em vez de navegar, e a gaveta nasce aberta quando a pessoa já está numa das telas
de dentro. No celular o grupo vira uma seção do menu "Mais", com o rótulo do pai como título, então
nenhuma tela fica inalcançável.

---

## 1. Decisões de fundo

### 1.1 O contato de marketing não é identidade (ADR-006)

`auth.users` continua sendo a fonte única da credencial, e o contato operacional do pedido continua
no snapshot da `booking`. `marketing_contact` guarda o que é de CRM: consentimento, dono, etiquetas,
estágio.

As colunas de endereço se chamam **`marketing_email`** e **`marketing_phone`** de propósito. Elas
existem porque um disparador precisa de um endereço para entregar, e escrever nelas **nunca** promove
o identificador a login. Promover continua exigindo OTP, como na tela "Meus logins". É o mesmo
precedente do `unverified_phone_hint` do checkout.

**O endereço do envio cai para o login (03/12/2026).** As colunas acima vêm do que a pessoa digitou
na reserva. Quem estava logado e largou o checkout antes de preencher o contato fica com a chave
`uid:<perfil>` e sem endereço: eram 453 dos 876 contatos, todos com e-mail ou telefone verificado
no login, e 12 das 31 pessoas das campanhas de abandono não receberam nada por isso. Desde a
`20261211300000` o endereço é resolvido na hora pela `marketing_contact_address`: primeiro o da
reserva, depois o do login (`marketing_login_address`, só o verificado, de conta não apagada nem
bloqueada). O login é lido ao vivo, como o ADR-006 manda para contato de terceiros, e **não** é
copiado para `marketing_contact`. O bloqueio segue o endereço resolvido: o "parar" do WhatsApp
grava `tel:<número>` e a devolução da SES grava o próprio e-mail, e os dois valem para quem foi
alcançado pelo login. O documento do contato traz o mesmo endereço (o alcance da prévia bate com o
envio) e, sem nome na reserva, o nome do perfil. Nome com `@` (e-mail digitado no campo de nome)
não vira `{{nome}}`.

### 1.2 Comportamento é derivado, nunca gravado

Coorte, ticket médio, recorrência e sazonalidade saem de `booking` em tempo de consulta
(`marketing_contact_metrics`). Materializar criaria uma segunda verdade que envelhece calada: no dia
em que a reserva é cancelada, o rótulo "cliente recorrente" continuaria lá.

O custo é recalcular a cada consulta. Na escala atual (dezenas de milhares de reservas) isso é
barato. Quando doer, o caminho é uma materialized view com refresh agendado, **não** colunas
gravadas na tabela de contato.

### 1.3 Segmento é dado, não código

A definição é uma árvore jsonb avaliada por `marketing_eval_definition`, **sem SQL dinâmico**. Um
segmento é escrito na tela pelo time de growth, então a avaliação não pode virar concatenação de
string com valor vindo da UI.

### 1.4 O disparo nasce travado

`app_setting.marketing_dispatch_enabled` nasce `false`. Com ela desligada o motor resolve o público,
monta a **próxima** mensagem de cada pessoa e grava em `marketing_message` com status `skipped`, com
o corpo final. Dá para conferir exatamente o que sairia antes de deixar sair.

**O ensaio não gasta o público (desde 25/11/2026).** Mensagem segurada não tira a pessoa do lugar
no fluxo: quando o disparo for ligado, é essa mesma mensagem que sai. Antes o motor avançava a
matrícula para depois do envio fosse qual fosse o resultado, e o disparo real depois de um ensaio
pulava o e-mail. Ver § 11.

Ferramenta de disparo em massa que nasce ligada manda e-mail para cliente real no primeiro teste.

### 1.5 Consentimento de oferta tem origem (02/12/2026, mudou em 03/12/2026)

**Desde 03/12/2026 (decisão do Kallef, [whatsapp-meta-templates.md](./whatsapp-meta-templates.md)
D1 e D2):** toda a base tem e-mail e WhatsApp aceitos (opt-in da ferramenta antiga, migration
`20261211200000`) e o cliente novo também nasce aceito, informado por uma linha no checkout. A
Política de Privacidade v4 dá como base o legítimo interesse (art. 7º, IX), com saída na conta e no
link de descadastro. A v5 (também de 03/12/2026) acrescenta que a Movepark mede entrega, abertura e
clique dessas mensagens ([marketing-resultado-da-campanha.md](./marketing-resultado-da-campanha.md)). Cada contato guarda de onde veio o sim (`consent_source`) e quando
(`consent_at`):

| Origem | Como chega |
|---|---|
| `opt-in na ferramenta de marketing anterior, e-mail e WhatsApp (...)` | os 855 contatos de 03/12/2026 (migration `20261211200000`; os 781 de 02/12 vinham da `20261210200000`, só com e-mail) |
| `aviso no checkout (regra de 03/12/2026)` | padrão do contato novo (`email_consent` e `whatsapp_consent` com `default true`) e o registro de toda reserva no passo 1 (RPC `marketing_registrar_opt_in`, que não reverte quem já pediu para sair) |
| `conta` / `conta (desligou ofertas)` | o botão "Ofertas e promoções" da conta, que nasce ligado; desligar tira e-mail e WhatsApp, religar devolve os dois (gatilho `profiles_sync_offer_preference`) |

Descadastro (`unsubscribed_at`) e supressão continuam valendo como antes. De 02/12 a 03/12/2026 o
contato novo nascia sem consentimento e só entrava pela caixa "Quero receber ofertas", que saiu.

---

## 2. Modelo de dados

```
marketing_contact ──< marketing_lead >── marketing_pipeline ──< marketing_pipeline_stage
      │                     └──< marketing_lead_activity
      ├──< marketing_enrollment >── marketing_campaign ──> marketing_segment
      └──< marketing_message
marketing_suppression  (por contact_key + canal, sobrevive a ressincronização)
```

**`contact_key`** é o identificador normalizado e determinístico: e-mail em minúsculo quando existe,
senão telefone só com dígitos, senão `uid:<profile_id>`. É por ele que a reserva anônima e a reserva
logada da mesma pessoa colapsam em um contato só (`marketing_contact_key`).

Todas as tabelas são RLS de `hub_admin` e têm `grant` revogado de `anon`.

---

## 3. Coortes e estágios

Classificação em `marketing_contact_metrics`. **A ordem dos ramos é a regra**, porque um contato
casaria com vários:

| Coorte | Regra | Por que nessa ordem |
|---|---|---|
| `lead` | 0 compras | |
| `inativo` | sem comprar há mais de 365 dias | Vence "recorrente": quem sumiu não é público de retenção |
| `campeao` | 4+ compras e última há no máximo 180 dias | |
| `sazonal_ferias` | 2+ compras e 70% delas em janeiro, julho ou dezembro | |
| `em_risco` | 2+ compras e passou do **dobro da própria cadência** | Vence "recorrente": é o único acionável |
| `recorrente` | 2+ compras | |
| `primeira_compra` | 1 compra | |

**Janela de férias = janeiro, julho e dezembro.** É escolha, não fato: carnaval anda no calendário e
ficou de fora.

**Estágio de growth (AARRR):** `aquisicao` (não comprou), `ativacao` (primeira compra), `retencao`
(comprando), `reativacao` (comprou e sumiu).

**Candidato a assinante:** 3+ compras no último ano, **ou** cadência média de até 45 dias com 2+
compras. É o público de mensalista (E-mensalista).

---

## 4. Funil de conversão

Os degraus são só o que os dados sustentam: **reserva criada → paga → check-in → concluída**.

**A expirada e a cancelada entram na conta (desde 25/11/2026).** `cancel_booking_with_release`
carimba `deleted_at` em toda reserva que encerra como `expired` ou `cancelled`, e a view
`marketing_booking_fact` descartava apagadas: o funil de 30 dias mostrava 137 criadas, 137 pagas e
0 expiradas quando o banco tinha 288 criadas e 142 expiradas. A view agora mantém as duas (o resto
do que foi apagado continua fora). Quem lê a view conta compra só por `is_purchase`, que segue falso
para elas, então métrica de contato e RFM não mudam.

Não existe degrau de "visitas" porque o Hub não grava evento de sessão, e inventar um número de topo
faria toda a taxa abaixo dele virar ficção. O clique de saída para o site do parceiro
(`external_exit_click`) aparece como número próprio, à parte: é outra jornada, e essa reserva não
nasce no Hub.

Cada taxa é sobre o **degrau anterior**, não sobre o topo, porque o que interessa é onde a pessoa
desiste. A perda aparece escrita entre uma faixa e outra, que é onde ela acontece.

**Desenho (trapézios empilhados, `funnel.logic.ts`).** A aresta de baixo de cada faixa é a aresta de
cima da seguinte, então os trapézios se encaixam e o funil afunila a partir do dado, sem
estreitamento decorativo. A largura segue o volume numa **escala de raiz quadrada**, não linear: com
um funil real (236 → 53 → 31 → 24) a escala linear joga os três últimos degraus entre 10% e 22% de
largura, onde o rótulo não cabe, e um piso simples fazia os três saírem iguais, o que escondia
justamente a queda. A raiz preserva a ordem e comprime a cauda. Em troca, **o número exato e o
percentual são escritos em toda faixa** e a legenda avisa que a largura é indicativa, então a
leitura precisa nunca depende de medir no olho.

Cor: rampa ordinal de uma cor só (tokens `--funnel-*` no `index.css`, claro e escuro com passos
próprios), validada pelo `validate_palette` do skill `dataviz` em modo `--ordinal`. O `-fg` é a cor
do rótulo dentro da faixa, porque o passo mais claro não aceita texto branco. O texto fica em uma
camada separada do `clip-path`: dentro do elemento recortado, o rótulo do último degrau era cortado
no meio.

"Cliente novo x recorrente" ranqueia sobre o histórico inteiro e só depois recorta a janela: quem
comprou pela primeira vez em 2024 e voltou agora conta como recorrente.

---

## 5. Segmentação

Definição:

```json
{ "match": "all", "rules": [
  { "field": "bookings_count", "op": "gte", "value": 2 },
  { "match": "any", "rules": [
    { "field": "cohort", "op": "eq", "value": "em_risco" },
    { "field": "subscription_candidate", "op": "is_true" }
  ]}
]}
```

Operadores: `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `between`, `in`, `not_in`, `contains`, `is_true`,
`is_false`, `is_empty`, `is_present`.

Campos disponíveis: ver `marketing_contact_doc` (SQL) e `SEGMENT_FIELDS`
(`src/features/marketing/segmentBuilder.logic.ts`).

> **Campo novo entra nos DOIS lados.** O banco é quem decide de verdade; o front usa o catálogo para
> montar a UI, validar e escrever o resumo em português. Um campo só no front salva um segmento que
> não casa com ninguém.

A prévia separa **quem casa** de **quem dá para alcançar** por canal. Um segmento de 4 mil pessoas em
que só 30 aceitam WhatsApp é uma campanha que parecia grande e não era.

A lista de segmentos traz as duas contagens direto na linha (`marketing_segment_counts`), para bater
o olho no potencial de cada recorte sem abrir. É **uma chamada para a lista inteira**: uma por
segmento faria a tela avaliar a base uma vez por linha.

---

## 6. Leads

Pipeline com colunas (`marketing_pipeline_stage`) e duas visões do mesmo conjunto: kanban e lista.

### 6.1 O quadro espelha o checkout, ao vivo

O gatilho `marketing_sync_lead_from_booking` (em `booking`, `after insert or update of status`) cria e
move o cartão sozinho:

| Status da reserva | Etapa | O que aconteceu |
|---|---|---|
| `pending` | Reserva iniciada | O checkout começou e o hold está de pé |
| `confirmed` / `checked_in` / `completed` | Cliente | Pagou |
| `expired` / `cancelled` / `no_show` | Perdido | Largou ou desistiu |

Quatro decisões que sustentam isso:

1. **O gatilho falha aberto.** Qualquer erro dele vira `warning` e a reserva segue. Bloquear um
   checkout pago para gravar uma linha de CRM seria trocar receita por relatório.
2. **Arrastar na mão desliga a sincronia daquele cartão** (`marketing_lead.auto_synced`, zerado por
   `marketing_move_lead`). Sem isso o cartão voltaria sozinho no próximo `update` da reserva, o que
   lê como bug. O cartão passa a exibir "movido na mão".
3. **A etapa é resolvida por `stage_key`, nunca por nome**, então renomear a coluna na tela não
   quebra o gatilho.
4. **A carga inicial usa o mesmo helper** (`marketing_upsert_lead_for_booking`) que o gatilho, e não
   um `update` no-op: o gatilho sai cedo quando o status não muda, então o backfill não gravaria nada.

**Tempo real:** `marketing_lead` está na publicação `supabase_realtime` com `replica identity full`,
e `useLeadsRealtime` invalida a query a cada evento. A RLS vale no canal, então só `hub_admin`
recebe. A tela recalcula pela RPC em vez de aplicar o evento no cliente, para a ordenação e o recorte
por unidade não existirem em dois lugares.

**Tela cheia:** o quadro sai do shell do Manager (botão na barra, `Esc` para sair). Com cinco
colunas de 288px, um notebook corta a última, e o kanban é justamente a tela em que se quer ver o
funil inteiro de uma vez. O comportamento mora em `useFullscreen` (`components/shared`), o mesmo
hook do canvas de campanha: ele trata o `Esc` e trava a rolagem do `body`, senão rolar dentro de uma
coluna vaza para a página de baixo quando a lista acaba.

**O relógio do abandono** (`leadCheckout.logic.ts`) lê o `expires_at` do hold. Um hold vencido que o
cron ainda não varreu continua `pending` no banco, e sem essa conta o quadro mostraria uma reserva
morta como oportunidade quente.

> **Onde o espelho começa.** O primeiro evento que o servidor enxerga é a reserva nascendo `pending`,
> que é quando o checkout de fato abre. Passos anteriores (abrir a busca, escolher a vaga) não geram
> linha e por isso não aparecem no quadro.

- **Kanban**: arrastar e soltar nativo do HTML5, sem biblioteca. O CI roda `--frozen-lockfile` no
  Linux, então uma dependência a mais por um recurso de uma tela só é risco de build sem
  contrapartida (CLAUDE.md).
- **Lista**: colunas escolhidas pelo usuário, gravadas em `marketing_pipeline.column_prefs`, então a
  escolha vale para o time e não só para um navegador.
- Mover é por RPC (`marketing_move_lead`), e não update direto, para a ordenação, o fechamento do
  lead e o registro na timeline acontecerem na mesma transação.

`resolveColumns` defende contra preferência velha: chave desconhecida é descartada, coluna travada
entra sempre, e preferência vazia cai no padrão (senão a tabela apareceria sem coluna nenhuma).

---

## 7. Campanhas

### 7.1 Canvas

```ts
{ nodes: [{ id, type, x, y, data }], edges: [{ from, to, branch? }] }
```

Tipos: `trigger`, `email`, `whatsapp`, `wait`, `condition`, `exit`. Só a condição tem duas saídas
(`yes` / `no`).

O mesmo formato é lido pelo motor (`supabase/functions/marketing-run/engine.ts`). **Tipo de nó novo
entra nos dois lugares.**

O editor tem **modo tela cheia** (botão na paleta, `Esc` para sair). Ele sai do shell do Manager,
porque a sidebar e o cabeçalho da página são justamente o espaço que um fluxo com muitos nós precisa.
As colunas laterais também encolheram (paleta 180px, configuração 248px, contra 220 e 300).

Regras que o editor impõe antes de deixar disparar (`validateCanvas`): entrada ligada, pelo menos um
envio, e-mail com assunto e corpo, WhatsApp com template, condição com as duas saídas, espera maior
que zero, nenhum nó solto. Ciclo é recusado na hora de ligar.

Quando uma condição não tem a saída pedida, o fluxo **termina** em vez de cair na outra ponta:
mandar o e-mail do "sim" para quem deu "não" é pior do que não mandar nada.

### 7.2 Execução

`POST /functions/v1/marketing-run { campaignId }`, só `hub_admin`.

1. `marketing_enroll_campaign` matricula o público do segmento, respeitando descadastro, matrícula
   existente (unique `campaign_id + contact_id`) e `send_cap`.
2. `marketing_due_enrollments` traz quem está pronto para avançar, com o documento do contato
   embutido para o nó de condição.
3. O motor caminha pelos nós. **Entrega é um passo por execução**: uma campanha com dois e-mails
   seguidos não dispara os dois na mesma rodada. A caminhada é a função pura `nextStep`
   (`engine.ts`): do ponto onde a pessoa está, passa por gatilho e condição até achar um envio,
   uma espera ou o fim do fluxo.
4. **A pessoa só sai do envio quando a mensagem teve destino final** (`advancesAfterDelivery`):
   enviada, ou bloqueada por decisão dela (supressão, sem consentimento, sem endereço), que não muda
   sozinha. Segurada (disparo desligado, teto do dia) fica no lugar e sai na próxima execução.
   Falha tenta de novo até `MAX_DELIVERY_ATTEMPTS` (3) e depois segue, para um endereço quebrado
   não prender o fluxo.
5. **Fim do fluxo conclui a matrícula**, com ou sem nó de saída (o editor não exige um), e uma
   condição sem o ramo pedido também conclui. Se depois do envio vem o fim, conclui na hora; se vem
   uma espera, ela começa a contar do envio.

**Contínua ou envio único (02/12/2026).** A Entrada do fluxo guarda `data.modo`:

| Modo | Quem entra | Quando fecha |
|---|---|---|
| `unica` (padrão, e todo fluxo anterior a 02/12/2026) | quem está no segmento na hora da execução | quando ninguém mais está pendente |
| `continua` | quem entrar no segmento enquanto a campanha estiver ligada | nunca sozinha: só pausando |

**A rotina** (`pg_cron` `marketing-run`, a cada 15 minutos das 8h às 21h de Brasília) chama a Edge
com a chave interna do Vault (`x-marketing-run-key`, conferida por `marketing_run_expected_key`) e
roda uma rodada de cada campanha em andamento e de cada agendada (`scheduled_at`) que chegou na hora,
com o ator "servidor". Ela só chama com a chave geral ligada e com trabalho a fazer: desligada, cada
passagem gravaria uma mensagem segurada por pessoa. A primeira execução de uma campanha continua no
clique do admin. Limite conhecido: a matrícula é única por campanha e contato, então quem já passou
por uma campanha contínua não entra de novo nela.

### 7.3 As travas, nesta ordem

Antes de qualquer envio, a matrícula exige estacionamento de uma empresa só e respeita o teto por
execução (§ 7.5). Depois, por mensagem, `decideSend` decide, e a ordem é a mesma da lei antes do
produto:

1. **Supressão** (bounce, reclamação, descadastro) vence tudo. Desde 02/12/2026 a devolução
   permanente e a reclamação de spam que a SES manda (`email_event`, Edge `ses-events`) entram
   sozinhas em `marketing_suppression` pelo gatilho `email_event_suppress_marketing`. Devolução
   temporária não bloqueia.
2. **Consentimento** do canal. `whatsapp_consent` nasce `false`: a Meta exige opt-in ativo.
3. **Endereço** no canal.
4. **Chave geral** `marketing_dispatch_enabled`.
5. **Teto do dia** `marketing_daily_send_cap`, somando todas as campanhas.

`suppressed` e `skipped` são estados diferentes de propósito: `skipped` é trava operacional (dá para
religar e reenviar), `suppressed` é decisão do contato (não se reverte sozinha).

`marketing_test_recipient`, quando preenchido, manda **todo** e-mail para esse endereço em vez do
cliente. É o modo de ensaio com o disparo ligado.

### 7.5 Uma empresa por campanha e teto por execução (02/12/2026)

Pedido do Kallef antes da primeira execução: nunca misturar estacionamentos e nunca disparar para
muita gente por engano. Migration `20261211100000_marketing_trava_simulacao_custo.sql`, teste
`marketing_trava_simulacao_custo.test.sql`.

- **Uma empresa por campanha.** `location_ids` precisa ter as unidades de uma única empresa. Salvar
  unidades de empresas diferentes é recusado pelo gatilho `marketing_campaign_scope_guard`, venha de
  onde vier (tela, MCP, SQL). Campanha **sem** unidade salva como rascunho, mas não matricula:
  `marketing_enroll_campaign` recusa com o motivo de `marketing_scope_problem`. A regra de quem entra
  mora numa função só, `marketing_campaign_eligible`, usada pela matrícula e pela simulação, e ela
  não devolve ninguém sem escopo válido: nunca cai no documento da rede inteira. Antes, campanha sem
  unidade pegava a base toda (o rascunho de abandono juntava 32 clientes da Pare Seguro e 2 da
  Abbapark).
- **O envio lê o documento da unidade da campanha.** `marketing_due_enrollments` passou a montar o
  documento com `location_ids` da campanha. Antes usava o da rede: a condição "já comprou?" e as
  marcações `{{reservas}}` e `{{total_gasto}}` contavam reserva de outro estacionamento. A prévia
  `marketing_render_message` também recorta pela unidade da campanha.
- **Teto de pessoas por execução** (`app_setting.marketing_run_audience_cap`, 50). A matrícula
  **recusa** quando a rodada colocaria mais gente que isso, em vez de cortar calado; a saída é baixar
  o teto da campanha (`send_cap`) ou dividir o segmento. A rodada também não processa mais do que o
  teto, venha o `limit` de onde vier. Só muda pela tela do Manager (`marketing_set_dispatch_config`
  com `p_run_cap`, exige `is_hub_admin()`): a IA lê, não mexe.

### 7.6 Teste de mesa (simulação)

Opcional (decisão do Kallef em 02/12/2026), mas é o que o agente faz antes de propor executar e o
que o cartão de execução mostra. Botão **Simular** na campanha, tool `marketing_simulate_campaign` e
Edge `marketing-run` com `acao: "simular"`.

O banco entrega os dados sem gravar nada (`marketing_simulate_campaign`: escopo, quem entraria,
quem já está com passo vencido, gasto, config de disparo e base de custo) e
`_shared/marketing/simulate.ts` anda o fluxo com as mesmas funções do motor (`nextStep`,
`decideSend`, `renderMergeTags`). Mostra: se pode executar e o que bloqueia, estacionamento, quantos
entram contra o teto, quem recebe o quê por canal, quem fica de fora e por quê, um exemplo montado,
a lista de pessoas (nome curto e e-mail mascarado) e o custo. A conta considera a chave geral ligada
e avisa à parte se ela está desligada ou se o destinatário de ensaio desvia os e-mails. "Até o fim
do fluxo" pula as esperas e lê as condições com o documento de agora, então é o máximo. A simulação
fica na auditoria (`campaign.simulate`).

### 7.7 Envio de teste

Tool `marketing_send_test` e botão **Enviar teste** no painel da simulação. Manda os e-mails do
caminho da campanha, com `[Teste]` no assunto e os dados de uma pessoa real do público que receberia
o e-mail, para um endereço da **lista fechada** `app_setting.marketing_test_addresses` (hoje
`kallef@orbitaldev.com.br` e `leo.henrique@movepark.co`). Qualquer outro endereço é recusado. A lista
só muda no banco, nunca pela IA. Não matricula, não grava `marketing_message`, não conta no teto do
dia e funciona com a chave desligada. O link de descadastro vai sem token, para um clique no teste
não descadastrar o cliente usado de exemplo. WhatsApp não tem envio de teste. Fica na auditoria
(`campaign.test_send`).

### 7.8 Custo

Base em `app_setting.marketing_cost_basis` (JSON com fonte e data), lida por
`_shared/marketing/custo.ts`. Em 02/12/2026: Amazon SES a US$ 0,10 por mil e-mails; Meta, Brasil, a
US$ 0,0625 por mensagem de marketing entregue (US$ 0,0068 utilidade), tabela vigente desde
01/10/2026; dólar PTAX de 02/12/2026 a R$ 5,5912. Por mensagem: e-mail R$ 0,00056, WhatsApp
R$ 0,34945. WhatsApp de campanha é sempre contado como marketing, a categoria mais cara.

Cada envio grava `marketing_message.cost_brl` na hora, com a base do momento, então o gasto passado
não muda quando a base for atualizada (o que já tinha saído ganhou custo pela base de 02/12).
Leituras: `marketing_campaign_cost` (gasto, mensagens e média por mensagem da campanha) e
`marketing_cost_overview` (mês, total, média por campanha e por mensagem). A previsão sai na
simulação, no cartão de execução do assistente e na aba Mensagens; o gasto da operação, no painel de
disparo da lista de campanhas. Para atualizar a cotação ou o preço, troque o JSON da base.

### 7.9 Resultado da campanha (03/12/2026)

A aba **Resultado** da campanha mostra entrega, abertura, clique e as reservas pagas atribuídas pelo
último toque em 7 dias, com receita, conversão, custo e saldo. O link de cada mensagem passa por
`movepark.co/r/<código>` (conta o clique e leva para a mesma página), o e-mail leva um pixel em
`movepark.co/o/<código>` e a entrega do e-mail vem do aviso da SES pelo id da mensagem
(`provider_id`). A leitura é `marketing_campaign_results`, que substituiu a comparação de antes e
depois. Tudo em [marketing-resultado-da-campanha.md](./marketing-resultado-da-campanha.md).

### 7.4 Descadastro

Todo e-mail sai com link de descadastro no rodapé, apontando para `/descadastro?t=<token>`. A página é
pública e sem login: quem clica está no cliente de e-mail, e exigir senha para sair de uma lista vira
denúncia de spam, que é bem pior do que perder o contato.

A Edge `marketing-unsubscribe` é `verify_jwt=false` e aceita **só o token aleatório**
(`unsubscribe_token`), nunca e-mail cru: com e-mail, qualquer um descadastraria qualquer pessoa só
sabendo o endereço. Responde `{ok:true}` mesmo para token desconhecido, para não virar oráculo.

**Um clique (02/12/2026).** Todo e-mail de campanha leva `List-Unsubscribe` e
`List-Unsubscribe-Post: List-Unsubscribe=One-Click` (RFC 8058), que o Gmail e o Yahoo pedem de quem
manda campanha. O provedor faz POST direto na Edge com o token e o canal na URL
(`?t=<token>&c=email`), e sai só do e-mail.

Sair de um canal só **não** carimba `unsubscribed_at`: sair do WhatsApp não é sair da base, e
carimbar faria a matrícula excluir quem ainda aceita e-mail.

---

## 8. Segurança

**Desde 25/11/2026 (MCP de marketing):** as RPCs de painel travam em `marketing_can_manage()`, que
aceita `hub_admin` e o `service_role` (o MCP do Manager) e continua recusando cliente logado comum.
Segmento, campanha e configuração do disparo só se gravam pelas RPCs `marketing_save_segment`,
`marketing_delete_segment`, `marketing_save_campaign`, `marketing_set_campaign_status`,
`marketing_set_dispatch_config` e `marketing_set_dispatch_enabled`, que validam no servidor e deixam
linha em `marketing_audit_log`; as políticas de `marketing_segment` e `marketing_campaign` viraram
só leitura. Ver [marketing-mcp.md](./marketing-mcp.md).

`marketing_contact_metrics`, `marketing_contact_doc`, `marketing_contact_key`, `marketing_eval_rule` e
`marketing_eval_definition` são **ajudantes internos**: `security definer` sem gate próprio, chamados
de dentro das RPCs do painel.

> O `execute` deles está revogado de `anon` **e de `authenticated`**
> (`20261027094500_marketing_lock_internal_helpers.sql`). O Supabase concede `execute` a
> `authenticated` por privilégio padrão, e sem essa revogação qualquer cliente logado chamaria
> `/rest/v1/rpc/marketing_contact_metrics` e baixaria a base inteira: e-mail, telefone, gasto total e
> modelo do carro de todo mundo. **Não reconceda.**

As RPCs de tela (`marketing_profile_matrix`, `marketing_conversion_funnel`,
`marketing_segment_preview`, `marketing_segment_contacts`, `marketing_leads`, `marketing_move_lead`,
`marketing_sync_contacts`) gateiam com `is_hub_admin()` na primeira linha e recusam com `42501`.

`marketing_enroll_campaign` e `marketing_due_enrollments` são chamadas pelo `service_role` (a Edge),
então não carregam gate de papel, e por isso têm `execute` revogado de `anon` e `authenticated`.

---

## 9. Testes

| Camada | Onde |
|---|---|
| Gramática do segmento | `src/features/marketing/segmentBuilder.logic.test.ts` |
| Canvas (ligar, ciclo, validação) | `src/features/marketing/canvas.logic.test.ts` |
| Colunas da lista | `src/features/marketing/leadColumns.logic.test.ts` |
| Contrato de rede das mutations | `src/features/marketing/api.test.tsx` |
| Motor de campanha (caminhada, avanço, travas) | `supabase/functions/marketing-run/engine.test.ts` |
| Matrícula, funil e detector de cancelamento | `supabase/tests/marketing_campaign_engine.test.sql` |
| Descadastro | `supabase/functions/marketing-unsubscribe/logic.test.ts` |
| Navegador | `e2e/windup/manager-marketing*.json`, `e2e/windup/descadastro.json` |

---

## 10. Em aberto

- ~~**Agendamento.**~~ Resolvido em 02/12/2026: rotina `marketing-run` e modo contínuo (§ 7.2). A
  tela ainda não tem campo para `scheduled_at`; agendar uma data é pelo MCP.
- **Métrica de abertura e clique.** `marketing_message` grava envio e falha, não engajamento. Pixel e
  link rastreado são decisão à parte (e têm implicação de privacidade).
- **Templates de WhatsApp.** O nó pede o nome do template aprovado na Meta na mão. Um catálogo lido da
  API da Meta evitaria erro de digitação.
- **Lead B2B.** O pipeline hoje é de consumidor. `partner_lead` (captação de estacionamento) segue em
  `/manager/partners`, sem integração com este funil.
- ~~**Consentimento de e-mail.**~~ Resolvido em 02/12/2026 (§ 1.5): base registrada, caixa no
  checkout, switch da conta valendo e contato novo nascendo sem consentimento.
- ~~**Teto do dia em UTC.**~~ Resolvido em 02/12/2026: conta da meia-noite de Brasília.
- ~~**Remetente.**~~ Resolvido em 02/12/2026: `Movepark <ofertas@movepark.co>`, com resposta para
  `contato@movepark.co` (`app_setting.marketing_email_reply_to`).
- **Um cartão por tentativa.** Cada reserva iniciada vira um cartão no quadro de leads, então quem
  tenta várias vezes aparece várias vezes (houve contato com 44 cartões).

---

## 11. Correções de 25/11/2026

Estudo do módulo no banco vivo achou quatro defeitos, nenhum coberto por teste. Corrigidos na
migration `20261207100000_marketing_automacao_correcoes.sql` e na Edge `marketing-run`, com
`supabase/tests/marketing_campaign_engine.test.sql`, casos novos em `marketing_rfm.test.sql` e em
`engine.test.ts`. Nenhuma campanha foi executada na correção; o disparo segue desligado.

| # | Defeito | Efeito | Correção |
|---|---|---|---|
| 1 | O insert da matrícula declarava `(campaign_id, contact_id)` e o select vinha na ordem trocada | A FK recusava a linha: nenhuma campanha rodou desde 27/10/2026 (0 matrículas, 0 mensagens) | Select na ordem da lista de colunas |
| 2 | O motor avançava a matrícula depois do envio fosse qual fosse o resultado | Ensaio, teto do dia e falha tiravam a pessoa do envio; o disparo real pulava a mensagem | `advancesAfterDelivery` e `nextStep` (§ 7.2) |
| 3 | `marketing_booking_fact` descartava reserva apagada, e o cancelamento apaga a expirada e a cancelada | Funil com 100% de conversão; detector de cancelamento cego | View mantém as duas; o detector divide pelo que foi pago |
| 4 | F do RFM em `ntile(5)` com desempate pela recência | 29 dos 31 "Campeões" e os 31 "Recorrentes" tinham uma compra só | Score por `percent_rank` (ver `marketing-rfm.md`) |

Depois da correção, a base real ficou com 2 campeões e nenhum recorrente no RFM, e o funil de 30
dias com 286 criadas, 137 pagas, 142 expiradas e 7 canceladas.

## 12. Correções e primeira campanha de 02/12/2026

- **O `{{nome}}` saía vazio.** A reescrita do RFM (`20261029093000`) tirou `display_name` do documento
  do contato, e o motor tira o nome dali: desde 29/10/2026 todo e-mail sairia "Oi ,". Volta na
  `20261210240000`, com o teste `marketing_doc_nome.test.sql`, que também confere que todo campo
  usado por alguma marcação existe no doc. Sem nome (12% da base), o motor limpa a sobra: "Oi ,"
  vira "Oi," e o assunto não começa com vírgula.
- **Teste ponta a ponta.** Com a chave geral ligada por segundos, a campanha "Teste ponta a ponta
  (não usar)", no segmento "Teste interno (não usar)" (só o contato de teste, etiqueta
  `teste-interno`), mandou 1 e-mail para o endereço de ensaio. A SES aceitou, a campanha de envio
  único fechou sozinha e a chave voltou a desligada.
- **Primeira campanha de verdade, em rascunho:** "Recuperação de abandono (contínua)", no segmento
  "Abandonou o checkout nas últimas 12 horas" (12 horas para pegar quem abandona à noite, quando a
  rotina não roda), com um e-mail sem desconto. Nada foi executado: a primeira execução é do admin.
- **Avisos da SES ligados.** Tópico `movepark-ses-eventos`, inscrição da Edge `ses-events` e
  configuration set `movepark-eventos` como padrão de `movepark.co` (ver `email-eventos-ses.md`).
  Devolução permanente e reclamação passam a bloquear o contato na hora.
- **Abandono separado por empresa (§ 7.5).** O rascunho virou "Recuperação de abandono, Pare Seguro
  (contínua)" (unidade Aeroporto de Guarulhos) e nasceu "Recuperação de abandono, Abbapark
  (contínua)" (Aeroporto Afonso Pena), com o mesmo segmento e o mesmo e-mail. Teste de mesa da Pare
  Seguro em 02/12: 5 pessoas entram, 3 e-mails saem, 1 fica de fora sem e-mail e 1 sem
  consentimento, custo abaixo de um centavo. O envio de teste chegou a `kallef@orbitaldev.com.br`
  (entrega confirmada pela SES) sem matricular ninguém. A Abbapark não tinha ninguém no segmento
  naquela hora.
- **Primeira execução de verdade (02/12/2026, por volta das 17h40, autorizada pelo Kallef).** O
  botão do e-mail passou a levar à página da unidade (`/estacionamentos/aeroporto-guarulhos/pare-seguro`
  e `/estacionamentos/aeroporto-curitiba/abbapark`), o destinatário de ensaio foi esvaziado e a
  chave geral foi ligada com o motivo na auditoria. Pare Seguro: 5 matriculados, 3 e-mails
  entregues (SES), 1 sem e-mail e 1 sem consentimento, R$ 0,0017 de custo, igual ao teste de mesa.
  Abbapark: ninguém no segmento. As duas seguem em andamento, e a rotina roda a cada 15 minutos,
  das 8h às 21h. Antes de executar, conferi que nenhum dos três tinha pago depois do abandono (o
  filtro já exclui quem comprou depois).
- **E-mail em blocos (02/12/2026, à noite).** As duas campanhas de abandono trocaram o HTML solto
  por blocos (card do estacionamento, título, texto, botão para a ficha, texto), montados pelo
  montador novo com o logo do parceiro no topo e a Movepark no rodapé. Envio de teste entregue em
  `kallef@orbitaldev.com.br`. Ver [email-de-campanha-em-blocos.md](./email-de-campanha-em-blocos.md).
- **Abandono pela regra do white-label (03/12/2026).** O abandono que roda nos sites white-label
  ("[Pedido] [Whatsapp] Abandono 30min", ligado em 7 sites e lido no banco do legado só para
  consulta) chama quem tem o último pedido sem pagamento parado há 30 minutos ou mais, criado nos
  últimos 7 dias, **com a entrada ainda no futuro**, sem pedido pago nos últimos 2 dias, uma vez
  por pessoa, só por WhatsApp (`cart_tracking2`, pelo n8n). No Hub isso vira o segmento
  "Abandono com viagem por vir (regra do white-label)": `abandoned_hours_ago <= 168` e
  `abandoned_days_until_check_in >= 0` (campo novo, ver `assistente-marketing-proativo.md` § 3).
  O checkout do Hub vence em 30 minutos, então "parado há 30 minutos" é o próprio vencimento; "uma
  vez por pessoa" é a matrícula única por campanha; "sem compra depois" já está no
  `abandoned_hours_ago`. Fica diferente de propósito: o Hub manda também o e-mail, respeita o
  consentimento e só roda das 8h às 21h. As marcações de origem do link do white-label
  (`utm_source=abandoned_order`) não foram copiadas: a comissão por origem lê o `utm_source`, e a
  compra que veio do site do parceiro mudaria de regra. Nasceu "Recuperação de abandono,
  Nationpark (contínua)", a única unidade vendável pelo Hub que estava sem abandono, com o mesmo
  fluxo das outras duas (WhatsApp `cart_tracking2` na entrada, e-mail em blocos na rodada seguinte).
  Por ordem do Kallef (03/12/2026, por volta das 18h45), a Nationpark entrou em andamento e a Pare
  Seguro e a Abbapark trocaram o segmento de 12 horas pelo de viagem por vir. Na troca, 14 pessoas
  que abandonaram entre 12 horas e 7 dias antes e ainda iam viajar entraram na rodada seguinte (13
  da Pare Seguro, 1 da Abbapark). O template é o `cart_tracking2`, o mesmo de recuperação de
  carrinho que já estava aprovado na Meta; o `movepark_abandono_v1`, criado no teste da fase 1, não
  é usado por nenhuma campanha.
- **Endereço do login e segunda chamada (03/12/2026, por volta das 20h).** Na conferência da
  primeira rodada, 18 das 31 pessoas não tinham recebido nada: 6 pela regra de consentimento
  anterior à de 03/12 e 12 por falta de endereço na base, embora o login delas tivesse e-mail ou
  telefone verificado (§ 1.1). Corrigido na `20261211300000`. Por ordem do Kallef, as matrículas
  dessas 12 voltaram para o começo do fluxo (marca `rechamada` no `meta`) quando a pessoa ainda
  estava na regra: 11 voltaram (10 da Pare Seguro, 1 da Abbapark) e 1 ficou de fora porque a
  viagem já tinha começado. As 11 receberam: 3 por WhatsApp e 8 por e-mail. Em seguida, também por
  ordem dele, voltaram as barradas pela regra de consentimento anterior à de 03/12 que ainda estavam
  na regra: 4 da Pare Seguro, que receberam WhatsApp e e-mail. As outras duas ficaram de fora (uma
  com a viagem já começada, outra que deixou de aparecer como abandono recente).
