-- FAQ "Quanto custa estacionar no Aeroporto de Viracopos?": a linha da Aerovalet volta a repetir
-- o preço pesquisado.
--
-- Em 15/12/2026 o preço pesquisado da Aerovalet Viracopos (prospect_location.researched_*) passou
-- a ser a tabela cheia do pátio que ela divide com o Bandeira Park: R$ 24,99 a diária, R$ 125,93
-- em 7 diárias, R$ 233,87 em 15 e R$ 323,82 em 30 (fonte: site do Bandeira Park, lido em
-- 15/12/2026). A tabela da FAQ seguia com R$ 18,49 e R$ 239,62 da consulta de 27/11, e a página
-- do destino passou a mostrar dois preços para o mesmo pátio. O `lint:precos` barrou o CI.
--
-- O campo é trocado inteiro e só se o md5 ainda for o do texto lido em 16/12/2026. Se alguém
-- editou a FAQ no meio, a migration aborta em vez de sobrescrever a edição.

do $frescor$
declare
  n int;
begin
  -- Guarda de replay: num banco sem o acervo (db reset do CI) não há texto a revisar.
  if not exists (select 1 from public.faq where id = 'df592f49-3e81-4f6f-aa4b-266a09ed030c') then
    raise notice 'faq vcp aerovalet: banco sem o acervo, nada a revisar';
    return;
  end if;

  update public.faq set body_md = $f1$Comparativo dos principais estacionamentos perto do Aeroporto de Viracopos (VCP):

| Estacionamento | Diária a partir de | Como é |
|---|---|---|
| **Virapark (parceiro Movepark)** | R$ 40,00 | Vaga coberta com traslado 24h; R$ 29,90 por dia de 7 a 14 diárias e R$ 24,90 a partir de 15 |
| **Garageinn (parceiro Movepark)** | R$ 59,99 | A 979 m do terminal, preço fechado na reserva online |
| Ouro Park | R$ 13,99 | Descoberta, self park, mesma diária em qualquer duração; a coberta sai R$ 25,99 |
| Aerovalet Viracopos | R$ 24,99 | Descoberta com reserva online; 7 diárias por R$ 125,93 e 30 por R$ 323,82 |
| Bandeira Park | R$ 24,99 | Descoberta com reserva online; 7 diárias por R$ 125,93 e 30 por R$ 323,82 |
| MultiPark Viracopos | R$ 24,99 | Descoberta com reserva online; 7 diárias por R$ 125,93 e coberta a R$ 37,49 |
| Yellow Parking | R$ 24,99 | Descoberta; de 13 a 17 diárias, R$ 260,00 fechados |
| Viracopos Aeroparking | R$ 29,70 | Descoberta com reserva online; no local, R$ 33,00 |
| Estacionamento oficial (Estapar) | R$ 31,00 | Bolsão econômico F, descoberto; o edifício garagem sai R$ 83,00 |
| BR Parking | R$ 40,00 | Só vaga coberta, com reserva online; no local, R$ 45,00 |

Os valores dos estacionamentos sem reserva online vêm do site de cada um e do sistema de reserva para onde ele encaminha, conferidos entre 26 de novembro e 15 de dezembro de 2026, e podem mudar sem aviso. Quando os dois divergem, vale o que a reserva cobra: o site do Bandeira Park ainda anuncia R$ 18,49 a diária, e a reserva cobra R$ 24,99. Bandeira Park, Aerovalet e MultiPark dividem o mesmo pátio, na R. Antônio Luchiari, 1100. A Aerovalet cobra a mesma tabela do Bandeira Park, e a MultiPark tem a sua. O Ouro Park ocupa o endereço onde funcionava o KM64. Quatro pátios do entorno (JF Parking, Aero Viracopos, Pórtico e Eco22) não divulgam tarifa em canal nenhum, por isso não aparecem com número. O preço do parceiro Movepark sai do motor de reservas e fica sempre atualizado na [tabela de preços de Viracopos](/estacionamentos/aeroporto-viracopos/precos).

Para reservar com preço fechado, veja as vagas na página do [Aeroporto de Viracopos](/estacionamentos/aeroporto-viracopos).$f1$
   where id = 'df592f49-3e81-4f6f-aa4b-266a09ed030c' and md5(body_md) = 'e524e9179e598d5c9b08aceeb09c88ed';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'faq vcp aerovalet: quanto-custa-estacionar-no-aeroporto-de-viracopos mudou desde a leitura de 16/12';
  end if;
end
$frescor$;
