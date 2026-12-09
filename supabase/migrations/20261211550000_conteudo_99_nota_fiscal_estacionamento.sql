-- Conteúdo 99 (pauta 11 de docs/specs/dados/analise-concorrentes-conteudo-2026-11.md): viagem a
-- trabalho, nota fiscal e reembolso do estacionamento. Só o processo: a Movepark não emite nota da
-- reserva (o Operator mostra Notas fiscais como "Em breve", camada fiscal E0.2), e o texto diz isso.
--
-- Publicado direto: as três imagens já estão em /images/blog/nota-fiscal-estacionamento-aeroporto-viagem-a-trabalho/ (Higgsfield; placas, logos,
-- papéis e letreiros desfocados). Quem emite: item 11.01 da Lei Complementar 116/2003 (Planalto),
-- consultado em 09/12/2026. O comprovante descrito é o do código (voucherFields e Voucher.tsx: vira
-- "Comprovante de estadia" em `completed`). O checkout aceita CPF ou CNPJ do pagador (Step4Payment).
-- Preço de 1 a 3 diárias e van do destination_price_index em 09/12/2026, com a data da tabela de cada
-- parceiro; corrida de UberX reaproveitada do post vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber
-- (dados de 23/11/2026). Nenhuma ficha de parceiro declara emissão de nota, e o post manda perguntar
-- (ADR-009).
--
-- Idempotente: upsert do post pelo slug, tags com `on conflict do nothing`.

insert into public.blog_post (
  slug, title, excerpt, body_md, cover_image_url, meta_title, meta_description,
  destination_id, author_name, author_id, category_id, is_published, published_at)
