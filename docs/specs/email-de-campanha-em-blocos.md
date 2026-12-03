# E-mail de campanha em blocos, com modelos e prévia (E3.1, 02/12/2026)

Status: **fase 1 no ar em 02/12/2026.** Montador `_shared/marketing/email-blocos.ts`, contexto
`_shared/marketing/email-dados.ts`, migration `20261211120000_marketing_email_model.sql` (modelos,
bucket `marketing-media`, três modelos prontos), Edge `marketing-run` com `previa` e `upload`, tools
`marketing_list_email_models`, `marketing_preview_email` e `marketing_save_email_model`, editor
`src/features/marketing/EditorDeEmail.tsx`, página `/manager/marketing/modelos` (cenário Windup
`manager-marketing-modelos`) e o agente no beast-bots (PR #16). As duas campanhas de abandono saem em
blocos desde 02/12. A fase 2 (imagem gerada por IA) ganha spec própria.

Diferença do desenho: o carimbo da migration é `20261211120000` (o `...110000` foi usado por outra
frente). No modelo solto, sem campanha, o card do estacionamento não aparece na prévia, porque ainda
não há unidade; na campanha ele sai com a foto e o logo.

Relacionadas: [marketing-automation.md](./marketing-automation.md) (motor, travas, simulação),
[marketing-mcp.md](./marketing-mcp.md) (tools), [assistente-marketing.md](./assistente-marketing.md)
(chat), [logo-do-estacionamento.md](./logo-do-estacionamento.md) (logo do parceiro e foto de e-mail).

## 1. Por que

A primeira campanha de verdade (recuperação de abandono da Pare Seguro, 02/12/2026) saiu com o e-mail
montado por `wrapEmail` em `_shared/marketing/run.ts`: uma faixa violeta com a palavra "Movepark", o
HTML que alguém digitou num campo de texto e um rodapé. O Kallef achou feio e pediu três coisas:
modelos melhores, poder criar modelo próprio e a IA montando o e-mail, com prévia no chat, botões,
links e imagens.

Hoje o nó de e-mail do fluxo guarda `subject` e `body` (HTML livre). O editor é uma caixa de texto, a
IA escreve HTML, e nada impede um e-mail que quebra no Outlook.

## 2. Decisões (Kallef, 02/12/2026)

| # | Decisão | Escolha |
|---|---|---|
| D1 | Entrega | **Duas fases.** Fase 1: blocos, layout de marca, editor com prévia, página de modelos, IA montando e mostrando no chat, fotos da unidade e upload. Fase 2: a IA gera imagens |
| D2 | Onde mora o modelo reutilizável | **Banco**, com a ADR-007 ajustada: ela vale para layout e e-mail transacional, não para copy de campanha |
| D3 | Imagem gerada (fase 2) | **Gemini**, e a imagem só entra no e-mail depois do ok do admin |
| D4 | Campanhas de abandono no ar | **Seguem rodando** com o e-mail atual e são convertidas para blocos quando a fase 1 entrar |
| D5 | Como o e-mail é montado | **Blocos próprios**, com um montador só, no servidor. Descartados: MJML (dependência pesada no Deno, a IA seguiria escrevendo marcação) e HTML livre numa casca melhor (editor continua caixa de texto, quebra no Outlook) |

### Ajuste da ADR-007

A ADR-007 continua valendo para o que ela protege: **layout, casca e HTML de cada bloco moram no
código** (`_shared/email.ts` e `_shared/marketing/email-blocos.ts`), revisados em PR e testados. O que
passa a morar no banco é o **conteúdo** de campanha: quais blocos, em que ordem, com que texto e
imagem. É dado, como um post de blog ou o corpo de campanha que já estava em
`marketing_campaign.canvas`. Ninguém edita HTML pelo banco.

## 3. O e-mail em blocos

O nó `email` do fluxo passa a ter:

```json
{
  "subject": "{{nome}}, sua vaga ficou para trás",
  "preheader": "A reserva expirou antes do pagamento. Ainda dá tempo.",
  "blocks": [
    { "type": "estacionamento" },
    { "type": "titulo", "texto": "Sua vaga ainda está aqui" },
    { "type": "texto", "texto": "Oi {{nome}}, a reserva expirou antes do pagamento. Em poucos minutos você garante a vaga de novo." },
    { "type": "botao", "rotulo": "Garantir minha vaga", "link": "https://movepark.co/estacionamentos/aeroporto-guarulhos/pare-seguro" }
  ]
}
```

`preheader` é a linha cinza que aparece ao lado do assunto na caixa de entrada. Sem ele, o montador
usa o começo do primeiro texto.

### 3.1 Blocos da fase 1

| Bloco | Campos | Regra |
|---|---|---|
| `imagem` | `url`, `alt`, `link?` | `url` https, de um host permitido (§ 3.3), JPG ou PNG. `alt` obrigatório |
| `titulo` | `texto` | Uma linha de destaque. Aceita marcações |
| `texto` | `texto` | Parágrafos separados por linha em branco. Aceita `**negrito**`, `*itálico*`, `[rótulo](https://...)` e as marcações. Nada de HTML: tudo é escapado antes |
| `botao` | `rotulo`, `link`, `estilo` (`cheio` ou `contorno`) | `link` https |
| `cupom` | `codigo`, `descricao?` | O código precisa existir e estar ativo (`coupon`), conferido ao salvar e na prontidão |
| `estacionamento` | `location_id?` | Card com foto, nome, aeroporto e botão "Ver o estacionamento". Sem `location_id`, usa a unidade da campanha (a primeira de `location_ids`). Fato da unidade, então não esbarra na ADR-009. Sem preço na fase 1 |
| `divisor` | nenhum | Linha fina |

As marcações são as de hoje (`{{nome}}`, `{{reservas}}`, `{{ticket_medio}}`, `{{total_gasto}}`,
`{{dias_sem_comprar}}`, `{{carro}}`), resolvidas por `renderMergeTags` com o documento da unidade da
campanha, e com a mesma limpeza de marcação vazia.

### 3.2 Validação

`validarBlocos(blocos)` em `_shared/marketing/email-blocos.ts` devolve a lista de problemas com
mensagem para gente ("O botão 2 está sem link."). Entra em `validateCanvas`, então bloco inválido vira
problema de prontidão: a campanha não executa, o cartão do assistente sai bloqueado e o teste de mesa
mostra o motivo. O espelho da tela (`src/features/marketing/canvas.logic.ts`) repete a regra para o erro
aparecer antes de salvar, como já acontece com o fluxo. Tetos: até 20 blocos por e-mail, texto de até
2.000 caracteres por bloco, assunto até 120.

### 3.3 Imagens

- **Foto da unidade:** a versão de e-mail que os e-mails de reserva já usam, JPG de 560px em
  `/Estacionamentos/<marca>/email/<arquivo>.jpg` (`emailPhotoUrl` em `_shared/voucher/fields.ts`,
  gerada por `scripts/fotos-email.sh`). AVIF e WebP não abrem no Outlook, por isso o e-mail nunca usa a
  foto do site direto. A escolha de foto lista só as que têm versão de e-mail.
- **Upload:** bucket público novo `marketing-media`, escrita só de `hub_admin` (e do service_role), JPG
  e PNG, até 2 MB. Público porque cliente de e-mail não manda credencial.
- **Hosts permitidos em `imagem.url`:** `movepark.co` e o Storage público do projeto
  (`.../storage/v1/object/public/marketing-media/...`). Outro host é recusado na validação: evita pixel
  de rastreio de terceiro e imagem que some.

## 4. O montador

`renderizarEmailDeCampanha({ assunto, preheader, blocos, doc, parceiro, unidade, descadastroUrl })` em
`_shared/marketing/email-blocos.ts` devolve `{ subject, html }`.

- **Mesma marca dos transacionais.** `BRAND`, `FONT`, o botão e a estrutura em tabela saem de
  `_shared/email.ts` (exportados ou movidos para um `layout.ts` comum, sem duplicar a paleta).
- **Topo e rodapé pela regra de 23/11/2026** (logo-do-estacionamento.md): o e-mail abre com o logo do
  estacionamento da campanha e a Movepark desce para o rodapé. O logo sai como nos e-mails de reserva:
  `location.logo_url` da primeira unidade da campanha, senão `company.logo_url`, lidos por
  `LOCATION_BRAND_SELECT` e `locationBrand` (`_shared/voucher/fields.ts`); sem logo, o nome da empresa em texto. Funciona porque toda campanha é de uma empresa só (marketing-automation.md § 7.5).
- **Rodapé de campanha:** "Você recebeu porque aceitou receber ofertas da Movepark", link de
  descadastro, links de ajuda e privacidade e a razão social. Os cabeçalhos de descadastro de um clique
  continuam (§ 7.4 da automação).
- **Escape:** texto do bloco e valor de marcação são escapados; o único HTML que sai é o que o
  montador escreve.
- **Um montador para tudo:** o envio (`runCampaign`), o envio de teste, o teste de mesa, a prévia da
  tela e a prévia do chat chamam esta função. O que se vê é o que sai.
- **HTML antigo:** nó sem `blocks` e com `body` sai na casca nova, com o `body` como miolo (escapado
  como hoje). Nenhuma campanha para de funcionar.

## 5. Modelos salvos

Tabela `marketing_email_model`: `id`, `name`, `description`, `subject`, `preheader`, `blocks jsonb`,
`created_by`, `created_at`, `updated_at`, `deleted_at`. RLS: leitura e escrita só por
`marketing_can_manage()`; gravação por RPC `SECURITY DEFINER` com auditoria (`marketing_audit_write`),
no padrão de `marketing_save_campaign`. Blocos validados no TS antes de gravar (tool e Edge) e com teto
de tamanho no banco.

- **Usar um modelo copia** assunto, pré-texto e blocos para o nó da campanha. Editar o modelo depois não
  muda campanha nenhuma, nem a que está rodando.
- **Nascem três modelos:** Abandono, Segunda compra e Feriado, com copy revisada pela skill
  `revisar-texto`.

## 6. Tela

### 6.1 Editor do nó de e-mail

Ao abrir um nó de e-mail, o painel lateral do fluxo vira um editor largo:

- **Esquerda:** assunto, pré-texto, "Começar de um modelo" e a lista de blocos (adicionar, remover,
  subir, descer, editar os campos). Foto da unidade escolhida de uma grade; upload de JPG ou PNG.
- **Direita:** prévia em tamanho real, alternando entre computador e celular, com os dados de uma pessoa
  real do estacionamento da campanha. Vem do servidor (Edge `marketing-run`, `acao: "previa"`, só
  `hub_admin`), meio segundo depois de parar de digitar.
- **Ações:** "Salvar como modelo" e "Enviar teste" (a lista interna de § 7.7 da automação).

### 6.2 Página Modelos

`/manager/marketing/modelos`, item novo no menu da Automação. Lista os modelos e abre o mesmo editor
para criar, editar, duplicar e apagar.

## 7. IA

Tools novas no registro `_shared/marketing/tools.ts` (superfícies `/manager` e `/marketing`):

| Tool | Escopo | O que faz |
|---|---|---|
| `marketing_list_email_models` | `marketing:read` | Modelos com nome, descrição e blocos |
| `marketing_preview_email` | `marketing:read` | Blocos (ou `campaign_id` + `node_id`) para `{ subject, html }` pronto, com uma pessoa real do estacionamento. A tela do assistente desenha o HTML na moldura isolada de `PreviaDaMensagem` |
| `marketing_save_email_model` | `marketing:write` | Cria ou edita um modelo; recusa bloco inválido |

`marketing_save_campaign` passa a aceitar `blocks` e `preheader` no nó de e-mail, e
`marketing_render_message` devolve o HTML completo.

Persona do agente (beast-bots): escreve blocos, nunca HTML; mostra a prévia antes de salvar; usa o card
e a foto do estacionamento da campanha; segue a voz da marca, sem travessão. As regras de 02/12 (uma
empresa por campanha, teste de mesa antes de propor, teste só para endereço interno, custo do teste de
mesa) continuam.

## 8. Campanhas que já rodam

Quando a fase 1 entrar, as duas campanhas de abandono (Pare Seguro `4c6b199b`, Abbapark `dbe7703f`)
trocam o `body` por blocos, com teste de mesa e envio de teste antes. Decisão D4: elas não param até lá.

## 9. Segurança

- Bloco nunca carrega HTML; o montador escapa tudo que vem de pessoa ou de contato.
- Link e imagem só `https`; imagem só de host permitido (§ 3.3).
- `marketing-media` aceita escrita só de `hub_admin` e service_role, com tipo e tamanho limitados.
- A prévia por Edge exige `hub_admin`; pela tool, o escopo de leitura.
- A prévia na tela e no chat roda numa moldura sem script (`sandbox` vazio), como hoje.

## 10. Testes

| Camada | O que cobre |
|---|---|
| Deno (`email-blocos.test.ts`) | Cada bloco renderiza; escape de texto e de marcação; link e imagem fora da regra recusados; markdown mínimo; HTML antigo na casca nova; logo do parceiro no topo e Movepark no rodapé |
| Deno (`handlers`, `run`) | `marketing_preview_email`, `marketing_save_email_model`, envio usando o montador |
| pgTAP | RLS e auditoria de `marketing_email_model`; políticas do bucket `marketing-media` |
| Vitest | Lógica do editor (adicionar, mover, validar), hooks de modelo e prévia |
| Windup | Página Modelos |
| Evals do agente | Monta em blocos, mostra a prévia antes de salvar, nunca escreve HTML |

## 11. Fase 2: imagem gerada (fora desta entrega)

A IA gera a imagem com o Gemini, mostra no chat com "Usar" e "Descartar", e só a imagem aprovada vai
para `marketing-media` e aparece para escolha nos blocos. Antes de ligar: confirmar o preço por imagem
e o modelo, e escrever a spec própria.

## 12. Fora do escopo

Arrastar e soltar livre (o editor é por lista de blocos), WhatsApp em blocos (a Meta só entrega modelo
aprovado), preço no card do estacionamento, teste A/B de assunto.
