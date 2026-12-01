-- Guarulhos: âncora do estacionamento oficial e o preço que a reserva de Bandeira Park e
-- MultiPark cobra. Conferido em 01/12/2026, para a campanha de comparação de preços de GRU e VCP.
--
-- 1. O oficial de Guarulhos não existia como lote mapeado, então a página de comparação
--    (/estacionamentos/aeroporto-guarulhos/mais-barato) não tinha a âncora do aeroporto, e os textos
--    citavam uma apuração de agosto/2026 com um setor Economy de R$ 22,00 que não existe mais: o mapa
--    e a tabela de valores do GRU Airport de 01/12/2026 só têm Standard (T1 e T2) e Premium,
--    Edifício Garagem e Flex (T2 e T3). A tabela é PNG
--    (Tabela_de_Valores_pt_2026_12_01.png, em gru.com.br/pt/passageiro/como-chegar-sair/estacionamento):
--
--      Standard   1 = R$ 83,00   6 a 10 = R$ 481,00   11 a 17 = R$ 502,00   18 a 30 = R$ 528,00
--                 acima de 30: pacote de 30 + R$ 21,00 por dia
--      Premium    1 = R$ 112,00  6 a 10 = R$ 591,00   11 a 17 = R$ 638,00   18 a 30 = R$ 722,00
--                 acima de 30: pacote de 30 + R$ 24,00 por dia
--
--    A ficha guarda o Standard, que é o mais barato do oficial. A reserva online do oficial
--    (Indigo Neo) respondeu "Falha ao carregar as taxas" na consulta, então vale o preço de balcão,
--    o mesmo critério do oficial de Viracopos. Coordenada do pátio Standard do Terminal 2 no
--    OpenStreetMap.
--
-- 2. Bandeira Park e MultiPark de Guarulhos dividem o pátio da Av. Novo Brasil, 954, e o site das
--    duas encaminha a reserva para o mesmo sistema (xpark), que cobra, para entrada em 02/12/2026,
--    vaga descoberta: 1 = R$ 24,99, 7 = R$ 125,93, 15 = R$ 233,87, 30 = R$ 323,82 (coberta
--    R$ 37,49 e R$ 388,60). O banco tinha o que o site anuncia (R$ 18,49 e R$ 13,31 a partir de 7),
--    valor que a reserva não cobra, e a MultiPark estava sem 15 e 30 diárias. Mesma correção feita
--    em Viracopos em 27/11 (20261209180000 e 20261209190000).
--
-- 3. FAQs de destino de Guarulhos (pt e as respostas en/es) que citavam o Economy, o oficial de
--    agosto/setembro, "o oficial cobra a mesma diária em qualquer duração" (a tabela de GRU tem
--    pacote por duração) e o Bandeira Park a R$ 18,49 como menor diária sem reserva. A menor diária
--    sem reserva passa a ser a do Park 222, R$ 18,99 (consulta de 26/11/2026). Cada campo é trocado
--    inteiro e só se o md5 ainda for o do texto lido em 01/12/2026; se alguém editou no meio, a
--    migration aborta inteira. Os posts do blog com os mesmos valores ficam para a rodada de
--    frescor (ver docs/specs/rotina-mensal-frescor.md).

do $gru$
declare
  v_dest uuid;
  n int;
  total int := 0;
