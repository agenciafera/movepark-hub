import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useNavigate } from "react-router-dom";
import { mockAuth, mockSession, renderWithProviders } from "@/test/utils";

// A página do checkout monta uma vez por reserva. "Refazer esta reserva" navega de
// `/checkout/<expirada>` para `/checkout/<nova>` na mesma rota; se o passo atual sobrevivesse à
// troca, a reserva nova abriria no pagamento sem identificação nem veículo.

const reserva = (code: string, extra: Record<string, unknown>) => ({
  id: `id-${code}`,
  code,
  status: "pending",
  expires_at: "2099-01-01T00:00:00Z",
  created_at: "2098-12-31T23:50:00Z",
  profile_id: "user-test",
  total_amount: 100,
  check_in_at: "2099-03-10T13:00:00Z",
  check_out_at: "2099-03-15T21:00:00Z",
  price_breakdown: null,
  customer_first_name: null,
  customer_phone: null,
  customer_email: null,
  vehicle_id: null,
  items: [],
  payment: null,
  location: { id: "loc-1", logo: undefined, company: { name: "Aeropark" } },
  ...extra,
});

const reservas: Record<string, unknown> = {
  // Já tem identidade e veículo: com `?pay=1` abre direto no pagamento.
  "MP-OLD001": reserva("MP-OLD001", {
    customer_first_name: "Ana",
    customer_phone: "+5511987727182",
    customer_email: "ana@ex.com",
    vehicle_id: "veh-1",
  }),
  // Recém-criada: ainda sem nada do passo 1.
  "MP-NEW002": reserva("MP-NEW002", {}),
};

vi.mock("@/features/checkout/api", () => ({
  useCheckoutBooking: (code: string | undefined) => ({
    data: code ? (reservas[code] ?? null) : null,
    isLoading: false,
    error: null,
  }),
  useHandoffRedemption: () => ({ redeeming: false }),
  useTermsAccepted: () => ({ data: true }),
}));
vi.mock("@/features/checkout/useCheckoutTracking", () => ({ useCheckoutTracking: () => {} }));
vi.mock("@/features/listing/api", () => ({ useLocationAddOns: () => ({ data: [] }) }));
vi.mock("@/features/checkout/Countdown", () => ({ Countdown: () => null }));
vi.mock("@/features/checkout/KeepAliveModal", () => ({ KeepAliveModal: () => null }));
vi.mock("@/features/checkout/Stepper", () => ({ Stepper: () => null }));
vi.mock("@/features/checkout/SummaryCard", () => ({ SummaryCard: () => null }));
vi.mock("@/features/checkout/SummaryDrawer", () => ({ SummaryDrawer: () => null }));
vi.mock("@/features/checkout/ExpiredBooking", () => ({ ExpiredBooking: () => null }));
vi.mock("@/components/shared/OperatedBy", () => ({ OperatedBy: () => null }));
vi.mock("@/features/checkout/Step1Identity", () => ({
  Step1Identity: (p: { bookingCode: string }) => <div>passo 1 de {p.bookingCode}</div>,
}));
vi.mock("@/features/checkout/Step2Vehicle", () => ({ Step2Vehicle: () => <div>passo 2</div> }));
vi.mock("@/features/checkout/Step3Addons", () => ({ Step3Addons: () => <div>passo 3</div> }));
vi.mock("@/features/checkout/Step5Confirmation", () => ({ Step5Confirmation: () => <div>passo 5</div> }));
vi.mock("@/features/checkout/Step4Payment", () => ({
  Step4Payment: function Pagamento(p: { bookingCode: string }) {
    const navigate = useNavigate();
    return (
      <div>
        pagamento de {p.bookingCode}
        <button type="button" onClick={() => navigate("/checkout/MP-NEW002")}>
          vai para a reserva nova
        </button>
      </div>
    );
  },
}));

import CheckoutPage from "./checkout";

describe("CheckoutPage", () => {
  it("trocar de reserva na mesma rota recomeça do passo 1, em vez de herdar o passo da anterior", async () => {
    window.history.replaceState(null, "", "/checkout/MP-OLD001?pay=1");
    try {
      renderWithProviders(<CheckoutPage />, {
        auth: mockAuth({ session: mockSession("customer") }),
        route: "/checkout/MP-OLD001?pay=1",
        path: "/checkout/:code",
      });
      expect(await screen.findByText(/pagamento de MP-OLD001/)).toBeInTheDocument();

      await userEvent.click(screen.getByRole("button", { name: "vai para a reserva nova" }));

      expect(await screen.findByText("passo 1 de MP-NEW002")).toBeInTheDocument();
      expect(screen.queryByText(/pagamento de/)).not.toBeInTheDocument();
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });
});
