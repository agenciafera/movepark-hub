import { assertEquals } from "jsr:@std/assert";
import {
  BATCH_LIMIT,
  feeRetryCutoffIso,
  feeWindowIso,
  rereadUpdate,
} from "./logic.ts";

Deno.test("feeWindowIso: o recebível não nasce junto com o pagamento", () => {
  const agora = Date.parse("2026-09-11T12:00:00.000Z");
  // Corte superior: só cobranças pagas há pelo menos 10 minutos entram na varredura.
  assertEquals(feeWindowIso(agora).until, "2026-09-11T11:50:00.000Z");
});

Deno.test("feeWindowIso: a janela tem fundo, senão a varredura tenta para sempre", () => {
  const agora = Date.parse("2026-09-11T12:00:00.000Z");
  // 90 dias atrás: cobrança que nunca gerou recebível para de ser reconsultada.
  assertEquals(feeWindowIso(agora).since, "2026-06-13T12:00:00.000Z");
});

Deno.test("feeWindowIso: o fundo vem sempre antes do topo", () => {
  const w = feeWindowIso(Date.now());
  assertEquals(Date.parse(w.since) < Date.parse(w.until), true);
});

Deno.test("BATCH_LIMIT: lote pequeno, porque cada item é uma chamada ao gateway", () => {
  assertEquals(BATCH_LIMIT > 0 && BATCH_LIMIT <= 50, true);
});

// ── Recuo entre tentativas (varredura de 15/09/2026) ────────────────────────
// O filtro ignorava `gateway_fee_synced_at`: as mesmas 25 cobranças sem recebível eram reconsultadas
// a cada 30 minutos (190 execuções, uns 4.750 GET /payables inúteis), e as outras nunca entravam.

Deno.test("feeRetryCutoffIso: só reconsulta quem foi tentado há mais de 6 horas", () => {
  const agora = Date.parse("2026-09-15T12:00:00.000Z");
  assertEquals(feeRetryCutoffIso(agora), "2026-09-15T06:00:00.000Z");
});

Deno.test("feeRetryCutoffIso: o recuo é bem maior que o intervalo do cron", () => {
  // Cron de 30 min: recuo menor que isso não muda nada, a mesma cobrança volta toda passada.
  const agora = Date.now();
  const recuoMin = (agora - Date.parse(feeRetryCutoffIso(agora))) / 60_000;
  assertEquals(recuoMin >= 6 * 30, true);
});

Deno.test("feeRetryCutoffIso: o recuo cabe dentro da janela de 90 dias", () => {
  const agora = Date.now();
  assertEquals(Date.parse(feeRetryCutoffIso(agora)) > Date.parse(feeWindowIso(agora).since), true);
});

// ── Releitura depois da antecipação (E0.3.14) ───────────────────────────────
import { anticipationShortfallCents, rereadCutoffIso } from "./logic.ts";

Deno.test("releitura: só cobrança paga há mais de 31 dias", () => {
  const now = Date.parse("2026-11-13T12:00:00Z");
  assertEquals(rereadCutoffIso(now), "2026-10-13T12:00:00.000Z");
});

Deno.test("falta da compensação vira crédito só com pagador Movepark", () => {
  assertEquals(anticipationShortfallCents({ payer: "movepark", partnerFeeCents: 450, compCents: 437 }), 13);
  assertEquals(anticipationShortfallCents({ payer: "movepark", partnerFeeCents: 400, compCents: 437 }), 0);
  assertEquals(anticipationShortfallCents({ payer: "movepark", partnerFeeCents: 55, compCents: null }), 55);
  assertEquals(anticipationShortfallCents({ payer: "partner", partnerFeeCents: 450, compCents: null }), 0);
});

import { rereadUsable } from "./logic.ts";

// MP-573C3E (19/11/2026): a Pagar.me respondeu 500 na releitura e a venda foi marcada como relida
// com antecipação zero, sem nunca mais ser lida. Resposta com erro ou sem recebível não fecha a
// releitura: fica no rastro e a próxima volta do cron tenta de novo.
Deno.test("releitura com erro ou sem recebível não fecha a venda", () => {
  assertEquals(rereadUsable({ httpStatus: 500, payables: [] }), false);
  assertEquals(rereadUsable({ httpStatus: 200, payables: [] }), false);
  assertEquals(rereadUsable({ httpStatus: null, payables: [{}] }), false);
  assertEquals(rereadUsable({ httpStatus: 200, payables: [{}] }), true);
});

// ── Releitura regrava a liberação do parceiro (11/12/2026) ──────────────────
// MP-B6235E, 3x na Pare Seguro: a Pagar.me antecipou as três parcelas do parceiro para 07/12, mas a
// releitura só gravava taxas, e a conta do parceiro seguia liberando em 10/02/2027. O repasse de
// 10/12 deixou R$ 1.296,20 parados em sete vendas assim.

const p = (recipientId: string, installment: number, amountCents: number, feeCents: number, anticipationFeeCents: number, paymentDate: string) => ({
  id: `${recipientId}-${installment}`, chargeId: "ch_0", recipientId, amountCents, feeCents, anticipationFeeCents,
  fraudCoverageFeeCents: 0, type: "credit", status: "paid", installment, paymentDate,
});

Deno.test("rereadUpdate: parcelas antecipadas movem a liberação do parceiro para a data nova", () => {
  const antecipadas = [
    p("re_mp", 1, 451, 0, 0, "2026-12-07T03:00:00Z"),
    p("re_mp", 2, 455, 0, 15, "2026-12-07T03:00:00Z"),
    p("re_mp", 3, 455, 0, 31, "2026-12-07T03:00:00Z"),
    p("re_ps", 1, 3327, 178, 3, "2026-12-07T03:00:00Z"),
    p("re_ps", 2, 3326, 177, 101, "2026-12-07T03:00:00Z"),
    p("re_ps", 3, 3326, 177, 212, "2026-12-07T03:00:00Z"),
  ];
  const u = rereadUpdate({
    payables: antecipadas, partnerRecipientId: "re_ps",
    anticipation: { partnerCents: 316, moveparkCents: 46 },
    creditBeforeCents: null, shortfallCents: 316, nowIso: "2026-12-08T13:30:04.000Z",
  });
  assertEquals(u.partner_release_at, "2026-12-07T03:00:00Z");
  assertEquals(u.gateway_fee_cents, 894);
  assertEquals(u.anticipation_credit_cents, 316);
  assertEquals(u.anticipation_reread_at, "2026-12-08T13:30:04.000Z");
});

Deno.test("rereadUpdate: sem recebível do parceiro, não toca a liberação", () => {
  const u = rereadUpdate({
    payables: [p("re_mp", 1, 451, 0, 2, "2026-12-07T03:00:00Z")], partnerRecipientId: "re_ps",
    anticipation: { partnerCents: 0, moveparkCents: 2 }, creditBeforeCents: 5, shortfallCents: 0,
    nowIso: "2026-12-08T00:00:00.000Z",
  });
  assertEquals("partner_release_at" in u, false);
  assertEquals(u.anticipation_credit_cents, 5);
});
