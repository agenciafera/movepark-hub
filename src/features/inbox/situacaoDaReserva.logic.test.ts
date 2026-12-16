import { describe, expect, it } from "vitest";
import type { ReservaDaConversa } from "./api";
import { quandoEntra, reservaDaVez, situacaoDaReserva } from "./situacaoDaReserva.logic";

const r = (over: Partial<ReservaDaConversa> = {}): ReservaDaConversa => ({
  tipo: "hub",
  id: "id-1",
  code: "MP-AAAAAA",
  status: "confirmed",
  check_in_at: "2026-12-14T10:00:00",
  check_out_at: "2026-12-17T07:00:00",
  fare_tier: "flex",
  location_name: "Tietê",
  company_name: "Aeropark",
  customer_name: null,
  customer_email: null,
  customer_phone: null,
  open_tickets: 0,
  por_telefone: true,
  por_email: false,
  por_vinculo: false,
  ...over,
});

const ANTES = new Date("2026-12-12T09:00:00");
const DURANTE = new Date("2026-12-16T14:00:00");
const DEPOIS = new Date("2026-12-18T03:00:00");

describe("situação da reserva na conversa", () => {
  it("com check-in registrado, o carro está no pátio", () => {
    const x = situacaoDaReserva(
      r({ status: "checked_in", detalhes: { entrou_em: "2026-12-14T10:20:00" } }),
      DURANTE,
    );
    expect(x.fase).toBe("no_patio");
    expect(x.texto).toBe("Carro no pátio");
    expect(x.detalhe).toMatch(/^Entrou .*\. Sai /);
    expect(x.atencao).toBe(false);
  });

  it("carro dentro depois da saída marcada pede atenção", () => {
    const x = situacaoDaReserva(r({ status: "checked_in" }), DEPOIS);
    expect(x.texto).toBe("Carro no pátio, saída vencida");
    expect(x.atencao).toBe(true);
  });

  it("dentro do período sem entrada registrada não afirma que o carro está lá", () => {
    const x = situacaoDaReserva(r(), DURANTE);
    expect(x.fase).toBe("em_andamento");
    expect(x.texto).toBe("Período em andamento");
    expect(x.detalhe).toMatch(/^Entrada não registrada/);
  });

  it("antes da entrada diz quando entra", () => {
    expect(situacaoDaReserva(r(), ANTES).texto).toMatch(/^Entra em 2 dias/);
    expect(quandoEntra("2026-12-14T10:00:00", new Date("2026-12-14T08:00:00"))).toBe(
      "hoje às 10:00",
    );
    expect(quandoEntra("2026-12-14T10:00:00", new Date("2026-12-13T23:00:00"))).toBe(
      "amanhã às 10:00",
    );
  });

  it("saída registrada ou reserva concluída: já saiu", () => {
    expect(
      situacaoDaReserva(
        r({ status: "completed", detalhes: { saiu_em: "2026-12-17T06:40:00" } }),
        DEPOIS,
      ).texto,
    ).toBe("Já saiu");
    expect(situacaoDaReserva(r({ status: "completed" }), DEPOIS).detalhe).toMatch(/^Saída era/);
  });

  it("passou o período sem nenhum registro: encerrado, sem dizer que entrou", () => {
    const x = situacaoDaReserva(r(), DEPOIS);
    expect(x.texto).toBe("Período encerrado");
    expect(x.detalhe).toMatch(/Entrada não registrada/);
  });

  it("reserva do site usa a presença marcada pelo parceiro", () => {
    const site = (presenca: string) =>
      r({ tipo: "site", code: "261211-0002", detalhes: { presenca } });
    expect(situacaoDaReserva(site("compareceu"), DURANTE).texto).toBe("Carro no pátio");
    expect(situacaoDaReserva(site("compareceu"), DEPOIS).texto).toBe("Estadia encerrada");
    expect(situacaoDaReserva(site("no_show"), DURANTE).texto).toBe("Não compareceu");
    expect(situacaoDaReserva(site("pendente"), DURANTE).texto).toBe("Período em andamento");
  });

  it("cancelada, expirada e sem pagamento não falam de pátio", () => {
    expect(situacaoDaReserva(r({ status: "cancelled" }), DURANTE).texto).toBe("Cancelada");
    expect(situacaoDaReserva(r({ status: "expired" }), DURANTE).texto).toBe(
      "Expirou sem pagamento",
    );
    expect(situacaoDaReserva(r({ status: "pending" }), ANTES).texto).toBe("Aguardando pagamento");
    expect(situacaoDaReserva(r({ status: "no_show" }), DEPOIS).texto).toBe("Não compareceu");
  });
});

describe("a reserva que o topo da conversa mostra", () => {
  const passada = r({
    code: "MP-PASSOU",
    status: "completed",
    check_in_at: "2026-11-01T10:00:00",
    check_out_at: "2026-11-05T10:00:00",
  });
  const futura = r({
    code: "MP-FUTURA",
    check_in_at: "2026-12-28T10:00:00",
    check_out_at: "2026-12-30T10:00:00",
  });
  const agora = r({ code: "MP-AGORA", status: "checked_in" });
  const cancelada = r({
    code: "MP-CANCEL",
    status: "cancelled",
    check_in_at: "2026-12-16T10:00:00",
  });

  it("sem reserva não mostra nada", () => {
    expect(reservaDaVez([], null, DURANTE)).toBeNull();
  });

  it("a do chamado manda, mesmo com carro de outra reserva no pátio", () => {
    expect(reservaDaVez([agora, futura], "MP-FUTURA", DURANTE)?.reserva.code).toBe("MP-FUTURA");
  });

  it("sem chamado, o carro no pátio vem antes da próxima e da cancelada mais recente", () => {
    expect(reservaDaVez([cancelada, futura, passada, agora], null, DURANTE)?.reserva.code).toBe(
      "MP-AGORA",
    );
  });

  it("sem nada acontecendo, a próxima a entrar vem antes da que passou", () => {
    expect(reservaDaVez([passada, futura], null, DURANTE)?.reserva.code).toBe("MP-FUTURA");
  });

  it("chamado de reserva que não está na lista cai na regra geral", () => {
    expect(reservaDaVez([passada, agora], "MP-OUTRA", DURANTE)?.reserva.code).toBe("MP-AGORA");
  });
});
