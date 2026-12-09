-- Preço da Aerovalet em Congonhas corrigido nas FAQs de destino da praça (pt, en e es).
-- Rotina semanal de busca e IA, quarta-feira 09/12/2026; pendência 7 do resumo de 08/12.
--
-- As FAQs citavam a tabela da Aerovalet de 28/10/2026 (R$ 28,90 avulsa, R$ 25,90, R$ 19,90 e
-- R$ 14,90 por dia por faixa). O motor cobra outra tabela desde 02/12/2026. `simulate_price`
-- ('aerovalet', 'aeroporto-congonhas', 'covered', n) em 08/12 e de novo em 09/12/2026 08h22 (Brasília):
--   1 a 6 diárias  R$ 43,98 por dia
--   7 a 12         R$ 38,48 por dia (7 = R$ 269,36)
--   13 a 17        pacote de R$ 500,35 (15 = R$ 33,36 por dia)
--   18 a 30        pacote de R$ 692,80 (30 = R$ 23,09 por dia, 47% abaixo da avulsa)
-- Plenty Park sem mudança (tabela de 17/11/2026). Com a tabela nova, a Plenty Park passa a ser a
-- parceira mais barata de 3 a 25 diárias e a partir de 30; a Aerovalet fica abaixo só em 1 e 2
-- diárias (única que aceita) e de 26 a 29. Por isso a FAQ "mais barato" foi reescrita, e as
-- contas derivadas ("R$ 900,00 a menos", "diferença de R$ 16,00", "17 custam menos que 16")
-- foram refeitas. O valor do oficial (R$ 44,90) e os dos lotes mapeados não mudam aqui.
--
-- São 6 FAQs (não 4, como estimado em 08/12: a busca por "28,90" achou também
-- "vale mais a pena o oficial" e o corpo de "o que está incluso"), 20 campos:
--   quanto-custa-estacionar-no-aeroporto-de-congonhas [pt] answer
--   quanto-custa-estacionar-no-aeroporto-de-congonhas [pt] body_md
--   quanto-custa-estacionar-no-aeroporto-de-congonhas [en] answer
--   quanto-custa-estacionar-no-aeroporto-de-congonhas [es] answer
--   vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular [pt] answer
--   vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular [pt] body_md
--   vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular [en] answer
--   vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular [es] answer
--   qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas [pt] answer
--   qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas [en] answer
--   qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas [es] answer
--   compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas [pt] answer
--   compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas [pt] body_md
--   compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas [en] answer
--   compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas [es] answer
--   as-vagas-em-congonhas-sao-cobertas-ou-descobertas [pt] answer
--   as-vagas-em-congonhas-sao-cobertas-ou-descobertas [pt] body_md
--   as-vagas-em-congonhas-sao-cobertas-ou-descobertas [en] answer
--   as-vagas-em-congonhas-sao-cobertas-ou-descobertas [es] answer
--   o-que-esta-incluso-na-diaria-do-estacionamento-em-congonhas [pt] body_md
--
-- Cada campo só muda se o md5 ainda for o do texto lido em 09/12/2026. Se já estiver com o texto
-- novo, passa (replay). Se estiver diferente dos dois, a migration aborta inteira.

do $aerovalet$
declare
  n int;
begin
  -- Guarda de replay: num banco sem o acervo (db reset do CI) não há texto a revisar.
  if not exists (select 1 from public.destination where id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc') then
    raise notice 'aerovalet cgh: banco sem o acervo de 09/12, nada a revisar';
    return;
  end if;

  -- quanto-custa-estacionar-no-aeroporto-de-congonhas [pt] answer
  update public.faq
     set answer = $txt$Perto do Aeroporto de Congonhas, a Aerovalet, parceira Movepark, cobra R$ 43,98 por dia de 1 a 6 diárias em vaga coberta, R$ 38,48 por dia de 7 a 12, R$ 500,35 fechados de 13 a 17 diárias e R$ 692,80 fechados de 18 a 30. A Plenty Park, também parceira, cobra R$ 31,90 por dia com mínimo de 3 diárias, R$ 27,90 de 7 a 14, R$ 26,90 de 15 a 29 e R$ 16,90 a partir de 30. As duas ficam a menos de 900 m do terminal. No edifício-garagem oficial a diária com reserva estava em R$ 44,90. Entre os demais lotes que abrem tarifa, o mais barato é o The Parking, a R$ 35,00, e os mais caros são o MultiPark e o One Parking, a R$ 45,00. Preços da Aerovalet na tabela de 02/12/2026 e da Plenty Park na de 17/11/2026; os dos demais, de 27 de novembro de 2026.$txt$
   where slug = 'quanto-custa-estacionar-no-aeroporto-de-congonhas' and destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and deleted_at is null
     and md5(answer) = 'a6bc33d342d1a733d2cc94c79d3a8308';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq where slug = 'quanto-custa-estacionar-no-aeroporto-de-congonhas' and deleted_at is null and md5(answer) = '6e97463fd468ceaf253a522a5977bfcc') then
    raise exception 'aerovalet cgh: % [pt] answer mudou desde a leitura de 09/12', 'quanto-custa-estacionar-no-aeroporto-de-congonhas';
  end if;

  -- quanto-custa-estacionar-no-aeroporto-de-congonhas [pt] body_md
  update public.faq
     set body_md = $txt$Comparativo dos principais estacionamentos perto do Aeroporto de Congonhas (CGH):

