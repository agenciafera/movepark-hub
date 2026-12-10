-- Conteúdo 101 (pauta 13 de docs/specs/dados/analise-concorrentes-conteudo-2026-11.md): valet no
-- aeroporto, como funciona e quando compensa.
--
-- Portão da pauta: só sai se algum parceiro declarar valet na ficha. Aeropark e Aerovalet de
-- Guarulhos vendem o Valet Estação Aeromóvel (tabela de 03/12/2026, mínimo de 2 diárias), então
-- passou. Nos outros destinos com parceiro, nenhuma ficha declara valet, e o post diz isso.
--
-- Portão de canibalização (10/12/2026): nenhum post é dono da intenção "valet no aeroporto". O
-- valet aparece em seções curtas de vários posts de Guarulhos (preço, terminal 3, van no
-- desembarque, carro danificado); o post linka esses em vez de repetir.
--
-- Preços do destination_price_index em 10/12/2026, com a data da tabela de cada parceiro. Oficial
-- de GRU (Standard) pela tabela de 01/12/2026 registrada em docs/specs/rotina-mensal-frescor.md.
-- Ponto de entrega e 6 minutos até o T3 pela página do valet da Aerovalet (white-label da
-- Movepark); horário e paradas do Aeromóvel pelo g1 de 30/09/2026, o mesmo do post da van. O
-- preço do valet oficial do aeroporto não entra: nenhuma fonte primária conferida o publica.
-- Imagens do Higgsfield, com placas, logos e sinalização desfocadas.
--
-- Idempotente: upsert do post pelo slug, tags com `on conflict do nothing`.

insert into public.blog_post (
  slug, title, excerpt, body_md, cover_image_url, meta_title, meta_description,
  destination_id, author_name, author_id, category_id, is_published, published_at)