begin
  select id into v_dest from public.destination where slug = 'aeroporto-internacional-de-sao-paulo-guarulhos';
  -- Guarda de replay: o banco do CI não tem o acervo.
  if v_dest is null or not exists (select 1 from public.faq where id = 'c13eae75-0754-48c6-ba32-8319c84602c0') then
    raise notice 'ancoragem gru: banco sem o acervo de 01/12, nada a fazer';
    return;
  end if;

  insert into public.prospect_location (
    destination_id, name, slug, public_slug, public_name, address, latitude, longitude,
    data_source, is_published,
    researched_daily_brl, researched_weekly_brl, researched_biweekly_brl, researched_monthly_brl,
    researched_at, research_source, last_reviewed_at
  ) values (
    v_dest, 'Estacionamento Oficial de Guarulhos (GRU Airport)', 'estacionamento-oficial-gru-airport',
    'estacionamento-oficial', 'Oficial GRU Airport - Estacionamento Aeroporto Guarulhos',
    'Rod. Hélio Smidt, s/nº - Aeroporto, Guarulhos - SP, 07190-100',
    -23.42357, -46.48198, 'manual', true,
    83.00, 481.00, 502.00, 528.00, date '2026-12-01',
    'Tabela de valores do GRU Airport de 01/12/2026 (site oficial do aeroporto, página do estacionamento), preço de balcão. Standard, Terminais 1 e 2: até 1 diária R$ 83,00; 6 a 10 diárias R$ 481,00; 11 a 17 R$ 502,00; 18 a 30 R$ 528,00; acima de 30, pacote mais R$ 21,00 por dia. Premium, Edifício Garagem e Flex (Terminais 2 e 3): R$ 112,00, R$ 591,00, R$ 638,00 e R$ 722,00. Operação da Indigo; a reserva online dela não carregou tarifa na consulta.',
    now()
  )
  on conflict (slug) do nothing;

  update public.prospect_location
     set researched_daily_brl = 24.99, researched_weekly_brl = 125.93,
         researched_biweekly_brl = 233.87, researched_monthly_brl = 323.82,
         researched_at = date '2026-12-01', last_reviewed_at = now(),
         research_source = 'Sistema de reserva para onde o site multipark.com.br encaminha (xpark), consultado em 01/12/2026 para entrada em 02/12/2026, vaga descoberta: 1 = R$ 24,99, 7 = R$ 125,93, 15 = R$ 233,87, 30 = R$ 323,82; coberta 1 = R$ 37,49, 30 = R$ 388,60. O site anuncia R$ 13,31 por dia a partir da 7ª diária, valor que a reserva não cobra. Mesmo pátio do Bandeira Park (Av. Novo Brasil, 954).'
   where destination_id = v_dest and public_slug = 'multipark' and converted_location_id is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: MultiPark de Guarulhos não encontrada'; end if;

  update public.prospect_location
     set researched_daily_brl = 24.99, researched_weekly_brl = 125.93,
         researched_biweekly_brl = 233.87, researched_monthly_brl = 323.82,
         researched_at = date '2026-12-01', last_reviewed_at = now(),
         research_source = 'Sistema de reserva para onde o site bandeirapark.com.br encaminha (xpark), consultado em 01/12/2026 para entrada em 02/12/2026, vaga descoberta: 1 = R$ 24,99, 7 = R$ 125,93, 15 = R$ 233,87, 30 = R$ 323,82; coberta 1 = R$ 37,49, 30 = R$ 388,60. O site ainda anuncia R$ 18,49 a diária (13,31 / 10,18 / 7,98 por faixa) e diária de R$ 7,98 com cupom, valores que a reserva sem cupom não cobra. Mesmo pátio da MultiPark (Av. Novo Brasil, 954).'
   where destination_id = v_dest and public_slug = 'bandeira-park' and converted_location_id is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: Bandeira Park de Guarulhos não encontrado'; end if;

  -- faq · quanto-custa-estacionar-no-aeroporto-de-guarulhos · pt · answer
  update public.faq set answer = $f1$Na Pare Seguro, R$ 76,30 a semana e R$ 199,90 o mês. São 7 e 30 diárias na vaga descoberta da Pare Seguro, parceira Movepark, na tabela de 01/12/2026: o menor preço de Guarulhos na semana e no mês. O mais barato muda com a duração. Em 1 diária é a Aerovalet, com R$ 16,90 (a Pare Seguro pede no mínimo 2). De 2 a 14 diárias é a Pare Seguro, a R$ 15,90 por dia até 6 diárias e R$ 10,90 de 7 a 14. De 15 a 22 volta a ser a Aerovalet (15 diárias por R$ 178,50), e de 23 a 30 a Pare Seguro, no pacote fixo de R$ 199,90. Preços da Aerovalet na tabela de 28/10/2026. Sem reserva online pela Movepark, a menor diária consultada em 26/11/2026 era a do Park 222, R$ 18,99. No estacionamento oficial, a diária vai de R$ 83,00 no Standard a R$ 112,00 no Premium, na tabela de 01/12/2026.$f1$
   where id = 'c13eae75-0754-48c6-ba32-8319c84602c0' and md5(answer) = '91539920ec00bcc76cda3ed17648ca4e';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq · quanto-custa-estacionar-no-aeroporto-de-guarulhos · pt · answer'; end if;
  total := total + 1;

  -- faq · quanto-custa-estacionar-no-aeroporto-de-guarulhos · pt · body_md
  update public.faq set body_md = $f2$Na vaga descoberta, o menor preço de Guarulhos na semana e no mês é o da Pare Seguro, parceira Movepark: R$ 76,30 por 7 diárias e R$ 199,90 por 30, na tabela de 01/12/2026. Em 1 diária e de 15 a 22 diárias, a mais barata é a Aerovalet.

### Quanto custa cada duração nos parceiros Movepark

| Estadia | Pare Seguro | Aerovalet | Aeropark | Mais barato |
|---|---|---|---|---|
| 1 diária | mínimo de 2 diárias | **R$ 16,90** | mínimo de 2 diárias | Aerovalet |
| 2 diárias | **R$ 31,80** | R$ 33,80 | R$ 39,80 | Pare Seguro |
| 7 diárias | **R$ 76,30** | R$ 83,30 | R$ 132,30 | Pare Seguro |
| 15 diárias | R$ 199,90 | **R$ 178,50** | R$ 283,50 | Aerovalet |
| 30 diárias | **R$ 199,90** | R$ 207,00 | R$ 537,00 | Pare Seguro |

Vaga descoberta. Preços da Pare Seguro na tabela de 01/12/2026, da Aerovalet na de 28/10/2026 e do Aeropark na de 13/11/2026.

A Pare Seguro cobra R$ 15,90 por dia de 2 a 6 diárias, R$ 10,90 de 7 a 14 e um pacote fixo de R$ 199,90 de 15 a 30. A Aerovalet fica mais barata de 15 a 22 diárias porque a diária dela cai para R$ 8,90 a partir da 17ª. Na vaga coberta a mais barata segue a Aerovalet: R$ 19,90 a diária, R$ 97,30 por 7 e R$ 267,00 por 30. A coberta da Pare Seguro custa R$ 38,90 por dia e R$ 420,00 no pacote de 15 a 30 diárias.

### Comparativo com os outros estacionamentos perto do Aeroporto de Guarulhos (GRU)

| Estacionamento | Diária a partir de | Como é |
|---|---|---|
| **Pare Seguro (parceiro Movepark)** | R$ 15,90 por dia | Vaga descoberta a 3,97 km do Terminal 1, com entrada a partir de 2 diárias; R$ 10,90 por dia de 7 a 14 |
| **Aerovalet (parceiro Movepark)** | R$ 16,90 | Vaga descoberta a 4,85 km do Terminal 1; coberta por R$ 19,90 |
| Park 222 | R$ 18,99 | Descoberta; para 1 ou 2 diárias o site pede consulta |
| **Aeropark (parceiro Movepark)** | R$ 19,90 por dia | Vaga descoberta, com entrada a partir de 2 diárias |
| Decolar Park | R$ 20,90 | Descoberta, traslado 24h a cada 15 minutos |
| GoPark | R$ 24,90 | Descoberta, no preço promocional da reserva online; quem usa a van fica no mínimo 3 diárias |
| Bandeira Park | R$ 24,99 | Descoberta, com reserva no site dele; 7 diárias por R$ 125,93 e 30 por R$ 323,82 |
| MultiPark | R$ 24,99 | Mesmo pátio e mesma tabela do Bandeira Park; coberta a R$ 37,49 |
| FlyPark | R$ 40,80 | Pátio com sombreadores |
| Estacionamento oficial GRU (Indigo) | R$ 83,00 | Standard, junto aos Terminais 1 e 2; Premium, Edifício Garagem e Flex a R$ 112,00 |

