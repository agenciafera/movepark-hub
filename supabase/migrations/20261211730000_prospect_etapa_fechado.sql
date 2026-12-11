-- A etapa `ganho` passa a se chamar "Fechado" na tela (pedido de 11/12/2026: é a palavra que o
-- time comercial usa). O valor do enum continua `ganho`; só muda o rótulo, que também é o texto do
-- apontamento automático de troca de etapa ("Etapa: X → Fechado"), então a função muda junto com
-- a tela para os dois falarem a mesma língua.

create or replace function public.prospect_status_label(p_status public.prospect_status)
returns text
language sql
immutable
set search_path to 'public', 'pg_temp'
as $$
  select case p_status::text
    when 'novo' then 'Novo'
    when 'primeiro_contato' then 'Primeiro contato'
    when 'reuniao' then 'Reunião ou visita'
    when 'proposta_enviada' then 'Proposta enviada'
    when 'em_negociacao' then 'Em negociação'
    when 'ganho' then 'Fechado'
    when 'perdido' then 'Perdido'
    else p_status::text
  end
$$;
