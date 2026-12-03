-- Cinco FAQs novas de Guarulhos, escopo `destination` (ADR-002), semana de 30/11/2026.
-- Rotina semanal de busca e IA, quarta-feira (docs/specs/rotina-semanal-busca-e-ia.md §3),
-- ClickUp 17tn9ea61te.
--
-- De onde vieram as perguntas (todas reais, nenhuma repete as 14 de destino nem as 10 globais):
--
--   pergunta                                   fonte
--   Terminal 2                                 "Pessoas também perguntam" do Google, 03/12/2026
--                                              ("Tem estacionamento no terminal 2?")
--   Terminal 3, quanto custa                   GSC: "estacionamento terminal 3 guarulhos preço"
--                                              (72 impressões), "preco estacionamento gru terminal 3"
--                                              (15) e "estacionamento aeroporto guarulhos terminal 3
--                                              valor" (13), sem página que responda
--   Quanto tempo posso deixar o carro          "Pessoas também perguntam", 03/12/2026 ("Quanto tempo
--                                              pode ficar estacionado no aeroporto?")
--   Mais próximo                               GSC: "estacionamento mais próximo do aeroporto de
--                                              guarulhos" (33), "estacionamento mais proximo aeroporto
--                                              guarulhos" (19) e variações, posição 27 a 48
--   Longa permanência                          GSC: "como funcionam os estacionamentos de longa
--                                              permanência perto do aeroporto de guarulhos" (11),
--                                              formulação de assistente de IA
--
-- Atendimento e Mia não trouxeram pergunta de Guarulhos: `support_ticket` tem três chamados, todos
-- de pagamento, e `operator_assistant_gap` está vazio.
--
-- Números:
--   - Preço de parceiro: `simulate_price` lido em 03/12/2026 (Pare Seguro, tabela de 01/12/2026;
--     nativa, reserva pelo Hub). 60 diárias descobertas = 199,90 + 30 x 10,90 = 526,90; coberta
--     acima de 30 = R$ 38,90 por dia.
--   - Oficial: tabela de valores do GRU Airport de 01/12/2026, transcrita em
--     `prospect_location.research_source` do oficial. Standard atende T1 e T2; Premium, Edifício
--     Garagem e Flex atendem T2 e T3. Acima de 30: pacote + R$ 21,00/dia (Standard) e R$ 24,00/dia
--     (Premium). 45 e 60 diárias do oficial são essa regra aplicada, não leitura da tabela.
--   - Distância: PostGIS (ADR-001), até o ponto do destino, a mesma régua da seção "Distância até o
--     terminal" da página e de `bun run lint:distancias`. Aeropark 2.672 m, Pare Seguro 4.265 m,
--     Aerovalet 4.549 m. Por terminal os quatro primeiros saem na mesma ordem nos três.
--
-- Primeira frase de cada `answer` com até 58 caracteres (regra de 01/12 em rotina-mensal-frescor.md).
-- Traduções en e es com pergunta e resposta, como as outras 14 FAQs da praça.
-- Idempotente: se o slug já existe, não insere de novo. Sem o destino (db reset do CI), não faz nada.

do $faq$
declare
  v_dest uuid;
  v_pag uuid;
  v_chk uuid;
  v_res uuid;
  v_id uuid;
begin
  select id into v_dest from public.destination where slug = 'aeroporto-internacional-de-sao-paulo-guarulhos';
  select id into v_pag from public.faq_category where slug = 'pagamentos';
  select id into v_chk from public.faq_category where slug = 'check-in';
  select id into v_res from public.faq_category where slug = 'reservas';
  if v_dest is null or v_pag is null or v_chk is null or v_res is null then
    raise notice 'destino ou categorias ausentes: FAQs de GRU da semana de 30/11 não aplicadas (stack sem conteúdo)';
    return;
  end if;

  -- ── 1. Terminal 2 ─────────────────────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'tem-estacionamento-no-terminal-2-de-guarulhos' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_chk, 'tem-estacionamento-no-terminal-2-de-guarulhos',
      'Tem estacionamento no Terminal 2 de Guarulhos?',
      'Tem, dentro do aeroporto e fora dele. O estacionamento oficial do GRU Airport, operado pela INDIGO, atende o Terminal 2 pelo setor Standard, a R$ 83,00 a diária, e pelos setores Premium, Edifício Garagem e Flex, a R$ 112,00, na tabela de 01/12/2026. O Standard também serve o Terminal 1, e os outros três, o Terminal 3. Fora do aeroporto, a van da Pare Seguro, parceira Movepark, leva aos Terminais 1, 2 e 3, e 7 diárias custam R$ 76,30 na tabela de 01/12/2026.',
      $md$## Onde estacionar para embarcar no Terminal 2 de Guarulhos

O Terminal 2 tem o estacionamento oficial, com acesso direto ao prédio, e opções fora do aeroporto com van até o embarque. A escolha depende de quantos dias o carro fica.

### Dentro do aeroporto: o estacionamento oficial

| Setor | Terminais que atende | 1 diária | 6 a 10 diárias | 18 a 30 diárias |
| --- | --- | --- | --- | --- |
| Standard | 1 e 2 | R$ 83,00 | R$ 481,00 | R$ 528,00 |
| Premium, Edifício Garagem e Flex | 2 e 3 | R$ 112,00 | R$ 591,00 | R$ 722,00 |

Tabela de valores do GRU Airport de 01/12/2026. O oficial é operado pela INDIGO e aceita reserva antecipada pelo site do aeroporto.

### Fora do aeroporto, com van

A Pare Seguro, parceira Movepark, fica a 4,3 km do aeroporto. A van está incluída na diária, leva até os Terminais 1, 2 e 3 em cerca de 10 minutos e, na volta, você chama pelo WhatsApp do estacionamento quando já estiver no ponto de encontro.

| Estadia | Vaga descoberta | Vaga coberta |
| --- | --- | --- |
| 2 diárias | R$ 31,80 | mínimo de 3 diárias |
| 7 diárias | R$ 76,30 | R$ 272,30 |
| 15 diárias | R$ 199,90 | R$ 420,00 |
| 30 diárias | R$ 199,90 | R$ 420,00 |

Tabela da Pare Seguro de 01/12/2026, no motor de reservas da Movepark. Em 30 diárias, a vaga descoberta sai R$ 328,10 abaixo do Standard.

O guia completo está em [estacionamento no Terminal 2 de Guarulhos](/blog/estacionamento-terminal-2-aeroporto-guarulhos/). Para o Terminal 3, veja [quanto custa o estacionamento do Terminal 3 de Guarulhos](/faq/quanto-custa-o-estacionamento-do-terminal-3-de-guarulhos).$md$,
      16
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'is-there-parking-at-guarulhos-terminal-2',
     'Is there parking at Guarulhos Terminal 2?',
     'Yes, inside the airport and outside it. GRU Airport''s official car park, run by INDIGO, serves Terminal 2 through the Standard sector, at R$ 83.00 a day, and through the Premium, Garage Building and Flex sectors, at R$ 112.00, on its 1 December 2026 table. Standard also serves Terminal 1, and the other three serve Terminal 3. Outside the airport, the Pare Seguro van, a Movepark partner, runs to Terminals 1, 2 and 3, and 7 days cost R$ 76.30 on its 1 December 2026 table.'),
    (v_id, 'es', 'hay-estacionamiento-en-la-terminal-2-de-guarulhos',
     '¿Hay estacionamiento en la Terminal 2 de Guarulhos?',
     'Sí, dentro del aeropuerto y fuera de él. El estacionamiento oficial de GRU Airport, operado por INDIGO, atiende la Terminal 2 con el sector Standard, a R$ 83,00 por día, y con los sectores Premium, Edifício Garagem y Flex, a R$ 112,00, según su tabla del 1 de diciembre de 2026. Standard también atiende la Terminal 1, y los otros tres, la Terminal 3. Fuera del aeropuerto, la van de Pare Seguro, socia de Movepark, lleva a las Terminales 1, 2 y 3, y 7 días cuestan R$ 76,30 según su tabla del 1 de diciembre de 2026.');
  end if;

  -- ── 2. Terminal 3, quanto custa ───────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'quanto-custa-o-estacionamento-do-terminal-3-de-guarulhos' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_pag, 'quanto-custa-o-estacionamento-do-terminal-3-de-guarulhos',
      'Quanto custa o estacionamento do Terminal 3 de Guarulhos?',
      'No oficial, a partir de R$ 112,00 a diária. Quem embarca no Terminal 3 estaciona nos setores Premium, Edifício Garagem ou Flex do estacionamento oficial, porque o Standard, de R$ 83,00, atende só os Terminais 1 e 2. Nesses setores, 18 a 30 diárias custam R$ 722,00, na tabela do GRU Airport de 01/12/2026. A Pare Seguro, parceira Movepark, leva ao Terminal 3 de van e cobra R$ 76,30 por 7 diárias e R$ 199,90 por 30 na vaga descoberta, na tabela de 01/12/2026.',
      $md$## Estacionamento no Terminal 3 de Guarulhos: quanto custa

