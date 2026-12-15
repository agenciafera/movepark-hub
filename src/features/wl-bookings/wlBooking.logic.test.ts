import { describe, expect, it } from "vitest";
import { attendanceLabel, buildWlTimeline, lastInformedVoucherEmail, canEmailWlVoucher, canMarkArrived, wlVoucherEmailFeedback, centsToReais, wlActionTimelineLabel, wlPaymentMethodLabel, wlBookingStatusLabel, wlBookingStatusTone } from "./wlBooking.logic";

describe("wlBooking.logic", () => {
  it("rotula o status vindo do site, com fallback para desconhecido", () => {
    expect(wlBookingStatusLabel("confirmed")).toBe("Paga");
    expect(wlBookingStatusLabel("refund_requested")).toBe("Reembolso pedido");
    expect(wlBookingStatusLabel("qualquer")).toBe("Outro");
    expect(wlBookingStatusLabel(null)).toBe("Outro");
    expect(wlBookingStatusTone("cancelled")).toBe("cancelled");
    expect(wlBookingStatusTone("xyz")).toBe("neutral");
  });

  it("comparecimento como o backoffice do site grava", () => {
    expect(attendanceLabel("compareceu")).toBe("Compareceu");
    expect(attendanceLabel("no_show")).toBe("Não compareceu");
    expect(attendanceLabel("pendente")).toBe("Ainda não marcado");
    expect(attendanceLabel(null)).toBe("Ainda não marcado");
  });

  it("centavos para reais, sem inventar zero", () => {
    expect(centsToReais(15050)).toBe(150.5);
    expect(centsToReais(null)).toBeNull();
  });
});

describe("canMarkArrived", () => {
  const now = new Date("2027-10-02T12:00:00Z");
  it("só a partir do horário de entrada", () => {
    expect(canMarkArrived("2027-10-02T11:00:00Z", now)).toBe(true);
    expect(canMarkArrived("2027-10-03T11:00:00Z", now)).toBe(false);
    expect(canMarkArrived(null, now)).toBe(true);
  });
});

describe("wlActionTimelineLabel", () => {
  it("comparecimento, com quem fez", () => {
    expect(wlActionTimelineLabel({ action: "attendance", request: { status: "no_show" }, result: "ok", message: null, by_name: "Bia" }))
      .toBe("Marcada como não compareceu por Bia");
    expect(wlActionTimelineLabel({ action: "attendance", request: { status: "pendente" }, result: "ok", message: null, by_name: null }))
      .toBe("Marcação de comparecimento desfeita");
  });
  it("troca de placa e falha de rede", () => {
    expect(wlActionTimelineLabel({ action: "license_plate", request: { license_plate: "abc1d23" }, result: "error", message: "timeout", by_name: null }))
      .toBe("Não gravou: placa trocada para ABC1D23. Não chegou ao site: timeout");
  });
});

describe("buildWlTimeline", () => {
  const base = {
    wl_created_at: "2027-10-01T10:00:00Z",
    synced_at: "2027-10-02T12:00:00Z",
    attendance_status: "compareceu",
    attendance_marked_at: "2027-10-02T09:00:00Z",
  };
  const ok = { action: "license_plate", request: { license_plate: "BBB2B22" }, result: "ok", message: null, by_name: "Bia", created_at: "2027-10-02T08:00:00Z" };
  const recusada = { ...ok, result: "refused", message: "Voucher usado.", created_at: "2027-10-02T08:30:00Z" };

  it("com histórico do site: ele é a fonte, e a ação do Hub já copiada não repete", () => {
    const t = buildWlTimeline({
      ...base,
      actions: [ok, recusada],
      site_events: [
        { kind: "history", occurred_at: "2027-10-02T08:00:01Z", actor: null, note: "Placa alterada: AAA1A11 → BBB2B22 (Movepark Hub: Bia)" },
        { kind: "plate_change", occurred_at: "2027-10-02T08:00:01Z", actor: "Bia", note: "x" },
      ],
    });
    expect(t.map((e) => e.text)).toEqual([
      "Comprada no site",
      "Placa alterada: AAA1A11 → BBB2B22 (Movepark Hub: Bia)",
      "Não gravou: placa trocada para BBB2B22 por Bia. O site recusou: Voucher usado.",
    ]);
    expect(t[2].tone).toBe("error");
  });

  it("ação do Hub depois da última cópia entra até o histórico chegar", () => {
    const t = buildWlTimeline({
      ...base,
      actions: [{ ...ok, created_at: "2027-10-02T13:00:00Z" }],
      site_events: [{ kind: "history", occurred_at: "2027-10-01T10:00:05Z", actor: "Maria", note: "Voucher gerado" }],
    });
    expect(t.map((e) => e.text)).toEqual(["Comprada no site", "Voucher gerado (Maria)", "Placa trocada para BBB2B22 por Bia"]);
  });

  it("sem histórico copiado: compra, ações do Hub e comparecimento do site", () => {
    const t = buildWlTimeline({ ...base, actions: [], site_events: [] });
    expect(t.map((e) => e.text)).toEqual(["Comprada no site", "Compareceu (marcado no site)"]);
  });
});

