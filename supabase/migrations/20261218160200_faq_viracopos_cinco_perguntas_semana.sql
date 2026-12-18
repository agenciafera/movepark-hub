-- Cinco FAQs novas de Viracopos, escopo `destination` (ADR-002), semana de 14/12/2026.
-- Rotina semanal de busca e IA, quarta-feira 16/12/2026 (docs/specs/rotina-semanal-busca-e-ia.md §3,
-- linha "Quarta | 5 FAQs novas"), ClickUp 17tn9ea61te; cobre a pauta 17tn9eabg1b ("qual o melhor
-- estacionamento no aeroporto de viracopos" e "estacionamento viracopos campinas").
--
-- A praça de VCP está na semana 3 de 4 da leitura do item 4 da fila (medição ~25/12/2026): esta
-- migration só insere FAQs. Não toca em title, meta_title, description nem intro da praça, nem nas
-- 17 FAQs de destino que já existem. A cabeça curta ("estacionamento viracopos", canibalizada pelas
-- fichas de parceiro e de lote) não aparece como pergunta nem como título de corpo.
--
-- De onde vieram as perguntas (todas reais; nenhuma repete as 17 de destino da praça nem as 10 globais):
--
--   1. Melhor estacionamento: GSC 17/11 a 14/12/2026 (Brasil, dado final): "qual o melhor
--      estacionamento no aeroporto de viracopos" (536 imp., pos. 13,7; cai num post de 2024 e na ficha do
--      Virapark), "melhor estacionamento viracopos" (104, pos. 30,2), "melhor estacionamento aeroporto
--      viracopos" (38, pos. 7,4), "qual melhor estacionamento aeroporto viracopos" (32, pos. 8,4),
--      "melhores estacionamentos viracopos" (15, pos. 7,5); autocomplete do Google "qual o melhor
--      estacionamento perto do aeroporto de viracopos" e "...para deixar o carro em viracopos"
--      (16/12/2026); pauta ClickUp 17tn9eabg1b
--   2. Aeroporto de Campinas: GSC 17/11 a 14/12/2026 (Brasil, dado final): "estacionamento
--      aeroporto campinas" (865 imp., pos. 13,4), "estacionamento viracopos campinas" (669, pos. 11,3),
--      "estacionamento aeroporto viracopos campinas" (469, pos. 13,2), "estacionamento campinas aeroporto"
--      (331, pos. 15,6), "estacionamento aeroporto de campinas" (251, pos. 13,8), "estacionamento no
--      aeroporto de campinas" (156, pos. 22,9), "estacionamento perto do aeroporto de campinas" (110, pos.
--      13,7), "estacionamento em campinas perto do aeroporto" (79, pos. 7,4), "onde deixar o carro no
--      aeroporto de viracopos" (28, pos. 9,1); as consultas de Campinas caem na ficha do Virapark, não numa
--      resposta; autocomplete "estacionamento aeroporto campinas viracopos" e "estacionamento viracopos
--      campinas" (16/12/2026); pauta ClickUp 17tn9eabg1b
--   3. 15 dias: GSC 17/11 a 14/12/2026 (Brasil, dado final): "quanto custa deixar o carro 15 dias
--      perto do aeroporto de viracopos?" (23 imp., pos. 6,1; cai na ficha do Virapark), "estacionamento
--      longa permanência viracopos" (72, pos. 20,9), "longa permanência viracopos" (26, pos. 7,4), "quanto
--      custa deixar o carro no aeroporto de viracopos" (36, pos. 7,8), "melhor estacionamento de longa
--      permanência perto do aeroporto de viracopos em campinas" (3, pos. 9,7)
--   4. Como reservar: GSC 17/11 a 14/12/2026 (Brasil, dado final): "reserva estacionamento
--      aeroporto viracopos" (40 imp., pos. 37,1), "estacionamento seguro perto de viracopos com reserva
--      pela internet" (12, pos. 7,4), "reserva estacionamento viracopos" (9, pos. 6,6), "edificio garagem
--      viracopos reserva" (8, pos. 11,0); autocomplete do Google "como reservar estacionamento no aeroporto
--      de viracopos", "reserva estacionamento f viracopos" e "edificio garagem viracopos reserva"
--      (16/12/2026)
--   5. Edifício garagem ou bolsão F: GSC 17/11 a 14/12/2026 (Brasil, dado final): "edificio garagem
--      viracopos" (318 imp., pos. 11,3), "edifício garagem aeroporto internacional de viracopos" (132, pos.
--      9,9), "bolsao f estacionamento viracopos" (60, pos. 7,1), "estacionamento oficial econômico
--      aeroporto de viracopos" (45, pos. 7,9), "estacionamento f viracopos" (42, pos. 8,7), "estacionamento
--      oficial edifício-garagem aeroporto de viracopos" (36, pos. 8,7), "bolsão f viracopos" (34, pos.
--      4,8), "bolsao economico viracopos" (27, pos. 6,9); hoje caem num post do blog, sem FAQ na praça;
--      autocomplete "estacionamento viracopos edifício garagem", "estacionamento aeroporto viracopos bolsao
--      f", "bolsao f economico viracopos", "rotativo bolsão f viracopos" (16/12/2026)
--
-- Números:
--   - Preço de parceiro: `simulate_price` e `destination_price_index` lidos em 16/12/2026, 08h23
--     (Brasília). Virapark, vaga coberta, tabela de 03/12/2026: 1 = 40,00; 2 a 6 = 32,90/dia;
--     7 a 14 = 29,90/dia (7 = 209,30; 13 = 388,70; 14 = 418,60); 15 ou mais = 24,90/dia
--     (15 = 373,50; 30 = 747,00). Garageinn, vaga avulsa, tabela de 12/11/2026: 1 = 59,99;
--     2 ou mais = 45,90/dia (7 = 321,30; 15 = 688,50; 30 = 1.377,00).
--   - Oficial e lotes: só o que tem `researched_at` e `research_source` em `prospect_location`
--     (oficial 27/11: bolsão F 31,00/dia, 7 = 217,00, 15 = 465,00, 30 = 930,00, edifício garagem
--     83,00/dia; Ouro Park, MultiPark/Bandeira, Yellow e Aeroparking 27/11; BR Parking 26/11;
--     Aerovalet 15/12; Eco22, Aero Viracopos e Pórtico sem tarifa, 04/12; JF sem tarifa, 27/11).
--   - Distância: PostGIS (ADR-001), até o ponto do destino, a mesma régua da página e de
--     `bun run lint:distancias`: Garageinn 979 m, Virapark 3.695 m (3,7 km); lotes de 1.072 m
--     (Eco22) a 4.774 m (JF Parking).
--   - 24 horas, van e frequência: `location` (is_24h, has_shuttle, shuttle_to_terminal_minutes,
--     shuttle_frequency_minutes). Chave, antecedência e ponto da van: FAQs de unidade do Virapark e do
--     Garageinn. Vaga coberta e passarela do edifício garagem: site de Viracopos, 16/12/2026.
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
  select id into v_dest from public.destination where slug = 'aeroporto-de-viracopos';
  select id into v_pag from public.faq_category where slug = 'pagamentos';
  select id into v_chk from public.faq_category where slug = 'check-in';
  select id into v_res from public.faq_category where slug = 'reservas';
  if v_dest is null or v_pag is null or v_chk is null or v_res is null then
    raise notice 'destino ou categorias ausentes: FAQs de VCP da semana de 14/12 não aplicadas (stack sem conteúdo)';
    return;
  end if;

  -- ── 1. Melhor estacionamento ─────────────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'qual-o-melhor-estacionamento-no-aeroporto-de-viracopos' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_chk, 'qual-o-melhor-estacionamento-no-aeroporto-de-viracopos',
      'Qual o melhor estacionamento no Aeroporto de Viracopos?',
      'Depende do que pesa mais na sua viagem. Colado ao terminal, só o edifício garagem oficial, com passarela para o Terminal 1 e diária de R$ 83,00. Com o traslado mais curto, o Garageinn, parceiro Movepark dentro do complexo do aeroporto, leva 3 minutos de van e cobra R$ 59,99 por um dia e R$ 45,90 por dia a partir de duas diárias. Com vaga coberta e preço que cai com a duração, o Virapark, também parceiro, a 3,7 km, cobra R$ 40,00 por um dia e R$ 24,90 por dia a partir de 15 diárias. Preços dos parceiros no motor de reservas em 16/12/2026; o do oficial, de 27/11/2026.',
      $md$## Como escolher entre os pátios de Viracopos

