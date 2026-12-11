import { describe, expect, it } from "vitest";
import { bookingParkingAmount, buildMoneyBreakdown, mainPayment, partnerMoneyView, partnerSeesBooking, type MoneyPaymentLike } from "./bookingMoney.logic";

const split = [
  { role: "partner", amount: 1440, liable: false, chargeProcessingFee: true },
  { role: "movepark", amount: 1650, liable: true, chargeProcessingFee: false },
];
const pay = (over: Partial<MoneyPaymentLike> = {}): MoneyPaymentLike => ({
  status: "paid", method: "card", amount: 30.9, installments: 1, split, split_sent_to_gateway: true,
  debt_recovered_cents: 0, gateway_fee_cents: 117, partner_release_at: "2026-10-20T03:00:00Z",
  refunded_amount: null, refund_absorbed_by_master: false, refund_partner_cents: 0, created_at: "2026-09-18T17:36:40Z", ...over,
});
const breakdown = {
  days: 1,
  total: 30.9,
  line_items: [
    { kind: "parking", name: "uncovered", quantity: 1, subtotal: 18 },
    { kind: "fare", name: "Flex", tier: "flex", quantity: 1, subtotal: 12.9 },
  ],
};

describe("buildMoneyBreakdown", () => {
  it("MP-7E2482: diária + plano, parceiro líquido da taxa, Movepark com comissão e plano", () => {
    const m = buildMoneyBreakdown(breakdown, 30.9, pay());
    expect(m.customer.lines).toEqual([
      { kind: "parking", label: "Estacionamento (diária)", cents: 1800 },
      { kind: "fare", label: "Plano Flex", cents: 1290 },
    ]);
    expect(m.customer.chargedCents).toBe(3090);
    expect(m.split?.partner).toEqual({
      grossCents: 1440, debtRecoveredCents: 0, feeCents: 117, compCents: 0, anticipationCents: 0, anticipationExpected: false,
      creditCents: 0, netCents: 1323, releaseAt: "2026-10-20T03:00:00Z", withdrawAt: null,
    });
    expect(m.split?.feePayer).toBe("partner");
    expect(m.split?.movepark).toMatchObject({ commissionCents: 360, fareCents: 1290, feeCents: 0, netCents: 1650 });
    expect(m.refund).toBeNull();
  });

  it("abatimento de dívida sai da perna do parceiro e entra na Movepark (MP-62A79F)", () => {
    const pix = pay({ method: "pix", amount: 18, gateway_fee_cents: 18, debt_recovered_cents: 1422, split: [{ role: "partner", amount: 1440, chargeProcessingFee: true }, { role: "movepark", amount: 360 }] });
    const m = buildMoneyBreakdown({ days: 1, total: 18, line_items: [{ kind: "parking", subtotal: 18 }] }, 18, pix);
    expect(m.split?.partner.netCents).toBe(0);
    expect(m.split?.movepark).toMatchObject({ commissionCents: 360, debtRecoveredCents: 1422, netCents: 1782 });
  });

  it("custódia: tudo na Movepark, parceiro a repassar, taxa da Movepark (MP-6CFA4B)", () => {
    const m = buildMoneyBreakdown(breakdown, 30.9, pay({ split_sent_to_gateway: false }));
    expect(m.split?.custody).toBe(true);
    expect(m.split?.partner).toMatchObject({ grossCents: 1440, feeCents: 0, netCents: 1440 });
    expect(m.split?.movepark.feeCents).toBe(117);
  });

  it("cupom, juros, taxa pendente e estorno pago pela Movepark virando dívida líquida", () => {
    const m = buildMoneyBreakdown(
      { days: 2, total: 30, coupon: { code: "BEMVINDO" }, line_items: [{ kind: "parking", quantity: 2, subtotal: 36 }] },
      30,
      pay({ amount: 33, installments: 3, gateway_fee_cents: null, split: [{ role: "partner", amount: 2400, chargeProcessingFee: true }, { role: "movepark", amount: 900 }], status: "refunded", refunded_amount: 33, refund_absorbed_by_master: true }),
    );
    expect(m.customer.lines).toEqual([
      { kind: "parking", label: "Estacionamento (2 diárias)", cents: 3600 },
      { kind: "discount", label: "Cupom BEMVINDO", cents: -600 },
      { kind: "interest", label: "Juros do parcelamento", cents: 300 },
    ]);
    expect(m.split?.feePending).toBe(true);
    expect(m.split?.movepark.interestCents).toBe(300);
    expect(m.refund).toEqual({ totalCents: 3300, partnerCents: 0, moveparkCents: 3300, debtCents: 2400 });
  });

  it("sem pagamento pago não há divisão; mainPayment prefere o pago ao mais recente recusado", () => {
    expect(buildMoneyBreakdown(breakdown, 30.9, null).split).toBeNull();
    expect(buildMoneyBreakdown(breakdown, 30.9, pay({ status: "failed" })).split).toBeNull();
    const pago = { status: "paid", created_at: "2026-09-18T17:36:00Z" };
    expect(mainPayment([{ status: "failed", created_at: "2026-09-18T17:40:00Z" }, pago])).toBe(pago);
    expect(mainPayment([])).toBeNull();
  });
});

