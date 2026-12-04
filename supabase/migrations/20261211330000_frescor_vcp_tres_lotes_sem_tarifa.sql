-- RASCUNHO, NAO APLICADO. Preparado em 04/12/2026 pela rotina Conteudo 119 (subtarefa 17tn9ea6fvr).
-- Antes de usar: confirmar que o carimbo 20261211330000 nao existe em supabase/migrations
-- (o repo ja tem 20261211320100_cnf_guia_dois_ajustes.sql; ledger termina em 20261211310200).
--
-- O que faz:
-- 1. Os 3 lotes mapeados de Viracopos (Aero Viracopos, Portico, Eco22) seguem SEM tarifa publica.
--    Reconferencia de 04/12/2026: nenhum tem site proprio nem tabela em canal oficial; busca por
--    nome + endereco so devolve agregadores (xpark, ParkMe, guias), que a regra manda nao copiar.
--    Nada de preco muda: so researched_at e research_source, para a ficha sair do vencimento
--    (preco_pesquisado_fresco = researched_at > hoje - 90; em 22/09 venceria em 21/12).
-- 2. Dois posts ainda datam a linha "sem tabela" em 8/9/2026 (3 linhas cada), enquanto o resto
--    do acervo diz 26/11/2026. Troca a data para 04/12/2026. Sem cifra envolvida.
-- Trava: cada update casa pelo id E pelo valor/md5 lido em 04/12/2026; se mudou, aborta tudo.
-- Sem travessao em texto gravado.

do $$
declare n int; total int := 0;
begin
  if not exists (select 1 from public.prospect_location where id = 'a936af11-2252-4a0e-8743-ad86dff6ce81') then
    raise notice 'frescor vcp 3 lotes: banco sem o acervo de 04/12/2026, nada a revisar';
    return;
  end if;
  -- trava de reaplicacao: se as 3 fichas ja estao em 04/12/2026, a migration ja rodou
  if (select count(*) from public.prospect_location
       where id in ('a936af11-2252-4a0e-8743-ad86dff6ce81','9956c47d-9ce8-4661-a88f-0e7b6caa087a','bb6cf75c-dea8-4da6-905d-ad4ca504df3f')
         and researched_at = date '2026-12-04') = 3 then
    raise notice 'frescor vcp 3 lotes: ja aplicado, nada a fazer';
    return;
  end if;

  update public.prospect_location
     set researched_at = date '2026-12-04',
         research_source = 'Sem tarifa publica. Reconferido em 04/12/2026: o lote nao tem site proprio nem tabela em canal oficial, e cota por telefone ou WhatsApp. Nao copiar valor de agregador.'
   where id in ('a936af11-2252-4a0e-8743-ad86dff6ce81',  -- Aero Viracopos
                '9956c47d-9ce8-4661-a88f-0e7b6caa087a',  -- Portico
                'bb6cf75c-dea8-4da6-905d-ad4ca504df3f')  -- Eco22
     and researched_at = date '2026-09-22'
     and researched_daily_brl is null and researched_weekly_brl is null
     and researched_biweekly_brl is null and researched_monthly_brl is null;
  get diagnostics n = row_count;
  if n <> 3 then raise exception 'frescor vcp 3 lotes: prospect_location casou % de 3 linhas', n; end if;
  total := total + n;

  update public.blog_post
     set body_md = replace(body_md, 'Sem tabela aberta, 8/9/2026', 'Sem tabela aberta, 04/12/2026')
   where id = '51156d76-1438-4716-beb0-d9c148803d15'           -- garageinn-viracopos
     and md5(body_md) = 'f0bb177439046da9a64ad49f5dedee60';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'frescor vcp 3 lotes: blog_post garageinn-viracopos mudou desde a leitura de 04/12/2026'; end if;
  total := total + n;

  update public.blog_post
     set body_md = replace(body_md, 'Sem tabela aberta, 8/9/2026', 'Sem tabela aberta, 04/12/2026')
   where id = 'db5353cc-ccdf-4cf9-81c1-c6170d7eaf4a'           -- virapark-viracopos
     and md5(body_md) = '5a9f41b25328d2808a3006ca388a6486';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'frescor vcp 3 lotes: blog_post virapark-viracopos mudou desde a leitura de 04/12/2026'; end if;
  total := total + n;

  if total <> 5 then raise exception 'frescor vcp 3 lotes: esperado 5 linhas, foram %', total; end if;
  raise notice 'frescor vcp 3 lotes: % linhas', total;
end $$;

-- Leitura de volta (rodar depois de aplicar):
-- select name, researched_at, research_source from prospect_location
--  where id in ('a936af11-2252-4a0e-8743-ad86dff6ce81','9956c47d-9ce8-4661-a88f-0e7b6caa087a','bb6cf75c-dea8-4da6-905d-ad4ca504df3f');
-- select slug, md5(body_md), position('8/9/2026' in body_md) from blog_post
--  where id in ('51156d76-1438-4716-beb0-d9c148803d15','db5353cc-ccdf-4cf9-81c1-c6170d7eaf4a');
-- select public.site_rebuild_health();
