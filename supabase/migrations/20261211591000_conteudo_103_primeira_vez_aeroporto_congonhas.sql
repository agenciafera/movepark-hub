-- Conteúdo 103 (pauta 15 de docs/specs/dados/analise-concorrentes-conteudo-2026-11.md), 2 de 5: o guia de 2024
-- "Aeroporto de Congonhas: Informações Completas!" vira "Primeira vez no aeroporto de Congonhas". Atualização, não
-- post novo: o slug é contrato de URL e não muda. Sai a história do aeroporto e a lista de lojas sem fonte.
--
-- Fontes: companhias e check-in da página da Aena em 10/12/2026; horário e regra de exceção depois das 23h pela ANAC
-- (09/09/2026); Linha 17-Ouro pela página do Metrô em 10/12/2026 e pelo comunicado de 29/09/2026; oficial pela
-- tabela da Estapar de 05/09/2026, já citada no post de preço; obra pelo Ministério de Portos e Aeroportos;
-- parceiros do destination_price_index em 10/12/2026 com a data da tabela de cada um; antecedência pela Aena e
-- pela central de ajuda da LATAM. Imagens novas no Higgsfield, placa desfocada. Nada de promessa de transação (ADR-009).
--
-- Trava de md5: só troca o corpo se ele ainda for o de antes (ce59418e0cec9bda1bc5791378451170) ou já for o novo (73de290c068afd37ab93a6a89165c15b).

do $$
declare cur text;
begin
  select md5(body_md) into cur from public.blog_post where slug = 'aeroporto-de-congonhas-informacoes-completas';
  if cur is not null and cur not in ('ce59418e0cec9bda1bc5791378451170', '73de290c068afd37ab93a6a89165c15b') then
    raise exception 'corpo de aeroporto-de-congonhas-informacoes-completas mudou desde a leitura (md5 %)', cur;
  end if;
end $$;

update public.blog_post set
  title = 'Primeira vez no aeroporto de Congonhas: companhias, horário, metrô e onde deixar o carro',
  excerpt = 'Primeira vez no aeroporto de Congonhas: as companhias e o check-in, o horário das 6h às 23h, a Linha 17-Ouro até o terminal, táxi, aplicativo e carro, o estacionamento oficial e os pátios parceiros a pé do embarque.',
  body_md = $corpo$Na primeira vez no aeroporto de Congonhas, a boa notícia é que não existe terminal errado. O CGH tem um terminal de passageiros só, com o check-in das companhias no térreo. A atenção vai para outros três pontos. São eles o horário, das 6h às 23h, o trânsito da zona sul e a obra dentro do prédio. Pela lista da Aena, consultada em 10 de dezembro de 2026, operam ali Azul, GOL, LATAM e Voepass.

Este guia segue a primeira viagem por Congonhas na ordem em que ela acontece. Primeiro, onde o aeroporto fica e como ele funciona. Depois, com quanta antecedência chegar, como ir de metrô, de táxi ou de aplicativo e como ir de carro. Por fim, onde deixar o carro, quanto custa e o que fazer na volta. Os horários vêm do Metrô e da ANAC. Já os preços vêm do motor de reservas da Movepark e da operadora oficial, sempre com data.

![peça da Movepark com cidade de papel, carrinho e avião de papel mostrando o aeroporto de Congonhas dentro da cidade](/images/blog/aeroporto-de-congonhas-informacoes-completas/aeroporto-de-congonhas-dentro-da-cidade.webp)

## Onde fica o aeroporto de Congonhas e qual é o endereço?

O aeroporto de Congonhas fica na Avenida Washington Luís, s/n, na Vila Congonhas, zona sul de São Paulo. O nome oficial é Aeroporto de São Paulo/Congonhas, e o código no bilhete é CGH. Ou seja, ele está dentro da capital, a cerca de 8 km do centro. Os bairros em volta são Campo Belo, Moema e Jabaquara.

