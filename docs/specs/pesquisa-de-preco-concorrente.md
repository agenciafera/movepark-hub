# Robô de pesquisa de preço de concorrente

> **Épico:** E0.17 · **ADRs:** ADR-009 (capacidade), ADR-010 (lote mapeado)
> **Status:** entregue em 03/09/2026 como robô que só propunha. Em **10/12/2026** passou a
> pesquisar e publicar sozinho (decisão do responsável pelo produto).
> Migrations `20261112090000_robo_de_pesquisa_de_preco.sql` e
> `20261211610000_pesquisa_de_preco_automatica.sql`, Edge `prospect-price-research` (cron
> diário), tela `/manager/pesquisa-de-preco`.
>
> Fecha o ciclo aberto por [`lote-mapeado-vitrine.md`](./lote-mapeado-vitrine.md) (as colunas
> `researched_*`) e por `20261111091500` (a validade de 90 dias).

## O problema que ele resolve

A página de destino só responde "quanto custa" onde existe preço, e preço pesquisado vale 90
dias. Reconferir 145 sites à mão, de 90 em 90 dias, não acontece.

A primeira versão (03/09/2026) pesquisava e deixava a proposta numa fila, para uma pessoa
aplicar. O retrato de 10/12/2026 mostrou onde ela parava:

- a fila andava por ordem de nome, 8 fichas por semana, e nunca passou da letra F: **50 das 91
  fichas sem preço nunca tinham sido tentadas**;
- 14 fichas de Portugal ocupavam vaga e geravam preço em euro (a Check-in Park, de Lisboa,
  chegou a ter `€ 6` proposto como `daily_brl = 6,00`);
- 49 falhas eram "o lugar não publica site no Google", sem distinguir quem não tem site de quem
  só tem Instagram, e uma ficha (Atalaia, GYN) tinha `google.com` como site;
- o robô só lia a home: 29 falhas eram "a página descreve o serviço, sem tabela", com o preço
  morando em `/tarifas`;
- duas propostas esperavam decisão havia 74 dias.

## A regra que decide o desenho

**O robô pesquisa e publica. O que não passa na validação fica para uma pessoa.**

Publicar preço de outra empresa é afirmação da Movepark, e um modelo lendo HTML troca diária
por mensalidade sem avisar. A aprovação manual segurava esse risco, mas custava a cobertura. O
que entrou no lugar dela é uma validação que recusa cada erro conhecido, em duas portas:

1. **No robô** (`validar`, em `logic.ts`): moeda, veículo, valor presente no trecho de prova,
   trecho presente na página lida, a página citar o nome do lote, faixa plausível, totais
   coerentes, estadia mínima, confiança, variação contra o publicado.
2. **No banco** (`price_research_auto_apply`): confere de novo o que não depende de julgamento.
   Proposta pendente, sem motivo de revisão, em reais, com trecho de prova, de praça
   brasileira. Um robô com defeito não publica euro nem número sem origem.

Proposta que passa é aplicada na hora, com `published_by = 'auto'`. A que não passa fica
`pending` com `review_reason` (uma frase), e aparece em `/manager/pesquisa-de-preco`.

## Como uma passada funciona

```
pg_cron, todo dia 05:00 UTC
  └─ Edge prospect-price-research
       ├─ 0. lê a política (app_setting.price_research_policy) e faz a faxina de pendentes
       ├─ 1. monta a fila: até 8 fichas brasileiras, sem preço ou a 30 dias de vencer
       ├─ 2. acha o site: Google Places; se não servir, busca (Gemini com Google Search)
       ├─ 3. lê a home e até 3 páginas do mesmo site que falam em preço
       ├─ 4. página que só carrega por JavaScript passa por um leitor que renderiza
       ├─ 5. manda ao Gemini só a página que fala em real; a saída é estruturada
       ├─ 6. sem preço no site, procura o lote no índice público do xpark
       ├─ 7. valida; passou, publica; não passou, fica pendente com o motivo
       └─ 8. grava o retrato da passada e avisa no Telegram se algo ficou para revisão
```

Três fichas andam em paralelo, cada uma com teto de 55 s, dentro de um orçamento de 125 s (a
Edge derruba a invocação em 150 s).

### A fila

Só entra ficha publicada, não convertida, de praça com `destination.country = 'BR'`. A ordem:

1. sem preço e nunca tentada;
2. com preço vencido ou a até 30 dias de vencer (a que vence antes vai primeiro);
3. sem preço, em praça prioritária (`priority_codes`: BSB, REC, CGB, NVT, SDU);
4. o resto.

Dentro de cada grupo vai quem foi tentado há mais tempo. **Nunca por nome.** Oito fichas por
dia são 240 por ciclo de 30 dias, contra 139 elegíveis em 10/12/2026: toda ficha elegível é
tentada dentro do ciclo.