// 22/09/2026: quem paga a taxa e quando a venda libera para saque.
describe("taxa e liberação para saque", () => {
  it("com a Movepark pagando a taxa, feePayer é movepark e o líquido dela desconta a taxa", () => {
    const m = buildMoneyBreakdown(breakdown, 30.9, pay({
      split: [
        { role: "partner", amount: 1440, liable: false, chargeProcessingFee: false },
        { role: "movepark", amount: 1650, liable: true, chargeProcessingFee: true },
      ],
    }));
    expect(m.split?.feePayer).toBe("movepark");
    expect(m.split?.partner.feeCents).toBe(0);
    expect(m.split?.movepark.feeCents).toBe(117);
    expect(m.split?.movepark.netCents).toBe(1533);
  });
  it("a data de saque é o pagamento mais o prazo da empresa, e existe antes de o gateway informar o recebível", () => {
    const m = buildMoneyBreakdown(breakdown, 30.9, pay({ paid_at: "2026-09-22T12:22:06Z", partner_release_at: null, gateway_fee_cents: null }), 30);
    expect(m.split?.partner.withdrawAt).toBe("2026-10-22T12:22:06.000Z");
    expect(m.split?.partner.releaseAt).toBeNull();
    expect(m.split?.feePending).toBe(true);
  });
  it("sem o prazo da empresa a data de saque fica vazia em vez de inventada", () => {
    expect(buildMoneyBreakdown(breakdown, 30.9, pay({ paid_at: "2026-09-22T12:22:06Z" })).split?.partner.withdrawAt).toBeNull();
  });
});

