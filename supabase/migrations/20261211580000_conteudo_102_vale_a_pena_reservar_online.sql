-- Conteúdo 102 (pauta 14 de docs/specs/dados/analise-concorrentes-conteudo-2026-11.md): o post de 2023
-- "Como reservar um estacionamento com pagamento antecipado" (4.783 caracteres) vira "Vale a pena reservar
-- estacionamento online?". Atualização, não post novo: o slug é contrato de URL e não muda.
--
-- Preço online e de balcão de 1, 2, 3, 5, 7, 15 e 30 diárias do destination_price_index em 10/12/2026, com a
-- data da tabela de cada parceiro; estadia mínima e tolerância (60 min nas 11 unidades listadas) da ficha;
-- política da Aeropark de location.reservation_policy; prazos da página /cancelamento sempre restritos ao
-- checkout da Movepark. Fonte externa: CDC art. 30 e Decreto 7.962/2013 (Planalto). Imagens novas em
-- /images/blog/como-reservar-um-estacionamento-com-pagamento-antecipado/ (Higgsfield; placas, logos e letreiros desfocados). Nada de promessa de transação (ADR-009).
--
-- Trava de md5: só troca o corpo se ele ainda for o de antes (0d2091f39e7509b693f5c28212573d89) ou já for o novo (c5f33d1cf91765a641637e7eeedd0f3e).

do $$
declare cur text;
begin
  select md5(body_md) into cur from public.blog_post where slug = 'como-reservar-um-estacionamento-com-pagamento-antecipado';
  if cur is not null and cur not in ('0d2091f39e7509b693f5c28212573d89', 'c5f33d1cf91765a641637e7eeedd0f3e') then
    raise exception 'corpo de como-reservar-um-estacionamento-com-pagamento-antecipado mudou desde a leitura (md5 %)', cur;
  end if;
end $$;

update public.blog_post set
  title = 'Vale a pena reservar estacionamento online? Quanto a reserva economiza no aeroporto',
  excerpt = 'Vale a pena reservar estacionamento online? Online contra balcão de 1 a 30 diárias nos cinco aeroportos com parceiro, quando o preço empata, estadia mínima, regra de cancelamento e o passo a passo da reserva.',
  body_md = $corpo$Vale a pena reservar estacionamento online quando a viagem passa de poucos dias. Nos cinco aeroportos com parceiro da Movepark, o total online de 7 diárias ficou abaixo do balcão em todas as unidades, em 10 de dezembro de 2026. Em 30 diárias, a diferença chega a R$ 990,00, na Plenty Park, em Congonhas. Já numa diária só, três unidades cobram o mesmo valor online e no balcão.

Este guia mostra quanto a reserva online economiza em cada aeroporto. Também mostra por que a diferença cresce com a viagem e quando ela não muda nada. Além disso, explica o que muda na regra de cancelamento e como reservar passo a passo. Os preços vêm do motor de reservas da Movepark, consultado em 10 de dezembro de 2026, com a data da tabela de cada parceiro.

![viajante conferindo no celular a reserva online do estacionamento antes de sair de casa para o aeroporto](/images/blog/como-reservar-um-estacionamento-com-pagamento-antecipado/reservar-estacionamento-online-celular-antes-da-viagem.webp)

## Vale a pena reservar estacionamento online ou pagar no balcão?

Na maioria das viagens, vale a pena reservar estacionamento online. O preço de balcão é o que o pátio cobra de quem chega sem reserva. Ele costuma somar a diária cheia, dia após dia. Já a tabela online tem faixas e pacotes que baixam o preço por dia conforme a estadia cresce.

A resposta curta depende de duas coisas:

- **a duração da viagem:** quanto mais diárias, maior a diferença a favor da reserva;
- **a unidade:** em algumas, o preço online e o de balcão são iguais na diária avulsa.

Por isso, a pergunta útil não é se a reserva online vale em geral. A pergunta é quanto ela economiza na sua viagem, naquele pátio. A tabela da próxima seção responde isso para cada parceiro.

## Quanto a reserva online economiza em cada aeroporto?

Nas unidades parceiras da Movepark, a reserva online economiza de R$ 7,00 a R$ 154,00 em 7 diárias. Em 30 diárias, a economia vai de R$ 20,00 a R$ 990,00. A conta é o preço de balcão menos o total online, na vaga mais barata de cada uma. Onde aparece "não vende", a unidade exige estadia mínima e não vende aquela duração online.

