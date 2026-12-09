-- Guia dos 12 estacionamentos de Confins: revisão de 09/12/2026 sobre o corpo auditado em 04/12
-- (migration 20261211320100). Zero travessão e a contagem de 12 pátios já estavam certas; os
-- números foram conferidos de novo contra o motor (BePark R$ 45,00, 135,00, 200,00 e 400,00 de
-- 15 a 30 diárias), contra o researched_* de 27/11 dos 11 lotes mapeados, contra as notas do
-- google_place_snapshot e contra os links internos (todos publicados). Seis pontos:
--
-- 1. "No pátio mais barato do aeroporto, a diária é R$ 60,00" lia como o mais barato de todos,
--    quando o Auto Park Brasil cobra R$ 20,00. Passa a dizer "pátio oficial".
-- 2. A frase do cupom do Bandeira Park não dizia o que o research_source registra: os sites da
--    marca anunciam valores menores, que dependem de cupom ou que o sistema de reserva não cobra.
-- 3. Três trechos com frases seguidas de mesma abertura: "No" (vaga coberta x descoberta), "A"
--    (distância do Estapar) e "O" (frequência da van).
-- 4. A diferença coberta x descoberta no mês vai até R$ 64,80 (Bandeira Park), não R$ 65,00.
-- 5. O perfil "quinze dias a um mês" omitia o Bandeira Park (R$ 388,50), que a seção de preço
--    lista entre as cobertas de 30 diárias.
-- 6. O desconto Azul no BePark não tinha data; o post dedicado registra a confirmação de 09/10.
--
-- Trava de md5 no corpo lido em 09/12/2026; se alguém editou no meio, aborta. Publica pela fila
-- de rebuild (trigger blog_post_site_rebuild).

do $cnf_guia$
declare
  n int;
begin
  if not exists (
    select 1 from public.blog_post where slug = 'guia-completo-estacionamento-aeroporto-confins'
  ) then
    raise notice 'cnf guia revisão dezembro: banco sem o acervo, nada a fazer';
    return;
  end if;

  if exists (
    select 1 from public.blog_post
     where slug = 'guia-completo-estacionamento-aeroporto-confins'
       and body_md like '%No pátio oficial mais barato do aeroporto%'
  ) then
    raise notice 'cnf guia revisão dezembro: já aplicada, pulando';
    return;
  end if;

  update public.blog_post
     set body_md =
       replace(replace(replace(replace(replace(replace(replace(replace(
         body_md,
         'A localização do pátio no Google, medida pela Movepark, fica a 5,02 km. A Movepark publica a medição própria, feita do mesmo jeito para os 12. A declaração do operador vai ao lado.',
         'Medida pela Movepark a partir da localização do pátio no Google, a distância é de 5,02 km. Como a régua é a mesma para os 12, a Movepark publica a medição própria e põe a declaração do operador ao lado.'),
         'e mostra a van no mapa pela Go2Park. O Bandeira Park declara van grátis a cada 30 minutos.',
         'e mostra a van no mapa pela Go2Park. Já o Bandeira Park declara van grátis a cada 30 minutos.'),
         'No pátio mais barato do aeroporto, a diária é R$ 60,00.',
         'No pátio oficial mais barato do aeroporto, a diária é R$ 60,00.'),
         'Além disso, anuncia em outro canal um cupom que o sistema de reserva não aplica sem código.',
         'Além disso, os sites da marca anunciam diárias menores, que dependem de cupom ou que o sistema de reserva não cobra. A tabela usa o valor do sistema de reserva.'),
         'No Auto Park Brasil a descoberta sai por R$ 20,00 e a coberta por R$ 27,90. No Central Park, R$ 22,00 contra R$ 29,00. No AeroPark e no Pátio, R$ 22,00 contra R$ 29,90.',
         'No Auto Park Brasil, a descoberta sai por R$ 20,00 e a coberta por R$ 27,90. O Central Park cobra R$ 22,00 contra R$ 29,00, e o AeroPark e o Pátio, R$ 22,00 contra R$ 29,90.'),
         'a diferença fica entre R$ 50,00 e R$ 65,00.',
         'a diferença fica entre R$ 50,00 (Auto Park Brasil) e R$ 64,80 (Bandeira Park).'),
         'Na coberta, Auto Park Brasil (R$ 350,00), Central Park (R$ 384,00), Multipark (R$ 397,00) e BePark (R$ 400,00) ficam numa faixa de R$ 50,00.',
         'Na coberta, Auto Park Brasil (R$ 350,00), Central Park (R$ 384,00), Bandeira Park (R$ 388,50), Multipark (R$ 397,00) e BePark (R$ 400,00) ficam numa faixa de R$ 50,00.'),
         'Cliente Azul Fidelidade tem desconto de 10% a 40% no BePark, conforme a categoria.',
         'Cliente Azul Fidelidade tem desconto de 10% a 40% no BePark, conforme a categoria, condição que a BePark confirmou à Movepark em 09/10/2026.')
   where slug = 'guia-completo-estacionamento-aeroporto-confins'
     and md5(body_md) = '373e9539a8ed3e68073f2eae334fdf0a';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'guia de CNF mudou desde a leitura de 09/12/2026 (% linhas); releia antes', n;
  end if;

  if exists (
    select 1 from public.blog_post
     where slug = 'guia-completo-estacionamento-aeroporto-confins'
       and (body_md not like '%No pátio oficial mais barato do aeroporto%'
            or body_md not like '%A tabela usa o valor do sistema de reserva.%'
            or body_md not like '%O Central Park cobra R$ 22,00 contra R$ 29,00%'
            or body_md not like '%R$ 64,80 (Bandeira Park)%'
            or body_md not like '%Bandeira Park (R$ 388,50), Multipark (R$ 397,00) e BePark%'
            or body_md not like '%confirmou à Movepark em 09/10/2026%'
            or body_md not like '%Como a régua é a mesma para os 12%'
            or body_md not like '%Já o Bandeira Park declara van grátis%'
            or body_md ~ U&'[\2014\2013]')
  ) then
    raise exception 'os ajustes do guia de CNF não entraram';
  end if;
end
$cnf_guia$;
