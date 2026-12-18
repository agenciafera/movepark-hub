import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ListingStickyBar } from "./ListingStickyBar";
import type { ReservationSummary } from "./reservation.logic";

function summary(over: Partial<ReservationSummary> = {}): ReservationSummary {
  return {
    canReserve: true,
    total: 162.9,
    days: 5,
    from: new Date("2026-07-22T22:00:00Z"),
    to: new Date("2026-07-29T08:00:00Z"),
    cancellationLine: "Cancelamento grátis até 24h",
    ...over,
  };
}

describe("ListingStickyBar", () => {
  it("com datas escolhidas mostra o TOTAL da reserva (não 'A partir de')", () => {
    render(
      <ListingStickyBar summary={summary()} basePrice={30} onReserve={() => {}} />,
    );

    expect(screen.getByText("Total")).toBeInTheDocument();
    // O total é da estadia inteira, e a barra diz de quantas diárias.
    expect(screen.getByText(/5 diárias/)).toBeInTheDocument();
    expect(screen.getByText("R$ 162,90")).toBeInTheDocument();
    expect(screen.getByText("Cancelamento grátis até 24h")).toBeInTheDocument();
    expect(screen.queryByText("A partir de")).not.toBeInTheDocument();
  });

  it("respeita a safe area no rodapé (não gruda na borda de baixo do celular)", () => {
    const { container } = render(
      <ListingStickyBar summary={summary()} basePrice={30} onReserve={() => {}} />,
    );
    const bar = container.querySelector("div.fixed");
    expect(bar?.className).toContain("pb-[max(0.75rem,var(--safe-bottom))]");
  });

  it("sem datas cai no 'A partir de' com o preço de balcão", () => {
    render(
      <ListingStickyBar
        summary={summary({ canReserve: false, total: 30 })}
        basePrice={30}
        onReserve={() => {}}
      />,
    );

    expect(screen.getByText("A partir de")).toBeInTheDocument();
    expect(screen.getByText("R$ 30,00")).toBeInTheDocument();
    expect(screen.queryByText("Total")).not.toBeInTheDocument();
  });

  it("sem datas e sem preço de balcão convida a escolher as datas (nada de R$ 0,00)", () => {
    render(
      <ListingStickyBar
        summary={summary({ canReserve: false, total: 0 })}
        basePrice={0}
        onReserve={() => {}}
      />,
    );

    expect(screen.getByText("Escolha as datas")).toBeInTheDocument();
    expect(screen.queryByText("R$ 0,00")).not.toBeInTheDocument();
    expect(screen.queryByText("A partir de")).not.toBeInTheDocument();
  });

  it("aciona onReserve ao tocar em Reservar", async () => {
    const onReserve = vi.fn();
    const user = userEvent.setup();
    render(<ListingStickyBar summary={summary()} basePrice={30} onReserve={onReserve} />);

    await user.click(screen.getByRole("button", { name: "Reservar" }));
    expect(onReserve).toHaveBeenCalledOnce();
  });

  /* A WhatsappBubble lê `--sticky-bar-space` pra saber se precisa subir. Publicar
     a altura é o que faz ela detectar a barra; zerar no unmount é o que faz a
     bolinha descer de novo ao sair da página da unidade (regressão: sem o zero
     no cleanup, a bolinha ficava presa lá em cima em toda página seguinte). */
  it("publica a própria altura em --sticky-bar-space e zera ao desmontar", () => {
    const { unmount } = render(
      <ListingStickyBar summary={summary()} basePrice={30} onReserve={() => {}} />,
    );

    const altura = document.documentElement.style.getPropertyValue("--sticky-bar-space");
    expect(altura).toMatch(/^\d+px$/);

    unmount();
    expect(document.documentElement.style.getPropertyValue("--sticky-bar-space")).toBe("0px");
  });

  /* Esgotado, "Reservar" só rolava até um botão apagado. A barra passa a dizer o estado e a
     oferecer a ação que resolve: trocar as datas. */
  it("período esgotado: troca 'Reservar' por 'Ver outras datas' e abre o calendário", async () => {
    const onReserve = vi.fn();
    const onChangeDates = vi.fn();
    const user = userEvent.setup();
    render(
      <ListingStickyBar
        summary={summary({ canReserve: false, soldOut: true, total: 30 })}
        basePrice={30}
        onReserve={onReserve}
        onChangeDates={onChangeDates}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Esgotado pro seu período");
    expect(screen.queryByRole("button", { name: "Reservar" })).not.toBeInTheDocument();
    expect(screen.queryByText("A partir de")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Ver outras datas" }));
    expect(onChangeDates).toHaveBeenCalledOnce();
    expect(onReserve).not.toHaveBeenCalled();
  });

  it("esgotado sem onChangeDates cai no onReserve (compatibilidade)", async () => {
    const onReserve = vi.fn();
    const user = userEvent.setup();
    render(
      <ListingStickyBar
        summary={summary({ canReserve: false, soldOut: true })}
        basePrice={30}
        onReserve={onReserve}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Ver outras datas" }));
    expect(onReserve).toHaveBeenCalledOnce();
  });

  it("resumo sem soldOut (publicador antigo) segue com 'Reservar'", () => {
    render(
      <ListingStickyBar summary={summary({ canReserve: false })} basePrice={30} onReserve={() => {}} />,
    );
    expect(screen.getByRole("button", { name: "Reservar" })).toBeInTheDocument();
  });
});