values (
  'nota-fiscal-estacionamento-aeroporto-viagem-a-trabalho',
  'Nota fiscal do estacionamento no aeroporto: como pedir e garantir o reembolso da viagem a trabalho',
  'Quem emite a nota fiscal do estacionamento no aeroporto (o pátio, com ISS do item 11.01 da LC 116/2003), o que o comprovante de estadia da Movepark traz, como pedir a nota e o que o reembolso da viagem a trabalho costuma exigir, com o preço de 1 a 3 diárias em dezembro de 2026.',
  $corpo$A nota fiscal do estacionamento no aeroporto é emitida por quem presta o serviço, ou seja, pelo próprio estacionamento. Guarda de veículo é serviço municipal, sujeito a ISS, e por isso a nota é eletrônica e sai pelo sistema da prefeitura. A Movepark não emite nota da reserva hoje. Na reserva fechada no checkout dela, você recebe um comprovante com valor, datas e placa. Em Guarulhos, 1 diária custa a partir de R$ 24,99, na tabela de 2 de dezembro de 2026.

Este guia é para quem viaja a trabalho e precisa prestar contas depois. Ele explica quem emite a nota, como pedir, o que o comprovante da Movepark traz e o que o reembolso costuma exigir. No fim, há a conta de uma viagem curta, de 1 a 3 diárias, contra a ida e a volta de aplicativo. Os preços vêm do motor de reservas da Movepark, consultado em 9 de dezembro de 2026.

## Quem emite a nota fiscal do estacionamento no aeroporto?

A nota fiscal do estacionamento no aeroporto é emitida pela empresa que guarda o carro. A Lei Complementar 116/2003 lista "guarda e estacionamento de veículos" no item 11.01 dos serviços sujeitos ao ISS, o imposto municipal sobre serviços. Por isso a nota do estacionamento é uma nota de serviço eletrônica, a NFS-e, emitida no sistema da prefeitura.

Na prática, isso tem duas consequências. Primeiro, quem emite é o estacionamento, e não o site onde você reservou. Segundo, o formato muda de cidade para cidade, porque cada prefeitura tem o seu sistema. Um pátio em Guarulhos e outro em Curitiba seguem regras e prazos municipais diferentes.

O texto da lei está na [Lei Complementar 116/2003, no site do Planalto](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp116.htm), em vigor desde 2003. Para quem viaja, o ponto prático é simples: a nota do estacionamento se pede no estacionamento.

## A Movepark emite nota fiscal da reserva?

A Movepark não emite nota fiscal da reserva de estacionamento hoje, em dezembro de 2026. O que a Movepark entrega, na reserva fechada no checkout dela, é o voucher antes da viagem e o comprovante de estadia depois. A nota fiscal do serviço, quando existir, é pedida ao estacionamento que guardou o carro.

Vale separar os dois formatos de reserva. Em 9 de dezembro de 2026, 3 das 11 unidades parceiras fechavam a reserva no checkout da Movepark: Pare Seguro, em Guarulhos, e Abbapark e Nationpark, em Curitiba. Nas outras 8, a reserva fecha no site do próprio estacionamento. Nesse segundo caso, o comprovante e a nota são do parceiro, no formato dele.

| Onde a reserva fecha | Documento que você recebe | A quem pedir a nota |
| --- | --- | --- |
| Checkout da Movepark | voucher e, depois do check-out, comprovante de estadia | ao estacionamento da reserva |
| Site do estacionamento | confirmação no formato do parceiro | ao estacionamento da reserva |

Fonte: cadastro de unidades da Movepark e área Minhas reservas, consultados em 9 de dezembro de 2026.

Antes de reservar, pergunte à unidade se ela emite a nota da estadia e com quais dados. A resposta muda de pátio para pátio, e nenhuma ficha de parceiro na Movepark declara a emissão de nota em dezembro de 2026.

## O que o comprovante de estadia da Movepark traz?

O comprovante de estadia da Movepark é o PDF da reserva depois do check-out. Ele traz o código da reserva, o estacionamento, a unidade, o endereço, o tipo de vaga, a data e a hora de entrada e de saída, a placa do veículo e o valor pago. Também mostra a data em que a estadia foi concluída.

| Campo do comprovante | Para que serve no reembolso |
| --- | --- |
| Código da reserva | identifica a compra no extrato e na conversa com o suporte |
| Estacionamento e unidade | mostra quem prestou o serviço |
| Endereço | liga o gasto ao aeroporto da viagem |
| Check-in e check-out | prova que as datas batem com a viagem |
| Veículo | mostra a placa do carro que ficou no pátio |
| Valor | o total pago na reserva |

Fonte: campos do voucher e do comprovante gerados pela área Minhas reservas da Movepark, conferidos em 9 de dezembro de 2026.

### Como baixar o comprovante de estadia?

Para baixar o comprovante de estadia, entre em Minhas reservas, abra a reserva e toque em "Gerar voucher". Depois do check-out, o mesmo botão gera o comprovante de estadia, com o selo de estadia concluída e o botão "Baixar PDF". Antes da viagem, o documento é o voucher de entrada, com QR code e valor pago.

O comprovante só existe para reserva fechada no checkout da Movepark. Na reserva feita no site do parceiro, o documento é a confirmação enviada pelo próprio estacionamento.

![pessoa guardando no celular o comprovante de estacionamento depois de retirar o carro no aeroporto](/images/blog/nota-fiscal-estacionamento-aeroporto-viagem-a-trabalho/comprovante-estacionamento-aeroporto-celular.webp)

## Como pedir a nota fiscal do estacionamento no aeroporto?

Para pedir a nota fiscal do estacionamento no aeroporto, combine antes da viagem e confirme na saída. O melhor momento é antes de reservar, quando você ainda pode escolher outro pátio se a unidade não emitir. Depois, na retirada do carro, confira se a nota foi pedida com os dados certos.

O passo a passo que costuma funcionar:

- pergunte pelo WhatsApp ou telefone da unidade se ela emite nota da estadia;
- informe o CNPJ ou o CPF, a razão social ou o nome e o e-mail que vai receber a nota;
- diga o código da reserva e as datas, para a nota sair com o valor certo;
- na saída, confirme com a equipe que o pedido está registrado;
- quando a nota chegar, confira CNPJ, valor e datas antes de mandar para o financeiro.

### Nota no CPF ou no CNPJ da empresa?

A nota sai no documento que você informar ao estacionamento, e a escolha depende da política da sua empresa. Algumas empresas pedem a nota no CNPJ delas. Outras aceitam no CPF de quem viajou, com o reembolso feito depois. Pergunte ao financeiro antes de viajar, porque corrigir uma nota emitida dá mais trabalho.

No checkout da Movepark, o campo de pagamento pede o CPF ou o CNPJ de quem paga e aceita os dois. O documento informado ali fica gravado na reserva. Ainda assim, a nota do serviço continua sendo pedida ao estacionamento.

## O que precisa constar na nota fiscal do estacionamento no aeroporto?

A nota fiscal do estacionamento no aeroporto precisa identificar quem prestou o serviço, quem contratou, o que foi feito e quanto custou. São esses os campos que o financeiro confere antes de aprovar o reembolso. Se um deles vier errado, o pedido costuma voltar para correção.

| Campo da nota | O que conferir |
| --- | --- |
| Prestador | razão social e CNPJ do estacionamento que guardou o carro |
| Tomador | CNPJ da empresa ou CPF de quem viajou, conforme a política |
| Descrição do serviço | estacionamento, com as datas de entrada e saída e, se possível, a placa |
| Valor | o mesmo total que saiu no pagamento |
| Município | a prefeitura que emitiu a nota, em geral a da cidade do pátio |
| Data de emissão | dentro do período da prestação de contas |

Fonte: item 11.01 da Lei Complementar 116/2003 e campos usuais de uma NFS-e, em 9 de dezembro de 2026.

A descrição é o campo que mais gera dúvida no financeiro. Uma nota escrita só "serviços" não liga o gasto à viagem. Por isso peça ao estacionamento que a descrição traga as datas da estadia e a placa do carro. Com isso, a nota e o comprovante contam a mesma história.

O valor também precisa bater com o pagamento. Se você usou cupom, pagou diária extra ou mudou as datas, a nota deve sair pelo total final. Confira o número com o extrato do PIX ou com a fatura do cartão antes de anexar.

## Que documentos o reembolso do estacionamento costuma pedir?

O reembolso do estacionamento costuma pedir três provas: que o gasto existiu, que ele foi pago e que ele aconteceu na viagem de trabalho. Cada empresa tem a própria política de despesas, então a lista abaixo é o padrão mais comum, e não uma regra.

| Documento | O que ele prova | Onde conseguir |
| --- | --- | --- |
| Nota fiscal de serviço | que o serviço foi prestado e tributado | no estacionamento |
| Comprovante de estadia | datas, placa, unidade e valor | Minhas reservas, na reserva fechada pela Movepark |
| Comprovante de pagamento | que o valor saiu do seu bolso ou do cartão | extrato do PIX ou fatura do cartão |
| Cartão de embarque ou bilhete | que a viagem existiu nas mesmas datas | companhia aérea |

Fonte: campos do comprovante da Movepark e práticas comuns de política de despesas, em 9 de dezembro de 2026.

Na dúvida, mande tudo junto no mesmo pedido de reembolso. O financeiro raramente devolve um pedido por excesso de documento, e devolve muito por falta.

## Quanto custa estacionar numa viagem a trabalho curta?

Estacionar numa viagem a trabalho curta, de 1 a 3 diárias, custa a partir de R$ 24,99 na Aerovalet, em Guarulhos, na tabela de 2 de dezembro de 2026. O preço vale para 1 diária na vaga descoberta. Já 3 diárias custam a partir de R$ 47,70 na Pare Seguro, também em Guarulhos, na tabela de 1º de dezembro de 2026.

Atenção à estadia mínima. Vários pátios não vendem 1 diária e cobram pelo menos 2 ou 3. A tabela mostra o menor preço de cada unidade nos cinco aeroportos com parceiro da Movepark.

| Aeroporto | Estacionamento | Vaga | 1 diária | 2 diárias | 3 diárias | Tabela de |
| --- | --- | --- | --- | --- | --- | --- |
| Guarulhos | [Aerovalet](/estacionamentos/aeroporto-guarulhos/aerovalet) | descoberta | R$ 24,99 | R$ 49,98 | R$ 74,97 | 02/12/2026 |
| Guarulhos | [Pare Seguro](/estacionamentos/aeroporto-guarulhos/pare-seguro) | descoberta | mínimo de 2 | R$ 31,80 | R$ 47,70 | 01/12/2026 |
| Guarulhos | [Aeropark](/estacionamentos/aeroporto-guarulhos/aeropark) | descoberta | mínimo de 2 | R$ 39,80 | R$ 59,70 | 13/11/2026 |
| Congonhas | [Aerovalet](/estacionamentos/aeroporto-congonhas/aerovalet) | coberta | R$ 43,98 | R$ 87,96 | R$ 131,94 | 02/12/2026 |
| Congonhas | [Plenty Park](/estacionamentos/aeroporto-congonhas/plenty-park) | coberta | mínimo de 3 | mínimo de 3 | R$ 95,70 | 17/11/2026 |
| Viracopos | [Virapark](/estacionamentos/aeroporto-viracopos/virapark) | coberta | R$ 40,00 | R$ 65,80 | R$ 98,70 | 03/12/2026 |
| Confins | [BePark](/estacionamentos/aeroporto-confins/bepark) | coberta | R$ 45,00 | R$ 90,00 | R$ 135,00 | 06/10/2026 |
| Curitiba | [Abbapark](/estacionamentos/aeroporto-curitiba/abbapark) | descoberta | mínimo de 3 | mínimo de 3 | R$ 59,70 | 01/12/2026 |
| Curitiba | [Nationpark](/estacionamentos/aeroporto-curitiba/nationpark) | descoberta | mínimo de 3 | mínimo de 3 | R$ 68,70 | 01/12/2026 |

Fonte: motor de reservas da Movepark, consultado em 9 de dezembro de 2026, com a data da tabela de cada parceiro.

Na viagem de um dia só, em Congonhas e em Curitiba, a estadia mínima de 3 diárias pesa. Nesses aeroportos, a opção de 1 diária na tabela é a Aerovalet, em Congonhas. Em Curitiba, nenhum dos dois parceiros vende menos de 3 diárias.

## Estacionamento ou aplicativo: o que sai mais barato para a empresa?

Para a empresa, o estacionamento sai mais barato que o aplicativo quando o aeroporto fica longe e a viagem é curta. Em Guarulhos, 3 diárias custam a partir de R$ 47,70, enquanto uma única corrida de UberX até o terminal custa de R$ 70 a R$ 145 por trecho. Numa viagem de ida e volta, são duas corridas.

| Aeroporto | Menor total em 3 diárias | Corrida de UberX por trecho | Ida e volta de aplicativo |
| --- | --- | --- | --- |
| [Guarulhos (GRU)](/estacionamentos/aeroporto-guarulhos) | R$ 47,70 | de R$ 70 a R$ 145 | de R$ 140 a R$ 290 |
| [Congonhas (CGH)](/estacionamentos/aeroporto-congonhas) | R$ 95,70 | de R$ 20 a R$ 70 | de R$ 40 a R$ 140 |
| [Viracopos (VCP)](/estacionamentos/aeroporto-viracopos) | R$ 98,70 | de R$ 40 a R$ 75 | de R$ 80 a R$ 150 |
| [Confins (CNF)](/estacionamentos/aeroporto-confins) | R$ 135,00 | de R$ 35 a R$ 120 | de R$ 70 a R$ 240 |
| [Afonso Pena (CWB)](/estacionamentos/aeroporto-curitiba) | R$ 59,70 | de R$ 20 a R$ 50 | de R$ 40 a R$ 100 |

Fontes: menor total de 3 diárias do motor de reservas da Movepark, consultado em 9 de dezembro de 2026. Corridas de UberX do post [vale a pena deixar o carro no aeroporto ou ir de Uber](/blog/vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber/), com dados de 23/11/2026.

A comparação acima não inclui o combustível nem o pedágio do carro, que algumas empresas reembolsam por quilômetro rodado. Por isso, em Congonhas e no Afonso Pena, que ficam dentro da cidade, o aplicativo costuma empatar ou ganhar. Já em Guarulhos, o estacionamento ganha com folga mesmo com o combustível na conta.

Outro ponto pesa a favor do estacionamento: um só documento cobre a viagem inteira. Com aplicativo, são dois recibos, e cada um precisa bater com o horário do voo.

## Como a viagem a trabalho muda a escolha do estacionamento?

Na viagem a trabalho, o tempo pesa tanto quanto o preço do estacionamento. Quem tem reunião no destino não pode perder meia hora esperando a van. Por isso, além da diária, olhe a frequência da van, o tempo de traslado e a distância até o terminal, que as fichas da Movepark declaram.

| Aeroporto | Estacionamento | Distância até o aeroporto | Van declarada | Traslado declarado |
| --- | --- | --- | --- | --- |
| Guarulhos | [Aeropark](/estacionamentos/aeroporto-guarulhos/aeropark) | 2,67 km | a cada 30 minutos | 10 minutos |
| Guarulhos | [Pare Seguro](/estacionamentos/aeroporto-guarulhos/pare-seguro) | 4,27 km | a cada 30 minutos | 10 minutos |
| Viracopos | [Virapark](/estacionamentos/aeroporto-viracopos/virapark) | 3,70 km | a cada 15 minutos | não declara |
| Confins | [BePark](/estacionamentos/aeroporto-confins/bepark) | 7,63 km | a cada 20 minutos | 10 minutos |
| Curitiba | [Nationpark](/estacionamentos/aeroporto-curitiba/nationpark) | 1,44 km | a cada 15 minutos | 5 minutos |
| Curitiba | [Abbapark](/estacionamentos/aeroporto-curitiba/abbapark) | 2,57 km | não declara a frequência | 5 minutos |

Fonte: fichas das unidades na Movepark, consultadas em 9 de dezembro de 2026. Distância em linha reta até o aeroporto, pelo endereço de cada unidade.

Em Congonhas, os dois parceiros ficam a menos de 1 km do aeroporto e não declaram van na ficha. Em Guarulhos, a Aerovalet também não declara van. Nesses casos, pergunte à unidade como funciona a chegada antes de reservar.

### Valet compensa na viagem a trabalho?

O valet compensa quando o tempo do embarque vale mais que a diferença de preço. Em Guarulhos, a Aeropark e a Aerovalet cobram R$ 124,83 por 3 diárias de valet, na tabela de 3 de dezembro de 2026. A vaga descoberta da Aeropark custa R$ 59,70 pelas mesmas 3 diárias. A diferença é de R$ 65,13.

Se a empresa reembolsa só o estacionamento mais barato, o valet pode sair do seu bolso. Pergunte ao financeiro antes, e guarde a justificativa se o horário do voo apertar. Para voo de madrugada em Guarulhos, o post sobre [voo de madrugada em Guarulhos](/blog/voo-de-madrugada-guarulhos/) explica como ir e voltar sem depender de aplicativo.

## Que cuidados evitam o reembolso negado?

Os cuidados que evitam o reembolso negado começam antes da viagem. O pedido costuma voltar por três motivos: data que não bate, documento sem os dados da empresa e diária extra sem explicação. Os três têm solução simples se você se antecipar.

- reserve as datas e os horários reais do voo, com uma folga curta na volta;
- confirme com o financeiro se a nota vai no CNPJ ou no CPF;
- guarde o PDF do comprovante e a nota na mesma pasta da viagem;
- peça a nota no mesmo mês, antes do fechamento da prestação de contas;
- se o voo atrasou e houve diária extra, anexe o aviso da companhia aérea.

Sobre a diária extra, a Movepark tem um post próprio sobre [voo atrasado e diária extra no estacionamento do aeroporto](/blog/voo-atrasou-estacionamento-aeroporto/). Ele explica quem paga a diária a mais quando o voo atrasa.

![profissional conferindo o reembolso do estacionamento da viagem a trabalho, com o papel na mão e o notebook aberto](/images/blog/nota-fiscal-estacionamento-aeroporto-viagem-a-trabalho/reembolso-estacionamento-viagem-a-trabalho-notebook.webp)

## E se o estacionamento não emitir nota?

Se o estacionamento não emitir nota, pergunte ao financeiro da empresa quais documentos substituem a nota. Algumas políticas aceitam recibo com o CNPJ do pátio, junto com o comprovante de pagamento. Outras só reembolsam com nota fiscal, e aí vale escolher outro estacionamento antes de reservar.

Por isso a pergunta sobre nota deve vir antes da reserva, e não depois da viagem. Com a resposta na mão, você escolhe entre os pátios do aeroporto o que atende a política da empresa. Se a unidade não responder, trate isso como sinal sobre o atendimento dela.

Na reserva fechada pela Movepark, o comprovante de estadia continua disponível em Minhas reservas, com o valor pago. Ele não substitui a nota fiscal, mas serve de prova de datas e valor para quem aceita recibo.

## Perguntas frequentes sobre nota fiscal do estacionamento no aeroporto

### Quem emite a nota fiscal do estacionamento no aeroporto?

Quem emite é o estacionamento que guardou o carro, porque ele presta o serviço. Guarda e estacionamento de veículos está no item 11.01 da Lei Complementar 116/2003, sujeito ao ISS municipal. Por isso a nota é uma NFS-e, emitida no sistema da prefeitura, e não pelo site onde você reservou.

### A Movepark emite nota fiscal da reserva?

Não, em dezembro de 2026 a Movepark não emite nota fiscal da reserva. Na reserva fechada no checkout dela, você recebe o voucher e, depois do check-out, o comprovante de estadia com datas, placa e valor pago. A nota do serviço é pedida ao estacionamento, de preferência antes de reservar.

### O comprovante de estadia serve para reembolso?

Depende da política da sua empresa. O comprovante de estadia da Movepark mostra o estacionamento, a unidade, as datas de entrada e saída, a placa e o valor pago. Parte das empresas aceita esse comprovante junto com o extrato do pagamento, e outra parte exige nota fiscal. Pergunte ao financeiro antes de viajar.

### Posso pagar a reserva com o CNPJ da empresa?

No checkout da Movepark, o pagamento aceita o CPF ou o CNPJ de quem paga, e o documento fica gravado na reserva. Isso não gera nota fiscal sozinho. Para a nota sair no CNPJ da empresa, informe razão social, CNPJ e e-mail ao estacionamento quando pedir a nota.

### Quando devo pedir a nota ao estacionamento?

Peça antes de reservar, para saber se a unidade emite nota, e confirme na saída do carro. Informe o código da reserva, as datas e os dados de quem vai na nota. Depois, confira CNPJ, valor e datas assim que a nota chegar, porque corrigir uma nota emitida dá mais trabalho.

### Para viagem de um dia, qual estacionamento vende só 1 diária?

Na tabela de dezembro de 2026, vendem 1 diária a Aerovalet em Guarulhos, a partir de R$ 24,99, e em Congonhas, a partir de R$ 43,98. Também vendem a Virapark em Viracopos, a partir de R$ 40,00, e a BePark em Confins, a partir de R$ 45,00. Os demais pedem 2 ou 3 diárias.

## Como organizar a nota fiscal do estacionamento no aeroporto antes da próxima viagem?

Para organizar a nota fiscal do estacionamento no aeroporto antes da próxima viagem, faça três coisas na ordem. Primeiro, pergunte ao financeiro o que o reembolso aceita. Depois, escolha um estacionamento que emita o documento pedido e reserve as datas reais do voo. Por fim, guarde o comprovante e a nota juntos, assim que a viagem acabar.

Para comparar os pátios do seu aeroporto, comece pelos [estacionamentos no aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos) ou pelo [índice de preços dos estacionamentos de aeroporto](/precos). Se você ainda está escolhendo onde reservar, o [checklist para escolher um site de reserva de estacionamento](/blog/como-escolher-site-de-reserva-de-estacionamento/) ajuda a conferir CNPJ, preço final e regra de cancelamento antes de pagar.
$corpo$,
  '/images/blog/nota-fiscal-estacionamento-aeroporto-viagem-a-trabalho/nota-fiscal-estacionamento-aeroporto-viagem-a-trabalho.webp',
  'Nota fiscal do estacionamento no aeroporto: como pedir',
  'Nota fiscal do estacionamento no aeroporto: quem emite e o que o reembolso pede. A partir de R$ 24,99 a diária. Compare e reserve pela Movepark.',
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
  join public.blog_tag t on t.slug in ('reserva-online', 'economia')
 where p.slug = 'nota-fiscal-estacionamento-aeroporto-viagem-a-trabalho'
on conflict do nothing;