| Estacionamento | Diária a partir de | Como é |
|---|---|---|
| **Aerovalet (parceiro Movepark)** | R$ 43,98 | Vaga coberta a 738 m do terminal, sem estadia mínima; R$ 38,48 por dia de 7 a 12 diárias, R$ 500,35 fechados de 13 a 17 e R$ 692,80 fechados de 18 a 30 |
| **Plenty Park (parceiro Movepark)** | R$ 31,90 | Vaga coberta a 863 m do terminal, com mínimo de 3 diárias; R$ 27,90 por dia de 7 a 14 diárias, R$ 26,90 de 15 a 29 e R$ 16,90 a partir de 30 |
| The Parking | R$ 35,00 | Reserva pelo WhatsApp e traslado gratuito; o pátio abre das 4h às 23h59, não é 24 horas |
| Grand Parking | R$ 38,21 | O preço muda por data e com a procura: é a simulação de 1 diária com entrada em 1º de dezembro, vaga descoberta deixando a chave. Não cobra mais taxa de serviço |
| Congonhas Park | R$ 40,00 | Reservando pelo WhatsApp; a diária cheia sai R$ 45,00 |
| Express Parking | R$ 40,00 | Carro pequeno; carro grande sai R$ 45,00. Estadia de 15 a 30 dias por R$ 600,00 fixos |
| Edifício-garagem oficial (Estapar) | R$ 44,90 | Com reserva antecipada; o preço muda conforme a procura |
| MultiPark | R$ 45,00 | Com reserva online, por tempo limitado; no balcão a mesma diária sai R$ 55,00 |
| One Parking | R$ 45,00 | Carro e SUV. Publica também hora avulsa, R$ 15,00 |

Os valores dos estacionamentos sem reserva pela Movepark vêm do site de cada um, conferidos em 27 de novembro de 2026, e podem mudar sem aviso. O do Congonhas Park é de 9 de outubro, porque o site dele estava fora do ar na conferência. O Facility só informa o preço depois de um cadastro, e o Arai Park segue com a operação suspensa desde maio de 2026. O preço do parceiro Movepark sai do motor de reservas (Aerovalet na tabela de 02/12/2026, Plenty Park na de 17/11/2026) e fica sempre atualizado na [tabela de preços de Congonhas](/estacionamentos/aeroporto-congonhas/precos).