Em estadia longa a distância entre os dois grupos aumenta: 30 diárias na vaga descoberta saem por R$ 199,90 na Pare Seguro, o que dá R$ 6,66 por dia, contra R$ 323,82 no Bandeira Park e na MultiPark, R$ 408,00 no FlyPark e R$ 528,00 no Standard do oficial.

O preço do parceiro Movepark sai do motor de reservas, na tabela da Pare Seguro de 01/12/2026, na da Aerovalet de 28/10/2026 e na do Aeropark de 13/11/2026, e fica sempre atualizado na [tabela de preços de Guarulhos](/estacionamentos/aeroporto-guarulhos/precos). Os valores dos estacionamentos sem reserva online vêm do site de cada um e do sistema de reserva para onde ele encaminha, conferidos em 26 de novembro e em 1º de dezembro de 2026. Bandeira Park e MultiPark dividem o pátio da Av. Novo Brasil, 954, e a reserva das duas cobra o mesmo valor. Os do estacionamento oficial vêm da tabela de valores do GRU Airport de 1º de dezembro de 2026. Podem mudar sem aviso.

Para reservar com preço fechado, veja as vagas na [Pare Seguro](/estacionamentos/aeroporto-guarulhos/pare-seguro) ou na página do [Aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos).$f2$
   where id = 'c13eae75-0754-48c6-ba32-8319c84602c0' and md5(body_md) = 'b2136f4cfcd26c7ccda912b3fe6869c0';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq · quanto-custa-estacionar-no-aeroporto-de-guarulhos · pt · body_md'; end if;
  total := total + 1;

  -- faq · qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-guarulhos · pt · answer
  update public.faq set answer = $f3$É a Pare Seguro: R$ 76,30 a semana e R$ 199,90 o mês. São 7 e 30 diárias na vaga descoberta da Pare Seguro, parceira Movepark, na tabela de 01/12/2026: os menores preços perto do Aeroporto de Guarulhos na semana e no mês. Em 1 diária a menor é a da Aerovalet, R$ 16,90, porque a Pare Seguro pede no mínimo 2. De 2 a 14 diárias a Pare Seguro segue na frente, a R$ 15,90 por dia até 6 diárias e R$ 10,90 de 7 a 14. De 15 a 22 a Aerovalet fica mais barata (15 diárias por R$ 178,50), e de 23 a 30 volta a valer o pacote de R$ 199,90 da Pare Seguro. Preços da Aerovalet na tabela de 28/10/2026. Entre os lotes sem reserva online pela Movepark, a menor diária consultada em 26/11/2026 era a do Park 222, R$ 18,99, e o menor total de 7 diárias era o do Bandeira Park e da MultiPark, R$ 125,93, em 01/12/2026.$f3$
   where id = '8bd38575-2707-4edc-8360-45d05fb239d9' and md5(answer) = 'beed7741ad82f77e4ec80b0fad4ac304';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq · qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-guarulhos · pt · answer'; end if;
  total := total + 1;

  -- faq · qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-guarulhos · pt · body_md
  update public.faq set body_md = $f4$## O mais barato em cada duração

Na vaga descoberta, o estacionamento mais barato de Guarulhos muda com o número de diárias:

| Estadia | Pare Seguro | Aerovalet | Mais barato |
|---|---|---|---|
| 1 diária | mínimo de 2 diárias | R$ 16,90 | Aerovalet |
| 2 a 6 diárias | R$ 15,90 por dia | R$ 16,90 por dia | Pare Seguro |
| 7 a 14 diárias | R$ 10,90 por dia | R$ 11,90 por dia | Pare Seguro |
| 15 e 16 diárias | R$ 199,90 fixo | R$ 178,50 e R$ 190,40 | Aerovalet |
| 17 a 22 diárias | R$ 199,90 fixo | de R$ 151,30 a R$ 195,80 | Aerovalet |
| 23 a 29 diárias | R$ 199,90 fixo | de R$ 204,70 a R$ 258,10 | Pare Seguro |
| 30 diárias | R$ 199,90 fixo | R$ 207,00 | Pare Seguro |

Preços da Pare Seguro na tabela de 01/12/2026 e da Aerovalet na de 28/10/2026, do motor de reservas da Movepark. O Aeropark, terceiro parceiro em Guarulhos, cobra mais em todas as durações: R$ 132,30 por 7 diárias e R$ 537,00 por 30, na tabela de 13/11/2026.

Os parceiros também ficam abaixo dos lotes sem reserva online pela Movepark. Bandeira Park e MultiPark, que dividem o mesmo pátio, cobram R$ 125,93 por 7 diárias, R$ 233,87 por 15 e R$ 323,82 por 30 na reserva, em consulta de 01/12/2026. No estacionamento oficial, o Standard sai por R$ 481,00 em 7 diárias e R$ 528,00 em 30, na tabela de 01/12/2026.

