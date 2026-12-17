-- A regra "Site do Pare Seguro" passa a parcelar com juros do cliente desde a 2ª parcela (17/12/2026).
--
-- A regra herdava o padrão da plataforma (até 12x, 3x sem juros) e a taxa do gateway é por conta do
-- parceiro. De 07/11 a 17/12, 232 das 385 vendas no cartão vindas do site deles foram parceladas, e
-- na reunião de 16/12 o parceiro reclamou da taxa maior do parcelado. Decisão do Kallef em
-- 17/12/2026: o cliente continua podendo parcelar em até 12x, mas sem juros só à vista; da 2ª parcela
-- em diante o juros é do cliente, pela taxa da plataforma. Vale para reserva nova: o par fica
-- congelado na reserva com o resto do pacote. Ver docs/specs/comissao-por-origem.md.

update public.commission_rule r
   set installments_max = 12,
       installments_interest_free = 1
  from public.company c
 where c.id = r.company_id
   and c.name = 'Pare Seguro'
   and r.name = 'Site do Pare Seguro'
   and r.deleted_at is null
   and r.installments_max is null
   and r.installments_interest_free is null;
