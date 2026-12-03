# WhatsApp da Automação integrado à Meta

> **Status:** fases 0 e 1 no ar em 03/12/2026. Fase 0: catálogo, envio com cabeçalho e variáveis,
> custo por categoria, teste para lista fechada, consentimento padrão, Política de Privacidade v4.
> Fase 1: rascunho, envio para aprovação, duplicar, apagar, histórico, saúde do número, tela
> `/manager/marketing/whatsapp`, variável com nome e saída por "parar" na Mia. Fase 2 (entrega,
> leitura, custo cobrado, eventos de template em tempo real e alertas) no ar em 03/12/2026.
> Regras do projeto que valem aqui: ADR-007 (o catálogo de provedores e o layout moram no código;
> o banco guarda conteúdo e config), ADR-012 (toda capacidade da tela nasce com a ferramenta de IA)
> e o padrão do assistente da Automação (a IA propõe, a pessoa confirma num cartão o que é
> irreversível). Ver [marketing-automation.md](marketing-automation.md),
> [marketing-mcp.md](marketing-mcp.md) e [assistente-marketing.md](assistente-marketing.md).

## 1. O que é

O Hub passa a falar direto com a Meta para tudo que o WhatsApp de campanha precisa: catálogo de
templates sincronizado (status, categoria pedida e categoria em que a Meta classificou, qualidade,
motivo de recusa), criação e envio para aprovação, duplicação, edição e exclusão, envio de teste,
custo por categoria e, na fase 2, o status de entrega e o custo real de cada mensagem. Tudo que a
tela faz, o agente faz pelas ferramentas do MCP, com autonomia para criar e mandar para aprovação.

O primeiro uso é o carrinho abandonado: as duas campanhas contínuas (Pare Seguro e Abbapark) ganham
o passo de WhatsApp.

## 2. O que existia em 03/12/2026 (medido)

- **Conta:** WABA `449333654922434` (Movepark, verificada), número `456610384191644` (+55 11
  99475-2952, nome aprovado, qualidade **GREEN**, Cloud API). É o mesmo número da Mia.
- **Token** das Edges (`WHATSAPP_OFFICIAL_TOKEN`): `whatsapp_business_management` e
  `whatsapp_business_messaging`. Cria, lista e apaga template com o ID da WABA (não lista as WABAs
  da empresa, por isso o ID fica em config).
- **Templates:** 20 na conta. Dois de abandono, criados pelo CRM do white-label:
  `cart_tracking2` (**aprovado, utilidade**: "Ei {{1}}, tudo certo?" no cabeçalho; "Percebemos que
  você começou uma reserva de estacionamento na *{{1}}*. Para sua facilidade, segue o link para
  finalizar sua reserva: {{2}}"; rodapé "Equipe Movepark") e `cart_tracking` (pedido como utilidade,
  reclassificado como marketing e **desativado**). Três de cupom em marketing, dez de reserva em
  utilidade, um de autenticação. Dois foram reclassificados pela Meta (`order_status_canceled`
  de utilidade para marketing, `order_status_success` ao contrário).
- **Hub:** o nó de WhatsApp guardava o nome do template digitado à mão e só parâmetros de corpo;
  o envio não tinha cabeçalho nem idioma por template; o custo contava toda mensagem como marketing;
  não havia envio de teste de WhatsApp.
- **Webhooks:** o app da Meta inscrito na WABA é o "Movepark" (`429597463471118`), cuja URL é o
  beast-bots (a Mia). Os avisos de status (enviado, entregue, lido) são repassados só ao CRM do
  white-label (`repasseDeStatus` do tenant `movepark-hub`). O Hub não recebia nada.
- **Consentimento:** das 15 pessoas do abandono da Pare Seguro, 9 tinham telefone e nenhuma tinha
  consentimento de WhatsApp.

## 3. Decisões (03/12/2026, do Kallef)

