import { assertEquals } from "jsr:@std/assert";
import {
  refundedAmountFromPartial,
  decidePaymentStatus,
  isProductionKey,
  type MatchedPayment,
  cardEventAction,
  parseCardEvent,
  parseRecipientEvent,
  parseTransferEvent,
  parseWebhookEvent,
  resolvePayment,
  timingSafeEqual,
  transferStatusToWithdrawalStatus,
  verifyBasicAuth,
  webhookIntentFromType,
} from "./logic.ts";

Deno.test("webhookIntentFromType: decide a ação pelo TIPO do evento (não pelo data.status)", () => {
  // Estorno total — o caso PIX que hoje falha: o evento é charge.refunded mas data.status vem "paid".
  assertEquals(webhookIntentFromType("charge.refunded"), "refund");
  assertEquals(webhookIntentFromType("order.refunded"), "refund");
  // Estorno parcial — nome REAL da Pagar.me é `partial_canceled` (partially_refunded é defensivo)
  assertEquals(webhookIntentFromType("charge.partial_canceled"), "partial_refund");
  assertEquals(webhookIntentFromType("charge.partially_refunded"), "partial_refund");
  // Cancelamento (hoje não tratado → booking ficava confirmado)
  assertEquals(webhookIntentFromType("charge.canceled"), "cancel");
  assertEquals(webhookIntentFromType("charge.cancelled"), "cancel");
  assertEquals(webhookIntentFromType("order.canceled"), "cancel");
  // Pagamento
  assertEquals(webhookIntentFromType("charge.paid"), "paid");
  assertEquals(webhookIntentFromType("order.paid"), "paid");
  // Desconhecido → null (cai no mapeamento genérico por status)
  assertEquals(webhookIntentFromType("charge.updated"), null);
  assertEquals(webhookIntentFromType("order.created"), null);
  assertEquals(webhookIntentFromType(""), null);
});

Deno.test("parseRecipientEvent: extrai id e status do recipient.updated", () => {
  const ev = parseRecipientEvent({
    id: "hook_1",
    type: "recipient.updated",
    data: { id: "rp_abc", status: "active", kyc_details: { status: "approved" } },
  });
  assertEquals(ev, { type: "recipient.updated", recipientId: "rp_abc", rawStatus: "active" });
});

Deno.test("parseRecipientEvent: payload vazio → nulos", () => {
  assertEquals(parseRecipientEvent({}), { type: "", recipientId: null, rawStatus: null });
  assertEquals(parseRecipientEvent(null), { type: "", recipientId: null, rawStatus: null });
});

// Regressão: a checagem antiga era `startsWith("sk_live_")`, prefixo que a Core v5 não usa. Com a
// chave viva real (`sk_<hash>`) o webhook caía em "staging" e aceitava POST sem Basic auth.
Deno.test("isProductionKey: só a chave de teste (sk_test_) não é produção", () => {
  assertEquals(isProductionKey("sk_873989d0838e49699b2a4bbfbf64e1be"), true);
  assertEquals(isProductionKey("sk_live_abc123"), true);
  assertEquals(isProductionKey("sk_test_abc123"), false);
  assertEquals(isProductionKey("  sk_test_abc123  "), false);
  assertEquals(isProductionKey(""), false);
  assertEquals(isProductionKey(undefined), false);
  assertEquals(isProductionKey(null), false);
});

Deno.test("verifyBasicAuth: sem credencial configurada → aceita só fora de produção", () => {
  assertEquals(verifyBasicAuth(null, undefined), true); // required=false (default/staging)
  assertEquals(verifyBasicAuth(null, ""), true);
  assertEquals(verifyBasicAuth(null, undefined, true), false); // produção fail-closed
  assertEquals(verifyBasicAuth(null, "", true), false);
});

