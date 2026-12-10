-- Conteúdo 103 (pauta 15 de docs/specs/dados/analise-concorrentes-conteudo-2026-11.md), 5 de 5: o guia de 2024
-- "Tudo sobre o Aeroporto de Confins: Guia Completo" vira "Primeira vez no aeroporto de Confins".
-- Atualização, não post novo: o slug é contrato de URL e não muda, e a data de publicação fica.
--
-- Fontes: companhias e área de check-in, locadoras e anúncio da alta temporada pela BH Airport em 10/12/2026;
-- linhas 5240, 5241 e 5250 e pontos de embarque pela Conexão Aeroporto em 10/12/2026; tarifa da 5241 pelo
-- Move Metropolitano (08/09/2026) e oficial por bolsão (30/11/2026), as duas já citadas no post de preço de
-- Confins; BePark do destination_price_index em 10/12/2026, tabela de 06/10/2026. Imagens novas no Higgsfield,
-- logo da mala desfocado. Nada de promessa de transação (ADR-009).
--
-- Trava de md5: só troca o corpo se ele ainda for o de antes (3039551b7a9dcc39ff1b82b436f6d4f3) ou já for o novo (66a1ecbe71ba5a5cbb8ba06015e0b6f4).

do $$
declare cur text;
begin
  select md5(body_md) into cur from public.blog_post where slug = 'tudo-sobre-o-aeroporto-de-confins-guia-completo';
  if cur is not null and cur not in ('3039551b7a9dcc39ff1b82b436f6d4f3', '66a1ecbe71ba5a5cbb8ba06015e0b6f4') then
    raise exception 'corpo de tudo-sobre-o-aeroporto-de-confins-guia-completo mudou desde a leitura (md5 %)', cur;
  end if;
end $$;

update public.blog_post set
  title = 'Primeira vez no aeroporto de Confins: companhias, ônibus de BH e onde deixar o carro',
  excerpt = 'Primeira vez no aeroporto de Confins: o check-in de cada companhia, as três linhas de ônibus de BH, o oficial da BH Airport por bolsão e a BePark com van até o terminal.',
  body_md = $corpo$Na primeira vez no aeroporto de Confins, a distância pega quase todo mundo de surpresa. O Aeroporto Internacional de Belo Horizonte, o Tancredo Neves, de código CNF, fica na Rodovia LMG-800, km 7,9, em Confins, a cerca de 40 km do centro da capital. Por isso, o plano da viagem começa no trajeto, e não no check-in. Pela concessionária BH Airport, consultada em 10 de dezembro de 2026, a Azul despacha na área de check-in 1, e a GOL e a LATAM na área de check-in 2.

Este guia segue a primeira viagem por Confins na ordem em que ela acontece. Primeiro, onde o aeroporto fica e como as companhias se dividem. Depois, com quanta antecedência sair de casa, como ir de ônibus, táxi ou aplicativo e como ir de carro. Por fim, onde deixar o carro, quanto custa e o que fazer na volta. As informações vêm da BH Airport e das linhas Conexão Aeroporto. Já os preços vêm do motor de reservas da Movepark e da tabela de cada operador, sempre com data.

## Onde fica o aeroporto de Confins e qual é o endereço?

O aeroporto de Confins fica na Rodovia LMG-800, km 7,9, no município de Confins, na região metropolitana de Belo Horizonte. Oficialmente, ele se chama Aeroporto Internacional Tancredo Neves, e a concessionária usa a marca BH Airport. Além disso, o terminal fica entre Confins e Lagoa Santa, a cerca de 40 km do centro de Belo Horizonte.

Quem chega pela primeira vez costuma procurar "aeroporto de BH" no mapa, e aí mora a primeira armadilha. Belo Horizonte tem também o Aeroporto da Pampulha, dentro da cidade, que é outro aeroporto. Ou seja, confira se o bilhete diz CNF antes de sair de casa. Se disser, o destino é Confins, e não a Pampulha.