| Aeroporto | Estacionamento | Vaga | 1 diária | 3 diárias | 7 diárias | 15 diárias | 30 diárias | Tabela de |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Guarulhos | [Pare Seguro](/estacionamentos/aeroporto-guarulhos/pare-seguro) | descoberta | não vende | R$ 6,00 | R$ 7,00 | R$ 20,00 | R$ 20,00 | 01/12/2026 |
| Guarulhos | [Aerovalet](/estacionamentos/aeroporto-guarulhos/aerovalet) | descoberta | R$ 5,00 | R$ 15,00 | R$ 25,20 | R$ 46,77 | R$ 64,76 | 02/12/2026 |
| Guarulhos | [Aeropark](/estacionamentos/aeroporto-guarulhos/aeropark) | descoberta | não vende | R$ 11,94 | R$ 26,46 | R$ 56,70 | R$ 107,40 | 13/11/2026 |
| Congonhas | [Plenty Park](/estacionamentos/aeroporto-congonhas/plenty-park) | coberta | não vende | R$ 54,00 | R$ 154,00 | R$ 345,00 | R$ 990,00 | 17/11/2026 |
| Congonhas | [Aerovalet](/estacionamentos/aeroporto-congonhas/aerovalet) | coberta | R$ 8,80 | R$ 26,40 | R$ 53,90 | R$ 100,07 | R$ 138,56 | 02/12/2026 |
| Viracopos | [Virapark](/estacionamentos/aeroporto-viracopos/virapark) | coberta | R$ 0,00 | R$ 21,30 | R$ 70,70 | R$ 226,50 | R$ 453,00 | 03/12/2026 |
| Viracopos | [Garageinn](/estacionamentos/aeroporto-viracopos/garageinn) | avulsa | R$ 0,00 | R$ 42,27 | R$ 98,63 | R$ 211,35 | R$ 422,70 | 12/11/2026 |
| Confins | [BePark](/estacionamentos/aeroporto-confins/bepark) | coberta | R$ 0,00 | R$ 0,00 | R$ 115,00 | R$ 275,00 | R$ 950,00 | 06/10/2026 |
| Curitiba | [Abbapark](/estacionamentos/aeroporto-curitiba/abbapark) | descoberta | não vende | R$ 6,63 | R$ 14,70 | R$ 29,83 | R$ 59,67 | 01/12/2026 |
| Curitiba | [Nationpark](/estacionamentos/aeroporto-curitiba/nationpark) | descoberta | não vende | R$ 7,63 | R$ 17,03 | R$ 34,83 | R$ 69,67 | 01/12/2026 |

Fonte: motor de reservas da Movepark, consultado em 10 de dezembro de 2026, com o total online e o preço de balcão de cada ficha.

### Em qual aeroporto vale a pena reservar estacionamento online?

Vale mais a pena reservar estacionamento online em Congonhas, Confins e Viracopos. Em 30 diárias, a Plenty Park cobra R$ 507,00 online e R$ 1.497,00 no balcão. A BePark cobra R$ 400,00 online e R$ 1.350,00 no balcão. Ou seja, nas duas, a reserva custa cerca de um terço do balcão no mês.

Em Guarulhos e em Curitiba, a diferença é menor. Na Pare Seguro, a reserva fica R$ 20,00 abaixo do balcão em 15 e em 30 diárias. Na Abbapark e na Nationpark, o balcão fica cerca de 10% acima do online em toda duração. Mesmo assim, a reserva sai mais barata em todas as durações que essas unidades vendem.

### Por que a diferença cresce com a viagem?

A diferença cresce porque o balcão soma a diária cheia, enquanto a tabela online tem pacotes. Na BePark, por exemplo, o balcão de 30 diárias é exatamente 30 vezes R$ 45,00. A reserva online, por outro lado, cobra R$ 400,00 fechados de 12 a 30 diárias, na tabela de 6 de outubro de 2026.

O mesmo desenho aparece em Viracopos e em Congonhas. No Virapark, o balcão de 30 diárias é 30 vezes R$ 40,00, ou R$ 1.200,00, e a reserva sai por R$ 747,00. Na Plenty Park, o balcão é 30 vezes R$ 49,90. Assim, quanto mais longa a viagem, mais o pacote online se afasta da soma de diárias cheias.