Quatro perguntas resolvem a escolha: quantos dias o carro fica, se a vaga precisa ser coberta, quanto tempo de van você aceita e quanto quer pagar no total.

| Estacionamento | Distância até o aeroporto | Traslado | Vaga | 1 diária | 7 diárias | 15 diárias |
| --- | --- | --- | --- | --- | --- | --- |
| Edifício garagem oficial (Estapar) | passarela para o Terminal 1 | não precisa | coberta | R$ 83,00 | não conferido | não conferido |
| Bolsão F oficial (Estapar) | no aeroporto | não informado | não informada | R$ 31,00 | R$ 217,00 | R$ 465,00 |
| Garageinn (parceiro Movepark) | 979 m, no complexo do aeroporto | van de 3 min, a cada 15 min | avulsa | R$ 59,99 | R$ 321,30 | R$ 688,50 |
| Virapark (parceiro Movepark) | 3,7 km | van a cada 15 min | coberta | R$ 40,00 | R$ 209,30 | R$ 373,50 |
| MultiPark, Bandeira Park e Aerovalet (mesmo pátio) | 2,9 km | não conferido | descoberta | R$ 24,99 | R$ 125,93 | R$ 233,87 |
| Ouro Park | 4,1 km | não conferido | descoberta | R$ 13,99 | R$ 97,93 | R$ 209,85 |
| Yellow Parking | 4,8 km | não conferido | descoberta | R$ 24,99 | R$ 174,93 | R$ 260,00 |