Quanto ao acesso, o caminho principal sai de Belo Horizonte pela MG-010, a Linha Verde, no sentido de Lagoa Santa. Em dia normal, a viagem leva de 40 minutos a uma hora, conforme o trânsito na saída da capital.

## Quais companhias aéreas operam no aeroporto de Confins?

Três companhias aparecem nos voos nacionais da página da BH Airport, consultada em 10 de dezembro de 2026. Cada uma tem a sua área de check-in, e as três fazem check-in por aplicativo, site ou totem.

| Companhia | Área de check-in | Check-in antecipado |
| --- | --- | --- |
| Azul | check-in 1 | aplicativo, site ou totem |
| GOL | check-in 2 | aplicativo, site ou totem |
| LATAM | check-in 2 | aplicativo, site ou totem |

Na prática, quase todo voo da primeira vez no aeroporto de Confins é nacional, da Azul, da GOL ou da LATAM. Os voos internacionais ficam numa aba própria da página da concessionária. Na lista de destinos aparecem cidades como Buenos Aires e Bariloche.

### O aeroporto de Confins tem dois terminais?

O aeroporto de Confins tem um terminal de passageiros dividido em áreas, e a concessionária fala em Terminal 1 e Terminal 2 nas distâncias do estacionamento. Para a primeira viagem, o que importa é a área de check-in da sua companhia: 1 para a Azul e 2 para a GOL e a LATAM. Assim, a placa certa na pista de embarque é a do número do check-in.

### O que muda no fim de ano em Confins?

A BH Airport anunciou, para a alta temporada de 2026, mais 5,2% de assentos ofertados, a estreia de voos diretos para Punta del Este e a retomada de Curaçao e Cabo Frio. Com mais voos, o terminal enche mais. Por isso, quem faz a primeira viagem em dezembro ou janeiro deve somar folga ao horário de chegada.

## Onde a primeira viagem por Confins costuma dar errado?

A primeira vez no aeroporto de Confins costuma tropeçar em seis pontos, e nenhum deles é o check-in:

1. **Confins ou Pampulha.** Belo Horizonte tem dois aeroportos. Confira o código CNF no bilhete antes de chamar o carro.
2. **A estrada subestimada.** São cerca de 40 km até o terminal. Quem calcula o trajeto como se fosse dentro da cidade chega atrasado.
3. **O ônibus errado.** As três linhas da Conexão Aeroporto param em lugares diferentes. Confira o terminal de embarque da sua linha.
4. **O balcão do oficial em viagem longa.** O pátio econômico cobra R$ 60,00 a diária no balcão. Em uma semana, isso passa de R$ 400,00.
5. **A van no horário de pico.** O pátio parceiro declara van a cada 20 minutos. Assim, na ida, a espera entra na conta antes do check-in.
6. **A chuva de verão.** Dezembro e janeiro são meses de chuva forte em Minas Gerais. Para muitos dias parado, a vaga coberta vale a diferença.

Na primeira vez no aeroporto de Confins, resolver esses seis pontos em casa vale mais do que sair cedo demais. A maioria leva poucos minutos de conferência no celular, e evita a corrida na Linha Verde com o relógio contra.

## Com quanta antecedência chegar na primeira vez no aeroporto de Confins?

