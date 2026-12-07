import { describe, expect, it } from "vitest";
import type { ReservaDaConversa } from "./api";
import { acoesDaReserva, reservaEmFoco } from "./reservaNaConversa.logic";

const r = (code: string, open_tickets = 0): ReservaDaConversa => ({
  code,
  status: "confirmed",
  check_in_at: "2026-12-20T10:00:00Z",
  check_out_at: "2026-12-22T10:00:00Z",
  fare_tier: "flex",
  location_name: "GRU",
  company_name: "Aeropark",
  open_tickets,
});

describe("reservaEmFoco", () => {
  it("a do chamado vem primeiro, mesmo fora da lista", () => {
    expect(reservaEmFoco([r("MP-AAA111")], "mp-bbb222")).toBe("MP-BBB222");
  });
  it("sem chamado, a que tem chamado aberto", () => {
    expect(reservaEmFoco([r("MP-AAA111"), r("MP-BBB222", 1)], null)).toBe("MP-BBB222");
  });
  it("sem nada, a mais recente; sem reserva, nenhuma", () => {
    expect(reservaEmFoco([r("MP-AAA111"), r("MP-BBB222")], null)).toBe("MP-AAA111");
    expect(reservaEmFoco([], null)).toBeNull();
  });
});

describe("acoesDaReserva", () => {
  const base = {
    status: "confirmed",
    checkInAt: "2026-12-20T10:00:00Z",
    hubAdmin: true,
    podeAlterar: true,
    podeCancelar: true,
    temUpgrade: true,
    temEstornavel: true,
    protecaoDeVoo: false,
    voucher: true,
    agora: new Date("2026-12-07T12:00:00Z"),
  };

  it("confirmada antes da entrada: altera, sobe plano, cancela e estorna", () => {
    expect(acoesDaReserva(base)).toEqual({
      alterarDatas: true,
      upgrade: true,
      cancelar: true,
      estornar: true,
      protecaoDeVoo: false,
      voucher: true,
    });
  });

  it("depois da entrada não altera datas nem plano", () => {
    const a = acoesDaReserva({ ...base, agora: new Date("2026-12-21T12:00:00Z") });
    expect(a.alterarDatas).toBe(false);
    expect(a.upgrade).toBe(false);
  });

  it("carro no pátio não cancela; proteção de voo aparece se o plano tem", () => {
    const a = acoesDaReserva({ ...base, status: "checked_in", protecaoDeVoo: true });
    expect(a.cancelar).toBe(false);
    expect(a.protecaoDeVoo).toBe(true);
  });

  it("estorno sem cancelar é só da equipe Movepark", () => {
    expect(acoesDaReserva({ ...base, hubAdmin: false }).estornar).toBe(false);
    expect(acoesDaReserva({ ...base, temEstornavel: false }).estornar).toBe(false);
  });

  it("sem escopo, nada de alterar ou cancelar", () => {
    const a = acoesDaReserva({ ...base, podeAlterar: false, podeCancelar: false });
    expect(a.alterarDatas || a.upgrade || a.cancelar).toBe(false);
  });
});
