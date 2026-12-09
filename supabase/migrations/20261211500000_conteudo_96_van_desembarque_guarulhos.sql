-- Conteúdo 96 (pauta 8 de docs/specs/dados/analise-concorrentes-conteudo-2026-11.md): onde pegar a
-- van do estacionamento no desembarque de Guarulhos, terminal por terminal.
--
-- Publicado direto: as três imagens já estão em /images/blog/van-estacionamento-desembarque-guarulhos/ (Higgsfield, placas e
-- letreiros desfocados). Ponto de encontro só como o parceiro declara: Aeropark pelas perguntas
-- frequentes da unidade no Hub; Pare Seguro pelo site e pelas normas internas do estacionamento
-- (consultados em 09/12/2026), que não dão o ponto por terminal e mandam chamar só no ponto;
-- Aerovalet não declara van (ADR-009). Preço do destination_price_index em 09/12/2026, bloco de fato
-- de `bun run lint:bloco-fato -- --print GRU`. Calçadas do traslado interno da GRU Airport e horário
-- do Aeromóvel (g1, 30/09/2026) citados como referência do aeroporto, nunca como ponto do parceiro.
-- Linka os três posts de terminal (que são de preço), o de voo atrasado e o de voo de madrugada.
--
-- Idempotente: upsert do post pelo slug, tags com `on conflict do nothing`.

insert into public.blog_post (
  slug, title, excerpt, body_md, cover_image_url, meta_title, meta_description,
  destination_id, author_name, author_id, category_id, is_published, published_at)
