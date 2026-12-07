import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TerminalDistancesView } from "./TerminalDistances";
import type { TerminalDistance } from "./api";

const terminals: TerminalDistance[] = [
  { point_name: "Terminal 1", point_type: "terminal", distance_km: 1.49, is_nearest: false },
  { point_name: "Terminal 2", point_type: "terminal", distance_km: 0.48, is_nearest: true },
  { point_name: "Terminal 3", point_type: "terminal", distance_km: 0.89, is_nearest: false },
];

describe("TerminalDistancesView — distância por terminal (PRD-09)", () => {
  it("lista todos os terminais e marca o mais próximo", () => {
    render(<TerminalDistancesView terminals={terminals} />);
    expect(screen.getByText("Terminal 1")).toBeInTheDocument();
    expect(screen.getByText("Terminal 2")).toBeInTheDocument();
    expect(screen.getByText("Terminal 3")).toBeInTheDocument();
    expect(screen.getByText("mais perto")).toBeInTheDocument();
    // distância formatada (sub-1km vira metros)
    expect(screen.getByText(/480 m/)).toBeInTheDocument();
  });

  it("não renderiza nada quando o destino não tem terminais", () => {
    const { container } = render(<TerminalDistancesView terminals={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  /* Diagnóstico de 03/12/2026: as distâncias eram tocadas sem resposta. O chip agora abre
     a explicação com a van e o trajeto. */
  it("tocar num terminal abre a explicação com a van e o trajeto no Google Maps", async () => {
    const user = userEvent.setup();
    render(
      <TerminalDistancesView
        terminals={terminals}
        unidade={{
          latitude: -23.43,
          longitude: -46.47,
          destinoNome: "Aeroporto Internacional de Guarulhos",
          shuttleToTerminalMinutes: 10,
          shuttleFrequencyMinutes: 15,
        }}
      />,
    );
    await user.click(screen.getByRole("button", { name: /Terminal 2/ }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/Terminal 2 a 480 m/);
    expect(dialog).toHaveTextContent(/leva cerca de 10 min/);
    const link = screen.getByRole("link", { name: /Ver trajeto no Google Maps/ });
    expect(link.getAttribute("href")).toContain("destination=Terminal+2%2C+Aeroporto");
  });

  it("sem coordenadas da unidade, o diálogo não oferece trajeto", async () => {
    const user = userEvent.setup();
    render(<TerminalDistancesView terminals={terminals} />);
    await user.click(screen.getByRole("button", { name: /Terminal 1/ }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Google Maps/ })).toBeNull();
  });
});