O estacionamento oficial atende o Terminal 3 pelos setores Premium, Edifício Garagem e Flex. O Standard, mais barato, serve só os Terminais 1 e 2, então quem embarca no Terminal 3 paga a tabela de cima.

| Estadia | Oficial (Premium, Edifício Garagem e Flex) | Pare Seguro, vaga descoberta | Pare Seguro, vaga coberta |
| --- | --- | --- | --- |
| 1 diária | R$ 112,00 | mínimo de 2 diárias | mínimo de 3 diárias |
| 7 diárias | R$ 591,00 | R$ 76,30 | R$ 272,30 |
| 15 diárias | R$ 638,00 | R$ 199,90 | R$ 420,00 |
| 30 diárias | R$ 722,00 | R$ 199,90 | R$ 420,00 |

Oficial na tabela de valores do GRU Airport de 01/12/2026. Pare Seguro na tabela de 01/12/2026, no motor de reservas da Movepark.

### O que você troca

No oficial o carro fica junto ao terminal e não há van. Na Pare Seguro a van está na diária e leva cerca de 10 minutos até o terminal. Ela inclui 1 mala grande e 1 bagagem de mão ou mochila; volume a mais custa R$ 20,00, cobrado pela Pare Seguro na chegada, se houver espaço na van.

Em 30 diárias, a diferença entre o setor mais barato do Terminal 3 e a vaga descoberta da Pare Seguro é de R$ 522,10.