Deno.test("verifyBasicAuth: valida o header contra user:pass", () => {
  const expected = "hook:s3cret";
  const header = "Basic " + btoa(expected);
  assertEquals(verifyBasicAuth(header, expected), true);
  assertEquals(verifyBasicAuth(header, expected, true), true); // credencial presente → ok em produção
  assertEquals(verifyBasicAuth("Basic " + btoa("hook:wrong"), expected), false);
  assertEquals(verifyBasicAuth(null, expected), false);
  assertEquals(verifyBasicAuth("Bearer x", expected), false);
});

Deno.test("timingSafeEqual: igual/diferente, inclusive comprimentos distintos", () => {
  assertEquals(timingSafeEqual("abc", "abc"), true);
  assertEquals(timingSafeEqual("abc", "abd"), false);
  assertEquals(timingSafeEqual("abc", "abcd"), false);
  assertEquals(timingSafeEqual("", ""), true);
});

// ── C-12 · Pagamento pago não volta pra pendente ────────────────────────────
// Roteiro: docs/testes/roteiro-consumidor-reserva.md (C-12).

const PAID_AT = "2026-07-20T10:00:00.000Z";

Deno.test("decidePaymentStatus: evento sem intent sobre payment terminal → noop (não rebaixa)", () => {
  for (const current of ["paid", "refunded", "cancelled"]) {
    assertEquals(
      decidePaymentStatus({
        intent: null,
        currentStatus: current,
        paidAt: current === "cancelled" ? null : PAID_AT,
        rawStatus: "waiting_payment",
        eventType: "charge.updated",
      }),
      { action: "noop", reason: "benign_event_on_terminal_payment" },
    );
  }
});

Deno.test("decidePaymentStatus: payment ainda pendente segue o status do evento", () => {
  assertEquals(
    decidePaymentStatus({
      intent: null,
      currentStatus: "pending",
      paidAt: null,
      rawStatus: "waiting_payment",
      eventType: "charge.updated",
    }),
    { action: "update", chargeStatus: "pending", paymentStatus: "pending" },
  );
  assertEquals(
    decidePaymentStatus({
      intent: "paid",
      currentStatus: "pending",
      paidAt: null,
      rawStatus: "paid",
      eventType: "charge.paid",
    }),
    { action: "update", chargeStatus: "paid", paymentStatus: "paid" },
  );
});

Deno.test("decidePaymentStatus: estorno de um pagamento pago continua passando", () => {
  // O estorno é a ÚNICA saída legítima de um pagamento liquidado. A guarda do C-12 não pode
  // bloquear este caminho, senão o estorno de PIX para de refletir no payment.
  assertEquals(
    decidePaymentStatus({
      intent: "refund",
      currentStatus: "paid",
      paidAt: PAID_AT,
      rawStatus: "paid", // a Pagar.me manda `charge.refunded` com data.status "paid"
      eventType: "charge.refunded",
    }),
    { action: "update", chargeStatus: "refunded", paymentStatus: "refunded" },
  );
});

/**
 * ACEITE da tarefa https://app.clickup.com/t/86ajmwb4u (C-12).
 *
 * Este teste FALHA hoje, e é exatamente esse o ponto: o comportamento correto ainda não existe.
 * A guarda atual (`decidePaymentStatus`, ramo `intent === null`) só protege eventos benignos. Um
 * evento COM intent definida atravessa a guarda e rebaixa um pagamento já liquidado. Com o payment
 * de volta em pendente/cancelado, o job de expiração cancela a reserva de quem já pagou. Em
 * produção havia 5 pagamentos com `paid_at` preenchido e `status <> 'paid'` (MP-449353, MP-DB1549,
 * MP-ABB52D, MP-699CF0, MP-81E138), 4 deles com a reserva cancelada e sem estorno.
 *
 * Desmarque o `ignore` no mesmo commit do fix. O fix precisa recusar qualquer transição que saia de
 * 'paid' para algo que não seja estorno, olhando `currentStatus` (e `paidAt` como reforço, já que
 * `paid_at` só é escrito pelo webhook na liquidação).
 */