Parceiros: motor de reservas da Movepark em 16/12/2026 (Virapark na tabela de 03/12/2026, Garageinn na de 12/11/2026). Oficial: site de Viracopos, conferido em 27/11/2026. Demais: canal de reserva de cada pátio, conferido em 27/11/2026 (Aerovalet relida em 15/12/2026). Distância em linha reta até o aeroporto, a mesma régua da página de Viracopos.

### Quem vai bem em cada caso

- **Poucas horas ou bate e volta:** o edifício garagem, sem van e com passarela até o terminal.
- **Viagem curta com horário apertado:** o Garageinn, aberto 24 horas, com van de 3 minutos.
- **Uma semana ou mais em vaga coberta:** o Virapark, aberto 24 horas, que cobra R$ 29,90 por dia de 7 a 14 diárias e R$ 24,90 a partir de 15.
- **Menor total, aceitando vaga descoberta e pátio mais longe:** os lotes de reserva online da tabela, que não têm parceria com a Movepark.

### Antes de fechar

Nos dois parceiros a van é rastreada em tempo real pela Go2Park, e a página de cada unidade lista os itens de segurança. Para comparar só pelo preço, veja [qual o estacionamento mais barato perto do Aeroporto de Viracopos](/faq/qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-viracopos).$md$,
      18
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'which-is-the-best-car-park-at-viracopos-airport',
     'Which is the best car park at Viracopos Airport?',
     'It depends on what matters most for your trip. Right next to the terminal, only the official garage building, with a walkway to Terminal 1 and a daily rate of R$ 83.00. For the shortest shuttle, Garageinn, a Movepark partner inside the airport complex, takes 3 minutes by van and charges R$ 59.99 for a single day and R$ 45.90 a day from two days up. For a covered spot with a price that drops with the length of stay, Virapark, also a partner, 3.7 km away, charges R$ 40.00 for one day and R$ 24.90 a day from 15 days. Partner prices from the booking engine on 16 December 2026; the official one from 27 November 2026.'),
    (v_id, 'es', 'cual-es-el-mejor-estacionamiento-del-aeropuerto-de-viracopos',
     '¿Cuál es el mejor estacionamiento del Aeropuerto de Viracopos?',
     'Depende de lo que más pese en tu viaje. Pegado a la terminal, solo el edificio garaje oficial, con pasarela a la Terminal 1 y tarifa diaria de R$ 83,00. Con el traslado más corto, Garageinn, socio de Movepark dentro del complejo del aeropuerto, tarda 3 minutos en combi y cobra R$ 59,99 por un solo día y R$ 45,90 por día a partir de dos días. Con plaza cubierta y precio que baja con la duración, Virapark, también socio, a 3,7 km, cobra R$ 40,00 por un día y R$ 24,90 por día a partir de 15 días. Precios de los socios en el motor de reservas el 16 de diciembre de 2026; el del oficial, del 27 de noviembre de 2026.');
  end if;

  -- ── 2. Aeroporto de Campinas ─────────────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'onde-deixar-o-carro-no-aeroporto-de-campinas' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_chk, 'onde-deixar-o-carro-no-aeroporto-de-campinas',
      'Onde deixar o carro no aeroporto de Campinas?',
      'O aeroporto de Campinas é Viracopos (VCP). Dá para deixar o carro em três tipos de lugar: no estacionamento oficial da Estapar, no próprio aeroporto, com edifício garagem a R$ 83,00 e bolsão F a R$ 31,00 a diária; no Garageinn, parceiro Movepark dentro do complexo do aeroporto, a 979 m, com van de 3 minutos; ou num pátio particular do entorno, de 1,1 km a 4,8 km do aeroporto, como o Virapark, também parceiro, com vaga coberta e van a cada 15 minutos, a 3,7 km. Preços do oficial conferidos em 27/11/2026.',
      $md$## Os lugares para deixar o carro em Viracopos, em Campinas

