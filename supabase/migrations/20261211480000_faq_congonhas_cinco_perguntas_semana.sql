-- Cinco FAQs novas de Congonhas, escopo `destination` (ADR-002), semana de 07/12/2026.
-- Rotina semanal de busca e IA, quarta-feira 09/12/2026 (docs/specs/rotina-semanal-busca-e-ia.md §3
-- e §4, "começando por 'perto do aeroporto de congonhas'"), ClickUp 17tn9ea61te.
--
-- De onde vieram as perguntas (todas reais; nenhuma repete as 11 de destino da praça nem as 10 globais):
--
--   1. Mais perto: GSC 10/11 a 07/12/2026 (Brasil): "estacionamento proximo ao aeroporto de
--      congonhas" (515 imp., pos. 10,5), "estacionamento perto do aeroporto de congonhas" (403, pos. 9,2),
--      "estacionamento proximo aeroporto congonhas" (265, pos. 9,9), "estacionamento perto de congonhas"
--      (192), "...para ir a pe ate o terminal" (23); "Onde estacionar perto do Aeroporto de Congonhas?" nas
--      perguntas da SERP (web search, 09/12/2026)
--   2. 24 horas: GSC 10/11 a 07/12/2026: "estacionamento aeroporto congonhas 24 horas" (108 imp.,
--      pos. 16,8), sem pergunta que responda na praça; "Aberto e monitorado 24h" e "Qual o horário de
--      funcionamento" aparecem nas perguntas das páginas da SERP (web search, 09/12/2026)
--   3. A pé até o terminal: GSC 10/11 a 07/12/2026: "estacionamento perto do aeroporto de congonhas
--      para ir a pe ate o terminal" (23 imp., pos. 4,5), "estacionamento aeroporto congonhas com traslado"
--      (198, pos. 14,1), "estacionamento proximo ao aeroporto de congonhas com traslado" (151, pos. 9,9);
--      "10 minutos de caminhada" e "650 m a pé" nas páginas da SERP (web search, 09/12/2026)
--   4. O melhor: GSC 10/11 a 07/12/2026: "qual o melhor estacionamento aeroporto congonhas" (276
--      imp., pos. 17,0), "qual melhor estacionamento aeroporto congonhas" (56), "melhor estacionamento
--      aeroporto congonhas" (47), "melhor estacionamento coberto perto de congonhas com reserva online"
--      (26); "Qual é o melhor estacionamento do Aeroporto de Congonhas?" nas perguntas frequentes da SERP
--      (Zul+, web search 09/12/2026)
--   5. Como reservar: GSC 10/11 a 07/12/2026: "reserva estacionamento congonhas" (138 imp., pos.
--      16,9), "reservar estacionamento aeroporto congonhas" (29), "reserva estacionamento aeroporto
--      congonhas" (23); "Como faço para reservar minha vaga online no Aeroporto de Congonhas?" nas
--      perguntas da SERP (web search, 09/12/2026)
--
-- Números:
--   - Preço de parceiro: `simulate_price` e `destination_price_index` lidos em 09/12/2026, 08h22 e
--     08h23 (Brasília). Aerovalet, vaga coberta, tabela de 02/12/2026: R$ 43,98/dia de 1 a 6 diárias,
--     R$ 38,48/dia de 7 a 12 (7 = 269,36), pacote de R$ 500,35 de 13 a 17 e de R$ 692,80 de 18 a 30.
--     Plenty Park, vaga coberta, tabela de 17/11/2026, mínimo de 3 diárias: 3 = 95,70; 7 = 195,30;
--     15 = 403,50; 26 = 699,40; 30 = 507,00.
--   - Lote mapeado: só o que tem `researched_at` e `research_source` em `prospect_location`
--     (The Parking, horário das 4h às 23h59, site consultado em 27/11/2026). Sem preço do oficial:
--     não há leitura com fonte e data no banco.
--   - Distância: PostGIS (ADR-001), até o ponto do destino, a mesma régua da página e de
--     `bun run lint:distancias`: Aerovalet 738 m, Plenty Park 863 m; lotes mapeados de 637 m
--     (One Parking) a 1.394 m (Express Parking).
--   - 24 horas: `location.is_24h` das duas unidades. Sem traslado e caminhada de ~10 min: FAQs de
--     unidade da Aerovalet e da Plenty Park ("Esta unidade não opera traslado").
--
-- Primeira frase de cada `answer` com até 58 caracteres (regra de 01/12 em rotina-mensal-frescor.md).
-- Traduções en e es com pergunta e resposta, como as outras FAQs da praça.
-- Idempotente: se o slug já existe, não insere de novo. Sem o destino (db reset do CI), não faz nada.