Ficha que falhou espera antes de voltar (`proximaTentativa`):

- **falha permanente** (o lote não tem site, o site é institucional, só cota por contato):
  180 dias. O lote sem site continua sem site, e site novo aparece;
- **falha temporária** (site fora do ar, acesso recusado, página sem texto): 7, 14, 28 e no
  máximo 56 dias, dobrando a cada falha seguida.

Falha anterior a 10/12/2026 não segura ninguém na espera (`ROBO_NOVO_DESDE`): o robô antigo
não buscava o site nem seguia link, então "sem site" dele não é resposta do novo.

Ficha sem `google_place_id` entra na fila, e o site dela é procurado por busca.

### Todo motivo de falha tem nome (`failure_kind`)

| `failure_kind` | O que aconteceu | Volta |
|---|---|---|
| `no_site` | O lugar não publica site no Google e a busca não achou | 180 dias |
| `social_only` | Só há rede social (Instagram, Facebook, WhatsApp, Linktree) | 180 dias |
| `invalid_site_url` | O site cadastrado é o Google, um mapa ou um diretório | 180 dias |
| `invalid_place_id` | O Google não reconhece mais o lugar | 180 dias |
| `no_price_page` | O site foi lido e não publica preço em reais | 180 dias |
| `institutional_site` | Site da rede ou da empresa, sem tabela desta unidade | 180 dias |
| `quote_only` | O preço só sai de cotação, simulador ou contato | 180 dias |
| `foreign_currency` | A página cobra em outra moeda | 180 dias |
| `out_of_scope` | Praça fora do Brasil (só no histórico) | não volta |
| `spa_no_text` | Página que só carrega por JavaScript e não rendeu texto | 7 a 56 dias |
| `fetch_blocked` | O site recusou o acesso (401, 403, 429 ou captcha) | 7 a 56 dias |
| `fetch_error` | Site fora do ar, certificado inválido, timeout | 7 a 56 dias |
| `manual_reread` | Marca de releitura feita à mão (histórico) | não conta |

A lista é fechada por constraint, e `price_research_failure_is_permanent` (SQL) é gêmea de
`falhaPermanente` (TS). O histórico anterior foi classificado pela migration a partir do
texto de `notes`.

### O robots.txt não é consultado

Decisão do responsável pelo produto em 10/12/2026: o robô **não lê nem obedece** o
`robots.txt`. A versão anterior obedecia.

O que continua valendo, sem exceção:

- **não contornar login, captcha, bloqueio por IP ou ban.** Resposta 401, 403 ou 429, e página
  de desafio, viram `fetch_blocked` (`paginaBloqueada`) e o robô segue para outra fonte ou
  para a revisão manual. O leitor que renderiza JavaScript só é chamado quando o site
  respondeu 200 sem texto, nunca depois de uma recusa;
- **frequência limitada por domínio:** no mínimo 1,5 s entre duas requisições ao mesmo host, e
  no máximo 4 páginas por site por passada;
- o robô se identifica: `MoveparkPriceBot/1.0 (+https://movepark.co/sobre)`.

### Onde o robô procura

1. **Google Places** (`websiteUri`). A URL passa por `classificarSite`: Google, mapa,
   diretório e índice de terceiro são `invalid_site_url`; rede social é `social_only`.
2. **Busca**, quando o Places não deu site que sirva: Gemini com Google Search devolve até
   duas URLs. Página achada assim só publica se citar o nome do lote.
3. **Dentro do site:** a home, depois os links do mesmo domínio cujo endereço ou texto fala em
   tarifa, preço, valor ou tabela (`linksDePreco`), e por último o `sitemap.xml`. Só a home
   alimenta a fila: seguir link de link vira rastreio.
4. **Página em JavaScript:** quando a resposta é 200 e o texto tem menos de 200 caracteres, a
   URL passa pelo Jina Reader (`r.jina.ai`), serviço de terceiro que devolve o texto
   renderizado. Vai para lá só a URL pública do site do lote.
5. **Índice público do xpark** (`xpark.ai/precos.json`, CC BY 4.0), quando o site não deu
   preço. Regras em `precoNoIndice`: só linha `tabela_oficial_operadora` de quem não é
   parceiro deles, com coleta de até 60 dias, casando pelo nome sem ambiguidade. O índice
   publica 1, 7, 17 e 31 dias, então só diária e 7 diárias são aproveitadas. A data publicada
   é a da coleta deles, e a atribuição vai no trecho de prova.

