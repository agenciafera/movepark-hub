import { describe, expect, it } from "vitest";
import { acaoDaConversa, type CartaoDeAcao, rotuloDaAcao, rotuloDoStatus } from "./teamAssistant.logic";

const base: CartaoDeAcao = {
  id: "a",
  kind: "reply",
  summary: "",
  effect_cents: null,
  status: "proposed",
  expires_at: "2026-12-08T12:10:00Z",
  result: null,
  error: null,
  booking_code: null,
  texto: "oi",
};
const agora = new Date("2026-12-08T12:00:00Z");

describe("teamAssistant.logic", () => {
  it("nomeia as cinco ações do copiloto", () => {
    expect(rotuloDaAcao("reply")).toBe("Responder o cliente");
    expect(rotuloDaAcao("return_to_mia")).toBe("Devolver para a Mia");
    expect(rotuloDaAcao("cancel")).toBe("Cancelar reserva");
    expect(rotuloDaAcao("change_dates")).toBe("Alterar datas");
    expect(rotuloDaAcao("change_vehicle")).toBe("Trocar veículo");
    expect(rotuloDaAcao("outra")).toBe("Ação");
  });

  it("separa ação de conversa de ação de reserva", () => {
    expect(acaoDaConversa("reply")).toBe(true);
    expect(acaoDaConversa("return_to_mia")).toBe(true);
    expect(acaoDaConversa("cancel")).toBe(false);
  });

  it("proposta viva não tem rótulo; vencida pede de novo", () => {
    expect(rotuloDoStatus(base, agora)).toBeNull();
    expect(rotuloDoStatus(base, new Date("2026-12-08T12:11:00Z"))).toMatch(/vencida/);
  });

  it("resultado executado e falho aparecem", () => {
    expect(rotuloDoStatus({ ...base, status: "executed", result: { resumo: "Enviada." } }, agora)).toBe("Enviada.");
    expect(rotuloDoStatus({ ...base, status: "failed", error: "janela fechada" }, agora)).toMatch(/janela fechada/);
  });
});
