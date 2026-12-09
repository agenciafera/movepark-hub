-- Conteúdo 100 (pauta 12 de docs/specs/dados/analise-concorrentes-conteudo-2026-11.md): viagem
-- internacional de 15 dias, o carro parado em cada aeroporto com parceiro.
--
-- Portão de canibalização (09/12/2026): nenhum post compara 15 diárias entre aeroportos. O
-- quanto-custa-deixar-o-carro-no-aeroporto tem só uma seção curta de 15 e 30 dias, e o
-- estacionamento-mensal-no-aeroporto-de-guarulhos faz a conta de 15 dias só em GRU; os dois são
-- linkados em vez de repetidos. Frase-chave da cauda longa: "quanto custa deixar o carro no
-- aeroporto por 15 dias".
--
-- Preços de 14 a 20 diárias, distância, van e tolerância do destination_price_index em 09/12/2026,
-- com a data da tabela de cada parceiro. Oficial de GRU (Standard, R$ 502,00 em 15 diárias,
-- tabela de 01/12/2026) é o mesmo número do post mensal de Guarulhos. Corrida de UberX do post
-- vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber (dados de 23/11/2026). Fonte externa: página
-- de check-in e embarque da ANAC. Retirada antecipada não é declarada por ficha nenhuma, e o post
-- manda perguntar (ADR-009). Imagens do Higgsfield, com placas, logos e sinalização desfocadas.
--
-- Idempotente: upsert do post pelo slug, tags com `on conflict do nothing`.

insert into public.blog_post (
  slug, title, excerpt, body_md, cover_image_url, meta_title, meta_description,
  destination_id, author_name, author_id, category_id, is_published, published_at)
