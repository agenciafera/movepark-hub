# Ficha de unidade: o modelo de conteúdo

> Atividade do ClickUp `17tn9eadwdz` (Sprint 11), "Hub: revisar a single da Virapark para
> superar a single da Virapark no Xpark". Comparação feita em 18/12/2026 sobre o HTML servido.
> Relacionadas: [capacidades-unidade.md](./capacidades-unidade.md) (ADR-009),
> [lote-mapeado-vitrine.md](./lote-mapeado-vitrine.md) (ADR-010),
> [avaliacoes-google.md](./avaliacoes-google.md), [multilingue.md](./multilingue.md),
> [url-estacionamentos.md](./url-estacionamentos.md).

## O problema

A ficha da Virapark no Hub já tinha o que a da xpark não tem: fotos, mapa, avaliações do
Google, selos e uma FAQ de 36 perguntas. O que faltava era dizer, em texto corrido e no HTML
do build, o que a deles diz: a que distância fica, quanto sai por dia, como a unidade se
compara com o resto do aeroporto, o que ela tem de bom e o que pede atenção. Parte disso
existia só em resposta de FAQ, fechada no acordeão.

A regra desta entrega: **nenhum texto é escrito à mão por unidade**. Todo bloco é derivado
de dado que já existe (cadastro, índice de preço, lotes mapeados), então o modelo vale para
as outras fichas de unidade no mesmo deploy. A ficha que não tem o dado só não ganha a frase.

## Os blocos, na ordem da página

| Bloco | Fonte | Some quando |
|---|---|---|
| Trilha visível (Início › destino › marca) | `location.destination` | visitante chegou pela origem do parceiro |
| Nota do Google no topo | `google_place_snapshot` em dia | snapshot vencido ou sem nota |
| Texto de abertura | `aberturaDaFicha` | nunca (as orações sem dado somem) |
| "<marca> em resumo" com distância, transfer, horário, tipo de vaga, como estaciona, nota, reserva | `fatosDaUnidade` | sem fato e sem tabela |
| "Quanto sai por dia?" e "Faixas e condições da tabela", com fonte e data | `porDiaDaUnidade`, `faixasDePreco`, `fonteDoPreco` | unidade sem preço no índice |
| "Como <marca> fica no comparativo do <destino>?" (posição, mediana, distância comparada) | `comparativoDoDestino` | menos de 3 estacionamentos na duração |
| "Pontos fortes e pontos de atenção" | `pontosDaFicha` | nenhum item |
| "Chegada, transfer e volta" (rota no Google Maps e no Waze, volta de viagem) | `linksDeRota`, `respostaDaVolta` | rota: sem coordenada; volta: sem FAQ da unidade sobre a volta |
| "Outros estacionamentos perto do <destino>" | `vizinhosDoLote` (o mesmo da ficha do lote mapeado) | visitante da origem do parceiro |
| "Guias e preços do <destino>" (página do destino, tabela de preços, posts) | loader | visitante da origem do parceiro |
| "Sobre os dados desta página" | `sobreOsDados` | nunca |

A lógica é pura e mora em `src/features/listing/fichaConteudo.logic.ts`; os componentes, em
`src/features/listing/FichaConteudo.tsx`. O loader (`fichaLoader`, em `src/routes.tsx`)
calcula comparativo, vizinhos e posts no build, para tudo sair no HTML pré-renderizado.

## Decisões

**Distância sem terminal cadastrado.** Viracopos não tem nenhum `destination_point`, e por
isso a ficha saía sem distância (o "3,7 km" só existia na FAQ). `distanciaDaUnidade` usa o
terminal mais perto quando existe e cai na distância até o destino, que o
`destination_price_index` já traz (`distance_m`, PostGIS, ADR-001). O texto sempre diz "em
linha reta".

**Horário.** Só o "24 horas, todos os dias", a partir de `location.is_24h`, que é o que a
FAQ automática da unidade já afirma. `business_hours` segue sem dado curado e não é emitido.