// Antecipação do cartão do parceiro (E0.3.14): a Movepark cede no split a estimativa da taxa
// (`anticipation_comp_cents`), a Pagar.me antecipa por volta do D+29 e a releitura grava a taxa real
// de cada perna. A divisão gravada (`split`) é a normal, sem a cessão. Números inventados.
describe("antecipação do cartão (E0.3.14)", () => {
  const parceiroPagaTaxa = [
    { role: "partner", amount: 8800, liable: false, chargeProcessingFee: true },
    { role: "movepark", amount: 1200, liable: true, chargeProcessingFee: false },
  ];
  const venda = { days: 1, total: 100, line_items: [{ kind: "parking", quantity: 1, subtotal: 100 }] };
  const cartao = (over: Partial<MoneyPaymentLike>) =>
    pay({ amount: 100, installments: 3, split: parceiroPagaTaxa, gateway_fee_cents: 400, ...over });

  it("antes da antecipação: a cessão já saiu da Movepark e cobre a taxa prevista do parceiro", () => {
    const m = buildMoneyBreakdown(venda, 100, cartao({ anticipation_comp_cents: 300 }));
    expect(m.split?.partner).toMatchObject({ feeCents: 400, compCents: 300, anticipationCents: 300, anticipationExpected: true, netCents: 8400 });
    expect(m.split?.movepark).toMatchObject({ compCents: 300, feeCents: 0, netCents: 900 });
  });

  it("depois da releitura com folga: a sobra fica com o parceiro e a antecipação da Movepark sai dela", () => {
    const m = buildMoneyBreakdown(venda, 100, cartao({
      anticipation_comp_cents: 300, anticipation_fee_partner_cents: 250, anticipation_fee_movepark_cents: 20, gateway_fee_cents: 670,
    }));
    expect(m.split?.partner).toMatchObject({ feeCents: 400, anticipationCents: 250, anticipationExpected: false, netCents: 8450 });
    expect(m.split?.movepark).toMatchObject({ feeCents: 20, netCents: 880 });
    expect((m.split?.partner.netCents ?? 0) + (m.split?.movepark.netCents ?? 0)).toBe(10000 - 670);
  });

  it("depois da releitura sem folga: a falta volta ao parceiro como crédito, pago pela Movepark", () => {
    const m = buildMoneyBreakdown(venda, 100, cartao({
      anticipation_comp_cents: 300, anticipation_fee_partner_cents: 350, anticipation_fee_movepark_cents: 20,
      anticipation_credit_cents: 50, gateway_fee_cents: 770,
    }));
    expect(m.split?.partner).toMatchObject({ creditCents: 50, netCents: 8400 });
    expect(m.split?.movepark).toMatchObject({ creditCents: 50, netCents: 830 });
  });

  it("venda anterior à cessão: a taxa do parceiro volta inteira como crédito e a conta não muda", () => {
    const m = buildMoneyBreakdown(venda, 100, cartao({
      split: [
        { role: "partner", amount: 8800, liable: false, chargeProcessingFee: false },
        { role: "movepark", amount: 1200, liable: true, chargeProcessingFee: true },
      ],
      anticipation_fee_partner_cents: 500, anticipation_fee_movepark_cents: 30, anticipation_credit_cents: 500, gateway_fee_cents: 930,
    }));
    expect(m.split?.partner.netCents).toBe(8800);
    expect(m.split?.movepark.netCents).toBe(1200 - 930);
  });

  it("estacionamento pagando a antecipação: a prevista sai da parte dele desde a venda", () => {
    const m = buildMoneyBreakdown(venda, 100, cartao({ anticipation_estimate_cents: 250 }));
    expect(m.split?.partner).toMatchObject({ compCents: 0, anticipationCents: 250, anticipationExpected: true, netCents: 8150 });
    expect(m.split?.movepark.netCents).toBe(1200);
    const v = partnerMoneyView(m);
    expect(v.anticipationCents).toBe(-250);
    expect(v.parkingCents - v.discountCents - v.commissionCents - v.debtRecoveredCents - v.feeCents + v.anticipationCents).toBe(v.netCents);
  });

  it("à vista não tem antecipação: a cessão antiga fica com o estacionamento como sobra", () => {
    const m = buildMoneyBreakdown(venda, 100, cartao({ installments: 1, anticipation_comp_cents: 107 }));
    expect(m.split?.partner).toMatchObject({ compCents: 107, anticipationCents: 0, anticipationExpected: false, netCents: 8800 + 107 - 400 });
    expect(m.split?.movepark.netCents).toBe(1200 - 107);
  });

  it("a conta do parceiro mostra o acerto da antecipação e fecha no líquido", () => {
    const v = partnerMoneyView(buildMoneyBreakdown(venda, 100, cartao({
      anticipation_comp_cents: 300, anticipation_fee_partner_cents: 250, anticipation_fee_movepark_cents: 20, gateway_fee_cents: 670,
    })));
    expect(v).toMatchObject({ feeCents: 400, anticipationCents: 50, netCents: 8450 });
    expect(v.parkingCents - v.discountCents - v.commissionCents - v.debtRecoveredCents - v.feeCents + v.anticipationCents).toBe(v.netCents);
  });
});

// A taxa que sai do parceiro é só a da perna dele (11/12/2026). `gateway_fee_cents` é o custo da
// cobrança inteira depois da releitura; o MP-D1A204 (Pare Seguro) tem 809 = 788 de MDR na perna do
// parceiro + 18 de antecipação dele + 3 de antecipação da Movepark. O banco desconta a mesma coisa
// (`payment_partner_fee_cents`, migration 20261211660000).
describe("taxa só da perna do parceiro (MP-D1A204)", () => {
  const d1a204 = (over: Partial<MoneyPaymentLike> = {}) =>
    pay({
      amount: 207.9, installments: 1, gateway_fee_cents: 809,
      split: [
        { role: "partner", amount: 18295, liable: false, chargeProcessingFee: true },
        { role: "movepark", amount: 2495, liable: true, chargeProcessingFee: false },
      ],
      anticipation_fee_partner_cents: 18, anticipation_fee_movepark_cents: 3, anticipation_credit_cents: 18,
      ...over,
    });
  const venda = { days: 2, total: 207.9, line_items: [{ kind: "parking", quantity: 2, subtotal: 207.9 }] };

  it("a antecipação da Movepark nunca entra na taxa do parceiro", () => {
    const m = buildMoneyBreakdown(venda, 207.9, d1a204());
    expect(m.split?.partner).toMatchObject({ feeCents: 788, anticipationCents: 18, creditCents: 18, netCents: 17507 });
    expect(m.split?.movepark.feeCents).toBe(3);
  });

  it("estorno pago pela Movepark: a dívida desconta a taxa da perna dele, sem a antecipação da Movepark", () => {
    const estorno = { status: "refunded", refunded_amount: 207.9, refund_absorbed_by_master: true };
    // Antecipação paga pela Movepark (pagador nulo): ela volta como crédito, então não sai da dívida.
    expect(buildMoneyBreakdown(venda, 207.9, d1a204(estorno)).refund?.debtCents).toBe(18295 - 788);
    // Paga pelo parceiro: sai a antecipação dele (18), nunca os 3 da Movepark.
    expect(
      buildMoneyBreakdown(venda, 207.9, d1a204({ ...estorno, anticipation_payer: "partner" })).refund?.debtCents,
    ).toBe(18295 - 788 - 18);
  });
});

