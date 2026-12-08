import { describe, expect, it } from "vitest";
import { precisaRetomar, previaDaRetomada, primeiroNomeDoCliente } from "@/features/inbox/retomada.logic";
import type { ReservaDaConversa } from "@/features/inbox/api";

const FECHADA = { aberta: false, ultimaDoCliente: "2026-12-05T10:00:00.000Z", fechaEm: "2026-12-06T10:00:00.000Z" };

describe("precisaRetomar", () => {
  it("WhatsApp com a janela fechada pede o modelo", () => {
    expect(precisaRetomar({ janela: FECHADA, origem: "whatsapp", telefone: "5541992745836" })).toBe(true);
  });
  it("janela aberta segue com a caixa de texto", () => {
    expect(precisaRetomar({ janela: { ...FECHADA, aberta: true }, origem: "whatsapp", telefone: "5541992745836" })).toBe(false);
  });
  it("webchat não tem janela", () => {
    expect(precisaRetomar({ janela: FECHADA, origem: "webchat", telefone: "" })).toBe(false);
  });
  it("sem a informação da janela, não esconde a resposta", () => {
    expect(precisaRetomar({ janela: undefined, origem: "whatsapp", telefone: "5541992745836" })).toBe(false);
  });
  it("sem telefone, não oferece o modelo", () => {
    expect(precisaRetomar({ janela: FECHADA, origem: undefined, telefone: "" })).toBe(false);
  });
});

describe("primeiroNomeDoCliente", () => {
  it("pega o primeiro nome da reserva, com só a inicial maiúscula", () => {
    expect(primeiroNomeDoCliente([{ customer_name: "PATRICIA trevizan" } as ReservaDaConversa])).toBe("Patricia");
  });
  it("sem nome nas reservas fica vazio, para a pessoa digitar", () => {
    expect(primeiroNomeDoCliente([])).toBe("");
    expect(primeiroNomeDoCliente(undefined)).toBe("");
  });
});

describe("previaDaRetomada", () => {
  it("põe o nome na saudação", () => {
    expect(previaDaRetomada("Patricia").startsWith("Oi, Patricia. Recebemos")).toBe(true);
  });
});