describe("wlPaymentMethodLabel", () => {
  it("tira o nome do gateway", () => {
    expect(wlPaymentMethodLabel("Cartão de crédito - Pagarme V5")).toBe("Cartão de crédito");
    expect(wlPaymentMethodLabel("PIX - Pagarme V5")).toBe("PIX");
    expect(wlPaymentMethodLabel("Movepark Checkout")).toBe("Movepark Checkout");
    expect(wlPaymentMethodLabel(null)).toBeNull();
  });
});

describe("voucher da reserva do site por e-mail", () => {
  const ok = { site_status: "confirmed", voucher_url: "https://x/v.pdf", customer_email: "ana@example.com" };

  it("só reserva confirmada no site e com voucher; sem e-mail também pode, o diálogo pede o destino", () => {
    expect(canEmailWlVoucher(ok)).toBe(true);
    expect(canEmailWlVoucher({ ...ok, site_status: "cancelled" })).toBe(false);
    expect(canEmailWlVoucher({ ...ok, site_status: "refunded" })).toBe(false);
    expect(canEmailWlVoucher({ ...ok, voucher_url: null })).toBe(false);
    expect(canEmailWlVoucher({ site_status: "confirmed", voucher_url: "https://x/v.pdf" })).toBe(true);
  });

  it("diz para onde foi e avisa quando o PDF não foi em anexo", () => {
    expect(wlVoucherEmailFeedback({ to: "a@b.co", attached: true }).message).toBe("Voucher enviado para a@b.co.");
    expect(wlVoucherEmailFeedback({ to: "a@b.co", attached: false }).message).toMatch(/link do voucher/);
  });

  it("entra na linha do tempo com destino e autor, e a falha não soa como envio", () => {
    const a = { action: "voucher_email", request: { to: "ana@example.com", attached: true }, message: null, by_name: "Bia" };
    expect(wlActionTimelineLabel({ ...a, result: "ok" })).toBe("Voucher enviado por e-mail para ana@example.com por Bia");
    expect(wlActionTimelineLabel({ ...a, result: "error", message: "caixa cheia" })).toBe(
      "Não enviou: voucher enviado por e-mail para ana@example.com por Bia. caixa cheia",
    );
  });

  it("não some da linha do tempo quando o histórico do site já foi copiado", () => {
    const t = buildWlTimeline({
      wl_created_at: "2027-10-01T10:00:00Z",
      synced_at: "2027-10-05T10:00:00Z",
      attendance_status: null,
      attendance_marked_at: null,
      site_events: [{ kind: "history", occurred_at: "2027-10-01T10:00:05Z", actor: "Maria", note: "Voucher gerado" }],
      actions: [
        { action: "voucher_email", request: { to: "ana@example.com" }, result: "ok", message: null, by_name: "Bia", created_at: "2027-10-02T08:00:00Z" },
        { action: "attendance", request: { status: "compareceu" }, result: "ok", message: null, by_name: "Bia", created_at: "2027-10-02T09:00:00Z" },
      ],
    } as never);
    expect(t.map((e) => e.text)).toEqual([
      "Comprada no site",
      "Voucher gerado (Maria)",
      "Voucher enviado por e-mail para ana@example.com por Bia",
    ]);
  });
});

describe("lastInformedVoucherEmail", () => {
  const acao = (to: string, quando: string, extra: object = {}) =>
    ({ id: quando, action: "voucher_email", request: { to, informed: true }, result: "ok", result_code: null, message: null, created_at: quando, by_name: null, ...extra }) as never;

  it("devolve o último e-mail digitado que deu certo, ignorando envio ao e-mail da reserva e falha", () => {
    expect(lastInformedVoucherEmail([])).toBeNull();
    expect(
      lastInformedVoucherEmail([
        acao("velho@example.com", "2026-12-10T10:00:00Z"),
        acao("novo@example.com", "2026-12-14T10:00:00Z"),
        acao("falhou@example.com", "2026-12-15T10:00:00Z", { result: "error" }),
        acao("reserva@example.com", "2026-12-15T11:00:00Z", { request: { to: "reserva@example.com" } }),
      ]),
    ).toBe("novo@example.com");
  });
});

describe("wlVoucherEmailFeedback: e-mail gravado na reserva", () => {
  it("avisa quando o endereço digitado ficou gravado no site", () => {
    expect(wlVoucherEmailFeedback({ to: "a@ex.com", attached: true, saved_on_site: true }).message).toBe(
      "Voucher enviado para a@ex.com. O e-mail ficou gravado na reserva.",
    );
    expect(wlVoucherEmailFeedback({ to: "a@ex.com", attached: true }).message).toBe("Voucher enviado para a@ex.com.");
  });
});
