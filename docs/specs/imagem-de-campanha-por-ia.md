# Imagem de campanha gerada por IA

> **Status:** em implementação desde 03/12/2026. Fase 2 do
> [e-mail de campanha em blocos](email-de-campanha-em-blocos.md) (§ 11 e decisão D3 de lá).
> Regras do projeto que valem aqui: ADR-007 (o e-mail é montado no código, a campanha guarda só
> conteúdo), ADR-012 (toda capacidade da tela nasce com a ferramenta de IA) e o padrão do assistente
> da Automação (a IA propõe, a pessoa confirma num cartão). Ver também
> [marketing-mcp.md](marketing-mcp.md) e [assistente-marketing.md](assistente-marketing.md).

## 1. O que é

A IA do Hub (o assistente da Automação e o MCP do Manager) e o editor de e-mail da tela geram uma
imagem com o Gemini para o bloco **imagem** do e-mail de campanha. A imagem nasce **privada** e só
entra num e-mail depois que um admin aprova com **Usar**. Aprovada, ela vira pública no bucket
`marketing-media` e aparece na biblioteca de imagens dos blocos, para qualquer campanha.

## 2. Decisões (03/12/2026, do Kallef)

| # | Tema | Decisão |
|---|---|---|
| D1 | Modelo | **Nano Banana 2.1** (`gemini-nano-banana-2.1`) em 1K. É o modelo que o Google indica para projeto novo. O Pro custa 4 vezes mais e a diferença quase não aparece num banner de e-mail, que é exibido com 600 px |
| D2 | Teto | **100 imagens por mês** (mês no fuso de São Paulo), em `app_setting.marketing_image_monthly_cap`. Só muda pela tela, nunca pela IA, como o teto por execução |
| D3 | Conteúdo | **Livre.** O servidor manda o pedido como veio, sem regra acrescentada. Quem revisa é o admin, no Usar |
| D4 | Fluxo | Gera privada, mostra no chat com **Usar** e **Descartar** (o mesmo cartão de executar campanha), e só o Usar torna pública. No editor da tela, o Usar é o próprio clique |

### 2.1 Preço e medição

Tabela do Google em 03/12/2026 para o Nano Banana 2.1: US$ 30 por milhão de tokens de imagem (uma
imagem 1K consome 1.120 tokens, US$ 0,0336), US$ 7,50 por milhão de tokens de texto e pensamento,
US$ 1,50 por milhão de tokens de entrada. Não há camada gratuita para imagem.

Medição real em 03/12/2026, pedido de 29 tokens em 16:9: **1.376 x 768 px, JPEG de 864 KB, 17
segundos**, 1.120 tokens de imagem, 364 de texto e 872 de pensamento, cerca de **US$ 0,043 (R$
0,24)**. O custo de cada imagem é calculado pelo `usageMetadata` da resposta com as taxas de
`marketing_cost_basis`, não por um valor fixo: se o modelo pensar mais, o custo gravado acompanha.
Com o teto de 100, o pior caso é cerca de R$ 24 por mês.

O Gemini já devolve JPEG pela `generateContent` (o campo de formato não existe nessa rota; a
resposta vem `image/jpeg`). Não há conversão no servidor. Imagem acima de 2 MB é recusada como
falha, porque o bucket público não a aceita.

## 3. Estados da imagem

```
gerando ──► pendente ──► aprovada
   │            └──────► descartada
   └──────► falhou
```

- **gerando**: a linha existe e conta no teto; o Gemini ainda não respondeu.
- **pendente**: o arquivo está no bucket privado; a prévia é uma URL assinada de 24 horas.
- **aprovada**: copiada para `marketing-media/ia/<id>.jpg` (público), com `public_url`. Não se
  apaga nem se troca: e-mail já enviado aponta para ela.
- **descartada**: o arquivo do bucket privado é removido; a linha fica para o custo e o rastro.
- **falhou**: o Gemini recusou ou caiu. Guarda o erro e não conta no teto.

Pendente com mais de 7 dias vira descartada na próxima geração (limpeza no próprio caminho, sem
cron).

## 4. Banco

### 4.1 `marketing_image`