## Vale a pena reservar estacionamento online na vaga coberta?

Sim, vale a pena reservar estacionamento online também na vaga coberta, e a diferença em reais costuma ser maior que na descoberta. A vaga coberta tem diária mais alta, então o mesmo desconto da tabela online vira um número maior. Em Guarulhos, a coberta da Aeropark fica R$ 143,40 abaixo do balcão em 30 diárias, contra R$ 107,40 na descoberta da mesma unidade.

| Aeroporto | Estacionamento | 7 diárias online | 7 diárias no balcão | 30 diárias online | 30 diárias no balcão | Tabela de |
| --- | --- | --- | --- | --- | --- | --- |
| Guarulhos | [Aeropark](/estacionamentos/aeroporto-guarulhos/aeropark) | R$ 174,30 | R$ 209,16 | R$ 717,00 | R$ 860,40 | 13/11/2026 |
| Guarulhos | [Aerovalet](/estacionamentos/aeroporto-guarulhos/aerovalet) | R$ 188,93 | R$ 226,73 | R$ 388,60 | R$ 466,32 | 02/12/2026 |
| Guarulhos | [Pare Seguro](/estacionamentos/aeroporto-guarulhos/pare-seguro) | R$ 272,30 | R$ 300,30 | R$ 420,00 | R$ 461,90 | 01/12/2026 |
| Curitiba | [Abbapark](/estacionamentos/aeroporto-curitiba/abbapark) | R$ 188,30 | R$ 209,22 | R$ 777,00 | R$ 863,33 | 01/12/2026 |
| Curitiba | [Nationpark](/estacionamentos/aeroporto-curitiba/nationpark) | R$ 209,30 | R$ 232,56 | R$ 867,00 | R$ 963,33 | 01/12/2026 |

Fonte: motor de reservas da Movepark, consultado em 10 de dezembro de 2026, vaga coberta de cada unidade.

Na coberta, a escolha da unidade pesa tanto quanto a reserva. Em 30 diárias em Guarulhos, a coberta da Aerovalet custa R$ 388,60 online, e a da Aeropark custa R$ 717,00. Por isso, compare as unidades antes de comparar online e balcão. Se a dúvida é entre cobrir ou não o carro, o post sobre [vaga coberta ou descoberta no aeroporto](/blog/vaga-coberta-ou-descoberta-aeroporto/) faz a conta completa.

## Quanto custa uma semana em Viracopos com e sem reserva?

Uma semana em Viracopos custa de R$ 209,30 a R$ 419,93, conforme a unidade e a forma de pagar. O exemplo mostra que a reserva e a escolha do pátio somam efeitos. Pela tabela de 3 de dezembro de 2026, o Virapark cobra R$ 209,30 online e R$ 280,00 no balcão por 7 diárias. Já a Garageinn, pela tabela de 12 de novembro de 2026, cobra R$ 321,30 online e R$ 419,93 no balcão.

Assim, quem chega sem reserva na Garageinn paga R$ 210,63 a mais do que quem reserva online no Virapark, na mesma semana. Em 15 diárias, a distância cresce: R$ 373,50 online no Virapark contra R$ 899,85 no balcão da Garageinn. Mesmo dentro de uma unidade só, a reserva corta R$ 70,70 no Virapark e R$ 98,63 na Garageinn em 7 diárias.

Antes de fechar, confira também o traslado. Segundo a ficha na Movepark, a Garageinn de Viracopos declara van com trajeto de 3 minutos e saída a cada 15 minutos. O preço vivo das duas unidades está na página dos [estacionamentos no aeroporto de Viracopos](/estacionamentos/aeroporto-viracopos).

![casal guardando as malas no porta-malas antes de ir ao estacionamento do aeroporto com a reserva online feita](/images/blog/como-reservar-um-estacionamento-com-pagamento-antecipado/reserva-online-de-estacionamento-viagem-longa.webp)

## Quando não vale a pena reservar estacionamento online pela diária?

A reserva online não muda o preço na diária avulsa de três unidades. No Virapark, uma diária custa R$ 40,00 online e no balcão. Na Garageinn, R$ 59,99 nos dois. Na BePark, a reserva e o balcão empatam de 1 a 3 diárias, a R$ 45,00 por dia.