**Self-park.** É a amenidade `self_park` do cadastro. A lista de comodidades a esconde por
ser descritor de tipo, então sem a linha do resumo a ficha não dizia isso fora da FAQ.

**Faixas de preço.** O índice amostra 1, 7, 15 e 30 diárias, não o degrau exato da tabela
do parceiro. O texto diz "estadia de 7 diárias", nunca "a partir de 7": afirmar o degrau
seria inventar regra.

**Comparativo (ADR-010).** Entram os parceiros (preço do motor) e os lotes mapeados com
preço pesquisado ainda válido. A página diz isso ao lado da tabela e aponta para a tabela de
preços do destino, onde cada preço pesquisado aparece com a data. Nada vira `Offer` no
JSON-LD. Com menos de três estacionamentos na duração, a linha não existe.

**Pontos de atenção (ADR-009).** Não é asterisco. Cada item é informação que a página já
afirma em outro lugar, dita de frente: o menor valor por dia só vale em estadia longa, a
unidade fica mais longe que a mediana, a reserva e o reembolso são do parceiro quando o
checkout é externo, a nota do Google está abaixo de 4. Nenhum item nasce de avaliação de
cliente nem de texto livre. Os itens que falam de reserva leem `getLocationCapabilities`.

**Volta de viagem.** A resposta vem da FAQ de escopo `location` da própria unidade (a
pergunta que fala de voltar e de van). A linha da FAQ continua sendo a fonte única (ADR-002);
a seção só a mostra aberta. Sem essa pergunta cadastrada, o bloco não existe.

**Links para o resto do destino.** Trilha, vizinhos, tabela de preços e posts seguem a regra
do "voltar pra busca": somem para quem chegou pela origem do parceiro que pediu isso
(`useFichaSemNavegacao`, ver [comissao-por-origem.md](./comissao-por-origem.md)). O build não
tem visitante, então o HTML que o Google lê sai com os links.

**CTA externo.** O card diz, antes do clique e também sem datas, em que site a reserva
fecha: o host sai de `external_checkout_url` (`hostDoCheckoutExterno`).

**Meta description.** A distância e o tempo de transfer entram como complemento
(`listingDescription.proximity`), no lugar da cidade, que já está no nome do aeroporto. A
montagem (`buildMetaDescription`) corta o complemento primeiro se a frase estourar.

## O que foi avaliado e não entrou

**Seleção das avaliações do Google.** A Places API entrega cinco avaliações por lugar, as
que ela destaca (em geral as mais recentes), e não aceita pedir outra ordenação. Em
18/12/2026 a Virapark tinha quatro notas 1 e uma nota 5 na amostra, ao lado de 4,0 em 4.116
avaliações. Escolher quais mostrar seria fabricar prova social com o nome do Google
([avaliacoes-google.md](./avaliacoes-google.md)). O que entrou: uma linha acima da trilha
explica que a nota é a média de todas e que as cinco são as que o Google destaca, sem
seleção nossa, e a nota aparece também no topo. Uma mistura representativa exigiria guardar
o histórico de avaliações a cada leitura, o que é decisão de produto e do termo de uso da
API, e fica como pergunta aberta.

**`aggregateRating` com a nota do Google.** Não entra. A diretriz de review snippet do
Google não aceita, em `LocalBusiness`, nota agregada de outro site publicada pela própria
página, e marcar assim arrisca ação manual sobre o schema do site inteiro. A nota do Google
fica em texto visível, com atribuição.

**Versão em inglês da ficha.** Ficou fora da primeira entrega e entrou no mesmo dia, quando
o Q-024 foi decidido a favor (ver "A ficha em inglês", no fim). Como todo texto novo desta
entrega é gerado por função, ela nasceu como uma segunda função de texto sobre os mesmos
dados, e não como reescrita por unidade.

## Dados da Virapark gravados nesta entrega

Migration `20261218150000_virapark_ficha_transfer_e_faq_atraso.sql`:

- `location.shuttle_to_terminal_minutes = 10` (era nulo). O valor é o da atividade do
  ClickUp; vale conferir com a Virapark na próxima conversa com o parceiro.
- FAQ de escopo `location` com a pergunta "E se meu voo atrasar ou eu voltar antes do
  previsto?", que sobrescreve a do destino só nesta ficha. A do destino dizia "a maioria não
  devolve" e "boa parte opera 24h" ao lado da resposta automática da unidade, que afirma 24
  horas e 1 hora de tolerância. A nova só afirma o que o cadastro sustenta (`is_24h`,
  `tolerance_minutes = 60`, checkout externo) e manda confirmar a devolução com a Virapark.

## Como replicar nas outras fichas

O código já vale para todas. O que varia é dado, e cada bloco aparece quando ele existe:

1. `shuttle_to_terminal_minutes` e `shuttle_frequency_minutes` preenchidos.
2. Amenidades em dia (`self_park`, `shuttle_free`, `insured`, `flight_insurance`,
   `cameras_24h`).
3. Uma FAQ de escopo `location` sobre a volta de viagem (onde esperar a van, como chamar).
4. Pontos de terminal no destino (`destination_point`), quando o aeroporto tem mais de um.
5. Onde a FAQ do destino contradiz a regra da unidade, uma FAQ `location` com a mesma
   pergunta.

## A ficha do lote mapeado

No mesmo dia o modelo foi levado à ficha do lote não parceiro (ClickUp `17tn9eadx4u`), com o
que muda por ela não vender reserva: os parceiros no topo, a tabela lado a lado e o "não
informado" declarado. `comparativoDoDestino`, `linksDeRota` e os blocos de comparativo, pontos e
origem dos dados são os mesmos. Ver
[lote-mapeado-vitrine.md](./lote-mapeado-vitrine.md), "Blueprint da ficha".

## Testes

- `src/features/listing/fichaConteudo.logic.test.ts`: cada função, com os números da
  Virapark de 18/12/2026.
- `src/routes/listing.capabilities.test.tsx`, bloco "conteúdo próprio da ficha": trilha,
  abertura, nota do CTA externo, rota, e o que muda entre unidade do Hub e externa.
- O caso "quem chegou pela origem do parceiro" do mesmo arquivo segue provando que nenhum
  link para outro estacionamento aparece nessa visita.

## Gêmeo Markdown da ficha (o que agente de IA lê)

A ficha responde em Markdown a quem pede `Accept: text/markdown`. Até 18/12/2026 esse arquivo
trazia só a tabela de preço, e nada do que a página ganhou neste modelo chegava aos agentes.

Agora o corpo do gêmeo sai do **HTML que o build renderizou**, por
`scripts/ficha-html-para-md.mjs`, chamado em `scripts/generate-geo-artifacts.mjs`. A escolha
foi essa, e não recalcular os textos no script, para a página e o gêmeo nunca responderem
coisas diferentes: a regra mora só em `fichaConteudo.logic.ts`.

- Entram, nesta ordem: abertura, menor preço por dia, tabela de preços (do índice, com a coluna
  "Por dia"), resumo, quanto sai por dia e faixas, comparativo e distância comparada, pontos
  fortes e de atenção, chegada, transfer e volta (com os links de rota), como é a reserva,
  todas as perguntas com resposta, outros estacionamentos, guias e origem dos dados.
- Não entra o texto das avaliações de clientes. A nota agregada vai no resumo.
- O conversor acha cada bloco pelo `id` da `<section>` (`resumo`, `preco-por-dia`,
  `comparativo`, `pontos`, `como-chegar`, `faq`, `guias`, `sobre-os-dados`), pelo
  `aria-labelledby="vizinhos-titulo"` e pelos `data-testid` `abertura-da-ficha` e
  `external-checkout-note`. **Renomear um desses tira o bloco do gêmeo sem erro**; bloco novo
  na página só chega ao gêmeo se ganhar um `id` e entrar em `fichaHtmlParaMd`.
