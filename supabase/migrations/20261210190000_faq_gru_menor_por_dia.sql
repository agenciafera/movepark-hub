-- As duas FAQs de preço de Guarulhos passam a abrir pelo menor preço POR DIA: R$ 6,66, que é o
-- pacote de 30 diárias da Pare Seguro (R$ 199,90) na tabela de 01/12/2026.
--
-- Por quê: a resposta já nomeava a Pare Seguro como a mais barata na semana e no mês, mas só
-- com os totais (R$ 76,30 e R$ 199,90). Quem pergunta "qual o menor preço" a uma IA recebe um
-- número por dia, e nenhuma superfície do site dizia R$ 6,66 em texto corrido. A primeira
-- frase continua cabendo em 58 caracteres (regra da rodada de 01/12, `encolher` em seo.ts).
--
-- Cifra: 199,90 / 30 = 6,6633, arredondado a R$ 6,66, do mesmo `simulate_price` de 01/12.
-- Trava de md5 por campo: se o texto mudou desde a leitura de 02/12/2026, a migration aborta em
-- vez de sobrescrever trabalho de outra rodada.

do $$
declare
  n int;
begin
  -- Guarda de replay: num banco sem o acervo (db start/reset do CI) não há texto a revisar.
  -- Entrou depois de aplicada no vivo (09/12/2026), onde não muda nada: lá a FAQ existe.
  if not exists (select 1 from public.faq where id = '8bd38575-2707-4edc-8360-45d05fb239d9') then
    raise notice 'faq gru menor por dia: banco sem o acervo, nada a revisar';
    return;
  end if;

  -- pt: "Qual o estacionamento mais barato perto do Aeroporto de Guarulhos?"
  update public.faq
     set answer = replace(
       answer,
       'É a Pare Seguro: R$ 76,30 a semana e R$ 199,90 o mês. São 7 e 30 diárias na vaga descoberta da Pare Seguro, parceira Movepark, na tabela de 01/12/2026: os menores preços perto do Aeroporto de Guarulhos na semana e no mês.',
       'É a Pare Seguro, a partir de R$ 6,66 por dia. São R$ 199,90 por 30 diárias e R$ 76,30 por 7 na vaga descoberta da Pare Seguro, parceira Movepark, na tabela de 01/12/2026: os menores preços perto do Aeroporto de Guarulhos no mês e na semana.'
     )
   where id = '8bd38575-2707-4edc-8360-45d05fb239d9'
     and md5(answer) = '165f1ce5366f6c9259e5047775e4bd93';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'faq mais barato (pt) mudou desde a leitura'; end if;

  -- pt: "Quanto custa estacionar no Aeroporto de Guarulhos?"
  update public.faq
     set answer = replace(
       answer,
       'Na Pare Seguro, R$ 76,30 a semana e R$ 199,90 o mês. São 7 e 30 diárias na vaga descoberta da Pare Seguro, parceira Movepark, na tabela de 01/12/2026: o menor preço de Guarulhos na semana e no mês.',
       'A partir de R$ 6,66 por dia, na Pare Seguro. São R$ 199,90 por 30 diárias e R$ 76,30 por 7 na vaga descoberta da Pare Seguro, parceira Movepark, na tabela de 01/12/2026: o menor preço de Guarulhos no mês e na semana.'
     )
   where id = 'c13eae75-0754-48c6-ba32-8319c84602c0'
     and md5(answer) = '898715a8ee02b35d77542e91f28e87fc';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'faq quanto custa (pt) mudou desde a leitura'; end if;

  -- en / es: o valor por dia entra ao lado do total do mês, na primeira frase.
  update public.faq_i18n
     set answer = regexp_replace(answer, 'R\$ 199\.90 for 30 days', 'R$ 199.90 for 30 days (R$ 6.66 per day)')
   where faq_id in ('8bd38575-2707-4edc-8360-45d05fb239d9', 'c13eae75-0754-48c6-ba32-8319c84602c0')
     and locale = 'en'
     and md5(answer) in ('659fb5256e62f2941170b4976b52e9ef', '1f7a078741f7eb538b1c70fb65bb2413');
  get diagnostics n = row_count;
  if n <> 2 then raise exception 'faq_i18n en mudou desde a leitura (% linhas)', n; end if;

  update public.faq_i18n
     set answer = regexp_replace(answer, 'R\$ 199,90 por 30 ', 'R$ 199,90 por 30 (R$ 6,66 por día) ')
   where faq_id in ('8bd38575-2707-4edc-8360-45d05fb239d9', 'c13eae75-0754-48c6-ba32-8319c84602c0')
     and locale = 'es'
     and md5(answer) in ('a5e8a53e05876361e7122d0b92a5e980', 'e9889127fc313a44914a10a2c072e120');
  get diagnostics n = row_count;
  if n <> 2 then raise exception 'faq_i18n es mudou desde a leitura (% linhas)', n; end if;
end $$;
