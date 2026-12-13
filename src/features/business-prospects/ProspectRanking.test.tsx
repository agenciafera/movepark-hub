import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/utils";
import type { ProspectRankingPeriod, ProspectRankingRow } from "./api";

// Dados inventados: o repo é público.
const ROWS: ProspectRankingRow[] = [
  {
    user_id: "a",
    full_name: "Ana Lima",
    email: "a@exemplo.com",
    avatar_url: "https://exemplo.com/ana.webp",
    contacted: 8,
    sold: 2,
  },
  {
    user_id: "b",
    full_name: "Bruno Reis",
    email: "b@exemplo.com",
    avatar_url: null,
    contacted: 4,
    sold: 1,
  },
  {
    user_id: "c",
    full_name: null,
    email: "carla@exemplo.com",
    avatar_url: null,
    contacted: 0,
    sold: 0,
  },
];

const ranking = vi.hoisted(() => ({
  calls: [] as string[],
  state: { data: [] as ProspectRankingRow[] | undefined, isLoading: false, isError: false },
}));
vi.mock("./api", () => ({
  useProspectRanking: (period: ProspectRankingPeriod, enabled: boolean) => {
    if (enabled) ranking.calls.push(period);
    return ranking.state;
  },
}));

import { ProspectRanking } from "./ProspectRanking";

describe("ProspectRanking", () => {
  beforeEach(() => {
    ranking.calls = [];
    ranking.state = { data: ROWS, isLoading: false, isError: false };
  });

  it("mostra colocação, foto e as duas barras proporcionais ao maior da lista", () => {
    renderWithProviders(<ProspectRanking userId="b" open onOpenChange={() => {}} />);
    const ana = screen.getByTestId("prospect-rank-a");
    expect(within(ana).getByLabelText("1º lugar")).toBeTruthy();
    expect(ana.querySelector("img")?.getAttribute("src")).toBe("https://exemplo.com/ana.webp");
    expect(within(ana).getByText("8 contatados")).toBeTruthy();
    expect(within(ana).getByText("2 vendidos")).toBeTruthy();

    const bruno = screen.getByTestId("prospect-rank-b");
    expect(within(bruno).getByText("(você)")).toBeTruthy();
    expect(within(bruno).getByText("1 vendido")).toBeTruthy();
    const bars = bruno.querySelectorAll<HTMLDivElement>(".rounded-full.h-full");
    expect([...bars].map((b) => b.style.width)).toEqual(["50%", "50%"]);

    // Sem nome no perfil, aparece o começo do e-mail; sem nada no período, sem colocação.
    const carla = screen.getByTestId("prospect-rank-c");
    expect(within(carla).getByText("carla")).toBeTruthy();
    expect(within(carla).getByLabelText("Sem colocação")).toBeTruthy();
  });

  it("cada barra leva a cor da legenda: trilho claro, preenchimento cheio e número", () => {
    renderWithProviders(<ProspectRanking userId={null} open onOpenChange={() => {}} />);
    const contacted = screen.getAllByTestId("rank-bar-contacted");
    const sold = screen.getAllByTestId("rank-bar-sold");
    expect(contacted).toHaveLength(3);
    expect(sold).toHaveLength(3);
    // Quem está zerado também mostra o trilho colorido, para dar para ler qual barra é qual.
    const zeroTrack = contacted[2].firstElementChild as HTMLElement;
    expect(zeroTrack.className).toContain("bg-mp-indigo/15");
    expect((zeroTrack.firstElementChild as HTMLElement).className).toContain("bg-mp-indigo");
    expect(contacted[2].querySelector(".text-mp-indigo")?.textContent).toBe("0");
    expect((sold[2].firstElementChild as HTMLElement).className).toContain("bg-success/15");
    expect(sold[2].querySelector(".text-success")?.textContent).toBe("0");
  });

  it("começa no mês e troca o período", () => {
    renderWithProviders(<ProspectRanking userId={null} open onOpenChange={() => {}} />);
    expect(ranking.calls.at(-1)).toBe("month");
    fireEvent.click(screen.getByRole("button", { name: "Semana" }));
    expect(ranking.calls.at(-1)).toBe("week");
    expect(screen.getByRole("button", { name: "Semana" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
  });

  it("fecha pelo X da gaveta", () => {
    const onOpenChange = vi.fn();
    renderWithProviders(<ProspectRanking userId={null} open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByRole("button", { name: /close|fechar/i }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("fechada, não busca o ranking nem mostra nada", () => {
    renderWithProviders(<ProspectRanking userId={null} open={false} onOpenChange={() => {}} />);
    expect(screen.queryByTestId("prospect-ranking")).toBeNull();
  });

  it("lista vazia e erro têm mensagem própria", () => {
    ranking.state = { data: [], isLoading: false, isError: false };
    const { unmount } = renderWithProviders(
      <ProspectRanking userId={null} open onOpenChange={() => {}} />,
    );
    expect(screen.getByText("Ninguém no ranking ainda.")).toBeTruthy();
    unmount();
    ranking.state = { data: undefined, isLoading: false, isError: true };
    renderWithProviders(<ProspectRanking userId={null} open onOpenChange={() => {}} />);
    expect(screen.getByText("Não foi possível carregar o ranking.")).toBeTruthy();
  });
});
