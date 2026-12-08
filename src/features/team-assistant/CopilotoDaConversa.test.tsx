import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockAuth, renderWithProviders } from "@/test/utils";
import { CopilotoDaConversa } from "./CopilotoDaConversa";

const h = vi.hoisted(() => ({
  historico: { data: { falas: [], cartoes: [] }, isLoading: false, dataUpdatedAt: 1 },
  enviar: vi.fn(),
  confirmar: vi.fn(),
  descartar: vi.fn(),
}));

vi.mock("./api", () => ({
  novoId: (() => {
    let n = 0;
    return () => `t-${++n}`;
  })(),
  useHistoricoDoCopiloto: () => h.historico,
  useEnviarAoCopiloto: () => ({ mutateAsync: h.enviar, isPending: false }),
  useNovaConversaDoCopiloto: () => ({ mutate: vi.fn(), isPending: false }),
  useConfirmarAcaoDoCopiloto: () => ({ mutateAsync: h.confirmar }),
  useDescartarAcaoDoCopiloto: () => ({ mutate: h.descartar }),
}));

const THREAD = "movepark-hub:whatsapp:whatsapp:1:5511999999999";
const vivo = () => new Date(Date.now() + 5 * 60_000).toISOString();

const RESPOSTA = {
  id: "a1",
  kind: "reply",
  summary: "Responder o cliente pelo WhatsApp.",
  effect_cents: null,
  status: "proposed",
  expires_at: vivo(),
  result: null,
  error: null,
  booking_code: null,
  texto: "Oi, Marcos! Sua reserva segue para as 19h.",
};

const CANCELAR = {
  ...RESPOSTA,
  id: "a2",
  kind: "cancel",
  summary: "Cancelar a reserva MP-ABC123.",
  effect_cents: -12000,
  booking_code: "MP-ABC123",
  texto: null,
};

const render = () => renderWithProviders(<CopilotoDaConversa threadId={THREAD} />, { auth: mockAuth() });

describe("CopilotoDaConversa", () => {
  beforeEach(() => {
    h.enviar.mockReset();
    h.confirmar.mockReset();
    h.descartar.mockReset();
  });

  it("oferece atalhos na primeira conversa", () => {
    render();
    expect(screen.getByText("Resume esta conversa para mim")).toBeTruthy();
    expect(screen.getByText(/só saem quando você confirma/)).toBeTruthy();
  });

  it("manda a pergunta com a conversa aberta e mostra a resposta", async () => {
    h.enviar.mockResolvedValue({ reply: "O cliente quer saber do horário.", used_tools: [], actions: [] });
    const user = userEvent.setup();
    render();
    await user.click(screen.getByText("Resume esta conversa para mim"));
    expect(h.enviar).toHaveBeenCalledWith({ threadId: THREAD, mensagem: "Resume esta conversa para mim" });
    expect(await screen.findByText("O cliente quer saber do horário.")).toBeTruthy();
  });

  it("a resposta ao cliente aparece inteira no cartão e só sai no clique", async () => {
    h.enviar.mockResolvedValue({ reply: "Escrevi a resposta.", used_tools: [], actions: [RESPOSTA] });
    h.confirmar.mockResolvedValue({ status: "executed", resumo: "Mensagem enviada ao cliente.", pix: null });
    const user = userEvent.setup();
    render();
    await user.type(screen.getByLabelText("Mensagem para o copiloto"), "responde ele{Enter}");
    expect((await screen.findByTestId("texto-da-resposta")).textContent).toBe(RESPOSTA.texto);
    // Ação de conversa não fala de dinheiro.
    expect(screen.queryByText("Sem dinheiro envolvido")).toBeNull();
    expect(h.confirmar).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Enviar ao cliente" }));
    expect(h.confirmar).toHaveBeenCalledWith("a1");
    expect(await screen.findByText("Mensagem enviada ao cliente.")).toBeTruthy();
  });

  it("ação de reserva mostra o efeito em reais e pode ser descartada", async () => {
    h.enviar.mockResolvedValue({ reply: "Proposta pronta.", used_tools: [], actions: [CANCELAR] });
    const user = userEvent.setup();
    render();
    await user.type(screen.getByLabelText("Mensagem para o copiloto"), "cancela{Enter}");
    expect(await screen.findByText(/Estorno de R\$ 120,00 ao cliente/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Descartar" }));
    expect(h.descartar).toHaveBeenCalledWith("a2");
    expect(screen.getByText("Descartada.")).toBeTruthy();
    expect(h.confirmar).not.toHaveBeenCalled();
  });

  it("proposta vencida perde o botão", async () => {
    h.enviar.mockResolvedValue({
      reply: "Proposta pronta.",
      used_tools: [],
      actions: [{ ...RESPOSTA, expires_at: new Date(Date.now() - 1000).toISOString() }],
    });
    const user = userEvent.setup();
    render();
    await user.type(screen.getByLabelText("Mensagem para o copiloto"), "responde{Enter}");
    await waitFor(() => expect(screen.getByText(/Proposta vencida/)).toBeTruthy());
    expect(screen.queryByRole("button", { name: "Enviar ao cliente" })).toBeNull();
  });

  it("erro da Edge aparece na tela", async () => {
    h.enviar.mockRejectedValue(new Error("O copiloto está desligado agora."));
    const user = userEvent.setup();
    render();
    await user.type(screen.getByLabelText("Mensagem para o copiloto"), "oi{Enter}");
    expect(await screen.findByText("O copiloto está desligado agora.")).toBeTruthy();
  });
});