Para reservar com preço fechado, veja as vagas na página do [Aeroporto de Congonhas](/estacionamentos/aeroporto-congonhas).$txt$
   where slug = 'quanto-custa-estacionar-no-aeroporto-de-congonhas' and destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and deleted_at is null
     and md5(body_md) = 'b79f7ef012a9b8395758a78317924271';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq where slug = 'quanto-custa-estacionar-no-aeroporto-de-congonhas' and deleted_at is null and md5(body_md) = 'db84139c014d7732a3d373451d592516') then
    raise exception 'aerovalet cgh: % [pt] body_md mudou desde a leitura de 09/12', 'quanto-custa-estacionar-no-aeroporto-de-congonhas';
  end if;

  -- quanto-custa-estacionar-no-aeroporto-de-congonhas [en] answer
  update public.faq_i18n t
     set answer = $txt$Near Congonhas Airport, Aerovalet, a Movepark partner, charges R$ 43.98 a day for 1 to 6 days in a covered spot, R$ 38.48 a day for 7 to 12, a flat R$ 500.35 for 13 to 17 days and a flat R$ 692.80 for 18 to 30. Plenty Park, also a partner, charges R$ 31.90 a day with a 3-day minimum, R$ 27.90 for 7 to 14 days, R$ 26.90 for 15 to 29 and R$ 16.90 from 30 days up. Both sit less than 900 m from the terminal. At the official garage building an advance booking was R$ 44.90 a day. Among the other lots that publish rates, the cheapest is The Parking at R$ 35.00 and the dearest are MultiPark and One Parking at R$ 45.00. Aerovalet prices from its 02/12/2026 table and Plenty Park prices from its 17/11/2026 table; the others on 27 November 2026.$txt$
    from public.faq f
   where f.id = t.faq_id and f.slug = 'quanto-custa-estacionar-no-aeroporto-de-congonhas' and f.destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and f.deleted_at is null
     and t.locale = 'en' and md5(t.answer) = '032bc3de376bfba40111fae89506ef97';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq_i18n t join public.faq f on f.id = t.faq_id where f.slug = 'quanto-custa-estacionar-no-aeroporto-de-congonhas' and f.deleted_at is null and t.locale = 'en' and md5(t.answer) = '6b3a41c452ba53cffb0e280a1e549f28') then
    raise exception 'aerovalet cgh: % [en] answer mudou desde a leitura de 09/12', 'quanto-custa-estacionar-no-aeroporto-de-congonhas';
  end if;

  -- quanto-custa-estacionar-no-aeroporto-de-congonhas [es] answer
  update public.faq_i18n t
     set answer = $txt$Cerca del Aeropuerto de Congonhas, Aerovalet, socio Movepark, cobra R$ 43,98 por día de 1 a 6 días en plaza cubierta, R$ 38,48 por día de 7 a 12, R$ 500,35 cerrados de 13 a 17 días y R$ 692,80 cerrados de 18 a 30. Plenty Park, también socio, cobra R$ 31,90 por día con mínimo de 3 días, R$ 27,90 de 7 a 14, R$ 26,90 de 15 a 29 y R$ 16,90 a partir de 30. Los dos quedan a menos de 900 m de la terminal. En el edificio garaje oficial la reserva anticipada estaba en R$ 44,90 por día. Entre los demás predios que publican tarifa, el más barato es The Parking a R$ 35,00 y los más caros son MultiPark y One Parking a R$ 45,00. Precios de Aerovalet según su tabla del 02/12/2026 y de Plenty Park según la del 17/11/2026; los demás, el 27 de noviembre de 2026.$txt$
    from public.faq f
   where f.id = t.faq_id and f.slug = 'quanto-custa-estacionar-no-aeroporto-de-congonhas' and f.destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and f.deleted_at is null
     and t.locale = 'es' and md5(t.answer) = 'c9007034eecc2d868f63fbe7592c9539';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq_i18n t join public.faq f on f.id = t.faq_id where f.slug = 'quanto-custa-estacionar-no-aeroporto-de-congonhas' and f.deleted_at is null and t.locale = 'es' and md5(t.answer) = '7b8278ae5ed0a2b7d1be32235f1a5ce8') then
    raise exception 'aerovalet cgh: % [es] answer mudou desde a leitura de 09/12', 'quanto-custa-estacionar-no-aeroporto-de-congonhas';
  end if;

  -- vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular [pt] answer
  update public.faq
     set answer = $txt$Em Congonhas a distância quase empata, porque os dois parceiros Movepark ficam a menos de 900 m do terminal. O que muda é o preço. No edifício-garagem oficial a diária com reserva estava em R$ 44,90 em 9 de outubro de 2026, e na Aerovalet a vaga coberta sai por R$ 43,98 por dia de 1 a 6 diárias e por R$ 692,80 fechados de 18 a 30 diárias. Em um mês são R$ 692,80 contra R$ 1.347,00 do oficial. Preço da Aerovalet na tabela de 02/12/2026.$txt$
   where slug = 'vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular' and destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and deleted_at is null
     and md5(answer) = 'cbcd4392eefc736081ce69b8cde60a4b';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq where slug = 'vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular' and deleted_at is null and md5(answer) = '2269018f7d6bd020ebc81f6583b88105') then
    raise exception 'aerovalet cgh: % [pt] answer mudou desde a leitura de 09/12', 'vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular';
  end if;

  -- vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular [pt] body_md
  update public.faq
     set body_md = $txt$## Oficial ou particular em Congonhas

Congonhas é o caso em que a distância decide menos, porque o aeroporto está dentro da cidade e os particulares ficam a poucos minutos do terminal.

