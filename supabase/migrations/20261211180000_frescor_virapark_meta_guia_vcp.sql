-- Frescor de preço · Virapark (Viracopos) · complemento da rodada de 03/12/2026
--
-- A rodada 20261211160000_frescor_virapark_faixa_longa_dezembro (e os resíduos de 170000) trocou FAQs
-- e posts de VCP para a tabela de 03/12/2026 do Virapark (R$ 24,90 por dia a partir de 15 diárias).
-- Três campos ficaram com a leitura antiga:
--   guia-completo-estacionamento-aeroporto-viracopos · excerpt e meta_description: "a partir de
--     R$ 29,90 a diária" (o menor valor por dia da vaga coberta passou a R$ 24,90, que é o que o
--     Google mostra no snippet);
--   vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber · body_md: "cresce de R$ 30 a R$ 33 por
--     diária a partir da segunda" passa a valer só da segunda à 14ª diária.
-- Trava de md5 do texto lido em 03/12/2026 depois da rodada principal; guarda de replay para o db reset.
do $frescor$
declare
  n int;
  total int := 0;
begin
  if not exists (select 1 from public.blog_post where id = 'a4ba6b09-b8cc-4ff8-855b-df6a4fd60978') then
    raise notice 'frescor virapark (complemento): banco sem o acervo de 03/12, nada a revisar';
    return;
  end if;

  -- blog_post · vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber · pt · body_md
  update public.blog_post set body_md = $f1$Vale a pena deixar o carro no aeroporto ou ir de Uber depende de dois números: a distância da sua casa até o terminal e o total de diárias da viagem. Quem mora longe do aeroporto ganha com o carro por mais dias do que imagina. De Pinheiros a Guarulhos, por exemplo, estacionar sai mais barato que duas corridas de Uber em qualquer viagem de até 30 diárias. Já de Moema a Congonhas, o aplicativo ganha sempre. A conta abaixo cruza 25 combinações de bairro e aeroporto, com dados de 23/11/2026 (em Guarulhos, o estacionamento já está na tabela da Pare Seguro de 01/12/2026).

## Vale a pena deixar o carro no aeroporto ou ir de Uber, em resumo?

Deixar o carro no aeroporto ou ir de Uber tem uma resposta para cada aeroporto. A tabela abaixo mostra as cinco. A última coluna diz até quantas diárias o carro parado sai mais barato que a ida e a volta de Uber. O combustível do seu carro já entra nessa conta. Passou desse número, o aplicativo ganha.

| Aeroporto | Bairros analisados | UberX por trecho | O carro compensa até |
|---|---|---|---|
| Guarulhos (GRU) | Tatuapé, Santana, Moema, Pinheiros, Santo Amaro | de R$ 70 a R$ 145 | de 10 a 30 diárias |
| Congonhas (CGH) | Moema, Santo Amaro, Pinheiros, Santana, Tatuapé | de R$ 20 a R$ 70 | de nunca a 3 diárias |
| Viracopos (VCP) | Centro, Cambuí, Taquaral, Indaiatuba, Barão Geraldo | de R$ 40 a R$ 75 | de 1 a 3 diárias |
| Confins (CNF) | Lagoa Santa, Pampulha, Centro, Savassi, Belvedere | de R$ 35 a R$ 120 | de 1 a 4 diárias |
| Afonso Pena (CWB) | Boqueirão, Centro, Água Verde, Batel, Santa Felicidade | de R$ 20 a R$ 50 | de nunca a 3 diárias |

A corrida é uma estimativa feita a partir do preço médio que a Uber publica para cada aeroporto. O estacionamento é o preço do motor de reservas da Movepark, o mesmo cobrado no checkout. Além disso, os dois foram consultados em 23/11/2026, por volta das 17h. Em Guarulhos, o lado do estacionamento foi refeito em 01/12/2026, com a tabela nova da Pare Seguro. O método inteiro está na próxima seção, e cada aeroporto tem a sua tabela por bairro mais abaixo.

A leitura rápida é simples. Em Guarulhos o carro ganha com folga, porque o aeroporto fica longe e a diária fora dele é baixa. Em Congonhas e no Afonso Pena acontece o contrário, já que o terminal fica dentro da cidade. Viracopos e Confins ficam no meio, e quem decide é o bairro.

![carro parado em vaga descoberta enquanto a família decide se vale a pena deixar o carro no aeroporto](/images/blog/vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber/deixar-carro-aeroporto-ou-uber-vaga-descoberta.webp)