Deno.test({
  name: "C-12: pagamento pago não é rebaixado por evento posterior com intent definida",
  fn: () => {
    // Cancelamento da ordem chegando depois da liquidação: o payment continua pago.
    assertEquals(
      decidePaymentStatus({
        intent: "cancel",
        currentStatus: "paid",
        paidAt: PAID_AT,
        rawStatus: "canceled",
        eventType: "charge.canceled",
      }),
      { action: "noop", reason: "downgrade_blocked" },
    );
    // Mesma proteção quando o status cru do evento mapeia para pendente/falho.
    for (const raw of ["waiting_payment", "pending", "processing", "with_error", "failed"]) {
      assertEquals(
        decidePaymentStatus({
          intent: "cancel",
          currentStatus: "paid",
          paidAt: PAID_AT,
          rawStatus: raw,
          eventType: "charge.canceled",
        }),
        { action: "noop", reason: "downgrade_blocked" },
        `evento com data.status "${raw}" não pode rebaixar um pagamento liquidado`,
      );
    }
  },
});

Deno.test("parseWebhookEvent: order.paid → orderId = data.id", () => {
  const ev = parseWebhookEvent({
    id: "hook_1",
    type: "order.paid",
    data: { id: "or_1", status: "paid", code: "MP-ABC", metadata: { booking_id: "b1" } },
  });
  assertEquals(ev.eventId, "hook_1");
  assertEquals(ev.type, "order.paid");
  assertEquals(ev.orderId, "or_1");
  assertEquals(ev.bookingId, "b1");
  assertEquals(ev.bookingCode, "MP-ABC");
  assertEquals(ev.rawStatus, "paid");
});

Deno.test("parseWebhookEvent: charge.paid → orderId = data.order_id", () => {
  const ev = parseWebhookEvent({
    id: "hook_2",
    type: "charge.paid",
    data: { id: "ch_1", order_id: "or_9", status: "paid" },
  });
  assertEquals(ev.orderId, "or_9");
});

Deno.test("parseTransferEvent: extrai transfer/recipient/amount/fee/status", () => {
  const tr = parseTransferEvent({
    id: "hook_t1",
    type: "transfer.paid",
    data: { id: "tr_1", recipient_id: "rp_a", amount: 8500, fee: 367, status: "paid" },
  });
  assertEquals(tr.type, "transfer.paid");
  assertEquals(tr.transferId, "tr_1");
  assertEquals(tr.recipientId, "rp_a");
  assertEquals(tr.amountCents, 8500);
  assertEquals(tr.feeCents, 367);
  assertEquals(tr.rawStatus, "paid");
});

Deno.test("parseTransferEvent: recipient aninhado e payload malformado", () => {
  assertEquals(
    parseTransferEvent({ type: "transfer.created", data: { id: "tr_2", recipient: { id: "rp_b" } } }).recipientId,
    "rp_b",
  );
  const empty = parseTransferEvent(null);
  assertEquals(empty.transferId, null);
  assertEquals(empty.recipientId, null);
  assertEquals(empty.amountCents, null);
});

Deno.test("transferStatusToWithdrawalStatus: mapeia os status crus", () => {
  assertEquals(transferStatusToWithdrawalStatus("paid"), "paid");
  assertEquals(transferStatusToWithdrawalStatus("transferred"), "paid");
  assertEquals(transferStatusToWithdrawalStatus("failed"), "failed");
  assertEquals(transferStatusToWithdrawalStatus("processing"), "processing");
  assertEquals(transferStatusToWithdrawalStatus("created"), "created");
  assertEquals(transferStatusToWithdrawalStatus(null), "created");
});

// ── Resolução do payment (86ajnet8w) ────────────────────────────────────────