Nesses casos, o ganho da reserva não está no preço. Ele está em saber o total antes de sair de casa e em ler a regra de cancelamento antes de pagar. Para quem viaja um dia só e pode mudar de plano, chegar sem reserva pode fazer sentido. Só confira antes se o pátio costuma ter vaga no dia.

### Vale a pena reservar estacionamento online para um fim de semana?

Vale a pena reservar estacionamento online para um fim de semana na maioria das unidades, mas a economia é pequena. Em 2 diárias, a reserva fica R$ 4,00 abaixo do balcão na descoberta da Pare Seguro e R$ 10,00 abaixo na descoberta da Aerovalet, em Guarulhos. No Virapark, a diferença é de R$ 14,20, e na Garageinn, de R$ 28,18. Já na BePark, 2 diárias custam R$ 90,00 nos dois.

Num fim de semana, portanto, a reserva serve mais para fixar o total do que para economizar. Ainda assim, ela deixa o pátio escolhido antes da sexta-feira à noite, quando muita gente viaja ao mesmo tempo.

### E a estadia mínima da reserva?

Cinco unidades não vendem uma diária só online, porque exigem estadia mínima. A tabela abaixo mostra o mínimo de cada uma, na ficha da Movepark em 10 de dezembro de 2026:

| Estacionamento | Aeroporto | Estadia mínima online |
| --- | --- | --- |
| Pare Seguro | Guarulhos | 2 diárias na descoberta, 3 na coberta |
| Aeropark | Guarulhos | 2 diárias |
| Plenty Park | Congonhas | 3 diárias |
| Abbapark | Curitiba | 3 diárias |
| Nationpark | Curitiba | 3 diárias |

Fonte: fichas das unidades na Movepark, consultadas em 10 de dezembro de 2026.

Para uma diária só, as opções que vendem online são a Aerovalet, em Guarulhos, a R$ 24,99, e a de Congonhas, a R$ 43,98. Além delas, o Virapark cobra R$ 40,00, a BePark R$ 45,00 e a Garageinn R$ 59,99. O post sobre a [nota fiscal do estacionamento em viagem a trabalho](/blog/nota-fiscal-estacionamento-aeroporto-viagem-a-trabalho/) compara essas opções na viagem curta.

## O que a reserva online muda além do preço?

Além do preço, a reserva online muda o que você sabe antes da viagem. Você vê o total da estadia, a regra de cancelamento e o endereço do pátio antes de pagar. No balcão, essas informações chegam só na cancela, com o carro na fila.

Na prática, a reserva traz três vantagens que não aparecem na tabela:

- **total conhecido antes:** você fecha o orçamento da viagem sem surpresa na saída;
- **regra lida com calma:** cancelamento, saída antecipada e diária extra ficam claros antes do pagamento;
- **comprovante em mãos:** a confirmação traz a unidade, a data e o horário, o que ajuda em qualquer conversa no pátio.

Por outro lado, a reserva também cria um compromisso. Se a viagem mudar, o dinheiro volta conforme a regra de quem cobrou. Por isso, vale entender essa regra antes de reservar, principalmente com data ainda incerta.

### O que acontece se a viagem mudar?

A regra de cancelamento depende de onde a reserva fecha. Na Movepark, a reserva fecha no checkout da Movepark em três unidades: Pare Seguro, Abbapark e Nationpark. Nas outras, ela fecha no site do próprio estacionamento, e vale a política dele.

Para as reservas fechadas no checkout da Movepark, a [política de cancelamento da Movepark](/cancelamento) diz:

- as Tarifas Básica e Flex aceitam cancelamento até 24 horas antes do check-in;
- a Superflex aceita cancelamento até 1 minuto antes;
- o PIX volta em até 1 dia útil, e o cartão em até duas faturas;
- depois do check-in não há reembolso, nem das diárias que sobrarem.

Nas unidades em que a reserva fecha no site do parceiro, a regra muda de um para outro. A Aeropark é um exemplo, segundo a ficha dela na Movepark. Ela devolve 90% do valor pago com 3 dias ou mais de antecedência e 40% até 48 horas antes. Sem aviso, não há reembolso. Assim, leia a política da unidade na hora de reservar.

### E se o voo atrasar na volta?

