-- Conteúdo 97 (pauta 9 de docs/specs/dados/analise-concorrentes-conteudo-2026-11.md): viajar com
-- criança de carro para o aeroporto, com cadeirinha, malas e a conta contra o aplicativo.
--
-- Publicado direto: as três imagens já estão em /images/blog/viajar-com-crianca-de-carro-para-o-aeroporto/ (Higgsfield, etiquetas,
-- placas e texto do carrinho desfocados). Regra da cadeirinha conferida no texto da Resolução CONTRAN
-- 819/2021 (ANTTlegis, art. 2º §§ 2º e 3º e anexo) e regra do avião na página da ANAC sobre viagem com
-- crianças (atualizada em 23/11/2026), as duas consultadas em 09/12/2026. Multa do art. 168 do CTB
-- (gravíssima). Preço do destination_price_index em 09/12/2026; corrida de UberX e ponto de virada
-- reaproveitados do post vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber, com a data dele.
-- Van, bagagem e veículo grande só como a ficha, as perguntas frequentes da unidade ou as normas
-- internas do parceiro declaram (ADR-009); nenhum parceiro declara cadeirinha ou carrinho na van, e o
-- texto diz isso.
--
-- Idempotente: upsert do post pelo slug, tags com `on conflict do nothing`.

insert into public.blog_post (
  slug, title, excerpt, body_md, cover_image_url, meta_title, meta_description,
  destination_id, author_name, author_id, category_id, is_published, published_at)
