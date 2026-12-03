import { describe, expect, it } from "vitest";
import { exportFileName, exportHeaders, exportProgressLabel, exportRow } from "./bookingsExport.logic";
import type { UnifiedBookingRow, WlListRow } from "@/types/domain";

const site: UnifiedBookingRow = {
  source: "wl",
  id: "w1",
  wl: {
    id: "w1", company_name: "Abba", wl_order_number: "271001-0001", wl_created_at: "2027-09-20T13:00:00Z",
    origin: "reserva-online", status: "confirmed", site_status: "confirmed", customer_name: "Ana",
    customer_phone: "11999990000", customer_email: "ana@ex.com", license_plate: "ABC1D23",
    location_name: "Afonso Pena", parking_type_name: null, check_in_at: "2027-10-02T11:00:00Z",
    check_out_at: "2027-10-05T12:30:00Z", paid_total_cents: 15050, total_cents: 15050, payment_method_name: "PIX - Pagarme V5",
  } as unknown as WlListRow,
};
const hub = {
  source: "hub", id: "b1",
  booking: {
    id: "b1", code: "MP-1", origin: "white_label", status: "completed", total_amount: 136.5, created_at: "2026-10-08T13:07:00Z",
    check_in_at: "2026-10-10T08:30:00Z", check_out_at: "2026-10-14T01:00:00Z", customer_name: "Bia",
    customer_phone: "21988887777", customer_email: "bia@ex.com", vehicle: { license_plate: "XYZ9K88" },
    payments: [], fare_extensions: [], location: { name: "Afonso Pena", company: { name: "Abba" } },
    items: [{ item_type: "parking", parking_type: { name: "Vaga Coberta" } }],
    price_breakdown: { days: 4, line_items: [{ kind: "parking", subtotal: 111.6 }, { kind: "fare", subtotal: 24.9 }] },
  },
} as unknown as UnifiedBookingRow;