do $faq$
declare
  v_dest uuid;
  v_pag uuid;
  v_chk uuid;
  v_res uuid;
  v_id uuid;
begin
  select id into v_dest from public.destination where slug = 'aeroporto-de-congonhas';
  select id into v_pag from public.faq_category where slug = 'pagamentos';
  select id into v_chk from public.faq_category where slug = 'check-in';
  select id into v_res from public.faq_category where slug = 'reservas';
  if v_dest is null or v_pag is null or v_chk is null or v_res is null then
    raise notice 'destino ou categorias ausentes: FAQs de CGH da semana de 07/12 não aplicadas (stack sem conteúdo)';
    return;
  end if;

  -- ── 1. Mais perto ────────────────────────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'qual-o-estacionamento-mais-perto-do-aeroporto-de-congonhas' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_chk, 'qual-o-estacionamento-mais-perto-do-aeroporto-de-congonhas',
      'Qual o estacionamento mais perto do Aeroporto de Congonhas?',
      'O oficial, que fica dentro do aeroporto. É o edifício-garagem operado pela Estapar. Fora do aeroporto, os mais perto ficam a partir de 637 m em linha reta: One Parking (637 m), Facility (641 m) e Congonhas Park (644 m). A Aerovalet, parceira Movepark, fica a 738 m e a Plenty Park, também parceira, a 863 m, as duas com vaga coberta e abertas 24 horas. Distâncias medidas pela Movepark em 09/12/2026.',
      $md$## Os estacionamentos mais perto do Aeroporto de Congonhas

Distância em linha reta até o aeroporto, medida no mapa pela Movepark em 09/12/2026, a mesma régua da página de Congonhas.

| Estacionamento | Distância | Parceiro Movepark |
| --- | --- | --- |
| Edifício-garagem oficial (Estapar) | dentro do aeroporto | não |
| One Parking | 637 m | não |
| Facility | 641 m | não |
| Congonhas Park | 644 m | não |
| Aerovalet | 738 m | sim |
| MultiPark | 775 m | não |
| The Parking | 794 m | não |
| Plenty Park | 863 m | sim |
| Grand Parking | 975 m | não |
| Express Parking | 1,4 km | não |

O Arai Park, a 1,0 km, está com a operação suspensa desde maio de 2026 e ficou fora da lista.

### Perto e com preço fechado

Congonhas fica dentro da cidade, então a diferença entre o primeiro e o último pátio da lista é de menos de 800 m. Nos dois parceiros Movepark a vaga é coberta e o preço sai do motor de reservas: na Aerovalet, R$ 43,98 por dia de 1 a 6 diárias, na tabela de 02/12/2026; na Plenty Park, R$ 31,90 por dia a partir de 3 diárias, na tabela de 17/11/2026.

Para comparar pelo preço, veja [qual o estacionamento mais barato perto do Aeroporto de Congonhas](/faq/qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-congonhas).$md$,
      13
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'which-is-the-closest-car-park-to-congonhas-airport',
     'Which is the closest car park to Congonhas Airport?',
     'The official one, inside the airport. It is the garage building run by Estapar. Outside the airport, the closest start at 637 m in a straight line: One Parking (637 m), Facility (641 m) and Congonhas Park (644 m). Aerovalet, a Movepark partner, is 738 m away and Plenty Park, also a partner, 863 m, both with covered spots and open 24 hours. Distances measured by Movepark on 9 December 2026.'),
    (v_id, 'es', 'cual-es-el-estacionamiento-mas-cercano-al-aeropuerto-de-congonhas',
     '¿Cuál es el estacionamiento más cercano al Aeropuerto de Congonhas?',
     'El oficial, dentro del aeropuerto. Es el edificio garaje operado por Estapar. Fuera del aeropuerto, los más cercanos están desde 637 m en línea recta: One Parking (637 m), Facility (641 m) y Congonhas Park (644 m). Aerovalet, socia de Movepark, está a 738 m y Plenty Park, también socia, a 863 m, las dos con plaza cubierta y abiertas las 24 horas. Distancias medidas por Movepark el 9 de diciembre de 2026.');
  end if;

  -- ── 2. 24 horas ──────────────────────────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'tem-estacionamento-24-horas-perto-do-aeroporto-de-congonhas' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_chk, 'tem-estacionamento-24-horas-perto-do-aeroporto-de-congonhas',
      'Tem estacionamento 24 horas perto do Aeroporto de Congonhas?',
      'Tem, e os dois parceiros Movepark abrem 24 horas. A Aerovalet, a 738 m do aeroporto, e a Plenty Park, a 863 m, funcionam todos os dias, a qualquer hora, então dá para deixar e retirar o carro em voo de madrugada. Entre os lotes sem reserva pela Movepark, o The Parking abre das 4h às 23h59 e fica fechado da meia-noite às 4h, segundo o site dele, consultado em 27/11/2026.',
      $md$## Estacionamento 24 horas perto de Congonhas

