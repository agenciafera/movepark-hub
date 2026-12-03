import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { addDays, format } from "date-fns";
import { mockAuth, renderWithProviders } from "@/test/utils";
import OperatorOccupancy from "./occupancy";
import { useLocationOccupancy } from "@/features/availability/api";

vi.mock("@/features/companies/useHasWl", () => ({
  useHasWl: () => ({ hasWl: false, isLoading: false }),
}));
vi.mock("@/features/locations/api", () => ({
  useOperatorLocations: () => ({ data: [{ id: "loc-1", name: "Afonso Pena" }], isLoading: false }),
}));
vi.mock("@/features/availability/api", () => ({
  useLocationOccupancy: vi.fn(() => ({ data: [], isLoading: false, error: null })),
  useWlExternalOccupancy: () => ({ data: undefined }),
  useSetDateBlocked: () => ({ mutateAsync: vi.fn() }),
}));

const dia = (d: Date) => format(d, "yyyy-MM-dd");

function setup(route = "/operator/occupancy") {
  renderWithProviders(<OperatorOccupancy />, {
    auth: mockAuth({ effectiveCompanyIds: ["company-1"] }),
    route,
  });
}

/** Último `from`/`to` pedidos à RPC, já com a unidade escolhida. */
function ultimoPedido() {
  const calls = vi.mocked(useLocationOccupancy).mock.calls.filter((c) => c[0] === "loc-1");
  return calls.at(-1)!;
}

/**
 * Período pelo seletor do dashboard, no horizonte de futuro (03/12/2026): o padrão continua sendo
 * os 14 dias que os dois campos de data abriam, e um atalho troca o recorte num clique.
 */
describe("OperatorOccupancy · período pelo seletor", () => {
  beforeEach(() => vi.clearAllMocks());

  it("abre nos próximos 14 dias, de hoje até daqui a 13 dias, inclusivos", () => {
    setup();
    expect(screen.getByLabelText("Período")).toHaveTextContent("Próximos 14 dias");
    const [, from, to] = ultimoPedido();
    expect(from).toBe(dia(new Date()));
    expect(to).toBe(dia(addDays(new Date(), 13)));
  });

  it("'Hoje' é um dia só e ainda consulta (fim igual ao começo)", async () => {
    setup();
    await userEvent.click(screen.getByLabelText("Período"));
    await userEvent.click(await screen.findByRole("button", { name: "Hoje" }));
    const [, from, to] = ultimoPedido();
    expect(from).toBe(dia(new Date()));
    expect(to).toBe(from);
  });

  it("o atalho vem do endereço", () => {
    setup("/operator/occupancy?periodo=next7");
    expect(screen.getByLabelText("Período")).toHaveTextContent("Próximos 7 dias");
    const [, from, to] = ultimoPedido();
    expect(to).toBe(dia(addDays(new Date(from + "T12:00:00"), 6)));
  });
});