Dois degraus da Pare Seguro mudam a conta: 7 diárias (R$ 76,30) custam menos que 6 (R$ 95,40), e 14 diárias (R$ 152,60) custam menos que 15 (R$ 199,90). A explicação está em [compensa deixar o carro mais dias no Aeroporto de Guarulhos](/faq/compensa-deixar-o-carro-mais-dias-no-aeroporto-de-guarulhos).

Na vaga coberta a mais barata segue a Aerovalet: R$ 19,90 a diária, R$ 97,30 por 7 e R$ 267,00 por 30. A coberta da Pare Seguro custa R$ 38,90 por dia e R$ 420,00 no pacote de 15 a 30 diárias.

O comparativo completo, estacionamento por estacionamento, está em [Quanto custa estacionar no Aeroporto de Guarulhos](/faq/quanto-custa-estacionar-no-aeroporto-de-guarulhos).

O preço atualizado dos parceiros Movepark, por período de 1 a 30 diárias, está na [tabela de preços de Guarulhos](/estacionamentos/aeroporto-guarulhos/precos).$f4$
   where id = '8bd38575-2707-4edc-8360-45d05fb239d9' and md5(body_md) = 'f2102b29022489449a0d8ac44648ccc0';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq · qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-guarulhos · pt · body_md'; end if;
  total := total + 1;

  -- faq · vale-mais-a-pena-o-estacionamento-oficial-de-guarulhos-ou-um-particular · pt · answer
  update public.faq set answer = $f5$No preço, ganha o particular: R$ 199,90 o mês. É o valor de 30 diárias na vaga descoberta da Pare Seguro, parceira Movepark, ou R$ 6,66 por dia, na tabela de 01/12/2026. No oficial, o mesmo mês custa R$ 528,00 no Standard e R$ 722,00 no Premium, na tabela do GRU Airport de 01/12/2026. Em 1 diária a distância é maior: R$ 16,90 na Aerovalet, na tabela de 28/10/2026, contra R$ 83,00 no Standard. A vantagem do oficial é o tempo, porque o carro fica junto ao terminal, sem traslado.$f5$
   where id = '028691c1-9445-4db8-826b-6755e80b0acc' and md5(answer) = '095e89e6a1d924dc3858c9fd59a2e347';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq · vale-mais-a-pena-o-estacionamento-oficial-de-guarulhos-ou-um-particular · pt · answer'; end if;
  total := total + 1;

  -- faq · vale-mais-a-pena-o-estacionamento-oficial-de-guarulhos-ou-um-particular · pt · body_md
  update public.faq set body_md = $f6$## Oficial ou particular em Guarulhos

O estacionamento oficial de Guarulhos tem duas faixas de preço. O Standard, junto aos Terminais 1 e 2, cobra R$ 83,00 a diária. O Premium, nos Terminais 2 e 3, o Edifício Garagem e o Flex, no Terminal 3, cobram R$ 112,00. As duas faixas têm pacote por duração, e mesmo o pacote do oficial fica acima dos parceiros da Movepark.

### A conta em 30 diárias

| Opção | Por dia | Total no mês |
| --- | --- | --- |
| Pare Seguro, vaga descoberta | R$ 6,66 | R$ 199,90 |
| Aerovalet, vaga descoberta | R$ 6,90 | R$ 207,00 |
| Aerovalet, vaga coberta | R$ 8,90 | R$ 267,00 |
| Pare Seguro, vaga coberta | R$ 14,00 | R$ 420,00 |
| Oficial, Standard | R$ 17,60 | R$ 528,00 |
| Aeropark, vaga descoberta | R$ 17,90 | R$ 537,00 |
| Aeropark, vaga coberta | R$ 23,90 | R$ 717,00 |
| Oficial, Premium, Edifício Garagem e Flex | R$ 24,07 | R$ 722,00 |

Em 7 diárias a diferença é maior: R$ 76,30 na vaga descoberta da Pare Seguro, o menor preço de Guarulhos na semana, contra R$ 481,00 no Standard.

### Quando o oficial ganha?

Em ida e volta no mesmo dia, ou numa viagem curta em que o tempo pesa mais que o preço: o carro fica junto ao terminal, sem esperar a van. No preço, o particular sai na frente desde a primeira diária, com R$ 16,90 na vaga descoberta da Aerovalet contra R$ 83,00 no Standard.

Preços da Pare Seguro na tabela de 01/12/2026, da Aerovalet na de 28/10/2026 e do Aeropark na de 13/11/2026, do motor de reservas da Movepark. Os do oficial vêm da tabela de valores do GRU Airport de 01/12/2026. O comparativo completo está em [quanto custa estacionar no Aeroporto de Guarulhos](/faq/quanto-custa-estacionar-no-aeroporto-de-guarulhos).$f6$
   where id = '028691c1-9445-4db8-826b-6755e80b0acc' and md5(body_md) = 'cf0115adf5932b3afb9e0992579035ec';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq · vale-mais-a-pena-o-estacionamento-oficial-de-guarulhos-ou-um-particular · pt · body_md'; end if;
  total := total + 1;

  -- faq · existe-estacionamento-mensal-no-aeroporto-de-guarulhos · pt · answer
  update public.faq set answer = $f7$Existe no oficial, e o mês mais barato sai a R$ 199,90. O GRU Airport mantém canal de mensalistas e cobra R$ 528,00 de 18 a 30 diárias no Standard, mais diária fixa de R$ 21,00 acima de 30, na tabela de 01/12/2026. Na Movepark o que existe é a tabela por duração: 30 diárias na vaga descoberta saem por R$ 199,90 na Pare Seguro, ou R$ 6,66 por dia, na tabela de 01/12/2026, o menor preço de Guarulhos para o mês. Na vaga coberta, a mais barata é a Aerovalet, com R$ 267,00 em 30 diárias na tabela de 28/10/2026.$f7$
   where id = 'd92329d6-e25b-4333-a903-c6674225a203' and md5(answer) = '13932ec0690176756e86b30541ebaffd';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq · existe-estacionamento-mensal-no-aeroporto-de-guarulhos · pt · answer'; end if;
  total := total + 1;

  -- faq · existe-estacionamento-mensal-no-aeroporto-de-guarulhos · pt · body_md
  update public.faq set body_md = $f8$## Mensal, ou 30 diárias?