Viracopos (código VCP) é o aeroporto de Campinas. A lista abaixo tem os estacionamentos que a Movepark mapeou em volta dele.

| Onde | Estacionamento | Distância até o aeroporto | Reserva pela Movepark |
| --- | --- | --- | --- |
| No aeroporto | Edifício garagem e bolsão F (Estapar) | no aeroporto | não |
| No complexo do aeroporto | Garageinn | 979 m | sim |
| Entorno | Eco22 | 1,1 km | não |
| Entorno | Aero Viracopos | 1,3 km | não |
| Entorno | Pórtico | 1,6 km | não |
| Entorno | Viracopos Aeroparking | 2,5 km | não |
| Entorno | BR Parking | 2,8 km | não |
| Entorno | MultiPark, Bandeira Park e Aerovalet (mesmo pátio) | 2,9 km | não |
| Entorno | Virapark | 3,7 km | sim |
| Entorno | Ouro Park | 4,1 km | não |
| Entorno | Yellow Parking | 4,8 km | não |
| Entorno | JF Parking | 4,8 km | não |

Distância em linha reta até o aeroporto, medida pela Movepark em 16/12/2026, a mesma régua da página de Viracopos. Eco22, Aero Viracopos, Pórtico e JF Parking não publicam tarifa e cotam por telefone ou WhatsApp (conferido em 27/11 e 04/12/2026).

### Pelo tempo de viagem

- **Um dia:** bolsão F por R$ 31,00, Virapark por R$ 40,00 em vaga coberta, Garageinn por R$ 59,99 e edifício garagem por R$ 83,00.
- **Uma semana:** Virapark por R$ 209,30, bolsão F por R$ 217,00 e Garageinn por R$ 321,30.
- **15 dias:** Virapark por R$ 373,50, bolsão F por R$ 465,00 e Garageinn por R$ 688,50.