| Estadia | Aerovalet (coberta, 738 m) | Plenty Park (coberta, 863 m) | Oficial com reserva |
| --- | --- | --- | --- |
| 1 diária | R$ 43,98 | mínimo de 3 diárias | R$ 44,90 |
| 7 diárias | R$ 269,36 (R$ 38,48/dia) | R$ 195,30 (R$ 27,90/dia) | R$ 314,30 |
| 30 diárias | R$ 692,80 (R$ 23,09/dia) | R$ 507,00 (R$ 16,90/dia) | R$ 1.347,00 |

Pelos preços da tabela, o particular sai mais barato em todas as durações, e a vantagem cresce com a estadia. Na diária avulsa a diferença é de R$ 0,92, e o oficial muda o preço conforme a procura. Em 30 diárias a Aerovalet custa R$ 654,20 a menos e a Plenty Park, R$ 840,00 a menos.

### Atenção à estadia mínima

A Plenty Park só aceita reserva a partir de 3 diárias. Para ida e volta no mesmo dia, a opção é a Aerovalet ou o oficial.

Preços da Aerovalet na tabela de 02/12/2026 e da Plenty Park na de 17/11/2026. O oficial é a diária com reserva lida em 9 de outubro de 2026, multiplicada pelo número de dias. O comparativo completo está em [quanto custa estacionar no Aeroporto de Congonhas](/faq/quanto-custa-estacionar-no-aeroporto-de-congonhas).$txt$
   where slug = 'vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular' and destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and deleted_at is null
     and md5(body_md) = '0db2b23ed8c166392b636390227dbbd2';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq where slug = 'vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular' and deleted_at is null and md5(body_md) = 'afc9c78739b72bdb77936759ea800b1b') then
    raise exception 'aerovalet cgh: % [pt] body_md mudou desde a leitura de 09/12', 'vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular';
  end if;

  -- vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular [en] answer
  update public.faq_i18n t
     set answer = $txt$At Congonhas distance is almost a tie, because the two Movepark partners sit less than 900 m from the terminal. What changes is the price. At the official garage building a booked day was R$ 44.90 on 9 October 2026, and at Aerovalet a covered spot costs R$ 43.98 a day for 1 to 6 days and a flat R$ 692.80 for 18 to 30 days. Over a month that is R$ 692.80 against R$ 1,347.00 for the official one. Aerovalet price from its 02/12/2026 table.$txt$
    from public.faq f
   where f.id = t.faq_id and f.slug = 'vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular' and f.destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and f.deleted_at is null
     and t.locale = 'en' and md5(t.answer) = 'c94ed62d25ec9747a9eedad23b169208';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq_i18n t join public.faq f on f.id = t.faq_id where f.slug = 'vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular' and f.deleted_at is null and t.locale = 'en' and md5(t.answer) = '56c09aa532f24274de72e45ff9b04bb2') then
    raise exception 'aerovalet cgh: % [en] answer mudou desde a leitura de 09/12', 'vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular';
  end if;

  -- vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular [es] answer
  update public.faq_i18n t
     set answer = $txt$En Congonhas la distancia casi empata, porque los dos socios Movepark quedan a menos de 900 m de la terminal. Lo que cambia es el precio. En el edificio garaje oficial el día con reserva estaba en R$ 44,90 el 9 de octubre de 2026, y en Aerovalet la plaza cubierta sale R$ 43,98 por día de 1 a 6 días y R$ 692,80 cerrados de 18 a 30 días. En un mes son R$ 692,80 contra R$ 1.347,00 del oficial. Precio de Aerovalet según su tabla del 02/12/2026.$txt$
    from public.faq f
   where f.id = t.faq_id and f.slug = 'vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular' and f.destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and f.deleted_at is null
     and t.locale = 'es' and md5(t.answer) = 'ccfc3b06954c243814b3ecf425044a4f';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq_i18n t join public.faq f on f.id = t.faq_id where f.slug = 'vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular' and f.deleted_at is null and t.locale = 'es' and md5(t.answer) = '2098d10459ca6c182ca4f21955d252c2') then
    raise exception 'aerovalet cgh: % [es] answer mudou desde a leitura de 09/12', 'vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular';
  end if;

  -- qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas [pt] answer
  update public.faq
     set answer = $txt$Depende de quantos dias o carro fica. Entre os parceiros Movepark, a Plenty Park tem o menor preço na maioria das estadias: R$ 31,90 por dia de 3 a 6 diárias, R$ 27,90 de 7 a 14, R$ 26,90 de 15 a 29 e R$ 16,90 a partir de 30, em vaga coberta, na tabela de 17/11/2026. A Aerovalet, também parceira, é a única que aceita 1 ou 2 diárias, a R$ 43,98 por dia em vaga coberta, e fica abaixo da Plenty Park só de 26 a 29 diárias, com o pacote de R$ 692,80, na tabela de 02/12/2026. Entre os lotes sem reserva pela Movepark, na leitura de 27 de novembro de 2026, a menor diária publicada era a do The Parking, R$ 35,00, com reserva pelo WhatsApp e pátio aberto das 4h às 23h59, e para estadias de 15 a 30 dias o Express Parking cobrava R$ 600,00 fixos. O edifício-garagem oficial cobrava R$ 44,90 com reserva.$txt$
   where slug = 'qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas' and destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and deleted_at is null
     and md5(answer) = 'b5db5ba99cb2cd8dcc13f2e4aef63041';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq where slug = 'qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas' and deleted_at is null and md5(answer) = '3f434024b8063770e25d66ecde112458') then
    raise exception 'aerovalet cgh: % [pt] answer mudou desde a leitura de 09/12', 'qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas';
  end if;

  -- qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas [en] answer
  update public.faq_i18n t
     set answer = $txt$It depends on how many days the car stays. Among Movepark partners, Plenty Park has the lowest price for most stays: R$ 31.90 a day for 3 to 6 days, R$ 27.90 for 7 to 14, R$ 26.90 for 15 to 29 and R$ 16.90 from 30 days up, in a covered spot, on its 17/11/2026 table. Aerovalet, also a partner, is the only one that takes 1 or 2 days, at R$ 43.98 a day in a covered spot, and comes in below Plenty Park only for 26 to 29 days, with its R$ 692.80 package, on its 02/12/2026 table. Among the lots not booked through Movepark, in the 27 November 2026 reading, the lowest published daily rate was The Parking, R$ 35.00, booked over WhatsApp, with the lot open from 4 am to 11:59 pm, and for stays of 15 to 30 days Express Parking charged a flat R$ 600.00. The official garage building charged R$ 44.90 with a booking.$txt$
    from public.faq f
   where f.id = t.faq_id and f.slug = 'qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas' and f.destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and f.deleted_at is null
     and t.locale = 'en' and md5(t.answer) = '305abd4db1c7673d608900573fcf5963';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq_i18n t join public.faq f on f.id = t.faq_id where f.slug = 'qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas' and f.deleted_at is null and t.locale = 'en' and md5(t.answer) = 'af58852818c1622884b1e2863c07751f') then
    raise exception 'aerovalet cgh: % [en] answer mudou desde a leitura de 09/12', 'qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas';
  end if;

  -- qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas [es] answer
  update public.faq_i18n t
     set answer = $txt$Depende de cuántos días se queda el auto. Entre los socios de Movepark, Plenty Park tiene el menor precio en la mayoría de las estadías: R$ 31,90 por día de 3 a 6 días, R$ 27,90 de 7 a 14, R$ 26,90 de 15 a 29 y R$ 16,90 a partir de 30, en plaza cubierta, según su tabla del 17/11/2026. Aerovalet, también socio, es el único que acepta 1 o 2 días, a R$ 43,98 por día en plaza cubierta, y queda por debajo de Plenty Park solo de 26 a 29 días, con el paquete de R$ 692,80, según su tabla del 02/12/2026. Entre los predios sin reserva por Movepark, según el relevamiento del 27 de noviembre de 2026, la tarifa diaria más baja publicada era la de The Parking, R$ 35,00, con reserva por WhatsApp y predio abierto de 4h a 23h59, y para estadías de 15 a 30 días Express Parking cobraba R$ 600,00 fijos. El edificio garaje oficial cobraba R$ 44,90 con reserva.$txt$
    from public.faq f
   where f.id = t.faq_id and f.slug = 'qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas' and f.destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and f.deleted_at is null
     and t.locale = 'es' and md5(t.answer) = 'cda9d802d0be35fb3dd6c006a7b6b218';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq_i18n t join public.faq f on f.id = t.faq_id where f.slug = 'qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas' and f.deleted_at is null and t.locale = 'es' and md5(t.answer) = '7cbacb5cd0182ff7042ef88169415972') then
    raise exception 'aerovalet cgh: % [es] answer mudou desde a leitura de 09/12', 'qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas';
  end if;

  -- compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas [pt] answer
  update public.faq
     set answer = $txt$Compensa. Na Aerovalet a vaga coberta sai de R$ 43,98 por dia de 1 a 6 diárias para R$ 38,48 por dia de 7 a 12, R$ 500,35 fechados de 13 a 17 diárias e R$ 692,80 fechados de 18 a 30, o que dá R$ 23,09 por dia em 30 diárias, 47% menos. Na Plenty Park, que aceita reserva a partir de 3 diárias, o valor por dia vai de R$ 31,90 para R$ 27,90 a partir de 7, R$ 26,90 a partir de 15 e R$ 16,90 a partir de 30, 47% menos. O edifício-garagem oficial cobra o mesmo por dia em qualquer duração. Preços da Aerovalet na tabela de 02/12/2026 e da Plenty Park na de 17/11/2026.$txt$
   where slug = 'compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas' and destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and deleted_at is null
     and md5(answer) = 'a57c6e4a7b86835fdac80c7fd4f5f713';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq where slug = 'compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas' and deleted_at is null and md5(answer) = '411a3329c5e868d5447f01a41002d548') then
    raise exception 'aerovalet cgh: % [pt] answer mudou desde a leitura de 09/12', 'compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas';
  end if;

  -- compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas [pt] body_md
  update public.faq
     set body_md = $txt$## Como o preço por dia cai em Congonhas?