## Como a conta de Uber ou estacionamento no aeroporto foi feita?

A conta de Uber ou estacionamento no aeroporto compara dois custos totais da mesma viagem. De um lado ficam duas corridas de UberX: uma da sua casa até o embarque e outra do desembarque até a sua casa. Do outro lado fica o estacionamento pelo total de diárias. Além disso, o carro soma o combustível da ida e da volta. Quem custar menos vence.

### A origem de cada número

Cada número tem fonte e data, porque assim você sabe o quanto confiar nele.

- **Corrida de UberX.** A Uber publica o preço médio do UberX entre a cidade e cada aeroporto no último mês, com a distância média.
- **Corrida por bairro.** Esse preço médio foi ajustado pela distância de rua do bairro. Então o dobro da distância média vale o dobro do preço, arredondado para múltiplos de R$ 5.
- **Distância de rua.** Saiu do OpenStreetMap, com rota de carro do OSRM em 23/11/2026.
- **Estacionamento.** É o menor total do motor da Movepark para cada número de diárias, em 23/11/2026 (em Guarulhos, em 01/12/2026).
- **Combustível.** São 11 km por litro e gasolina a R$ 6,20, como na [calculadora de estacionamento de aeroporto](/calculadora-estacionamento-aeroporto?modo=app).

Em 23/11/2026, às 17h, os preços médios do UberX publicados pela Uber eram estes:

| Rota publicada pela Uber | Preço médio do UberX | Distância média | Tempo médio |
|---|---|---|---|
| São Paulo até Guarulhos | R$ 100 | 30 km | 46 minutos |
| São Paulo até Congonhas | R$ 43 | 11 km | 26 minutos |
| Campinas até Viracopos | R$ 38 | 17 km | 19 minutos |
| Belo Horizonte até Confins | R$ 96 | 41 km | 45 minutos |
| Curitiba até o Afonso Pena | R$ 40 | 19 km | 29 minutos |