| Estacionamento | Horário | Distância | Parceiro Movepark |
| --- | --- | --- | --- |
| Aerovalet | 24 horas, todos os dias | 738 m | sim |
| Plenty Park | 24 horas, todos os dias | 863 m | sim |
| The Parking | das 4h às 23h59 | 794 m | não |

Horário dos parceiros pelo cadastro da unidade na Movepark. O do The Parking é o do site dele, consultado em 27/11/2026. Para os demais lotes da região a Movepark não tem o horário conferido.

### Voo de madrugada

Se a volta cai de madrugada, reserve num pátio 24 horas e vá direto ao estacionamento ao desembarcar. Se o voo atrasar, cada período a mais vira diária adicional, paga na saída pela tabela do estacionamento. Veja [e se meu voo atrasar ou eu voltar antes do previsto](/faq/e-se-meu-voo-atrasar-ou-eu-voltar-antes-do-previsto-congonhas-cgh).$md$,
      14
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'is-there-24-hour-parking-near-congonhas-airport',
     'Is there 24-hour parking near Congonhas Airport?',
     'Yes, and both Movepark partners are open 24 hours. Aerovalet, 738 m from the airport, and Plenty Park, 863 m away, open every day at any hour, so you can drop off and pick up the car around a late-night flight. Among the lots not booked through Movepark, The Parking opens from 4 am to 11:59 pm and is closed from midnight to 4 am, according to its website, checked on 27 November 2026.'),
    (v_id, 'es', 'hay-estacionamiento-24-horas-cerca-del-aeropuerto-de-congonhas',
     '¿Hay estacionamiento 24 horas cerca del Aeropuerto de Congonhas?',
     'Sí, y las dos socias de Movepark abren las 24 horas. Aerovalet, a 738 m del aeropuerto, y Plenty Park, a 863 m, funcionan todos los días a cualquier hora, así que se puede dejar y retirar el auto con vuelos de madrugada. Entre los predios sin reserva por Movepark, The Parking abre de 4h a 23h59 y cierra de medianoche a 4h, según su sitio web, consultado el 27 de noviembre de 2026.');
  end if;

  -- ── 3. A pé até o terminal ───────────────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'da-para-ir-a-pe-do-estacionamento-ate-o-aeroporto-de-congonhas' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_chk, 'da-para-ir-a-pe-do-estacionamento-ate-o-aeroporto-de-congonhas',
      'Dá para ir a pé do estacionamento até o Aeroporto de Congonhas?',
      'Dá, e nos parceiros Movepark é assim que funciona. A Aerovalet, a 738 m do aeroporto, e a Plenty Park, a 863 m, não operam traslado: você deixa o carro e segue a pé, numa caminhada de cerca de 10 minutos, segundo as duas unidades. Na volta, vá direto ao estacionamento. Com mala pesada ou voo em cima da hora, um carro de aplicativo resolve o trecho.',
      $md$## A pé do estacionamento ao Aeroporto de Congonhas

Congonhas fica dentro da cidade, e os pátios ao redor ficam a menos de 1,5 km do aeroporto. Nos dois parceiros Movepark não há van: o percurso é a pé.

| Estacionamento | Distância até o aeroporto | Traslado | Caminhada |
| --- | --- | --- | --- |
| Aerovalet | 738 m | não opera | cerca de 10 minutos |
| Plenty Park | 863 m | não opera | cerca de 10 minutos |

Distância em linha reta até o aeroporto, medida no mapa pela Movepark em 09/12/2026. O tempo de caminhada é o informado por cada unidade.

### Com mala ou com pressa

Se a bagagem pesa ou o voo está em cima da hora, um carro de aplicativo resolve o trecho curto. Na volta, vá direto ao estacionamento: as duas unidades funcionam 24 horas.

