import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { mockAuth, mockSession, renderWithProviders } from "@/test/utils";
import OperatorDashboard from "./OperatorDashboard";

/**
 * ADR-005: o painel espelha o escopo, igual à sidebar. Achado da verificação da Q-015
 * (blindar a visão do parceiro sensível). O papel Operação não vê dinheiro; o Financeiro
 * não vê avaliações.
 */
function renderWithScopes(scopes: string[]) {
  const set = new Set(scopes);
  return renderWithProviders(<OperatorDashboard />, {
    auth: mockAuth({
      session: mockSession("company_operator"),
      effectiveCompanyIds: ["c1"],
      hasScope: (s) => set.has(s),
    }),
    route: "/operator",
  });
}

const ALL = [
  "finance:read",
  "finance:write",
  "payouts:read",
  "reviews:read",
  "bookings:read",
  "occupancy:read",
];

describe("OperatorDashboard: escopo dos cards", () => {
  it("com finance/payouts/reviews: mostra dinheiro e avaliações", () => {
    renderWithScopes(ALL);
    expect(screen.getByText("Receita do período")).toBeInTheDocument();
    expect(screen.getByText("Saldo a repassar")).toBeInTheDocument();
    expect(screen.getByText("Avaliações")).toBeInTheDocument();
  });

  it("papel Operação (sem finance/payouts/reviews): esconde dinheiro e avaliações", () => {
    renderWithScopes(["bookings:read", "occupancy:read"]);
    // Operacional continua
    expect(screen.getByText("Reservas pagas")).toBeInTheDocument();
    expect(screen.getByText("Ocupação")).toBeInTheDocument();
    expect(screen.getByText("Agenda do dia")).toBeInTheDocument();
    // Dinheiro some
    expect(screen.queryByText("Receita do período")).not.toBeInTheDocument();
    expect(screen.queryByText("RevPAR")).not.toBeInTheDocument();
    expect(screen.queryByText("Saldo a repassar")).not.toBeInTheDocument();
    // Avaliações some
    expect(screen.queryByText("Avaliações")).not.toBeInTheDocument();
  });

  it("papel Operação: Reservas pagas sobe para a primeira linha, ao lado de Leitura e Ocupação", () => {
    renderWithScopes(["bookings:read", "occupancy:read"]);
    const linha1 = screen.getByText("Leitura do período").closest("div.grid");
    expect(linha1).toContainElement(screen.getByText("Ocupação"));
    expect(linha1).toContainElement(screen.getByText("Reservas pagas"));
    // E só aparece uma vez (não sobra o card da linha 2).
    expect(screen.getAllByText("Reservas pagas")).toHaveLength(1);
  });

  it("papel Financeiro (sem reviews): mostra dinheiro, esconde avaliações", () => {
    renderWithScopes(["finance:read", "payouts:read", "bookings:read", "occupancy:read"]);
    expect(screen.getByText("Receita do período")).toBeInTheDocument();
    expect(screen.getByText("Saldo a repassar")).toBeInTheDocument();
    expect(screen.queryByText("Avaliações")).not.toBeInTheDocument();
  });

  /**
   * A meta é escrita, então tem escopo próprio (`finance:write`). Quem só lê
   * finanças vê o card, mas não o botão de editar.
   */
  it("sem finance:write, o card de receita não oferece editar a meta", () => {
    renderWithScopes(["finance:read", "bookings:read"]);
    expect(screen.getByText("Receita do período")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /meta/i })).not.toBeInTheDocument();
  });

  it("com finance:write, o botão de definir meta aparece", () => {
    renderWithScopes(ALL);
    expect(screen.getByRole("button", { name: /meta/i })).toBeInTheDocument();
  });
});

describe("OperatorDashboard: saudação pelo escopo efetivo", () => {
  it("hub_admin impersonando um parceiro vê o período, não o aviso de sem vínculo", () => {
    renderWithProviders(<OperatorDashboard />, {
      auth: mockAuth({
        // A sessão do hub_admin não tem empresa; a empresa vem da impersonation.
        session: mockSession("hub_admin"),
        impersonatedCompanyId: "c1",
        effectiveRole: "company_operator",
        effectiveCompanyIds: ["c1"],
      }),
      route: "/operator",
    });
    expect(screen.queryByText("Você ainda não está vinculado a uma empresa.")).not.toBeInTheDocument();
    expect(screen.getByText(/Últimos 30 dias, de /)).toBeInTheDocument();
  });

  it("operador sem empresa nenhuma continua vendo o aviso", () => {
    renderWithProviders(<OperatorDashboard />, {
      auth: mockAuth({ session: mockSession("company_operator"), effectiveCompanyIds: [] }),
      route: "/operator",
    });
    expect(screen.getByText("Você ainda não está vinculado a uma empresa.")).toBeInTheDocument();
  });
});
