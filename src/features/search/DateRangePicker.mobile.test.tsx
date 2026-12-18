import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/test/utils";
import { DateRangePicker } from "./DateRangePicker";
import { useIsMobile } from "@/hooks/useMediaQuery";

vi.mock("@/hooks/useMediaQuery", () => ({
  useIsMobile: vi.fn(),
}));

/**
 * Diagnóstico de UX de 03/12/2026 (Clarity, ficha Pare Seguro no celular): os dias do
 * calendário e o botão Aplicar eram os elementos com mais cliques mortos da página. O
 * Aplicar ficava apagado até a saída ser escolhida, e a pessoa tocava nele sem resposta.
 *
 * No celular o painel vira uma folha em tela cheia e o Aplicar fica sempre ativo: com a
 * escolha pela metade ele responde com a dica do que falta, em vez de ignorar o toque.
 */
describe("DateRangePicker no celular", () => {
  beforeEach(() => {
    vi.mocked(useIsMobile).mockReturnValue(true);
  });

  it("abre numa folha em tela cheia (dialog), e não no popover ancorado", () => {
    renderWithProviders(<DateRangePicker from={null} to={null} onChange={() => {}} />);
    fireEvent.click(screen.getAllByText("Check-in")[0]);

    const folha = screen.getByRole("dialog");
    expect(folha).toBeInTheDocument();
    expect(folha.className).toContain("h-[100dvh]");
    expect(document.querySelector("[data-radix-popper-content-wrapper]")).toBeNull();
    expect(screen.getByText("Quando você viaja?")).toBeInTheDocument();
  });

  it("o Aplicar nunca fica apagado: com só a entrada escolhida, ele diz o que falta", () => {
    const onChange = vi.fn();
    renderWithProviders(
      <DateRangePicker from={new Date("2027-01-10T08:00:00")} to={null} onChange={onChange} />,
    );
    fireEvent.click(screen.getAllByText("Check-in")[0]);

    const aplicar = screen.getByRole("button", { name: "Aplicar" });
    expect(aplicar).toBeEnabled();
    fireEvent.click(aplicar);

    expect(screen.getByRole("status")).toHaveTextContent("Agora escolha a data de saída");
    // O painel continua aberto para a pessoa terminar a escolha.
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("com entrada e saída, o Aplicar fecha a folha", () => {
    renderWithProviders(
      <DateRangePicker
        from={new Date("2027-01-10T08:00:00")}
        to={new Date("2027-01-12T18:00:00")}
        onChange={() => {}}
      />,
    );
    fireEvent.click(screen.getAllByText("Check-in")[0]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("a barra do Aplicar fica fora da região que rola e respeita a safe area", () => {
    renderWithProviders(<DateRangePicker from={null} to={null} onChange={() => {}} />);
    fireEvent.click(screen.getAllByText("Check-in")[0]);

    const aplicar = screen.getByRole("button", { name: "Aplicar" });
    const barra = aplicar.closest(".shrink-0") as HTMLElement;
    expect(barra).toBeTruthy();
    expect(barra.className).toContain("pb-[max(0.75rem,var(--safe-bottom))]");
    const rolagem = document.querySelector(".overflow-y-auto");
    expect(rolagem).toBeTruthy();
    expect(rolagem!.contains(aplicar)).toBe(false);
  });

  /* "Ver outras datas" do aviso de esgotado da ficha: abre o painel por fora, sem toque no campo. */
  it("openSignal: o valor da montagem não abre; a mudança abre a folha", () => {
    function Caso() {
      const [sinal, setSinal] = React.useState(3);
      return (
        <>
          <button type="button" onClick={() => setSinal((n) => n + 1)}>
            abrir por fora
          </button>
          <DateRangePicker from={null} to={null} onChange={() => {}} openSignal={sinal} />
        </>
      );
    }
    renderWithProviders(<Caso />);
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "abrir por fora" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    // Fechou, e um novo sinal abre de novo.
    fireEvent.click(screen.getByRole("button", { name: "Aplicar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "abrir por fora", hidden: true }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("openSignal no desktop abre o popover ancorado, e não a folha", () => {
    vi.mocked(useIsMobile).mockReturnValue(false);
    function Caso() {
      const [sinal, setSinal] = React.useState(0);
      return (
        <>
          <button type="button" onClick={() => setSinal((n) => n + 1)}>
            abrir por fora
          </button>
          <DateRangePicker from={null} to={null} onChange={() => {}} openSignal={sinal} />
        </>
      );
    }
    renderWithProviders(<Caso />);
    expect(document.querySelector("[data-radix-popper-content-wrapper]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "abrir por fora" }));
    expect(document.querySelector("[data-radix-popper-content-wrapper]")).not.toBeNull();
  });

  it("no celular a folha nunca rola a página, nem na barra que liga scrollToFit", () => {
    const scrollBy = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    try {
      renderWithProviders(
        <DateRangePicker from={null} to={null} onChange={() => {}} scrollToFit />,
      );
      fireEvent.click(screen.getAllByText("Check-in")[0]);

      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(scrollBy).not.toHaveBeenCalled();
    } finally {
      scrollBy.mockRestore();
    }
  });
});
