-- Conteúdo 103 (pauta 15 de docs/specs/dados/analise-concorrentes-conteudo-2026-11.md), 1 de 5: o guia de 2024
-- "Guia Completo sobre o Aeroporto de Guarulhos" vira "Primeira vez no aeroporto de Guarulhos". Atualização, não
-- post novo: o slug é contrato de URL e não muda. Sai a tabela de avaliações e preços de terceiros sem fonte.
--
-- Fontes: companhias por terminal da página "Localize sua companhia aérea" da GRU Airport em 10/12/2026 (36
-- operações); Aeromóvel pelo g1 de 30/09/2026; trem, EMTU, Airport Bus Service, Guarucoop e Uber como conferidos
-- em 24/11/2026 no post de voo de madrugada; tabela do oficial da GRU Airport de 01/12/2026; parceiros do
-- destination_price_index em 10/12/2026 com a data da tabela de cada um; antecedência pela central de ajuda da
-- LATAM. Imagens novas no Higgsfield. Nada de promessa de transação (ADR-009).
--
-- Trava de md5: só troca o corpo se ele ainda for o de antes (027ba644fab7b2816add6af45d7dabe9) ou já for o novo (e5646e1868f4b4ec56d4e5fa1064ab01).

do $$
declare cur text;
begin
  select md5(body_md) into cur from public.blog_post where slug = 'guia-completo-sobre-o-aeroporto-de-guarulhos';
  if cur is not null and cur not in ('027ba644fab7b2816add6af45d7dabe9', 'e5646e1868f4b4ec56d4e5fa1064ab01') then
    raise exception 'corpo de guia-completo-sobre-o-aeroporto-de-guarulhos mudou desde a leitura (md5 %)', cur;
  end if;
end $$;

update public.blog_post set
  title = 'Primeira vez no aeroporto de Guarulhos: terminal de cada companhia, como chegar e onde deixar o carro',
  excerpt = 'Primeira vez no aeroporto de Guarulhos: o terminal de cada uma das 36 companhias, o Aeromóvel entre terminais, antecedência, trem, ônibus, táxi e aplicativo, estacionamento oficial e parceiro e o que fazer no desembarque.',
  body_md = $corpo$Na primeira vez no aeroporto de Guarulhos, a dúvida que mais atrasa é o terminal. O GRU tem três, e a mesma companhia pode embarcar em dois deles. A LATAM e a Azul, por exemplo, usam um terminal no voo nacional e outro no internacional. Pela lista oficial da GRU Airport, consultada em 10 de dezembro de 2026, a Azul nacional sai do Terminal 1. Já a GOL e a LATAM nacional saem do Terminal 2, e quase todo voo de longa distância sai do Terminal 3.

Este guia resolve a primeira viagem por Guarulhos na ordem em que ela acontece. Primeiro, onde o aeroporto fica e qual é o terminal da sua companhia. Depois, com quanta antecedência chegar, como ir sem carro e como ir de carro. Por fim, onde deixar o carro, quanto custa e o que fazer no desembarque na volta. Os horários de transporte vêm das operadoras. Os preços vêm do motor de reservas da Movepark e da tabela do próprio aeroporto, cada um com a data da consulta.

![passageiros com malas caminhando no saguão de embarque na primeira vez no aeroporto de Guarulhos](/images/blog/guia-completo-sobre-o-aeroporto-de-guarulhos/aeroporto-de-guarulhos-saguao-embarque.webp)

## Onde fica o aeroporto de Guarulhos e qual é o endereço?

O aeroporto de Guarulhos fica na Rodovia Hélio Smidt, s/n, no bairro de Cumbica, em Guarulhos, na Grande São Paulo. O nome oficial é Aeroporto Internacional de São Paulo/Guarulhos, e o código que aparece no bilhete é GRU. Ou seja, ele fica a cerca de 25 km do centro de São Paulo.

Dois detalhes confundem quem vai pela primeira vez. O primeiro é a cidade: o aeroporto atende São Paulo, mas está em outro município. Quem digita "aeroporto de São Paulo" no mapa pode cair em Congonhas. Esse aeroporto fica dentro da capital e opera só voos nacionais. Depois vem o nome comercial. A concessionária usa a marca GRU Airport. Por isso, é esse o nome das placas, do site e do aplicativo.