A lista completa por distância está em [qual o estacionamento mais perto do Aeroporto de Congonhas](/faq/qual-o-estacionamento-mais-perto-do-aeroporto-de-congonhas).$md$,
      15
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'can-i-walk-from-the-car-park-to-congonhas-airport',
     'Can I walk from the car park to Congonhas Airport?',
     'Yes, and that is how it works at the Movepark partners. Aerovalet, 738 m from the airport, and Plenty Park, 863 m away, do not run a shuttle: you leave the car and walk, about 10 minutes, according to both units. On the way back, go straight to the car park. With heavy luggage or a tight schedule, a ride-hailing car covers the short trip.'),
    (v_id, 'es', 'se-puede-ir-a-pie-del-estacionamiento-al-aeropuerto-de-congonhas',
     '¿Se puede ir a pie del estacionamiento al Aeropuerto de Congonhas?',
     'Sí, y en las socias de Movepark funciona así. Aerovalet, a 738 m del aeropuerto, y Plenty Park, a 863 m, no operan traslado: dejas el auto y sigues a pie, unos 10 minutos de caminata, según las dos unidades. A la vuelta, ve directo al estacionamiento. Con maletas pesadas o con el vuelo justo, un auto de aplicación resuelve el trayecto corto.');
  end if;

  -- ── 4. O melhor ──────────────────────────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'qual-o-melhor-estacionamento-do-aeroporto-de-congonhas' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_res, 'qual-o-melhor-estacionamento-do-aeroporto-de-congonhas',
      'Qual o melhor estacionamento do Aeroporto de Congonhas?',
      'Depende de quantos dias o carro fica. Para 1 ou 2 diárias, a Aerovalet, parceira Movepark, é a única das duas que aceita a reserva, a R$ 43,98 por dia em vaga coberta, a 738 m do aeroporto. De 3 diárias em diante, a Plenty Park, também parceira, a 863 m, sai mais barata na maioria das estadias: 7 diárias por R$ 195,30 contra R$ 269,36 na Aerovalet, e 30 por R$ 507,00 contra R$ 692,80. As duas têm vaga coberta e abrem 24 horas. Preços da Aerovalet na tabela de 02/12/2026 e da Plenty Park na de 17/11/2026.',
      $md$## Como escolher o estacionamento em Congonhas

| Critério | Aerovalet | Plenty Park |
| --- | --- | --- |
| Distância até o aeroporto | 738 m | 863 m |
| Estadia mínima | sem mínimo | 3 diárias |
| Vaga | coberta | coberta |
| Horário | 24 horas | 24 horas |
| 1 diária | R$ 43,98 | não aceita |
| 3 diárias | R$ 131,94 | R$ 95,70 |
| 7 diárias | R$ 269,36 | R$ 195,30 |
| 15 diárias | R$ 500,35 | R$ 403,50 |
| 30 diárias | R$ 692,80 | R$ 507,00 |

Preços do motor de reservas da Movepark, consultados em 09/12/2026 (Aerovalet na tabela de 02/12/2026, Plenty Park na de 17/11/2026).

### Onde a Aerovalet ganha

Além de 1 e 2 diárias, a Aerovalet fica mais barata de 26 a 29 diárias: o pacote dela de 18 a 30 diárias custa R$ 692,80, e 26 diárias na Plenty Park saem por R$ 699,40.

### E o oficial?

O edifício-garagem oficial, operado pela Estapar, fica dentro do aeroporto e muda o preço conforme a procura. A comparação está em [vale mais a pena o estacionamento oficial de Congonhas ou um particular](/faq/vale-mais-a-pena-o-estacionamento-oficial-de-congonhas-ou-um-particular).$md$,
      16
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'which-is-the-best-car-park-at-congonhas-airport',
     'Which is the best car park at Congonhas Airport?',
     'It depends on how many days the car stays. For 1 or 2 days, Aerovalet, a Movepark partner, is the only one of the two that takes the booking, at R$ 43.98 a day in a covered spot, 738 m from the airport. From 3 days up, Plenty Park, also a partner, 863 m away, is cheaper for most stays: 7 days for R$ 195.30 against R$ 269.36 at Aerovalet, and 30 for R$ 507.00 against R$ 692.80. Both have covered spots and are open 24 hours. Aerovalet prices from its 02/12/2026 table and Plenty Park prices from its 17/11/2026 table.'),
    (v_id, 'es', 'cual-es-el-mejor-estacionamiento-del-aeropuerto-de-congonhas',
     '¿Cuál es el mejor estacionamiento del Aeropuerto de Congonhas?',
     'Depende de cuántos días se queda el auto. Para 1 o 2 días, Aerovalet, socia de Movepark, es la única de las dos que acepta la reserva, a R$ 43,98 por día en plaza cubierta, a 738 m del aeropuerto. Desde 3 días, Plenty Park, también socia, a 863 m, sale más barata en la mayoría de las estadías: 7 días por R$ 195,30 contra R$ 269,36 en Aerovalet, y 30 por R$ 507,00 contra R$ 692,80. Las dos tienen plaza cubierta y abren las 24 horas. Precios de Aerovalet según su tabla del 02/12/2026 y de Plenty Park según la del 17/11/2026.');
  end if;

  -- ── 5. Como reservar ─────────────────────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'como-reservar-estacionamento-perto-do-aeroporto-de-congonhas' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_res, 'como-reservar-estacionamento-perto-do-aeroporto-de-congonhas',
      'Como reservar estacionamento perto do Aeroporto de Congonhas?',
      'Pela página de Congonhas da Movepark. Você busca pelas datas de entrada e saída, compara a Aerovalet e a Plenty Park, as duas parceiras Movepark com vaga coberta, e escolhe a unidade. Na Aerovalet a reserva fecha no site do parceiro, e o reembolso segue a regra dele: cancelando com 3 dias ou mais de antecedência volta 90% do valor pago, até 48 horas antes volta 40%, e sem aviso não há reembolso. A Plenty Park só aceita reserva a partir de 3 diárias. Na chegada, basta mostrar o voucher no celular.',
      $md$## Reservar estacionamento em Congonhas, passo a passo