São dois produtos diferentes e a confusão custa dinheiro. O estacionamento oficial do Aeroporto Internacional de São Paulo/Guarulhos (GRU) tem contrato de mensalista, com canal próprio de atendimento. A Movepark não tem mensalidade: o motor de reservas precifica a estadia por número de diárias, e 30 diárias é só mais uma duração na tabela.

### Quanto custa o mês em cada opção

| Opção | 30 dias | Por dia |
| --- | --- | --- |
| Pare Seguro, vaga descoberta | R$ 199,90 | R$ 6,66 |
| Aerovalet, vaga descoberta | R$ 207,00 | R$ 6,90 |
| Aerovalet, vaga coberta | R$ 267,00 | R$ 8,90 |
| Pare Seguro, vaga coberta | R$ 420,00 | R$ 14,00 |
| Oficial Standard, faixa de 18 a 30 diárias | R$ 528,00 | R$ 17,60 |
| Aeropark, vaga descoberta | R$ 537,00 | R$ 17,90 |
| Aeropark, vaga coberta | R$ 717,00 | R$ 23,90 |
| Oficial Premium, Edifício Garagem e Flex | R$ 722,00 | R$ 24,07 |

Preços Movepark do motor de reservas, na tabela da Pare Seguro de 1º de dezembro de 2026, na da Aerovalet de 28 de outubro de 2026 e na do Aeropark de 13 de novembro de 2026. Preços do oficial na tabela de valores do GRU Airport de 1º de dezembro de 2026.

### O que acontece acima de 30 dias

A tabela oficial trata o mês como teto e cobra por dia depois dele: pacote de 30 diárias mais diária fixa de R$ 21,00 no Standard e de R$ 24,00 no Premium. Na Pare Seguro a conta segue o mesmo desenho: o pacote de R$ 199,90 mais R$ 10,90 por dia, e 31 diárias saem por R$ 210,80 na tabela de 1º de dezembro de 2026. Na Aerovalet, 31 diárias custam R$ 213,90 na tabela de 28 de outubro de 2026.

### A curva de desconto por duração

Na vaga descoberta o valor por dia cai conforme a estadia cresce.

| Duração | Pare Seguro | Aerovalet |
| --- | --- | --- |
| 1 diária | mínimo de 2 diárias | R$ 16,90 |
| 7 diárias | R$ 76,30 (R$ 10,90/dia) | R$ 83,30 (R$ 11,90/dia) |
| 15 diárias | R$ 199,90 (R$ 13,33/dia) | R$ 178,50 (R$ 11,90/dia) |
| 20 diárias | R$ 199,90 | R$ 178,00 (R$ 8,90/dia) |
| 30 diárias | R$ 199,90 (R$ 6,66/dia) | R$ 207,00 (R$ 6,90/dia) |

Na Pare Seguro o pacote de R$ 199,90 vale de 15 a 30 diárias, então quem fica o mês inteiro paga o mesmo que quem fica 15 dias. Na Aerovalet o desconto de cada faixa vale para a estadia inteira: 20 diárias saem mais baratas que 15, e 30 mais baratas que 29 (R$ 207,00 contra R$ 258,10). Contra o pacote de R$ 528,00 do Standard, os dois parceiros ficam abaixo em toda a faixa de 18 a 30 diárias: a Pare Seguro cobra R$ 199,90 em qualquer ponto dela, e o ponto mais caro da Aerovalet é 29 diárias, a R$ 258,10. Tabela da Pare Seguro de 1º de dezembro de 2026 e da Aerovalet de 28 de outubro de 2026.

A conta por duração também está em [compensa deixar o carro mais dias no Aeroporto de Guarulhos](/faq/compensa-deixar-o-carro-mais-dias-no-aeroporto-de-guarulhos).$f8$
   where id = 'd92329d6-e25b-4333-a903-c6674225a203' and md5(body_md) = 'cae33a45bbaa91b3af3454e922bcce56';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq · existe-estacionamento-mensal-no-aeroporto-de-guarulhos · pt · body_md'; end if;
  total := total + 1;

  -- faq · existe-limite-de-altura-gabarito-para-suvs-vans-ou-furgoes-guarulhos-gru · pt · body_md
  update public.faq set body_md = $f9$## Limite de altura pra SUV, van e furgão no Aeroporto de Guarulhos

Em Guarulhos o oficial tem pátios descobertos junto aos terminais e o Edifício Garagem do Terminal 3, coberto e com gabarito; nos lotes da região a maioria das vagas econômicas é descoberta, sem limite de altura. Em pátio descoberto não existe gabarito: caminhonete com capota alta, van de turismo e furgão entram sem susto.

- Meça o carro com antena, rack e bagageiro: é a altura real que passa na portaria.
- SUV comum fica entre 1,70 m e 1,90 m e passa na maioria das garagens; van e motorhome quase nunca.
- Na dúvida, escolha vaga descoberta ou confirme o gabarito com o estacionamento antes de reservar.

