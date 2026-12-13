import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/test/utils";
import type { ProspectTeamGoal } from "./api";

const TEAM: ProspectTeamGoal = {
  period: "week",
  target_per_person: 5,
  people: 6,
  team_target: 30,
  done: 10,
  period_start: "2026-12-07",
  period_end: "2026-12-14",
};
// Quinta ao meio-dia: metade da semana passou, então o ritmo pede 15 contatos.
const NOW = new Date(2026, 11, 10, 12);

const goal = vi.hoisted(() => ({
  data: undefined as ProspectTeamGoal | null | undefined,
  isError: false,
}));
const setGoal = vi.hoisted(() => vi.fn());
vi.mock("./api", () => ({
  useProspectTeamGoal: () => goal,
  useProspectGoalConfig: () => ({ data: { period: "week", target: 5 } }),
  useSetProspectGoal: () => ({ mutateAsync: setGoal, isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ProspectGoalBar } from "./ProspectGoalBar";

describe("ProspectGoalBar (meta da equipe)", () => {
  beforeEach(() => {
    goal.data = TEAM;
    goal.isError = false;
    setGoal.mockReset().mockResolvedValue(undefined);
  });

  it("abaixo do ritmo: barra única vermelha, carinha triste, percentual e o que falta", () => {
    renderWithProviders(<ProspectGoalBar isAdmin={false} now={NOW} />);
    const bar = screen.getByTestId("prospect-goal");
    expect(bar.getAttribute("data-on-track")).toBe("false");
    expect(screen.getAllByRole("progressbar")).toHaveLength(1);
    expect(screen.getByRole("img", { name: "Equipe abaixo do ritmo da meta" })).toBeTruthy();
    expect(screen.getByText("10 de 30 contatos na semana")).toBeTruthy();
    expect(screen.getByText("33%")).toBeTruthy();
    expect(screen.getByText("Abaixo do ritmo. Faltam 20 até domingo")).toBeTruthy();
    expect(screen.getByTestId("prospect-goal-pace").style.left).toBe("50%");
    expect(bar.getAttribute("title")).toBe("Meta de 5 contatos por semana por pessoa, 6 pessoas");
    expect(screen.queryByTestId("prospect-goal-edit")).toBeNull();
  });

  it("no ritmo fica verde e sorrindo; meta batida some com o traço do ritmo", () => {
    goal.data = { ...TEAM, done: 16 };
    const { unmount } = renderWithProviders(<ProspectGoalBar isAdmin={false} now={NOW} />);
    expect(screen.getByRole("img", { name: "Equipe no ritmo da meta" })).toBeTruthy();
    expect(screen.getByText("No ritmo. Faltam 14 até domingo")).toBeTruthy();
    unmount();
    goal.data = { ...TEAM, done: 31 };
    renderWithProviders(<ProspectGoalBar isAdmin={false} now={NOW} />);
    expect(screen.getByText("Meta batida!")).toBeTruthy();
    expect(screen.getByText("103%")).toBeTruthy();
    expect(screen.queryByTestId("prospect-goal-pace")).toBeNull();
  });

  it("a barra inteira é a meta em tom claro e o realizado vem por cima no tom cheio", () => {
    const { unmount } = renderWithProviders(<ProspectGoalBar isAdmin={false} now={NOW} />);
    expect(screen.getByTestId("prospect-goal-track").className).toContain("bg-error/15");
    const fill = screen.getByTestId("prospect-goal-fill");
    expect(fill.className).toContain("bg-error");
    expect(fill.className).not.toContain("bg-error/");
    expect(fill.style.width).toBe("33%");
    unmount();
    goal.data = { ...TEAM, done: 16 };
    renderWithProviders(<ProspectGoalBar isAdmin={false} now={NOW} />);
    expect(screen.getByTestId("prospect-goal-track").className).toContain("bg-success/20");
    expect(screen.getByTestId("prospect-goal-fill").className).toContain("bg-success");
  });

  it("admin ajusta a meta por pessoa", async () => {
    renderWithProviders(<ProspectGoalBar isAdmin now={NOW} />);
    fireEvent.click(screen.getByTestId("prospect-goal-edit"));
    const input = (await screen.findByLabelText("Contatos por pessoa")) as HTMLInputElement;
    expect(input.value).toBe("5");
    fireEvent.change(input, { target: { value: "0" } });
    expect(screen.getByText("Digite um número de 1 a 1000.")).toBeTruthy();
    fireEvent.change(input, { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar meta" }));
    await waitFor(() => expect(setGoal).toHaveBeenCalledWith({ period: "week", target: 8 }));
  });

  it("sem ninguém com meta: some para o vendedor, e o admin vê o aviso", () => {
    goal.data = { ...TEAM, people: 0, team_target: 0, done: 0 };
    const { unmount } = renderWithProviders(<ProspectGoalBar isAdmin={false} now={NOW} />);
    expect(screen.queryByTestId("prospect-goal")).toBeNull();
    unmount();
    renderWithProviders(<ProspectGoalBar isAdmin now={NOW} />);
    expect(screen.getByText(/Ninguém com meta ainda/)).toBeTruthy();
  });

  it("erro de leitura não ocupa espaço no quadro", () => {
    goal.data = undefined;
    goal.isError = true;
    renderWithProviders(<ProspectGoalBar isAdmin now={NOW} />);
    expect(screen.queryByTestId("prospect-goal")).toBeNull();
  });
});
