# Canais de aquisição no dashboard do Manager

> **Status:** implementado em 08/12/2026 (migration `20261211440100_canal_de_aquisicao.sql`).
> **Origem:** atividade [Dashboard unificado: ocupação, ROI e dados de mercado](https://app.clickup.com/3010186/t/17tn9ea5f8u),
> reduzida por decisão do Kallef em 08/12/2026 a **uma pergunta**: de onde vêm as vendas, por canal,
> na visão da rede e na visão de uma unidade. ROI, ocupação de mercado e dado externo ficaram fora.
> **Relacionados:** [comissao-por-origem.md](./comissao-por-origem.md) (a comissão, que **não** usa
> esta regra), [reservas-unificadas-hub-wl.md](./reservas-unificadas-hub-wl.md) (Hub + white-label
> na mesma régua), [mcp.md](./mcp.md) § 4 (tool `get_acquisition_channels`).

## 1. O problema

O Hub já gravava a origem de cada reserva (`booking.origin`, `utm_*`, `attribution`) e o white-label
grava `wl_booking.utm` (com `click_id_type` e `referrer`), mas ninguém lia isso agrupado. O GA4
responde funil, sessão e ROAS do Google; não responde "quanto a Mia vendeu este mês" nem "quanto
veio do site da Pare Seguro", porque não vê o WhatsApp, só pega 25 de 28 compras e não sabe de
comissão. A quebra por canal tem que ser do Hub: cobertura de 100% das vendas, dinheiro real, RLS.

Antes desta entrega a página `/manager/attribution` mostrava `utm_source` cru, uma linha por grafia
(`google`, `Google`, `com.google.android.googlequicksearchbox`...), o que não é um canal.

## 2. A regra: uma só, no banco

`public.marketing_channel(p_origin, p_utm_source, p_utm_medium, p_referrer, p_click_id_type,
p_company_keys text[])` é **imutável** e devolve a chave do canal. A tela e a tool nunca agrupam
UTM cru: toda leitura passa por ela. A ordem de decisão importa, e é esta:

| # | Canal | Chave | Quando |
|---|---|---|---|
| 1 | Mia (WhatsApp e chat) | `mia` | `origin` em `whatsapp-bot`, `webchat-bot`, `mcp`; ou `utm_source` em `whatsapp-bot`, `webchat-bot`, `chatbot-movepark`, `mia`; ou `utm_medium = bot`. Vence qualquer UTM colado na conversa |
| 2 | CRM e automação | `crm` | meio em `automacao`, `email`, `sms`, `whatsapp`, `crm`, `push`; ou fonte em `abandoned_order`, `abandono_carrinho`, `primeiracompra`, `crm`, `newsletter`. Vem antes dos anúncios: quem fechou a venda foi a régua, mesmo que o `gclid` de origem tenha sobrevivido no UTM |
| 3 | Google Ads | `google_ads` | `click_id_type` em `gclid`, `gbraid`, `wbraid`, `dclid`; ou fonte Google com meio pago; ou `google/cpc` |
| 4 | Meta Ads | `meta_ads` | `click_id_type = fbclid` ou `fbc*`; ou `facebook_ads`, `meta_ads`; ou `fb`/`ig`/`meta` com meio pago |
| 5 | Assistentes de IA | `ia` | `chatgpt`, `perplexity`, `gemini`, `claude`, `copilot` e afins na fonte ou no host do referrer |
| 6 | Site Movepark | `site_movepark` | fonte contém `movepark` ou host `movepark.co` |
| 7 | Site do estacionamento | `site_parceiro` | fonte em `header-site`, `footer-site`, `box-preco-site`, `site` com meio `referral`/`site`/`link`; **ou** o primeiro rótulo da fonte casa com uma chave da empresa (`company.slug`/`company.name`, 4+ caracteres, só letras e dígitos); **ou** o host do referrer casa com a chave **e a fonte não diz nada** (vazia, `direct`, `nao-identificado`). `ig/social` vindo do site do parceiro continua sendo Instagram |
| 8 | Busca orgânica | `busca_organica` | Google, Bing, DuckDuckGo, Yahoo, Ecosia, Google Meu Negócio com meio orgânico/referral/vazio; `com.google.android.*`; host de buscador no referrer |
| 9 | Redes sociais | `social_organico` | Instagram, Facebook, LinkedIn, TikTok, YouTube, X sem meio pago |
| 10 | Direto ou sem origem | `direto` | sem fonte e sem referrer; `direct`, `nao-identificado`, `none` |
| 11 | Outro | `outro` | o resto. Se crescer, vira canal novo |

Meio pago: `cpc`, `ppc`, `paid`, `paid_social`, `paidsocial`, `cpm`, `display`, `rmkt`,
`remarketing`, `retargeting`, `ads`, `adwords`. `marketing_channel_key(text)` normaliza para
minúsculas só com letras e dígitos, então `Google`, `google` e `GOOGLE` são a mesma coisa.
`marketing_channel_label(chave)` é o rótulo em português; a tela tem o mesmo mapa como reserva
(`CHANNEL_LABEL` em `src/features/attribution/channel.logic.ts`) e um teste garante que a lista
fechada é a mesma.

**Por que no banco e não no front:** a tool do MCP e o card leem a mesma função (ADR-012); a regra
muda por migration, com pgTAP de pares reais (`supabase/tests/marketing_channel.test.sql`); e o
white-label e o Hub são classificados pela mesma régua sem duplicar código.

**O que esta regra não faz:** não decide comissão. `resolve_commission` continua com a sua própria
leitura de `utm_sources` e `referrer_domains` por empresa ([comissao-por-origem.md](./comissao-por-origem.md)).
Decisão do Kallef em 08/12/2026: a regra de comissão fica como está.

## 3. A leitura: `marketing_channel_summary`

`public.marketing_channel_summary(p_from, p_to, p_compare_from, p_compare_to, p_location_ids,
p_source)` devolve um jsonb com `totals`, `channels[]` (canal, rótulo, reservas, pagas, receita,
pagas no Hub, pagas no site, pagas e receita do período anterior) e `by_week[]` (semana × canal).

- **Eixo:** a data em que a reserva foi criada (`booking.created_at`; no white-label
  `coalesce(wl_created_at, created_at)`). Aquisição é sobre quando o cliente chegou, não sobre
  quando estaciona, por isso difere do card de receita, que vai por check-in.
- **Venda paga:** Hub em `confirmed`/`checked_in`/`completed` com `total_amount`; white-label em
  `confirmed`, com `paid_total_cents / 100`; pedido marcado `is_duplicate` fica fora de tudo
  (nem reserva nem receita), porque é o mesmo pedido importado duas vezes. A mesma régua de
  `manager_dashboard_overview`. Reserva pendente ou cancelada conta em `bookings`, nunca em receita.
- **Período anterior:** o informado em `p_compare_*` ou, sem ele, o de mesmo tamanho logo antes.
- **Recorte:** `p_location_ids` (vazio = rede) e `p_source` em `hub`, `wl`, `all` (o filtro de
  origem do dashboard). White-label sem `location_id` fica de fora, porque não pertence a unidade.
- **Chaves da empresa** (para o canal `site_parceiro`) saem de `company.slug` e `company.name`
  da unidade da reserva, dentro da própria RPC.
- **Gate:** `is_hub_admin()` na tela ou `service_role` pela tool; o resto recebe `42501`.
  `p_source` inválido ou período invertido recebem `22023`.

## 4. A tela

**Dashboard** (`src/features/dashboard/ChannelsPanel.tsx`, card "De onde vêm as vendas"): aparece
nas duas visões, logo abaixo da receita por dia, com o período, o recorte de unidade e o filtro de
origem da tela. À esquerda, a lista por receita: ícone do canal (marca quando é marca, Phosphor
quando é conceito), receita, barra de participação, vendas pagas (com a quebra Hub/site quando a
origem é "todas") e a variação sobre o período anterior ("novo" quando não havia nada antes). Uma
frase de leitura abre o card e avisa quando 20% ou mais chegou sem origem. À direita, quando há
duas ou mais semanas com venda, barras empilhadas em 100% com a mistura por semana, para ver se a
composição está mudando e não só o total. Canal sem venda paga não aparece.

**Atribuição** (`/manager/attribution`): ganhou a tabela "Por canal de aquisição" (canal, vendas
pagas, Hub, site, receita, participação) acima da de `utm_source`, que segue para quem precisa ver
a grafia que chegou.

A lógica de apresentação (ordem, participação, variação, mistura semanal) está em
`src/features/attribution/channel.logic.ts`, com Vitest.

## 5. A tool (ADR-012)

`get_acquisition_channels` (superfície Manager, escopo de plataforma `dashboard:read`) chama a
mesma RPC com `from`, `to`, `compare_from`, `compare_to`, `location_ids` e `source`. O escopo não
entra em papel de empresa nem nasce em chave alguma; é da Movepark. Documentado em
[mcp.md](./mcp.md) § 4.

## 6. Retrato na aplicação (08/12/2026)

Hub (501 reservas): 196 site do parceiro (todas `pareseguro.com/referral`), 111 Google Ads, 76
direto, 67 Mia, 47 assistentes de IA (`chatgpt.com`), 3 Meta Ads. White-label (156 mil pedidos):
65% direto ou sem origem, 12% site do parceiro, 8% Google Ads (o `gclid` sobrevive ao UTM
`abbapark.com.br/referral`), 8% busca orgânica, 2,6% Mia, 1,7% site Movepark, 1,2% CRM, 0,5% Meta
Ads, 0,4% IA, 52 pedidos em "Outro" (`ntp.msn.com`, `reserva.virapark.com.br`, UTM colado com
`&utm_medium=` dentro da fonte).

## 7. Dívidas que a leitura deixou à vista

- **O Hub não captura `gclid`/`fbclid`.** `src/lib/utm.ts` guarda só UTM, landing e referrer, então
  venda do Hub com `google/organic` que na verdade veio de anúncio cai em busca orgânica. O
  white-label já guarda `click_id_type`. Capturar o click id no Hub é a próxima melhoria desta tela.
- **Venda da Mia sem UTM da conversa.** 12% das vendas do Hub nascem do bot e o canal é `mia` por
  `origin`; de onde o cliente veio para o WhatsApp (anúncio de clique para WhatsApp, link do site)
  ainda não chega ao booking. Quando o `referral` da conversa for gravado, a regra ganha um degrau.
- Fonte que crescer em `outro` vira canal novo por migration, com caso no pgTAP.
