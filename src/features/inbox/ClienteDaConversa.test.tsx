import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/utils";
import type { ReservaDaConversa, VinculoDaConversa } from "./api";

const { desvincular } = vi.hoisted(() => ({ desvincular: vi.fn() }));
vi.mock("./api", async (original) => ({
  ...(await original<Record<string, unknown>>()),
  useDesvincularCliente: () => ({ mutate: desvincular, isPending: false }),
  useVincularCliente: () => ({ mutate: vi.fn(), isPending: false }),
  useBuscarCliente: () => ({ data: [], isFetching: false, isError: false }),
}));

import { ClienteDaConversa } from "./ClienteDaConversa";

const site: ReservaDaConversa = {
  tipo: "site",
  id: "uuid-1",
  code: "261129-0013",
  status: "confirmed",
  check_in_at: "2026-12-04T13:30:00Z",
  check_out_at: "2026-12-06T13:30:00Z",
  fare_tier: null,
  location_name: "Congonhas",
  company_name: "Garageinn",
  customer_name: "Flavio Celso",
  customer_email: "flaviocelso@hotmail.com",
  customer_phone: "+5519997430240",
  open_tickets: 0,
  por_telefone: true,
  por_email: true,
  por_vinculo: false,
};
const vinculo: VinculoDaConversa = {
  id: "v1",
  kind: "email",
  value: "flaviocelso@hotmail.com",
  code: null,
  source: "auto",
  created_at: "2026-12-07T20:00:00Z",
};

describe("cliente da conversa", () => {
  it("mostra quem é, a reserva do site com link pelo id e o vínculo com a origem", () => {
    renderWithProviders(
      <ClienteDaConversa threadId="t1" reservas={[site]} vinculos={[vinculo]} codigoDoChamado={null} />,
    );
    expect(screen.getByText("Flavio Celso")).toBeTruthy();
    expect(screen.getByText("o cliente escreveu")).toBeTruthy();
    expect(screen.getByText("261129-0013")).toBeTruthy();
    const abrir = screen.getByRole("link", { name: /Abrir/ });
    expect(abrir.getAttribute("href")).toBe("/manager/bookings/site/uuid-1");
  });

  it("desfaz o vínculo pela conversa", () => {
    renderWithProviders(
      <ClienteDaConversa threadId="t1" reservas={[]} vinculos={[vinculo]} codigoDoChamado={null} />,
    );
    fireEvent.click(screen.getByLabelText("Desfazer vínculo flaviocelso@hotmail.com"));
    expect(desvincular).toHaveBeenCalledWith({ threadId: "t1", vinculoId: "v1" }, expect.anything());
  });

  it("sem reserva, oferece a busca", () => {
    renderWithProviders(<ClienteDaConversa threadId="t1" reservas={[]} vinculos={[]} codigoDoChamado={null} />);
    expect(screen.getByText(/Nenhuma reserva com este telefone/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Buscar cliente/ }));
    expect(screen.getByText("Digite pelo menos 3 letras.")).toBeTruthy();
  });

  it("mostra valores na lista e o resumo para decidir no detalhe", () => {
    const comValores: ReservaDaConversa = {
      ...site,
      detalhes: {
        total: 183.6,
        pago: 183.6,
        forma: "Cartão de crédito - Pagarme V5",
        itens: [{ product_name: "Vaga avulsa", quantity: 1, unit_price: 183.6 }],
        placa: "ABC-1D23",
      },
    };
    renderWithProviders(
      <ClienteDaConversa threadId="t1" reservas={[comValores]} vinculos={[]} codigoDoChamado={null} />,
    );
    expect(screen.getByTestId("linha-de-valores").textContent).toMatch(/Total R\$\s?183,60 · Pago R\$\s?183,60 \(Cartão de crédito\)/);
    fireEvent.click(screen.getByRole("button", { name: "Detalhes" }));
    const resumo = screen.getByTestId("resumo-para-decidir");
    expect(resumo.textContent).toContain("Vaga avulsa");
    expect(resumo.textContent).toContain("ABC-1D23");
  });
});