Se o voo atrasar e o carro sair depois do horário reservado, entra a diária extra, pela regra da unidade. As 11 unidades parceiras listadas na Movepark declaram tolerância de 60 minutos na ficha, em 10 de dezembro de 2026. Passou disso, a conta segue a tabela. Quem paga essa diferença está explicado no post sobre [voo atrasado e diária extra no estacionamento do aeroporto](/blog/voo-atrasou-estacionamento-aeroporto/).

## Em que casos chegar sem reserva faz sentido?

Chegar sem reserva faz sentido em três situações, e nelas não vale a pena reservar estacionamento online. São casos em que o ganho de preço é pequeno ou em que a regra de cancelamento pesa mais que a economia:

- **Viagem de um dia em unidade que empata:** no Virapark, na Garageinn e na BePark, uma diária custa o mesmo online e no balcão.
- **Data muito incerta:** se a chance de cancelar é alta, uma regra que devolve só parte do valor pode custar mais que a economia.
- **Quando o aplicativo sai mais barato:** para quem mora perto do aeroporto e viaja poucos dias, a ida e a volta de aplicativo podem custar menos que as diárias.

Neste último caso, a conta completa por aeroporto está no post sobre [deixar o carro no aeroporto ou ir de Uber](/blog/vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber/). Ele compara as corridas de cada bairro com o preço das diárias.

## O que a lei garante quando você reserva estacionamento online?

Quando você reserva estacionamento online, o preço anunciado faz parte do contrato. O artigo 30 do [Código de Defesa do Consumidor, no Planalto](https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm), diz que a informação suficientemente precisa sobre o produto ou serviço obriga quem anunciou. Na prática, o total mostrado na tela antes do pagamento é o total que vale.

Além disso, o Decreto 7.962/2013, que regula o comércio eletrônico, pede que o site mostre em destaque quem vende, com CNPJ e endereço. Ele também pede o preço com todas as despesas adicionais discriminadas e as condições da oferta, inclusive restrições. Ou seja, taxa que aparece só na última tela, ou regra de cancelamento escondida, contraria a lei.

Por isso, guarde três provas da reserva online: o print da tela com o total, a confirmação por e-mail e o comprovante do pagamento. Com elas, qualquer divergência na cancela vira conversa com documento, e não com memória. O checklist completo do que conferir no site está no post sobre [como escolher um site de reserva de estacionamento](/blog/como-escolher-site-de-reserva-de-estacionamento/).

## Com quanta antecedência reservar estacionamento online?

Reserve estacionamento online assim que as datas da viagem estiverem firmes. As tabelas dos parceiros mudam com frequência. Em 10 de dezembro de 2026, oito das nove empresas parceiras tinham tabela de novembro ou de dezembro. Só a BePark seguia com a de outubro.

Além disso, cada tabela tem data, e é ela que diz o quanto o número é recente. Na Movepark, a data aparece ao lado do preço na ficha de cada unidade e nos posts do blog. Antes de pagar, confira se o total da tela bate com o da reserva, e guarde a confirmação.

Em feriados, a procura sobe, e reservar cedo evita a pressa de última hora. Os posts sobre o [estacionamento no aeroporto no fim de ano](/blog/estacionamento-aeroporto-fim-de-ano/) e no [Carnaval 2027](/blog/estacionamento-aeroporto-carnaval/) trazem o preço de cada aeroporto nessas datas.

## Como reservar estacionamento online, passo a passo?

Reservar estacionamento online leva poucos minutos. O caminho é o mesmo nos cinco aeroportos com parceiro da Movepark:

1. **Escolha o aeroporto** na página dele, como a dos [estacionamentos no aeroporto de Viracopos](/estacionamentos/aeroporto-viracopos), que lista os pátios com preço e distância.
2. **Informe a entrada e a saída**, com a hora em que o carro chega ao pátio e a hora em que você vai retirá-lo.
3. **Escolha a unidade e a vaga**, coberta, descoberta, avulsa ou valet, conforme o que a unidade vende.
4. **Confira onde a reserva fecha** e leia a regra de cancelamento antes de seguir.
5. **Preencha os dados**, com a placa do carro e um contato que você atende no dia.
6. **Pague e guarde a confirmação**, que chega por e-mail com a unidade, a data e o horário.

