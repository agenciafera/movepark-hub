-- Virapark: texto de "como chegar" com o nome da via (ClickUp 17tn9eadwdz, item 1).
--
-- A ficha mostrava os 10 min de transfer sem dizer por onde. O texto entra em
-- `location.directions_text`, que a ficha renderiza em "Chegada, transfer e volta" e que o
-- gêmeo Markdown leva junto. A via é a que a atividade informou (Rodovia Santos Dumont,
-- SP-075); o endereço e o tempo de transfer são os do cadastro.
--
-- Só grava se o campo ainda está vazio: texto escrito pelo parceiro ou pela operação no
-- Manager nunca é sobrescrito por esta migration.
update public.location
set directions_text =
  'O Virapark fica na Antiga Rodovia Santos Dumont, Km 64, em Campinas. O acesso é pela Rodovia Santos Dumont (SP-075), a mesma que leva ao Aeroporto de Viracopos. Do estacionamento, a van do transfer chega ao terminal em cerca de 10 min.'
where id = 'a542e161-b0b6-4cf5-b4ff-6052b1d164b5'
  and (directions_text is null or btrim(directions_text) = '');
