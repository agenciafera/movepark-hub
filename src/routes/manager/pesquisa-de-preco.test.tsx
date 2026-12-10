import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/utils";
import type { PriceResearchRow } from "@/types/domain";

const { rows, recentes, pracas, decideMutate, revertMutate } = vi.hoisted(() => ({
  rows: { current: [] as unknown[] },
  recentes: { current: [] as unknown[] },
  pracas: { current: [] as unknown[] },
  decideMutate: vi.fn(),
  revertMutate: vi.fn(),
}));

vi.mock("@/features/price-research/api", () => ({
  usePriceResearchPending: () => ({ data: rows.current, isLoading: false }),
  usePriceResearchRecent: () => ({ data: recentes.current, isLoading: false }),
  usePriceResearchCoverage: () => ({ data: pracas.current, isLoading: false }),
  useDecidePriceResearch: () => ({ mutateAsync: decideMutate, isPending: false }),
  useRevertPriceResearch: () => ({ mutateAsync: revertMutate, isPending: false }),
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import ManagerPesquisaDePreco from "./pesquisa-de-preco";

function proposta(over: Partial<PriceResearchRow> = {}): PriceResearchRow {
  return {
    id: "r1",
    prospect_location_id: "p1",
    prospect_name: "Park Confins",
    destination_name: "Aeroporto de Confins",
    status: "pending",
    source_url: "https://exemplo.com.br/precos",
    source_type: "own_site",
    review_reason: "O valor de diária variou 75% contra o publicado.",
    confidence: 0.9,
    min_stay_days: null,
    fetched_at: "2026-11-12T10:00:00Z",
    daily_brl: 34.9,
    weekly_brl: 169.3,
    biweekly_brl: null,
    monthly_brl: null,
    evidence: "Diarias a partir de R$ 34,90 e semana fechada por R$ 169,30.",
    model: "gemini-2.5-flash",
    notes: null,
    created_at: "2026-11-12T10:00:00Z",
    atual_daily_brl: 35,
    atual_weekly_brl: 149,
    atual_biweekly_brl: null,
    atual_monthly_brl: null,
    atual_researched_at: "2026-08-29",
    ...over,
  };
}

describe("ManagerPesquisaDePreco", () => {
  beforeEach(() => {
    decideMutate.mockReset();
    decideMutate.mockResolvedValue(undefined);
    revertMutate.mockReset();
    revertMutate.mockResolvedValue(undefined);
    rows.current = [proposta()];
    recentes.current = [];
    pracas.current = [];
  });

  it("mostra o que está publicado ao lado do que o robô achou", () => {
    // A decisão é comparativa: dois números em telas diferentes não se comparam.
    renderWithProviders(<ManagerPesquisaDePreco />);
    expect(screen.getByText("Park Confins")).toBeInTheDocument();
    expect(screen.getByText(/pesquisado em/)).toBeInTheDocument();
    expect(screen.getByText(/Diária: R\$\s*34,90/)).toBeInTheDocument();
    expect(screen.getByText(/Diária: R\$\s*35,00/)).toBeInTheDocument();
  });

  it("mostra o trecho da página, que é a prova do número", () => {
    renderWithProviders(<ManagerPesquisaDePreco />);
    expect(
      screen.getByText("Diarias a partir de R$ 34,90 e semana fechada por R$ 169,30."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver a página lida/ })).toHaveAttribute(
      "href",
      "https://exemplo.com.br/precos",
    );
  });

  it("aplicar manda a decisão para o servidor, que é quem escreve na ficha", async () => {
    renderWithProviders(<ManagerPesquisaDePreco />);
    await userEvent.click(screen.getByLabelText("Aplicar preço de Park Confins"));
    await waitFor(() =>
      expect(decideMutate).toHaveBeenCalledWith({ id: "r1", action: "apply" }),
    );
  });

  it("recusar não aplica nada", async () => {
    renderWithProviders(<ManagerPesquisaDePreco />);
    await userEvent.click(screen.getByLabelText("Recusar proposta de Park Confins"));
    await waitFor(() =>
      expect(decideMutate).toHaveBeenCalledWith({ id: "r1", action: "reject" }),
    );
  });

  it("diz por que a proposta não foi publicada sozinha", () => {
    // Sem o motivo, quem revisa não sabe o que conferir antes de aplicar.
    renderWithProviders(<ManagerPesquisaDePreco />);
    expect(screen.getByText("O valor de diária variou 75% contra o publicado.")).toBeInTheDocument();
  });

  it("preço de índice de terceiro aparece marcado como tal", () => {
    rows.current = [proposta({ source_type: "aggregated_index" })];
    renderWithProviders(<ManagerPesquisaDePreco />);
    expect(screen.getByText("Índice de terceiro")).toBeInTheDocument();
  });

  it("publicação do robô aparece com o valor anterior e pode ser desfeita", async () => {
    recentes.current = [
      {
        id: "a1",
        prospect_location_id: "p2",
        prospect_name: "Lote Recife",
        destination_name: "Aeroporto do Recife",
        published_by: "auto",
        decided_at: "2026-12-10T05:00:00Z",
        source_url: "https://lote.com.br/tarifas",
        source_type: "own_site",
        fetched_at: "2026-12-10T05:00:00Z",
        daily_brl: 40,
        weekly_brl: null,
        biweekly_brl: null,
        monthly_brl: null,
        evidence: "Diária R$ 40,00",
        confidence: 0.95,
        anterior_daily_brl: 38,
        anterior_weekly_brl: null,
        anterior_researched_at: "2026-09-01",
        pode_desfazer: true,
      },
    ];
    renderWithProviders(<ManagerPesquisaDePreco />);
    expect(screen.getByText("Publicado pelo robô")).toBeInTheDocument();
    expect(screen.getByText(/Diária: R\$\s*38,00/)).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText("Desfazer preço de Lote Recife"));
    await waitFor(() => expect(revertMutate).toHaveBeenCalledWith({ id: "a1" }));
  });

  it("cobertura mostra, por praça, quantas fichas têm preço e a falha mais comum", () => {
    pracas.current = [
      {
        destination_code: "REC",
        destination_name: "Aeroporto do Recife",
        country: "BR",
        fichas: 6,
        com_preco: 2,
        sem_preco: 4,
        vencidas: 0,
        vencem_em_30_dias: 0,
        nunca_tentadas: 1,
        ultimo_sucesso: null,
        falha_mais_comum: "no_site",
      },
    ];
    renderWithProviders(<ManagerPesquisaDePreco />);
    expect(screen.getByText("Sem site")).toBeInTheDocument();
    expect(screen.getByText("(1 sem tentativa)")).toBeInTheDocument();
    expect(screen.getByText("Nunca")).toBeInTheDocument();
  });

  it("fila vazia diz quando o robô volta, em vez de tabela sem linha", () => {
    rows.current = [];
    renderWithProviders(<ManagerPesquisaDePreco />);
    expect(screen.getByText("Nada para revisar agora")).toBeInTheDocument();
  });
});