| Estadia | Aerovalet | Plenty Park |
| --- | --- | --- |
| 1 diária | R$ 43,98 | mínimo de 3 diárias |
| 7 diárias | R$ 269,36 (R$ 38,48/dia) | R$ 195,30 (R$ 27,90/dia) |
| 15 diárias | R$ 500,35 (R$ 33,36/dia) | R$ 403,50 (R$ 26,90/dia) |
| 30 diárias | R$ 692,80 (R$ 23,09/dia) | R$ 507,00 (R$ 16,90/dia) |

As duas baixam o valor por dia em degraus. A Plenty Park desce para R$ 27,90 na sétima diária, R$ 26,90 na 15ª e R$ 16,90 na 30ª. A Aerovalet desce para R$ 38,48 na sétima e depois cobra pacote fechado: R$ 500,35 para qualquer estadia de 13 a 17 diárias e R$ 692,80 de 18 a 30. A Plenty Park sai mais barata em quase todas as durações que aceita; a exceção é de 26 a 29 diárias, quando o pacote da Aerovalet fica abaixo (26 diárias na Plenty Park custam R$ 699,40). Como o desconto da Plenty Park vale para a estadia inteira, 30 diárias custam menos que 29 (R$ 507,00 contra R$ 780,10). Na Aerovalet, 13 diárias custam o mesmo que 17, e 18 custam o mesmo que 30. A Plenty Park só aceita reserva a partir de 3 diárias.

