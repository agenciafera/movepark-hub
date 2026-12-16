import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/utils";
import type { NotaDaConversa } from "./api";

const { anotar, apagar } = vi.hoisted(() => ({ anotar: vi.fn(), apagar: vi.fn() }));
vi.mock("./api", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  useAnotarConversa: () => ({ mutate: anotar, isPending: false }),
  useApagarNota: () => ({ mutate: apagar, isPending: false }),
}));

import { FormularioDeNota, NotaNaConversa } from "./NotaInterna";

const nota: NotaDaConversa = {
  id: "n1",
  texto: "Combinado chegar às 18h.",
  autor: "Kallef",
  autor_id: "u1",
  em: "2026-12-08T19:35:00Z",
};

describe("nota interna na conversa", () => {
  it("mostra o texto e quem escreveu", () => {
    renderWithProviders(<NotaNaConversa nota={nota} threadId="t1" minha={false} />);
    expect(screen.getByText("Combinado chegar às 18h.")).toBeInTheDocument();
    expect(screen.getByText(/Nota interna · Kallef/)).toBeInTheDocument();
  });

  it("a troca de atendente vira cartão com quem assumiu e de quem veio, sem apagar", () => {
    renderWithProviders(
      <NotaNaConversa
        nota={{
          ...nota,
          texto: "Kallef assumiu o atendimento",
          autor_id: null,
          tipo: "assumiu",
          atendente: {
            id: "u1",
            nome: "Kallef",
            foto: null,
            email: "kallef@exemplo.com",
            anterior: "Diego",
          },
        }}
        threadId="t1"
        minha
      />,
    );
    expect(screen.getByText("Kallef")).toBeInTheDocument();
    expect(screen.getByText(/assumiu o atendimento/)).toBeInTheDocument();
    expect(screen.getByText(/Antes com Diego/)).toBeInTheDocument();
    expect(screen.getByText(/kallef@exemplo\.com/)).toBeInTheDocument();
    expect(screen.getByText("K")).toBeInTheDocument();
    expect(screen.queryByText(/Nota interna/)).toBeNull();
    expect(screen.queryByRole("button", { name: /apagar/i })).toBeNull();
  });

  it("nota de assumir de backend antigo, sem dados do atendente, ainda aparece", () => {
    renderWithProviders(
      <NotaNaConversa
        nota={{ ...nota, autor: "Diego", autor_id: null, tipo: "assumiu" }}
        threadId="t1"
        minha={false}
      />,
    );
    expect(screen.getByText("Diego")).toBeInTheDocument();
    expect(screen.queryByText(/Antes com/)).toBeNull();
  });

  it("só o autor vê o botão de apagar", () => {
    const { unmount } = renderWithProviders(
      <NotaNaConversa nota={nota} threadId="t1" minha={false} />,
    );
    expect(screen.queryByRole("button", { name: /apagar/i })).toBeNull();
    unmount();
    renderWithProviders(<NotaNaConversa nota={nota} threadId="t1" minha />);
    window.confirm = vi.fn(() => true);
    fireEvent.click(screen.getByRole("button", { name: /apagar/i }));
    expect(apagar).toHaveBeenCalledWith({ threadId: "t1", notaId: "n1" }, expect.anything());
  });

  it("salva a nota aparada e não salva vazia", () => {
    renderWithProviders(<FormularioDeNota threadId="t1" />);
    const botao = screen.getByRole("button", { name: /salvar nota/i });
    expect(botao).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Nota interna"), {
      target: { value: "  cliente pediu reembolso  " },
    });
    fireEvent.click(botao);
    expect(anotar).toHaveBeenCalledWith(
      { threadId: "t1", texto: "cliente pediu reembolso" },
      expect.anything(),
    );
  });
});