**O `movepark.co/precos.json` não é fonte**, apesar de estar na lista do pedido original: ele
contém os preços pesquisados pela própria Movepark, e lê-lo de volta recarimbaria a data de um
número que ninguém reconferiu.

### Origem do preço (`source_type`)

`own_site` (site do lote ou da operadora), `aggregated_index` (índice de terceiro) ou
`official_table` (tabela oficial, hoje sem uso automático). Vai da proposta para
`prospect_location.research_source_type` e daí para o `/precos.json`, onde
`aggregated_index` sai como `tipo_fonte = levantamento_terceiro`. Preço de índice nunca é
apresentado como publicado pelo lote.

Por padrão, **preço de índice de terceiro não é publicado sozinho**
(`auto_publish_aggregated = false`): fica para revisão. O `precos.json` do xpark já esteve
errado para parceiro nosso (Aerovalet).

### O que o modelo devolve

Saída no esquema `RESPONSE_SCHEMA`: os quatro totais, `currency`, `vehicle_type`,
`min_stay_days`, `confidence`, `page_kind` e o trecho literal (`evidence`). O texto mandado ao
modelo é página de terceiro: é dado, e nada do que volta vira comando. `parseExtracao` reduz a
resposta a números, rótulos de lista fechada e um trecho de texto.

### A validação (`validar`)

Devolve nulo quando pode publicar, ou o motivo. Cada regra é um erro já visto:

| Regra | O erro que ela segura |
|---|---|
| Moeda igual a BRL, declarada e sem sinal de outra no trecho | Euro gravado como real |
| Veículo é carro | Preço de moto ou van |
| Cada valor aparece no trecho, como número inteiro | Conta feita pelo modelo (o Metrô Tietê virou 2 x R$ 22,99) |
| O trecho está na página lida (70% das sequências de três palavras) | Trecho reescrito |
| A página cita o nome do lote | Site de outra marca na ficha (GJ Park apontava para a COA Park) |
| Diária entre R$ 5 e R$ 400; total por dia plausível | Hora lida como diária |
| Diária entre 0,25x e 4x a mediana da praça (com 3 preços ou mais) | Preço de outra cidade |
| Total não diminui com mais dias nem passa da diária multiplicada | Mensalidade lida como semana |
| Sem estadia mínima acima de 1 quando há diária avulsa | Diária que ninguém consegue comprar |
| Confiança de pelo menos `min_confidence` (0,8) | Promoção, "a partir de" |
| Variação de até `max_change_pct` (50%) contra o publicado | Troca de tabela que merece olho |
| Origem não é índice de terceiro (salvo política) | Preço de segunda mão |

### A política (`app_setting.price_research_policy`)

```json
{"auto_publish": true, "auto_publish_aggregated": false, "max_change_pct": 50,
 "min_confidence": 0.8, "pending_expire_days": 30, "per_run": 8,
 "priority_codes": ["BSB", "REC", "CGB", "NVT", "SDU"]}
```

`auto_publish = false` desliga a publicação automática sem deploy: tudo passa a ficar para
revisão. Config ausente ou torta cai no padrão (`lerPolitica`), nunca em "liberado".

## Publicação, histórico e desfazer

Toda aplicação, automática ou manual, passa por `price_research_apply_row`, que substitui os
quatro valores, a data (a do acesso, em Brasília) e a fonte de uma vez, e guarda em
`previous` o que a ficha tinha antes. A linha publicada descreve sempre uma leitura só.

Cada publicação tem: URL (`source_url`), instante (`fetched_at`), trecho (`evidence`), origem
(`source_type`), autor (`published_by`: `auto` ou `manual`) e o valor anterior (`previous`).

**Desfazer** (`manager_price_research_revert`, hub_admin): restaura preço, data e fonte
anteriores e marca a aplicação como `reverted`. Só a aplicação mais recente da ficha pode ser
desfeita, e só a que tem `previous` (as anteriores a 10/12/2026 não têm).

## Pendentes antigas

`price_research_housekeeping` roda no começo de cada passada e marca como `expired` a pendente
com mais de `pending_expire_days` (30) e a que já foi coberta por uma aplicação mais nova na
mesma ficha. Pesquisa nova numa ficha com pendente aberta substitui a pendente.

## A tela

`/manager/pesquisa-de-preco`, três partes:

- **Para revisar:** a proposta ao lado do que está publicado, com o motivo da revisão, o trecho
  e o link da página lida. Aplicar ou recusar.
- **Publicadas nos últimos 30 dias:** quem publicou (robô ou pessoa), o valor anterior e
  "Desfazer" quando é a aplicação mais recente da ficha.
- **Cobertura por praça** (`manager_price_research_coverage`): fichas, com preço, sem preço,
  nunca tentadas, vencidas, último sucesso e a falha mais comum.

