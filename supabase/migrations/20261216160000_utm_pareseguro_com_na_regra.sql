-- A regra "Site do Pare Seguro" passa a reconhecer também `utm_source=pareseguro.com` (16/12/2026).
--
-- O site da Pare Seguro manda `pareseguro.com / referral` nos CTAs de reserva desde 27/11/2026, e a
-- regra só tinha `pareseguro` nos UTMs. Esse clique casava só pelo Referer, que nem sempre vem: 4
-- reservas entre 28/11 e 07/12 chegaram sem ele e caíram no padrão do Hub (20% em vez de 12%).
-- Decisão do Kallef em 16/12/2026. A regra sempre aceitou vários UTMs; o trigger
-- `commission_rule_normalize` ordena e tira repetido. Ver docs/specs/comissao-por-origem.md.

update public.commission_rule r
   set utm_sources = array(select distinct u from unnest(r.utm_sources || array['pareseguro.com']) u order by u)
  from public.company c
 where c.id = r.company_id
   and c.name = 'Pare Seguro'
   and r.name = 'Site do Pare Seguro'
   and r.deleted_at is null
   and not ('pareseguro.com' = any(r.utm_sources));
