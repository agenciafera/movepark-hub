-- Aprovado pelo usuário em 18/12/2026. Renumerado de 20261216110000 para 20261218160100
-- (última migration em main e em schema_migrations: 20261218150000).
--
-- Peça 2 da semana de 14/12/2026 (Conteúdo 119): item 7 da fila (docs/specs/rotina-semanal-busca-e-ia.md §4)
-- em Santos Dumont, na página dona (/estacionamentos/aeroporto-santos-dumont) e nas duas FAQs de preço,
-- sem post novo.
--
-- Resultado da pesquisa de 15/12/2026: nenhum dos 5 lotes mapeados do SDU publica diária fixa no canal do
-- operador. Não há parceiro no SDU (0 linhas em location), então não há simulate_price. Não existe "mais
-- barato" verificável, e o texto diz isso em vez de citar preço de terceiro.
-- O que esta migration faz:
--   1. intro da praça (pt): a 1ª frase continua com a cabeça exata e passa a dar a situação do preço datada;
--      a última frase deixa de prometer "o preço de quem aceita reserva online" (não há parceiro).
--   2. FAQ "quanto custa" (pt answer/body, en/es answer): sai a tabela de agosto/2026 (Menezes Cortes
--      "R$ 15,00 por dia em fins de semana", > 90 dias e fora do lote mapeado) e entra a dos 5 lotes mapeados,
--      com distância do banco e situação do preço em 15/12/2026.
--   3. FAQ "mais barato" (pt/en/es answer): data 30/11 -> 15/12 e a Estapar Reserva como canal do Bossa Nova.
--   4. prospect_location BHPark: researched_at 15/12/2026 e fonte, sem preço. Estapar (Bossa Nova Mall): cotação
--      da Estapar Reserva lida no navegador em 16/12/2026 08:22 BRT para 13/01/2027: diária R$ 110,00, 7 diárias R$ 770,00.
--      PareBem fica como está: parebem.com.br respondeu 403 ao acesso automatizado em 15/12, a página não foi lida.
-- Trava de md5 em tudo. Publica pela fila de rebuild (triggers *_site_rebuild), sem push.

do $sdu$
declare
  n int;
begin
  if not exists (select 1 from public.destination where code = 'SDU') then
    raise notice 'sdu: banco sem o acervo, nada a fazer';
    return;
  end if;

  update public.destination set intro = $t$Estacionamento Aeroporto Santos Dumont: esta página reúne os 5 estacionamentos mapeados a até 1,1 km do terminal, com a distância medida e a situação do preço de cada um, conferida em 15 e 16/12/2026. Só um deles tem preço no próprio canal: o Bossa Nova Mall, a 551 m do terminal, vende a diária pela Estapar Reserva, cotada em 16/12/2026 a R$ 110,00 para 13 a 14/01/2027 (R$ 770,00 por 7 diárias), com o valor mudando conforme a data. O estacionamento oficial do aeroporto (BH Park) não tem tabela publicada. Por isso esta página não aponta um mais barato: cote a sua data antes de sair.

O Aeroporto Santos Dumont, o SDU, fica à beira da Baía de Guanabara, no centro do Rio de Janeiro, em uma das localizações mais privilegiadas entre os aeroportos brasileiros. Está a poucos minutos da região central e bem próximo das principais vias do Rio.

Por uma regra que limita a distância dos voos, o Santos Dumont opera principalmente rotas de curta distância, com forte concentração na ponte aérea para São Paulo. Por ficar em pleno centro, o espaço para estacionar é disputado, e muita gente prefere deixar o carro em estacionamentos da região com traslado até o terminal. A lista abaixo traz os estacionamentos Aeroporto Santos Dumont com endereço, distância até o terminal e a data em que o preço de cada um foi conferido.$t$
   where code = 'SDU' and md5(intro) = '84a1a0febf6f871a23cc4609c66ac6e4';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'intro do SDU mudou desde 15/12/2026'; end if;

  update public.faq set answer = $t$Depende da data. Em 16 de dezembro de 2026, a Estapar Reserva cotava a diária do Bossa Nova Mall, a 551 m do terminal, em R$ 110,00 para 13 a 14/01/2027 (R$ 770,00 por 7 diárias), e o valor muda conforme a data. O estacionamento oficial (BH Park) não publica tabela no canal do operador. O comparativo dos 5 estacionamentos mapeados está abaixo.$t$, body_md = $t$Estacionamentos mapeados perto do Aeroporto Santos Dumont (SDU), conferidos em 15 e 16/12/2026:

| Estacionamento | Distância até o terminal | Preço da diária |
|---|---|---|
| BH Park (estacionamento oficial do aeroporto) | 551 m | Não publica tabela; nenhum canal oficial com tarifa encontrado |
| Bossa Nova Mall (Estapar) | 551 m | R$ 110,00 por dia (13 a 14/01/2027) e R$ 770,00 por 7 diárias (13 a 20/01/2027) na [Estapar Reserva](https://www.zuldigital.com.br/estapar-reserva/aeroportos/16), cotado em 16/12/2026; o valor muda conforme a data |
| Base Santos Dumont | 832 m | Sem site do operador encontrado |
| PareBem (Av. Presidente Wilson) | 957 m | Não confirmado no canal do operador |
| Beira Mar Park | 1.073 m | Sem site do operador encontrado |

A distância é medida pela Movepark do estacionamento até o terminal. Preço publicado por terceiros, como agregadores e blogs, não entra nesta tabela: só vale o que o próprio operador publica. Os estacionamentos estão na página do [Aeroporto Santos Dumont](/estacionamentos/aeroporto-santos-dumont).

A Movepark ainda não tem parceiro credenciado no Aeroporto Santos Dumont. Administra um estacionamento na região? [Seja parceiro](/seja-parceiro).$t$
   where id = 'cdd47ba5-9733-4848-83a2-1eecd52a937b'
     and md5(answer) = '0511b27db630d7589c3c77e0d0de9239' and md5(body_md) = 'd0d67bec3446d27d57a7332e64018c7c';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAQ quanto-custa SDU mudou desde 15/12/2026'; end if;

  update public.faq set answer = $t$Depende da data. Em 16 de dezembro de 2026, só o Bossa Nova Mall, a 551 m do terminal, tinha preço no próprio canal: R$ 110,00 por diária na Estapar Reserva para 13 a 14/01/2027, com valor que muda conforme a data. O estacionamento oficial do aeroporto (BH Park) não publica tabela, então não dá para apontar o mais barato com preço conferido. Cote as suas datas antes de sair.$t$
   where id = '530ec316-40fa-4f1c-bd91-169afcd9e8e0' and md5(answer) = 'c3f8274d6884b114910281978e98cc8f';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FAQ mais-barato SDU mudou desde 15/12/2026'; end if;

  update public.faq_i18n set answer = $t$It depends on the date. On 16 December 2026, Estapar Reserva quoted the daily rate at Bossa Nova Mall, 551 m from the terminal, at R$ 110.00 for 13 to 14 January 2027 (R$ 770.00 for 7 days), and the price changes with the dates. The official car park (BH Park) publishes no rate table on the operator's channel. The comparison of the 5 mapped car parks is below.$t$
   where faq_id = 'cdd47ba5-9733-4848-83a2-1eecd52a937b' and locale = 'en' and md5(answer) = '503b0a22a25431b702fb05992ec54dd5';
  get diagnostics n = row_count; if n <> 1 then raise exception 'faq_i18n en quanto-custa mudou'; end if;
  update public.faq_i18n set answer = $t$Depende de la fecha. El 16 de diciembre de 2026, Estapar Reserva cotizaba la diaria del Bossa Nova Mall, a 551 m de la terminal, en R$ 110,00 para el 13 al 14 de enero de 2027 (R$ 770,00 por 7 diarias), y el precio cambia según las fechas. El estacionamiento oficial (BH Park) no publica tabla en el canal del operador. El comparativo de los 5 estacionamientos mapeados está abajo.$t$
   where faq_id = 'cdd47ba5-9733-4848-83a2-1eecd52a937b' and locale = 'es' and md5(answer) = 'd8aef8e8cdb6f9daf81806411b3e845b';
  get diagnostics n = row_count; if n <> 1 then raise exception 'faq_i18n es quanto-custa mudou'; end if;
  update public.faq_i18n set answer = $t$It depends on the date. On 16 December 2026, only Bossa Nova Mall, 551 m from the terminal, had a price on its own channel: R$ 110.00 per day on Estapar Reserva for 13 to 14 January 2027, and the price changes with the dates. The airport's official car park (BH Park) publishes no rate table, so there is no checked price to name the cheapest. Get a quote for your dates before you leave.$t$
   where faq_id = '530ec316-40fa-4f1c-bd91-169afcd9e8e0' and locale = 'en' and md5(answer) = '066295c5ad15698a589e168d6b517e0f';
  get diagnostics n = row_count; if n <> 1 then raise exception 'faq_i18n en mais-barato mudou'; end if;
  update public.faq_i18n set answer = $t$Depende de la fecha. El 16 de diciembre de 2026, solo el Bossa Nova Mall, a 551 m de la terminal, tenía precio en su propio canal: R$ 110,00 por diaria en Estapar Reserva para el 13 al 14 de enero de 2027, con un valor que cambia según las fechas. El estacionamiento oficial del aeropuerto (BH Park) no publica tabla, así que no hay precio verificado para señalar el más barato. Cotizá tus fechas antes de salir.$t$
   where faq_id = '530ec316-40fa-4f1c-bd91-169afcd9e8e0' and locale = 'es' and md5(answer) = '4e6fc671e970693b53ddf617e0904b87';
  get diagnostics n = row_count; if n <> 1 then raise exception 'faq_i18n es mais-barato mudou'; end if;

  update public.prospect_location set researched_at = date '2026-12-15', research_source = $t$Sem tabela oficial da BH Park para o estacionamento do Santos Dumont: nenhum canal do operador com tarifa encontrado (bhpark.com não é da operadora; redireciona para página de domínio à venda), consultado em 15/12/2026. Lote fica sem preço.$t$
   where id = 'afe1a29e-8fdb-4fc2-a8f1-229b13469911' and md5(coalesce(research_source,'')) = '6fc643817db0a0ca6e7e41c5a514631f';
  get diagnostics n = row_count; if n <> 1 then raise exception 'lote BHPark mudou'; end if;
  update public.prospect_location set researched_at = date '2026-12-16', researched_daily_brl = 110.00, researched_weekly_brl = 770.00, research_source_type = 'own_site', research_source = $t$Unidade Bossa Nova Mall (Praça Senador Salgado Filho), canal do operador: estapar.com.br/unidades/bossa-nova-mall/2850 redireciona para https://www.zuldigital.com.br/estapar-reserva/aeroportos/16 (Estapar Reserva). Cotação lida em 16/12/2026 às 08:22 (Brasília), entrada 13/01/2027 08:00: 1 diária (saída 14/01 08:00) de R$ 214,00 por R$ 110,00; 7 diárias (saída 20/01 08:00) de R$ 1.498,00 por R$ 770,00 (49% de desconto na compra pelo Zul+, sem taxa exibida). O preço é calculado por data.$t$
   where id = '5a8c6f84-b0d7-4ad3-8d55-23a24d711583' and research_source is null;
  get diagnostics n = row_count; if n <> 1 then raise exception 'lote Estapar SDU mudou'; end if;

  if exists (select 1 from public.faq where id in ('cdd47ba5-9733-4848-83a2-1eecd52a937b','530ec316-40fa-4f1c-bd91-169afcd9e8e0')
             and (coalesce(body_md,'') ilike '%agosto de 2026%' or coalesce(body_md,'') ilike '%R$ 15,00%')) then
    raise exception 'dado de agosto/2026 continua nas FAQs do SDU';
  end if;
end
$sdu$;