Use a hora do carro, não a do voo. O carro entra no pátio horas antes da decolagem e sai depois da bagagem e da van. Se a hora reservada ficar curta, a diferença vira diária extra na volta.

### Que dados ter em mãos para reservar?

Para reservar, tenha em mãos a placa do carro, as datas e horários de entrada e saída e o tipo de vaga. A placa é o que a portaria confere na chegada. Digitada errada, ela pode atrasar a entrada na cancela.

Na hora de escolher o site, o post sobre [como escolher um site de reserva de estacionamento](/blog/como-escolher-site-de-reserva-de-estacionamento/) traz um checklist de dez itens. Ele mostra como conferir o CNPJ, o preço final e o PIX antes de pagar.

## Perguntas frequentes sobre reservar estacionamento online

### É mais barato reservar estacionamento online?

Na maioria dos casos, sim. Em 7 diárias, o total online ficou abaixo do balcão em todas as unidades parceiras da Movepark, em 10 de dezembro de 2026. A diferença foi de R$ 7,00 na Pare Seguro, em Guarulhos, a R$ 154,00 na Plenty Park, em Congonhas.

### Quanto a reserva online economiza numa viagem de um mês?

Em 30 diárias, a reserva online fica de R$ 20,00 a R$ 990,00 abaixo do balcão, conforme a unidade. As maiores diferenças são da Plenty Park, em Congonhas, e da BePark, em Confins. Nas duas, o online custa cerca de um terço do balcão.

### Existe caso em que o preço online e o de balcão são iguais?

Sim, na diária avulsa. No Virapark, uma diária custa R$ 40,00 nos dois. Na Garageinn, R$ 59,99. Na BePark, o preço empata de 1 a 3 diárias, a R$ 45,00 por dia, na tabela de 6 de outubro de 2026.

### Posso reservar uma diária só online?

Depende da unidade. Pare Seguro, Aeropark, Plenty Park, Abbapark e Nationpark exigem estadia mínima de 2 ou 3 diárias. Para uma diária, a Aerovalet de Guarulhos cobra R$ 24,99 online, na tabela de 2 de dezembro de 2026.

### Se eu cancelar, recebo o dinheiro de volta?

Depende de onde a reserva fechou. No checkout da Movepark, as Tarifas Básica e Flex aceitam cancelamento até 24 horas antes do check-in, e a Superflex até 1 minuto antes. No site do parceiro, vale a política dele, que aparece na ficha da unidade.

### Preciso imprimir a confirmação da reserva?

A confirmação chega por e-mail, com a unidade, a data e o horário. Ter o e-mail no celular resolve a conferência na maioria dos pátios. Se a unidade pedir algo diferente, a instrução aparece na própria confirmação.

## O que levar dessa conta antes de reservar?

Antes de decidir se vale a pena reservar estacionamento online, faça três contas rápidas:

- quantas diárias a viagem dá, porque a vantagem da reserva cresce com a duração;
- quanto a unidade escolhida cobra online e no balcão, na ficha dela;
- qual regra de cancelamento vale, conforme a reserva feche na Movepark ou no site do parceiro.

O preço vivo de cada unidade está nas páginas de cada aeroporto, com online e balcão lado a lado. Comece pela dos [estacionamentos no aeroporto de Viracopos](/estacionamentos/aeroporto-viracopos). Para comparar os cinco aeroportos de uma vez, veja o [índice de preços dos estacionamentos de aeroporto](/precos).
$corpo$,
  cover_image_url = '/images/blog/como-reservar-um-estacionamento-com-pagamento-antecipado/vale-a-pena-reservar-estacionamento-online.webp',
  meta_title = 'Vale a pena reservar estacionamento online no aeroporto?',
  meta_description = 'Vale a pena reservar estacionamento online no aeroporto: online contra balcão em 5 aeroportos. A partir de R$ 24,99 a diária. Compare e reserve pela Movepark.'
where slug = 'como-reservar-um-estacionamento-com-pagamento-antecipado';

insert into public.blog_post_tag (post_id, tag_id)
select p.id, t.id
  from public.blog_post p
  join public.blog_tag t on t.slug in ('reserva-online', 'economia', 'cancelamento')
 where p.slug = 'como-reservar-um-estacionamento-com-pagamento-antecipado'
on conflict do nothing;
