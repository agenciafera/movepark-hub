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
  useProspectTeamGoal: () => ({ data: null }),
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

  it("na lista, o contato mostra só WhatsApp e e-mail, e o responsável vem com avatar", () => {
    const original = { ...LEAD };
    Object.assign(LEAD, {
      whatsapp_comercial:
        "(11) 94780-9815 e (11) 97052-2110 (https://api.whatsapp.com/send?phone=5511947809815 em site.com.br)",
      email: "contato@site.com.br (site.com.br)",
      responsible_avatar_url: "https://exemplo.com/ana.webp",
    });
    try {
      renderWithProviders(<ProspectWorkspace />);
      fireEvent.click(screen.getByLabelText("Ver em lista"));
      const contact = screen.getByTestId("prospect-row-contact-a");
      expect(contact.textContent).toBe("(11) 94780-9815(11) 97052-2110contato@site.com.br");
      expect(contact.textContent).not.toContain("site.com.br)");
      const resp = screen.getByTestId("prospect-row-responsible-a");
      expect(resp.textContent).toContain("Ana Lima");
      expect(resp.querySelector("img")?.getAttribute("src")).toBe("https://exemplo.com/ana.webp");
    } finally {
      Object.assign(LEAD, original);
    }
  });

  it("cabeçalho enxuto: título na mesma linha dos botões e filtros numa faixa de 36px", () => {
    renderWithProviders(<ProspectWorkspace />);
    fireEvent.click(screen.getByTestId("prospect-fullscreen-toggle"));
    // O título divide a linha com o alternador de visão, sem a linha "quadro em tela cheia".
    const title = screen.getByRole("heading", { name: "Prospecção" });
    expect(title.parentElement?.contains(screen.getByTestId("prospect-fullscreen-toggle"))).toBe(
      true,
    );
    expect(screen.queryByText("quadro em tela cheia")).toBeNull();
    // Busca e responsável na altura dos botões pequenos, aeroportos e contagem na mesma faixa.
    const filters = screen.getByTestId("prospect-filters");
    expect(screen.getByLabelText("Buscar lead").className).toContain("h-9");
    expect(screen.getByLabelText("Filtrar por responsável").className).toContain("h-9");
    expect(filters.contains(screen.getByRole("group", { name: "Filtrar por aeroporto" }))).toBe(
      true,
    );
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

  it("o ranking começa fechado e abre pelo botão do cabeçalho ou pela aba da borda", () => {
    renderWithProviders(<ProspectWorkspace />);
    expect(screen.queryByTestId("prospect-ranking")).toBeNull();
    fireEvent.click(screen.getByTestId("prospect-ranking-tab"));
    expect(screen.getByTestId("prospect-ranking")).toBeTruthy();
    expect(screen.queryByTestId("prospect-ranking-tab")).toBeNull();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(screen.queryByTestId("prospect-ranking")).toBeNull();
    fireEvent.click(screen.getByTestId("prospect-ranking-toggle"));
    expect(screen.getByTestId("prospect-ranking")).toBeTruthy();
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