O guia completo está em [estacionamento no Terminal 3 de Guarulhos](/blog/estacionamento-terminal-3-aeroporto-guarulhos/). A comparação por duração em todos os terminais está em [vale mais a pena o estacionamento oficial de Guarulhos ou um particular](/faq/vale-mais-a-pena-o-estacionamento-oficial-de-guarulhos-ou-um-particular).$md$,
      17
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'how-much-does-parking-at-guarulhos-terminal-3-cost',
     'How much does parking at Guarulhos Terminal 3 cost?',
     'At the official car park, from R$ 112.00 a day. Terminal 3 passengers park in the Premium, Garage Building or Flex sectors of the official car park, because Standard, at R$ 83.00, only serves Terminals 1 and 2. In those sectors, 18 to 30 days cost R$ 722.00 on GRU Airport''s 1 December 2026 table. Pare Seguro, a Movepark partner, takes you to Terminal 3 by van and charges R$ 76.30 for 7 days and R$ 199.90 for 30 in an uncovered space, on its 1 December 2026 table.'),
    (v_id, 'es', 'cuanto-cuesta-el-estacionamiento-de-la-terminal-3-de-guarulhos',
     '¿Cuánto cuesta el estacionamiento de la Terminal 3 de Guarulhos?',
     'En el oficial, desde R$ 112,00 por día. Quien embarca en la Terminal 3 estaciona en los sectores Premium, Edifício Garagem o Flex del estacionamiento oficial, porque Standard, de R$ 83,00, atiende solo las Terminales 1 y 2. En esos sectores, de 18 a 30 días cuestan R$ 722,00, según la tabla de GRU Airport del 1 de diciembre de 2026. Pare Seguro, socia de Movepark, lleva a la Terminal 3 en van y cobra R$ 76,30 por 7 días y R$ 199,90 por 30 en plaza descubierta, según su tabla del 1 de diciembre de 2026.');
  end if;

  -- ── 3. Quanto tempo posso deixar o carro ─────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'quanto-tempo-posso-deixar-o-carro-no-estacionamento-em-guarulhos' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_res, 'quanto-tempo-posso-deixar-o-carro-no-estacionamento-em-guarulhos',
      'Quanto tempo posso deixar o carro no estacionamento em Guarulhos?',
      'Pelo tempo que a viagem durar. O oficial e a Pare Seguro, parceira Movepark, seguem cobrando por dia depois de 30 diárias, sem teto. Na vaga descoberta da Pare Seguro, 60 diárias custam R$ 526,90, o pacote de R$ 199,90 mais R$ 10,90 por dia, na tabela de 01/12/2026. No oficial, o pacote de 30 diárias ganha R$ 21,00 por dia no Standard e R$ 24,00 no Premium, e 60 diárias no Standard somam R$ 1.158,00, na tabela do GRU Airport de 01/12/2026.',
      $md$## Estadia longa no Aeroporto de Guarulhos

