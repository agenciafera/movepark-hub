-- Conteúdo 98 (pauta 10 de docs/specs/dados/analise-concorrentes-conteudo-2026-11.md): como escolher
-- um site de reserva de estacionamento, em checklist, sem citar concorrente.
--
-- Publicado direto: as três imagens já estão em /images/blog/como-escolher-site-de-reserva-de-estacionamento/ (Higgsfield; placas,
-- logo do carro, folha no capô e plaquinhas desfocados). Checklist tirado do texto do Decreto 7.962/2013
-- (Planalto, arts. 2º, 4º e 5º) e da página do Banco Central sobre o MED do PIX (80 dias), consultados em
-- 09/12/2026. Prazos de cancelamento copiados da página /cancelamento (atualizada em 10/11/2026), sempre
-- restritos às reservas fechadas no checkout da Movepark. Onde a reserva fecha sai de location.checkout_mode
-- (3 unidades hub, 8 external em 09/12/2026). Preço online e balcão de 7 diárias do destination_price_index
-- em 09/12/2026, com a data da tabela de cada parceiro; distâncias do PostGIS até o ponto do aeroporto.
-- Nada de promessa de transação (ADR-009).
--
-- Idempotente: upsert do post pelo slug, tags com `on conflict do nothing`.

insert into public.blog_post (
  slug, title, excerpt, body_md, cover_image_url, meta_title, meta_description,
  destination_id, author_name, author_id, category_id, is_published, published_at)
