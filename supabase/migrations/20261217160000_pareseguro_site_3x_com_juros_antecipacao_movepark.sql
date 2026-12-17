-- A regra "Site do Pare Seguro" passa a parcelar em até 3x, com juros do cliente desde a 2ª parcela,
-- e a antecipação do parcelado fica por conta da Movepark (17/12/2026).
--
-- Com a migration 20261217150000 o cliente dessa origem paga juros desde a 2ª parcela. Esse juros
-- cai na perna da Movepark, e a antecipação seguia descontada do parceiro: quem recebia o juros não
-- era quem pagava o custo de adiantar (MP-DC0953, 12x: R$ 46,04 de juros na Movepark e R$ 30,28 de
-- antecipação estimada no parceiro). Decisão do Kallef em 17/12/2026: o juros do cliente banca a
-- antecipação e o estacionamento recebe a perna dele sem esse desconto. O teto cai para 3x porque até
-- aí o juros cobre o custo com folga; em prazo longo ele fica no limite. Vale para reserva nova.
-- Ver docs/specs/comissao-por-origem.md.

update public.commission_rule r
   set installments_max = 3,
       installments_interest_free = 1,
       anticipation_fee_payer = 'movepark'
  from public.company c
 where c.id = r.company_id
   and c.name = 'Pare Seguro'
   and r.name = 'Site do Pare Seguro'
   and r.deleted_at is null
   and r.installments_max = 12
   and r.installments_interest_free = 1
   and r.anticipation_fee_payer is null;
