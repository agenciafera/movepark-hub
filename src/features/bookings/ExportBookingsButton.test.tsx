import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/utils";
import { ExportBookingsButton } from "./ExportBookingsButton";
import { fetchBookingsForExport } from "./api";
import { downloadCsv } from "@/lib/csv";

vi.mock("./api", () => ({ fetchBookingsForExport: vi.fn() }));
vi.mock("@/lib/csv", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/csv")>()),
  downloadCsv: vi.fn(),
}));

const linha = (id: string) => ({ source: "wl" as const, id, wl: { id } }) as never;
const opts = { showSource: false, showCompany: false, valueMode: "parking" as const, showPaid: false };
const escopo = {
  dateField: "check_in_at" as const,
  range: { from: new Date(2026, 10, 30), to: new Date(2026, 11, 7) },
};

function render(total: number | undefined) {
  renderWithProviders(
    <ExportBookingsButton filters={{}} options={opts} filePrefix="reservas" total={total} scope={escopo} />,
  );
}

/** Dizer antes, não depois (03/12/2026): contagem no botão, decisão antes do teto, arquivo nomeado. */
describe("ExportBookingsButton", () => {
  beforeEach(() => vi.clearAllMocks());

  it("o botão diz quantas reservas vão sair; sem contagem ainda, só 'Exportar'", () => {
    render(undefined);
    expect(screen.getByRole("button", { name: "Exportar" })).toBeEnabled();
  });

  it("com zero reservas não tem o que exportar", () => {
    render(0);
    expect(screen.getByRole("button", { name: "Exportar 0 reservas" })).toBeDisabled();
  });

  it("dentro do teto baixa direto, com o recorte no nome do arquivo", async () => {
    vi.mocked(fetchBookingsForExport).mockResolvedValue({ total: 2, rows: [linha("a"), linha("b")] });
    render(2);
    await userEvent.click(screen.getByRole("button", { name: "Exportar 2 reservas" }));
    await waitFor(() => expect(downloadCsv).toHaveBeenCalledTimes(1));
    expect(vi.mocked(downloadCsv).mock.calls[0][0]).toBe("reservas-checkin-30-11-2026-a-06-12-2026.csv");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("acima do teto pede decisão antes de baixar: encurtar o período não baixa nada", async () => {
    render(12_300);
    await userEvent.click(screen.getByRole("button", { name: "Exportar 12.300 reservas" }));
    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("A planilha leva até 10.000 reservas");
    expect(dialog).toHaveTextContent("Este recorte tem 12.300");
    expect(fetchBookingsForExport).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Encurtar o período" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(fetchBookingsForExport).not.toHaveBeenCalled();
  });

  it("acima do teto, 'levar as mais recentes' baixa com o teto", async () => {
    vi.mocked(fetchBookingsForExport).mockResolvedValue({ total: 12_300, rows: [linha("a")] });
    render(12_300);
    await userEvent.click(screen.getByRole("button", { name: "Exportar 12.300 reservas" }));
    await userEvent.click(await screen.findByRole("button", { name: "Levar as 10.000 mais recentes" }));
    await waitFor(() => expect(fetchBookingsForExport).toHaveBeenCalledTimes(1));
    expect(vi.mocked(fetchBookingsForExport).mock.calls[0][1]).toBe(10_000);
    await waitFor(() => expect(downloadCsv).toHaveBeenCalledTimes(1));
  });
});