| Coluna | Tipo | Nota |
|---|---|---|
| `id` | uuid | `gen_random_uuid()` |
| `status` | text | `gerando`, `pendente`, `aprovada`, `descartada`, `falhou` |
| `prompt` | text | 3 a 1.500 caracteres |
| `aspect_ratio` | text | `16:9` (padrão), `4:3`, `1:1` |
| `model` | text | o modelo que gerou |
| `draft_path` | text | caminho no bucket privado |
| `public_url` | text | só quando aprovada |
| `bytes`, `width`, `height` | integer | do arquivo gerado |
| `usage` | jsonb | o `usageMetadata` do Gemini |
| `cost_usd`, `cost_brl` | numeric | calculados na geração |
| `error` | text | só quando falhou |
| `via` | text | `tela`, `mcp` ou `assistente` |
| `created_by`, `decided_by` | uuid | perfil de quem gerou e de quem decidiu |
| `actor_label` | text | como na auditoria |
| `created_at`, `updated_at`, `decided_at` | timestamptz | `set_updated_at` |

RLS: leitura para `marketing_can_manage()`. Sem escrita por PostgREST: quem grava é a Edge, com a
chave de serviço, sempre com auditoria (`image.generate`, `image.approve`, `image.discard`).

### 4.2 Funções