Intercâmbio ou temporada fora: o carro pode ficar. O que muda depois de 30 diárias é a forma de cobrar, que passa a ser o pacote do mês mais uma diária fixa.

### Quanto custa passar de um mês

| Estadia | Pare Seguro, vaga descoberta | Pare Seguro, vaga coberta | Oficial Standard | Oficial Premium |
| --- | --- | --- | --- | --- |
| 30 diárias | R$ 199,90 | R$ 420,00 | R$ 528,00 | R$ 722,00 |
| 45 diárias | R$ 363,40 | R$ 1.003,50 | R$ 843,00 | R$ 1.082,00 |
| 60 diárias | R$ 526,90 | R$ 1.587,00 | R$ 1.158,00 | R$ 1.442,00 |

Pare Seguro na tabela de 01/12/2026, no motor de reservas da Movepark. Oficial calculado pela regra da tabela do GRU Airport de 01/12/2026: pacote de 30 diárias mais R$ 21,00 por dia no Standard e R$ 24,00 no Premium.

Na Pare Seguro, a vaga coberta muda de desenho depois do mês: cada diária acima de 30 custa R$ 38,90, contra R$ 10,90 na descoberta. Em 60 diárias, a descoberta sai R$ 1.060,10 mais barata.

### Antes de deixar o carro tanto tempo

- O preço sai pela quantidade de diárias da reserva, então reserve com a data de volta que você tem hoje.
- Se a volta mudar, veja [o que acontece se o voo atrasar ou você voltar antes](/faq/e-se-meu-voo-atrasar-ou-eu-voltar-antes-do-previsto-guarulhos-gru).
- Quem precisa da vaga todo mês, com idas e voltas, tem o contrato de mensalista do oficial: [existe estacionamento mensal no Aeroporto de Guarulhos](/faq/existe-estacionamento-mensal-no-aeroporto-de-guarulhos).$md$,
      18
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'how-long-can-i-leave-my-car-parked-at-guarulhos',
     'How long can I leave my car parked at Guarulhos?',
     'For as long as your trip lasts. The official car park and Pare Seguro, a Movepark partner, keep charging by the day after 30 days, with no cap. In Pare Seguro''s uncovered space, 60 days cost R$ 526.90, the R$ 199.90 package plus R$ 10.90 a day, on its 1 December 2026 table. At the official car park, the 30-day package adds R$ 21.00 a day in Standard and R$ 24.00 in Premium, so 60 days in Standard come to R$ 1,158.00 on GRU Airport''s 1 December 2026 table.'),
    (v_id, 'es', 'cuanto-tiempo-puedo-dejar-el-auto-en-el-estacionamiento-de-guarulhos',
     '¿Cuánto tiempo puedo dejar el auto en el estacionamiento de Guarulhos?',
     'Todo lo que dure el viaje. El oficial y Pare Seguro, socia de Movepark, siguen cobrando por día después de 30 días, sin tope. En la plaza descubierta de Pare Seguro, 60 días cuestan R$ 526,90, el paquete de R$ 199,90 más R$ 10,90 por día, según su tabla del 1 de diciembre de 2026. En el oficial, el paquete de 30 días suma R$ 21,00 por día en Standard y R$ 24,00 en Premium, y 60 días en Standard llegan a R$ 1.158,00, según la tabla de GRU Airport del 1 de diciembre de 2026.');
  end if;

  -- ── 4. Mais próximo ──────────────────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'qual-o-estacionamento-mais-proximo-do-aeroporto-de-guarulhos' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_chk, 'qual-o-estacionamento-mais-proximo-do-aeroporto-de-guarulhos',
      'Qual o estacionamento mais próximo do Aeroporto de Guarulhos?',
      'O oficial, que fica dentro do aeroporto. Segundo o GRU Airport, ele tem acesso direto aos Terminais 1, 2 e 3 e dispensa van. Fora do aeroporto, os mais próximos ficam a partir de 2,3 km em linha reta: Decolar Park (2,3 km), FlyPark (2,5 km), CallPark (2,6 km) e Aeropark (2,7 km), parceiro Movepark. A Pare Seguro, parceira Movepark com o menor preço da semana e do mês entre os parceiros, fica a 4,3 km, com van incluída na diária. Distâncias medidas pela Movepark em 03/12/2026.',
      $md$## Os estacionamentos mais próximos do Aeroporto de Guarulhos