Para não errar no GPS, digite o terminal, e não o aeroporto. Assim, "Terminal 2 Guarulhos" leva direto ao meio-fio certo. Já o endereço genérico da rodovia deixa você na entrada do complexo, e daí em diante você depende das placas.

## Quantos terminais tem o aeroporto de Guarulhos e qual é o da sua companhia?

O aeroporto de Guarulhos tem três terminais de passageiros: 1, 2 e 3. A lista abaixo traz 36 operações. Ela saiu da página de companhias aéreas da GRU Airport, consultada em 10 de dezembro de 2026. Além disso, a letra do check-in indica a área do balcão dentro do terminal.

| Terminal | Companhias | Área de check-in |
| --- | --- | --- |
| Terminal 1 | Azul (voos nacionais) | A |
| Terminal 2 | GOL (nacional e internacional), Avianca e Arajet | B |
| Terminal 2 | Aerolíneas Argentinas, Air Europa, Boliviana de Aviación, Ethiopian, TAAG, SKY Airline, Flybondi, JetSmart e Royal Air Maroc | C |
| Terminal 2 | LATAM (voos nacionais) | E |
| Terminal 3 | LATAM (voos internacionais) e Delta | F |
| Terminal 3 | Aeroméxico, Copa, Iberia, Lufthansa, Swiss, TAP, Turkish, United, South African e Air China | G |
| Terminal 3 | Azul (voos internacionais), Air Canada, Air France, American Airlines, British Airways, Emirates, KLM, Qatar Airways e ITA Airways | H |

Fonte: página "Localize sua companhia aérea" da GRU Airport, consultada em 10/12/2026. A concessionária muda companhias de terminal de tempos em tempos. Então confira o terminal no bilhete ou no aplicativo da companhia na véspera.

### Qual terminal de Guarulhos é nacional e qual é internacional?

Na primeira vez no aeroporto de Guarulhos, pense assim. O Terminal 1 é da Azul nacional. O Terminal 2 recebe os voos nacionais da GOL e da LATAM, além de internacionais para a América do Sul e alguns outros destinos. Por fim, o Terminal 3 é o dos voos internacionais de longa distância. A regra tem exceções, então a tabela acima é a resposta exata.

### Onde a primeira vez costuma dar errado?

Três casos derrubam quem chega pela primeira vez ao GRU:

- **LATAM em dois terminais.** O voo nacional da LATAM sai do Terminal 2, e o internacional, do Terminal 3. Quem embarca para Lima ou Santiago pela LATAM vai ao T3, e quem vai para Recife vai ao T2.
- **Azul em dois terminais.** O voo nacional da Azul sai do Terminal 1, e o internacional, do Terminal 3. Além disso, o T1 é pequeno e fica separado dos outros dois.
- **Internacional no Terminal 2.** Aerolíneas Argentinas, Air Europa, Ethiopian, TAAG e Royal Air Maroc fazem check-in no T2, e não no T3. O mesmo vale para as companhias de baixo custo da América do Sul.

Na dúvida, o nome do terminal sai no cartão de embarque e no aplicativo da companhia. Conferir ali antes de sair custa um minuto, mas descobrir no meio-fio errado custa a troca de terminal com bagagem.

## Como ir de um terminal para o outro em Guarulhos?