## Ferramentas de IA (ADR-012)

Tudo que a tela faz um agente faz pelo MCP do Manager (`/mcp/manager`, interno, sem card
público, só com chave de plataforma), pelas mesmas RPCs: `price_research_list_pending`,
`price_research_list_recent` e `price_research_coverage` (escopo `price-research:read`),
`price_research_decide` e `price_research_revert` (escopo `price-research:write`). Aplicar e
desfazer mudam preço publicado, então só executam com `confirm: true`; sem ele devolvem o que
fariam, para a pessoa confirmar. A decisão fica assinada com o nome da chave na nota. As RPCs
aceitam `service_role` desde a `20261211620000_pesquisa_de_preco_mcp.sql`.

## Alerta

No fim da passada o robô grava `app_setting.price_research_last_run` (fichas elegíveis,
cobertas, publicadas, para revisão, falhas). Se alguma proposta ficou para revisão, ou se a
cobertura caiu contra a passada anterior, manda um aviso no Telegram com o motivo de cada uma.

## A chave do cron mora só no banco

Os outros seis crons de Edge deste projeto guardam a chave em dois lugares: no Vault, para o
`pg_cron` mandar no header, e nos secrets da Edge, para a função comparar. Aqui ela mora só no
Vault, e a Edge pergunta ao banco se bate (`cron_key_matches`, que devolve booleano e nunca o
segredo, e só `service_role` executa).

Duas razões: o valor nasce de `gen_random_bytes` dentro do banco e nunca precisa ser lido por
um humano, nem passar por terminal, CLI ou transcrição de sessão; e rotacionar vira um UPDATE
no Vault, sem redeploy da função.

## O que isto NÃO faz

- **Não cria promessa de transação** (ADR-009). Nada vira `Offer` no JSON-LD, nada toca
  `booking`, `fare`, cupom ou payout.
- **Não guarda o site do concorrente no cadastro.** A URL é redescoberta a cada passada.
- **Não pesquisa preço de parceiro.** Esse vem do motor, e em unidade externa do espelho
  ([espelhamento-preco-wl.md](./espelhamento-preco-wl.md)).
- **Não pesquisa praça fora do Brasil.** As 14 fichas de Portugal seguem na vitrine sem preço
  pesquisado pelo robô.

## Custo

Por ficha: uma chamada de Places Details (fieldMask `id,websiteUri`), até 4 páginas, uma
chamada de `gemini-2.5-flash` por página que fala em real e, quando o Places não dá site, uma
chamada com Google Search. Com 8 fichas por dia segue sendo ruído no orçamento das duas APIs
(`GOOGLE_PLACES_SERVER_KEY` e `GEMINI_API_KEY`). O Jina Reader é usado sem chave.

## Testes

- `supabase/functions/prospect-price-research/index.test.ts` (Deno, 40 casos): a fila (Brasil,
  ordem sem nome, grupos, espera por tipo de falha), a classificação do site, links e sitemap,
  bloqueio, a extração, cada regra da validação e o casamento com o índice.
- `supabase/tests/price_research.test.sql` (pgTAP, 33 casos): gravar não publica, a segunda
  porta (euro, revisão, sem prova), o histórico, desfazer só a mais recente, a faxina, a
  cobertura e os grants.
- `src/routes/manager/pesquisa-de-preco.test.tsx` e `src/features/price-research/api.test.tsx`
  (Vitest): o motivo da revisão, a origem, desfazer e a cobertura.

## Operação

Rodar uma passada na mão (o header vem do Vault, ninguém precisa saber a chave):

```sql
select net.http_post(
  url := 'https://mgaigbezdalbyuqiofcf.supabase.co/functions/v1/prospect-price-research',
  headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'x-price-research-key',
    (select decrypted_secret from vault.decrypted_secrets where name = 'prospect_price_research_key')
  ),
  body := '{"limit": 3, "dry_run": true}'::jsonb,
  timeout_milliseconds := 150000
);
```

`body` aceita `prospect_location_id` (força uma ficha), `limit` (teto de 25) e `dry_run`
(pesquisa e valida sem gravar nem publicar, e devolve o que faria, com o trecho).

Cobertura, por SQL: `select * from manager_price_research_coverage();` (como hub_admin).

## Limites conhecidos

- **O renderizador é serviço de terceiro.** Se o Jina Reader sair do ar ou passar a exigir
  chave, a página em JavaScript volta a ser `spa_no_text`. A troca é uma função (`renderizar`).
- **Tabela em imagem ou PDF não é lida.**
- **O nome da ficha precisa aparecer na página.** Lote cujo site usa outra marca fica sempre
  para revisão. É o comportamento desejado, e o custo é a revisão manual dessas fichas.
