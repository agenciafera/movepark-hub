import { describe, expect, it } from "vitest";
import type { ReservaDaConversa } from "./api";
import {
  acoesDaReserva,
  fichaDoCliente,
  formatarTelefone,
  linkDaReserva,
  ordenarReservas,
  origemDaReserva,
  reservaEmFoco,
  rotuloDoVinculo,
  vinculoDaReserva,
  vinculoDoCliente,
} from "./reservaNaConversa.logic";

const r = (code: string, open_tickets = 0, over: Partial<ReservaDaConversa> = {}): ReservaDaConversa => ({
  tipo: "hub",
  id: `id-${code}`,
  code,
  status: "confirmed",
  check_in_at: "2026-12-20T10:00:00Z",
  check_out_at: "2026-12-22T10:00:00Z",
  fare_tier: "flex",
  location_name: "GRU",
  company_name: "Aeropark",
  customer_name: null,
  customer_email: null,
  customer_phone: null,
  open_tickets,
  por_telefone: true,
  por_email: false,
  por_vinculo: false,
  ...over,
});

describe("reservaEmFoco", () => {
  it("a do chamado vem primeiro, mesmo fora da lista", () => {
    expect(reservaEmFoco([r("MP-AAA111")], "mp-bbb222")).toBe("MP-BBB222");
  });
  it("sem chamado, a que tem chamado aberto", () => {
    expect(reservaEmFoco([r("MP-AAA111"), r("MP-BBB222", 1)], null)).toBe("MP-BBB222");
  });
  it("sem chamado, nenhuma em destaque; reserva do site nunca", () => {
    expect(reservaEmFoco([r("MP-AAA111"), r("MP-BBB222")], null)).toBeNull();
    expect(reservaEmFoco([r("261129-0013", 1, { tipo: "site" })], null)).toBeNull();
  });
  it("a do chamado sobe para o topo", () => {
    expect(ordenarReservas([r("MP-AAA111"), r("MP-BBB222")], "MP-BBB222").map((x) => x.code)).toEqual([
      "MP-BBB222",
      "MP-AAA111",
    ]);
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

describe("cliente da conversa", () => {
  it("reserva do site abre pelo id; do Hub pelo código", () => {
    expect(linkDaReserva(r("261129-0013", 0, { tipo: "site", id: "uuid-1" }))).toBe("/manager/bookings/site/uuid-1");
    expect(linkDaReserva(r("MP-AAA111"))).toBe("/manager/bookings/MP-AAA111");
    expect(vinculoDaReserva(r("261129-0013", 0, { tipo: "site", id: "uuid-1" }))).toEqual({ tipo: "reserva", valor: "uuid-1" });
  });

  it("diz por que a reserva está aqui", () => {
    expect(origemDaReserva(r("MP-A", 0, { por_vinculo: true }))).toBe("vinculada");
    expect(origemDaReserva(r("MP-A"))).toBe("mesmo telefone");
    expect(origemDaReserva(r("MP-A", 0, { por_telefone: false, por_email: true }))).toBe("pelo e-mail");
  });

  it("vínculo mostra e-mail, telefone formatado ou reserva", () => {
    const base = { id: "v", source: "auto" as const, created_at: "", code: null };
    expect(rotuloDoVinculo({ ...base, kind: "email", value: "a@b.co" })).toBe("a@b.co");
    expect(rotuloDoVinculo({ ...base, kind: "telefone", value: "1997430240" })).toBe("(19) 9743-0240");
    expect(rotuloDoVinculo({ ...base, kind: "reserva", value: "x", code: "MP-AAA111" })).toBe("Reserva MP-AAA111");
    expect(formatarTelefone("5519997430240")).toBe("(19) 99743-0240");
  });

  it("ficha pega o dado mais recente que existir", () => {
    const f = fichaDoCliente([
      r("MP-A", 0, { customer_name: "Flavio", customer_email: null }),
      r("MP-B", 0, { customer_name: "F.", customer_email: "f@x.com" }),
    ]);
    expect(f).toEqual({ nome: "Flavio", email: "f@x.com", telefone: null });
  });

  it("ligar cliente achado vai pelo e-mail; sem e-mail, pelo telefone", () => {
    const c = { nome: "F", email: "F@X.com", telefone: "+5519997430240", total: 1, reservas: [] };
    expect(vinculoDoCliente(c)).toEqual({ tipo: "email", valor: "f@x.com" });
    expect(vinculoDoCliente({ ...c, email: null })).toEqual({ tipo: "telefone", valor: "+5519997430240" });
    expect(vinculoDoCliente({ ...c, email: null, telefone: null })).toBeNull();
  });
});