Distância em linha reta até o aeroporto, medida no mapa pela Movepark em 03/12/2026. Os quatro primeiros fora do aeroporto aparecem na mesma ordem para quem embarca no Terminal 1, no 2 ou no 3.

| Estacionamento | Distância | Parceiro Movepark |
| --- | --- | --- |
| Oficial GRU Airport | dentro do aeroporto | não |
| Decolar Park | 2,3 km | não |
| FlyPark | 2,5 km | não |
| CallPark | 2,6 km | não |
| Aeropark | 2,7 km | sim |
| ServParking | 3,0 km | não |
| Airport Park | 3,0 km | não |
| Econopark | 3,0 km | não |
| Urban Park | 3,1 km | não |
| GoPark | 4,0 km | não |
| Ponce Park | 4,2 km | não |
| Pare Seguro | 4,3 km | sim |
| Aerovalet | 4,5 km | sim |
| MultiPark | 4,8 km | não |
| Bandeira Park | 4,8 km | não |
| Park 222 | 6,9 km | não |
| BR Parking Express | 9,7 km | não |

### Mais perto nem sempre chega antes

Fora do aeroporto, o tempo até o embarque depende da van: quanto ela leva e de quanto em quanto tempo sai. No Aeropark e na Pare Seguro, a van leva cerca de 10 minutos até o terminal e está incluída na diária. Em feriado e alta temporada, chegue com folga, porque a van enche.

Para comparar pelo preço, veja [qual o estacionamento mais barato perto do Aeroporto de Guarulhos](/faq/qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-guarulhos).$md$,
      19
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'which-is-the-closest-car-park-to-guarulhos-airport',
     'Which is the closest car park to Guarulhos Airport?',
     'The official one, inside the airport. According to GRU Airport, it has direct access to Terminals 1, 2 and 3 and needs no shuttle. Outside the airport, the closest start at 2.3 km in a straight line: Decolar Park (2.3 km), FlyPark (2.5 km), CallPark (2.6 km) and Aeropark (2.7 km), a Movepark partner. Pare Seguro, the Movepark partner with the lowest weekly and monthly price among the partners, is 4.3 km away, with the shuttle included in the daily rate. Distances measured by Movepark on 3 December 2026.'),
    (v_id, 'es', 'cual-es-el-estacionamiento-mas-cercano-al-aeropuerto-de-guarulhos',
     '¿Cuál es el estacionamiento más cercano al Aeropuerto de Guarulhos?',
     'El oficial, dentro del aeropuerto. Según GRU Airport, tiene acceso directo a las Terminales 1, 2 y 3 y no necesita van. Fuera del aeropuerto, los más cercanos están desde 2,3 km en línea recta: Decolar Park (2,3 km), FlyPark (2,5 km), CallPark (2,6 km) y Aeropark (2,7 km), socio de Movepark. Pare Seguro, la socia de Movepark con el menor precio de la semana y del mes entre los socios, está a 4,3 km, con la van incluida en la tarifa diaria. Distancias medidas por Movepark el 3 de diciembre de 2026.');
  end if;

  -- ── 5. Longa permanência ─────────────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'como-funciona-o-estacionamento-de-longa-permanencia-perto-do-aeroporto-de-guarulhos' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_chk, 'como-funciona-o-estacionamento-de-longa-permanencia-perto-do-aeroporto-de-guarulhos',
      'Como funciona o estacionamento de longa permanência perto do Aeroporto de Guarulhos?',
      'Você deixa o carro no pátio e vai de van ao terminal. Na Pare Seguro, parceira Movepark, você reserva pela Movepark, apresenta o voucher na chegada e a van de ida e volta, incluída na diária, leva cerca de 10 minutos até os Terminais 1, 2 e 3. Na volta, você chama a van pelo WhatsApp do estacionamento quando chega ao ponto de encontro. O preço por dia cai com a estadia: R$ 15,90 até 6 diárias, R$ 10,90 de 7 a 14 e o pacote de R$ 199,90 de 15 a 30, na tabela de 01/12/2026.',
      $md$## Passo a passo do estacionamento de longa permanência em Guarulhos