Preços da Aerovalet na tabela de 02/12/2026 e da Plenty Park na de 17/11/2026. Para simular o seu período, use a [calculadora de estacionamento](/calculadora-estacionamento-aeroporto).$txt$
   where slug = 'compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas' and destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and deleted_at is null
     and md5(body_md) = '2be908af3a9fb17232fd04c5acc73630';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq where slug = 'compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas' and deleted_at is null and md5(body_md) = '3d13cef2f84789f8722df5db5207d465') then
    raise exception 'aerovalet cgh: % [pt] body_md mudou desde a leitura de 09/12', 'compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas';
  end if;

  -- compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas [en] answer
  update public.faq_i18n t
     set answer = $txt$It is. At Aerovalet a covered spot goes from R$ 43.98 a day for 1 to 6 days to R$ 38.48 a day for 7 to 12, a flat R$ 500.35 for 13 to 17 days and a flat R$ 692.80 for 18 to 30, which works out at R$ 23.09 a day over 30 days, 47% less. At Plenty Park, which takes bookings from 3 days, the per-day price goes from R$ 31.90 to R$ 27.90 from 7 days, R$ 26.90 from 15 and R$ 16.90 from 30 days up, 47% less. The official garage building charges the same per day at any length. Aerovalet prices from its 02/12/2026 table and Plenty Park prices from its 17/11/2026 table.$txt$
    from public.faq f
   where f.id = t.faq_id and f.slug = 'compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas' and f.destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and f.deleted_at is null
     and t.locale = 'en' and md5(t.answer) = 'df476bf132dac4af4c6a15be4d41ae25';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq_i18n t join public.faq f on f.id = t.faq_id where f.slug = 'compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas' and f.deleted_at is null and t.locale = 'en' and md5(t.answer) = '22f6515420281321cefadc524aae42ba') then
    raise exception 'aerovalet cgh: % [en] answer mudou desde a leitura de 09/12', 'compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas';
  end if;

  -- compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas [es] answer
  update public.faq_i18n t
     set answer = $txt$Conviene. En Aerovalet la plaza cubierta pasa de R$ 43,98 por día de 1 a 6 días a R$ 38,48 por día de 7 a 12, R$ 500,35 cerrados de 13 a 17 días y R$ 692,80 cerrados de 18 a 30, lo que da R$ 23,09 por día en 30 días, un 47% menos. En Plenty Park, que acepta reservas desde 3 días, el valor por día va de R$ 31,90 a R$ 27,90 a partir de 7, R$ 26,90 a partir de 15 y R$ 16,90 a partir de 30, un 47% menos. El edificio garaje oficial cobra lo mismo por día en cualquier duración. Precios de Aerovalet según su tabla del 02/12/2026 y de Plenty Park según la del 17/11/2026.$txt$
    from public.faq f
   where f.id = t.faq_id and f.slug = 'compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas' and f.destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and f.deleted_at is null
     and t.locale = 'es' and md5(t.answer) = '01a84be81897e535341bceb4cb568ffb';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq_i18n t join public.faq f on f.id = t.faq_id where f.slug = 'compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas' and f.deleted_at is null and t.locale = 'es' and md5(t.answer) = '56a251912e3753cf8c8b5c984c9a909d') then
    raise exception 'aerovalet cgh: % [es] answer mudou desde a leitura de 09/12', 'compensa-deixar-o-carro-mais-dias-no-aeroporto-de-congonhas';
  end if;

  -- as-vagas-em-congonhas-sao-cobertas-ou-descobertas [pt] answer
  update public.faq
     set answer = $txt$Em Congonhas as duas unidades parceiras da Movepark trabalham com vaga coberta: a Aerovalet a 738 m do terminal, por R$ 43,98 por dia de 1 a 6 diárias, e a Plenty Park a 863 m, por R$ 31,90 por dia a partir de 3 diárias. Como o aeroporto fica dentro da cidade, os pátios cobertos costumam ser edifício-garagem, o que também abriga o carro do sol e da chuva. Preços da Aerovalet na tabela de 02/12/2026 e da Plenty Park na de 17/11/2026.$txt$
   where slug = 'as-vagas-em-congonhas-sao-cobertas-ou-descobertas' and destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and deleted_at is null
     and md5(answer) = '14830e9afeba026274fe947f4669429e';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq where slug = 'as-vagas-em-congonhas-sao-cobertas-ou-descobertas' and deleted_at is null and md5(answer) = 'a700b71d07833211a8da75ed8e56fea8') then
    raise exception 'aerovalet cgh: % [pt] answer mudou desde a leitura de 09/12', 'as-vagas-em-congonhas-sao-cobertas-ou-descobertas';
  end if;

  -- as-vagas-em-congonhas-sao-cobertas-ou-descobertas [pt] body_md
  update public.faq
     set body_md = $txt$## Vaga coberta ou descoberta no Aeroporto de Congonhas: qual escolher