Veja também: [vaga coberta ou descoberta, qual escolher](/faq/as-vagas-em-guarulhos-sao-cobertas-ou-descobertas).$f9$
   where id = 'c6611699-f2ff-4e0f-a67f-b8cb25e19595' and md5(body_md) = 'f39a14020177d2451a5ff76df6efa006';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq · existe-limite-de-altura-gabarito-para-suvs-vans-ou-furgoes-guarulhos-gru · pt · body_md'; end if;
  total := total + 1;

  -- faq · compensa-deixar-o-carro-mais-dias-no-aeroporto-de-guarulhos · pt · answer
  update public.faq set answer = $f10$Compensa: na Pare Seguro, o dia cai de R$ 15,90 a R$ 6,66. Na vaga descoberta, ele sai de R$ 15,90 (2 a 6 diárias) para R$ 10,90 (7 a 14) e chega a R$ 6,66 em 30 diárias, no pacote fixo de R$ 199,90, na tabela de 01/12/2026. Por isso 7 diárias (R$ 76,30) custam menos que 6 (R$ 95,40). O degrau ao contrário fica entre 14 diárias (R$ 152,60) e 15 (R$ 199,90), quando entra o pacote. Na Aerovalet a descoberta vai de R$ 16,90 por dia a R$ 6,90 em 30 diárias, e a coberta de R$ 19,90 a R$ 8,90. No Standard do oficial, o dia vai de R$ 83,00 em 1 diária a R$ 17,60 em 30, na tabela do GRU Airport de 01/12/2026. Preços da Aerovalet na tabela de 28/10/2026.$f10$
   where id = '7288e5fb-050c-47a0-80a4-ed143bf3b461' and md5(answer) = '025fafd0e0429305dc81bcb8f1f3b9dc';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq · compensa-deixar-o-carro-mais-dias-no-aeroporto-de-guarulhos · pt · answer'; end if;
  total := total + 1;

  -- faq · o-estacionamento-do-aeroporto-de-guarulhos-aceita-sem-parar-conectcar-ou-veloe · pt · body_md
  update public.faq set body_md = $f11$## O que a cancela do oficial aceita em Guarulhos

O estacionamento oficial do Aeroporto Internacional de São Paulo/Guarulhos (GRU), em Cumbica, é operado pela Indigo Group Brasil. A lista de meios de pagamento publicada pelo próprio aeroporto é curta e direta.

| Meio de pagamento | Aceito na cancela |
| --- | --- |
| Tag Sem Parar | Sim |
| Tag Connect Car | Sim |
| Tag Veloe | Sim |
| Tag Taggy | Sim |
| Cartão de crédito e débito | Sim |
| Dinheiro, somente em real | Sim |
| QR Code do ticket | Sim |

Fonte: site do GRU Airport, consultado em 17 de setembro de 2026.

### A tag paga, ela não reserva

A tag resolve a fila do caixa na saída. Ela não segura vaga nem muda o valor: você paga a tabela vigente do pátio em que entrou. Pátio lotado em véspera de feriado continua lotado para quem tem tag.

### Quanto a cancela vai cobrar

Na tabela oficial de 1º de dezembro de 2026, a diária parte de R$ 83,00 no Standard, que atende os Terminais 1 e 2, e de R$ 112,00 no Premium, no Edifício Garagem e no Flex, que atendem os Terminais 2 e 3. A tag debita esse valor, seja ele qual for.

### E nos lotes parceiros da Movepark?

Os parceiros de Guarulhos ficam fora do aeroporto, então a entrada deles não é a cancela do GRU Airport. A ficha da unidade na Movepark ainda não declara quais meios de pagamento cada portaria aceita. A resposta honesta é confirmar com a unidade antes de contar com a tag.

