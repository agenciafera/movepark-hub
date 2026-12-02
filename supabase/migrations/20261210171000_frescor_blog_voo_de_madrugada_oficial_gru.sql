-- Complemento de 20261210170000: o post voo-de-madrugada-guarulhos citava o oficial de Guarulhos
-- numa leitura de 24/11/2026 da tabela antiga (Standard R$ 79,00 a diária e R$ 460,00 de 6 a 10
-- diárias). Na tabela de valores do GRU Airport de 01/12/2026 são R$ 83,00 e R$ 481,00. A varredura
-- final da rodada de 02/12/2026 achou o campo porque esses dois valores não estavam na primeira
-- lista. Troca do campo inteiro com trava de md5 do texto lido em 02/12/2026.

do $madrugada$
declare
  n int;
begin
  if not exists (select 1 from public.blog_post where id = 'b6607e32-ebc0-4191-8136-2073b77dc0b2') then
    raise notice 'frescor voo de madrugada: banco sem o acervo, nada a fazer';
    return;
  end if;

  -- blog_post · voo-de-madrugada-guarulhos · pt · body_md
  update public.blog_post set body_md = $v1$Quem tem voo de madrugada em Guarulhos não conta com transporte público entre meia-noite e 4h. Nesse intervalo, nenhum trem, metrô ou ônibus oficial liga São Paulo ao aeroporto. O último trem sai à 0h, o primeiro volta a rodar às 4h, e o primeiro ônibus sai às 5h10. Por isso, entre a meia-noite e o amanhecer sobram três saídas: táxi, carro de aplicativo ou o seu próprio carro. Os horários abaixo foram conferidos no site de cada operadora em 24 de novembro de 2026.

## Tem transporte público para o voo de madrugada em Guarulhos?

Não há transporte público para o voo de madrugada em Guarulhos entre cerca de 0h10 e 4h. Trem, ônibus metropolitano e ônibus executivo param antes da meia-noite e só voltam de manhã. A tabela mostra a janela de cada um, nos dois sentidos:

| Transporte | Primeira partida | Última partida | Funciona de madrugada? |
|---|---|---|---|
| Trem Linha 13-Jade | 4h | 0h | não |
| Expresso Aeroporto (trem) | 5h | 0h | não |
| Ônibus EMTU 257 (Metrô Tatuapé) | 5h10 | 23h10 | não |
| Airport Bus Service | 6h | 22h50 | não |
| Traslado gratuito entre estação e terminais | 4h | 0h | não |
| Táxi oficial do aeroporto | 24 horas | 24 horas | sim |
| Carro de aplicativo | 24 horas | 24 horas | sim |

Fontes: Trivia Trens (Linha 13 e Expresso Aeroporto), EMTU (linhas 257, 258, 316, 472 e 472EX1), Airport Bus Service, GRU Airport (traslado interno e táxi) e página de aeroporto da Uber, consultadas em 24/11/2026.

Na prática, o problema tem dois lados. Na ida, quem precisa estar no terminal antes das 5h não alcança o primeiro trem a tempo, saindo do centro de São Paulo. Na volta, quem pousa depois da meia-noite encontra a estação e o ponto de ônibus fechados. As próximas seções mostram cada horário em detalhe e quanto custa cada alternativa.

## Qual é o horário do trem para o aeroporto de Guarulhos?

O trem para o aeroporto de Guarulhos funciona das 4h à 0h, todos os dias, na Linha 13-Jade. A linha liga as estações Engenheiro Goulart, Guarulhos-Cecap e Aeroporto-Guarulhos. Desde a concessão, quem opera é a Trivia Trens, e não mais a CPTM. A tarifa é R$ 5,40 por viagem, vigente desde 6 de janeiro de 2026.

Além da linha comum, existe o Expresso Aeroporto. Ele sai da estação Palmeiras-Barra Funda, para na Luz e em Guarulhos-Cecap e segue direto até a estação do aeroporto. Os horários publicados pela Trivia Trens são estes:

| Serviço | Dias | Primeira | Última | Intervalo |
|---|---|---|---|---|
| Linha 13-Jade | todos os dias | 4h | 0h | 10 minutos no sábado, 12 minutos no domingo e no feriado |
| Expresso Aeroporto | segunda a sábado | 5h | 0h | a cada 1 hora |
| Expresso Aeroporto | domingo e feriado | 5h | 0h | a cada 30 minutos |