Congonhas é território de vaga coberta: os parceiros Movepark Plenty Park (R$ 27,90 por dia a partir de 7 diárias, na tabela de 17/11/2026) e Aerovalet (R$ 43,98 por dia de 1 a 6 diárias, na tabela de 02/12/2026) trabalham com garagem coberta, e o oficial é um edifício-garagem.

A conta é simples: em estadia curta, a diferença de poucos reais por dia não pesa; em 15 ou 30 diárias, ela vira o preço de mais um dia inteiro de estacionamento.

- Coberta protege de sol forte, chuva e granizo; compensa pra carro que fica semanas parado.
- Descoberta costuma ter a menor diária e não tem limite de altura.
- Carro muito alto? Veja [o limite de altura (gabarito)](/faq/existe-limite-de-altura-gabarito-para-suvs-vans-ou-furgoes-congonhas-cgh).

O comparativo de preços da região está em [quanto custa estacionar no Aeroporto de Congonhas](/faq/quanto-custa-estacionar-no-aeroporto-de-congonhas).$txt$
   where slug = 'as-vagas-em-congonhas-sao-cobertas-ou-descobertas' and destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and deleted_at is null
     and md5(body_md) = 'ea43b4ea856784cf1e2afe3fc400c410';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq where slug = 'as-vagas-em-congonhas-sao-cobertas-ou-descobertas' and deleted_at is null and md5(body_md) = '69fd2280f6245d3cf1503703aa86a293') then
    raise exception 'aerovalet cgh: % [pt] body_md mudou desde a leitura de 09/12', 'as-vagas-em-congonhas-sao-cobertas-ou-descobertas';
  end if;

  -- as-vagas-em-congonhas-sao-cobertas-ou-descobertas [en] answer
  update public.faq_i18n t
     set answer = $txt$At Congonhas both Movepark partner units work with covered spots: Aerovalet 738 m from the terminal, at R$ 43.98 a day for 1 to 6 days, and Plenty Park 863 m away, at R$ 31.90 a day from 3 days up. Since the airport sits inside the city, the covered lots tend to be garage buildings, which also shelter the car from sun and rain. Aerovalet prices from its 02/12/2026 table and Plenty Park prices from its 17/11/2026 table.$txt$
    from public.faq f
   where f.id = t.faq_id and f.slug = 'as-vagas-em-congonhas-sao-cobertas-ou-descobertas' and f.destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and f.deleted_at is null
     and t.locale = 'en' and md5(t.answer) = 'af6d836369db7c4d0f3551bf241085b8';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq_i18n t join public.faq f on f.id = t.faq_id where f.slug = 'as-vagas-em-congonhas-sao-cobertas-ou-descobertas' and f.deleted_at is null and t.locale = 'en' and md5(t.answer) = '61edbf0566e1960f70928448c3b5da5a') then
    raise exception 'aerovalet cgh: % [en] answer mudou desde a leitura de 09/12', 'as-vagas-em-congonhas-sao-cobertas-ou-descobertas';
  end if;

  -- as-vagas-em-congonhas-sao-cobertas-ou-descobertas [es] answer
  update public.faq_i18n t
     set answer = $txt$En Congonhas las dos unidades socias de Movepark trabajan con plaza cubierta: Aerovalet a 738 m de la terminal, por R$ 43,98 por día de 1 a 6 días, y Plenty Park a 863 m, por R$ 31,90 por día a partir de 3 días. Como el aeropuerto está dentro de la ciudad, los predios cubiertos suelen ser edificios garaje, que también resguardan el auto del sol y de la lluvia. Precios de Aerovalet según su tabla del 02/12/2026 y de Plenty Park según la del 17/11/2026.$txt$
    from public.faq f
   where f.id = t.faq_id and f.slug = 'as-vagas-em-congonhas-sao-cobertas-ou-descobertas' and f.destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and f.deleted_at is null
     and t.locale = 'es' and md5(t.answer) = '66f87c6b464de1dcfd4125dce2a70237';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq_i18n t join public.faq f on f.id = t.faq_id where f.slug = 'as-vagas-em-congonhas-sao-cobertas-ou-descobertas' and f.deleted_at is null and t.locale = 'es' and md5(t.answer) = 'ef0aeee3ea184be7a380a5d0706554ba') then
    raise exception 'aerovalet cgh: % [es] answer mudou desde a leitura de 09/12', 'as-vagas-em-congonhas-sao-cobertas-ou-descobertas';
  end if;

  -- o-que-esta-incluso-na-diaria-do-estacionamento-em-congonhas [pt] body_md
  update public.faq
     set body_md = $txt$## O que a diária cobre em Congonhas?