Deno.test("parseWebhookEvent: charge.* traz orderId (order_id) e chargeId (data.id)", () => {
  const ev = parseWebhookEvent({
    id: "ev_1",
    type: "charge.paid",
    data: { id: "ch_ABC", order_id: "or_XYZ", status: "paid" },
  });
  assertEquals(ev.orderId, "or_XYZ");
  assertEquals(ev.chargeId, "ch_ABC");
});

Deno.test("parseWebhookEvent: order.* traz orderId (data.id) e chargeId da 1ª charge", () => {
  const ev = parseWebhookEvent({
    id: "ev_2",
    type: "order.paid",
    data: { id: "or_XYZ", charges: [{ id: "ch_ABC" }], status: "paid" },
  });
  assertEquals(ev.orderId, "or_XYZ");
  assertEquals(ev.chargeId, "ch_ABC");
});

function fakePayment(id: string, kind: string): MatchedPayment {
  return {
    id,
    booking_id: "bk_1",
    kind,
    fare_target_tier: null,
    date_change_check_in_at: null,
    date_change_check_out_at: null,
    status: "pending",
    paid_at: null,
  };
}

Deno.test("resolvePayment: casa pela ordem (provider_payment_id)", async () => {
  const p = fakePayment("pay_booking", "booking");
  const calls: string[] = [];
  const got = await resolvePayment(
    { orderId: "or_1", chargeId: "ch_1" },
    {
      byOrderId: (o) => {
        calls.push(`order:${o}`);
        return Promise.resolve(o === "or_1" ? p : null);
      },
      byChargeId: (c) => {
        calls.push(`charge:${c}`);
        return Promise.resolve(null);
      },
    },
  );
  assertEquals(got, p);
  // achou pela ordem → nem consulta o charge
  assertEquals(calls, ["order:or_1"]);
});

Deno.test("resolvePayment: ordem não casa → desempata pelo charge (nunca por recência)", async () => {
  // Cenário do C-16: reserva com duas cobranças. O evento é da cobrança do UPGRADE, cuja ordem não
  // bateu no match primário; o charge id é único e aponta pro payment certo, não pro mais recente.
  const upgrade = fakePayment("pay_upgrade", "fare_upgrade");
  const got = await resolvePayment(
    { orderId: "or_desconhecida", chargeId: "ch_upgrade" },
    {
      byOrderId: () => Promise.resolve(null),
      byChargeId: (c) => Promise.resolve(c === "ch_upgrade" ? upgrade : null),
    },
  );
  assertEquals(got, upgrade);
});

Deno.test("resolvePayment: sem match por ordem nem charge → null (não aplica no errado)", async () => {
  const got = await resolvePayment(
    { orderId: "or_nao_existe", chargeId: "ch_nao_existe" },
    {
      byOrderId: () => Promise.resolve(null),
      byChargeId: () => Promise.resolve(null),
    },
  );
  // O ponto da tarefa: melhor não achar do que aplicar na cobrança mais recente do booking.
  assertEquals(got, null);
});

Deno.test("resolvePayment: sem identificadores → null sem consultar nada", async () => {
  let consultou = false;
  const got = await resolvePayment(
    { orderId: null, chargeId: null },
    {
      byOrderId: () => {
        consultou = true;
        return Promise.resolve(fakePayment("x", "booking"));
      },
      byChargeId: () => {
        consultou = true;
        return Promise.resolve(fakePayment("x", "booking"));
      },
    },
  );
  assertEquals(got, null);
  assertEquals(consultou, false);
});

// ── Eventos de cartão salvo (card.*) ────────────────────────────────────────
// Chegavam e caíam no vazio: 29 eventos recebidos até 11/09/2026, nenhum tratado. O que dói é o
// `card.deleted`: o cartão morre no gateway e o `payment_method` continua no nosso banco, então o
// cliente escolhe no checkout um cartão que a cobrança vai recusar.

const cardBody = (type: string, card: Record<string, unknown> = {}) => ({
  id: "hook_1",
  type,
  data: {
    id: "card_abc123",
    last_four_digits: "5548",
    first_six_digits: "411111",
    brand: "Mastercard",
    holder_name: "Tony Stark",
    exp_month: 7,
    exp_year: 2030,
    status: "active",
    ...card,
  },
});