Parceiros no motor de reservas da Movepark em 16/12/2026 (Virapark na tabela de 03/12/2026, Garageinn na de 12/11/2026); oficial conferido no site de Viracopos em 27/11/2026. Para escolher pelo seu caso, veja [qual o melhor estacionamento no Aeroporto de Viracopos](/faq/qual-o-melhor-estacionamento-no-aeroporto-de-viracopos).$md$,
      19
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'where-to-leave-the-car-at-campinas-airport',
     'Where can I leave my car at Campinas airport?',
     'Campinas airport is Viracopos (VCP). There are three kinds of place to leave the car: the official Estapar car park at the airport itself, with the garage building at R$ 83.00 and lot F at R$ 31.00 a day; Garageinn, a Movepark partner inside the airport complex, 979 m away, with a 3-minute van ride; or a private lot nearby, 1.1 km to 4.8 km from the airport, such as Virapark, also a partner, with covered spots and a van every 15 minutes, 3.7 km away. Official prices checked on 27 November 2026.'),
    (v_id, 'es', 'donde-dejar-el-auto-en-el-aeropuerto-de-campinas',
     '¿Dónde dejar el auto en el aeropuerto de Campinas?',
     'El aeropuerto de Campinas es Viracopos (VCP). Hay tres tipos de lugar para dejar el auto: el estacionamiento oficial de Estapar, en el propio aeropuerto, con edificio garaje a R$ 83,00 y playa F a R$ 31,00 por día; Garageinn, socio de Movepark dentro del complejo del aeropuerto, a 979 m, con combi de 3 minutos; o una playa privada de los alrededores, de 1,1 km a 4,8 km del aeropuerto, como Virapark, también socio, con plaza cubierta y combi cada 15 minutos, a 3,7 km. Precios del oficial verificados el 27 de noviembre de 2026.');
  end if;

  -- ── 3. 15 dias ───────────────────────────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'quanto-custa-deixar-o-carro-15-dias-perto-do-aeroporto-de-viracopos' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_pag, 'quanto-custa-deixar-o-carro-15-dias-perto-do-aeroporto-de-viracopos',
      'Quanto custa deixar o carro 15 dias perto do Aeroporto de Viracopos?',
      'No Virapark, parceiro Movepark, são R$ 373,50. É vaga coberta a R$ 24,90 por dia, com van até o terminal, e sai mais barato que 14 diárias (R$ 418,60), porque a faixa de 15 dias em diante tem diária menor. No Garageinn, também parceiro, dentro do complexo do aeroporto, 15 diárias custam R$ 688,50, e no bolsão F do oficial, R$ 465,00. Entre os lotes que publicam tarifa, o menor total é o do Ouro Park, R$ 209,85 em vaga descoberta; em vaga coberta, o Yellow Parking fecha de 13 a 17 diárias por R$ 350,00. Parceiros no motor de reservas em 16/12/2026; demais conferidos em 26 e 27/11/2026.',
      $md$## 15 diárias perto de Viracopos, pátio a pátio

| Estacionamento | Vaga | 15 diárias | Por dia | Distância até o aeroporto |
| --- | --- | --- | --- | --- |
| Ouro Park | descoberta | R$ 209,85 | R$ 13,99 | 4,1 km |
| MultiPark, Bandeira Park e Aerovalet (mesmo pátio) | descoberta | R$ 233,87 | R$ 15,59 | 2,9 km |
| Yellow Parking | descoberta | R$ 260,00 | R$ 17,33 | 4,8 km |
| Yellow Parking | coberta | R$ 350,00 | R$ 23,33 | 4,8 km |
| Virapark (parceiro Movepark) | coberta | R$ 373,50 | R$ 24,90 | 3,7 km |
| Viracopos Aeroparking | descoberta | R$ 445,50 | R$ 29,70 | 2,5 km |
| Bolsão F oficial (Estapar) | não informada | R$ 465,00 | R$ 31,00 | no aeroporto |
| BR Parking | coberta | R$ 600,00 | R$ 40,00 | 2,8 km |
| Garageinn (parceiro Movepark) | avulsa | R$ 688,50 | R$ 45,90 | 979 m |

Parceiros: motor de reservas da Movepark em 16/12/2026 (Virapark na tabela de 03/12/2026, Garageinn na de 12/11/2026). Bolsão F: site de Viracopos, 27/11/2026. BR Parking: site do pátio, 26/11/2026. Demais: canal de reserva de cada pátio, 27/11/2026 (Aerovalet relida em 15/12/2026). No Yellow Parking, 15 diárias caem no pacote fechado de 13 a 17. O edifício garagem oficial não entra: a diária conferida é de R$ 83,00, sem total de 15 dias na leitura.

### Por que 15 diárias custam menos que 14 no Virapark

