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
  resumoDaReserva,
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

describe("resumoDaReserva", () => {
  const agora = new Date("2026-12-07T12:00:00Z");
  const hub = (over: Partial<NonNullable<ReservaDaConversa["detalhes"]>> = {}, status = "confirmed") =>
    r("MP-BE8913", 0, {
      status,
      detalhes: {
        total: 100.1,
        pago: 100.1,
        estornado: 0,
        forma: "card",
        parcelas: 3,
        cobrado_na_compra: 104,
        price_breakdown: {
          days: 8,
          line_items: [
            { kind: "parking", name: "uncovered", quantity: 1, subtotal: 87.2 },
            { kind: "fare", name: "Flex", tier: "flex", quantity: 1, subtotal: 12.9 },
          ],
        },
        beneficios: { free_cancellation: true, date_change: true, flight_delay_protection: false },
        cancelar_ate: "2026-12-08T09:30:00Z",
        placa: "RMS-7F97",
        passageiros: 2,
        entrou_em: null,
        ...over,
      },
    });

  it("o Hub mostra diárias, plano e juros, com a conta da tela da reserva", () => {
    const x = resumoDaReserva(hub(), agora);
    expect(x.plano).toBe("Flex");
    expect(x.linhas).toEqual([
      { rotulo: "Estacionamento (8 diárias)", valor: 87.2 },
      { rotulo: "Plano Flex", valor: 12.9 },
      { rotulo: "Juros do parcelamento", valor: 3.9 },
    ]);
    expect(x.forma).toBe("Cartão em 3x");
    expect(x.estornado).toBeNull();
  });

  it("estorno aparece só quando houve", () => {
    expect(resumoDaReserva(hub({ estornado: 305.3 }), agora).estornado).toBe(305.3);
  });

  it("diz até quando cancela grátis, e avisa quando o prazo acabou", () => {
    expect(resumoDaReserva(hub(), agora).cancelamento?.tom).toBe("ok");
    const fora = resumoDaReserva(hub({ cancelar_ate: "2026-12-07T09:30:00Z" }), agora).cancelamento;
    expect(fora?.tom).toBe("aviso");
    expect(fora?.texto).toMatch(/acabou/);
    expect(resumoDaReserva(hub({ cancelar_ate: null }), agora).cancelamento?.texto).toBe(
      "O plano não tem cancelamento grátis",
    );
    expect(resumoDaReserva(hub({}, "cancelled"), agora).cancelamento).toBeNull();
  });

  it("lista o que o plano dá e o que não dá", () => {
    const b = resumoDaReserva(hub(), agora).beneficios;
    expect(b).toContainEqual({ rotulo: "Alteração de data/horário", tem: true });
    expect(b).toContainEqual({ rotulo: "Proteção de voo: atraso ou cancelamento", tem: false });
    expect(b.some((x) => x.rotulo === "Confirmação por e-mail")).toBe(false);
  });

  it("traz placa, passageiros e se o carro já entrou", () => {
    const f = resumoDaReserva(hub(), agora).fatos;
    expect(f).toContainEqual({ rotulo: "Placa", valor: "RMS-7F97" });
    expect(f).toContainEqual({ rotulo: "Passageiros", valor: "2" });
    expect(f).toContainEqual({ rotulo: "Entrada", valor: "Ainda não entrou" });
  });

  it("a do site mostra os itens, o desconto e a forma de pagamento, sem plano", () => {
    const x = resumoDaReserva(
      r("261129-0013", 0, {
        tipo: "site",
        fare_tier: null,
        detalhes: {
          total: 183.6,
          pago: 170,
          forma: "Cartão de crédito - Pagarme V5",
          itens: [{ product_name: "Vaga avulsa", quantity: 1, unit_price: 183.6 }],
          presenca: "compareceu",
        },
      }),
      agora,
    );
    expect(x.plano).toBeNull();
    expect(x.linhas).toEqual([
      { rotulo: "Vaga avulsa", valor: 183.6 },
      { rotulo: "Desconto no site", valor: -13.6 },
    ]);
    expect(x.forma).toBe("Cartão de crédito");
    expect(x.beneficios).toEqual([]);
    expect(x.fatos).toContainEqual({ rotulo: "Presença", valor: "Compareceu" });
  });

  // 16/12/2026, Tauana (261216-0086): o site grava o total em paid_total_cents mesmo sem pagamento,
  // e o cartão dizia "Aguardando pagamento · Pago R$ 131,60".
  it("a do site pendente ou expirada não mostra valor pago", () => {
    for (const status of ["pending", "expired"]) {
      const x = resumoDaReserva(
        r("261216-0086", 0, {
          tipo: "site",
          status,
          fare_tier: null,
          detalhes: { total: 131.6, pago: 131.6, forma: "movepark-checkout", itens: [{ product_name: "Vaga Online", quantity: 1, unit_price: 131.6 }] },
        }),
        agora,
      );
      expect(x.pago).toBeNull();
      expect(x.total).toBe(131.6);
      expect(x.linhas).toEqual([{ rotulo: "Vaga Online", valor: 131.6 }]);
    }
  });

  it("backend antigo, sem detalhes, não quebra", () => {
    const x = resumoDaReserva(r("MP-AAA111"), agora);
    expect(x.linhas).toEqual([]);
    expect(x.total).toBeNull();
  });
});