describe("partnerMoneyView (a conta do parceiro, 08/10/2026)", () => {
  it("MP-14982A: 4 diárias R$ 111,60 menos 20% dá R$ 89,28; plano Superflex vira taxa da plataforma", () => {
    const m = buildMoneyBreakdown(
      { days: 4, total: 136.5, line_items: [{ kind: "parking", quantity: 4, subtotal: 111.6 }, { kind: "fare", tier: "superflex", subtotal: 24.9 }] },
      136.5,
      pay({ method: "pix", amount: 136.5, gateway_fee_cents: 0, split: [{ role: "partner", amount: 8928 }, { role: "movepark", amount: 4722 }] }),
    );
    const v = partnerMoneyView(m);
    expect(v).toMatchObject({ parkingCents: 11160, discountCents: 0, commissionCents: 2232, netCents: 8928, platformCents: 2490, chargedCents: 13650 });
    // A conta fecha: diárias - cupom - comissão - dívida - taxa = recebe.
    expect(v.parkingCents - v.discountCents - v.commissionCents - v.debtRecoveredCents - v.feeCents).toBe(v.netCents);
  });

  it("taxa do gateway por conta do parceiro entra na conta e fecha no líquido", () => {
    const v = partnerMoneyView(buildMoneyBreakdown(breakdown, 30.9, pay()));
    expect(v).toMatchObject({ parkingCents: 1800, commissionCents: 360, feeCents: 117, netCents: 1323, platformCents: 1290 });
    expect(v.parkingCents - v.commissionCents - v.feeCents).toBe(v.netCents);
  });

  it("cupom pago pela Movepark não aparece na conta do parceiro; pago por ele, aparece", () => {
    const comCupom = { days: 1, total: 25.9, coupon: { code: "AZUL" }, line_items: breakdown.line_items };
    const movepark = partnerMoneyView(buildMoneyBreakdown(comCupom, 25.9, pay({ amount: 25.9, gateway_fee_cents: 0 })));
    expect(movepark).toMatchObject({ discountCents: 0, commissionCents: 360, netCents: 1440, platformCents: 1290 });
    const parceiro = partnerMoneyView(
      buildMoneyBreakdown(comCupom, 25.9, pay({ amount: 25.9, gateway_fee_cents: 0, split: [{ role: "partner", amount: 1040 }, { role: "movepark", amount: 1550 }] })),
    );
    expect(parceiro).toMatchObject({ discountCents: 500, commissionCents: 260, netCents: 1040 });
  });

  it("sem pagamento: diárias aparecem, líquido ainda não existe", () => {
    const v = partnerMoneyView(buildMoneyBreakdown(breakdown, 30.9, null));
    expect(v).toMatchObject({ parkingCents: 1800, commissionCents: 0, netCents: null, platformCents: 1290, chargedCents: 3090 });
  });
});

describe("lista e relatório do parceiro (08/10/2026)", () => {
  it("valor das diárias tira o plano; sem detalhamento usa o total", () => {
    expect(bookingParkingAmount(breakdown, 30.9)).toBe(18);
    expect(bookingParkingAmount({ line_items: [{ kind: "parking", subtotal: 111.6 }, { kind: "addon", subtotal: 20 }, { kind: "fare", subtotal: 24.9 }] }, 156.5)).toBe(131.6);
    expect(bookingParkingAmount(null, 42)).toBe(42);
  });

  it("parceiro vê só o que virou venda", () => {
    expect(partnerSeesBooking({ status: "confirmed" })).toBe(true);
    expect(partnerSeesBooking({ status: "no_show" })).toBe(true);
    expect(partnerSeesBooking({ status: "expired", payments: [] })).toBe(false);
    expect(partnerSeesBooking({ status: "pending", payments: [{ status: "failed" }] })).toBe(false);
    expect(partnerSeesBooking({ status: "cancelled", payments: [{ status: "failed" }] })).toBe(false);
    expect(partnerSeesBooking({ status: "cancelled", payments: [{ status: "refunded" }] })).toBe(true);
  });
});