values (
  'como-escolher-site-de-reserva-de-estacionamento',
  'Como escolher um site de reserva de estacionamento no aeroporto: o checklist',
  'Como escolher um site de reserva de estacionamento no aeroporto: o checklist de dez itens do Decreto 7.962/2013 e do Banco Central, com CNPJ, preço final contra balcão, regra de cancelamento, PIX e confirmação.',
  $corpo$Um site de reserva de estacionamento confiável mostra quem vende a vaga, com CNPJ e endereço. Ele também mostra o preço final igual ao do pagamento e a data da tabela. A regra de cancelamento aparece antes de você pagar, e o PIX cai em nome da empresa. Quase tudo isso é obrigação do Decreto 7.962/2013, que regula o comércio eletrônico. Na Movepark, 7 diárias em Guarulhos custam a partir de R$ 76,30 na tabela de 1º de dezembro de 2026.

Este guia transforma a lei em um checklist de dez itens, que você confere em cinco minutos antes de pagar. Cada item diz onde olhar no site e qual é o sinal de alerta. Os exemplos de preço vêm do motor de reservas da Movepark, consultado em 9 de dezembro de 2026. Vale para qualquer aeroporto, e também para o site do próprio estacionamento.

## Qual é o checklist para escolher um site de reserva de estacionamento?

O checklist para escolher um site de reserva de estacionamento tem dez itens. Os seis primeiros saem do artigo 2º do Decreto 7.962/2013, que lista o que todo site de venda precisa mostrar em local de destaque. Os outros saem do artigo 4º, sobre atendimento, e da regra do Banco Central para o PIX. A tabela resume onde conferir cada um.

| Item | Onde conferir no site | Sinal de alerta |
| --- | --- | --- |
| 1. Nome da empresa e CNPJ | rodapé, termos de uso ou página "sobre" | nenhum CNPJ em lugar nenhum |
| 2. Endereço e contato | rodapé ou página de contato | só um número de WhatsApp |
| 3. Quem fecha a reserva | ficha do estacionamento, antes de pagar | você não sabe se paga ao site ou ao pátio |
| 4. Preço final com taxas | resumo antes do pagamento | taxa que aparece só na última tela |
| 5. Data da tabela de preço | ficha ou página de preços | preço sem data nenhuma |
| 6. Regra de cancelamento | resumo antes do pagamento | regra que só aparece depois de pagar |
| 7. Dados do pátio | ficha do estacionamento | sem endereço, sem distância, sem van |
| 8. Quem recebe o PIX | tela do aplicativo do banco | PIX para pessoa física |
| 9. Confirmação e voucher | e-mail ou área do cliente | nada chega depois do pagamento |
| 10. Atendimento que responde | canal de contato do site | pergunta sem resposta antes de reservar |

Fonte: artigos 2º, 4º e 5º do Decreto 7.962/2013 e página do Banco Central sobre segurança no PIX, consultados em 9 de dezembro de 2026.

As próximas seções explicam cada item. A ordem segue a da compra: primeiro você confere quem vende, depois o preço, depois a regra, e só então paga.

## Quem vende a vaga no site de reserva de estacionamento?

No site de reserva de estacionamento, a vaga pode ser vendida pelo próprio site ou pelo estacionamento. Essa diferença decide quem cancela, quem devolve o dinheiro e quem atende quando algo dá errado. Por isso o primeiro item do checklist é descobrir, antes de pagar, onde a reserva fecha.

Existem três formatos comuns. O site do próprio estacionamento vende a vaga dele. O comparador mostra várias opções e manda você para o site de cada pátio. Já a plataforma de reserva cobra no próprio checkout e repassa ao estacionamento. Alguns sites misturam os formatos, conforme a unidade.

A Movepark é um exemplo do formato misto. Em 9 de dezembro de 2026, eram 11 unidades parceiras listadas. Em 3 delas, a reserva fecha no checkout da Movepark: Pare Seguro, em Guarulhos, e Abbapark e Nationpark, em Curitiba. Nas outras 8, a reserva fecha no site do próprio estacionamento. É o caso de Aeropark, Aerovalet, BePark, Garageinn, Plenty Park e Virapark.

| Onde a reserva fecha | Quem cobra | Quem cancela e devolve | Exemplos na Movepark |
| --- | --- | --- | --- |
| Checkout da plataforma | a plataforma | a plataforma, pela regra dela | Pare Seguro, Abbapark, Nationpark |
| Site do estacionamento | o estacionamento | o estacionamento, pela regra dele | Aeropark, Aerovalet, BePark, Garageinn, Plenty Park, Virapark |

Fonte: cadastro de unidades da Movepark e [política de cancelamento da Movepark](/cancelamento), consultados em 9 de dezembro de 2026.

### Por que isso muda o cancelamento?

A regra de cancelamento muda conforme quem cobrou. A página de cancelamento da Movepark diz isso com todas as letras. Os prazos dela valem para reservas fechadas no checkout da Movepark. Quando a reserva fecha no site ou no WhatsApp do estacionamento, vale a política que ele informou.

Então, num site de formato misto, a mesma tela de busca leva a duas regras diferentes. Confira na ficha de cada unidade onde a reserva fecha. Se o site não diz, pergunte antes de pagar.

## Como conferir o CNPJ e o endereço do site?

O CNPJ e o endereço do site de reserva de estacionamento costumam estar no rodapé ou nos termos de uso. O artigo 2º do Decreto 7.962/2013 obriga todo site de venda a mostrar o nome empresarial, o CNPJ, o endereço físico e o eletrônico em local de destaque. Se você não acha nenhum dos três, o site já falhou no primeiro item.

Com o CNPJ na mão, faça duas conferências rápidas. Primeiro, consulte o número no cartão de CNPJ da Receita Federal, que é público. Ali aparecem a razão social, a situação cadastral e o endereço. Depois, compare essa razão social com o nome que aparece no PIX, item explicado mais abaixo.

A Movepark, por exemplo, mostra o CNPJ no rodapé de todas as páginas: Movepark Tecnologia Ltda, CNPJ 68.183.164/0001-35. O texto completo do decreto está no [Decreto 7.962/2013, no site do Planalto](https://www.planalto.gov.br/ccivil_03/_ato2011-2014/2013/decreto/d7962.htm), em vigor desde 2013.

Um detalhe evita confusão. O CNPJ do site e o do estacionamento podem ser diferentes, e isso é normal numa plataforma. Já um site sem CNPJ nenhum, ou que mostra um nome e cobra em outro, merece desconfiança.

## O preço do site de reserva de estacionamento é o preço final?

O preço do site de reserva de estacionamento precisa ser o preço final, com toda taxa já somada. Pelo artigo 2º do Decreto 7.962/2013, o preço tem que discriminar qualquer despesa adicional ou acessória. Taxa de serviço, taxa de conveniência ou seguro cobrado à parte têm que aparecer antes do pagamento, e não na última tela.

Na prática, compare três números. O primeiro é o total da sua janela, e não a diária, porque muitos pátios mudam a diária conforme o número de dias. O segundo é o total no resumo antes de pagar. Por fim, o terceiro é o valor que aparece no aplicativo do banco ou na fatura. Os três têm que bater.

### O que é o preço de balcão?

O preço de balcão é o valor que o estacionamento cobra de quem chega sem reserva. Muitos sites mostram esse preço ao lado do preço online, para você ver a diferença. Na Movepark, a ficha mostra o balcão ao lado do total da reserva. A tabela abaixo traz os dois para 7 diárias nos cinco aeroportos com parceiro.

| Aeroporto | Estacionamento | Vaga | 7 diárias online | 7 diárias no balcão | Tabela de |
| --- | --- | --- | --- | --- | --- |
| Guarulhos | [Pare Seguro](/estacionamentos/aeroporto-guarulhos/pare-seguro) | descoberta | R$ 76,30 | R$ 83,30 | 01/12/2026 |
| Guarulhos | [Aerovalet](/estacionamentos/aeroporto-guarulhos/aerovalet) | descoberta | R$ 125,93 | R$ 151,13 | 02/12/2026 |
| Guarulhos | [Aeropark](/estacionamentos/aeroporto-guarulhos/aeropark) | descoberta | R$ 132,30 | R$ 158,76 | 13/11/2026 |
| Congonhas | [Plenty Park](/estacionamentos/aeroporto-congonhas/plenty-park) | coberta | R$ 195,30 | R$ 349,30 | 17/11/2026 |
| Viracopos | [Virapark](/estacionamentos/aeroporto-viracopos/virapark) | coberta | R$ 209,30 | R$ 280,00 | 03/12/2026 |
| Confins | [BePark](/estacionamentos/aeroporto-confins/bepark) | coberta | R$ 200,00 | R$ 315,00 | 06/10/2026 |
| Curitiba | [Abbapark](/estacionamentos/aeroporto-curitiba/abbapark) | descoberta | R$ 132,30 | R$ 147,00 | 01/12/2026 |
| Curitiba | [Nationpark](/estacionamentos/aeroporto-curitiba/nationpark) | descoberta | R$ 153,30 | R$ 170,33 | 01/12/2026 |

Fonte: motor de reservas da Movepark, consultado em 9 de dezembro de 2026, com a data da tabela de cada parceiro.

A diferença entre online e balcão varia muito. Na Pare Seguro, em Guarulhos, são R$ 7,00 em 7 diárias. Já na Plenty Park, em Congonhas, são R$ 154,00 na mesma semana. Por isso o balcão serve de referência, e não de promessa. Confira os dois números na ficha da unidade, na data da sua viagem. Se a dúvida é entre deixar o carro ou ir de aplicativo, a conta está no post sobre [deixar o carro no aeroporto ou ir de Uber](/blog/vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber/).

## O site mostra a data da tabela de preço?

Um bom site de reserva de estacionamento mostra a data da tabela de preço de cada pátio. Estacionamento de aeroporto muda tabela com frequência, às vezes mais de uma vez por mês. Sem data, você não sabe se o número da tela é de hoje ou de três meses atrás.

A data importa ainda mais em comparadores que coletam preço de outros sites. Nesse formato, o preço da tela pode estar velho, e o valor cobrado no site do pátio pode ser outro. Por isso confira se o total do comparador bate com o total no site onde a reserva fecha.

Na Movepark, o [índice de preços dos estacionamentos de aeroporto](/precos) mostra a data da tabela de cada unidade. Em 9 de dezembro de 2026, por exemplo, a Pare Seguro estava na tabela de 1º de dezembro e a Aeropark na de 13 de novembro. Já a BePark, em Confins, seguia na de 6 de outubro de 2026.

## A regra de cancelamento aparece antes de pagar?

A regra de cancelamento de um site de reserva de estacionamento tem que aparecer antes do pagamento. O artigo 4º do Decreto 7.962/2013 pede um sumário do contrato antes da contratação, com destaque para as cláusulas que limitam direitos. Já o artigo 5º pede que o site informe como exercer o direito de arrependimento.

Na prática, procure quatro respostas antes de pagar:

- até quando dá para cancelar com reembolso integral;
- para onde o dinheiro volta e em quanto tempo;
- o que acontece se você sair antes do fim da reserva;
- se dá para mudar as datas sem cancelar.

A página de cancelamento da Movepark responde essas quatro perguntas para as reservas fechadas no checkout dela. Lá, as Tarifas Básica e Flex aceitam cancelamento até 24 horas antes do check-in. A Superflex aceita até 1 minuto antes. Segundo a mesma página, o PIX volta em até 1 dia útil e o cartão em até duas faturas.

A mesma página também diz o que não volta. Depois do check-in não há reembolso, nem das diárias que sobraram se você retirar o carro antes. Esse tipo de cláusula é justamente o que o decreto manda destacar, e é o que você precisa ler antes de pagar.

![pessoa lendo a regra de cancelamento no celular antes de pagar a reserva no site de reserva de estacionamento](/images/blog/como-escolher-site-de-reserva-de-estacionamento/site-reserva-estacionamento-cancelamento.webp)

## Que dados do pátio o site de reserva precisa mostrar?

O site de reserva de estacionamento precisa mostrar os dados que você usa no dia da viagem. São eles o endereço, a distância até o terminal, o tipo de vaga, a estadia mínima e a frequência da van. O artigo 2º do Decreto 7.962/2013 chama isso de características essenciais do serviço e de restrições à fruição da oferta.

A estadia mínima é a restrição que mais pega gente de surpresa. Vários pátios cobram pelo menos 2 ou 3 diárias, mesmo para quem fica um dia. Se o site não mostra a estadia mínima, o preço de uma diária na tela pode não existir.

A tabela abaixo mostra o que as fichas de Guarulhos declaram na Movepark. A distância é em linha reta até o aeroporto, calculada pelo endereço de cada unidade.

| Estacionamento | Distância até o aeroporto | Van declarada | Traslado declarado | Estadia mínima |
| --- | --- | --- | --- | --- |
| [Aeropark](/estacionamentos/aeroporto-guarulhos/aeropark) | 2,67 km | a cada 30 minutos | 10 minutos | 2 diárias |
| [Pare Seguro](/estacionamentos/aeroporto-guarulhos/pare-seguro) | 4,27 km | a cada 30 minutos | 10 minutos | 2 diárias na descoberta, 3 na coberta |
| [Aerovalet](/estacionamentos/aeroporto-guarulhos/aerovalet) | 4,55 km | não declara | não declara | não declara na descoberta |

Fonte: fichas das unidades na Movepark, consultadas em 9 de dezembro de 2026.

Quando a ficha não declara um dado, o site honesto diz que não declara, em vez de inventar. Se o pátio não tem van, você precisa saber antes de reservar. Para a parte da segurança do carro, a Movepark tem uma página própria sobre [quem responde pelo carro no estacionamento de aeroporto](/estacionamento-de-aeroporto-e-seguro). Em Guarulhos, o ponto de encontro da van em cada terminal está no guia da [van do estacionamento no desembarque de Guarulhos](/blog/van-estacionamento-desembarque-guarulhos/).

## Como pagar a reserva online de estacionamento sem cair em golpe?

Para pagar a reserva online de estacionamento sem cair em golpe, confira quem recebe o dinheiro antes de confirmar. No PIX, o aplicativo do banco mostra o nome e parte do documento de quem recebe. Esse nome tem que bater com a razão social do site ou do estacionamento. Se aparecer o nome de uma pessoa física, pare.

O golpe mais comum no setor é o site falso ou o perfil falso de WhatsApp. Ele copia o nome de um estacionamento conhecido e pede PIX com desconto. Por isso desconfie de três sinais juntos: preço muito abaixo dos outros, pressa para pagar e chave PIX de pessoa física.

![pessoa conferindo no celular o nome de quem recebe o PIX antes de concluir a reserva online de estacionamento](/images/blog/como-escolher-site-de-reserva-de-estacionamento/reserva-online-estacionamento-pix-recebedor.webp)

### Fiz o PIX para um golpista, e agora?

Se você caiu num golpe pelo PIX, acione o Mecanismo Especial de Devolução, o MED, no aplicativo do seu banco. Segundo o Banco Central, o pedido pode ser feito em até 80 dias depois da transação. Quanto antes, maior a chance de o dinheiro ainda estar na conta. O passo a passo está na [página do Banco Central sobre segurança no PIX](https://www.bcb.gov.br/estabilidadefinanceira/pix-seguranca).

No cartão de crédito, o caminho é a contestação da compra com o banco emissor. Além disso, registre um boletim de ocorrência, porque o banco costuma pedir. Guarde os prints da conversa, do site e do comprovante.

## O que a confirmação da reserva precisa trazer?

A confirmação da reserva precisa chegar logo depois do pagamento e trazer o que você mostra na entrada do pátio. O artigo 4º do Decreto 7.962/2013 pede confirmação imediata da compra e o contrato num formato que você consiga guardar. Se nada chegou em alguns minutos, fale com o atendimento antes de sair de casa.

Confira se a confirmação traz estes dados:

- código da reserva;
- nome do estacionamento e endereço da unidade;
- data e hora de entrada e de saída;
- tipo de vaga e valor pago;
- canal de contato da unidade;
- regra de cancelamento que valeu na compra.

Na Movepark, a reserva fechada no checkout gera um voucher com código e QR code, que a unidade escaneia na entrada. Na reserva que fecha no site do estacionamento, a confirmação vem do próprio pátio, no formato dele.

## Como testar o atendimento antes de reservar?

O jeito mais simples de testar o atendimento de um site de reserva de estacionamento é mandar uma pergunta antes de pagar. Pergunte algo que importa para a sua viagem, como a regra da van ou o horário da madrugada. A resposta mostra se existe gente do outro lado e quanto tempo ela leva.

O Decreto 7.962/2013 também cuida disso. O artigo 4º pede atendimento eletrônico capaz de resolver dúvida, reclamação e cancelamento. Além disso, o fornecedor precisa responder em até cinco dias. Para uma viagem marcada, cinco dias é muito, então prefira o site que responde no mesmo dia.

Guarde também o canal do estacionamento, e não só o do site. No dia da viagem, quem chama a van e quem resolve atraso de voo costuma ser a unidade, pelo WhatsApp dela.

## Comparador ou site do próprio estacionamento?

Comparador e site do próprio estacionamento resolvem coisas diferentes. O comparador ajuda a escolher entre vários pátios numa tela só. Já o site do estacionamento fala direto com quem guarda o carro. Uma plataforma que fecha a reserva no próprio checkout fica no meio: compara e também cobra.

| Formato | Ajuda a comparar | Quem cobra | Cuidado principal |
| --- | --- | --- | --- |
| Site do próprio estacionamento | não | o estacionamento | confirmar que o site é mesmo do pátio |
| Comparador que manda para outro site | sim | o estacionamento | conferir se o preço bate no site final |
| Plataforma que cobra no checkout | sim | a plataforma | ler a regra de cancelamento da plataforma |

Fonte: Decreto 7.962/2013 e cadastro de unidades da Movepark, consultados em 9 de dezembro de 2026.

Em todos os formatos, o checklist é o mesmo. Muda só onde você confere cada item. Por exemplo, no comparador, o item do PIX e o da confirmação são conferidos no site do estacionamento, porque é lá que você paga.

## Quais são os sinais de alerta num site de reserva de estacionamento?

Os sinais de alerta num site de reserva de estacionamento costumam aparecer juntos. Um só pode ser descuido. Dois ou três ao mesmo tempo pedem que você pare e confira por outro canal.

- nenhum CNPJ no site, nem nos termos de uso;
- preço muito abaixo de todos os outros pátios do mesmo aeroporto;
- pressa para pagar, com desconto que acaba em minutos;
- pagamento por PIX para pessoa física;
- regra de cancelamento que só aparece depois de pagar;
- taxa nova na última tela;
- nenhuma confirmação depois do pagamento;
- contato só por um número de WhatsApp, sem endereço.

Quando bater a dúvida, procure o estacionamento pelo telefone que aparece no perfil dele no Google Maps, e não pelo número que veio no anúncio. Depois confirme se a reserva existe.

## Perguntas frequentes sobre site de reserva de estacionamento

### Como saber se um site de reserva de estacionamento é confiável?

Confira se o site mostra nome da empresa, CNPJ e endereço, como pede o Decreto 7.962/2013. Depois veja se o preço final aparece antes do pagamento, com a data da tabela. A regra de cancelamento também precisa estar clara antes de pagar. Por fim, no PIX, o recebedor tem que ser a empresa, e nunca uma pessoa física.

### É mais barato reservar online ou pagar no balcão?

Nos cinco aeroportos com parceiro da Movepark, o total online de 7 diárias ficou abaixo do balcão em todas as vagas que mostram o balcão, em 9 de dezembro de 2026. A diferença foi de R$ 7,00 na Pare Seguro, em Guarulhos, a R$ 154,00 na Plenty Park, em Congonhas. Confira os dois números na ficha da unidade.

### Quem devolve o dinheiro se eu cancelar a reserva?

Devolve quem cobrou. Se a reserva fechou no checkout da plataforma, vale a regra de cancelamento dela. Se fechou no site do estacionamento, vale a regra do estacionamento. Na Movepark, as Tarifas Básica e Flex aceitam cancelamento até 24 horas antes do check-in, nas reservas fechadas no checkout dela.

### O que fazer se paguei um PIX para um site falso?

Acione o Mecanismo Especial de Devolução, o MED, no aplicativo do seu banco, o quanto antes. Segundo o Banco Central, o prazo é de até 80 dias depois do PIX. Registre também um boletim de ocorrência e guarde os prints do site, da conversa e do comprovante. Depois avise o estacionamento verdadeiro.

### O site precisa mostrar a estadia mínima?

Precisa. O Decreto 7.962/2013 pede informação clara sobre qualquer restrição à fruição da oferta, e a estadia mínima é uma delas. Em Guarulhos, a Aeropark declara mínimo de 2 diárias, e a vaga coberta da Pare Seguro pede 3. Sem esse dado, o preço de uma diária na tela pode não valer.

### Posso reservar pelo WhatsApp do estacionamento?

Pode, e várias unidades fecham reserva por WhatsApp. Nesse caso, confirme que o número é mesmo do estacionamento, pelo site oficial ou pelo perfil do Google Maps. Confira também o nome de quem recebe o PIX e peça a confirmação por escrito, com datas, valor e regra de cancelamento.

## Como fechar a escolha do site de reserva de estacionamento?

Para fechar a escolha do site de reserva de estacionamento, passe pelos dez itens na ordem da compra. Primeiro, quem vende e onde a reserva fecha. Depois, o preço final com data e a regra de cancelamento. Só então pague, conferindo o nome de quem recebe.

Se quiser comparar os pátios do seu aeroporto com esse checklist em mãos, comece pelos [estacionamentos no aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos) ou pelo [índice de preços](/precos). Cada ficha diz onde a reserva fecha, a estadia mínima e a data da tabela.
$corpo$,
  '/images/blog/como-escolher-site-de-reserva-de-estacionamento/como-escolher-site-de-reserva-de-estacionamento.webp',
  'Site de reserva de estacionamento: como escolher (checklist)',
  'Site de reserva de estacionamento: checklist de CNPJ, preço final, cancelamento e PIX. A partir de R$ 76,30 em 7 diárias. Compare e reserve pela Movepark.',
  (select id from public.destination where slug = 'aeroporto-internacional-de-sao-paulo-guarulhos'),
  'diego',
  -- Guarda de replay: o autor só existe em produção. No `db reset` do CI fica nulo.
  (select id from public.blog_author where id = '8e0ca440-3cae-48c9-aee6-0164678355b5'),
  (select id from public.blog_category where slug = 'como-reservar'),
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
  join public.blog_tag t on t.slug in ('reserva-online', 'cancelamento', 'seguranca')
 where p.slug = 'como-escolher-site-de-reserva-de-estacionamento'
on conflict do nothing;