Quem define o horário é a companhia aérea, e a regra geral é de duas horas no voo nacional e três no internacional. A LATAM, por exemplo, usa esses números na [central de ajuda sobre antecedência de chegada ao aeroporto](https://www.latamairlines.com/us/pt/central-ajuda/perguntas/check-in/embarque/antecedencia-chegada-aeroporto). Na primeira vez no aeroporto de Confins, use essa régua e depois some a estrada.

| Situação | Chegue ao terminal | Saia do centro de BH |
| --- | --- | --- |
| Voo nacional, só mala de mão e check-in no app | 1h30 antes | 2h30 antes |
| Voo nacional com mala para despachar | 2h antes | 3h antes |
| Voo internacional | 3h antes | 4h antes |
| Voo em véspera de feriado | 2h30 antes | 3h30 antes |

A coluna da direita considera uma hora de estrada a partir do centro de Belo Horizonte, que é o teto de um dia normal. Por outro lado, quem sai de Lagoa Santa, de Vespasiano ou de Pedro Leopoldo está muito mais perto e pode cortar boa parte desse bloco.

## Como chegar ao aeroporto de Confins sem carro?

Na primeira vez no aeroporto de Confins sem carro, você tem quatro caminhos: ônibus executivo, ônibus convencional, táxi e aplicativo. As linhas abaixo são as da Conexão Aeroporto, consultadas em 10 de dezembro de 2026.

| Linha | Tipo | Para quem serve |
| --- | --- | --- |
| 5240 | executivo | quem embarca no Terminal Álvares Cabral, em Lourdes |
| 5241 | semi-expresso | quem quer menos paradas, a R$ 28,70 o trecho na tabela de 08/09/2026 |
| 5250 | convencional | quem precisa descer em pontos do caminho |

As linhas da Conexão Aeroporto têm quatro pontos de embarque listados no site da operadora. São eles o próprio aeroporto, o Terminal Álvares Cabral, na Avenida Álvares Cabral, 387, em Lourdes, o Terminal Rodoviário, na Praça Rio Branco, 100, no centro, e o Aeroporto da Pampulha. A tarifa da linha 5241 é a da tabela do Move Metropolitano, o órgão que regula o transporte metropolitano de Minas Gerais.

### Táxi ou aplicativo até Confins compensa?

O táxi e o aplicativo levam você da porta de casa à porta do terminal, sem troca de condução. Em compensação, com cerca de 40 km de estrada em cada sentido, a corrida fica cara. Ida e volta somam um valor que, em muitas viagens, passa do preço de deixar o carro estacionado. Por isso, em Confins o estacionamento compete já em viagem curta.

### Onde ficam as locadoras no aeroporto de Confins?

Pela BH Airport, as locadoras Localiza, Lokamig, Movida e Unidas atendem 24 horas. Os balcões ficam na área central do Terminal 1, perto do balcão de informações, e Localiza e Movida também atendem no Desembarque 2.

## Como chegar de carro ao aeroporto de Confins na primeira vez?

De carro, na primeira vez no aeroporto de Confins, o caminho sai de Belo Horizonte pela MG-010, a Linha Verde, no sentido de Lagoa Santa, e entra na LMG-800 até o terminal. Na chegada, a via de acesso separa embarque, desembarque e estacionamento.

Para quem só vai deixar alguém, o meio-fio do embarque resolve sem entrar em área tarifada. O carro para, o passageiro desce com a mala e o motorista segue. Já quem vai buscar alguém pode usar o pátio Econômico 3 por fração de 30 minutos, em vez de dar voltas na pista de desembarque.

Se o carro vai ficar durante a viagem, vá direto ao estacionamento escolhido, e não à porta. O pátio parceiro fica em Lagoa Santa, fora do complexo, então digite no GPS o endereço exato dele.

## Onde deixar o carro na primeira vez no aeroporto de Confins?

Na primeira vez no aeroporto de Confins, você tem dois tipos de lugar para o carro. Um é o estacionamento oficial da BH Airport, com bolsões a pé do terminal. O outro é um pátio do entorno, com van até o embarque. A escolha depende de quantos dias o carro vai ficar e de quanta cobertura você quer.

![peça da Movepark com carrinho, passaporte, mala amarela e prato de pão de queijo sobre fundo azul claro, para a primeira viagem pelo aeroporto de Confins](/images/blog/tudo-sobre-o-aeroporto-de-confins-guia-completo/aeroporto-de-confins-pao-de-queijo-e-passaporte.webp)

### Quanto custa o estacionamento oficial do aeroporto de Confins?

O estacionamento oficial do aeroporto de Confins é operado pela BH Airport e se divide em bolsões, cada um com preço e distância próprios. A tarifa não passa pelo motor da Movepark, então foi lida na página de estacionamento do aeroporto, em 30 de novembro de 2026.

| Bolsão do oficial | Distância | Fração | Diária no balcão |
| --- | --- | --- | --- |
| Econômico 3 (E3), descoberto | 280 metros | R$ 18,00 por 30 minutos | R$ 60,00 |
| Premium 1 (P1), coberto e descoberto | 300 metros do Terminal 2 | R$ 35,00 por hora | R$ 85,00 |
| Premium 3 (P3), coberto | 170 metros do Terminal 1 | R$ 23,00 por 30 minutos | R$ 85,00 |

Os bolsões premium cobram de R$ 85,00 a R$ 105,00 a diária no balcão, na mesma leitura. Há também um caminho mais barato no oficial: reservar o pátio Econômico com 72 horas de antecedência. Assim, sete diárias saem a partir de R$ 189,00, contra R$ 420,00 no balcão do E3. O detalhe de cada bolsão está no post sobre [o estacionamento dentro do aeroporto de Confins](/blog/estacionamento-dentro-do-aeroporto-de-confins/).

### Quanto custa o pátio parceiro no aeroporto de Confins?

A Movepark tem uma unidade parceira em Confins, a [BePark](/estacionamentos/aeroporto-confins/bepark), na Avenida Paulo Ferreira da Costa, 445, em Lagoa Santa. Ela fica a 7,6 km do terminal em linha reta, abre 24 horas e declara van de 10 minutos até o embarque, com saída a cada 20 minutos. Os valores abaixo saem do motor de reservas da Movepark, consultado em 10 de dezembro de 2026. A tabela da BePark é de 6 de outubro de 2026.

| Período, vaga coberta | Total na BePark | Por dia |
| --- | --- | --- |
| 1 diária | R$ 45,00 | R$ 45,00 |
| 2 diárias | R$ 90,00 | R$ 45,00 |
| 7 diárias | R$ 200,00 | R$ 28,57 |
| 15 diárias | R$ 400,00 | R$ 26,67 |
| 30 diárias | R$ 400,00 | R$ 13,33 |

Na BePark, 15 e 30 diárias custam o mesmo, R$ 400,00. Ou seja, depois da segunda semana, os dias seguintes não somam nada ao total. A ficha declara tolerância de 60 minutos e não declara estadia mínima. Além disso, a reserva fecha no sistema da própria BePark. O post sobre [a BePark em Confins](/blog/bepark-confins/) mostra a van, as vagas e o desconto para cliente Azul.

### E os outros pátios do entorno de Confins?

Confins tem outros pátios particulares no entorno, vários deles a cerca de 3 km do terminal, sem contrato com a Movepark. O mais barato na diária avulsa, em 7 de outubro de 2026, era o Auto Park Brasil, a R$ 20,00 na vaga descoberta, segundo o site do operador, com valores reconferidos em 27 de novembro. A comparação dos 12 pátios, faixa por faixa, está no [guia dos estacionamentos de Confins](/blog/guia-completo-estacionamento-aeroporto-confins/).

### Oficial, BePark ou outro pátio: qual escolher na primeira vez?

A resposta depende da duração e da cobertura. Para buscar alguém ou para algumas horas, o E3 do oficial resolve, cobrado por fração. Já para um ou dois dias sem chuva no radar, a vaga descoberta de um pátio a 3 km do terminal costuma sair mais barata. Por fim, para duas semanas ou mais, o teto de R$ 400,00 da BePark derruba o valor por dia na vaga coberta.

| Duração da viagem | Melhor caminho na primeira vez |
| --- | --- |
| Algumas horas, para buscar alguém | E3 do oficial, por fração de 30 minutos |
| 1 a 3 dias, vaga aberta | pátio descoberto do entorno, a cerca de 3 km |
| 1 semana | reserva antecipada do oficial ou pátio do entorno |
| 2 semanas ou mais, vaga coberta | BePark, com teto de R$ 400,00 |

A tabela completa, com todos os pátios por período, está no post sobre [o preço do estacionamento no aeroporto de Confins](/blog/preco-do-estacionamento-no-aeroporto-de-confins/).

## Como funciona a van do estacionamento no aeroporto de Confins?

Na prática, a van é o que liga o pátio do entorno ao terminal. Primeiro, na ida, você deixa o carro e a equipe confere a chave. Depois, a van leva você e a mala até o embarque. Na BePark, a ficha declara 10 minutos de trajeto, com saída a cada 20 minutos. Na volta, você avisa o pátio quando pousa, e a van busca você no ponto combinado.

Somando a espera e o trajeto, reserve até meia hora entre entrar no pátio e estar no terminal, no pior caso. Esse bloco entra antes do prazo de check-in da companhia, e não depois. Assim, na primeira vez no aeroporto de Confins, a conta da ida tem três parcelas: a estrada até Lagoa Santa, a van e a antecedência do check-in.

## O que fazer no desembarque do aeroporto de Confins na volta?

Na volta da primeira vez no aeroporto de Confins, a sequência é simples:

1. **Pegue a mala na esteira do painel.** O número da esteira aparece também no aplicativo da companhia.
2. **Avise o pátio que pousou.** Cada pátio tem o próprio canal, então salve o contato antes de viajar.
3. **Vá ao ponto de encontro da van.** A unidade informa o lugar na mensagem de confirmação.
4. **No oficial, pague antes de voltar ao carro.** O valor depende do bolsão e do tempo usado.

### E se o voo de volta atrasar em Confins?

A BePark abre 24 horas. Então, o atraso não deixa o carro preso do lado de fora. A ficha declara tolerância de 60 minutos. Ou seja, passar desse prazo pode gerar cobrança extra, conforme a política da unidade. Para contar a diária nesse caso, veja [o que fazer quando o voo atrasa e o carro está no estacionamento](/blog/voo-atrasou-estacionamento-aeroporto/).

## É seguro deixar o carro num pátio perto de Confins?

A segurança depende do que o pátio declara e do comprovante que você guarda. Na entrada, guarde o comprovante com placa, data e hora. Além disso, fotografe o carro dos quatro lados antes de entregar a chave. Assim, se aparecer um risco na volta, você tem como mostrar o estado do carro na chegada. O guia sobre [se é seguro deixar o carro no aeroporto de Confins](/blog/e-seguro-deixar-o-carro-no-aeroporto-de-confins/) mostra o que dá para verificar antes de reservar.

## Checklist da primeira vez no aeroporto de Confins

Antes de sair de casa para a primeira vez no aeroporto de Confins, passe por esta lista:

- Confira se o bilhete diz CNF, e não Pampulha.
- Faça o check-in pelo aplicativo, se a companhia permitir.
- Some uma hora de estrada a partir do centro de Belo Horizonte.
- Se vai de ônibus, confira o terminal de embarque da sua linha.
- Escolha onde deixar o carro antes de sair, e não na porta do aeroporto.
- Para muitos dias em dezembro ou janeiro, prefira vaga coberta.
- Salve o contato do pátio para chamar a van na volta.
- Fotografe o carro antes de entregar a chave.

## Perguntas frequentes sobre a primeira vez no aeroporto de Confins

### O aeroporto de Confins fica em Belo Horizonte?

O aeroporto de Confins fica no município de Confins, na região metropolitana de Belo Horizonte, na Rodovia LMG-800, km 7,9, a cerca de 40 km do centro da capital. É o aeroporto internacional de BH, com o código CNF. Já o Aeroporto da Pampulha fica dentro da cidade e é outro aeroporto.

### Qual companhia fica em cada check-in de Confins?

Pela BH Airport, em 10 de dezembro de 2026, a Azul despacha na área de check-in 1, e a GOL e a LATAM na área de check-in 2. As três aceitam check-in por aplicativo, site ou totem. Assim, quem só leva mala de mão e fez o check-in antes pode seguir direto para o embarque.

Na primeira vez no aeroporto de Confins, vale ainda olhar o painel de voos do aeroporto antes de sair de casa. Afinal, a companhia pode trocar o portão ou o horário perto do embarque, e o aviso chega primeiro no aplicativo. Portanto, deixe as notificações ligadas no dia da viagem.

### Qual ônibus vai de Belo Horizonte para o aeroporto de Confins?

A Conexão Aeroporto opera três linhas: a 5240, executiva, a 5241, semi-expressa, e a 5250, convencional. Os pontos de embarque listados são o Terminal Álvares Cabral, em Lourdes, o Terminal Rodoviário, no centro, e o Aeroporto da Pampulha. Na tabela de 8 de setembro de 2026, a 5241 custava R$ 28,70 o trecho.

### Quanto custa estacionar na primeira vez no aeroporto de Confins?

No oficial, a diária ia de R$ 60,00 no E3 a R$ 105,00 nos bolsões premium, na leitura de 30 de novembro de 2026. Na BePark, parceira da Movepark, a diária na vaga coberta é de R$ 45,00, e 15 ou 30 diárias custam R$ 400,00, pela tabela de 6 de outubro de 2026.

### Quanto tempo leva de BH até o aeroporto de Confins?

De 40 minutos a uma hora, em dia normal, saindo do centro de Belo Horizonte pela MG-010, a Linha Verde. Em véspera de feriado e no pico da tarde, o trajeto pode passar disso. Por isso, na primeira viagem, some uma hora de estrada ao horário que a companhia pede para chegar.

### Vale a pena ir de carro para o aeroporto de Confins?

Para muita gente, vale. Com cerca de 40 km de estrada em cada sentido, duas corridas de táxi ou aplicativo pesam no bolso. Por outro lado, um pátio do entorno cobra por dia e leva você de van até o terminal. Assim, em Confins, deixar o carro compete com a corrida já em viagem curta.

## Reserve o estacionamento da primeira viagem por Confins

Para fechar a primeira vez no aeroporto de Confins sem surpresa, abra o [guia de estacionamentos do aeroporto de Confins](/estacionamentos/aeroporto-confins). Lá aparece a BePark, com distância, tipo de vaga e o preço que o sistema cobra de verdade. Se a próxima viagem sair por outra praça, veja o [guia da primeira vez no aeroporto de Guarulhos](/blog/guia-completo-sobre-o-aeroporto-de-guarulhos/) ou o [guia da primeira vez no aeroporto Afonso Pena](/blog/aeroporto-afonso-pena-confira-o-guia-completo-para-sua-viagem/).
$corpo$,
  cover_image_url = '/images/blog/tudo-sobre-o-aeroporto-de-confins-guia-completo/primeira-vez-no-aeroporto-de-confins.webp',
  meta_title = 'Primeira vez no aeroporto de Confins: o guia do CNF',
  meta_description = 'Primeira vez no aeroporto de Confins: companhias, ônibus de BH e estacionamento. Diária a partir de R$ 45,00 em dezembro de 2026. Compare e reserve na Movepark.',
  category_id = (select id from public.blog_category where slug = 'guias')
where slug = 'tudo-sobre-o-aeroporto-de-confins-guia-completo';

insert into public.blog_post_tag (post_id, tag_id)
select p.id, t.id
  from public.blog_post p
  join public.blog_tag t on t.slug in ('estrutura', 'traslado')
 where p.slug = 'tudo-sobre-o-aeroporto-de-confins-guia-completo'
on conflict do nothing;