values (
  'van-estacionamento-desembarque-guarulhos',
  'Van do estacionamento no desembarque de Guarulhos: onde esperar em cada terminal',
  'Onde esperar a van do estacionamento no desembarque de Guarulhos no Terminal 1, 2 e 3, como chamar a van da Aeropark e da Pare Seguro, quanto tempo ela demora, o que fazer se não aparecer e como volta quem deixou o carro no valet, com o que cada parceiro declara em dezembro de 2026.',
  $corpo$A van do estacionamento no desembarque de Guarulhos não fica parada esperando você. Você pega a bagagem, vai ao ponto de encontro do seu terminal e só então chama a van pelo WhatsApp. Na Aeropark, o ponto é a calçada do meio, à esquerda, no Terminal 1; o terminal rodoviário no alto da rampa, no Terminal 2 Leste; e a terceira calçada à esquerda, no Terminal 3. Na Pare Seguro, o ponto é o que a equipe indica na entrada do pátio. As duas declaram van a cada 30 minutos.

Este guia é para a volta da viagem, que é a parte que ninguém explica. Os números de preço vêm do motor de reservas da Movepark em dezembro de 2026, e as regras da van vêm do que cada estacionamento declara: na ficha da unidade, nas perguntas frequentes da unidade e no site do próprio parceiro. Onde o estacionamento não declara um dado, o texto diz que não declara.

## Onde esperar a van do estacionamento no desembarque de Guarulhos, terminal por terminal?

A van do estacionamento no desembarque de Guarulhos para num ponto diferente em cada terminal, e o ponto muda de um estacionamento para outro. A tabela abaixo resume o que cada parceiro da Movepark em Guarulhos declara em dezembro de 2026.

| Terminal | Aeropark | Pare Seguro | Aerovalet |
| --- | --- | --- | --- |
| Terminal 1 | calçada do meio, à esquerda, onde param as vans dos estacionamentos | ponto indicado pela equipe na entrada do pátio | a ficha não declara van |
| Terminal 2 | lado Leste: suba a rampa e espere no terminal rodoviário | ponto indicado pela equipe na entrada do pátio | a ficha não declara van |
| Terminal 3 | terceira calçada à esquerda, perto da primeira faixa de pedestres | ponto indicado pela equipe na entrada do pátio | a ficha não declara van |
| Como chamar | mensagem no WhatsApp da unidade assim que desembarcar | WhatsApp, só quando já estiver no ponto de encontro | não se aplica |

Fontes: perguntas frequentes da unidade Aeropark na Movepark; normas internas e site da Pare Seguro, consultados em 9 de dezembro de 2026; ficha da Aerovalet na Movepark.

A diferença entre as duas instruções importa. Na Aeropark, o pedido é mandar a mensagem assim que você desembarca. A Pare Seguro pede que você chame só quando já estiver no ponto, porque, segundo as normas internas do estacionamento, as vans dela não ficam paradas nas áreas de embarque e desembarque do aeroporto.

![ponto de encontro da van do estacionamento na calçada do desembarque em Guarulhos, com viajantes esperando com as malas](/images/blog/van-estacionamento-desembarque-guarulhos/van-estacionamento-guarulhos-ponto-de-encontro.webp)

## Os pátios do Aeroporto Internacional de São Paulo/Guarulhos em números

> **Aeropark** fica a **1,88 km** do Terminal 1 do Aeroporto Internacional de São Paulo/Guarulhos (GRU), declara traslado de **10 minutos**, com van a cada **30 minutos**, e cobra **R$ 132,30** por 7 diárias e **R$ 537,00** por 30 na vaga descoberta, em dezembro de 2026. Opera 24 horas com tolerância de **60 minutos** e estadia mínima de **2 diárias**.

> **Pare Seguro** fica a **3,97 km** do Terminal 1 do Aeroporto Internacional de São Paulo/Guarulhos (GRU), declara traslado de **10 minutos**, com van a cada **30 minutos**, e cobra **R$ 76,30** por 7 diárias e **R$ 199,90** por 30 na vaga descoberta, em dezembro de 2026. Opera 24 horas com tolerância de **60 minutos** e estadia mínima de **2 diárias**. Tem **4,9** em **7 avaliações** de clientes Movepark, de novembro a dezembro de 2026.

> **Aerovalet** fica a **4,85 km** do Terminal 1 do Aeroporto Internacional de São Paulo/Guarulhos (GRU), não declara o tempo de traslado na ficha, e cobra **R$ 24,99** na diária avulsa, **R$ 125,93** por 7 diárias e **R$ 323,82** por 30 na vaga descoberta, em dezembro de 2026. Opera 24 horas com tolerância de **60 minutos** e sem estadia mínima declarada.

Distâncias medidas em linha reta no banco de dados com PostGIS. Traslado, frequência da van, tolerância e estadia mínima são declarados por cada unidade na própria ficha. Preços do motor de reservas, os mesmos do [índice de preços do Aeroporto Internacional de São Paulo/Guarulhos](/estacionamentos/aeroporto-guarulhos/precos), que mostra a data de cada tabela.

## Como funciona a volta pela van do estacionamento no desembarque de Guarulhos?

A volta pela van do estacionamento no desembarque de Guarulhos segue quase sempre os mesmos cinco passos. O erro mais comum é inverter o segundo com o terceiro. Chamar a van ainda na esteira faz ela chegar ao ponto antes de você, e quem chega primeiro ao ponto embarca primeiro.

1. **Pegue a bagagem.** Na volta de voo internacional, isso inclui a imigração e a alfândega no Terminal 3.
2. **Vá até o ponto de encontro do seu terminal.** Use a tabela acima ou o ponto que a equipe do pátio indicou na ida.
3. **Chame a van.** Na Pare Seguro, pelo WhatsApp, e só quando já estiver no ponto. Na Aeropark, pela mensagem no WhatsApp da unidade avisando que voltou.
4. **Espere a saída seguinte.** As duas declaram van a cada 30 minutos, então a espera vai de zero a meia hora, mais o trajeto.
5. **Embarque e confira o carro no pátio.** Antes de sair, olhe pintura, rodas e vidros, e fale com a recepção na hora se algo estiver diferente.

O passo 3 é o que mais muda entre os estacionamentos. Por isso vale salvar o contato do pátio no celular ainda na ida, com o nome do estacionamento e a palavra "van". Na volta, com mala e cansaço, ninguém quer procurar número em e-mail de reserva.

## Terminal 1: onde a van do estacionamento para no desembarque de Guarulhos?

No Terminal 1 de Guarulhos, a Aeropark orienta esperar a van na calçada do meio, à esquerda, onde param as vans dos estacionamentos. A instrução está nas perguntas frequentes da unidade Aeropark na Movepark, junto com o pedido de mandar mensagem no WhatsApp da unidade assim que desembarcar. Na saída do desembarque, procure a calçada onde as vans de estacionamento encostam, e não a dos carros particulares.

Na Pare Seguro, o ponto de encontro no Terminal 1 é o que a equipe indica na entrada do pátio. As normas internas da Pare Seguro dizem que o embarque e o desembarque acontecem só nos pontos indicados pela equipe, e que você informa a companhia aérea e o terminal na chegada ao pátio. Guarde essa orientação no celular na ida.

Quem deixou o carro no estacionamento oficial do complexo não precisa de van: o pátio fica a pé do terminal. A conta de preço e distância do oficial contra os pátios de fora está no post sobre [estacionamento no Terminal 1 do Aeroporto de Guarulhos](/blog/estacionamento-terminal-1-aeroporto-guarulhos/).

## Terminal 2: onde a van do estacionamento para no desembarque de Guarulhos?

No Terminal 2 de Guarulhos, a Aeropark orienta subir a rampa do lado Leste e esperar no terminal rodoviário. O Terminal 2 tem duas alas de desembarque, Leste e Oeste, e a instrução da Aeropark cita o lado Leste. Se o seu voo desembarcar na ala Oeste, pergunte na mensagem do WhatsApp se o ponto é o mesmo antes de atravessar o terminal com as malas.

Na Pare Seguro, o ponto de encontro no Terminal 2 também é o que a equipe indica na entrada do pátio. Como o Terminal 2 tem duas alas, peça na ida o ponto da ala em que o seu voo de volta deve desembarcar, e anote no celular junto com o WhatsApp do estacionamento.

O ponto da van do estacionamento no Terminal 2 também não é o mesmo do táxi nem do carro de aplicativo, que têm área própria na frente do terminal. O preço e os setores do estacionamento oficial do T2 estão no post sobre [estacionamento no Terminal 2 do Aeroporto de Guarulhos](/blog/estacionamento-terminal-2-aeroporto-guarulhos/).

## Terminal 3: onde a van do estacionamento para no desembarque de Guarulhos?

No Terminal 3 de Guarulhos, a Aeropark orienta esperar na terceira calçada à esquerda, perto da primeira faixa de pedestres. O Terminal 3 recebe a maioria dos voos internacionais, então a volta passa por imigração e alfândega antes da calçada. Conte esse tempo antes de chamar a van, e não depois.

Na Pare Seguro, o ponto de encontro no Terminal 3 é o indicado pela equipe na entrada do pátio, como nos outros terminais. Para quem volta de viagem internacional, a regra da Pare Seguro de chamar só quando já estiver no ponto evita o pior cenário: a van chegar enquanto você ainda está na fila da Polícia Federal.

O Terminal 3 fica no extremo do complexo, e isso aumenta o trajeto de van em relação ao Terminal 1. A Aeropark está a 3,06 km do T3 em linha reta, contra 1,88 km do T1. A comparação completa está no post sobre [estacionamento no Terminal 3 do Aeroporto de Guarulhos](/blog/estacionamento-terminal-3-aeroporto-guarulhos/).

![viajante chamando a van do estacionamento pelo WhatsApp no desembarque de Guarulhos, com a mala ao lado](/images/blog/van-estacionamento-desembarque-guarulhos/van-estacionamento-guarulhos-whatsapp.webp)

## Como chamar a van do estacionamento no desembarque de Guarulhos?

Cada estacionamento tem a própria regra para chamar a van do estacionamento no desembarque de Guarulhos. A regra está no que o parceiro declara. A tabela junta contato, frequência, horário e tempo de trajeto de cada um, em dezembro de 2026.

| Estacionamento | Como chamar na volta | Frequência declarada | Horário declarado | Trajeto declarado |
| --- | --- | --- | --- | --- |
| Aeropark | mensagem no WhatsApp da unidade assim que desembarcar | a cada 30 minutos, em horários fechados | 24 horas | 10 a 12 minutos sem trânsito, até 20 na alta temporada |
| Pare Seguro | WhatsApp (11) 93778-9312, só quando já estiver no ponto | a cada 30 minutos | 24 horas, todos os dias | menos de 10 minutos sem trânsito |
| Aerovalet | a ficha não declara van | não declara | 24 horas | não declara |

Fontes: perguntas frequentes e ficha da Aeropark na Movepark; site e normas internas da Pare Seguro, consultados em 9 de dezembro de 2026; ficha da Aerovalet na Movepark.

### Aeropark: telefone da ficha e WhatsApp da unidade

A Aeropark publica na ficha o telefone (11) 95471-5811 e orienta a mensagem pelo WhatsApp da unidade. Confirme na reserva se o WhatsApp é esse mesmo número, porque a reserva da Aeropark fecha no site do parceiro e a confirmação vem dele. A Aeropark também declara que todas as vans levam o nome Aeropark, o que ajuda a reconhecer a sua no meio das outras.

### Pare Seguro: WhatsApp e telefone fixo

A Pare Seguro publica o WhatsApp (11) 93778-9312 no próprio site e nas normas internas, com a instrução de chamar só no ponto. O telefone fixo da recepção da Pare Seguro, (11) 2421-4608, é o que a ficha da unidade traz na Movepark. Salve os dois.

### Aerovalet: confirme com a unidade

A Aerovalet não declara van na ficha da Movepark. Antes de reservar uma vaga comum da Aerovalet, confirme com a unidade como é o trajeto até o terminal e como é a volta. O valet da Aerovalet funciona de outro jeito, explicado mais abaixo.

## Quanto tempo demora a van do estacionamento no desembarque de Guarulhos?

A van do estacionamento no desembarque de Guarulhos leva de 10 a 50 minutos entre a sua mensagem e a chegada ao pátio. A conta soma espera e trajeto. Com saída a cada 30 minutos, a espera vai de zero a meia hora. O trajeto declarado é de cerca de 10 minutos sem trânsito, e a Aeropark declara até 20 minutos na alta temporada.

| Situação | Espera pela saída | Trajeto | Total até o pátio |
| --- | --- | --- | --- |
| Melhor caso, van saindo na hora | 0 minuto | 10 minutos | cerca de 10 minutos |
| Caso médio | 15 minutos | 10 a 12 minutos | cerca de 25 minutos |
| Pior caso, saída que acabou de partir | 30 minutos | 20 minutos na alta temporada | cerca de 50 minutos |

Conta feita com a frequência e o trajeto que Aeropark e Pare Seguro declaram. A fila no ponto em horário de pico não entra na conta, porque nenhum dos dois estacionamentos declara capacidade por saída.

Na prática, reserve 40 minutos entre a calçada e o carro na mão. Quem tem compromisso logo depois do pouso, como reunião ou buscar criança na escola, precisa somar esse bloco ao tempo de desembarque, e não ao horário de pouso que aparece no cartão de embarque.

## Quanto tempo leva do pouso até o ponto da van?

O tempo do pouso até o ponto da van em Guarulhos depende de três coisas: se o voo é doméstico ou internacional, se você despachou mala e em qual terminal desembarcou. A Movepark não publica um número médio para esse trecho, porque ele varia por voo e por horário, e nenhuma fonte oficial do aeroporto publica esse tempo por terminal.

O que dá para fazer é organizar a ordem. No voo doméstico com mala só de mão, você sai do avião direto para a calçada, e aí vale chamar a van no caminho, perto da saída. Com mala despachada, espere a mala aparecer na esteira antes de chamar. Em voo internacional, espere passar pela alfândega.

Uma regra simples resolve a maioria dos casos: chame a van quando já estiver com tudo na mão e a menos de cinco minutos da calçada. Na Pare Seguro, a regra é mais estrita, e você só chama quando já está no ponto.

## E se a van do estacionamento não aparecer?

Se a van do estacionamento não aparecer no desembarque de Guarulhos, confira primeiro se você está no ponto certo do seu terminal. O desencontro mais comum é esperar na calçada errada, como o lado Oeste do T2 quando a instrução é do lado Leste, ou a área do carro de aplicativo.

Depois, mande uma segunda mensagem com três dados: o terminal, o ponto exato e o seu nome. Se passar uma saída inteira, ou seja, 30 minutos sem resposta, ligue para o telefone da unidade. A Pare Seguro e a Aeropark declaram operação 24 horas na ficha da unidade.

A Aeropark declara que o embarque na van é por ordem de chegada ao ponto. Em horário de pico, se a van chegou cheia, você embarca na saída seguinte. Por isso o atraso de uma saída não quer dizer que esqueceram de você.

Quando nada disso resolve, táxi ou carro de aplicativo até o pátio é a saída de emergência. Guarde o recibo e fale com o estacionamento na chegada. A Movepark não declara reembolso de corrida em nome do parceiro, então qualquer acerto é com o estacionamento.

## Voo atrasou: preciso avisar o estacionamento?

Sim, avise o estacionamento pelo WhatsApp assim que souber do atraso do voo. A Pare Seguro pede isso nas normas internas: se o voo atrasar ou houver imprevisto, avise o quanto antes. O aviso não muda a frequência da van, mas evita que a equipe estranhe a demora.

O atraso pode mudar o valor da reserva. A diária conta 24 horas a partir da entrada do carro, e todos os parceiros de Guarulhos declaram tolerância de 60 minutos nas reservas pela Movepark. Na Pare Seguro, a tolerância do balcão é de 20 minutos, e a de 60 minutos vale para quem reservou pela Movepark. Passada a tolerância, o estacionamento cobra mais uma diária.

A conta completa do que acontece com a diária quando o voo atrasa ou é cancelado está no post sobre [voo atrasou e o estacionamento do aeroporto](/blog/voo-atrasou-estacionamento-aeroporto/).

## Quem pode voltar na van e quanta mala cabe?

Na Pare Seguro, a van leva até 5 passageiros por carro estacionado, e só quem chegou no carro. Se você entrou no pátio com duas pessoas, a van leva duas pessoas na volta. A regra está nas normas internas da Pare Seguro e vale para a ida e para a volta.

A bagagem também tem regra na Pare Seguro, declarada no site e nas normas internas do estacionamento. O traslado inclui 1 mala grande e 1 bagagem de mão ou mochila por passageiro. Cada volume a mais custa R$ 20,00, cobrados pela Pare Seguro no balcão, e depende de haver espaço na van. Prancha vai sem custo, se couber, e bicicleta não é transportada.

A Aeropark declara que as vagas atendem carros de passeio de até 5 passageiros, e que o embarque na van é por ordem de chegada. A Aeropark também declara prioridade na van para idosos, gestantes e pessoas com deficiência: basta apresentar um documento ao motorista. Objeto esquecido na van da Aeropark fica guardado por 15 dias, e o pedido é feito pelo WhatsApp da unidade.

Quem volta com mais gente do que levou, por exemplo buscando um parente no mesmo voo, precisa combinar antes com o estacionamento. Na Pare Seguro, a regra escrita é levar só quem chegou no carro.

## E quem deixou o carro no valet em Guarulhos?

Quem deixou o carro no valet da Aeropark ou da Aerovalet não usa a van do estacionamento no desembarque de Guarulhos. O valet dos dois parceiros se chama Valet Estação Aeromóvel. O carro é entregue ao manobrista no acesso da Estação Aeroporto-Guarulhos da CPTM, e o Aeromóvel faz o trajeto entre a estação e os terminais.

Na volta, o caminho é o inverso. Você pega o Aeromóvel no seu terminal até a parada de integração com a CPTM e encontra o manobrista na estação. Segundo reportagem do [g1 sobre o Aeromóvel de Guarulhos](https://g1.globo.com/sp/sao-paulo/noticia/2026/09/30/aeromovel-de-guarulhos-amplia-circulacao-na-grande-sp-e-passa-a-funcionar-no-mesmo-horario-dos-trens-da-cptm.ghtml), de 30 de setembro de 2026, o sistema é gratuito, funciona todos os dias das 4h à meia-noite e tem quatro paradas: integração com a CPTM, Terminal 1, Terminal 2 e Terminal 3.

O horário do Aeromóvel muda a conta de quem pousa de madrugada. Entre a meia-noite e as 4h, o Aeromóvel não roda. Quem tem voo de volta nessa faixa deve combinar com o valet como fazer a devolução antes de reservar.

O valet custa o mesmo na Aeropark e na Aerovalet: R$ 291,27 por 7 diárias e R$ 469,16 por 30, na tabela de 3 de dezembro de 2026, com estadia mínima de 2 diárias. Quem chega de madrugada com frequência encontra o horário de trem, ônibus e van no post sobre [voo de madrugada em Guarulhos](/blog/voo-de-madrugada-guarulhos/).

## Desembarquei num terminal e o ponto da van é em outro: e agora?

Se você desembarcou num terminal de Guarulhos e precisa ir a outro, a GRU Airport oferece traslado interno gratuito entre os terminais. Segundo a página de traslado interno da GRU Airport, consultada em 9 de dezembro de 2026, o ponto do transfer fica na primeira calçada no Terminal 1, na calçada oeste do desembarque no Terminal 2 e na terceira calçada do desembarque no Terminal 3.

O Aeromóvel também liga os três terminais, além da estação da CPTM, das 4h à meia-noite. Para quem está sem pressa e com pouca bagagem, é uma alternativa ao transfer de ônibus.

Na maioria dos casos, porém, a melhor saída é outra: avisar o estacionamento em qual terminal você está. A van da Pare Seguro e a da Aeropark atendem os Terminais 1, 2 e 3, então trocar de terminal só para chegar ao ponto costuma ser desnecessário. Pergunte antes de atravessar o complexo com as malas.

## Quanto custa o estacionamento com van em Guarulhos?

O estacionamento com van em Guarulhos custa a partir de R$ 76,30 por 7 diárias na vaga descoberta da Pare Seguro, na tabela de 1º de dezembro de 2026. A tabela abaixo mostra os totais de 7 e 30 diárias de cada parceiro. Os valores saem do motor de reservas da Movepark e são os mesmos que fecham a reserva.

| Estacionamento | Vaga | 7 diárias | 30 diárias | Van declarada | Tabela de |
| --- | --- | --- | --- | --- | --- |
| [Pare Seguro](/estacionamentos/aeroporto-guarulhos/pare-seguro) | descoberta | R$ 76,30 | R$ 199,90 | a cada 30 minutos | 01/12/2026 |
| [Pare Seguro](/estacionamentos/aeroporto-guarulhos/pare-seguro) | coberta | R$ 272,30 | R$ 420,00 | a cada 30 minutos | 01/12/2026 |
| [Aeropark](/estacionamentos/aeroporto-guarulhos/aeropark) | descoberta | R$ 132,30 | R$ 537,00 | a cada 30 minutos | 13/11/2026 |
| [Aeropark](/estacionamentos/aeroporto-guarulhos/aeropark) | coberta | R$ 174,30 | R$ 717,00 | a cada 30 minutos | 13/11/2026 |
| [Aerovalet](/estacionamentos/aeroporto-guarulhos/aerovalet) | descoberta | R$ 125,93 | R$ 323,82 | não declara | 02/12/2026 |
| [Aerovalet](/estacionamentos/aeroporto-guarulhos/aerovalet) | coberta | R$ 188,93 | R$ 388,60 | não declara | 02/12/2026 |

A Pare Seguro exige 2 diárias na vaga descoberta e 3 na coberta, e a Aeropark exige 2. Na Pare Seguro, 7 diárias na vaga descoberta custam menos que 6, porque a diária cai de R$ 15,90 para R$ 10,90 no sétimo dia, na mesma tabela de 1º de dezembro de 2026.

O preço muda com a tabela do parceiro, e o valor que vale é o do dia em que você reserva. A data de cada tabela aparece no [índice de preços de Guarulhos](/estacionamentos/aeroporto-guarulhos/precos).

## Qual é o checklist da volta de van em Guarulhos?

O checklist da van do estacionamento no desembarque de Guarulhos começa na ida, quando você ainda está no pátio com tempo. Quem resolve quatro coisas na entrada do pátio não precisa procurar nada na calçada.

Na ida, no pátio:

- salve o WhatsApp e o telefone fixo do estacionamento no celular;
- pergunte qual é o ponto de encontro do terminal da volta, e não só do terminal da ida;
- informe a companhia aérea e o terminal, como pede a Pare Seguro;
- tire uma foto do carro e da vaga, com o número ou a fileira.

Na volta, no aeroporto:

- pegue toda a bagagem antes de chamar a van;
- vá até o ponto de encontro do seu terminal;
- mande a mensagem com terminal, ponto e nome;
- se passar uma saída inteira sem resposta, ligue;
- no pátio, confira o carro antes de sair.

## Perguntas frequentes sobre a van do estacionamento no desembarque de Guarulhos

### Onde a van do estacionamento pega o passageiro no Terminal 2 de Guarulhos?

Na Aeropark, a van pega o passageiro no terminal rodoviário, no alto da rampa do lado Leste do Terminal 2, segundo as perguntas frequentes da unidade. Na Pare Seguro, o ponto é o que a equipe indica na entrada do pátio. Se o seu desembarque for na ala Oeste, pergunte pelo WhatsApp antes de atravessar o terminal.

### Posso chamar a van do estacionamento ainda na esteira de bagagem?

Na Pare Seguro, não: as normas internas pedem que você chame a van só quando já estiver no ponto de encontro, porque as vans não ficam paradas no desembarque. Na Aeropark, a instrução é mandar mensagem assim que desembarcar. Em qualquer caso, chamar com a mala na mão evita perder a vez no ponto.

### A van do estacionamento de Guarulhos funciona de madrugada?

A Pare Seguro e a Aeropark declaram operação 24 horas, com van a cada 30 minutos, na ficha de cada unidade na Movepark. No próprio site, a Pare Seguro também afirma que o traslado roda dia e noite. A Aerovalet não declara van na ficha, e o Aeromóvel, usado no valet, não roda entre a meia-noite e as 4h.

### Quanto custa a van do estacionamento em Guarulhos?

Na Pare Seguro, o traslado é grátis em toda reserva online, que tem mínimo de 2 diárias, segundo o site do estacionamento. Na Aeropark, a ficha declara traslado de 10 minutos e a página da unidade mostra o que entra na reserva. A cobrança extra declarada é a da bagagem na Pare Seguro: R$ 20,00 por volume a mais.

### O que fazer se a van do estacionamento não chegar em 30 minutos?

Confira se você está no ponto certo do seu terminal, mande nova mensagem com terminal, ponto e nome e, sem resposta, ligue para o telefone da unidade. A Aeropark declara embarque por ordem de chegada, então a van pode ter saído cheia. Com saída a cada 30 minutos, a seguinte resolve na maioria dos casos.

### Quantas pessoas podem voltar na van do estacionamento?

Na Pare Seguro, até 5 passageiros por carro estacionado, e só quem chegou no carro na ida, segundo as normas internas. Quem volta com mais gente do que levou precisa combinar antes com o estacionamento. A Aeropark declara vagas para carros de passeio de até 5 passageiros e não traz outra regra na ficha.

## O que levar deste guia para a volta em Guarulhos?

A van do estacionamento no desembarque de Guarulhos funciona bem para quem chega ao ponto certo e chama na hora certa. O ponto muda por terminal e por estacionamento, e a frequência declarada de Aeropark e Pare Seguro é de uma van a cada 30 minutos, 24 horas por dia. Conte até 50 minutos entre a calçada e o carro no pior caso.

Antes de escolher o pátio, compare preço e regra de van lado a lado nos [estacionamentos no aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos). O preço mostrado na página é o mesmo da reserva, e a ficha de cada unidade traz o que ela declara sobre traslado, tolerância e bagagem.
$corpo$,
  '/images/blog/van-estacionamento-desembarque-guarulhos/van-estacionamento-desembarque-guarulhos.webp',
  'Van do estacionamento no desembarque de Guarulhos: T1 a T3',
  'Van do estacionamento no desembarque de Guarulhos: onde esperar no T1, T2 e T3. A partir de R$ 76,30 em 7 diárias. Compare e reserve pela Movepark.',
  (select id from public.destination where slug = 'aeroporto-internacional-de-sao-paulo-guarulhos'),
  'diego',
  -- Guarda de replay: o autor só existe em produção. No `db reset` do CI fica nulo.
  (select id from public.blog_author where id = '8e0ca440-3cae-48c9-aee6-0164678355b5'),
  (select id from public.blog_category where slug = 'dicas-de-viagem'),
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
  join public.blog_tag t on t.slug in ('traslado', 'reserva-online')
 where p.slug = 'van-estacionamento-desembarque-guarulhos'
on conflict do nothing;