values (
  'viajar-com-crianca-de-carro-para-o-aeroporto',
  'Viajar com criança de carro para o aeroporto: cadeirinha, malas e quanto custa',
  'O que muda ao viajar com criança de carro para o aeroporto: a regra da cadeirinha no carro, no aplicativo e no avião (CONTRAN 819/2021 e ANAC), o embarque com carrinho e malas, a van do estacionamento e quanto custam 3, 5 e 7 diárias nos cinco aeroportos com parceiro, em dezembro de 2026.',
  $corpo$Viajar com criança de carro para o aeroporto resolve o que o aplicativo não resolve. A cadeirinha fica instalada no seu carro, e você não carrega o equipamento pelo terminal. O CONTRAN dispensa a cadeirinha no táxi e no aplicativo durante a corrida, mas a criança segue no banco de trás, de cinto. Na conta, o carro costuma ganhar em Guarulhos, onde 7 diárias custam a partir de R$ 76,30 em dezembro de 2026. Já em Congonhas e Curitiba, ele perde.

Este guia junta o que a família decide antes de sair de casa. Primeiro, a lei da cadeirinha no carro, no aplicativo e no avião. Depois, o embarque e a volta com criança, malas e carrinho. Por fim, quanto custa deixar o carro no aeroporto contra duas corridas de aplicativo. As regras vêm do texto oficial da Resolução 819/2021 do CONTRAN e da página da ANAC sobre viagem com crianças. Os preços saem do motor de reservas da Movepark.

## Vale a pena viajar com criança de carro para o aeroporto?

Viajar com criança de carro para o aeroporto vale a pena quando o terminal fica longe de casa. Também ajuda quando a viagem dura até duas semanas. Além disso, com criança pequena o carro tem uma vantagem que não aparece no preço. A cadeirinha já está instalada, então ninguém leva o equipamento para o terminal. A tabela resume a conta nos cinco aeroportos com parceiro da Movepark.

| Aeroporto | Menor total em 7 diárias | Tabela de | Corrida de UberX por trecho | O carro compensa até |
| --- | --- | --- | --- | --- |
| [Guarulhos (GRU)](/estacionamentos/aeroporto-guarulhos) | R$ 76,30 | 01/12/2026 | de R$ 70 a R$ 145 | de 10 a 30 diárias |
| [Congonhas (CGH)](/estacionamentos/aeroporto-congonhas) | R$ 195,30 | 17/11/2026 | de R$ 20 a R$ 70 | de nunca a 3 diárias |
| [Viracopos (VCP)](/estacionamentos/aeroporto-viracopos) | R$ 209,30 | 03/12/2026 | de R$ 40 a R$ 75 | de 1 a 3 diárias |
| [Confins (CNF)](/estacionamentos/aeroporto-confins) | R$ 200,00 | 06/10/2026 | de R$ 35 a R$ 120 | de 1 a 4 diárias |
| [Afonso Pena (CWB)](/estacionamentos/aeroporto-curitiba) | R$ 132,30 | 01/12/2026 | de R$ 20 a R$ 50 | de nunca a 3 diárias |

Fontes: menor total do motor de reservas da Movepark, consultado em 9 de dezembro de 2026, com a data da tabela de cada parceiro. Corrida e ponto de virada: post [vale a pena deixar o carro no aeroporto ou ir de Uber](/blog/vale-a-pena-deixar-o-carro-no-aeroporto-ou-ir-de-uber/), com dados de 23/11/2026.

### Por que a família muda a conta do carro?

Na tabela, a coluna da direita mostra o ponto de virada. Até ali, o carro parado sai mais barato que a ida e a volta de aplicativo, já com o combustível. Em Guarulhos o carro ganha por mais tempo, porque o terminal fica longe e a diária é baixa. Em Congonhas e no Afonso Pena, que ficam dentro da cidade, o aplicativo ganha quase sempre no preço.

No entanto, a conta acima é a de um adulto sozinho. A família muda dois números a favor do carro. Primeiro, a corrida com criança pequena pede espaço para carrinho e mais malas, às vezes numa categoria maior. Segundo, o estacionamento cobra pela vaga, e não por pessoa: quatro pessoas pagam a mesma diária que uma.

## O que a lei diz sobre cadeirinha no carro de aplicativo e no táxi?

A Resolução 819/2021 do CONTRAN dispensa a cadeirinha no carro de aplicativo e no táxi, mas só durante a corrida. A dispensa cobre crianças de até sete anos e meio. Ela vale para táxi, carro de aplicativo, transporte coletivo, transporte escolar e veículos acima de 3,5 toneladas. No caso do aplicativo, a resolução diz que a isenção vale durante a efetiva prestação do serviço.

Mesmo assim, a dispensa é da cadeirinha, e não do cinto. Ou seja, a regra geral continua valendo. Criança com menos de 10 anos e menos de 1,45 m viaja no banco de trás, com cinto individual. O texto completo está no [ANTTlegis, com a Resolução CONTRAN 819/2021](https://anttlegis.antt.gov.br/action/ActionDatalegis.php?acao=detalharAto&cod_menu=7145&cod_modulo=420&desItem=&desItemFim=&nomeTitulo=codigos&numeroAto=00000819&orgao=CONTRAN%2FMI&seqAto=000&tipo=RES&valorAno=2021), em vigor desde 12 de abril de 2021.

### E no carro da família, qual é a multa?

No carro da família, a cadeirinha é obrigatória. Levar criança sem o dispositivo adequado é infração gravíssima do artigo 168 do Código de Trânsito Brasileiro. A multa é de R$ 293,47, com sete pontos na carteira. Além disso, o carro fica retido até a situação ser resolvida. A Resolução 819/2021 manda aplicar justamente esse artigo.

Legal e seguro, porém, são coisas diferentes. A resolução dispensa a cadeirinha no aplicativo, mas não diz que o trajeto fica mais seguro sem ela. Por isso muita família leva a própria cadeirinha na corrida. Então começa o problema da bagagem, que aparece mais abaixo.

### Qual dispositivo vale para cada idade da criança?

O dispositivo de retenção muda com a idade, o peso e a altura da criança, pelo anexo da Resolução 819/2021. A tabela resume as quatro faixas. Quando a idade e o peso apontam para dispositivos diferentes, vale o limite do fabricante da cadeirinha.

| Dispositivo | Idade | Peso ou altura |
| --- | --- | --- |
| Bebê conforto ou conversível | até 1 ano | até 13 kg |
| Cadeirinha | de 1 a 4 anos | de 9 a 18 kg |
| Assento de elevação | de 4 a 7 anos e meio | de 15 a 36 kg, até 1,45 m |
| Cinto de segurança do carro | de 7 anos e meio a 10 anos | acima de 1,45 m |

Fonte: anexo da Resolução CONTRAN 819/2021, consultado em 9 de dezembro de 2026.

Para quem vai viajar com criança de carro para o aeroporto e depois de avião, a tabela decide o tamanho do problema. Por exemplo, um assento de elevação cabe numa mochila. Um bebê conforto ou uma cadeirinha de 1 a 4 anos, não. É a família com bebê ou criança pequena que mais ganha ao deixar o equipamento instalado no carro.

![cadeirinha infantil presa no banco traseiro do carro da família, pronta para a ida de carro ao aeroporto com criança](/images/blog/viajar-com-crianca-de-carro-para-o-aeroporto/viajar-com-crianca-carro-aeroporto-banco-traseiro.webp)

## E a cadeirinha no avião, o que a ANAC permite?

No avião, a ANAC permite que criança de até 2 anos viaje no colo, com o cinto passado só no adulto. A regra está na página da ANAC sobre viagem com crianças, atualizada em 23 de novembro de 2026. Se você compra assento próprio para o bebê, precisa de cadeirinha com selo de uso aeronáutico. Acima de 2 anos, a criança não viaja mais no colo e usa o cinto da aeronave no próprio assento.

A mesma página da ANAC trata carrinho de bebê e cadeirinha certificada como ajuda técnica. Esse direito é de quem viaja com criança de colo. A ajuda técnica vai de graça e não conta como bagagem de mão. Além disso, pode ir até a porta do avião depois da inspeção. Se não couber na cabine, vai no porão e volta para você no desembarque. O texto completo está na [página da ANAC sobre viagem com crianças e adolescentes](https://www.gov.br/anac/pt-br/assuntos/passageiros/viagem-com-criancas-e-adolescentes).

Já a franquia muda com o tipo de passagem. Criança com passagem comprada, mesmo promocional, tem direito a 10 kg de bagagem de mão, como qualquer passageiro. Bebê de colo com gratuidade não tem franquia mínima de bagagem, mas mantém o direito à ajuda técnica.

Desconto para criança é decisão da companhia aérea. A ANAC lembra que nenhuma regra obriga tarifa menor para criança, nem para bebê de colo. Então compare a política de cada companhia antes de comprar.

## Levar a cadeirinha no voo ou deixar no carro?

Levar a cadeirinha no voo só compensa quando você vai usar no destino. É o caso de carro alugado ou carro de parente. Fora isso, quem vai viajar com criança de carro para o aeroporto deixa a cadeirinha instalada e carrega menos peso. A tabela compara os três jeitos de chegar ao aeroporto com criança pequena.

| Como você vai ao aeroporto | Cadeirinha na ida | Cadeirinha no terminal | Cadeirinha na volta |
| --- | --- | --- | --- |
| Carro próprio, estacionado no aeroporto | instalada no seu carro | fica no carro | instalada no seu carro |
| Aplicativo, sem levar cadeirinha | dispensada por lei, criança de cinto no banco de trás | nenhuma | dispensada por lei |
| Aplicativo, levando a sua cadeirinha | você instala na corrida | vai com você até o check-in ou a porta do avião | você instala de novo na corrida |
| Carona de parente | instalada no carro do parente | fica no carro | depende de alguém buscar você |

Fonte: Resolução CONTRAN 819/2021 e página da ANAC sobre viagem com crianças, consultadas em 9 de dezembro de 2026.

Quem leva a cadeirinha no aplicativo faz o trabalho duas vezes. Instala na ida, carrega pelo terminal e repete na volta, quase sempre com a criança no colo. Por isso a família com bebê é a que mais sente a diferença entre o aplicativo e o carro próprio.

Se a cadeirinha precisa ir para o destino, a ANAC garante o transporte gratuito para quem viaja com criança de colo. Para criança maior, que já tem passagem, a regra de bagagem da companhia aérea é a que vale. Confira antes de chegar ao balcão.

## Como fazer o embarque ao ir de carro ao aeroporto com criança?

Para quem vai de carro ao aeroporto com criança, o embarque fica mais simples quando a família não desce no estacionamento. O jeito mais usado começa na calçada de embarque. Um adulto fica com as crianças e as malas no terminal. Depois, o motorista segue sozinho para o estacionamento e volta de van. A criança não espera a van com as malas, e ninguém atravessa o pátio com carrinho.

1. **Saia de casa com margem.** A Aeropark, em Guarulhos, orienta chegar ao estacionamento cerca de 1 hora antes do embarque. Com criança, some o tempo do check-in e da fila de segurança.
2. **Pare na calçada de embarque.** Desça as crianças, o carrinho e as malas com um adulto. Calçada de terminal é para parada rápida, então não deixe o carro sozinho.
3. **Leve o carro ao estacionamento.** O motorista estaciona, deixa a cadeirinha instalada e pega a van de volta ao terminal.
4. **Encontre a família no check-in.** Com o carrinho de bebê na mão, a família já pode despachar as malas enquanto o motorista volta.
5. **Na volta, faça o inverso.** Um adulto vai de van buscar o carro, e a família espera no terminal, perto do banheiro.

O roteiro da calçada de embarque funciona em qualquer aeroporto com estacionamento fora do terminal e van de traslado. Em Guarulhos, a Pare Seguro e a Aeropark declaram van a cada 30 minutos e 10 minutos de trajeto. O ponto da van em cada terminal está no post da [van do estacionamento no desembarque de Guarulhos](/blog/van-estacionamento-desembarque-guarulhos/).

O roteiro tem um custo escondido: o tempo do motorista sozinho. Com van a cada 30 minutos, conte de 10 a 50 minutos entre estacionar e chegar ao terminal. Depende do horário da saída e do trânsito.

![casal guardando carrinho de bebê dobrado e malas no porta-malas, no estacionamento do aeroporto com criança](/images/blog/viajar-com-crianca-de-carro-para-o-aeroporto/viajar-com-crianca-carro-aeroporto-malas-carrinho.webp)

## A van do estacionamento leva criança, carrinho e cadeirinha?

A van do estacionamento leva criança como qualquer passageiro. Já a lotação e a bagagem seguem a regra de cada estacionamento. Nenhum dos parceiros da Movepark declara na ficha se a van tem cadeirinha ou se aceita instalar a sua. Por isso, pergunte antes de reservar, principalmente se a família vai inteira na van.

Na Pare Seguro, em Guarulhos, as normas internas limitam a van a 5 passageiros por carro estacionado. Também só embarca quem chegou no carro. O traslado inclui 1 mala grande e 1 bagagem de mão por passageiro. Cada volume a mais custa R$ 20,00, pago no balcão, se houver espaço. As normas não citam carrinho de bebê nem cadeirinha, então confirme pelo WhatsApp da unidade.

Na Aeropark, em Guarulhos, a ficha na Movepark declara prioridade na van para idosos, gestantes e pessoas com deficiência. Para isso, basta mostrar documento ao motorista. Fora isso, o embarque é por ordem de chegada, e o pico pede mais antecedência.

### E a van nos outros aeroportos?

Fora de Guarulhos, a frequência declarada da van muda. A Nationpark, em Curitiba, declara van a cada 15 minutos e 5 minutos de traslado. A BePark, em Confins, declara van a cada 20 minutos e 10 minutos de traslado. Já a Virapark, em Viracopos, declara van a cada 15 minutos. Por fim, a Plenty Park, em Congonhas, não declara van na ficha. Quando você vai viajar com criança de carro para o aeroporto, frequência alta da van pesa mais que preço baixo.

A família com minivan ou SUV grande tem mais uma conta a fazer. A Aeropark atende carros de passeio pequenos e médios, e pede consulta para picapes grandes e vans. Por outro lado, a Pare Seguro tem vaga para veículo grande. Ela custa R$ 70,00 a diária na tabela de 23/11/2026, com mínimo de 2 diárias. Antes de reservar, confira na ficha da unidade se o seu carro entra na vaga comum.

## Quanto custa o estacionamento no aeroporto com criança?

O estacionamento no aeroporto com criança custa a partir de R$ 76,30 por 7 diárias em Guarulhos. É a vaga descoberta da Pare Seguro, na tabela de 1º de dezembro de 2026. Para quem vai viajar com criança de carro para o aeroporto, a tabela abaixo mostra o menor total de 3, 5 e 7 diárias em cada aeroporto com parceiro. O valor é do motor de reservas da Movepark, o mesmo que fecha a reserva.

| Aeroporto | Estacionamento | Vaga | 3 diárias | 5 diárias | 7 diárias | Van declarada | Tabela de |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Guarulhos | [Pare Seguro](/estacionamentos/aeroporto-guarulhos/pare-seguro) | descoberta | R$ 47,70 | R$ 79,50 | R$ 76,30 | a cada 30 minutos | 01/12/2026 |
| Guarulhos | [Aeropark](/estacionamentos/aeroporto-guarulhos/aeropark) | descoberta | R$ 59,70 | R$ 99,50 | R$ 132,30 | a cada 30 minutos | 13/11/2026 |
| Congonhas | [Plenty Park](/estacionamentos/aeroporto-congonhas/plenty-park) | coberta | R$ 95,70 | R$ 159,50 | R$ 195,30 | não declara | 17/11/2026 |
| Viracopos | [Virapark](/estacionamentos/aeroporto-viracopos/virapark) | coberta | R$ 98,70 | R$ 164,50 | R$ 209,30 | a cada 15 minutos | 03/12/2026 |
| Confins | [BePark](/estacionamentos/aeroporto-confins/bepark) | coberta | R$ 135,00 | R$ 200,00 | R$ 200,00 | a cada 20 minutos | 06/10/2026 |
| Curitiba | [Abbapark](/estacionamentos/aeroporto-curitiba/abbapark) | descoberta | R$ 59,70 | R$ 99,50 | R$ 132,30 | traslado de 5 minutos, frequência não declarada | 01/12/2026 |
| Curitiba | [Nationpark](/estacionamentos/aeroporto-curitiba/nationpark) | descoberta | R$ 68,70 | R$ 114,50 | R$ 153,30 | a cada 15 minutos | 01/12/2026 |

Fonte: motor de reservas da Movepark, consultado em 9 de dezembro de 2026. Estadia mínima declarada: 2 diárias na Pare Seguro e na Aeropark, 3 na Plenty Park, na Abbapark e na Nationpark.

### Por que 7 diárias podem custar menos que 5?

Na Pare Seguro, em Guarulhos, 7 diárias custam menos que 5. Isso acontece porque a diária da vaga descoberta cai de R$ 15,90 para R$ 10,90 a partir da sétima, na tabela de 1º de dezembro de 2026. Na BePark, em Confins, 5 e 7 diárias custam o mesmo: R$ 200,00, na tabela de 6 de outubro de 2026. Como viagem de férias com criança costuma passar de uma semana, olhe o total da janela, e não a diária.

A data de cada tabela aparece no [índice de preços dos estacionamentos de aeroporto](/precos). Já a [calculadora de estacionamento de aeroporto](/calculadora-estacionamento-aeroporto?modo=app) compara com o aplicativo a partir do seu bairro.

## Vaga coberta com cadeirinha no carro faz diferença?

A vaga coberta faz diferença para quem deixa a cadeirinha instalada no carro durante uma viagem de verão. Ao sol, o carro fechado aquece o estofado e as fivelas de metal da cadeirinha. E a volta acontece com a criança cansada, na hora de prender o cinto. Na sombra, o carro esfria mais rápido com o ar ligado.

A diferença entre a vaga coberta e a descoberta muda muito de aeroporto para aeroporto. Na Aeropark, em Guarulhos, 7 diárias vão de R$ 132,30 para R$ 174,30 na coberta (tabela de 13/11/2026). Na Pare Seguro, a semana vai de R$ 76,30 para R$ 272,30 na coberta (tabela de 01/12/2026). Ali a coberta pede mínimo de 3 diárias. Na Abbapark, em Curitiba, vai de R$ 132,30 para R$ 188,30 (tabela de 01/12/2026).

Se não houver vaga coberta, um protetor de para-brisa e uma toalha sobre a cadeirinha ajudam. Na volta, ligue o ar alguns minutos antes de colocar a criança, enquanto o adulto guarda as malas no porta-malas.

## Quanta mala cabe numa viagem em família de carro, na van e no avião?

A mala de uma viagem em família de carro tem três limites: o porta-malas, a van do estacionamento e a companhia aérea. O mais apertado costuma ser a van, porque a bagagem é contada por passageiro.

| Trecho | Regra | Fonte |
| --- | --- | --- |
| Carro próprio até o estacionamento | o que couber no porta-malas | o seu carro |
| Van da Pare Seguro, em Guarulhos | 1 mala grande e 1 de mão por passageiro, R$ 20,00 por volume a mais | normas internas da Pare Seguro, 9 de dezembro de 2026 |
| Cabine do avião, criança com passagem | 10 kg de bagagem de mão | página da ANAC, 23 de novembro de 2026 |
| Cabine do avião, bebê de colo gratuito | sem franquia mínima | página da ANAC, 23 de novembro de 2026 |
| Carrinho ou cadeirinha certificada de bebê de colo | gratuito, não conta como bagagem de mão | página da ANAC, 23 de novembro de 2026 |

O roteiro da calçada de embarque resolve boa parte da conta da van. Se a família desce no terminal com as malas, o motorista volta de van só com a mochila. Assim a regra de volume quase não pesa. Na volta, faça o mesmo: um adulto vai buscar o carro e encosta na calçada de desembarque.

Antes de sair, etiquete toda mala com o nome e o telefone do responsável. Na esteira, mala de criança costuma ser igual a muitas outras.

## Qual é o checklist para viajar com criança de carro para o aeroporto?

O checklist para viajar com criança de carro para o aeroporto começa dois dias antes, com a reserva. A lista abaixo segue a ordem da viagem.

Antes de sair de casa:

- reserve o estacionamento e confira a estadia mínima da vaga escolhida;
- salve o WhatsApp do estacionamento e pergunte se a van leva carrinho de bebê;
- confira a cadeirinha certa para a idade e o peso da criança;
- separe os documentos da criança para o embarque, que a ANAC lista por idade;
- deixe uma bolsa de mão com fralda, lanche e troca de roupa fora da mala grande.

No dia do voo:

- pare na calçada de embarque e desça a família com as malas;
- estacione e deixe a cadeirinha instalada no carro;
- tire uma foto da vaga e do carro antes de pegar a van;
- encontre a família no check-in.

Na volta:

- avise o estacionamento pelo WhatsApp se o voo atrasar;
- um adulto vai de van buscar o carro, e o resto espera no terminal;
- ligue o ar do carro antes de colocar a criança na cadeirinha.

## Perguntas frequentes sobre viajar com criança de carro para o aeroporto

### Carro de aplicativo precisa ter cadeirinha para levar criança ao aeroporto?

Não precisa. A Resolução 819/2021 do CONTRAN dispensa a cadeirinha no aplicativo e no táxi durante a corrida, até os sete anos e meio. Mesmo assim, a criança com menos de 10 anos segue no banco de trás, de cinto. Se quiser, a família leva a própria cadeirinha, mas carrega o equipamento no aeroporto.

### Qual é a multa por levar criança sem cadeirinha no carro particular?

É infração gravíssima do artigo 168 do Código de Trânsito Brasileiro. A multa é de R$ 293,47, com sete pontos na carteira e retenção do carro. No carro particular, a regra vale também no trajeto até o aeroporto. A dispensa da Resolução 819/2021 cobre só táxi, aplicativo, transporte coletivo e escolar.

### Posso levar a cadeirinha do carro no avião?

Pode, sim. A ANAC trata a cadeirinha certificada como ajuda técnica de quem viaja com criança de colo. Ela vai de graça e fora da bagagem de mão. Se a família comprar assento para o bebê menor de 2 anos, a cadeirinha do voo precisa de selo de uso aeronáutico. Para criança maior, vale a regra de bagagem da companhia.

### A van do estacionamento do aeroporto leva carrinho de bebê?

Depende do estacionamento, e nenhum parceiro da Movepark declara isso na ficha. Na Pare Seguro, em Guarulhos, a van leva 1 mala grande e 1 de mão por passageiro. Cada volume a mais custa R$ 20,00, se houver espaço. Pergunte pelo WhatsApp da unidade antes de reservar, e prefira descer a família na calçada de embarque.

### Criança paga diária no estacionamento do aeroporto?

Não paga. O estacionamento cobra pela vaga do carro, e não por pessoa. Então a diária é a mesma para um adulto ou para a família inteira. O que muda com a família é a lotação da van. Na Pare Seguro, em Guarulhos, são até 5 passageiros por carro, só quem chegou nele.

### Compensa ir de aplicativo ao aeroporto com criança pequena?

Compensa quando o aeroporto fica perto de casa, como Congonhas e o Afonso Pena. Ali o aplicativo sai mais barato na maior parte das viagens. Com bebê, porém, entra o peso de levar e instalar a cadeirinha nas duas corridas. Em Guarulhos, 7 diárias custam a partir de R$ 76,30, na tabela de 1º de dezembro de 2026.

## O que decide a viagem de carro com criança até o aeroporto?

Viajar com criança de carro para o aeroporto deixa a cadeirinha instalada no carro. Além disso, a família não depende do porta-malas de um aplicativo. E a diária é a mesma para quatro pessoas ou para uma. O que pesa contra é a distância, porque em aeroporto dentro da cidade o aplicativo ganha no preço.

Antes de decidir, compare o total da sua janela nos [estacionamentos no aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos) ou no aeroporto da sua viagem. Depois confira na ficha de cada unidade a van, a estadia mínima e a bagagem. O preço mostrado é o mesmo da reserva.
$corpo$,
  '/images/blog/viajar-com-crianca-de-carro-para-o-aeroporto/viajar-com-crianca-de-carro-para-o-aeroporto.webp',
  'Viajar com criança de carro para o aeroporto: o guia',
  'Viajar com criança de carro para o aeroporto: a regra da cadeirinha, o embarque e a conta. A partir de R$ 76,30 em 7 diárias. Compare e reserve pela Movepark.',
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
  join public.blog_tag t on t.slug in ('traslado', 'economia', 'vaga-coberta')
 where p.slug = 'viajar-com-crianca-de-carro-para-o-aeroporto'
on conflict do nothing;