Se o que você procura é o valor da diária, a comparação da região está em [quanto custa estacionar no Aeroporto de Guarulhos](/faq/quanto-custa-estacionar-no-aeroporto-de-guarulhos).$f11$
   where id = '03238702-6e39-428e-b8c7-91098b6c19fa' and md5(body_md) = '58665692179f036b37139893b546bd46';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq · o-estacionamento-do-aeroporto-de-guarulhos-aceita-sem-parar-conectcar-ou-veloe · pt · body_md'; end if;
  total := total + 1;

  -- faq_i18n · compensa-deixar-o-carro-mais-dias-no-aeroporto-de-guarulhos · en · answer
  update public.faq_i18n set answer = $f12$It is, and at Pare Seguro the drop is steep: for an uncovered spot the daily cost goes from R$ 15.90 (2 to 6 days) to R$ 10.90 (7 to 14) and reaches R$ 6.66 over 30 days, on the flat R$ 199.90 package, on its 1 December 2026 table. That is why 7 days (R$ 76.30) cost less than 6 (R$ 95.40). The step the other way sits between 14 days (R$ 152.60) and 15 (R$ 199.90), when the package starts. At Aerovalet the uncovered spot goes from R$ 16.90 a day to R$ 6.90 over 30 days, and the covered one from R$ 19.90 to R$ 8.90. In the official Standard sector the daily cost goes from R$ 83.00 for 1 day to R$ 17.60 over 30 days, on the GRU Airport table of 1 December 2026. Aerovalet prices from its 28 October 2026 table.$f12$
   where faq_id = '7288e5fb-050c-47a0-80a4-ed143bf3b461' and locale = 'en' and md5(answer) = '2bbc34daa8d1cb3aac64fd644c9377d2';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq_i18n · compensa-deixar-o-carro-mais-dias-no-aeroporto-de-guarulhos · en · answer'; end if;
  total := total + 1;

  -- faq_i18n · compensa-deixar-o-carro-mais-dias-no-aeroporto-de-guarulhos · es · answer
  update public.faq_i18n set answer = $f13$Conviene, y en Pare Seguro la baja es grande: en plaza descubierta el día pasa de R$ 15,90 (2 a 6 días) a R$ 10,90 (7 a 14) y llega a R$ 6,66 en 30 días, con el paquete fijo de R$ 199,90, según su tabla del 1 de diciembre de 2026. Por eso 7 días (R$ 76,30) cuestan menos que 6 (R$ 95,40). El escalón al revés está entre 14 días (R$ 152,60) y 15 (R$ 199,90), cuando entra el paquete. En Aerovalet la descubierta va de R$ 16,90 por día a R$ 6,90 en 30 días, y la cubierta de R$ 19,90 a R$ 8,90. En el sector Standard del oficial, el día va de R$ 83,00 en 1 día a R$ 17,60 en 30 días, según la tabla de GRU Airport del 1 de diciembre de 2026. Precios de Aerovalet según su tabla del 28 de octubre de 2026.$f13$
   where faq_id = '7288e5fb-050c-47a0-80a4-ed143bf3b461' and locale = 'es' and md5(answer) = '92dd6a6cc68b057f71c156ea191853b4';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq_i18n · compensa-deixar-o-carro-mais-dias-no-aeroporto-de-guarulhos · es · answer'; end if;
  total := total + 1;

  -- faq_i18n · existe-estacionamento-mensal-no-aeroporto-de-guarulhos · en · answer
  update public.faq_i18n set answer = $f14$There is at the official one: GRU Airport keeps a season-ticket channel and charges R$ 528.00 for 18 to 30 days in Standard, plus a flat R$ 21.00 a day beyond 30, on its 1 December 2026 table. At Movepark what exists is the per-duration table: 30 days in an uncovered spot cost R$ 199.90 at Pare Seguro, or R$ 6.66 a day, on its 1 December 2026 table, the lowest price at Guarulhos for a month. For a covered spot the cheapest is Aerovalet, at R$ 267.00 for 30 days on its 28 October 2026 table.$f14$
   where faq_id = 'd92329d6-e25b-4333-a903-c6674225a203' and locale = 'en' and md5(answer) = '499c1d92f628c5d44c35286420101b53';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq_i18n · existe-estacionamento-mensal-no-aeroporto-de-guarulhos · en · answer'; end if;
  total := total + 1;

  -- faq_i18n · existe-estacionamento-mensal-no-aeroporto-de-guarulhos · es · answer
  update public.faq_i18n set answer = $f15$Sí, en el oficial: GRU Airport mantiene un canal de abonados y cobra R$ 528,00 de 18 a 30 días en Standard, más una tarifa fija de R$ 21,00 por día arriba de 30, según su tabla del 1 de diciembre de 2026. En Movepark lo que existe es la tabla por duración: 30 días en plaza descubierta salen R$ 199,90 en Pare Seguro, o R$ 6,66 por día, según su tabla del 1 de diciembre de 2026, el menor precio de Guarulhos para el mes. En plaza cubierta la más barata es Aerovalet, con R$ 267,00 en 30 días según su tabla del 28 de octubre de 2026.$f15$
   where faq_id = 'd92329d6-e25b-4333-a903-c6674225a203' and locale = 'es' and md5(answer) = 'daad5e0d6e74c18dc490052189821c9f';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq_i18n · existe-estacionamento-mensal-no-aeroporto-de-guarulhos · es · answer'; end if;
  total := total + 1;

  -- faq_i18n · qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-guarulhos · en · answer
  update public.faq_i18n set answer = $f16$For a week or a month, the cheapest parking near Guarulhos Airport is Pare Seguro, a Movepark partner: R$ 76.30 for 7 days and R$ 199.90 for 30 days for an uncovered spot, on its 1 December 2026 table. For 1 day the lowest rate is Aerovalet, R$ 16.90, because Pare Seguro requires at least 2 days. From 2 to 14 days Pare Seguro stays ahead, at R$ 15.90 a day up to 6 days and R$ 10.90 from 7 to 14. From 15 to 22 days Aerovalet is cheaper (15 days for R$ 178.50), and from 23 to 30 the Pare Seguro R$ 199.90 package wins again. Aerovalet prices from its 28 October 2026 table. Among the lots without online booking through Movepark, the lowest daily rate checked on 26 November 2026 was Park 222, R$ 18.99, and the lowest 7-day total was Bandeira Park and MultiPark, R$ 125.93, checked on 1 December 2026.$f16$
   where faq_id = '8bd38575-2707-4edc-8360-45d05fb239d9' and locale = 'en' and md5(answer) = 'ee9974fef24ae3fa727e9ae0936886dd';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq_i18n · qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-guarulhos · en · answer'; end if;
  total := total + 1;

  -- faq_i18n · qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-guarulhos · es · answer
  update public.faq_i18n set answer = $f17$Para una semana o un mes, el estacionamiento más barato cerca del Aeropuerto de Guarulhos es Pare Seguro, socio de Movepark: R$ 76,30 por 7 días y R$ 199,90 por 30 en plaza descubierta, según su tabla del 1 de diciembre de 2026. Para 1 día la tarifa más baja es la de Aerovalet, R$ 16,90, porque Pare Seguro pide como mínimo 2. De 2 a 14 días Pare Seguro sigue adelante, a R$ 15,90 por día hasta 6 días y R$ 10,90 de 7 a 14. De 15 a 22 días Aerovalet sale más barato (15 días por R$ 178,50), y de 23 a 30 vuelve a ganar el paquete de R$ 199,90 de Pare Seguro. Precios de Aerovalet según su tabla del 28 de octubre de 2026. Entre los predios sin reserva en línea por Movepark, la tarifa diaria más baja consultada el 26 de noviembre de 2026 era la de Park 222, R$ 18,99, y el menor total de 7 días era el de Bandeira Park y MultiPark, R$ 125,93, consultado el 1 de diciembre de 2026.$f17$
   where faq_id = '8bd38575-2707-4edc-8360-45d05fb239d9' and locale = 'es' and md5(answer) = '14addfd035560c64f7514f5f85ce2bc6';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq_i18n · qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-guarulhos · es · answer'; end if;
  total := total + 1;

  -- faq_i18n · quanto-custa-estacionar-no-aeroporto-de-guarulhos · en · answer
  update public.faq_i18n set answer = $f18$For an uncovered spot, parking near Guarulhos Airport costs from R$ 76.30 for 7 days and R$ 199.90 for 30 days at Pare Seguro, a Movepark partner, on its 1 December 2026 table: the lowest price at Guarulhos for a week and for a month. The cheapest option changes with the length of stay. For 1 day it is Aerovalet, at R$ 16.90 (Pare Seguro requires at least 2 days). From 2 to 14 days it is Pare Seguro, at R$ 15.90 a day up to 6 days and R$ 10.90 from 7 to 14. From 15 to 22 days Aerovalet is cheaper again (15 days for R$ 178.50), and from 23 to 30 it is Pare Seguro, on the flat R$ 199.90 package. Aerovalet prices from its 28 October 2026 table. Without online booking through Movepark, the lowest daily rate checked on 26 November 2026 was Park 222, at R$ 18.99. At the official car park the daily rate runs from R$ 83.00 in Standard to R$ 112.00 in Premium, on the 1 December 2026 table.$f18$
   where faq_id = 'c13eae75-0754-48c6-ba32-8319c84602c0' and locale = 'en' and md5(answer) = '5e763b592c878ad0150f018af6910d25';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq_i18n · quanto-custa-estacionar-no-aeroporto-de-guarulhos · en · answer'; end if;
  total := total + 1;

  -- faq_i18n · quanto-custa-estacionar-no-aeroporto-de-guarulhos · es · answer
  update public.faq_i18n set answer = $f19$En plaza descubierta, estacionar cerca del Aeropuerto de Guarulhos cuesta desde R$ 76,30 por 7 días y R$ 199,90 por 30 en Pare Seguro, socio de Movepark, según su tabla del 1 de diciembre de 2026: el menor precio de Guarulhos para la semana y el mes. El más barato cambia con la duración. Para 1 día es Aerovalet, con R$ 16,90 (Pare Seguro pide como mínimo 2). De 2 a 14 días es Pare Seguro, a R$ 15,90 por día hasta 6 días y R$ 10,90 de 7 a 14. De 15 a 22 días vuelve a ser Aerovalet (15 días por R$ 178,50), y de 23 a 30 Pare Seguro, con el paquete fijo de R$ 199,90. Precios de Aerovalet según su tabla del 28 de octubre de 2026. Sin reserva en línea por Movepark, la tarifa diaria más baja consultada el 26 de noviembre de 2026 era la de Park 222, R$ 18,99. En el estacionamiento oficial, la tarifa diaria va de R$ 83,00 en Standard a R$ 112,00 en Premium, según la tabla del 1 de diciembre de 2026.$f19$
   where faq_id = 'c13eae75-0754-48c6-ba32-8319c84602c0' and locale = 'es' and md5(answer) = 'd4b7f0f9023833bb9570917b382a3cda';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq_i18n · quanto-custa-estacionar-no-aeroporto-de-guarulhos · es · answer'; end if;
  total := total + 1;

  -- faq_i18n · vale-mais-a-pena-o-estacionamento-oficial-de-guarulhos-ou-um-particular · en · answer
  update public.faq_i18n set answer = $f20$On price, the private lot comes out ahead: 30 days in an uncovered spot cost R$ 199.90 at Pare Seguro, a Movepark partner, or R$ 6.66 a day, on its 1 December 2026 table. At the official car park the same month costs R$ 528.00 in Standard and R$ 722.00 in Premium, on the GRU Airport table of 1 December 2026. For 1 day the gap is wider: R$ 16.90 at Aerovalet, on its 28 October 2026 table, against R$ 83.00 in Standard. The official car park's advantage is time, because the car stays next to the terminal, with no shuttle.$f20$
   where faq_id = '028691c1-9445-4db8-826b-6755e80b0acc' and locale = 'en' and md5(answer) = 'd3212557478eba170c2e155296fd7fd4';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq_i18n · vale-mais-a-pena-o-estacionamento-oficial-de-guarulhos-ou-um-particular · en · answer'; end if;
  total := total + 1;

  -- faq_i18n · vale-mais-a-pena-o-estacionamento-oficial-de-guarulhos-ou-um-particular · es · answer
  update public.faq_i18n set answer = $f21$En precio, el privado sale adelante: 30 días en plaza descubierta cuestan R$ 199,90 en Pare Seguro, socio de Movepark, o R$ 6,66 por día, según su tabla del 1 de diciembre de 2026. En el oficial, el mismo mes cuesta R$ 528,00 en Standard y R$ 722,00 en Premium, según la tabla de GRU Airport del 1 de diciembre de 2026. Por 1 día la diferencia es mayor: R$ 16,90 en Aerovalet, según su tabla del 28 de octubre de 2026, contra R$ 83,00 en Standard. La ventaja del oficial es el tiempo, porque el auto queda junto a la terminal, sin traslado.$f21$
   where faq_id = '028691c1-9445-4db8-826b-6755e80b0acc' and locale = 'es' and md5(answer) = '1c3968b7b58f67d46da04ad1d402fab4';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'ancoragem gru: % mudou desde a leitura de 01/12', 'faq_i18n · vale-mais-a-pena-o-estacionamento-oficial-de-guarulhos-ou-um-particular · es · answer'; end if;
  total := total + 1;

  if total <> 21 then raise exception 'ancoragem gru: % campos trocados, esperado 21', total; end if;
  raise notice 'ancoragem gru: % campos de texto trocados', total;
end
$gru$;
