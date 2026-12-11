import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AirportFilter, AirportTag } from "./ProspectAirport";
import { airportColor } from "./prospectAirportColors";

const AIRPORTS = [
  { code: "GRU", count: 13 },
  { code: "VCP", count: 2 },
];

/** O navegador devolve a cor em rgb(); compara pelo mesmo caminho. */
function rgb(hex: string): string {
  const el = document.createElement("div");
  el.style.color = hex;
  return el.style.color;
}

describe("AirportFilter", () => {
  it("um botão por aeroporto com a quantidade, e Todos ligado quando nada está escolhido", () => {
    render(
      <AirportFilter airports={AIRPORTS} selected={[]} onToggle={() => {}} onAll={() => {}} />,
    );
    expect(screen.getByTestId("airport-filter-GRU").textContent).toBe("GRU13");
    expect(screen.getByTestId("airport-filter-VCP").textContent).toBe("VCP2");
    expect(screen.getByRole("button", { name: "Todos" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("o aeroporto ligado fica na cor dele e Todos desliga", () => {
    render(
      <AirportFilter airports={AIRPORTS} selected={["VCP"]} onToggle={() => {}} onAll={() => {}} />,
    );
    const vcp = screen.getByTestId("airport-filter-VCP");
    expect(vcp.getAttribute("aria-pressed")).toBe("true");
    expect(vcp.style.backgroundColor).toBe(rgb(airportColor("VCP").bg));
    expect(screen.getByTestId("airport-filter-GRU").getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: "Todos" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
  });

  it("clicar liga o aeroporto e Todos limpa", () => {
    const onToggle = vi.fn();
    const onAll = vi.fn();
    render(
      <AirportFilter airports={AIRPORTS} selected={["GRU"]} onToggle={onToggle} onAll={onAll} />,
    );
    fireEvent.click(screen.getByTestId("airport-filter-VCP"));
    expect(onToggle).toHaveBeenCalledWith("VCP");
    fireEvent.click(screen.getByRole("button", { name: "Todos" }));
    expect(onAll).toHaveBeenCalled();
  });
});

describe("AirportTag", () => {
  it("mostra a sigla em maiúscula na cor do aeroporto", () => {
    render(<AirportTag code="gru" />);
    const tag = screen.getByTestId("airport-tag");
    expect(tag.textContent).toBe("GRU");
    expect(tag.style.color).toBe(rgb(airportColor("GRU").fg));
  });
});