| # | Tema | Decisão |
|---|---|---|
| D1 | Base atual | Toda a base veio com opt-in da ferramenta antiga: os 855 contatos ficam com e-mail e WhatsApp aceitos (migration `20261211200000`, cópia do estado anterior em `backup_consentimento_20261203`). Descadastrado fica de fora |
| D2 | Cliente novo | Também nasce aceito, nos dois canais. A caixa "Quero receber ofertas" do checkout vira uma linha de aviso, o botão "Ofertas e promoções" da conta nasce ligado e desligá-lo tira e-mail e WhatsApp, e a Política de Privacidade passa a dizer isso |
| D3 | Template do abandono | `cart_tracking2`, já aprovado como utilidade (cerca de R$ 0,04 por mensagem) |
| D4 | Momento | O WhatsApp sai logo na entrada do fluxo, junto com o e-mail. Quem comprou depois do abandono já sai do público |
| D5 | Teste | Envio de teste de WhatsApp só para uma lista fechada de telefones (`marketing_test_phones`), editável só na tela. Começa com o cliente fixo de teste (`peu+teste1`) |
| D6 | Autonomia do agente | Cria, duplica, edita, sincroniza e manda para aprovação sozinho; envia teste para a lista fechada. **Excluir** é irreversível (a Meta trava o nome por 30 dias e campanha que usa o template quebra): no assistente vira cartão de confirmação |
| D7 | Categoria | O Hub guarda a categoria pedida e a categoria em que a Meta classificou. Custo, simulação e regra de envio seguem a da Meta. Template que vira marketing depois de aprovado como utilidade aparece destacado na tela |

## 4. Fases

### Fase 0: abandono no WhatsApp rodando (03/12/2026)

1. **Consentimento (D1, D2):** padrão `true` em `email_consent` e `whatsapp_consent`, origem
   padrão "aviso no checkout (regra de 03/12/2026)"; o gatilho do botão da conta liga e desliga os
   dois canais; a conta mostra o botão ligado quando a preferência não existe; o checkout troca a
   caixa pela linha de aviso e o texto do telefone cita o WhatsApp; Política de Privacidade v4.
2. **Catálogo mínimo:** tabela `whatsapp_template` sincronizada com a Meta (só leitura nesta fase),
   pela Edge `whatsapp-templates` (ação `sincronizar`) e por pg_cron a cada 15 minutos.
3. **Envio:** o nó de WhatsApp guarda `template` (nome), `language` e o mapa de variáveis
   (`header_params`, `params` do corpo, `button_params`); o envio monta cabeçalho, corpo e botão,
   usa o idioma do template e guarda o `wamid` devolvido pela Meta em `marketing_message.provider_id`.
4. **Marcações novas:** `{{estacionamento}}` (a marca do parceiro da campanha), `{{unidade}}`
   (nome da unidade) e `{{link_estacionamento}}` (página da unidade no site), vindas do contexto da
   campanha, como o card do e-mail.
5. **Prontidão do fluxo:** o template precisa existir no catálogo e estar aprovado, e todas as
   variáveis dele precisam estar preenchidas. Senão, a campanha não executa (bloqueio com motivo).
6. **Custo por categoria:** marketing US$ 0,0625, utilidade US$ 0,0068, autenticação US$ 0,0068
   (Brasil, desde 01/10/2026), pela categoria do catálogo. Simulação, envio e gasto usam a mesma
   conta.
7. **Teste:** `marketing_send_test` aceita WhatsApp, para a lista fechada de telefones, com os
   dados de uma pessoa real do público nas variáveis.
8. **Editor da tela:** o nó de WhatsApp escolhe o template num seletor (só aprovados), mostra a
   categoria e o custo, pede o valor de cada variável e mostra a prévia da mensagem.
9. **Ferramentas:** `marketing_list_whatsapp_templates` e `marketing_sync_whatsapp_templates`.
10. **Campanhas:** o passo de WhatsApp entra logo depois do gatilho nas duas campanhas de abandono,
    depois do envio de teste aprovado.

### Fase 1: gestão de templates pelo Hub

- **Criar:** `POST /{waba}/message_templates` com nome (minúsculas e `_`), idioma, categoria pedida,
  componentes (cabeçalho de texto, corpo, rodapé, até 10 botões: URL, resposta rápida, telefone) e
  exemplos. Templates criados no Hub usam **variável nomeada** (`parameter_format: "NAMED"`, como
  `{{nome}}`), para o mapa de variáveis sair pronto; o envio manda `parameter_name` em cada valor.
  Ao duplicar um template antigo, `{{1}}` vira nome de marcação (`{{nome}}` no cabeçalho, link vira
  `{{link_estacionamento}}`, nome de parceiro vira `{{estacionamento}}`). Validação antes de mandar: nome, tamanhos (corpo
  até 1.024 caracteres, cabeçalho e rodapé até 60), variáveis com exemplo, variável que não começa
  nem termina o corpo. Recusa da Meta volta em português para quem pediu.