Entre os terminais de Guarulhos, o caminho é o Aeromóvel, um trem leve gratuito. O Aeromóvel funciona todos os dias das 4h à meia-noite, segundo reportagem do [g1 sobre o Aeromóvel de Guarulhos](https://g1.globo.com/sp/sao-paulo/noticia/2026/09/30/aeromovel-de-guarulhos-amplia-circulacao-na-grande-sp-e-passa-a-funcionar-no-mesmo-horario-dos-trens-da-cptm.ghtml), de 30 de setembro de 2026. Além disso, ele tem quatro paradas: integração com a estação de trem, Terminal 1, Terminal 2 e Terminal 3.

O Aeromóvel resolve o erro de terminal, mas cobra tempo. Somando caminhada, espera e trajeto, reserve uns 20 minutos para trocar de terminal com mala. Além disso, entre a meia-noite e as 4h o Aeromóvel não roda. Quem errou de terminal nesse horário depende do traslado interno do aeroporto ou de um táxi.

Já o Terminal 2 e o Terminal 3 ficam lado a lado, e dá para ir a pé entre eles por dentro. O Terminal 1, por outro lado, é o mais distante dos três. Por isso, quem vai do T1 ao T3 a pé com bagagem perde mais tempo do que esperando o Aeromóvel.

## Com quanta antecedência chegar ao aeroporto de Guarulhos?

A LATAM pede apresentação 2 horas antes do voo nacional e 3 horas antes do internacional. A regra está na [central de ajuda da LATAM sobre antecedência](https://www.latamairlines.com/us/pt/central-ajuda/perguntas/check-in/embarque/antecedencia-chegada-aeroporto). As outras companhias também trabalham com prazos parecidos, e o prazo exato da sua está no bilhete.

O prazo da companhia conta a partir do momento em que você **está no terminal**, e não de quando sai de casa. Na primeira vez no aeroporto de Guarulhos, some três blocos antes dele:

1. **O trajeto até o aeroporto.** A Marginal Tietê e a Rodovia Ayrton Senna travam no fim da tarde e na véspera de feriado.
2. **O estacionamento.** Num pátio de fora, conte de 15 a 50 minutos entre entrar e descer no terminal. Reserve cerca de 40.
3. **O erro de terminal.** Na primeira viagem, guarde uns 20 minutos de folga para o caso de descer no terminal errado.

Na prática, um voo nacional às 10h com carro no pátio de fora pede sair de casa entre 6h30 e 7h. Já o internacional às 22h pede chegar ao pátio por volta das 18h. Parece cedo, mas a fila de segurança de Guarulhos num fim de tarde de sexta não liga para o seu cálculo.

## Como chegar ao aeroporto de Guarulhos sem carro?

Sem carro, dá para chegar ao aeroporto de Guarulhos de trem, ônibus, táxi ou aplicativo. O trem e o ônibus custam menos, mas param de madrugada. Os valores e horários abaixo foram conferidos no site de cada operadora em 24 de novembro de 2026, então confira de novo perto da viagem.

| Transporte | Primeiro horário | Último horário | Preço |
| --- | --- | --- | --- |
| Trem Linha 13-Jade | 4h | 0h | R$ 5,40 |
| Ônibus EMTU 257, até o Metrô Tatuapé | 5h10 | 23h10 | R$ 8,35 |
| Airport Bus Service | 6h | 22h50 | de R$ 43,45 a R$ 50,75 |
| Táxi Guarucoop | 24 horas | 24 horas | tabelado, sem tabela publicada |
| UberX | 24 horas | 24 horas | R$ 100 na ida e R$ 105 na volta, em média |

Fontes: Trivia Trens (Linha 13), EMTU (linha 257), Airport Bus Service, Guarucoop e página de aeroporto da Uber, consultadas em 24/11/2026.

### Como funciona o trem para o aeroporto de Guarulhos?

O trem para o aeroporto de Guarulhos é a Linha 13-Jade, operada pela Trivia Trens. Ela chega à Estação Aeroporto-Guarulhos, e de lá o Aeromóvel leva aos três terminais. A tarifa, por sua vez, é de R$ 5,40 por viagem. O trem roda das 4h à meia-noite todos os dias, então não conte com ele depois disso.

### Onde pegar táxi e aplicativo em Guarulhos?

O táxi oficial é o da Guarucoop, a cooperativa do aeroporto. Ele funciona 24 horas e embarca nos desembarques dos Terminais 1, 2 e 3. O preço é tabelado por destino. No entanto, a tabela não está publicada no site da cooperativa, então pergunte o valor antes de entrar no carro. Já Uber, 99 e Rhino saem da Praça Pick-Up, na área externa do Terminal 2, no piso de desembarque. Por isso, quem pousa no T1 ou no T3 precisa ir até lá.

Vai voar de madrugada? O post sobre [voo de madrugada em Guarulhos](/blog/voo-de-madrugada-guarulhos/) mostra hora a hora o que roda.

## Como chegar de carro ao aeroporto de Guarulhos na primeira vez?

De carro, o aeroporto de Guarulhos se alcança pela Rodovia Hélio Smidt. Ela liga o complexo à Rodovia Presidente Dutra e à Rodovia Ayrton Senna. De São Paulo, o caminho mais comum é a Marginal Tietê seguida da Ayrton Senna. Quem vem do norte da cidade costuma usar a própria Dutra.

Na primeira vez, a decisão que importa vem antes da saída: **onde o carro vai ficar**. Ela muda a rota, porque quem vai para o estacionamento oficial segue as placas do terminal. Quem vai para um pátio de fora tem que ir direto ao endereço do pátio, sem passar pelo terminal. Então errar essa ordem custa uma volta inteira no complexo.

Três cuidados práticos para o trajeto:

- **Salve o endereço do pátio no GPS antes de sair.** O sinal costuma cair na saída da Marginal, e o menu do aplicativo some na hora errada.
- **Abasteça antes.** Afinal, na volta você sai do pátio direto para o trânsito, às vezes depois de um voo longo.
- **Tire foto do painel na entrada.** Quilometragem e nível de combustível na foto dão base para qualquer conversa na saída.

## Onde deixar o carro na primeira vez no aeroporto de Guarulhos?

Na primeira vez no aeroporto de Guarulhos, há dois caminhos para o carro. Um é o estacionamento oficial, dentro do complexo. O outro é um pátio de fora com traslado de van. O oficial cobra pelo setor em que você estaciona. Já os pátios parceiros da Movepark cobram por diária, com tabela online abaixo da de balcão.

### Quanto custa o estacionamento oficial de Guarulhos?

O estacionamento oficial do aeroporto de Guarulhos tem dois patamares de preço. Os valores abaixo são da tabela publicada pela GRU Airport em 1º de dezembro de 2026.

| Setor do oficial | Terminais | Primeira hora | Diária | 6 a 10 diárias | 11 a 17 diárias | 18 a 30 diárias |
| --- | --- | --- | --- | --- | --- | --- |
| Standard | 1 e 2 | R$ 32,00 | R$ 83,00 | R$ 481,00 | R$ 502,00 | R$ 528,00 |
| Premium e edifício garagem | 2 e 3 | R$ 40,00 | R$ 112,00 | R$ 591,00 | R$ 638,00 | R$ 722,00 |

O detalhe que pega quem vai pela primeira vez: o Terminal 3 não tem setor Standard. Ou seja, quem embarca no T3 e quer o oficial paga a partir do patamar do Premium. Cada terminal tem a conta completa no seu post: [Terminal 1](/blog/estacionamento-terminal-1-aeroporto-guarulhos/), [Terminal 2](/blog/estacionamento-terminal-2-aeroporto-guarulhos/) e [Terminal 3](/blog/estacionamento-terminal-3-aeroporto-guarulhos/).

### Quanto custa um pátio parceiro em Guarulhos?

Os três pátios parceiros da Movepark em Guarulhos ficam a menos de 5 km do aeroporto em linha reta. A tabela usa a vaga descoberta de cada um e o preço online do motor de reservas. A consulta é de 10 de dezembro de 2026, com a data da tabela de cada parceiro.

| Estacionamento | Distância do aeroporto | 1 diária | 7 diárias | 15 diárias | 30 diárias | Tabela de |
| --- | --- | --- | --- | --- | --- | --- |
| [Pare Seguro](/estacionamentos/aeroporto-guarulhos/pare-seguro) | 4,27 km | mínimo de 2 diárias | R$ 76,30 | R$ 199,90 | R$ 199,90 | 01/12/2026 |
| [Aerovalet](/estacionamentos/aeroporto-guarulhos/aerovalet) | 4,55 km | R$ 24,99 | R$ 125,93 | R$ 233,87 | R$ 323,82 | 02/12/2026 |
| [Aeropark](/estacionamentos/aeroporto-guarulhos/aeropark) | 2,67 km | mínimo de 2 diárias | R$ 132,30 | R$ 283,50 | R$ 537,00 | 13/11/2026 |

Em uma semana, a vaga descoberta da Pare Seguro custa R$ 76,30, contra R$ 481,00 do Standard na faixa de 6 a 10 diárias. Na diária avulsa, o Aerovalet cobra R$ 24,99, ou seja, menos que a primeira hora do oficial, de R$ 32,00. Quem quer cobertura encontra a vaga coberta do Aeropark a R$ 174,30 em 7 diárias. Em 30 diárias, a coberta do Aerovalet sai por R$ 388,60, contra R$ 722,00 do edifício garagem.

A tabela completa, com vaga coberta, valet e todas as durações, está no [post de preço do estacionamento em Guarulhos](/blog/preco-estacionamento-aeroporto-guarulhos-saiba-tudo-aqui/). Além disso, o preço vivo de cada pátio está em [estacionamento no aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos).

### Oficial ou pátio de fora: qual escolher na primeira vez?

Na prática, o oficial compra tempo: você estaciona e caminha até o terminal. O pátio de fora compra economia: você paga menos e espera a van. Na primeira vez no aeroporto de Guarulhos, a regra prática fica assim:

- **Levar ou buscar alguém:** o Standard do oficial, a R$ 32,00 na primeira hora, porque não há van no meio.
- **Bate e volta de um dia:** a vaga descoberta do Aerovalet, a R$ 24,99, contra R$ 83,00 do Standard.
- **Viagem de uma semana ou mais:** a vaga descoberta da Pare Seguro, o menor preço de Guarulhos em 7 e em 30 diárias.
- **Quem não quer manobrar:** o Valet Estação Aeromóvel, do Aerovalet e do Aeropark. Ele cobra R$ 399,60 em 15 diárias, na tabela de 3 de dezembro de 2026.

## Como funciona a van do estacionamento na primeira vez em Guarulhos?

Na ida, a van do pátio parceiro leva você do estacionamento até o terminal, e na volta faz o caminho inverso. A Pare Seguro e o Aeropark declaram na ficha da Movepark traslado de 10 minutos e van a cada 30 minutos. No Valet Estação Aeromóvel, porém, o caminho é outro. Você entrega o carro ao manobrista no acesso da Estação Aeroporto-Guarulhos e segue de Aeromóvel até o terminal.

Na entrada do pátio, informe a companhia aérea e o terminal do voo. Assim a equipe sabe onde a van deixa você na ida e onde busca na volta. Depois, guarde no celular o telefone do pátio e a orientação do ponto de encontro.

![van do estacionamento parceiro buscando passageiros no desembarque do aeroporto de Guarulhos](/images/blog/guia-completo-sobre-o-aeroporto-de-guarulhos/aeroporto-guarulhos-desembarque-van.webp)

## O que fazer no desembarque de Guarulhos na volta?

Na volta, o roteiro do aeroporto de Guarulhos muda conforme o voo. No nacional, você pega a mala na esteira e sai. No internacional, passa antes pela imigração e pela alfândega. Conforme o horário, isso leva de minutos a mais de uma hora.

Com o carro num pátio de fora, siga esta ordem:

1. **Avise o pátio quando pegar a mala, e não quando pousar.** A van que chega cedo demais espera, ou vai embora e volta na rodada seguinte.
2. **Vá ao ponto de encontro indicado na ida.** Cada pátio tem o seu, e ele muda por terminal.
3. **Confira o carro antes de sair do pátio.** Compare com as fotos da entrada e anote qualquer diferença ali mesmo.

Quer o passo a passo de cada terminal? O post sobre a [van do estacionamento no desembarque de Guarulhos](/blog/van-estacionamento-desembarque-guarulhos/) mostra o ponto de encontro e o que fazer se a van não aparecer.

### E se o voo de volta atrasar?

Se o voo atrasar, a estadia pode passar da diária reservada. Os pátios parceiros da Movepark em Guarulhos declaram tolerância de 60 minutos na saída. Se passar disso, a diária extra entra na conta. O post sobre [voo atrasado e estacionamento](/blog/voo-atrasou-estacionamento-aeroporto/) explica quando a companhia aérea cobre esse custo.

## Checklist da primeira vez no aeroporto de Guarulhos

Antes de sair para a primeira vez no aeroporto de Guarulhos, confira:

- o terminal no cartão de embarque, e não só o nome da companhia;
- o prazo de apresentação da companhia, contado a partir da chegada ao terminal;
- o endereço do pátio salvo no GPS, se for de carro;
- a reserva do estacionamento no celular, com o telefone do pátio;
- documento com foto e, no voo internacional, passaporte e visto quando o destino pedir;
- um plano para depois da meia-noite na volta, se o voo pousar tarde: táxi, aplicativo ou o carro no pátio.

Na primeira vez no aeroporto de Guarulhos, pense também na espera da van e da fila de segurança, porque é ali que a sobra de 20 minutos faz falta.

## Perguntas frequentes sobre a primeira vez no aeroporto de Guarulhos

### Qual terminal de Guarulhos é o da LATAM?

Depende do voo. Pela lista da GRU Airport de 10 de dezembro de 2026, o voo nacional da LATAM faz check-in no Terminal 2, na área E. Já o internacional faz check-in no Terminal 3, na área F. Confira o terminal no cartão de embarque, porque a concessionária muda companhias de lugar de tempos em tempos.

### Qual terminal de Guarulhos é o da Azul?

Pela lista da GRU Airport de 10 de dezembro de 2026, o voo nacional da Azul sai do Terminal 1, na área A de check-in. O internacional sai do Terminal 3, na área H. Como o Terminal 1 fica separado dos outros dois, trocar de terminal leva uns 20 minutos com o Aeromóvel e a bagagem.

### O Terminal 2 de Guarulhos tem voo internacional?

Tem. A GOL faz check-in dos voos nacionais e internacionais no Terminal 2. Aerolíneas Argentinas, Air Europa, Avianca, Ethiopian, TAAG e Royal Air Maroc também, além das companhias de baixo custo da América do Sul. Ou seja, o Terminal 3 concentra os voos internacionais de longa distância, mas não todos.

### Dá para ir a pé de um terminal para o outro em Guarulhos?

Entre o Terminal 2 e o Terminal 3, dá, porque os dois ficam lado a lado. Para o Terminal 1, o caminho é o Aeromóvel, que é gratuito. Segundo o g1, em 30 de setembro de 2026, ele roda das 4h à meia-noite e para nos três terminais e na estação de trem.

### Quanto custa estacionar na primeira vez no aeroporto de Guarulhos?

No oficial, a diária custa R$ 83,00 no Standard e R$ 112,00 no Premium, pela tabela de 1º de dezembro de 2026. Nos pátios parceiros, a diária avulsa parte de R$ 24,99 no Aerovalet. A semana parte de R$ 76,30 na vaga descoberta da Pare Seguro, nas tabelas de dezembro de 2026.

### O estacionamento de Guarulhos funciona de madrugada?

O oficial funciona 24 horas. A Pare Seguro e o Aeropark também declaram operação 24 horas na ficha da Movepark, com van a cada 30 minutos. No Valet Estação Aeromóvel, a devolução depende do Aeromóvel, que não roda entre a meia-noite e as 4h. Quem pousa nessa faixa deve combinar a devolução antes de reservar.

## Reserve o estacionamento da primeira viagem por Guarulhos

A primeira vez no aeroporto de Guarulhos fica simples com três coisas resolvidas antes de sair: o terminal, a hora de chegar e o lugar do carro. As duas primeiras estão no bilhete. Para a terceira, compare os pátios em [estacionamento no aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos), com o preço online e a data da tabela.
$corpo$,
  cover_image_url = '/images/blog/guia-completo-sobre-o-aeroporto-de-guarulhos/primeira-vez-no-aeroporto-de-guarulhos.webp',
  meta_title = 'Primeira vez no aeroporto de Guarulhos: o guia do GRU',
  meta_description = 'Primeira vez no aeroporto de Guarulhos: o terminal de cada companhia e como chegar. Estacionamento a partir de R$ 24,99 a diária. Compare e reserve na Movepark.',
  category_id = (select id from public.blog_category where slug = 'guias')
where slug = 'guia-completo-sobre-o-aeroporto-de-guarulhos';

insert into public.blog_post_tag (post_id, tag_id)
select p.id, t.id
  from public.blog_post p
  join public.blog_tag t on t.slug in ('estrutura', 'traslado')
 where p.slug = 'guia-completo-sobre-o-aeroporto-de-guarulhos'
on conflict do nothing;