values (
  'deixar-o-carro-15-dias-no-aeroporto-viagem-internacional',
  'Deixar o carro 15 dias no aeroporto: quanto custa a viagem internacional em cada aeroporto',
  'Quanto custa deixar o carro 15 dias no aeroporto em Guarulhos, Viracopos, Confins, Curitiba e Congonhas, quantas diárias a viagem internacional dá de verdade, por que 14 diárias às vezes custam mais que 15 e a que horas chegar ao pátio, com preços de dezembro de 2026.',
  $corpo$Deixar o carro 15 dias no aeroporto custa a partir de R$ 199,90, ou R$ 13,33 por dia, na Pare Seguro, em Guarulhos. É a vaga descoberta, na tabela de 1º de dezembro de 2026. Nos outros aeroportos com parceiro, as 15 diárias vão de R$ 268,50 em Curitiba a R$ 400,00 em Confins. O estacionamento oficial de Guarulhos cobra R$ 502,00 pelo mesmo período.

Este guia é para quem vai passar duas semanas fora, quase sempre numa viagem internacional. Ele mostra quantas diárias a viagem dá de verdade e o preço de 15 diárias em cada aeroporto. Também explica por que 14 diárias às vezes custam mais que 15 e a que horas chegar ao pátio. Os preços vêm do motor de reservas da Movepark, consultado em 9 de dezembro de 2026.

![casal tirando duas malas grandes do porta-malas no estacionamento do aeroporto antes de uma viagem internacional de 15 dias](/images/blog/deixar-o-carro-15-dias-no-aeroporto-viagem-internacional/estacionamento-15-dias-aeroporto-malas-viagem-internacional.webp)

## Quantas diárias dá uma viagem internacional de 15 dias?

Uma viagem internacional de 15 dias costuma dar 15 ou 16 diárias de estacionamento. Quem decide é o relógio, não o calendário. A diária conta em blocos de 24 horas a partir da entrada do carro. Passou do último bloco além da tolerância da unidade, entra mais uma diária. As fichas das 11 unidades parceiras da Movepark declaram tolerância de 60 minutos na saída.

Por exemplo, com datas de janeiro de 2027 a conta fica clara:

| Situação | Entrada | Saída | Tempo no pátio | Diárias |
| --- | --- | --- | --- | --- |
| Volta no domingo de manhã | 9/1, 18h | 24/1, 8h | 14 dias e 14 horas | 15 |
| Volta no domingo à noite | 9/1, 18h | 24/1, 19h | 15 dias e 1 hora | 15 |
| Volta no domingo, 19h30 | 9/1, 18h | 24/1, 19h30 | 15 dias e 1h30 | 16 |
| Volta na segunda de manhã | 9/1, 18h | 25/1, 8h | 15 dias e 14 horas | 16 |

Fonte: regra de contagem de diárias do motor de reservas da Movepark, com a tolerância de 60 minutos declarada nas fichas, em 9 de dezembro de 2026.

Agora repare na primeira linha. Do dia 9 ao dia 24 são 16 dias no calendário. Mesmo assim, a estadia cabe em 15 diárias, porque o carro entrou à noite e saiu de manhã. É o desenho típico do voo internacional, que sai à noite e volta de madrugada.

Para reservar, use a hora em que o carro entra no pátio e a hora em que você vai retirá-lo. O horário do voo não serve: o carro entra horas antes da decolagem e sai depois da imigração, da bagagem e da van.

## Quanto custa deixar o carro 15 dias no aeroporto em cada aeroporto?

Deixar o carro 15 dias no aeroporto custa de R$ 199,90 a R$ 688,50 nas unidades parceiras da Movepark. A conta usa a vaga mais barata de cada uma, com tabelas de outubro a dezembro de 2026. A diferença dentro do mesmo aeroporto chega a R$ 315,00, em Viracopos, entre a Virapark e a Garageinn.

| Aeroporto | Estacionamento | Vaga mais barata | 15 diárias | Por dia | Tabela de |
| --- | --- | --- | --- | --- | --- |
| Guarulhos | [Pare Seguro](/estacionamentos/aeroporto-guarulhos/pare-seguro) | descoberta | R$ 199,90 | R$ 13,33 | 01/12/2026 |
| Guarulhos | [Aerovalet](/estacionamentos/aeroporto-guarulhos/aerovalet) | descoberta | R$ 233,87 | R$ 15,59 | 02/12/2026 |
| Guarulhos | [Aeropark](/estacionamentos/aeroporto-guarulhos/aeropark) | descoberta | R$ 283,50 | R$ 18,90 | 13/11/2026 |
| Viracopos | [Virapark](/estacionamentos/aeroporto-viracopos/virapark) | coberta | R$ 373,50 | R$ 24,90 | 03/12/2026 |
| Viracopos | [Garageinn](/estacionamentos/aeroporto-viracopos/garageinn) | avulsa | R$ 688,50 | R$ 45,90 | 12/11/2026 |
| Confins | [BePark](/estacionamentos/aeroporto-confins/bepark) | coberta | R$ 400,00 | R$ 26,67 | 06/10/2026 |
| Curitiba | [Abbapark](/estacionamentos/aeroporto-curitiba/abbapark) | descoberta | R$ 268,50 | R$ 17,90 | 01/12/2026 |
| Curitiba | [Nationpark](/estacionamentos/aeroporto-curitiba/nationpark) | descoberta | R$ 313,50 | R$ 20,90 | 01/12/2026 |
| Congonhas | [Plenty Park](/estacionamentos/aeroporto-congonhas/plenty-park) | coberta | R$ 403,50 | R$ 26,90 | 17/11/2026 |
| Congonhas | [Aerovalet](/estacionamentos/aeroporto-congonhas/aerovalet) | coberta | R$ 500,35 | R$ 33,36 | 02/12/2026 |

Fonte: motor de reservas da Movepark, consultado em 9 de dezembro de 2026, com a data da tabela de cada parceiro.

Guarulhos é o ponto de partida da maioria das viagens internacionais de São Paulo. Lá, os três parceiros cobram menos de R$ 300,00 pelas 15 diárias na vaga descoberta. Já em Viracopos e em Confins, os parceiros listados vendem vaga coberta ou avulsa, então o piso fica mais alto. Além disso, Congonhas entra na tabela para quem faz a mesma estadia num voo doméstico.

### E o estacionamento oficial de Guarulhos?

O estacionamento oficial de Guarulhos cobra R$ 502,00 por 15 diárias no Standard, na tabela de 1º de dezembro de 2026. Contra os R$ 199,90 da Pare Seguro, são R$ 302,10 a mais pelo mesmo período. Ou seja, o oficial ganha em caminhada, porque fica colado ao terminal, e perde em preço por uma margem grande. Para 20 e 30 diárias, veja o post sobre o [estacionamento mensal no aeroporto de Guarulhos](/blog/estacionamento-mensal-no-aeroporto-de-guarulhos/).

## Por que 14 diárias podem custar mais que 15?

Em algumas unidades, 14 diárias custam mais que 15 porque a tabela muda de faixa no 15º dia. A partir dali, entra um preço de pacote ou uma diária menor, e o total cai. Na Virapark, em Viracopos, 14 diárias na vaga coberta custam R$ 418,60, e 15 custam R$ 373,50, na tabela de 3 de dezembro de 2026.

| Estacionamento | Vaga | 14 diárias | 15 diárias | 16 diárias | 17 diárias | 20 diárias | Tabela de |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Pare Seguro (GRU) | descoberta | R$ 152,60 | R$ 199,90 | R$ 199,90 | R$ 199,90 | R$ 199,90 | 01/12/2026 |
| Pare Seguro (GRU) | coberta | R$ 544,60 | R$ 420,00 | R$ 420,00 | R$ 420,00 | R$ 420,00 | 01/12/2026 |
| Aerovalet (GRU) | descoberta | R$ 233,87 | R$ 233,87 | R$ 233,87 | R$ 233,87 | R$ 323,82 | 02/12/2026 |
| Aeropark (GRU) | descoberta | R$ 264,60 | R$ 283,50 | R$ 302,40 | R$ 321,30 | R$ 358,00 | 13/11/2026 |
| Virapark (VCP) | coberta | R$ 418,60 | R$ 373,50 | R$ 398,40 | R$ 423,30 | R$ 498,00 | 03/12/2026 |
| BePark (CNF) | coberta | R$ 400,00 | R$ 400,00 | R$ 400,00 | R$ 400,00 | R$ 400,00 | 06/10/2026 |
| Abbapark (CWB) | descoberta | R$ 264,60 | R$ 268,50 | R$ 286,40 | R$ 304,30 | R$ 358,00 | 01/12/2026 |
| Plenty Park (CGH) | coberta | R$ 390,60 | R$ 403,50 | R$ 430,40 | R$ 457,30 | R$ 538,00 | 17/11/2026 |

Fonte: motor de reservas da Movepark, consultado em 9 de dezembro de 2026.

### Como ler a virada de faixa no 15º dia?

A virada de faixa no 15º dia aparece de três jeitos na tabela de dezembro de 2026:

- **o 15º dia barateia a estadia inteira:** Pare Seguro coberta e Virapark;
- **o 15º dia encarece, e depois o total para:** Pare Seguro descoberta, com R$ 47,30 a mais e o mesmo total até a 20ª diária;
- **o total não muda entre 14 e 17 diárias:** Aerovalet de Guarulhos e BePark.

Antes de fechar, simule a sua data de saída e mais um dia. Se a conta der 14 diárias numa unidade em que 15 saem mais baratas, pergunte à unidade se dá para reservar até o dia seguinte e retirar o carro antes. Cada estacionamento tem a sua regra de retirada antecipada. Nenhuma ficha de parceiro na Movepark a declara em dezembro de 2026.

### E se a viagem esticar para 17 ou 20 dias?

Se a viagem esticar, o custo extra depende da unidade. Ir de 15 para 17 diárias não muda o total de R$ 233,87 na Aerovalet de Guarulhos, na tabela de 2 de dezembro de 2026. A BePark, em Confins, cobra R$ 400,00 de 14 a 20 diárias, na tabela de 6 de outubro de 2026. Já a Aeropark cobra R$ 18,90 por diária a mais nessa faixa.

A folga entre 15 e 20 diárias importa para quem volta com data aberta ou pode remarcar o voo. Em algumas unidades, alguns dias a mais não pesam no bolso. Em outras, porém, cada diária extra entra cheia. Voo de volta atrasado é outro caso: o post sobre [voo atrasado e diária extra no estacionamento do aeroporto](/blog/voo-atrasou-estacionamento-aeroporto/) explica quem paga a diferença.

## Vaga coberta ou descoberta para deixar o carro 15 dias no aeroporto?

Para deixar o carro 15 dias no aeroporto, a vaga coberta custa de R$ 90,00 a R$ 220,10 a mais que a descoberta. A conta vale para as unidades que vendem as duas, nas tabelas de novembro e dezembro de 2026. Em duas semanas, o carro pega sol, chuva e, às vezes, granizo. A cobertura protege pintura e interior, e o preço dela pesa mais quanto mais longa a estadia.

| Estacionamento | Descoberta, 15 diárias | Coberta, 15 diárias | Diferença | Tabela de |
| --- | --- | --- | --- | --- |
| Pare Seguro (GRU) | R$ 199,90 | R$ 420,00 | R$ 220,10 | 01/12/2026 |
| Aerovalet (GRU) | R$ 233,87 | R$ 350,75 | R$ 116,88 | 02/12/2026 |
| Aeropark (GRU) | R$ 283,50 | R$ 373,50 | R$ 90,00 | 13/11/2026 |
| Abbapark (CWB) | R$ 268,50 | R$ 388,50 | R$ 120,00 | 01/12/2026 |
| Nationpark (CWB) | R$ 313,50 | R$ 433,50 | R$ 120,00 | 01/12/2026 |

Fonte: motor de reservas da Movepark, consultado em 9 de dezembro de 2026.

A vaga coberta mais barata de Guarulhos em 15 diárias é a da Aerovalet, a R$ 350,75, na tabela de 2 de dezembro de 2026. Curitiba tem a mesma diferença nos dois parceiros, R$ 120,00. Viracopos e Confins ficam fora da escolha, porque os parceiros listados vendem só vaga coberta ou avulsa.

A cobertura vale mais em janeiro e fevereiro. É quando o verão traz sol forte e temporal de fim de tarde no Sudeste. A comparação completa, com o que cada tipo de vaga protege, está no post sobre [vaga coberta ou descoberta no aeroporto](/blog/vaga-coberta-ou-descoberta-aeroporto/).

## A que horas chegar ao estacionamento num voo internacional?

Num voo internacional, chegue ao estacionamento cerca de 4 horas antes da decolagem. A LATAM, por exemplo, pede apresentação no aeroporto 3 horas antes de voo internacional, na central de ajuda dela. Some a espera da van, que em Guarulhos as fichas declaram a cada 30 minutos, e os 10 minutos de traslado.

O encerramento do check-in varia de uma companhia para outra, como lembra a página de [check-in e embarque da Agência Nacional de Aviação Civil](https://www.gov.br/anac/pt-br/assuntos/passageiros/check-in-e-embarque). Por isso, o horário certo está no comprovante da passagem. Confira o seu antes de calcular a saída de casa.

| Aeroporto | Estacionamento | Distância até o aeroporto | Traslado declarado | Van declarada |
| --- | --- | --- | --- | --- |
| Guarulhos | [Aeropark](/estacionamentos/aeroporto-guarulhos/aeropark) | 2,67 km | 10 minutos | a cada 30 minutos |
| Guarulhos | [Pare Seguro](/estacionamentos/aeroporto-guarulhos/pare-seguro) | 4,27 km | 10 minutos | a cada 30 minutos |
| Guarulhos | [Aerovalet](/estacionamentos/aeroporto-guarulhos/aerovalet) | 4,55 km | não declara | não declara van |
| Viracopos | [Garageinn](/estacionamentos/aeroporto-viracopos/garageinn) | 0,98 km | 3 minutos | a cada 15 minutos |
| Viracopos | [Virapark](/estacionamentos/aeroporto-viracopos/virapark) | 3,70 km | não declara | a cada 15 minutos |
| Confins | [BePark](/estacionamentos/aeroporto-confins/bepark) | 7,63 km | 10 minutos | a cada 20 minutos |
| Curitiba | [Nationpark](/estacionamentos/aeroporto-curitiba/nationpark) | 1,44 km | 5 minutos | a cada 15 minutos |
| Curitiba | [Abbapark](/estacionamentos/aeroporto-curitiba/abbapark) | 2,57 km | 5 minutos | não declara a frequência |

Fonte: fichas das unidades na Movepark, consultadas em 9 de dezembro de 2026. Distância em linha reta até o aeroporto, pelo endereço de cada unidade.

Em Guarulhos, a maioria dos voos internacionais sai do Terminal 3. Por isso, confirme na entrada do pátio onde a van deixa os passageiros do T3. O post sobre o [estacionamento no Terminal 3 do Aeroporto de Guarulhos](/blog/estacionamento-terminal-3-aeroporto-guarulhos/) mostra a chegada ao terminal internacional passo a passo.

## Como é a volta de madrugada depois de deixar o carro 15 dias no aeroporto?

A volta de madrugada depois de deixar o carro 15 dias no aeroporto tem três etapas antes do carro:

- a imigração, na fila da Polícia Federal;
- a esteira de bagagem;
- a alfândega, antes da saída para a calçada.

Só depois delas você chega à van. Por isso a hora de retirada do carro fica bem depois do pouso. É essa hora que vai na reserva, não a do voo.

Chame a van quando já estiver no ponto de encontro, e não ao pousar. A Pare Seguro, por exemplo, orienta chamar só depois de chegar ao ponto. Assim a van não chega enquanto você ainda está na fila. Onde esperar em cada terminal está no post sobre a [van do estacionamento no desembarque de Guarulhos](/blog/van-estacionamento-desembarque-guarulhos/).

![passageira voltando de viagem internacional de madrugada e caminhando com a mala até a van do estacionamento do aeroporto](/images/blog/deixar-o-carro-15-dias-no-aeroporto-viagem-internacional/estacionamento-15-dias-aeroporto-volta-van-madrugada.webp)

Se você mora longe do aeroporto, pense no cansaço da volta antes de escolher entre carro e aplicativo. Afinal, dirigir uma hora depois de um voo noturno pesa. Outra saída, então, é dormir algumas horas perto do aeroporto e retirar o carro depois. Nesse caso, a reserva tem que cobrir esse horário.

## Deixar o carro 15 dias no aeroporto sai mais barato que ir de aplicativo?

Deixar o carro 15 dias no aeroporto sai mais barato que o aplicativo só em parte de Guarulhos. Lá, as 15 diárias custam a partir de R$ 199,90. A ida e a volta de UberX custam de R$ 140 a R$ 290. Nos outros quatro aeroportos, a corrida de ida e volta fica abaixo das 15 diárias mais baratas.

| Aeroporto | Menor total em 15 diárias | Corrida de UberX por trecho | Ida e volta de aplicativo |
| --- | --- | --- | --- |
| [Guarulhos (GRU)](/estacionamentos/aeroporto-guarulhos) | R$ 199,90 | de R$ 70 a R$ 145 | de R$ 140 a R$ 290 |
| [Congonhas (CGH)](/estacionamentos/aeroporto-congonhas) | R$ 403,50 | de R$ 20 a R$ 70 | de R$ 40 a R$ 140 |
| [Viracopos (VCP)](/estacionamentos/aeroporto-viracopos) | R$ 373,50 | de R$ 40 a R$ 75 | de R$ 80 a R$ 150 |
| [Confins (CNF)](/estacionamentos/aeroporto-confins) | R$ 400,00 | de R$ 35 a R$ 120 | de R$ 70 a R$ 240 |
| [Afonso Pena (CWB)](/estacionamentos/aeroporto-curitiba) | R$ 268,50 | de R$ 20 a R$ 50 | de R$ 40 a R$ 100 |

Fontes: menor total de 15 diárias do motor de reservas da Movepark, consultado em 9 de dezembro de 2026. Corridas de UberX do post [vale a pena deixar o carro no aeroporto ou ir de Uber](/blog/vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber/), com dados de 23/11/2026.

### O que pesa além do preço da corrida?

Além do preço, a comparação com o aplicativo tem detalhes. A corrida de UberX é um valor de referência por bairro. A tarifa dinâmica pode subir esse número no horário de pico. Duas malas grandes de viagem internacional nem sempre cabem num carro compacto, e a categoria maior custa mais. Já o carro não cobra combustível no estacionamento, mas cobra na estrada e no pedágio.

Além disso, o carro ganha quando a viagem tem horário ruim. Uma volta às 5h da manhã, com criança ou com muita bagagem, costuma valer a diferença. Para quem mora perto de Congonhas ou do Afonso Pena e viaja leve, o aplicativo é a opção mais barata em duas semanas.

## Como preparar o carro para 15 dias parado no estacionamento?

Para deixar o carro 15 dias no aeroporto sem susto, cuide de três coisas: bateria, objetos à vista e fotos do carro. Afinal, quinze dias não é tempo longo para um carro saudável. O risco está no que já estava fraco antes da viagem.

- **Bateria:** se a partida já anda fraca, troque ou revise antes. Duas semanas parado pesam mais numa bateria cansada.
- **Objetos:** não deixe documento, eletrônico nem sacola à vista. Leve no porta-malas ou em casa.
- **Fotos:** fotografe o carro por fora, o painel com a quilometragem e o nível de combustível na entrada do pátio.
- **Vidros e teto solar:** confira se fecharam bem, porque uma chuva de verão em duas semanas é quase certa.
- **Chave:** no valet, a chave fica com o estacionamento. Na vaga comum, guarde a chave reserva em casa, e não no carro.

Assim, as fotos viram a melhor prova se algo aparecer diferente na volta. Elas mostram o estado do carro com data e hora, antes da entrega. Quem responde se algo acontecer está no post sobre [quanto custa deixar o carro no aeroporto](/blog/quanto-custa-deixar-o-carro-no-aeroporto/).

## O valet compensa para deixar o carro 15 dias no aeroporto?

Em Guarulhos, o valet da Aeropark e da Aerovalet custa R$ 399,60 por 15 diárias, na tabela de 3 de dezembro de 2026. Contra a vaga descoberta da Pare Seguro, de R$ 199,90, são R$ 199,70 a mais. Contra a descoberta da Aeropark, de R$ 283,50, são R$ 116,10 a mais.

O valet faz mais sentido na ida apertada, quando o voo internacional sai cedo e cada minuto conta. Mas em duas semanas o preço dele pesa mais que numa viagem curta. Quem sai com folga de horário costuma ficar melhor com a vaga comum e a van.

## Perguntas frequentes sobre deixar o carro 15 dias no aeroporto

### Quanto custa deixar o carro 15 dias no aeroporto de Guarulhos?

Deixar o carro 15 dias no aeroporto de Guarulhos custa a partir de R$ 199,90, na vaga descoberta da Pare Seguro. O valor é da tabela de 1º de dezembro de 2026. Na Aerovalet, as 15 diárias custam R$ 233,87, e na Aeropark, R$ 283,50. No estacionamento oficial, o Standard cobra R$ 502,00 pelo mesmo período, na tabela de 1º de dezembro de 2026.

### Uma viagem de 15 dias dá quantas diárias?

Depende do horário de entrada e de saída do carro, e não do calendário. A diária conta em blocos de 24 horas a partir da entrada, com tolerância de 60 minutos na saída nas fichas dos parceiros. Quem entra à noite e sai de manhã costuma pagar 15 diárias, mesmo com 16 dias no calendário.

### Por que 14 diárias custam mais que 15 em alguns estacionamentos?

Porque a tabela muda de faixa no 15º dia e passa a cobrar um pacote ou uma diária menor. Na Virapark, 14 diárias na vaga coberta custam R$ 418,60, e 15 custam R$ 373,50, na tabela de 3 de dezembro de 2026. Simule as duas datas antes de fechar a reserva.

### Que horas devo chegar ao estacionamento para um voo internacional?

Chegue cerca de 4 horas antes da decolagem. A LATAM pede apresentação 3 horas antes em voo internacional. Em Guarulhos, as fichas declaram van a cada 30 minutos e traslado de 10 minutos. O encerramento do check-in varia por companhia, então confira o seu no comprovante da passagem.

### Vale a pena pagar vaga coberta por 15 dias?

Vale quando a viagem cai no verão ou o carro é novo. Em 15 diárias, a coberta custa de R$ 90,00 a R$ 220,10 a mais que a descoberta, nas tabelas de novembro e dezembro de 2026. Em Guarulhos, a coberta mais barata é a da Aerovalet, a R$ 350,75.

### É mais barato ir de aplicativo numa viagem de 15 dias?

Fora de Guarulhos, a ida e a volta de UberX costumam custar menos que 15 diárias, pelos dados de novembro de 2026. Em Guarulhos, as 15 diárias a partir de R$ 199,90 empatam com a corrida de ida e volta, de R$ 140 a R$ 290. Bagagem, horário e distância de casa decidem o resto.

## O que levar dessa conta antes de reservar?

Antes de deixar o carro 15 dias no aeroporto, faça três contas:

- as diárias reais, pelo horário de entrada e de retirada do carro;
- o preço de 14, 15 e 16 diárias na unidade escolhida, porque a virada de faixa muda o total;
- a comparação com o aplicativo, com a bagagem e o horário do voo na mesa.

O preço vivo de cada unidade está nos [estacionamentos no aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos) e no [índice de preços dos estacionamentos de aeroporto](/precos). Para mais de duas semanas em Viracopos, veja o post sobre o [estacionamento de longa permanência em Viracopos](/blog/estacionamento-de-longa-permanencia-em-viracopos/).
$corpo$,
  '/images/blog/deixar-o-carro-15-dias-no-aeroporto-viagem-internacional/deixar-o-carro-15-dias-no-aeroporto.webp',
  'Deixar o carro 15 dias no aeroporto: preço em 5 aeroportos',
  'Deixar o carro 15 dias no aeroporto: o preço em cinco aeroportos na viagem internacional. A partir de R$ 199,90 em 15 diárias. Compare e reserve pela Movepark.',
  (select id from public.destination where slug = 'aeroporto-internacional-de-sao-paulo-guarulhos'),
  'diego',
  -- Guarda de replay: o autor só existe em produção. No `db reset` do CI fica nulo.
  (select id from public.blog_author where id = '8e0ca440-3cae-48c9-aee6-0164678355b5'),
  (select id from public.blog_category where slug = 'precos'),
  true,
  now())
on conflict (slug) do update set
  title = excluded.title,
  excerpt = excluded.excerpt,
  body_md = excluded.body_md,
  cover_image_url = excluded.cover_image_url,
  meta_title = excluded.meta_title,
  meta_description = excluded.meta_description,
  destination_id = excluded.destination_id,
  category_id = excluded.category_id,
  is_published = true,
  published_at = coalesce(public.blog_post.published_at, excluded.published_at);

insert into public.blog_post_tag (post_id, tag_id)
select p.id, t.id
  from public.blog_post p
  join public.blog_tag t on t.slug in ('estadia-longa', 'economia', 'vaga-coberta')
 where p.slug = 'deixar-o-carro-15-dias-no-aeroporto-viagem-internacional'
on conflict do nothing;