describe("exportação da lista de reservas", () => {
  it("a venda que veio do site do estacionamento sai com o canal dele na planilha", () => {
    const doParceiro = {
      source: "hub", id: "b2",
      booking: {
        ...(hub as { booking: Record<string, unknown> }).booking,
        id: "b2", origin: "hub_direct", utm_source: "pareseguro",
        location: { name: "Aeroporto de Guarulhos", company: { name: "Pare Seguro", slug: "pare-seguro" } },
      },
    } as unknown as UnifiedBookingRow;
    const r = exportRow(doParceiro, { showSource: false, showCompany: true, valueMode: "total", showPaid: true });
    expect(r["Canal"]).toBe("Site Pare Seguro");
  });

  it("quem não tem white-label não ganha coluna Origem nem o canal White-label", () => {
    const o = { showSource: false, showCompany: false, valueMode: "parking" as const, showPaid: true };
    expect(exportHeaders(o)).not.toContain("Origem");
    const r = exportRow(hub, o);
    expect(r["Canal"]).toBe("");
    expect(r["Diárias (R$)"]).toBe("111,60");
    expect(r["Status"]).toBe("Concluída");
    // Desde 26/11/2026 a planilha leva o que a tela mostra: quantas diárias, a diária e o valor pago.
    expect(r["Qtd. diárias"]).toBe("4");
    expect(r["Valor da diária (R$)"]).toBe("27,90");
    expect(r["Valor pago (R$)"]).toBe("136,50");
    expect(Object.keys(r)).toEqual(exportHeaders(o));
    expect(r["Placa"]).toBe("XYZ9K88");
    // Tipo de vaga (27/11/2026) sai logo depois da unidade, como na tela.
    expect(exportHeaders(o).indexOf("Tipo de vaga")).toBe(exportHeaders(o).indexOf("Unidade") + 1);
    expect(r["Tipo de vaga"]).toBe("Vaga Coberta");
  });

  it("com white-label: origem, contato e pagamento do site sem o nome do gateway", () => {
    const o = { showSource: true, showCompany: true, valueMode: "total" as const, showPaid: true };
    const r = exportRow(site, o);
    expect(r).toMatchObject({
      Origem: "White-label", Reserva: "271001-0001", Canal: "Reserva online", Telefone: "11999990000",
      Placa: "ABC1D23", Empresa: "Abba", Pagamento: "PIX", "Valor (R$)": "150,50",
    });
    expect(Object.keys(r)).toEqual(exportHeaders(o));
  });

  it("reserva do site no modo diárias: sem detalhe de diária, com o valor pago", () => {
    const o = { showSource: true, showCompany: true, valueMode: "parking" as const, showPaid: true };
    const r = exportRow(site, o);
    expect(r["Qtd. diárias"]).toBe("");
    expect(r["Valor da diária (R$)"]).toBe("");
    expect(r["Valor pago (R$)"]).toBe("150,50");
    expect(Object.keys(r)).toEqual(exportHeaders(o));
  });

  it("o balcão (papel Operação) não recebe coluna de dinheiro nenhuma: nem zerada (03/12/2026)", () => {
    const o = { showSource: false, showCompany: false, valueMode: "none" as const, showPaid: false };
    const h = exportHeaders(o);
    expect(h).not.toContain("Diárias (R$)");
    expect(h).not.toContain("Qtd. diárias");
    expect(h).not.toContain("Valor da diária (R$)");
    expect(h).not.toContain("Valor pago (R$)");
    expect(h).not.toContain("Valor (R$)");
    expect(h).toContain("Tipo de vaga");
    const r = exportRow(hub, o);
    expect(Object.keys(r)).toEqual(h);
    expect(r["Reserva"]).toBe("MP-1");
  });

  it("Operação com valores recebe diárias, quantas e a diária, sem o valor pago (03/12/2026)", () => {
    const o = { showSource: false, showCompany: false, valueMode: "parking" as const, showPaid: false };
    expect(exportHeaders(o)).not.toContain("Valor pago (R$)");
    expect(exportHeaders(o)).toEqual(expect.arrayContaining(["Diárias (R$)", "Qtd. diárias", "Valor da diária (R$)"]));
    const r = exportRow(hub, o);
    expect(r["Valor pago (R$)"]).toBeUndefined();
    expect(r["Diárias (R$)"]).toBe("111,60");
    expect(r["Qtd. diárias"]).toBe("4");
    expect(r["Valor da diária (R$)"]).toBe("27,90");
    expect(Object.keys(r)).toEqual(exportHeaders(o));
  });
});

describe("exportFileName (o arquivo se explica sozinho, 03/12/2026)", () => {
  const r = (from: string, to: string) => ({ from: new Date(from), to: new Date(to) });
  const hoje = new Date(2026, 11, 3, 15, 0);

  it("intervalo de check-in vai com as duas pontas, a final inclusiva", () => {
    expect(
      exportFileName("reservas", { dateField: "check_in_at", range: r("2026-11-30T00:00", "2026-12-07T00:00") }),
    ).toBe("reservas-checkin-30-11-2026-a-06-12-2026.csv");
  });

  it("um dia só sai uma data; compra vira 'compra'", () => {
    expect(
      exportFileName("reservas-rede", { dateField: "created_at", range: r("2026-12-03T00:00", "2026-12-04T00:00") }),
    ).toBe("reservas-rede-compra-03-12-2026.csv");
  });

  it("sem recorte, a data de hoje diz quando a planilha foi tirada", () => {
    expect(exportFileName("reservas", { dateField: "check_in_at", range: null }, hoje)).toBe(
      "reservas-checkin-todas-as-datas-ate-03-12-2026.csv",
    );
  });
});

describe("exportProgressLabel", () => {
  it("conta em pt-BR e não passa do total", () => {
    expect(exportProgressLabel(2400, 12300)).toBe("Montando a planilha: 2.400 de 12.300 reservas");
    expect(exportProgressLabel(300, 250)).toBe("Montando a planilha: 250 de 250 reservas");
  });
});