A própria página da Uber avisa que esses preços [não representam valor fixo ou garantido](https://www.uber.com/global/pt-br/r/airports/gru/). Por isso a estimativa por bairro vale como retrato do dia da consulta. O preço que o app mostra na hora muda com trânsito, chuva, horário e procura.

### Os custos que ficam fora

O cálculo não inclui pedágio. Se a sua rota tiver praça de cobrança, some o valor de ida e volta do lado do carro. Nesse caso, o ponto de virada cai um pouco.

Também não entra o consumo real do seu carro. Por exemplo, se ele faz menos de 11 km por litro, a vantagem do carro diminui. Para cobrir a variação do app, cada tabela traz ainda a conta com tarifa dinâmica de 1,5 vez. É o cenário de quem chama o carro de madrugada, na chuva ou no pico.

## Quanto custa a corrida de Uber até o aeroporto de Guarulhos, por bairro?

A corrida de Uber até o aeroporto de Guarulhos custa de R$ 70 a R$ 145 por trecho nos bairros analisados. O motivo é a distância: o terminal fica a 20 a 45 km de rua da zona sul e oeste de São Paulo. Por isso é a corrida mais cara da lista, e é ela que faz o carro ganhar por tanto tempo.

Do lado do estacionamento, a vaga descoberta da Pare Seguro cobra R$ 15,90 por diária de 2 a 6 diárias e R$ 10,90 de 7 a 14, com estadia mínima de 2 diárias. Da 15ª à 30ª diária, o total trava em R$ 199,90, pela tabela de 01/12/2026. É o menor preço de Guarulhos na semana e no mês. De 2 a 30 diárias, nenhum outro parceiro de Guarulhos fica abaixo dela, e a conta usa só a tabela da Pare Seguro.

| Bairro | Distância de rua | UberX por trecho | Ida e volta | Ida e volta com dinâmica 1,5x | Combustível do carro | O carro compensa até | Com dinâmica, compensa até |
|---|---|---|---|---|---|---|---|
| Tatuapé | 20,3 km | cerca de R$ 70 | R$ 140 | R$ 200 | R$ 22,88 | 10 diárias | 14 diárias |
| Santana | 25,7 km | cerca de R$ 85 | R$ 170 | R$ 260 | R$ 28,97 | 12 diárias | 30 diárias |
| Moema | 34,1 km | cerca de R$ 115 | R$ 230 | R$ 340 | R$ 38,44 | 14 diárias | 30 diárias |
| Pinheiros | 43,1 km | cerca de R$ 145 | R$ 290 | R$ 430 | R$ 48,59 | 30 diárias | 30 diárias |
| Santo Amaro | 44,1 km | cerca de R$ 145 | R$ 290 | R$ 440 | R$ 49,71 | 30 diárias | 30 diárias |

Fonte da corrida: preço médio do UberX entre São Paulo e Guarulhos publicado pela Uber (R$ 100, 30 km, último mês), consultado em 23/11/2026 às 17h. Ajuste pela distância de rua do OpenStreetMap. Fonte do estacionamento: motor de reservas da Movepark, Pare Seguro na tabela de 01/12/2026.

### A dinâmica em Guarulhos

Em Guarulhos, a tarifa dinâmica estica a conta de quem mora mais perto. Quem sai de Santana ou de Moema com dinâmica de 1,5 vez paga de R$ 260 a R$ 340 só de aplicativo. Nesse cenário, o mês inteiro de estacionamento sai mais barato que as duas corridas. De Pinheiros e de Santo Amaro, o carro ganha o mês inteiro mesmo sem dinâmica.

A explicação está na tabela da Pare Seguro em Guarulhos. A diária cai para R$ 10,90 a partir da 7ª e soma R$ 152,60 na 14ª. Da 15ª à 30ª, o total fica em R$ 199,90, mesmo que a viagem siga. Enquanto isso, a corrida de Uber não muda com o tamanho da viagem. Então, quem viaja três ou quatro semanas vê o custo por dia do carro despencar.

No Tatuapé, por outro lado, o limite aparece, já que o bairro fica perto do aeroporto. A corrida de cerca de R$ 70 ainda faz o carro ganhar até 10 diárias. Na 11ª, o aplicativo passa à frente. Quem mora em Guarulhos mesmo, a menos de 10 km do terminal, tende a ver o aplicativo ganhar ainda mais cedo.

Os preços de cada vaga com as suas datas estão em [estacionamentos no aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos). A ficha da [Pare Seguro em Guarulhos](/estacionamentos/aeroporto-guarulhos/pare-seguro) mostra o traslado e as regras da vaga.

## Em Congonhas, ir de aplicativo ao aeroporto ganha sempre?

Ir de aplicativo ao aeroporto de Congonhas ganha na maioria dos casos. Afinal, o aeroporto fica no meio de São Paulo e a corrida é curta. A Uber publica R$ 43 como preço médio do UberX até Congonhas, numa viagem média de 11 km.

Do lado do estacionamento, a vaga coberta da Plenty Park parte de R$ 95,70 por 3 diárias. Essa é a estadia mínima dela, pela tabela de 23/11/2026.

| Bairro | Distância de rua | UberX por trecho | Ida e volta | Ida e volta com dinâmica 1,5x | Combustível do carro | O carro compensa até | Com dinâmica, compensa até |
|---|---|---|---|---|---|---|---|
| Moema | 5,1 km | cerca de R$ 20 | R$ 40 | R$ 60 | R$ 5,75 | não compensa | não compensa |
| Santo Amaro | 11,3 km | cerca de R$ 45 | R$ 90 | R$ 130 | R$ 12,74 | não compensa | 3 diárias |
| Pinheiros | 12,9 km | cerca de R$ 50 | R$ 100 | R$ 150 | R$ 14,54 | não compensa | 4 diárias |
| Santana | 16,7 km | cerca de R$ 65 | R$ 130 | R$ 200 | R$ 18,83 | 3 diárias | 5 diárias |
| Tatuapé | 17,3 km | cerca de R$ 70 | R$ 140 | R$ 200 | R$ 19,50 | 3 diárias | 5 diárias |

Fonte da corrida: preço médio do UberX entre São Paulo e Congonhas publicado pela Uber (R$ 43, 11 km, último mês), consultado em 23/11/2026 às 17h. Ajuste pela distância de rua do OpenStreetMap. Fonte do estacionamento: motor de reservas da Movepark, 23/11/2026.

### O caso de Santana e Tatuapé

Na tabela de Congonhas, "não compensa" quer dizer que o aplicativo ganha desde a 3ª diária. Como esse é o mínimo da Plenty Park, uma viagem de um ou dois dias fica fora da comparação. Hoje, a Movepark não tem vaga de parceiro com preço nessa duração em Congonhas.

Quem sai de Santana ou do Tatuapé, do outro lado da cidade, vê o carro ganhar por pouco numa viagem de 3 diárias. Na prática, é o único caso em Congonhas em que estacionar compensa sem tarifa dinâmica.

Há ainda um fator que a tabela não mostra: o trânsito do fim de tarde na zona sul. No pico, a corrida fica mais longa e o preço sobe junto. Para voo no fim da tarde, use a coluna da dinâmica como referência.

Os preços com as suas datas estão em [estacionamentos no aeroporto de Congonhas](/estacionamentos/aeroporto-congonhas).

![passageira no meio-fio do embarque de madrugada esperando a corrida de Uber até o aeroporto](/images/blog/vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber/deixar-carro-aeroporto-ou-uber-corrida-madrugada.webp)

## Para quem sai de Campinas, compensa deixar o carro no aeroporto ou ir de Uber até Viracopos?

Para quem sai de Campinas, deixar o carro em Viracopos compensa só em viagem curta, de 1 a 3 diárias. A Uber publica R$ 38 como preço médio do UberX entre Campinas e Viracopos. A viagem média tem 17 km, então é a corrida mais barata por quilômetro da lista.

Do lado do estacionamento, a vaga coberta da Virapark cobra R$ 40,00 por 1 diária. Por 7 diárias, o total é R$ 209,30, pela tabela de 23/11/2026.

| Bairro | Distância de rua | UberX por trecho | Ida e volta | Ida e volta com dinâmica 1,5x | Combustível do carro | O carro compensa até | Com dinâmica, compensa até |
|---|---|---|---|---|---|---|---|
| Centro | 18,5 km | cerca de R$ 40 | R$ 80 | R$ 120 | R$ 20,85 | 1 diária | 3 diárias |
| Cambuí | 20,9 km | cerca de R$ 45 | R$ 90 | R$ 140 | R$ 23,56 | 2 diárias | 3 diárias |
| Taquaral | 22,0 km | cerca de R$ 50 | R$ 100 | R$ 150 | R$ 24,80 | 2 diárias | 3 diárias |
| Indaiatuba | 24,0 km | cerca de R$ 55 | R$ 110 | R$ 160 | R$ 27,05 | 2 diárias | 4 diárias |
| Barão Geraldo | 32,8 km | cerca de R$ 75 | R$ 150 | R$ 220 | R$ 36,97 | 3 diárias | 5 diárias |

Fonte da corrida: preço médio do UberX entre Campinas e Viracopos publicado pela Uber (R$ 38, 17 km, último mês), consultado em 23/11/2026 às 17h. Ajuste pela distância de rua do OpenStreetMap. Indaiatuba usa o mesmo preço por quilômetro de Campinas, o que é uma aproximação. Fonte do estacionamento: motor de reservas da Movepark, 23/11/2026.

### O ritmo da tabela da Virapark

Viracopos é o aeroporto de fora da cidade em que o aplicativo ganha mais cedo. A corrida média de R$ 38 é barata. Além disso, da segunda à 14ª diária, a tabela da Virapark cresce de R$ 30 a R$ 33 por diária. Assim, a partir de 4 diárias, o aplicativo leva em todos os bairros analisados de Campinas.

Barão Geraldo, no extremo norte de Campinas, é a exceção, porque são quase 33 km de rua até o terminal. Com isso, a corrida de cerca de R$ 75 segura o carro como opção até 3 diárias, ou até 5 com dinâmica.

A comparação completa das vagas está em [estacionamentos no aeroporto de Viracopos](/estacionamentos/aeroporto-viracopos).

## Em Confins, a distância de Belo Horizonte muda a conta?

Em Confins, a distância de Belo Horizonte muda a conta, mas menos do que parece. A Uber publica R$ 96 como preço médio do UberX entre Belo Horizonte e Confins, numa viagem média de 41 km. A corrida é cara, mas a diária também é.

Do lado do estacionamento, a vaga coberta da BePark cobra R$ 45,00 por 1 diária. De 5 a 7 diárias, o total fica em R$ 200,00, pela tabela de 23/11/2026.

| Bairro | Distância de rua | UberX por trecho | Ida e volta | Ida e volta com dinâmica 1,5x | Combustível do carro | O carro compensa até | Com dinâmica, compensa até |
|---|---|---|---|---|---|---|---|
| Lagoa Santa | 15,7 km | cerca de R$ 35 | R$ 70 | R$ 110 | R$ 17,70 | 1 diária | 2 diárias |
| Pampulha | 36,1 km | cerca de R$ 85 | R$ 170 | R$ 250 | R$ 40,69 | 2 diárias | 7 diárias |
| Centro | 41,1 km | cerca de R$ 95 | R$ 190 | R$ 290 | R$ 46,33 | 3 diárias | 7 diárias |
| Savassi | 43,8 km | cerca de R$ 105 | R$ 210 | R$ 310 | R$ 49,37 | 3 diárias | 8 diárias |
| Belvedere | 50,3 km | cerca de R$ 120 | R$ 240 | R$ 350 | R$ 56,70 | 4 diárias | 9 diárias |

Fonte da corrida: preço médio do UberX entre Belo Horizonte e Confins publicado pela Uber (R$ 96, 41 km, último mês), consultado em 23/11/2026 às 17h. Ajuste pela distância de rua do OpenStreetMap. Lagoa Santa usa o mesmo preço por quilômetro de Belo Horizonte. Fonte do estacionamento: motor de reservas da Movepark, 23/11/2026.

### Os dois degraus da tabela de Confins

A tabela da BePark em Confins tem dois degraus que mexem com a conta. O primeiro é o pacote de 5 a 7 diárias, que custa R$ 200,00 nos três casos. O segundo é o teto de R$ 400,00, que vale de 12 a 30 diárias. Por causa do pacote de uma semana, o carro ganha até 7 a 9 diárias com dinâmica, saindo da zona sul de Belo Horizonte.

Numa viagem longa, porém, o teto de R$ 400,00 não chega a virar o jogo. Duas corridas da Savassi somam cerca de R$ 210 em preço médio. Já o mês de estacionamento, com combustível, passa de R$ 449. Ou seja, quem viaja um mês e não pega dinâmica economiza indo de aplicativo.

Lagoa Santa vive o oposto do resto de Belo Horizonte. A cidade fica a 16 km de rua do terminal, e a corrida curta, de cerca de R$ 35, faz o aplicativo ganhar desde a segunda diária.

Os preços com as suas datas estão em [estacionamentos no aeroporto de Confins](/estacionamentos/aeroporto-confins).

## Quanto custa a corrida de Uber até o aeroporto Afonso Pena, em Curitiba?

A corrida de Uber até o aeroporto Afonso Pena custa de R$ 20 a R$ 50 por trecho nos bairros analisados de Curitiba. A Uber publica R$ 40 como preço médio do UberX entre Curitiba e o aeroporto, numa viagem média de 19 km.

Do lado do estacionamento, a vaga descoberta da Abbapark parte de R$ 59,70 por 3 diárias, que é a estadia mínima. Por 7 diárias, o total chega a R$ 132,30, pela tabela de 01/12/2026.

| Bairro | Distância de rua | UberX por trecho | Ida e volta | Ida e volta com dinâmica 1,5x | Combustível do carro | O carro compensa até | Com dinâmica, compensa até |
|---|---|---|---|---|---|---|---|
| Boqueirão | 10,5 km | cerca de R$ 20 | R$ 40 | R$ 70 | R$ 11,84 | não compensa | não compensa |
| Centro | 17,8 km | cerca de R$ 35 | R$ 70 | R$ 110 | R$ 20,07 | não compensa | 4 diárias |
| Água Verde | 17,8 km | cerca de R$ 35 | R$ 70 | R$ 110 | R$ 20,07 | não compensa | 4 diárias |
| Batel | 19,0 km | cerca de R$ 40 | R$ 80 | R$ 120 | R$ 21,42 | não compensa | 4 diárias |
| Santa Felicidade | 24,4 km | cerca de R$ 50 | R$ 100 | R$ 150 | R$ 27,51 | 3 diárias | 6 diárias |

Fonte da corrida: preço médio do UberX entre Curitiba e o Afonso Pena publicado pela Uber (R$ 40, 19 km, último mês), consultado em 23/11/2026 às 17h. Ajuste pela distância de rua do OpenStreetMap. Fonte do estacionamento: motor de reservas da Movepark, tabela de 01/12/2026.

### A distância curta até o terminal

Curitiba é a praça em que o aplicativo ganha com mais folga. O aeroporto fica em São José dos Pinhais, colado no sul da cidade. O Boqueirão, por exemplo, está a 10,5 km de rua do terminal. Assim, a corrida de cerca de R$ 20 não perde para nenhuma estadia.

Os parceiros do Afonso Pena trabalham com estadia mínima de 3 diárias. Então, na tabela de Curitiba, "não compensa" vale para qualquer viagem a partir dessa duração. Santa Felicidade, no outro extremo da cidade, é o único bairro analisado em que o carro compensa sem dinâmica, numa viagem de 3 diárias.

Os preços com as suas datas estão em [estacionamentos no aeroporto de Curitiba](/estacionamentos/aeroporto-curitiba).

## Por que, depois de alguns dias, o Uber passa a ganhar do carro?

O Uber passa a ganhar do carro depois de alguns dias porque o preço das duas corridas não muda com o tamanho da viagem. Ou seja, uma viagem de 2 dias e outra de 20 pagam a mesma ida e a mesma volta. O carro parado, por outro lado, cobra cada diária. Então a conta do carro cresce até cruzar a linha das duas corridas.

Por isso a pergunta útil é até quando o carro compensa saindo da sua casa. Esse ponto de virada é o número da última coluna de cada tabela. Se a viagem é mais curta que ele, vá de carro. Se é mais longa, vá de aplicativo.

### O teto de preço e a estadia mínima

Dois detalhes mudam esse desenho em alguns aeroportos:

- **Teto de preço.** Em Guarulhos, a Pare Seguro trava em R$ 199,90 de 15 a 30 diárias, na tabela de 01/12/2026. Em Confins, a BePark trava em R$ 400,00 de 12 a 30. Com teto, a curva do carro para de subir.
- **Estadia mínima.** Em Congonhas e no Afonso Pena, os parceiros cobram a partir de 3 diárias. Portanto, uma viagem de 1 dia nem entra na comparação.

A tabela de Guarulhos mostra o teto em ação. Saindo de Pinheiros ou de Santo Amaro, o carro ganha em qualquer duração até 30 diárias, mesmo sem dinâmica. Saindo de Moema sem dinâmica, o carro deixa de compensar na 15ª diária, quando a Pare Seguro passa ao pacote de R$ 199,90. Com dinâmica de 1,5 vez, porém, a ida e volta chega a R$ 340. Assim, o teto de R$ 199,90 faz o carro ganhar em qualquer duração até 30 diárias.

## A tarifa dinâmica de madrugada muda o resultado?

A tarifa dinâmica de madrugada muda o resultado, e sempre a favor do carro. O preço do app sobe quando há mais pedidos que motoristas. Além disso, o horário de voo de madrugada costuma ter menos carros rodando. Nas tabelas acima, a dinâmica de 1,5 vez empurra o ponto de virada em até 18 diárias.

Os casos em que a madrugada pesa mais, na prática:

- **Voo internacional de Guarulhos de madrugada.** Saindo da zona sul de São Paulo com dinâmica, o carro ganha em qualquer duração até 30 diárias.
- **Volta no fim da noite.** Quando vários voos pousam juntos, a procura no meio-fio aumenta. Então a corrida de volta pode sair mais cara que a de ida.
- **Chuva.** Em São Paulo e em Curitiba, chuva forte no fim da tarde também aumenta a procura por carro.

O multiplicador de 1,5 vez é um cenário hipotético, escolhido para a conta. Na hora de decidir, abra o app no horário do seu voo alguns dias antes. Depois, anote a estimativa e leve esse número para a [calculadora de estacionamento de aeroporto no modo app](/calculadora-estacionamento-aeroporto?modo=app). Ela também tem um campo para colar a corrida real.

## O que a conta de Uber ou estacionamento no aeroporto não mostra?

A conta de Uber ou estacionamento no aeroporto não mostra tempo nem conforto, e cada um pesa para um lado. Então, antes de decidir, passe pelos pontos abaixo.

- **O traslado.** Quem estaciona fora do aeroporto pega a van do pátio até o terminal. Isso soma de 10 a 20 minutos em cada trecho. O aplicativo, por sua vez, deixa você na porta do embarque.
- **A bagagem.** A corrida de UberX custa o mesmo para uma ou quatro pessoas, e o estacionamento também. Mas, com três malas grandes, o UberX pode não servir, e a categoria maior custa mais.
- **O horário de volta.** Voltar às 2h da manhã depois de um voo atrasado e ainda dirigir para casa cansa. Para muita gente, isso vale a diferença.

Do lado do aplicativo, dois riscos merecem atenção:

- **A espera pelo motorista.** No pico ou de madrugada, o app pode demorar a achar motorista. E quem tem voo marcado não pode esperar 20 minutos.
- **A diária extra.** Se o voo de volta atrasar, o estacionamento pode cobrar mais um dia. O post sobre [quem paga a diária extra quando o voo atrasa](/blog/voo-atrasou-estacionamento-aeroporto/) explica quando a companhia aérea cobre essa conta.

Nenhum desses fatores inverte uma diferença grande. Se o carro economiza R$ 150 numa semana em Guarulhos, o traslado de 15 minutos não muda nada. Agora, se a diferença for de R$ 10, decida pelo conforto.

![peça comercial com carrinho de brinquedo parado na vaga e outro sobre o celular, a conta entre deixar o carro no aeroporto ou ir de Uber](/images/blog/vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber/deixar-carro-aeroporto-ou-uber-ponto-de-equilibrio.webp)

## E se eu estacionar no pátio oficial do aeroporto?

Se você estacionar no pátio oficial do aeroporto, o carro perde a disputa muito mais cedo. A diária junto ao terminal costuma custar bem mais que a dos pátios de fora com van. Por isso, o ponto de virada cai em todos os bairros analisados.

Este post comparou o aplicativo com a opção mais barata de estacionar, que é o pátio parceiro com traslado. Se você só considera o oficial, a conta muda de lado rápido. O levantamento de [quanto custa deixar o carro no aeroporto em 2026](/blog/quanto-custa-deixar-o-carro-no-aeroporto/) traz a diária oficial de cada praça, com fonte e data. Com ela, você também refaz a conta.

Há uma situação em que o oficial faz sentido: ida e volta no mesmo dia, saindo de longe. Nesse caso, uma diária oficial pode sair mais barata que duas corridas de R$ 100 e ainda poupa o traslado.

## Como fazer a sua própria conta em um minuto?

Fazer a sua própria conta leva um minuto. Além disso, ela usa o seu endereço e as suas datas, o que nenhuma tabela consegue. Siga quatro passos:

1. **Abra o app no horário do voo.** Simule a corrida da sua casa até o terminal no dia e na hora em que você vai sair. Anote o valor e multiplique por dois.
2. **Veja o total do estacionamento.** Procure o preço da viagem inteira em vez da diária solta. Afinal, a maioria dos pátios dá desconto conforme a estadia cresce.
3. **Some o combustível.** Divida os quilômetros de ida e volta pelo consumo do seu carro e multiplique pelo preço do litro. O [levantamento semanal de preços de combustíveis da ANP](https://www.gov.br/anp/pt-br/assuntos/precos-e-defesa-da-concorrencia/precos/levantamento-de-precos-de-combustiveis-ultimas-semanas-pesquisadas) mostra o preço médio da gasolina na sua cidade.
4. **Compare os dois totais.** O menor vence. Se a diferença for pequena, decida pelo conforto.

A [calculadora de estacionamento de aeroporto](/calculadora-estacionamento-aeroporto?modo=app) faz os passos 2 a 4 sozinha. Ela puxa o preço vivo dos parceiros do aeroporto que você escolher. Também aplica a tarifa dinâmica que você indicar e aceita o valor real que o seu app mostrou.

## Perguntas frequentes sobre deixar o carro no aeroporto ou ir de Uber

### Até quantos dias compensa deixar o carro no aeroporto de Guarulhos em vez de ir de Uber?

Saindo de Pinheiros ou de Santo Amaro, deixar o carro em Guarulhos compensa em qualquer duração até 30 diárias, com a tabela da Pare Seguro de 01/12/2026 e as corridas de 23/11/2026. De Moema, compensa até 14 diárias. Do Tatuapé e de Santana, o limite cai para 10 e 12 diárias. Com tarifa dinâmica de 1,5 vez nas duas corridas, o carro ganha em até 30 diárias saindo de Santana, Moema, Pinheiros ou Santo Amaro.

### Por que em Congonhas quase sempre compensa ir de Uber?

Porque Congonhas fica dentro de São Paulo e a corrida é curta. A Uber publicou R$ 43 como preço médio do UberX até o aeroporto em novembro de 2026. Além disso, o parceiro da Movepark em Congonhas cobra a partir de 3 diárias. Só quem sai de bairros a mais de 16 km de rua vê o carro ganhar numa viagem curta.

### A tarifa dinâmica de madrugada faz o carro compensar mais?

Faz. Com dinâmica de 1,5 vez nas duas corridas, o ponto em que o carro deixa de compensar sobe em até 18 diárias, conforme o bairro e o aeroporto. O efeito é maior em Guarulhos, onde a corrida já é cara e o estacionamento parceiro tem teto de preço a partir de 15 diárias.

### Os preços de corrida deste post são os que o app vai mostrar?

Não necessariamente. Eles partem do preço médio do UberX que a Uber publica para cada aeroporto, no último mês, consultado em 23/11/2026. Depois, foram ajustados pela distância de rua de cada bairro. O app calcula o valor na hora, com trânsito e procura. Por isso, simule no horário do seu voo antes de decidir.

### O combustível entra na conta de quem vai de carro?

Entra. As tabelas somam a gasolina da ida e da volta, com consumo de 11 km por litro e litro a R$ 6,20. É a mesma referência da calculadora da Movepark. Saindo de Santo Amaro para Guarulhos, por exemplo, isso dá R$ 49,71. Pedágio não entra: se a sua rota tiver, some do lado do carro.

### Vale a pena ir de Uber ao aeroporto numa viagem de um mês?

Na maioria dos casos, sim. Duas corridas custam o mesmo para uma viagem de um dia ou de um mês, e 30 diárias de estacionamento quase sempre passam desse valor. A exceção é Guarulhos, porque lá a Pare Seguro trava em R$ 199,90 de 15 a 30 diárias, na tabela de 01/12/2026. Saindo de Pinheiros ou de Santo Amaro, o carro ganha o mês inteiro mesmo sem tarifa dinâmica. Com dinâmica, ganha também saindo de Santana e de Moema.

## Deixar o carro no aeroporto ou ir de Uber: a conta fechada

Deixar o carro no aeroporto ou ir de Uber é uma decisão de distância e de duração. Quanto mais longe a sua casa fica do terminal, mais dias o carro aguenta. Quanto mais longa a viagem, mais o aplicativo ganha. Em Guarulhos, quem sai de Pinheiros ou de Santo Amaro pode deixar o carro o mês inteiro e ainda economizar. Já em Congonhas e no Afonso Pena, o aplicativo ganha quase sempre.

Se a sua viagem cai do lado do carro, compare as vagas com as suas datas. Comece por [estacionamentos no aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos), [Viracopos](/estacionamentos/aeroporto-viracopos) ou [Confins](/estacionamentos/aeroporto-confins), onde o preço mostrado é o mesmo da reserva. Se ficou na dúvida, a [calculadora no modo app](/calculadora-estacionamento-aeroporto?modo=app) refaz a conta com o seu endereço.
$f1$
   where id = 'a4ba6b09-b8cc-4ff8-855b-df6a4fd60978' and md5(body_md) = '7f6dd8d2838464b69f3b014c35cee0b8';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'frescor virapark (complemento): % · % mudou desde a leitura de 03/12/2026', 'vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber', 'body_md'; end if;
  total := total + 1;

  -- blog_post · guia-completo-estacionamento-aeroporto-viracopos · pt · excerpt
  update public.blog_post set excerpt = $f2$Estacionamento no aeroporto de Viracopos custa a partir de R$ 24,90 a diária com 100% de vagas cobertas. Este guia compara 12 pátios verificados entre outubro e dezembro de 2026: preços reais, avaliações Google e distâncias ao terminal. Em 15 dias, a diferença entre os pátios chega a R$ 338,50.$f2$
   where id = '1823ec0b-0732-4433-b9d9-b56bc550c9c0' and md5(excerpt) = '6861d704f741cfe57d8b91b3ff335dce';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'frescor virapark (complemento): % · % mudou desde a leitura de 03/12/2026', 'guia-completo-estacionamento-aeroporto-viracopos', 'excerpt'; end if;
  total := total + 1;

  -- blog_post · guia-completo-estacionamento-aeroporto-viracopos · pt · meta_description
  update public.blog_post set meta_description = $f3$Estacionamento no aeroporto de Viracopos com traslado. A partir de R$ 24,90 a diária. Compare e reserve pela Movepark.$f3$
   where id = '1823ec0b-0732-4433-b9d9-b56bc550c9c0' and md5(meta_description) = '0d7df2c4b06c0adbf0b9f9ba84ec87b1';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'frescor virapark (complemento): % · % mudou desde a leitura de 03/12/2026', 'guia-completo-estacionamento-aeroporto-viracopos', 'meta_description'; end if;
  total := total + 1;

  if total <> 3 then raise exception 'frescor virapark (complemento): % de 3 campos gravados', total; end if;
end
$frescor$;
