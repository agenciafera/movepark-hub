import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { PROSPECT_WON_EVENT } from "./prospectCelebration.logic";
import { renderWithProviders } from "@/test/utils";
import type { ProspectListItem } from "./api";
import { ProspectWorkspace } from "./ProspectWorkspace";

// Dados inventados: o repo é público.
const LEAD = {
  id: "a",
  nome_fantasia: "Park A",
  razao_social: null,
  cnpj: "11.222.333/0001-81",
  aeroporto: "GRU",
  destination_id: null,
  destination_name: null,
  whatsapp_comercial: null,
  email: null,
  status: "novo",
  status_changed_at: "2026-12-10T00:00:00Z",
  responsible_id: null,
  responsible_name: "Ana Lima",
  converted_company_id: null,
  converted_at: null,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  note_count: 0,
  open_reminder_count: 0,
  next_reminder_at: null,
  socio_admin: null,
  responsible_avatar_url: null,
} as ProspectListItem;

// O mutate do teste confirma na hora, como se o banco tivesse aceitado.
const mutate = vi.hoisted(() =>
  vi.fn((_vars: unknown, opts?: { onSuccess?: () => void }) => opts?.onSuccess?.()),
);
vi.mock("./api", () => ({
  useBusinessProspects: () => ({ data: [LEAD], isLoading: false }),
  useProspectTeam: () => ({ data: [] }),
  useMoveProspect: () => ({ mutate }),
  useProspectGoal: () => ({ data: [] }),
  useProspectRanking: () => ({ data: [], isLoading: false, isError: false }),
  useProspectGoalConfig: () => ({ data: undefined }),
  useSetProspectGoal: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
// Os painéis têm teste próprio; aqui só importa o quadro.
vi.mock("./ProspectDrawer", () => ({ ProspectDrawer: () => null }));
vi.mock("./ProspectCreateSheet", () => ({ ProspectCreateSheet: () => null }));
vi.mock("./ProspectSellersDialog", () => ({ ProspectSellersDialog: () => null }));

describe("ProspectWorkspace", () => {
  it("o botão Tela cheia fica colado no alternador de visão, como em Solicitações", () => {
    renderWithProviders(<ProspectWorkspace />);
    const toggle = screen.getByTestId("prospect-fullscreen-toggle");
    expect(toggle.textContent).toBe("Tela cheia");
    expect(toggle.parentElement?.contains(screen.getByLabelText("Ver em kanban"))).toBe(true);
  });

  it("liga e desliga a tela cheia pelo mesmo botão", () => {
    renderWithProviders(<ProspectWorkspace />);
    expect(screen.queryByTestId("prospect-fullscreen")).toBeNull();
    fireEvent.click(screen.getByTestId("prospect-fullscreen-toggle"));
    expect(screen.getByTestId("prospect-fullscreen")).toBeTruthy();
    expect(screen.getByTestId("prospect-kanban").dataset.fullscreen).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /sair da tela cheia/i }));
    expect(screen.queryByTestId("prospect-fullscreen")).toBeNull();
  });

  it("o ranking fica ao lado do quadro e o botão fecha e reabre, lembrando a escolha", () => {
    window.localStorage.removeItem("prospect-ranking-open");
    const { unmount } = renderWithProviders(<ProspectWorkspace />);
    expect(screen.getByTestId("prospect-ranking")).toBeTruthy();
    fireEvent.click(screen.getByTestId("prospect-ranking-toggle"));
    expect(screen.queryByTestId("prospect-ranking")).toBeNull();
    expect(window.localStorage.getItem("prospect-ranking-open")).toBe("0");
    unmount();
    renderWithProviders(<ProspectWorkspace />);
    expect(screen.queryByTestId("prospect-ranking")).toBeNull();
    fireEvent.click(screen.getByTestId("prospect-ranking-toggle"));
    expect(screen.getByTestId("prospect-ranking")).toBeTruthy();
    window.localStorage.removeItem("prospect-ranking-open");
  });

  it("arrastar o lead para Fechado comemora a venda depois que o banco confirma", () => {
    const won: string[] = [];
    const onWon = (e: Event) => won.push((e as CustomEvent<{ name: string }>).detail.name);
    window.addEventListener(PROSPECT_WON_EVENT, onWon);
    renderWithProviders(<ProspectWorkspace />);

    fireEvent.dragStart(screen.getByTestId("prospect-card-a"));
    fireEvent.dragOver(screen.getByTestId("prospect-col-reuniao"));
    fireEvent.drop(screen.getByTestId("prospect-col-reuniao"));
    expect(won).toEqual([]);

    fireEvent.dragStart(screen.getByTestId("prospect-card-a"));
    fireEvent.dragOver(screen.getByTestId("prospect-col-ganho"));
    fireEvent.drop(screen.getByTestId("prospect-col-ganho"));
    window.removeEventListener(PROSPECT_WON_EVENT, onWon);

    expect(mutate).toHaveBeenLastCalledWith({ id: "a", status: "ganho" }, expect.anything());
    expect(won).toEqual(["Park A"]);
    expect(screen.getByTestId("prospect-celebration")).toBeTruthy();
    expect(screen.getByText("Mandou bem demais, Ana.")).toBeTruthy();
  });
});