Quem chega de outra cidade costuma confundir os dois aeroportos paulistanos. Guarulhos fica em outro município, a cerca de 25 km do centro, e concentra os voos internacionais. Congonhas, por outro lado, é o aeroporto da cidade, com voos nacionais e ponte aérea para o Rio. Por isso, confira o código do bilhete antes de abrir o mapa. CGH é Congonhas, e GRU é Guarulhos.

A administração é da Aena desde 2023. O nome da concessionária aparece nas placas, no site oficial e no painel de voos. Além disso, o prédio passa pela maior reforma da sua história. Então, algumas entradas e corredores mudam de lugar ao longo da obra.

## Quais companhias aéreas operam no aeroporto de Congonhas?

Na primeira vez no aeroporto de Congonhas, a lista de companhias é curta. A página da Aena, consultada em 10 de dezembro de 2026, traz quatro, todas com check-in no térreo.

| Companhia | Código | Onde fica o check-in |
| --- | --- | --- |
| Azul | AD | Terminal de passageiros, térreo |
| GOL | G3 | Terminal de passageiros, térreo |
| LATAM | JJ | Terminal de passageiros, térreo |
| Voepass | 2Z | Terminal de passageiros, térreo |

Na prática, quase todo voo comercial de Congonhas é da Azul, da GOL ou da LATAM. Já a Voepass segue na lista oficial. Mesmo assim, confirme a operação do seu voo com a companhia antes de sair de casa.

### Congonhas tem voo internacional?

Congonhas opera voos nacionais. Em 2026, o governo federal deu parecer favorável a voos internacionais no aeroporto. Mas o próprio Ministério de Portos e Aeroportos disse que o parecer não é a autorização final. Portanto, se o destino é fora do Brasil, o embarque é em Guarulhos ou em Viracopos.

### Por que o check-in no térreo importa na primeira vez?

O térreo concentra os balcões, a fila de despacho de bagagem e os totens de autoatendimento. O embarque e o desembarque, por sua vez, ficam no piso de cima. Quem fez o check-in pelo aplicativo e leva só mala de mão pode subir direto para a inspeção de segurança. Já quem despacha mala passa antes no balcão da companhia, no térreo. Assim, a ordem certa evita subir e descer escada rolante com bagagem.

## Qual é o horário de funcionamento do aeroporto de Congonhas?