Fonte: site da Trivia Trens, páginas de linhas e aviso de programação de 18/11/2026. Intervalo da Linha 13 no sábado e no domingo conforme a CPTM, em 05/09/2025.

### O que muda no sábado e no feriado?

A página da GRU Airport informa que, aos sábados, a Linha 13 roda até 1h. A operadora, porém, publica "das 04h às 00h" todos os dias. Neste guia vale a informação da operadora. Ou seja, não conte com trem depois da meia-noite em nenhum dia da semana.

O feriado também muda a grade. No domingo 22 de novembro de 2026, por exemplo, o Expresso Aeroporto ficou suspenso das 9h à meia-noite. Por isso, confira os avisos da Trivia Trens na semana da viagem.

### Como ir da estação aos terminais?

Da estação Aeroporto-Guarulhos aos terminais, a GRU Airport oferece um traslado gratuito de ônibus, das 4h à 0h, com espera de até 15 minutos. O ônibus faz dois trajetos: estação, Terminal 1 e Terminal 3, e estação e Terminal 2. Na volta, ele sai do Terminal 3 com parada no Terminal 1, e do Terminal 2 direto para a estação.

O traslado gratuito da GRU Airport tem o mesmo horário do trem. Portanto, quem chega de madrugada ao terminal não tem como alcançar a estação antes das 4h, mesmo a pé até o ponto.

## Qual é o horário do ônibus para o aeroporto de Guarulhos?

O ônibus para o aeroporto de Guarulhos roda das 5h10 às 23h10 na linha 257 da EMTU, a mais barata, e das 6h às 22h50 no Airport Bus Service, o executivo. Nenhuma linha oficial roda de madrugada. A lista de linhas de aeroporto da EMTU tem só cinco: 257, 258, 316, 472 e 472EX1.

| Linha | Sentido | Primeira | Última | Tarifa |
|---|---|---|---|---|
| 257 Metrô Tatuapé | aeroporto e Tatuapé, nos dois sentidos | 5h10 | 23h10, de hora em hora | R$ 8,35 |
| 258 Congonhas | aeroporto para Congonhas | 6h (Terminal 3) | 22h30 (Terminal 3) | R$ 50,75 |
| 258 Congonhas | de Congonhas para o aeroporto | 6h20 | 22h50 | R$ 50,75 |
| 472EX1 Tietê | nos dois sentidos | 6h10 | 21h20 | de R$ 43,45 a R$ 46,15 |
| 472 Barra Funda | aeroporto para Barra Funda | 6h05 (Terminal 3) | 21h05 (Terminal 3) | de R$ 46,55 a R$ 50,75 |
| 316 Paulista e República | aeroporto para a Paulista | 6h20 (Terminal 3) | 21h10 (Terminal 3) | R$ 50,75 |
| 316 Paulista e República | Paulista para o aeroporto | 7h | 21h | R$ 50,75 |

Fontes: cadastro de linhas da EMTU e motor de venda do Airport Bus Service, consultados em 24/11/2026 para quarta, sábado e domingo, com a mesma grade nos três dias.

A tarifa do Airport Bus Service muda conforme a fonte. Para a Barra Funda, por exemplo, a EMTU autoriza R$ 46,55, e o motor de venda do site cobrou R$ 50,75 no sentido do aeroporto para a cidade. Na tabela, a faixa mostra os dois valores. Já a 257 sai do Terminal 2, no desembarque oeste, e leva cerca de 55 minutos até o Metrô Tatuapé, segundo a EMTU.

### O último ônibus serve para quem pousa tarde?

O último ônibus serve só para quem pousa até umas 22h. Afinal, depois do pouso ainda vem a fila da imigração ou a esteira de bagagem. Quem pousa às 23h já perde o Airport Bus Service e chega no limite da última 257, às 23h10. A partir daí, a volta para casa fica com o táxi, o aplicativo ou o seu carro.

## O metrô de São Paulo ajuda no voo de madrugada?

O metrô de São Paulo ajuda pouco no voo de madrugada, porque fecha perto do horário do último trem para o aeroporto. As estações de conexão com os trens da Trivia fecham entre 0h19 e 0h33. Além disso, as catracas de transferência com as linhas de trem fecham à meia-noite.

| Estação | Linha do metrô | Abre | Fecha |
|---|---|---|---|
| Luz | Linha 1-Azul | 4h40 | 0h30 |
| Brás | Linha 3-Vermelha | 4h40 | 0h33 |
| Tatuapé | Linha 3-Vermelha | 4h40 | 0h33 |
| Palmeiras-Barra Funda | Linha 3-Vermelha | 4h40 | 0h19 |

