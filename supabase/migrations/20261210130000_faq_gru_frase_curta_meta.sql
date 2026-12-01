-- FAQs de Guarulhos: a resposta abre com uma frase curta que cabe na meta description.
--
-- A página /faq/<slug> monta a description como "palavra-chave: resposta. preço. CTA", e para a
-- resposta sobram cerca de 59 caracteres. Depois da rodada da Pare Seguro (20261210120000), as
-- seis FAQs de Guarulhos publicavam a resposta partida ("o estacionamento mais barato perto do.").
-- Cada resposta passa a abrir com uma frase de até 58 caracteres que responde sozinha, e o
-- gerador (`encolher` em src/lib/seo.ts) passou a cortar no fim de frase quando ela cabe.
-- Nenhuma cifra nova: todas saem da ficha de 01/12/2026. Trava de md5 do texto gravado pela
-- migration anterior.

do $meta$
declare
  n int;
  total int := 0;
begin
  if not exists (select 1 from public.faq where id = 'c13eae75-0754-48c6-ba32-8319c84602c0') then
    raise notice 'faq gru meta: banco sem o acervo, nada a revisar';
    return;
  end if;

  -- faq · quanto-custa-estacionar-no-aeroporto-de-guarulhos · pt · answer
  update public.faq set answer = $m1$Na Pare Seguro, R$ 76,30 a semana e R$ 199,90 o mês. São 7 e 30 diárias na vaga descoberta da Pare Seguro, parceira Movepark, na tabela de 01/12/2026: o menor preço de Guarulhos na semana e no mês. O mais barato muda com a duração. Em 1 diária é a Aerovalet, com R$ 16,90 (a Pare Seguro pede no mínimo 2). De 2 a 14 diárias é a Pare Seguro, a R$ 15,90 por dia até 6 diárias e R$ 10,90 de 7 a 14. De 15 a 22 volta a ser a Aerovalet (15 diárias por R$ 178,50), e de 23 a 30 a Pare Seguro, no pacote fixo de R$ 199,90. Preços da Aerovalet na tabela de 28/10/2026. Sem reserva online, a menor diária consultada em 26/11/2026 era a do Bandeira Park, R$ 18,49, e o oficial ia de R$ 22,00 no Economy a R$ 100,00 nos setores junto ao terminal, em apuração de agosto de 2026.$m1$
   where id = 'c13eae75-0754-48c6-ba32-8319c84602c0' and md5(answer) = '43326c6d89b9fe1df15efbcb808370b5';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'faq gru meta: % mudou desde 01/12', 'quanto-custa-estacionar-no-aeroporto-de-guarulhos'; end if;
  total := total + 1;

  -- faq · qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-guarulhos · pt · answer
  update public.faq set answer = $m2$É a Pare Seguro: R$ 76,30 a semana e R$ 199,90 o mês. São 7 e 30 diárias na vaga descoberta da Pare Seguro, parceira Movepark, na tabela de 01/12/2026: os menores preços perto do Aeroporto de Guarulhos na semana e no mês. Em 1 diária a menor é a da Aerovalet, R$ 16,90, porque a Pare Seguro pede no mínimo 2. De 2 a 14 diárias a Pare Seguro segue na frente, a R$ 15,90 por dia até 6 diárias e R$ 10,90 de 7 a 14. De 15 a 22 a Aerovalet fica mais barata (15 diárias por R$ 178,50), e de 23 a 30 volta a valer o pacote de R$ 199,90 da Pare Seguro. Preços da Aerovalet na tabela de 28/10/2026. Entre os lotes sem reserva online, a menor diária consultada em 26/11/2026 era a do Bandeira Park, R$ 18,49, com 7 diárias por R$ 93,17.$m2$
   where id = '8bd38575-2707-4edc-8360-45d05fb239d9' and md5(answer) = '4aacf3202e880a2d5dc8a3bfe0544bf7';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'faq gru meta: % mudou desde 01/12', 'qual-o-estacionamento-mais-barato-perto-do-aeroporto-de-guarulhos'; end if;
  total := total + 1;

  -- faq · compensa-deixar-o-carro-mais-dias-no-aeroporto-de-guarulhos · pt · answer
  update public.faq set answer = $m3$Compensa: na Pare Seguro, o dia cai de R$ 15,90 a R$ 6,66. Na vaga descoberta, ele sai de R$ 15,90 (2 a 6 diárias) para R$ 10,90 (7 a 14) e chega a R$ 6,66 em 30 diárias, no pacote fixo de R$ 199,90, na tabela de 01/12/2026. Por isso 7 diárias (R$ 76,30) custam menos que 6 (R$ 95,40). O degrau ao contrário fica entre 14 diárias (R$ 152,60) e 15 (R$ 199,90), quando entra o pacote. Na Aerovalet a descoberta vai de R$ 16,90 por dia a R$ 6,90 em 30 diárias, e a coberta de R$ 19,90 a R$ 8,90. O oficial cobra a mesma diária em qualquer duração. Preços da Aerovalet na tabela de 28/10/2026.$m3$
   where id = '7288e5fb-050c-47a0-80a4-ed143bf3b461' and md5(answer) = '5d4cc5bc99f6d0ea5817912bb0e649b6';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'faq gru meta: % mudou desde 01/12', 'compensa-deixar-o-carro-mais-dias-no-aeroporto-de-guarulhos'; end if;
  total := total + 1;

  -- faq · vale-mais-a-pena-o-estacionamento-oficial-de-guarulhos-ou-um-particular · pt · answer
  update public.faq set answer = $m4$No preço, ganha o particular: R$ 199,90 o mês. É o valor de 30 diárias na vaga descoberta da Pare Seguro, parceira Movepark, ou R$ 6,66 por dia, na tabela de 01/12/2026. Pela apuração de agosto de 2026, o Economy do oficial cobrava R$ 22,00 a diária, o que daria R$ 660,00 no mesmo período, e os setores junto ao terminal cobravam R$ 100,00, que fechariam R$ 3.000,00. O oficial cobra a mesma diária em qualquer duração, então a diferença cresce com a estadia. Mesmo em 1 diária a Aerovalet cobra menos, R$ 16,90 na tabela de 28/10/2026. A vantagem do oficial é o tempo, em ida e volta no mesmo dia nos setores junto ao terminal.$m4$
   where id = '028691c1-9445-4db8-826b-6755e80b0acc' and md5(answer) = 'e6e670927b9f44831a4491e6153179cd';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'faq gru meta: % mudou desde 01/12', 'vale-mais-a-pena-o-estacionamento-oficial-de-guarulhos-ou-um-particular'; end if;
  total := total + 1;

  -- faq · as-vagas-em-guarulhos-sao-cobertas-ou-descobertas · pt · answer
  update public.faq set answer = $m5$Guarulhos tem os dois, e a vaga descoberta sai mais barata. Em 30 diárias, são R$ 199,90 na Pare Seguro (tabela de 01/12/2026) contra R$ 267,00 na coberta mais barata, a da Aerovalet (tabela de 28/10/2026). Na Aerovalet a descoberta parte de R$ 16,90 a diária e a coberta de R$ 19,90; em 30 diárias elas caem para R$ 6,90 e R$ 8,90 por dia. Na Pare Seguro a coberta custa R$ 38,90 por dia e R$ 420,00 no pacote de 15 a 30 diárias. No Aeropark, em 30 diárias, a descoberta fica em R$ 17,90 e a coberta em R$ 23,90 por dia, na tabela de 13/11/2026. A coberta protege de sol, chuva e granizo, o que pesa para quem deixa o carro semanas.$m5$
   where id = '45c4c5e2-817f-4490-b0ba-e6bba30c948f' and md5(answer) = '97ac10f87e8488d4836c1fbf397f57bd';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'faq gru meta: % mudou desde 01/12', 'as-vagas-em-guarulhos-sao-cobertas-ou-descobertas'; end if;
  total := total + 1;

  -- faq · existe-estacionamento-mensal-no-aeroporto-de-guarulhos · pt · answer
  update public.faq set answer = $m6$Existe no oficial, e o mês mais barato sai a R$ 199,90. O GRU Airport mantém canal de mensalistas e cobra R$ 505,00 de 18 a 30 diárias no Standard, mais diária fixa de R$ 19,90 acima de 30. Na Movepark o que existe é a tabela por duração: 30 diárias na vaga descoberta saem por R$ 199,90 na Pare Seguro, ou R$ 6,66 por dia, na tabela de 01/12/2026, o menor preço de Guarulhos para o mês. Na vaga coberta, a mais barata é a Aerovalet, com R$ 267,00 em 30 diárias na tabela de 28/10/2026.$m6$
   where id = 'd92329d6-e25b-4333-a903-c6674225a203' and md5(answer) = '77092a60f79c59b0f0e5f4bb8a8c02f9';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'faq gru meta: % mudou desde 01/12', 'existe-estacionamento-mensal-no-aeroporto-de-guarulhos'; end if;
  total := total + 1;

  if total <> 6 then raise exception 'faq gru meta: % de 6 campos gravados', total; end if;
end
$meta$;