- Abra a [página de Congonhas](/estacionamentos/aeroporto-congonhas) e informe as datas de entrada e saída.
- Compare as unidades pelo preço total do período, pela distância e pela estadia mínima.
- Escolha a unidade e conclua a reserva.
- Na chegada, mostre o voucher no celular. Não precisa imprimir.

### O que muda entre as duas parceiras

| Item | Aerovalet | Plenty Park |
| --- | --- | --- |
| Estadia mínima | sem mínimo | 3 diárias |
| 7 diárias | R$ 269,36 | R$ 195,30 |
| 30 diárias | R$ 692,80 | R$ 507,00 |
| Cancelamento | 90% de volta com 3 dias ou mais de antecedência, 40% até 48 horas antes, nada sem aviso | regra na página da unidade |

Preços do motor de reservas da Movepark, consultados em 09/12/2026 (Aerovalet na tabela de 02/12/2026, Plenty Park na de 17/11/2026). Para escolher entre as duas, veja [qual o melhor estacionamento do Aeroporto de Congonhas](/faq/qual-o-melhor-estacionamento-do-aeroporto-de-congonhas).$md$,
      17
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'how-to-book-parking-near-congonhas-airport',
     'How do I book parking near Congonhas Airport?',
     'Through Movepark''s Congonhas page. You search by drop-off and pick-up dates, compare Aerovalet and Plenty Park, the two Movepark partners with covered spots, and choose the unit. At Aerovalet the booking is completed on the partner''s website, and refunds follow its rules: cancel 3 days or more ahead and 90% of the amount paid comes back, up to 48 hours before and 40% comes back, and with no notice there is no refund. Plenty Park only takes bookings from 3 days. On arrival, just show the voucher on your phone.'),
    (v_id, 'es', 'como-reservar-estacionamiento-cerca-del-aeropuerto-de-congonhas',
     '¿Cómo reservar estacionamiento cerca del Aeropuerto de Congonhas?',
     'Desde la página de Congonhas de Movepark. Buscas por las fechas de entrada y salida, comparas Aerovalet y Plenty Park, las dos socias de Movepark con plaza cubierta, y eliges la unidad. En Aerovalet la reserva se cierra en el sitio del socio, y el reembolso sigue su regla: cancelando con 3 días o más de antelación vuelve el 90% de lo pagado, hasta 48 horas antes vuelve el 40%, y sin aviso no hay reembolso. Plenty Park solo acepta reservas desde 3 días. Al llegar, basta con mostrar el voucher en el celular.');
  end if;
end $faq$;

-- Traduções no ar. `faq_i18n.is_published` nasce false (portão de 20261124090000); estas têm
-- pergunta e resposta completas, no mesmo formato das traduções de CGH já publicadas.
update public.faq_i18n i
   set is_published = true
  from public.faq f
 where f.id = i.faq_id
   and f.slug in (
     'qual-o-estacionamento-mais-perto-do-aeroporto-de-congonhas',
     'tem-estacionamento-24-horas-perto-do-aeroporto-de-congonhas',
     'da-para-ir-a-pe-do-estacionamento-ate-o-aeroporto-de-congonhas',
     'qual-o-melhor-estacionamento-do-aeroporto-de-congonhas',
     'como-reservar-estacionamento-perto-do-aeroporto-de-congonhas'
   )
   and f.deleted_at is null
   and not i.is_published;