- `data-md-ignore` num elemento o deixa fora do gêmeo. Hoje marca a tabela "Quanto custa?" do
  resumo, que o gêmeo já traz do índice.
- Se o HTML não existir ou a leitura falhar, o gêmeo sai só com a tabela, como antes, e o
  build segue. A linha final do script diz quantas fichas saíram com o corpo da página.
- Teste: `scripts/ficha-html-para-md.test.mjs`.

## Ajustes de 18/12/2026 (segunda passada contra a ficha do Xpark)

- **Vizinhos com distância e preço na mesma linha.** Antes a distância só saía em quem não
  tinha preço. Vale para a ficha da unidade e para a do lote mapeado (`VizinhosDoLote.tsx`).
- **Nome da via.** Vai em `location.directions_text`, que a ficha renderiza em "Chegada,
  transfer e volta". Na Virapark: acesso pela Rodovia Santos Dumont (SP-075), gravado por
  `20261218170000_virapark_como_chegar_sp075.sql`, que só escreve em campo vazio.
- **Avaliações coerentes com a nota.** A API do Google entrega até cinco avaliações, escolhidas
  por ela. A primeira saída do dia foi dizer as duas médias na frase de contexto; ela foi
  substituída, ainda em 18/12/2026, pela decisão de produto de mostrar só as avaliações de 5
  estrelas na trilha. No mesmo dia o Developer Fera revisou esse corte, achou que uma trilha só
  de nota máxima ficava artificial e pediu **4 estrelas ou mais** (`rating >= 4`, em
  `avaliacoesEmDestaque`, `google.logic.ts`), mantendo a nota média e o total reais do Google.
  A frase de contexto (`contextoDasAvaliacoes`) passou a dizer que a
  trilha é um recorte. Regra completa em [`avaliacoes-google.md`](avaliacoes-google.md) §6.
  "Resumo de temas" foi descartado: sobre cinco avaliações ele resumiria só o destaque, e
  guardar histórico para ampliar a amostra passa do limite de 30 dias de cache do conteúdo do
  Places.
- **Versão em inglês: entrou depois, no mesmo dia.** Ver a seção seguinte.

## A ficha em inglês (18/12/2026, Q-024)

O Q-024 foi decidido a favor de a unidade entrar no multi-idioma, em inglês. A página é
`/en/airport-parking/<destino>/<lote>` e vale para toda unidade parceira cujo destino tem
tradução publicada (as 11 de hoje).

- **Mesmo dado, outro texto.** `fichaEmIngles`
  ([`fichaIdioma.logic.ts`](../../src/features/listing/fichaIdioma.logic.ts)) consome as
  contas prontas deste modelo (`tabelaDePrecoDaUnidade`, `porDiaDaUnidade`,
  `comparativoDoDestino`, `distanciaDaUnidade`) e só as escreve em inglês. As condições de
  cada ponto forte e de atenção são as de `pontosDaFicha`, repetidas em inglês: ao mudar
  uma, mude a outra.
- **O que não entra:** texto livre do banco (aviso, "como chegar", volta de viagem,
  avaliações), a galeria, o mapa e o calendário. Comodidade e tipo de vaga entram pelo
  `code`, com nome em inglês no código; código sem nome em inglês fica de fora.
- **Seções com `data-md`.** O gêmeo Markdown da página em inglês é a própria página, lida
  do HTML do build por `fichaIdiomaHtmlParaMd`. Seção nova na página entra no gêmeo ao
  ganhar o atributo.
- **O que confere o par:** `ficha-idioma.test.tsx` tranca canônica própria e `hreflang`
  recíproco; `fichaIdioma.logic.test.ts` tranca o texto, a reserva por capacidade (ADR-009)
  e a ausência de português na página.

O resto (URL, cluster, schema, sitemap, o que segue só em português) está em
[multilingue.md](./multilingue.md).