| Diárias | Preço por dia | Total |
| --- | --- | --- |
| 1 | R$ 40,00 | R$ 40,00 |
| 2 a 6 | R$ 32,90 | 2 = R$ 65,80 |
| 7 a 14 | R$ 29,90 | 13 = R$ 388,70; 14 = R$ 418,60 |
| 15 ou mais | R$ 24,90 | 15 = R$ 373,50 |

A diária cai de faixa no 15º dia e vale para a estadia inteira. Quem fica 13 ou 14 dias paga menos reservando 15.

### Uma semana e um mês

- **7 diárias:** Virapark R$ 209,30, bolsão F R$ 217,00, Garageinn R$ 321,30.
- **30 diárias:** Virapark R$ 747,00, bolsão F R$ 930,00, Garageinn R$ 1.377,00.

Para estadias de um mês, veja [existe estacionamento mensal no Aeroporto de Viracopos](/faq/existe-estacionamento-mensal-no-aeroporto-de-viracopos).$md$,
      20
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'how-much-does-it-cost-to-leave-the-car-15-days-near-viracopos-airport',
     'How much does it cost to leave the car for 15 days near Viracopos Airport?',
     'At Virapark, a Movepark partner, it is R$ 373.50. That is a covered spot at R$ 24.90 a day, with a van to the terminal, and it costs less than 14 days (R$ 418.60), because the band from 15 days up has a lower daily rate. At Garageinn, also a partner, inside the airport complex, 15 days cost R$ 688.50, and at the official lot F, R$ 465.00. Among the lots that publish rates, the lowest total is Ouro Park, R$ 209.85 for an uncovered spot; for a covered spot, Yellow Parking charges R$ 350.00 for 13 to 17 days. Partner prices from the booking engine on 16 December 2026; the others checked on 26 and 27 November 2026.'),
    (v_id, 'es', 'cuanto-cuesta-dejar-el-auto-15-dias-cerca-del-aeropuerto-de-viracopos',
     '¿Cuánto cuesta dejar el auto 15 días cerca del Aeropuerto de Viracopos?',
     'En Virapark, socio de Movepark, son R$ 373,50. Es plaza cubierta a R$ 24,90 por día, con combi hasta la terminal, y sale más barato que 14 días (R$ 418,60), porque la franja de 15 días en adelante tiene tarifa diaria menor. En Garageinn, también socio, dentro del complejo del aeropuerto, 15 días cuestan R$ 688,50, y en la playa F del oficial, R$ 465,00. Entre las playas que publican tarifa, el menor total es el de Ouro Park, R$ 209,85 en plaza descubierta; en plaza cubierta, Yellow Parking cierra de 13 a 17 días por R$ 350,00. Precios de los socios en el motor de reservas el 16 de diciembre de 2026; los demás, verificados el 26 y el 27 de noviembre de 2026.');
  end if;

  -- ── 4. Como reservar ─────────────────────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'como-reservar-estacionamento-no-aeroporto-de-viracopos' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_res, 'como-reservar-estacionamento-no-aeroporto-de-viracopos',
      'Como reservar estacionamento no Aeroporto de Viracopos?',
      'Pela página de Viracopos da Movepark. Você busca pelas datas de entrada e saída, compara o Virapark e o Garageinn, os dois parceiros Movepark no aeroporto, e escolhe a unidade. A reserva dos dois fecha no site do próprio parceiro, e alteração e cancelamento seguem a regra que ele informa na confirmação. Na chegada, basta mostrar o voucher no celular, e na volta você chama a van pelo WhatsApp e acompanha o trajeto no mapa. O estacionamento oficial da Estapar não é parceiro Movepark, e a tarifa que ele publica é a de balcão.',
      $md$## Reserva em Viracopos, passo a passo

1. Na página de Viracopos, informe a data e a hora de entrada e de saída.
2. Compare as unidades pelo preço total do período, pela distância, pelo traslado e pelo tipo de vaga.
3. Escolha o Virapark ou o Garageinn e conclua a reserva no site do parceiro, que envia a confirmação.
4. No dia, chegue com o voucher no celular. Não precisa imprimir.