Fonte: página de horários do Metrô de São Paulo, consultada em 24/11/2026.

Há uma exceção que confunde. Do sábado para o domingo, as Linhas 1, 2, 3 e 15 do metrô funcionam 24 horas, em caráter experimental até janeiro de 2027. No entanto, o comunicado do governo do estado diz que, nesse horário, não há transferência para as linhas de trem. Ou seja, o metrô da madrugada de sábado não leva ninguém ao aeroporto. A regra completa está na [página de horários do Metrô](https://www.metro.sp.gov.br/sua-viagem/horarios/).

![despertador marcando três horas ao lado de um carrinho na vaga e de uma mala, o horário de quem embarca de madrugada em Guarulhos](/images/blog/voo-de-madrugada-guarulhos/voo-de-madrugada-guarulhos-horario.webp)

## Quais horários de voo de madrugada em Guarulhos o transporte público alcança?

O transporte público alcança o voo de madrugada em Guarulhos só a partir do primeiro trem, às 4h. Por isso, a pergunta útil é a que horas você precisa estar no terminal, e não a que horas o avião decola. Em voo nacional, as companhias costumam pedir chegada com cerca de duas horas de antecedência. Em voo internacional, com cerca de três horas.

Com essa conta, o quadro fica assim para quem sai de São Paulo:

- **Voo nacional até as 6h:** você precisa estar no terminal por volta das 4h. Não dá tempo pelo trem, que só começa a rodar às 4h na própria linha.
- **Voo nacional entre 6h e 7h30:** o primeiro trem da Linha 13 e o primeiro Expresso Aeroporto, às 5h, começam a servir. Ainda assim, a margem fica curta para quem mora longe da Luz ou da Barra Funda.
- **Voo internacional antes das 8h:** a chegada ao terminal cai antes das 5h. Na prática, só táxi, aplicativo ou carro próprio.
- **Pouso depois da meia-noite:** nenhum trem ou ônibus até as 4h. A volta depende de táxi, aplicativo ou carro.

O tempo de antecedência certo é o que a sua companhia aérea informa no bilhete, e vale conferir. Para quem decola antes das 8h, no entanto, o recado é o mesmo: o primeiro trem e o primeiro ônibus quase nunca chegam a tempo.

## Como voltar de Guarulhos de madrugada sem carro de aplicativo?

Para voltar de Guarulhos de madrugada sem carro de aplicativo, sobram o táxi oficial e o seu próprio carro. O táxi da Guarucoop, a cooperativa do aeroporto, funciona 24 horas, sete dias por semana, segundo o site da própria cooperativa. Ele embarca nos desembarques dos Terminais 1, 2 e 3.

O preço do táxi é tabelado, com valor fixo por destino. A tabela, porém, não está publicada no site da Guarucoop: o valor só aparece no agendamento. A cooperativa também anuncia 20% de desconto em corridas pagas à vista para quem sai do estado de São Paulo com destino ao aeroporto. Portanto, peça o valor antes de embarcar.

### E o aplicativo, funciona de madrugada?

O aplicativo funciona de madrugada, mas o preço muda com a procura. A página de aeroporto da Uber diz que o serviço está disponível 24 horas e publica um preço médio do UberX de R$ 100 de São Paulo até o aeroporto e de R$ 105 do aeroporto para São Paulo, consultado em 24/11/2026. São médias do último mês, e não o valor da sua corrida.

O ponto de embarque também pede atenção. A GRU Airport concentra a saída de Uber, 99 e Rhino na Praça Pick-Up, na área externa do Terminal 2, no piso de desembarque. Para comparar o aplicativo com o carro parado, bairro a bairro, use o post sobre [deixar o carro no aeroporto ou ir de Uber](/blog/vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber/).

## Quanto custa cada alternativa para o voo de madrugada em Guarulhos?

Cada alternativa para o voo de madrugada em Guarulhos custa de R$ 5,40 a mais de R$ 100 por trecho, mas as mais baratas não rodam na madrugada. A tabela junta o preço e o horário de cada uma, com a data da consulta:

| Alternativa | Preço por trecho | Roda entre 0h e 4h? | Fonte e data |
|---|---|---|---|
| Trem Linha 13-Jade | R$ 5,40 | não | Trivia Trens, 24/11/2026 |
| Ônibus EMTU 257 | R$ 8,35 | não | EMTU, 24/11/2026 |
| Airport Bus Service | de R$ 43,45 a R$ 50,75 | não | EMTU e Airport Bus Service, 24/11/2026 |
| Táxi Guarucoop | tabelado, sem tabela publicada | sim | Guarucoop, 24/11/2026 |
| UberX | R$ 100 na ida e R$ 105 na volta, em média | sim | página de aeroporto da Uber, 24/11/2026 |

O carro próprio entra na conta de outro jeito. Ele não paga por trecho, e sim pelas diárias do estacionamento, além do combustível. Numa viagem curta, o carro parado costuma sair mais barato que duas corridas de aplicativo. Já numa viagem longa, a conta pode virar. A [calculadora de estacionamento de aeroporto](/calculadora-estacionamento-aeroporto?modo=app) faz essa comparação com as suas datas.

### Quanto custa o estacionamento para o voo de madrugada?

O estacionamento para o voo de madrugada em Guarulhos custa R$ 15,90 a diária na vaga descoberta da Pare Seguro, parceira da Movepark, na tabela de 01/12/2026, com mínimo de 2 diárias. De 7 a 14 diárias, a diária cai para R$ 10,90: 7 diárias saem por R$ 76,30, o menor preço de Guarulhos para uma semana. De 15 a 30 diárias, o total fica em R$ 199,90.

No estacionamento oficial do aeroporto, o Standard cobra R$ 83,00 a diária no balcão e R$ 481,00 na faixa de 6 a 10 diárias, pela tabela de valores do GRU Airport de 01/12/2026. A comparação de todos os aeroportos do país está no [índice de preço do estacionamento de aeroporto nas férias](/blog/preco-estacionamento-aeroporto-ferias/).

## Deixar o carro perto do aeroporto resolve o voo de madrugada?

Deixar o carro perto do aeroporto resolve o voo de madrugada quando o pátio opera 24 horas e tem van rodando nesse horário. É o que pesa mais que a diária. Afinal, de nada adianta a vaga barata se a van só sai às 6h e o embarque é às 5h.

A Pare Seguro declara na ficha que opera 24 horas, com traslado de 10 minutos até o terminal e van a cada 30 minutos. A tolerância declarada é de 60 minutos. Com van de meia em meia hora, chegue ao pátio com folga: se uma saída acabou de partir, a próxima leva até 30 minutos.

A ficha também traz a regra de bagagem da van. O traslado inclui 1 mala grande e 1 bagagem de mão ou mochila. Volume a mais paga R$ 20,00 por item, cobrados pela Pare Seguro na chegada, e depende de haver espaço na van. Os detalhes estão na ficha da [Pare Seguro no aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos/pare-seguro).

![viajante com mochila e mala caminhando até a van 24 horas com a porta aberta, num pátio iluminado perto do aeroporto de Guarulhos](/images/blog/voo-de-madrugada-guarulhos/voo-de-madrugada-guarulhos-van-24-horas.webp)

### O que perguntar antes de reservar para a madrugada?

Antes de reservar qualquer pátio para um voo de madrugada, confira três pontos na ficha ou com a equipe:

1. **O pátio abre 24 horas?** Alguns estacionamentos perto de aeroporto fecham à noite ou só recebem com hora marcada.
2. **A van roda de madrugada, e de quanto em quanto tempo?** A frequência do dia nem sempre é a da madrugada.
3. **Qual é a tolerância na saída?** Se o voo de volta atrasar, a diária extra entra na conta. O post sobre [voo atrasado e estacionamento](/blog/voo-atrasou-estacionamento-aeroporto/) explica quando a companhia aérea cobre esse custo.

## Os pátios do Aeroporto Internacional de São Paulo/Guarulhos em números

> **Pare Seguro** fica a **3,97 km** do Terminal 1 do Aeroporto Internacional de São Paulo/Guarulhos (GRU), declara traslado de **10 minutos**, com van a cada **30 minutos**, e cobra **R$ 76,30** por 7 diárias e **R$ 199,90** por 30 na vaga descoberta, em dezembro de 2026. Opera 24 horas com tolerância de **60 minutos** e estadia mínima de **2 diárias**.

Distâncias medidas em linha reta no banco de dados com PostGIS. Traslado, frequência da van, tolerância e estadia mínima são declarados por cada unidade na própria ficha. Preços do motor de reservas, os mesmos do [índice de preços do Aeroporto Internacional de São Paulo/Guarulhos](/estacionamentos/aeroporto-guarulhos/precos), que mostra a data de cada tabela.

## Qual é o checklist do voo de madrugada em Guarulhos?

O checklist do voo de madrugada em Guarulhos tem seis itens. Rode na véspera, quando ainda dá tempo de trocar de plano:

- confira o horário de chegada que a companhia aérea pede, e calcule a hora de sair de casa a partir dele
- se for de trem, confirme na véspera os avisos da Trivia Trens, porque feriado e obra mudam a grade
- se for de aplicativo, simule a corrida no horário real da saída, e não à tarde
- se for de carro, salve o endereço do pátio e confirme que ele opera 24 horas
- deixe o telefone do pátio salvo, para avisar se o voo de volta atrasar
- na volta, tenha um plano para depois da meia-noite: táxi, aplicativo ou o carro no pátio

Para quem também quer economizar, os [estacionamentos no aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos) mostram o total de cada opção para as suas datas.

## Perguntas frequentes sobre voo de madrugada em Guarulhos

### Que horas sai o último trem para o aeroporto de Guarulhos?

O último trem para o aeroporto de Guarulhos sai à 0h, na Linha 13-Jade e no Expresso Aeroporto, segundo a Trivia Trens em 24/11/2026. O primeiro volta a rodar às 4h na Linha 13 e às 5h no Expresso Aeroporto. A página da GRU Airport cita operação até 1h aos sábados, mas a operadora publica 0h todos os dias.

### Tem ônibus de madrugada para o aeroporto de Guarulhos?

Não. Nenhuma linha oficial roda de madrugada. A linha 257 da EMTU, entre o aeroporto e o Metrô Tatuapé, vai das 5h10 às 23h10, de hora em hora. O Airport Bus Service vai das 6h às 22h50, conforme a linha. Os horários são da EMTU e do Airport Bus Service, consultados em 24/11/2026.

### Como chegar ao aeroporto de Guarulhos às 3h da manhã?

Às 3h da manhã, as opções são táxi, carro de aplicativo ou o próprio carro, porque trem e ônibus só voltam a rodar às 4h e às 5h10. O táxi oficial da Guarucoop funciona 24 horas. Quem vai de carro precisa de um pátio que opere 24 horas e tenha van nesse horário, como declara a ficha da Pare Seguro.

### Quanto custa o Uber para o aeroporto de Guarulhos de madrugada?

A página de aeroporto da Uber publica preço médio do UberX de R$ 100 de São Paulo até o aeroporto e de R$ 105 do aeroporto para a cidade, consultado em 24/11/2026. São médias do último mês. De madrugada, o valor pode subir com a procura, então simule a corrida no horário real da viagem.

### O táxi do aeroporto de Guarulhos funciona de madrugada?

Funciona. O táxi da Guarucoop opera 24 horas, sete dias por semana, e embarca nos desembarques dos Terminais 1, 2 e 3. O preço é tabelado por destino, mas a tabela não está publicada no site da cooperativa. Por isso, confirme o valor antes de embarcar.

### O metrô 24 horas de sábado leva ao aeroporto?

Não leva. Do sábado para o domingo, as Linhas 1, 2, 3 e 15 do metrô funcionam a madrugada inteira, em caráter experimental até janeiro de 2027. Nesse horário, porém, não há transferência para as linhas de trem, segundo o governo do estado. Então, quem depende do trem para o aeroporto não consegue seguir viagem.

## O que levar dessa conta para o voo de madrugada em Guarulhos?

O voo de madrugada em Guarulhos tem um buraco de transporte entre meia-noite e 4h, todos os dias. Nenhum trem, ônibus ou metrô liga São Paulo ao aeroporto nesse intervalo. Quem decola antes das 8h ou pousa depois da meia-noite depende de táxi, de aplicativo ou do próprio carro.

O carro só resolve se o pátio operar 24 horas com van nesse horário. Antes de reservar, confira isso na ficha. Depois, compare o total com duas corridas de aplicativo nos [estacionamentos no aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos).
$v1$
   where id = 'b6607e32-ebc0-4191-8136-2073b77dc0b2' and md5(body_md) = '208cb401a4f081e27352c75e77e7df7a';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'frescor voo de madrugada: % mudou desde a leitura de 02/12', 'blog_post · voo-de-madrugada-guarulhos · pt · body_md'; end if;
end
$madrugada$;