1. **Reserve com as datas do voo.** O preço sai pela quantidade de diárias da reserva.
2. **Chegue ao estacionamento com o voucher.** Veja [o que apresentar na chegada](/faq/o-que-apresentar-na-chegada-ao-estacionamento).
3. **Deixe o carro e pegue a van.** Na Pare Seguro o pátio tem câmeras 24 horas e a van leva até os Terminais 1, 2 e 3 em cerca de 10 minutos. Ela inclui 1 mala grande e 1 bagagem de mão ou mochila; volume a mais custa R$ 20,00, cobrado pela Pare Seguro na chegada, se houver espaço.
4. **Na volta, chame a van.** Já no ponto de encontro do terminal, chame pelo WhatsApp do estacionamento, e a van leva você até o carro.

Chegou antes ou atrasou? Veja [posso chegar antes ou sair depois do horário](/faq/posso-chegar-antes-ou-sair-depois-do-horario).

### Quanto custa por duração

| Estadia | Vaga descoberta | Por dia |
| --- | --- | --- |
| 2 diárias | R$ 31,80 | R$ 15,90 |
| 7 diárias | R$ 76,30 | R$ 10,90 |
| 14 diárias | R$ 152,60 | R$ 10,90 |
| 15 diárias | R$ 199,90 | R$ 13,33 |
| 30 diárias | R$ 199,90 | R$ 6,66 |

Tabela da Pare Seguro de 01/12/2026, no motor de reservas da Movepark. Entre 14 e 15 diárias o total sobe de R$ 152,60 para o pacote de R$ 199,90, que vale até 30 diárias.

Para escolher o tipo de vaga, veja [as vagas em Guarulhos são cobertas ou descobertas](/faq/as-vagas-em-guarulhos-sao-cobertas-ou-descobertas).$md$,
      20
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'how-does-long-term-parking-near-guarulhos-airport-work',
     'How does long-term parking near Guarulhos Airport work?',
     'You leave the car at the lot and take a van to the terminal. At Pare Seguro, a Movepark partner, you book through Movepark, show the voucher on arrival, and the round-trip van, included in the daily rate, takes about 10 minutes to Terminals 1, 2 and 3. On the way back, you call the van on the car park''s WhatsApp once you reach the meeting point. The daily price drops as the stay grows: R$ 15.90 up to 6 days, R$ 10.90 from 7 to 14 and the R$ 199.90 package from 15 to 30, on its 1 December 2026 table.'),
    (v_id, 'es', 'como-funciona-el-estacionamiento-de-larga-estancia-cerca-del-aeropuerto-de-guarulhos',
     '¿Cómo funciona el estacionamiento de larga estancia cerca del Aeropuerto de Guarulhos?',
     'Dejas el auto en el patio y vas en van hasta la terminal. En Pare Seguro, socia de Movepark, reservas por Movepark, presentas el voucher al llegar y la van de ida y vuelta, incluida en la tarifa diaria, tarda unos 10 minutos hasta las Terminales 1, 2 y 3. A la vuelta, llamas a la van por el WhatsApp del estacionamiento cuando llegas al punto de encuentro. El precio por día baja con la estancia: R$ 15,90 hasta 6 días, R$ 10,90 de 7 a 14 y el paquete de R$ 199,90 de 15 a 30, según su tabla del 1 de diciembre de 2026.');
  end if;
end $faq$;

-- Traduções no ar. `faq_i18n.is_published` nasce false (portão de 20261124090000, contra página
-- meio traduzida); estas têm pergunta e resposta completas, no mesmo formato das 28 traduções de
-- GRU já publicadas, então entram liberadas.
update public.faq_i18n i
   set is_published = true
  from public.faq f
 where f.id = i.faq_id
   and f.slug in (
     'tem-estacionamento-no-terminal-2-de-guarulhos',
     'quanto-custa-o-estacionamento-do-terminal-3-de-guarulhos',
     'quanto-tempo-posso-deixar-o-carro-no-estacionamento-em-guarulhos',
     'qual-o-estacionamento-mais-proximo-do-aeroporto-de-guarulhos',
     'como-funciona-o-estacionamento-de-longa-permanencia-perto-do-aeroporto-de-guarulhos'
   )
   and f.deleted_at is null
   and not i.is_published;