### Os dois parceiros lado a lado

| | Virapark | Garageinn |
| --- | --- | --- |
| Distância até o aeroporto | 3,7 km | 979 m, no complexo do aeroporto |
| Vaga | coberta | avulsa (a posição e a cobertura variam com a lotação) |
| Chave | fica com você (self-park) | fica com a equipe |
| Van | a cada 15 min | 3 min até o terminal, a cada 15 min |
| Funcionamento | 24 horas | 24 horas |
| 1 diária | R$ 40,00 | R$ 59,99 |
| 7 diárias | R$ 209,30 | R$ 321,30 |
| 15 diárias | R$ 373,50 | R$ 688,50 |

Preços do motor de reservas da Movepark em 16/12/2026 (Virapark na tabela de 03/12/2026, Garageinn na de 12/11/2026).

### Quanto antes chegar

Os dois parceiros pedem chegada 1h15 antes do voo doméstico e 2h15 antes do internacional. Esse tempo já inclui a van até o terminal.

### Na volta

Ao sair do desembarque, siga até a Rua do Meio, a segunda rua à esquerda, e chame a van pelo link da unidade: wa.go2park.com.br/call/virapark ou wa.go2park.com.br/call/garageinn. Você recebe a placa do veículo e o tempo de chegada.

Como a reserva fecha no site do parceiro, mudança de data e cancelamento seguem a regra dele. Veja também [como cancelo uma reserva](/faq/como-cancelo-uma-reserva).$md$,
      21
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'how-to-book-parking-at-viracopos-airport',
     'How do I book parking at Viracopos Airport?',
     'Through Movepark''s Viracopos page. You search by drop-off and pick-up dates, compare Virapark and Garageinn, the two Movepark partners at the airport, and choose the unit. Both bookings are completed on the partner''s own website, and changes and cancellations follow the rules it gives in the confirmation. On arrival, just show the voucher on your phone, and on the way back you call the van on WhatsApp and follow it on the map. The official Estapar car park is not a Movepark partner, and the rate it publishes is the walk-in rate.'),
    (v_id, 'es', 'como-reservar-estacionamiento-en-el-aeropuerto-de-viracopos',
     '¿Cómo reservar estacionamiento en el Aeropuerto de Viracopos?',
     'Desde la página de Viracopos de Movepark. Buscas por las fechas de entrada y salida, comparas Virapark y Garageinn, los dos socios de Movepark en el aeropuerto, y eliges la unidad. La reserva de los dos se cierra en el sitio del propio socio, y los cambios y la cancelación siguen la regla que él informa en la confirmación. Al llegar, basta con mostrar el voucher en el celular, y a la vuelta llamas a la combi por WhatsApp y sigues el trayecto en el mapa. El estacionamiento oficial de Estapar no es socio de Movepark, y la tarifa que publica es la de mostrador.');
  end if;

  -- ── 5. Edifício garagem ou bolsão F ──────────────────────────────────────────
  if not exists (select 1 from public.faq where slug = 'qual-a-diferenca-entre-o-edificio-garagem-e-o-bolsao-f-de-viracopos' and deleted_at is null) then
    insert into public.faq (scope, destination_id, category_id, slug, question, answer, body_md, sort_order)
    values (
      'destination', v_dest, v_pag, 'qual-a-diferenca-entre-o-edificio-garagem-e-o-bolsao-f-de-viracopos',
      'Qual a diferença entre o edifício garagem e o bolsão F de Viracopos?',
      'O acesso ao terminal e o preço da diária. O edifício garagem tem vagas cobertas e passarela direta para o Terminal 1, e a diária custa R$ 83,00. O bolsão F é o estacionamento econômico do aeroporto, com diária rotativa de R$ 31,00, o mesmo valor por dia em qualquer duração: 7 diárias saem por R$ 217,00 e 15 por R$ 465,00. Os dois são operados pela Estapar e não têm reserva pela Movepark. Preços conferidos no site de Viracopos em 27/11/2026.',
      $md$## Edifício garagem ou bolsão F

| | Edifício garagem | Bolsão F |
| --- | --- | --- |
| Vaga | coberta | o site não informa |
| Acesso ao terminal | passarela direta para o Terminal 1 | o site não informa |
| 1 diária | R$ 83,00 | R$ 31,00 |
| 7 diárias | não conferido | R$ 217,00 |
| 15 diárias | não conferido | R$ 465,00 |
| 30 diárias | não conferido | R$ 930,00 |
| Operação | Estapar | Estapar |

Preços do site de Viracopos, conferidos em 27/11/2026. Vaga coberta e passarela, no mesmo site, em 16/12/2026. O bolsão F cobra a mesma diária em qualquer duração. Dúvidas sobre o acesso ao bolsão F vão ao atendimento da Estapar: (19) 3795-8561, 24 horas, ou 0800 105 560.

### Quando cada um faz sentido

- **Poucas horas ou um dia com pressa:** o edifício garagem, sem van.
- **Vários dias pagando menos sem sair do aeroporto:** o bolsão F, a R$ 31,00 por dia.
- **A partir de 15 diárias em vaga coberta:** o Virapark, parceiro Movepark a 3,7 km, cobra R$ 24,90 por dia (15 diárias por R$ 373,50), abaixo do bolsão F, com van a cada 15 minutos.
- **Perto do terminal, sem ser o oficial:** o Garageinn, parceiro Movepark no complexo do aeroporto, a 979 m, com van de 3 minutos, cobra R$ 45,90 por dia a partir de duas diárias.

Preços dos parceiros no motor de reservas da Movepark em 16/12/2026 (Virapark na tabela de 03/12/2026, Garageinn na de 12/11/2026). Para a conta completa, veja [vale mais a pena o estacionamento oficial de Viracopos ou um particular](/faq/vale-mais-a-pena-o-estacionamento-oficial-de-viracopos-ou-um-particular).$md$,
      22
    )
    returning id into v_id;

    insert into public.faq_i18n (faq_id, locale, slug, question, answer)
    values
    (v_id, 'en', 'what-is-the-difference-between-the-garage-building-and-lot-f-at-viracopos',
     'What is the difference between the garage building and lot F at Viracopos?',
     'Access to the terminal and the daily rate. The garage building has covered spots and a walkway straight to Terminal 1, and the daily rate is R$ 83.00. Lot F is the airport''s economy car park, with a rotating daily rate of R$ 31.00, the same per day for any length of stay: 7 days come to R$ 217.00 and 15 to R$ 465.00. Both are run by Estapar and cannot be booked through Movepark. Prices checked on the Viracopos website on 27 November 2026.'),
    (v_id, 'es', 'cual-es-la-diferencia-entre-el-edificio-garaje-y-la-playa-f-de-viracopos',
     '¿Cuál es la diferencia entre el edificio garaje y la playa F de Viracopos?',
     'El acceso a la terminal y el precio diario. El edificio garaje tiene plazas cubiertas y pasarela directa a la Terminal 1, y la tarifa diaria es de R$ 83,00. La playa F es el estacionamiento económico del aeropuerto, con tarifa diaria rotativa de R$ 31,00, el mismo valor por día en cualquier duración: 7 días salen R$ 217,00 y 15, R$ 465,00. Los dos los opera Estapar y no se reservan por Movepark. Precios verificados en el sitio de Viracopos el 27 de noviembre de 2026.');
  end if;
end $faq$;

-- Traduções no ar. `faq_i18n.is_published` nasce false (portão de 20261124090000); estas têm
-- pergunta e resposta completas, no mesmo formato das traduções de VCP já publicadas.
update public.faq_i18n i
   set is_published = true
  from public.faq f
 where f.id = i.faq_id
   and f.slug in (
     'qual-o-melhor-estacionamento-no-aeroporto-de-viracopos',
     'onde-deixar-o-carro-no-aeroporto-de-campinas',
     'quanto-custa-deixar-o-carro-15-dias-perto-do-aeroporto-de-viracopos',
     'como-reservar-estacionamento-no-aeroporto-de-viracopos',
     'qual-a-diferenca-entre-o-edificio-garagem-e-o-bolsao-f-de-viracopos'
   )
   and f.deleted_at is null
   and not i.is_published;