Deno.test("parseCardEvent: lê o cartão do payload", () => {
  const c = parseCardEvent(cardBody("card.updated"));
  assertEquals(c.cardId, "card_abc123");
  assertEquals(c.brand, "Mastercard");
  assertEquals(c.last4, "5548");
  assertEquals(c.holderName, "Tony Stark");
  assertEquals(c.expMonth, 7);
  assertEquals(c.expYear, 2030);
});

Deno.test("parseCardEvent: payload capenga não inventa dado", () => {
  const c = parseCardEvent({ id: "hook_2", type: "card.updated", data: { id: "card_x" } });
  assertEquals(c.cardId, "card_x");
  assertEquals(c.brand, null);
  assertEquals(c.last4, null);
  assertEquals(c.expMonth, null);
});

Deno.test("parseCardEvent: sem corpo → cardId null", () => {
  assertEquals(parseCardEvent(null).cardId, null);
  assertEquals(parseCardEvent({ type: "card.updated" }).cardId, null);
});

Deno.test("cardEventAction: deleted apaga, updated atualiza, resto só confirma", () => {
  assertEquals(cardEventAction("card.deleted"), "delete");
  assertEquals(cardEventAction("card.updated"), "update");
  assertEquals(cardEventAction("card.created"), "ignore");
  assertEquals(cardEventAction("card.qualquer_coisa_nova"), "ignore");
});

Deno.test("cardEventAction: capitalização e tipo ausente não escapam", () => {
  assertEquals(cardEventAction("CARD.DELETED"), "delete");
  assertEquals(cardEventAction(null), "ignore");
});

// ── Repasse: o evento carrega o id da nossa linha no metadata ───────────────
// A Edge manda `metadata.payout_transfer_id` no POST /transfers. Se o `transfer.*` chegar antes de
// ela gravar o `external_transfer_id`, casar só pelo id do gateway não acha a linha, e o evento cai
// no ramo do saque. O metadata fecha essa corrida.

Deno.test("parseTransferEvent: lê o payout_transfer_id do metadata", () => {
  const t = parseTransferEvent({
    id: "hook_t1",
    type: "transfer.paid",
    data: { id: 539, amount: 7650, status: "transferred", metadata: { payout_transfer_id: "uuid-1" } },
  });
  assertEquals(t.payoutTransferId, "uuid-1");
});

Deno.test("parseTransferEvent: sem metadata, payoutTransferId é null", () => {
  const t = parseTransferEvent({ id: "hook_t2", type: "transfer.paid", data: { id: 1 } });
  assertEquals(t.payoutTransferId, null);
});

Deno.test("parseTransferEvent: id numérico do gateway vira string", () => {
  const t = parseTransferEvent({ id: "hook_t3", type: "transfer.paid", data: { id: 539328550 } });
  assertEquals(t.transferId, "539328550");
});

// ── chargeback (15/09/2026) ──────────────────────────────────────────────────

Deno.test("charge.chargedback tem intent própria: até então caía no default e era ignorado", () => {
  assertEquals(webhookIntentFromType("charge.chargedback"), "chargeback");
  assertEquals(webhookIntentFromType("order.chargedback"), "chargeback");
});

Deno.test("chargeback sobre pagamento pago vira refunded: é estorno total que ninguém pediu", () => {
  const d = decidePaymentStatus({
    intent: "chargeback",
    currentStatus: "paid",
    paidAt: "2026-09-01T10:00:00Z",
    rawStatus: "chargedback",
    eventType: "charge.chargedback",
  });
  assertEquals(d, { action: "update", chargeStatus: "refunded", paymentStatus: "refunded" });
});