- **Duplicar:** copia os componentes para um rascunho com nome novo (`_v2`), editável.
- **Editar:** só rascunho. Template já enviado à Meta fica só leitura no Hub; para mudar (inclusive
  o recusado), duplica como `_v2`, corrige e manda. Decidido em 03/12/2026 para não depender das
  regras de edição da Meta (uma por dia e dez por mês em aprovado, categoria travada).
- **Excluir:** `DELETE /{waba}/message_templates?name=...&hsm_id=...`. Recusa se uma campanha ativa
  usa o template. No assistente vira proposta (D6).
- **Rascunho local:** template que ainda não foi mandado fica em `whatsapp_template` com status
  `rascunho`, para o agente montar, mostrar a prévia e só então mandar.
- **Histórico:** `whatsapp_template_event` guarda cada mudança de status, categoria e qualidade
  vista na sincronização (de quando para quando), para a tela contar a história do template.
- **Saúde do número:** qualidade, nome aprovado e vazão, lidos da Meta na sincronização.
- **Saída pelo WhatsApp:** a Mia reconhece "parar", "sair" e afins (e o botão "Parar de receber"),
  chama a tool `marketing_whatsapp_opt_out` com o telefone da própria conversa (vem do canal, nunca
  do modelo) e confirma para a pessoa. O Hub bloqueia **por telefone** (DDD e os 8 últimos dígitos,
  porque a Meta às vezes manda o número sem o 9): suprime o WhatsApp de todo contato com aquele
  número e um gatilho tira o WhatsApp de contato criado depois. Escopo de plataforma
  `marketing:optout`, só na chave da Mia (e na da automação); o assistente da Automação não recebe
  a tool. Com o consentimento padrão (D2), é o que protege a qualidade do número.
- **Tela** `/manager/marketing/whatsapp`: lista (nome, idioma, status, categoria pedida e da Meta,
  qualidade, campanhas que usam, última mudança), filtros, detalhe com prévia em balão de WhatsApp e
  histórico, e as ações criar, duplicar, editar, excluir e sincronizar. Cartão da saúde do número.
- **Ferramentas:** `marketing_get_whatsapp_template` (com a prévia, a história e as campanhas),
  `marketing_save_whatsapp_template` (rascunho), `marketing_submit_whatsapp_template`,
  `marketing_duplicate_whatsapp_template`, `marketing_delete_whatsapp_template` (no assistente vira
  cartão, e o cartão não oferece Confirmar se uma campanha ativa usa o template),
  `marketing_get_whatsapp_health` e `marketing_whatsapp_opt_out` (só a Mia).
- **Persona:** ao montar campanha com WhatsApp, procura template aprovado que sirva; se não houver,
  cria (categoria honesta: oferta e cupom são marketing; aviso de reserva começada é utilidade),
  manda para aprovação, avisa que a Meta leva de minutos a 24 horas e salva a campanha com o
  template, que só executa depois de aprovado.

**Validado em produção (03/12/2026):** o agente duplicou o `cart_tracking2` (as variáveis viraram
`{{nome}}`, `{{estacionamento}}` e `{{link_estacionamento}}`), apagou o rascunho e criou e mandou o
`movepark_abandono_v1`, pedido como utilidade e com o botão "Parar de receber". A Meta aprovou em
minutos e **reclassificou como marketing**; a sincronização gravou as duas mudanças na história.
Aprendizado: em utilidade, sem o botão de saída (o `cart_tracking2`, sem botão, segue utilidade). As
campanhas de abandono continuam no `cart_tracking2`, que custa cerca de R$ 0,04.

### Fase 2: entrega e custo real

- O beast-bots repassa os avisos de status também ao Hub (o `repasseDeStatus` virou lista de
  destinos: CRM do white-label e Hub), com a assinatura da Meta conferida lá, e repassa ao Hub os
  eventos da conta (`message_template_status_update`, `template_category_update`,
  `message_template_quality_update`, `phone_number_quality_update`), que chegam pela WABA e não pelo
  número (`repasseDeEventosDaConta` do tenant movepark-hub).
- Edge `whatsapp-events` no Hub (sem JWT, porta por token próprio `WHATSAPP_EVENTS_TOKEN`, o mesmo
  valor do segredo `MOVEPARK_HUB_WHATSAPP_EVENTS_TOKEN` do Worker): `marketing_whatsapp_status_apply`
  acha a mensagem pelo `wamid` e grava entregue, lida e falhou (com o código da Meta), mais
  `pricing.billable` e `pricing.category`. O custo gravado passa a ser o cobrado: falha e mensagem
  não cobrada (janela de atendimento aberta) ficam com zero, e a categoria cobrada substitui a
  estimada. Aviso atrasado nunca volta o status para trás.