- **Vaga coberta** nas duas unidades parceiras.
- **Traslado até o terminal**, com percurso curto: 738 m na Aerovalet e 863 m na Plenty Park.
- **Pátio monitorado** por câmeras, com controle de acesso.

### O detalhe do prazo

A Plenty Park só aceita reserva a partir de 3 diárias. Quem viaja por um dia deve olhar a Aerovalet, que aceita diária avulsa, por R$ 43,98 por dia de 1 a 6 diárias, na tabela de 02/12/2026.

Serviço extra como lavagem não entra na diária e aparece na página da unidade quando existe.$txt$
   where slug = 'o-que-esta-incluso-na-diaria-do-estacionamento-em-congonhas' and destination_id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc' and deleted_at is null
     and md5(body_md) = '99f4afa82bafd159181fb0ba84af7def';
  get diagnostics n = row_count;
  if n = 0 and not exists (select 1 from public.faq where slug = 'o-que-esta-incluso-na-diaria-do-estacionamento-em-congonhas' and deleted_at is null and md5(body_md) = 'b9e29c4c95c04123e81e96da60df843b') then
    raise exception 'aerovalet cgh: % [pt] body_md mudou desde a leitura de 09/12', 'o-que-esta-incluso-na-diaria-do-estacionamento-em-congonhas';
  end if;
end
$aerovalet$;