Deno.test("chargeback não é barrado pela guarda de rebaixamento: paid -> refunded é a única saída legítima", () => {
  const d = decidePaymentStatus({
    intent: "chargeback",
    currentStatus: "paid",
    paidAt: "2026-09-01T10:00:00Z",
    rawStatus: "paid",
    eventType: "charge.chargedback",
  });
  assertEquals(d.action, "update");
});

// ── Cobrança que chegou depois do 500 do gateway (26/11/2026, MP-F00991) ──

import { orphanNeedsAlert, paymentMethodFromGateway } from "./logic.ts";

Deno.test("parseWebhookEvent: charge.paid traz valor, meio e a reserva do metadata da order embutida", () => {
  const ev = parseWebhookEvent({
    id: "hook_WV7pZl7hGwsmzmad",
    type: "charge.paid",
    data: {
      id: "ch_lr2Xvwatyu8EAwLx",
      order_id: "or_1",
      amount: 36290,
      status: "paid",
      payment_method: "credit_card",
      order: { id: "or_1", code: "MP-F00991", metadata: { booking_id: "b1", booking_code: "MP-F00991" } },
    },
  });
  assertEquals(ev.chargeId, "ch_lr2Xvwatyu8EAwLx");
  assertEquals(ev.amountCents, 36290);
  assertEquals(ev.paymentMethod, "credit_card");
  assertEquals(ev.bookingId, "b1");
  assertEquals(ev.bookingCode, "MP-F00991");
});

Deno.test("parseWebhookEvent: order.paid lê valor e meio da primeira cobrança quando a order não tem", () => {
  const ev = parseWebhookEvent({
    id: "hook_o",
    type: "order.paid",
    data: { id: "or_2", charges: [{ id: "ch_2", amount: 13740, payment_method: "credit_card" }], metadata: { booking_id: "b2" } },
  });
  assertEquals(ev.amountCents, 13740);
  assertEquals(ev.paymentMethod, "credit_card");
  assertEquals(ev.chargeId, "ch_2");
});

Deno.test("parseWebhookEvent: sem valor no evento, amountCents é null (não zero)", () => {
  const ev = parseWebhookEvent({ id: "h", type: "charge.created", data: { id: "ch_3" } });
  assertEquals(ev.amountCents, null);
  assertEquals(ev.paymentMethod, null);
});

Deno.test("paymentMethodFromGateway e orphanNeedsAlert", () => {
  assertEquals(paymentMethodFromGateway("credit_card"), "card");
  assertEquals(paymentMethodFromGateway("pix"), "pix");
  assertEquals(paymentMethodFromGateway("boleto"), null);
  assertEquals(paymentMethodFromGateway(null), null);
  assertEquals(orphanNeedsAlert("paid"), true);
  for (const i of [null, "refund", "cancel", "chargeback", "partial_refund"] as const) assertEquals(orphanNeedsAlert(i), false);
});

Deno.test("estorno parcial grava o canceled_amount, não o valor da cobrança (MP-BE8913)", () => {
  // Payload real de 04/12/2026: cobrança de R$ 301,40, estorno de R$ 3,90 da troca de datas.
  const data = { amount: 30140, canceled_amount: 390, paid_amount: 30140 };
  assertEquals(refundedAmountFromPartial(data, 3.9), 3.9);
  assertEquals(refundedAmountFromPartial(data, null), 3.9);
});

Deno.test("estorno parcial: o canceled_amount é o total, somando os parciais", () => {
  assertEquals(refundedAmountFromPartial({ amount: 30140, canceled_amount: 1290 }, 3.9), 12.9);
});

Deno.test("estorno parcial sem canceled_amount não sobrescreve, e nunca diminui o gravado", () => {
  assertEquals(refundedAmountFromPartial({ amount: 30140 }, 3.9), null);
  assertEquals(refundedAmountFromPartial({ amount: 30140, canceled_amount: 0 }, null), null);
  assertEquals(refundedAmountFromPartial({ canceled_amount: 390 }, 12.9), 12.9);
});