- Evento de template atualiza o catálogo e a história na hora (`via: webhook`, autor "Meta"). Ele e
  a sincronização só gravam e avisam o que mudou de verdade, então a mesma mudança não chega duas
  vezes.
- Aviso por e-mail à equipe (`team_daily_digest_recipients`) quando um template é aprovado,
  recusado, pausado, desativado ou reclassificado, quando a qualidade dele cai para amarela ou
  vermelha, e quando o número é sinalizado ou tem o limite rebaixado (`tplWhatsAppMudancas`).
- Entrega e leitura por campanha: `marketing_campaign_cost` devolve `whatsapp_entregues`,
  `whatsapp_lidas` e `whatsapp_falharam_na_meta` (aparece no gasto do `marketing_get_campaign` e na
  aba Mensagens da campanha, com o estado Entregue ou Lida de cada WhatsApp).

## 5. Banco

- `whatsapp_template` (fase 0, ampliada na 1): `id`, `meta_id`, `name`, `language`, `status`
  (o da Meta, mais `rascunho`), `category` (a da Meta), `requested_category`, `previous_category`,
  `sub_category`, `quality_score`, `rejected_reason`, `components` (jsonb), `parameter_format`,
  `variables` (jsonb derivado: lista de `{ onde, chave, exemplo }`), `origin` (`meta` ou `hub`),
  `created_by`, `submitted_at`, `last_synced_at`, `created_at`, `updated_at`, `deleted_at`. Único
  por `(name, language)`. RLS: leitura para `marketing_can_manage()`; escrita só pelas Edges.
- `whatsapp_template_event` (fase 1): `template_id`, `kind` (`status`, `category`, `quality`),
  `de`, `para`, `motivo`, `visto_em`, `via` (`sync` ou `webhook`).
- `marketing_message.provider_id` (o `wamid`), e na fase 2 `delivered_at`, `read_at`,
  `billable`, `pricing_category`.
- `app_setting`: `whatsapp_waba_id`, `marketing_test_phones` (só pela tela).
  `marketing_cost_basis` ganha `whatsapp_autenticacao_usd`.

## 6. Edge

- `_shared/whatsapp-meta.ts`: cliente da Graph API (listar, criar, editar, apagar, saúde do
  número) com o token e a versão das Edges. Erro da Meta vira mensagem em português com o código.
- `_shared/whatsapp.ts`: `sendWhatsAppTemplate` ganha `headerParams`, `buttonParams` por índice,
  `language` por chamada e devolve o `wamid`.
- Edge `marketing-run` (JWT do hub_admin), ação `whatsapp_templates` (`{ sincronizar?, status? }`):
  o catálogo, com a leitura da Meta antes quando pedido. A rotina de campanhas (pg_cron a cada 15
  minutos) sincroniza antes de rodar as campanhas, mesmo com a chave geral desligada. Na fase 1 a
  gestão (`salvar`, `enviar`, `duplicar`, `excluir`, `saude`) entra na mesma Edge.
- O registro das ferramentas de marketing (`_shared/marketing/tools.ts` e `handlers.ts`) chama o
  mesmo código, então tela e agente usam o mesmo caminho.

## 7. Testes

| Camada | O que cobre |
|---|---|
| Deno | Componentes do envio (cabeçalho, corpo, botão, idioma), `wamid` gravado, custo por categoria, prontidão (template ausente, não aprovado, variável vazia), sincronização (upsert, mudança de categoria), teste só para a lista fechada, marcações novas |
| pgTAP | Padrão de consentimento novo, botão da conta liga e desliga os dois canais, RLS do catálogo, telefones de teste só pela tela |
| Vitest | Seletor de template e mapa de variáveis do nó, prévia, linha de aviso do checkout, botão da conta |
| Evals | O agente escolhe template aprovado, cria quando falta, nunca exclui sem cartão |

## 8. Fora do escopo

Template com mídia no cabeçalho (imagem, vídeo, documento), carrossel, fluxos (WhatsApp Flows),
Marketing Messages Lite API, mais de um número ou WABA, e mexer no CRM do white-label (só o
repasse do beast-bots muda).
