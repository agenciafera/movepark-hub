import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/test/utils";
import type { ProspectGoalRow } from "./api";

// Dados inventados: o repo é público.
const ROW = {
  period: "week",
  target: 5,
  period_start: "2026-12-07",
  period_end: "2026-12-14",
  avatar_url: null,
} as const;
const ME: ProspectGoalRow = {
  ...ROW,
  user_id: "me",
  full_name: "Vendedora Teste",
  email: "v@exemplo.com",
  done: 2,
  prev_done: 3,
};
const OTHER: ProspectGoalRow = {
  ...ROW,
  user_id: "other",
  full_name: "Outro Vendedor",
  email: "o@exemplo.com",
  done: 6,
  prev_done: 5,
};

const goal = vi.hoisted(() => ({ data: [] as ProspectGoalRow[] | undefined, isError: false }));
const setGoal = vi.hoisted(() => vi.fn());
vi.mock("./api", () => ({
  useProspectGoal: () => goal,
  useProspectGoalConfig: () => ({ data: { period: "week", target: 5 } }),
  useSetProspectGoal: () => ({ mutateAsync: setGoal, isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ProspectGoalBar } from "./ProspectGoalBar";

describe("ProspectGoalBar", () => {
  beforeEach(() => {
    goal.data = [ME];
    goal.isError = false;
    setGoal.mockReset().mockResolvedValue(undefined);
  });

  it("vendedor abaixo da meta: barra vermelha, carinha triste e o que falta", () => {
    renderWithProviders(<ProspectGoalBar isAdmin={false} userId="me" />);
    const row = screen.getByTestId("prospect-goal-me");
    expect(row.getAttribute("data-met")).toBe("false");
    expect(screen.getByText("Você")).toBeTruthy();
    expect(screen.getByText("2 de 5")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Meta não batida" })).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("2");
    expect(row.querySelector("[role=progressbar] > div")?.className).toContain("bg-error");
    expect(screen.getByText("Faltam 3 contatos até domingo. Semana passada: 3 de 5")).toBeTruthy();
    expect(screen.queryByTestId("prospect-goal-edit")).toBeNull();
  });

  it("meta batida fica verde e sorrindo", () => {
    goal.data = [OTHER];
    renderWithProviders(<ProspectGoalBar isAdmin={false} userId="other" />);
    expect(screen.getByTestId("prospect-goal-other").getAttribute("data-met")).toBe("true");
    expect(screen.getByRole("img", { name: "Meta batida" })).toBeTruthy();
    expect(screen.getByText("Meta batida!")).toBeTruthy();
  });

  it("admin vê todo mundo, quantos estão abaixo e ajusta a meta", async () => {
    goal.data = [ME, OTHER];
    renderWithProviders(<ProspectGoalBar isAdmin userId="admin" />);
    expect(screen.getByText("Vendedora Teste")).toBeTruthy();
    expect(screen.getByText("Outro Vendedor")).toBeTruthy();
    expect(screen.getByText("1 abaixo da meta")).toBeTruthy();

    fireEvent.click(screen.getByTestId("prospect-goal-edit"));
    const input = (await screen.findByLabelText("Contatos")) as HTMLInputElement;
    expect(input.value).toBe("5");
    fireEvent.change(input, { target: { value: "0" } });
    expect(screen.getByText("Digite um número de 1 a 1000.")).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Salvar meta" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.change(input, { target: { value: "8" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar meta" }));
    await waitFor(() => expect(setGoal).toHaveBeenCalledWith({ period: "week", target: 8 }));
  });

  it("sem meta para o vendedor ou com erro de leitura, não ocupa espaço no quadro", () => {
    goal.data = [];
    const { container, unmount } = renderWithProviders(
      <ProspectGoalBar isAdmin={false} userId="me" />,
    );
    expect(container.querySelector("[data-testid=prospect-goal]")).toBeNull();
    unmount();
    goal.data = undefined;
    goal.isError = true;
    renderWithProviders(<ProspectGoalBar isAdmin userId="admin" />);
    expect(screen.queryByTestId("prospect-goal")).toBeNull();
  });
});