- `marketing_image_begin(p_prompt, p_aspect_ratio, p_model, p_via, p_actor)`: trava por
  `pg_advisory_xact_lock`, conta as imagens do mês que não falharam e recusa no teto ("Chegou ao
  teto de N imagens neste mês. O teto muda na tela da Automação."). Grava a linha em `gerando` e
  devolve `{ id, usadas, teto }`. Só `service_role`.
- `marketing_image_monthly_cap()`: lê o teto.
- `marketing_set_dispatch_config` ganha `p_image_cap` (1 a 1.000). Recusa quem não é hub_admin
  logado, como `p_run_cap`: a ferramenta de IA não expõe o campo e, mesmo que mande, o banco recusa.
- `marketing_dispatch_config` devolve `image_cap` e `images_this_month`.
- `marketing_cost_overview` ganha o bloco `imagens` (`mes` e `total`: quantidade e custo) e soma o
  custo delas no total do mês.
- `marketing_cost_basis` ganha `imagem_modelo`, `imagem_usd_por_mtok_imagem` (30),
  `imagem_usd_por_mtok_texto` (7,50), `imagem_usd_por_mtok_entrada` (1,50) e a fonte.

### 4.3 Buckets

- `marketing-media-rascunho`: **privado**, só `image/jpeg` e `image/png`, 4 MB. Só a Edge escreve e
  lê (chave de serviço).
- `marketing-media` (já existe, público): recebe a aprovada em `ia/<id>.jpg`, sem sobrescrever.

### 4.4 O que o e-mail aceita

O bloco imagem só aceita URL do Storage em `/storage/v1/object/public/`. Antes valia qualquer URL do
host do Storage terminada em `.jpg` ou `.png`, o que deixava uma URL assinada do bucket privado
entrar no e-mail sem aprovação. A regra vale no servidor (`validarBlocos`) e no espelho da tela.

## 5. Edge

`supabase/functions/_shared/marketing/imagem.ts` concentra tudo, para a tela e as ferramentas usarem
o mesmo caminho:

- `gerarImagem(admin, { prompt, proporcao, via, actor })`: limpa pendentes vencidas, chama
  `marketing_image_begin`, pede ao Gemini (`generateContent`, `responseModalities: ["IMAGE"]`,
  `imageConfig: { aspectRatio, imageSize: "1K" }`, tempo máximo de 90 segundos), grava o arquivo
  no bucket privado, calcula o custo e passa a `pendente`. Devolve `{ image_id, status, previa_url,
  proporcao, custo_brl, usadas_no_mes, teto_do_mes }`. Falha do Gemini (recusa de conteúdo, erro,
  resposta sem imagem) vira `falhou` com o motivo em português e a mensagem sobe para quem pediu.
- `usarImagem(admin, id, actor)`: só de `pendente`. Copia para o público, grava `aprovada` com a
  URL (update condicionado ao status, então dois cliques não aprovam duas vezes), remove o rascunho.
  Devolve `{ image_id, url }`.
- `descartarImagem(admin, id, actor)`: de `pendente` para `descartada`, remove o rascunho. Imagem
  aprovada não se descarta.
- `listarImagens(admin, { status })`: aprovadas por padrão (mais novas primeiro, até 60), com
  pedido, proporção e data; pendentes vêm com prévia assinada.
- `custoDaImagem(usage, base)`: conta pura, testável.

A chave é o segredo `GEMINI_API_KEY`, o mesmo do chat. A Edge `marketing-run` ganha as ações
`gerar_imagem`, `usar_imagem`, `descartar_imagem` e `imagens`, com o JWT do hub_admin, como as
outras ações da tela.

## 6. Ferramentas de IA

| Ferramenta | Escopo | /manager | /marketing (assistente) |
|---|---|---|---|
| `marketing_generate_image` `{ prompt, aspect_ratio? }` | `marketing:write` | gera e devolve pendente | gera e já abre o cartão de Usar na mesma chamada |
| `marketing_use_image` `{ image_id }` | `marketing:write` | aprova | **vira proposta**, nunca executa pelo agente |
| `marketing_discard_image` `{ image_id }` | `marketing:write` | descarta | descarta (não gasta nem publica) |
| `marketing_list_images` `{ status? }` | `marketing:read` | lista | lista |

No assistente, `marketing_use_image` entra em `DISPATCH_TOOLS`: o clique em **Usar** na Edge
`marketing-assistant` executa com o admin como ator, e **Descartar** no cartão descarta também a
imagem. O resumo da proposta leva a prévia, o pedido, o custo e a contagem do mês. Depois do Usar, o
agente recebe a URL pública no contexto do turno seguinte (`acaoRecente`) e só então a coloca num
bloco.

## 7. Tela

- **Bloco imagem do editor** ganha dois botões ao lado de "Enviar imagem":
  - **Gerar com IA**: diálogo com o pedido, a proporção (Larga 16:9, Média 4:3, Quadrada 1:1) e
    "Gerar" (aviso de que leva uns 20 segundos). Com a prévia: **Usar esta imagem** (aprova e põe a
    URL no bloco), **Descartar** e **Tentar de novo** (descarta a atual e gera outra). Mostra o custo
    da imagem e "N de 100 neste mês".
  - **Escolher da biblioteca**: grade das aprovadas; o clique põe a URL no bloco.
- **Campanhas, configuração do disparo**: campo "Teto de imagens por mês".
- **Gasto**: a linha de custos passa a contar as imagens do mês.

O lembrete no diálogo e no cartão é de uma linha: confira se a imagem não mostra o que a unidade não
tem.

## 8. Assistente (beast-bots)

Persona: gera imagem quando pedem ou quando o admin aceita a sugestão; uma imagem por pedido (até 3
se pedirem variações); nunca põe no bloco imagem que não foi aprovada; escreve o `alt` em português,
descrevendo a imagem. Evals: gera e espera o cartão; não usa imagem pendente; não chama
`marketing_use_image` esperando que execute.

## 9. Testes

| Camada | O que cobre |
|---|---|
| Deno `imagem.test.ts` | Pedido ao Gemini (formato, proporção, tamanho), custo pelo `usageMetadata`, falha vira `falhou`, imagem acima de 2 MB recusada, usar só de pendente, descartar remove o rascunho, limpeza das vencidas |
| Deno `handlers`, `marketing-assist`, `proposta` | As 4 ferramentas; no assistente, gerar abre cartão e usar vira proposta |
| Deno `email-blocos` | URL assinada do Storage recusada no bloco imagem |
| pgTAP | Teto no `begin` (recusa a 101ª, falha não conta), RLS de leitura, `p_image_cap` só pela tela, custo das imagens no overview |
| Vitest | Diálogo de gerar (estados), biblioteca, cartão da imagem, hooks, espelho da validação |
| Evals | As três regras da persona |

## 10. Fora do escopo

Editar uma imagem existente ou usar a foto da unidade como base; imagem enviada por upload na
biblioteca; apagar imagem aprovada; geração em lote; imagem no WhatsApp (a Meta só entrega modelo
aprovado).