values (
  'valet-no-aeroporto-como-funciona-e-quando-compensa',
  'Valet no aeroporto: como funciona, quanto custa e quando compensa',
  'Como funciona o valet no aeroporto de Guarulhos, da entrega do carro na estação da CPTM ao Aeromóvel até o terminal, quanto custa de 2 a 31 diárias e quando ele compensa contra a vaga comum e o estacionamento oficial, com preços de dezembro de 2026.',
  $corpo$Valet no aeroporto é o serviço em que um manobrista recebe o seu carro, guarda no pátio e devolve na volta. Você não procura vaga nem espera van. Em Guarulhos, o valet da Aeropark e da Aerovalet custa a partir de R$ 83,22 por 2 diárias, o mínimo. Em 30 diárias, custa R$ 469,16, na tabela de 3 de dezembro de 2026. Sai mais barato que o estacionamento oficial em todas as durações, mas mais caro que a vaga comum dos parceiros na maioria delas.

Este guia explica como o valet funciona na prática, quanto custa em cada duração e em quais viagens ele compensa. Os preços vêm do motor de reservas da Movepark, consultado em 10 de dezembro de 2026. Cada valor traz a data da tabela do parceiro.

![manobrista recebendo a chave do carro de um viajante com mala no valet em Guarulhos](/images/blog/valet-no-aeroporto-como-funciona-e-quando-compensa/valet-no-aeroporto-entrega-da-chave-manobrista.webp)

## O que é valet no aeroporto e o que muda em relação à vaga comum?

O valet no aeroporto troca a parte chata da chegada por uma entrega de chave. Na vaga comum, chamada de self-park, você dirige até o pátio e estaciona. Depois, tranca o carro e pega a van até o terminal. No valet, você entrega o carro a um manobrista num ponto combinado, e ele cuida do resto.

A diferença aparece em quatro pontos:

| O que muda | Vaga comum (self-park) | Valet |
| --- | --- | --- |
| Quem estaciona o carro | Você | O manobrista |
| Quem fica com a chave | Você | O estacionamento |
| Onde o carro é entregue | Na vaga, dentro do pátio | No ponto de entrega do valet |
| Como você chega ao terminal | Van do estacionamento | Depende do valet; em Guarulhos, o Aeromóvel |

Fonte: fichas das unidades na Movepark e página do valet da Aerovalet, consultadas em 10 de dezembro de 2026.

Em outras palavras, o valet vende tempo e menos etapas, não uma vaga melhor. Por isso, a pergunta certa não é se ele vale a pena em geral. A pergunta é quanto custa, na sua viagem, pular a vaga e a van.

### Que formatos de valet existem?

O valet no aeroporto aparece, em geral, em três formatos. A diferença está no ponto onde o carro troca de mãos:

- **no meio-fio do terminal:** você para na frente do embarque e entrega o carro ali;
- **num ponto de encontro:** você entrega o carro num lugar combinado fora do terminal, como a estação da CPTM em Guarulhos;
- **dentro do pátio:** você dirige até o estacionamento, e o manobrista guarda o carro numa vaga que você não escolhe.

Antes de reservar, confira em qual formato está o valet que você escolheu. É o formato que diz onde você entrega e onde retira o carro.

## Como funciona o valet no aeroporto de Guarulhos, passo a passo?

O valet no aeroporto de Guarulhos vendido pela Aeropark e pela Aerovalet se chama Valet Estação Aeromóvel. Você não vai até o pátio. Entrega o veículo ao manobrista no acesso da Estação Aeroporto-Guarulhos, da CPTM, e segue de Aeromóvel até o terminal. Segundo a página do valet da Aerovalet, o trajeto até o Terminal 3 leva 6 minutos.

Na ida, o caminho tem quatro etapas:

1. **Reserve com antecedência**, com a hora de entrega e a de retirada do carro.
2. **Dirija até o acesso da Estação Aeroporto-Guarulhos (CPTM)**, que é o ponto de entrega do valet.
3. **Entregue o carro ao manobrista**, depois de conferir o estado dele junto com o atendente.
4. **Pegue o Aeromóvel** até o Terminal 1, 2 ou 3, com as malas.

Na volta, o caminho é o inverso. Você pega o Aeromóvel no seu terminal até a parada de integração com a CPTM e encontra o manobrista na estação. Ou seja, o ponto de entrega e o de retirada são o mesmo.

### O que é o Aeromóvel de Guarulhos?

O Aeromóvel de Guarulhos é o trem leve que liga a estação da CPTM aos três terminais do aeroporto. A reportagem do [g1 sobre o Aeromóvel de Guarulhos](https://g1.globo.com/sp/sao-paulo/noticia/2026/09/30/aeromovel-de-guarulhos-amplia-circulacao-na-grande-sp-e-passa-a-funcionar-no-mesmo-horario-dos-trens-da-cptm.ghtml) é de 30 de setembro de 2026. Segundo ela, o trem é gratuito e funciona todos os dias, das 4h à meia-noite. Além disso, tem quatro paradas: integração com a CPTM, Terminal 1, Terminal 2 e Terminal 3.

Na prática, o Aeromóvel faz no valet o papel que a van faz na vaga comum. A diferença é que você não depende da van do pátio. Depende da frequência do trem e do horário em que ele roda.

### E se o voo pousar de madrugada?

Entre a meia-noite e as 4h, o Aeromóvel não roda. Assim, o caminho entre o terminal e a estação fica sem o trem. Por isso, quem volta de madrugada deve combinar com o valet, antes de reservar, como vai ser a devolução do carro. A ficha do parceiro na Movepark não declara um esquema próprio para essa faixa de horário.

Para quem pousa de madrugada com frequência, a vaga comum com van pode ser mais simples. As fichas da Pare Seguro e da Aeropark declaram van a cada 30 minutos, e as duas unidades funcionam 24 horas. O post sobre [voo de madrugada em Guarulhos](/blog/voo-de-madrugada-guarulhos/) mostra as opções de trem, ônibus e van nesse horário.

## Quanto custa o valet no aeroporto de Guarulhos?

O valet no aeroporto de Guarulhos custa o mesmo na Aeropark e na Aerovalet. São R$ 41,61 por diária de 2 a 7 diárias e, depois, preço fechado por faixa. A estadia mínima é de 2 diárias, então o valet não vende diária avulsa. Os valores abaixo são da tabela de 3 de dezembro de 2026.

| Diárias | Total do valet | Por dia |
| --- | --- | --- |
| 2 | R$ 83,22 | R$ 41,61 |
| 3 | R$ 124,83 | R$ 41,61 |
| 5 | R$ 208,05 | R$ 41,61 |
| 7 | R$ 291,27 | R$ 41,61 |
| 10 | R$ 291,27 | R$ 29,13 |
| 15 | R$ 399,60 | R$ 26,64 |
| 17 | R$ 399,60 | R$ 23,51 |
| 20 | R$ 469,16 | R$ 23,46 |
| 30 | R$ 469,16 | R$ 15,64 |
| 31 | R$ 484,53 | R$ 15,63 |

Fonte: motor de reservas da Movepark, consultado em 10 de dezembro de 2026, com a tabela do [valet da Aeropark](/estacionamentos/aeroporto-guarulhos/aeropark) e do [valet da Aerovalet](/estacionamentos/aeroporto-guarulhos/aerovalet) de 3 de dezembro de 2026.

### Como ler as faixas do valet?

A tabela do valet de Guarulhos tem quatro faixas fechadas, e cada uma muda o preço por dia:

- **de 2 a 7 diárias:** R$ 41,61 por diária, somadas uma a uma;
- **de 7 a 10 diárias:** R$ 291,27 no total, então as diárias 8, 9 e 10 não custam nada a mais;
- **de 11 a 17 diárias:** R$ 399,60 no total;
- **de 18 a 30 diárias:** R$ 469,16 no total, e a partir da 31ª, R$ 15,37 por diária a mais.

Por isso, o valet barateia muito na estadia longa. Em 30 diárias, ele sai a R$ 15,64 por dia, menos de 40% do preço por dia da viagem curta. Afinal, a manobra acontece duas vezes, na entrega e na retirada, e não uma vez por dia.

### Vale reservar até o fim da faixa?

Vale quando a data de volta é incerta. Em Guarulhos, reservar 10 diárias de valet custa o mesmo que 7, e 17 custam o mesmo que 11. Se você reservou 7 e a viagem esticar para 9, a diária extra segue a regra do parceiro. A ficha não declara essa regra. Assim, reservar até o fim da faixa protege a volta sem mudar o preço.

## Valet ou vaga comum: quando o valet no aeroporto compensa?

O valet no aeroporto compensa sempre contra o estacionamento oficial de Guarulhos e, na estadia longa, também contra a vaga coberta da Aeropark. Contra a vaga descoberta da Pare Seguro, que é a mais barata da praça, o valet custa mais em toda duração. A tabela compara as principais opções nas durações mais comuns.

| Diárias | Valet (Aeropark e Aerovalet) | Pare Seguro descoberta | Aeropark coberta | Aerovalet coberta | Oficial Standard |
| --- | --- | --- | --- | --- | --- |
| 2 | R$ 83,22 | R$ 31,80 | R$ 53,80 | R$ 74,98 | R$ 164,00 |
| 7 | R$ 291,27 | R$ 76,30 | R$ 174,30 | R$ 188,93 | R$ 481,00 |
| 15 | R$ 399,60 | R$ 199,90 | R$ 373,50 | R$ 350,75 | R$ 502,00 |
| 17 | R$ 399,60 | R$ 199,90 | R$ 423,30 | R$ 350,75 | R$ 502,00 |
| 20 | R$ 469,16 | R$ 199,90 | R$ 478,00 | R$ 388,60 | R$ 528,00 |
| 30 | R$ 469,16 | R$ 199,90 | R$ 717,00 | R$ 388,60 | R$ 528,00 |

Fontes: motor de reservas da Movepark, consultado em 10 de dezembro de 2026, com as tabelas da Pare Seguro de 1º de dezembro, da Aerovalet de 2 de dezembro, da Aeropark de 13 de novembro e do valet de 3 de dezembro de 2026. Oficial Standard pela tabela do GRU Airport vigente desde 1º de dezembro de 2026.

### O que a tabela mostra?

A comparação do valet no aeroporto de Guarulhos com as outras vagas tem três leituras:

- **Contra o oficial:** o valet custa menos em toda duração. São R$ 80,78 a menos em 2 diárias, R$ 189,73 em 7, R$ 102,40 em 15 e R$ 58,84 em 30, contra o Standard.
- **Contra a coberta dos parceiros:** a coberta da Aerovalet sai mais barata que o valet em todas as durações da tabela. Já a da Aeropark perde para o valet em 17 diárias e de 20 a 30. Em 30 diárias, a diferença chega a R$ 247,84.
- **Contra a descoberta mais barata:** a Pare Seguro cobra menos em toda duração. Em 7 diárias, o valet custa R$ 214,97 a mais; em 30, R$ 269,26 a mais.

Além disso, em 30 diárias o valet fica abaixo até da vaga descoberta da Aeropark, que custa R$ 537,00. É o único caso em que o valet ganha de uma vaga descoberta de parceiro.

### Quanto custa o tempo que o valet economiza?

Na viagem curta, o valet custa de R$ 8,24 a R$ 51,42 a mais que a vaga comum dos parceiros em 2 diárias. Em troca, você pula a espera da van e os 10 minutos de traslado. As fichas da Pare Seguro e da Aeropark declaram van a cada 30 minutos. No valet, o Aeromóvel leva 6 minutos até o Terminal 3, segundo a página do valet da Aerovalet.

Ou seja, a conta é de tempo e de risco de atraso. Se a van acabou de sair, a espera pode chegar a meia hora. Num embarque apertado, essa meia hora decide se você despacha a mala com folga ou corre até o portão.

Veja a conta numa viagem de 5 diárias, nas tabelas de novembro e dezembro de 2026:

| Opção em 5 diárias | Total | Quanto o valet custa a mais |
| --- | --- | --- |
| Valet (Aeropark e Aerovalet) | R$ 208,05 | - |
| Aerovalet coberta | R$ 187,45 | R$ 20,60 |
| Aeropark descoberta | R$ 99,50 | R$ 108,55 |
| Pare Seguro descoberta | R$ 79,50 | R$ 128,55 |

Fonte: motor de reservas da Movepark, consultado em 10 de dezembro de 2026.

Contra a coberta da Aerovalet, a diferença é pequena: R$ 20,60 na viagem inteira. Nesse caso, o valet troca a van por um trem de 6 minutos quase pelo mesmo preço. Já contra a descoberta mais barata, a conta passa de R$ 100,00. Aí o valet só compensa se o tempo de embarque pesar de verdade.

![viajante e manobrista conferindo juntos a lataria do carro antes da entrega ao manobrista no aeroporto](/images/blog/valet-no-aeroporto-como-funciona-e-quando-compensa/valet-no-aeroporto-vistoria-do-carro.webp)

## Para quem o valet no aeroporto faz mais sentido?

O valet no aeroporto faz mais sentido para quem quer chegar ao terminal com menos etapas e aceita pagar por isso. Em Guarulhos, ele é a escolha natural em quatro situações:

- **Embarque com horário apertado:** sem van para esperar, o tempo entre a entrega do carro e o terminal fica mais previsível.
- **Família com criança e bagagem:** você descarrega as malas uma vez, na estação, em vez de tirar tudo do carro no pátio e colocar na van.
- **Estadia de um mês:** em 30 diárias, o valet custa R$ 469,16, abaixo da descoberta e da coberta da Aeropark e do Standard do oficial.
- **Quem embarca no Terminal 3:** o Aeromóvel para nos três terminais, e o T3 é a última parada.

Por outro lado, o valet faz menos sentido em três casos. Primeiro, para quem viaja um dia só, porque o valet exige 2 diárias. Depois, para quem volta entre a meia-noite e as 4h, sem o Aeromóvel. Por fim, para quem não gosta de entregar a chave a outra pessoa. Essa preferência é legítima.

### O valet compensa na viagem a trabalho?

Na viagem a trabalho, o valet compensa quando o horário do voo vale mais que a diferença de preço. Em 3 diárias, o valet custa R$ 124,83, na tabela de 3 de dezembro de 2026. A vaga descoberta da Aeropark custa R$ 59,70, na tabela de 13 de novembro. São R$ 65,13 a mais. Antes de escolher, confira se a empresa reembolsa só a opção mais barata. O post sobre [nota fiscal do estacionamento no aeroporto](/blog/nota-fiscal-estacionamento-aeroporto-viagem-a-trabalho/) explica como pedir o reembolso.

## O que conferir antes de entregar a chave no valet no aeroporto?

Antes de entregar a chave no valet no aeroporto, faça a volta no carro com o manobrista. Afinal, no valet é o estacionamento que dirige o carro. Por isso, a prova do estado dele na entrega vale ainda mais. Gastar cinco minutos na estação evita uma discussão longa na volta.

Siga esta lista na entrega:

- **Fotos dos quatro lados**, com data e hora, antes de passar a chave;
- **Painel**, com a quilometragem e o nível de combustível na mesma foto;
- **Danos anteriores**, apontados ao manobrista e anotados na vistoria, se houver formulário;
- **Objetos de valor**, fora do carro: documento, eletrônico e sacola não ficam no banco;
- **Chave reserva**, guardada em casa, nunca no porta-luvas.

Na retirada, repita a volta antes de entrar no carro. Se a quilometragem subiu muito, anote e fotografe. Quilometragem alta indica uso do carro e entra na reclamação.

### Quem responde se o carro voltar com dano?

No valet, quem estava com o carro entre a entrega e a devolução é o estacionamento. Por isso, um dano que aparece nesse intervalo é responsabilidade dele, e as fotos da entrega são a prova principal. O passo a passo de como registrar e reclamar está no post sobre [carro danificado no estacionamento do aeroporto](/blog/carro-danificado-estacionamento-aeroporto/).

Guarde também o e-mail de confirmação da reserva, com a unidade, a data e o horário. Ele fica junto com as fotos, na mesma pasta do celular.

## Quais erros mais atrapalham quem usa o valet no aeroporto?

Os erros que mais atrapalham quem usa o valet no aeroporto acontecem antes da viagem, na hora de reservar. Quase todos têm solução simples:

- **Reservar pela hora do voo:** o carro chega à estação antes da decolagem e sai depois da bagagem. Use a hora da entrega e a da retirada.
- **Reservar um dia só:** em Guarulhos, o valet exige 2 diárias, então a reserva de um dia não fecha.
- **Esquecer o horário do Aeromóvel:** quem pousa depois da meia-noite fica sem o trem até a estação.
- **Ir até o pátio:** o ponto de entrega é a estação da CPTM, não o endereço da unidade.
- **Parar na faixa errada:** reservar 7 diárias quando a viagem pode esticar custa o mesmo que reservar 10.

Além disso, vale salvar o contato da unidade no celular antes de sair de casa. Se o trânsito atrasar a chegada à estação, você avisa o valet no caminho.

## Existe valet no aeroporto em outras cidades?

Entre os parceiros da Movepark, o valet no aeroporto existe hoje só em Guarulhos, com a Aeropark e a Aerovalet. O retrato é de 10 de dezembro de 2026. Nos outros aeroportos com parceiro, as unidades vendem vaga coberta, descoberta ou avulsa:

| Aeroporto | Parceiros na Movepark | Valet na ficha |
| --- | --- | --- |
| [Guarulhos (GRU)](/estacionamentos/aeroporto-guarulhos) | Aeropark, Aerovalet e Pare Seguro | Sim, na Aeropark e na Aerovalet |
| [Congonhas (CGH)](/estacionamentos/aeroporto-congonhas) | Plenty Park e Aerovalet | Não |
| [Viracopos (VCP)](/estacionamentos/aeroporto-viracopos) | Virapark e Garageinn | Não |
| [Confins (CNF)](/estacionamentos/aeroporto-confins) | BePark | Não |
| [Afonso Pena (CWB)](/estacionamentos/aeroporto-curitiba) | Abbapark e Nationpark | Não |

Fonte: fichas das unidades na Movepark, consultadas em 10 de dezembro de 2026.

Fora da rede de parceiros, há valet em outros aeroportos. No Galeão, por exemplo, o NLR Parking cobrava R$ 48,00 a diária com valet na pesquisa Movepark de agosto de 2026. O dado está no post dos [estacionamentos baratos no aeroporto do Galeão](/blog/top-5-estacionamentos-baratos-aeroporto-galeao/). Nesses casos, confirme o preço e o ponto de entrega direto com o estacionamento antes de ir.

## Perguntas frequentes sobre valet no aeroporto

### Quanto custa o valet no aeroporto de Guarulhos?

O valet no aeroporto de Guarulhos custa R$ 83,22 por 2 diárias, o mínimo. Em 7 diárias, custa R$ 291,27, na tabela de 3 de dezembro de 2026. Em 15 diárias, custa R$ 399,60, e em 30, R$ 469,16. O preço é o mesmo na Aeropark e na Aerovalet.

### Onde entrego o carro no valet de Guarulhos?

No acesso da Estação Aeroporto-Guarulhos, da CPTM. Ali você entrega o carro ao manobrista e segue de Aeromóvel até o Terminal 1, 2 ou 3. Na volta, você retira o carro no mesmo ponto.

### O valet funciona de madrugada em Guarulhos?

O Aeromóvel, que liga a estação aos terminais, funciona das 4h à meia-noite, segundo o g1 em setembro de 2026. Quem pousa entre a meia-noite e as 4h deve combinar a devolução com o valet antes de reservar.

### Dá para reservar valet por um dia só?

Não em Guarulhos. O valet da Aeropark e da Aerovalet exige estadia mínima de 2 diárias. Para um dia, a Aerovalet vende a vaga descoberta por R$ 24,99, na tabela de 2 de dezembro de 2026.

### O valet é mais barato que o estacionamento oficial de Guarulhos?

Sim, em toda duração. Em 15 diárias, o valet custa R$ 399,60. O Standard do oficial custa R$ 502,00, na tabela vigente desde 1º de dezembro de 2026. Já a vaga descoberta da Pare Seguro, a R$ 199,90 em 15 diárias, custa menos que os dois.

### Quem fica com a chave do carro no valet?

O estacionamento. No valet, a chave fica com a equipe que guarda o carro até a sua volta. Por isso, faça fotos do carro e do painel na entrega e deixe a chave reserva em casa.

## O que levar dessa conta antes de reservar?

Antes de escolher o valet no aeroporto, faça três perguntas:

- quantas diárias a viagem dá, e se vale reservar até o fim da faixa do valet;
- a que horas o voo de volta pousa, por causa do horário do Aeromóvel;
- quanto vale, na sua viagem, pular a van, contra a diferença para a vaga comum.

O preço vivo de cada unidade está nos [estacionamentos no aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos). A comparação completa entre as vagas da praça está no post sobre o [preço do estacionamento no aeroporto de Guarulhos](/blog/preco-estacionamento-aeroporto-guarulhos-saiba-tudo-aqui/). Para quem embarca no T3, veja o post sobre o [estacionamento no Terminal 3 de Guarulhos](/blog/estacionamento-terminal-3-aeroporto-guarulhos/).
$corpo$,
  '/images/blog/valet-no-aeroporto-como-funciona-e-quando-compensa/valet-no-aeroporto.webp',
  'Valet no aeroporto: como funciona e quanto custa',
  'Valet no aeroporto: como funciona a entrega do carro e quando compensa. Em Guarulhos, a partir de R$ 83,22 em 2 diárias. Compare e reserve pela Movepark.',
  (select id from public.destination where slug = 'aeroporto-internacional-de-sao-paulo-guarulhos'),
  'diego',
  (select id from public.blog_author where id = '8e0ca440-3cae-48c9-aee6-0164678355b5'),
  (select id from public.blog_category where slug = 'guias'),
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
  join public.blog_tag t on t.slug in ('valet', 'economia', 'seguranca')
 where p.slug = 'valet-no-aeroporto-como-funciona-e-quando-compensa'
on conflict do nothing;