O aeroporto de Congonhas funciona das 6h às 23h, e esse horário vale para pousos e decolagens. Em 9 de setembro de 2026, a [ANAC publicou uma regra para conclusão excepcional de operações depois das 23h](https://www.gov.br/anac/pt-br/noticias/2026/congonhas-tera-nova-regra-para-conclusao-excepcional-de-operacoes-apos-as-23h). A própria agência explica que a mudança é contingencial e não altera o horário de operação. Ela serve para eventos extraordinários, como mau tempo.

Na primeira vez no aeroporto de Congonhas, isso tem duas consequências práticas. Primeiro, não existe voo de madrugada em Congonhas, ao contrário de Guarulhos. Depois, o último voo da noite é o que mais sofre com atraso acumulado do dia. Então, se o retorno está marcado para depois das 21h, combine antes a volta para casa. Assim, um atraso ou uma troca de aeroporto não pega você sem plano.

Quem vai buscar alguém precisa de um alerta. O prédio fica aberto além do horário de voo, mas o transporte em volta diminui à noite. O metrô da Linha 17-Ouro, por exemplo, fecha às 22h, como você vê abaixo.

## Com quanta antecedência chegar na primeira vez no aeroporto de Congonhas?

A Aena orienta chegar com pelo menos uma hora de antecedência em voo nacional. Mas quem manda no horário é a companhia aérea. A LATAM, por exemplo, recomenda duas horas para voos nacionais na [central de ajuda sobre antecedência de chegada ao aeroporto](https://www.latamairlines.com/us/pt/central-ajuda/perguntas/check-in/embarque/antecedencia-chegada-aeroporto). Na primeira vez no aeroporto de Congonhas, siga a regra mais folgada das duas.

| Situação | Antecedência sugerida |
| --- | --- |
| Só mala de mão e check-in feito no app | 1h30 antes do voo |
| Mala para despachar | 2h antes do voo |
| Primeiro voo da manhã, entre 6h e 7h | 2h antes, contando a fila de segurança |
| Sexta-feira à tarde ou véspera de feriado | 2h30 antes |

O tempo que mais engana em Congonhas é o de chegar até a porta. O aeroporto fica no meio da cidade, e as avenidas em volta travam no horário de pico. Washington Luís, Bandeirantes e Rubem Berta são as piores. Por isso, entre 7h e 10h e entre 17h e 20h, some 30 a 40 minutos ao trajeto do mapa.

## Como chegar ao aeroporto de Congonhas sem carro?

Na primeira vez no aeroporto de Congonhas sem carro, você tem três caminhos: metrô pela Linha 17-Ouro, táxi e aplicativo. O metrô é a novidade de 2026, e muda a conta de quem mora perto das linhas 5-Lilás e 9-Esmeralda.

| Opção | Horário | Custo | Para quem serve |
| --- | --- | --- | --- |
| Linha 17-Ouro (monotrilho) | segunda a sábado, das 6h às 22h | sem cobrança de tarifa na operação transitória | quem vem da Linha 5-Lilás ou da Linha 9-Esmeralda |
| Táxi | no ponto oficial da saída do desembarque | taxímetro | quem tem bagagem grande |
| Aplicativo | a qualquer hora | varia com a demanda | quem sai de bairro sem metrô |

Os dados da Linha 17-Ouro são da página do Metrô consultada em 10 de dezembro de 2026. Já a tarifa de táxi e de aplicativo muda com o trajeto e o horário. Por isso, a tabela não traz número para elas.

### Como funciona a Linha 17-Ouro até o aeroporto de Congonhas?

A Linha 17-Ouro é um monotrilho que termina na Estação Aeroporto de Congonhas. Ela parte da Estação Morumbi, integrada à Linha 9-Esmeralda da CPTM. No caminho, ela passa por Chucri Zaidan, Vila Cordeiro, Campo Belo, Vereador José Diniz e Brooklin Paulista. Em Campo Belo, a integração é com a Linha 5-Lilás. Depois do aeroporto, a linha segue até a Estação Washington Luís.

A linha abriu em março de 2026. Depois, ganhou horário ampliado em 30 de setembro, segundo o [comunicado do Metrô sobre o novo horário da Linha 17-Ouro](https://www.metro.sp.gov.br/2026/09/29/metro-amplia-horario-da-linha-17-ouro-a-partir-desta-quarta-feira-30/). Desde então, ela funciona de segunda a sábado, das 6h às 22h. A operação ainda é transitória e sem tarifa.

Duas regras pegam quem usa a linha pela primeira vez. Primeiro, ela não abre aos domingos. Depois, ela fecha às 22h, antes do último voo da noite. Então, quem volta no domingo ou desembarca tarde precisa de táxi ou aplicativo.

### Onde pegar táxi e aplicativo em Congonhas?

O táxi fica no ponto oficial na saída do desembarque. O aplicativo, por sua vez, tem área de embarque própria, sinalizada dentro do terminal. Como o ponto pode mudar durante a obra, siga as placas do aeroporto. O pino do mapa às vezes marca a rua do lado de fora.

## Como chegar de carro ao aeroporto de Congonhas na primeira vez?

De carro, na primeira vez no aeroporto de Congonhas, o acesso principal é a Avenida Washington Luís, em frente ao terminal. Quem vem do centro costuma usar o corredor da 23 de Maio e da Rubem Berta. Já quem vem da Marginal Pinheiros entra pela Avenida dos Bandeirantes ou pelas ruas internas do Campo Belo.

No GPS, digite "Aeroporto de Congonhas embarque" para cair no meio-fio certo. Lembre que o meio-fio serve só para descer passageiro e mala. O agente de trânsito tira quem fica parado ali. Assim, se o carro vai ficar durante a viagem, vá direto para o estacionamento escolhido.

Para quem vai buscar alguém, o caminho mais tranquilo é esperar num pátio próximo ou no estacionamento oficial. Dar voltas na Washington Luís, em horário de pico, consome mais tempo do que a própria espera.

## Onde deixar o carro na primeira vez no aeroporto de Congonhas?

Na primeira vez no aeroporto de Congonhas, você tem duas escolhas boas para o carro. Uma é o estacionamento oficial, dentro do terminal. A outra é um pátio no Campo Belo ou na Vila Congonhas. Aliás, Congonhas tem uma vantagem rara: os pátios ficam tão perto que dá para ir a pé até o embarque. Dos 10 endereços que a Movepark mapeou, seis ficam a menos de 800 metros do terminal.

A vaga de rua não entra na lista. O entorno é zona azul, com tempo curto e fiscalização, e o bairro é residencial. Para qualquer viagem de mais de algumas horas, a rua sai mais cara e mais arriscada que um pátio fechado.

### Quanto custa o estacionamento oficial de Congonhas?

O estacionamento oficial de Congonhas funciona 24 horas dentro do terminal. Segundo a Aena, a operação é da Estapar. Em 5 de setembro de 2026, a tabela da operadora mostrava três faixas, com preço promocional por cota diária.

| Faixa | Preço em 05/09/2026 |
| --- | --- |
| Diária avulsa | a partir de R$ 44,90 |
| Pacote de 2 a 5 diárias | a partir de R$ 85,90 |
| Pacote de 6 a 10 diárias | a partir de R$ 149,90 |

O pacote é o detalhe que quase ninguém conhece na primeira viagem. Nas viagens de dois a cinco dias, ele derruba o custo por dia para menos de R$ 18,00. Para isso, ainda precisa haver vaga na cota promocional. Por outro lado, acima de dez diárias o oficial não publica pacote, e o pátio de fora passa a ganhar.

### Quanto custa um pátio parceiro em Congonhas?

A Movepark tem duas unidades parceiras em Congonhas, as duas com vaga coberta e abertas 24 horas. Os valores abaixo saem do motor de reservas da Movepark, consultado em 10 de dezembro de 2026. Cada linha traz a data da tabela do parceiro.

| Parceiro | Distância do terminal | 1 diária | 7 diárias | 15 diárias | 30 diárias | Tabela de |
| --- | --- | --- | --- | --- | --- | --- |
| [Aerovalet](/estacionamentos/aeroporto-congonhas/aerovalet) | 738 m | R$ 43,98 | R$ 269,36 | R$ 500,35 | R$ 692,80 | 02/12/2026 |
| [Plenty Park](/estacionamentos/aeroporto-congonhas/plenty-park) | 863 m | mínimo de 3 | R$ 195,30 | R$ 403,50 | R$ 507,00 | 17/11/2026 |

O Aerovalet fica na Rua Vieira de Morais, 2110, no Campo Belo. O Plenty Park fica na Rua Nhu-Guaçu, 211, na Vila Congonhas, e pede estadia mínima de três diárias. Nas duas unidades, a reserva fecha no site do próprio parceiro. A ficha de cada uma mostra o valor do seu período. Para comparar com os pátios sem parceria, veja o [guia dos estacionamentos próximos ao aeroporto de Congonhas](/blog/guia-completo-dos-estacionamentos-proximos-ao-aeroporto-de-congonhas/). Ele lista os 10 endereços, com distância e tarifa conferida na fonte.

### Oficial ou pátio de fora: qual escolher na primeira vez?

A resposta depende de quantos dias o carro vai ficar parado. Para uma viagem curta, de dois a cinco dias, o pacote do oficial costuma vencer, se ainda houver vaga promocional. Já numa semana, o Plenty Park sai por R$ 195,30, pela tabela de 17 de novembro de 2026. Assim, ele fica perto do pacote oficial de 6 a 10 diárias. Acima de quinze dias, o pátio de fora ganha sem disputa, porque o oficial não publica pacote longo.

| Duração da viagem | Melhor caminho na primeira vez |
| --- | --- |
| Algumas horas, para buscar alguém | oficial, pela hora |
| 2 a 5 dias | pacote do oficial, se houver cota |
| 6 a 10 dias | compare o pacote oficial com o Plenty Park |
| 15 dias ou mais | pátio de fora |

O preço completo, com a tabela de todos os pátios, está no post sobre [o preço do estacionamento no aeroporto de Congonhas](/blog/preco-estacionamento-aeroporto-congonhas/).

## Precisa de van para ir do pátio ao terminal de Congonhas?

Na primeira vez no aeroporto de Congonhas, quase ninguém precisa de van. As duas unidades parceiras ficam a menos de 900 metros do embarque, e nenhuma delas declara traslado na ficha. Na prática, são de 10 a 12 minutos de caminhada com mala de rodinha. A passarela de acesso ao terminal segue aberta durante a obra.

Para quem viaja com criança pequena, muita bagagem ou dificuldade de locomoção, a caminhada pode pesar. Nesse caso, pergunte ao pátio, na hora da reserva, se ele leva o passageiro até o terminal. Antes de entregar a chave, confira o passo a passo de [como deixar o carro no aeroporto de Congonhas](/blog/deixar-o-carro-no-aeroporto-de-congonhas/).

## O que fazer no desembarque de Congonhas na volta?

Na volta da primeira vez no aeroporto de Congonhas, o desembarque fica no mesmo terminal do embarque. A esteira de bagagem aparece no painel, ao lado do número do voo. Ao sair, a sequência da primeira vez é simples:

1. **Pegue a mala na esteira indicada no painel.** O número sai também no aplicativo da companhia.
2. **Escolha a saída pelo seu próximo passo.** Táxi e aplicativo têm área própria, e a passarela leva para a Washington Luís.
3. **Se o carro está num pátio, avise que pousou.** Assim, o carro fica pronto quando você chega.
4. **Caminhe até o pátio ou vá ao caixa do oficial.** No oficial, o pagamento é na saída, e no pátio parceiro vale o que você reservou.

### E se o voo de volta atrasar em Congonhas?

As duas unidades parceiras de Congonhas abrem 24 horas. Então, o atraso não deixa o carro preso do lado de fora. A ficha de cada uma declara tolerância de 60 minutos. Ou seja, passar desse prazo pode gerar cobrança extra, conforme a política da unidade. Para contar a diária nesse caso, veja [o que fazer quando o voo atrasa e o carro está no estacionamento](/blog/voo-atrasou-estacionamento-aeroporto/).

## O que muda com a obra do aeroporto de Congonhas?

O aeroporto de Congonhas vive a maior reforma da sua história. Segundo o [Ministério de Portos e Aeroportos](https://www.gov.br/portos-e-aeroportos/pt-br/assuntos/noticias/2026/02/governo-federal-e-aena-anunciam-r-9-2-bilhoes-em-investimentos-para-11-aeroportos-do-pais), Governo Federal e Aena anunciaram R$ 2,6 bilhões para o aeroporto. O terminal de passageiros vai para 135 mil metros quadrados, e as pontes de embarque sobem de 12 para 19. A conclusão está prevista para junho de 2028.

Na primeira vez no aeroporto de Congonhas, a obra tem dois efeitos. Primeiro, o trânsito em frente ao terminal fica mais lento, principalmente no pico. Depois, corredores e acessos mudam de lugar ao longo das fases da obra. Então, siga a sinalização provisória e reserve 15 minutos a mais dentro do prédio.

## Checklist da primeira vez no aeroporto de Congonhas

Antes de sair de casa para a primeira vez no aeroporto de Congonhas, passe por esta lista:

- Confira que o bilhete diz **CGH**, e não GRU.
- Faça o check-in no aplicativo da companhia, se ela permitir.
- Some de 30 a 40 minutos ao trajeto se for horário de pico.
- Se vai de metrô, confirme que não é domingo e que chega antes das 22h.
- Escolha onde deixar o carro antes de sair, e não na porta do aeroporto.
- Para estadia longa, compare o pacote oficial com os pátios parceiros.
- Salve o endereço do pátio no celular para achar o carro na volta.
- Leve documento oficial com foto, que a companhia pede no embarque.

## Perguntas frequentes sobre a primeira vez no aeroporto de Congonhas

### Quantos terminais tem o aeroporto de Congonhas?

O aeroporto de Congonhas tem um terminal de passageiros só. O check-in fica no térreo, e o embarque, no piso de cima. Por isso, não existe risco de ir ao terminal errado, como em Guarulhos. Na lista da Aena de 10 de dezembro de 2026, Azul, GOL, LATAM e Voepass dividem o mesmo prédio.

### O aeroporto de Congonhas funciona de madrugada?

Não. O aeroporto de Congonhas opera das 6h às 23h. Em setembro de 2026, a ANAC criou uma regra para concluir operações depois das 23h. Ela vale só em caso excepcional, como mau tempo. Portanto, quem precisa de voo de madrugada em São Paulo embarca em Guarulhos, e não em Congonhas.

### Dá para ir de metrô ao aeroporto de Congonhas?

Dá, pela Linha 17-Ouro, que vai da Estação Morumbi à Estação Aeroporto de Congonhas. A integração é com a Linha 9-Esmeralda, no Morumbi, e com a Linha 5-Lilás, em Campo Belo. Segundo o Metrô, a linha funciona de segunda a sábado, das 6h às 22h, ainda sem tarifa. Aos domingos, ela não abre.

### Dá para ir a pé do estacionamento ao terminal de Congonhas?

Dá, e é uma das vantagens de Congonhas. As duas unidades parceiras da Movepark ficam a 738 e a 863 metros do terminal. Com mala de rodinha, são de 10 a 12 minutos de caminhada. Como nenhuma das duas declara traslado na ficha, a caminhada é o caminho padrão.

### Quanto custa estacionar na primeira vez no aeroporto de Congonhas?

Depende dos dias. No oficial, a diária avulsa partia de R$ 44,90 em 5 de setembro de 2026. O pacote de 2 a 5 diárias partia de R$ 85,90. No pátio parceiro, uma diária no Aerovalet sai por R$ 43,98, pela tabela de 2 de dezembro de 2026. Já a semana no Plenty Park custa R$ 195,30, pela tabela de 17 de novembro.

### Congonhas é mais caro para estacionar que Guarulhos?

Na diária avulsa, costuma ser. Em Guarulhos, a diária do parceiro mais barato partia de R$ 24,99 em 2 de dezembro de 2026. Na mesma data, Congonhas cobrava R$ 43,98. Em compensação, Congonhas dispensa a van, porque os pátios ficam a menos de um quilômetro. Ou seja, você economiza de 20 a 40 minutos no dia.

## Reserve o estacionamento da primeira viagem por Congonhas

Para fechar a primeira vez no aeroporto de Congonhas sem surpresa, abra o [guia de estacionamentos do aeroporto de Congonhas](/estacionamentos/aeroporto-congonhas). Lá aparecem o Aerovalet e o Plenty Park, com distância e tipo de vaga. O preço é o que o sistema cobra de verdade. Se a viagem for por Guarulhos, o [guia da primeira vez no aeroporto de Guarulhos](/blog/guia-completo-sobre-o-aeroporto-de-guarulhos/) cobre os três terminais.
$corpo$,
  cover_image_url = '/images/blog/aeroporto-de-congonhas-informacoes-completas/primeira-vez-no-aeroporto-de-congonhas.webp',
  meta_title = 'Primeira vez no aeroporto de Congonhas: o guia do CGH',
  meta_description = 'Primeira vez no aeroporto de Congonhas: companhias, horário e metrô. Diária a partir de R$ 43,98 em dezembro de 2026. Compare e reserve na Movepark.',
  category_id = (select id from public.blog_category where slug = 'guias')
where slug = 'aeroporto-de-congonhas-informacoes-completas';

insert into public.blog_post_tag (post_id, tag_id)
select p.id, t.id
  from public.blog_post p
  join public.blog_tag t on t.slug in ('estrutura')
 where p.slug = 'aeroporto-de-congonhas-informacoes-completas'
on conflict do nothing;
