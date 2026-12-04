-- Guia dos 12 estacionamentos de Confins: dois ajustes da auditoria de 04/12/2026 sobre o corpo
-- reescrito no mesmo dia (commit 3882f4ad). O resto do texto foi conferido contra o motor (BePark:
-- R$ 45,00, 135,00, 200,00 e 400,00 de 14 a 30 diárias), contra o researched_* de 27/11 dos 11 lotes
-- mapeados, contra as distâncias do PostGIS e contra o bloco de fato (lint:bloco-fato ok).
--
-- 1. "Na coberta, o Park Confins (R$ 149,00) e a Bandeira Park": o resto do post trata o pátio
--    como "o Bandeira Park".
-- 2. "Auto Park Brasil (R$ 350,00) ... BePark (R$ 400,00) ficam a menos de R$ 50,00 um do outro":
--    a diferença entre o primeiro e o último é exatamente R$ 50,00, então "a menos de" é falso.
--
-- Trava de md5 no corpo lido em 04/12/2026; se alguém editou no meio, aborta. Publica pela fila
-- de rebuild (trigger blog_post_site_rebuild).

do $cnf_guia$
declare
  n int;
begin
  if not exists (
    select 1 from public.blog_post where slug = 'guia-completo-estacionamento-aeroporto-confins'
  ) then
    raise notice 'cnf guia dois ajustes: banco sem o acervo, nada a fazer';
    return;
  end if;

  if exists (
    select 1 from public.blog_post
     where slug = 'guia-completo-estacionamento-aeroporto-confins'
       and body_md like '%ficam numa faixa de R$ 50,00%'
  ) then
    raise notice 'cnf guia dois ajustes: já aplicada, pulando';
    return;
  end if;

  update public.blog_post
     set body_md = replace(
           replace(
             body_md,
             'o Park Confins (R$ 149,00) e a Bandeira Park (R$ 151,13)',
             'o Park Confins (R$ 149,00) e o Bandeira Park (R$ 151,13)'
           ),
           'ficam a menos de R$ 50,00 um do outro.',
           'ficam numa faixa de R$ 50,00.'
         )
   where slug = 'guia-completo-estacionamento-aeroporto-confins'
     and md5(body_md) = 'c034e8fd0afdf03d12ae187b5e4b806c';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'guia de CNF mudou desde a auditoria de 04/12/2026 (% linhas); releia antes', n;
  end if;

  if exists (
    select 1 from public.blog_post
     where slug = 'guia-completo-estacionamento-aeroporto-confins'
       and (body_md like '%e a Bandeira Park (R$ 151,13)%'
            or body_md like '%a menos de R$ 50,00 um do outro%'
            or body_md not like '%ficam numa faixa de R$ 50,00.%')
  ) then
    raise exception 'os dois ajustes do guia de CNF não entraram';
  end if;
end
$cnf_guia$;
