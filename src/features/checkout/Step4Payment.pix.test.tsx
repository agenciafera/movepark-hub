import * as React from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/utils";
import type { InstallmentPolicy } from "@/lib/installments";

// PIX em destaque depois de recusas do cartão. O cartão salvo dispensa preencher o formulário:
// um clique em "Pagar com cartão" já chega na cobrança.

const policy: InstallmentPolicy = {
  version: 1,
  enabled: true,
  maxInstallments: 12,
  interestFreeUpTo: 3,
  monthlyInterestPct: 0,
  minInstallmentCents: 500,
  absorb: "customer",
};

const cardMutate = vi.hoisted(() => vi.fn());
const pixMutate = vi.hoisted(() => vi.fn());
const acceptMutate = vi.hoisted(() => vi.fn());
const logEvent = vi.hoisted(() => vi.fn());

vi.mock("./GooglePayButton", () => ({
  GooglePayButton: (p: { disabled?: boolean; onPaymentData: (d: unknown) => void }) => (
    <button
      type="button"
      disabled={p.disabled}
      onClick={() =>
        p.onPaymentData({
          token: '{"protocolVersion":"ECv2"}',
          brand: "visa",
          last4: "4242",
          billingAddress: { zip_code: "80020310", line_1: "Rua XV, 123, Centro", city: "Curitiba", state: "PR", country: "BR" },
        })
      }
    >
      Google Pay
    </button>
  ),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("@/features/payment-methods/api", () => ({
  useMyPaymentMethods: () => ({ data: [{ id: "pm_1", brand: "Visa", last4: "0466" }] }),
}));
vi.mock("@/features/profile/api", () => ({
  useProfile: () => ({ data: { tax_id: "04810388417" }, isLoading: false }),
  useUpdateProfile: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined), isPending: false }),
}));
vi.mock("@/features/legal/api", () => ({
  useAcceptTerms: () => ({ mutateAsync: acceptMutate, isPending: false }),
}));
vi.mock("@/features/legal/LegalDocumentModal", () => ({ LegalDocumentModal: () => null }));
vi.mock("@/lib/pagarme-tokenize", () => ({
  tokenizeCard: vi.fn().mockResolvedValue({ token: "token_1", brand: "visa", last4: "1111" }),
}));
vi.mock("./checkoutTrail", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./checkoutTrail")>();
  return { ...actual, logCheckoutEvent: logEvent };
});
vi.mock("./api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./api")>();
  return {
    ...actual,
    useCreatePixCharge: () => ({ mutateAsync: pixMutate, isPending: false }),
    usePaymentConfig: () => ({
      data: {
        public_key: "pk_test_x",
        installment_policy: policy,
        google_pay: { merchant_name: "Movepark", gateway_merchant_id: "acc_teste", allowed_card_networks: ["VISA"] },
      },
      isLoading: false,
    }),
    useCreateCardCharge: () => ({ mutateAsync: cardMutate, isPending: false }),
    useUpdateBookingCustomer: () => ({ mutateAsync: vi.fn().mockResolvedValue(undefined), isPending: false }),
  };
});

import { Step4Payment } from "./Step4Payment";
import { toast } from "sonner";

const recusa = (code?: string) =>
  Object.assign(new Error("Pagamento recusado pelo emissor."), { httpStatus: 402, code: code ?? null });
const semResposta = {
  payment_id: "pu1",
  status: "unconfirmed",
  message: "Não conseguimos confirmar o pagamento com a operadora do cartão. Não pague de novo.",
  installments: 1,
  charged_amount: 100,
  interest_amount: 0,
  saved_card: true,
};

type PaymentStatus = React.ComponentProps<typeof Step4Payment>["paymentStatus"];

/** A página troca o `paymentStatus` quando a reserva recarrega; o botão de teste faz o mesmo. */
function Tela(props: Partial<React.ComponentProps<typeof Step4Payment>>) {
  const [status, setStatus] = React.useState<PaymentStatus>(null);
  return (
    <>
      <button type="button" onClick={() => setStatus("pending")}>
        reserva recarregou pendente
      </button>
      <Step4Payment
        bookingId="bk-1"
        bookingCode="MP-ABC123"
        totalAmount={100}
        customerTaxId="04810388417"
        termsAccepted
        paymentStatus={status}
        paymentMethod="card"
        onBack={() => {}}
        {...props}
      />
    </>
  );
}

async function abreCartao(props: Partial<React.ComponentProps<typeof Step4Payment>> = {}) {
  const user = userEvent.setup();
  renderWithProviders(<Tela {...props} />);
  await user.click(screen.getByRole("tab", { name: /Cartão/i }));
  await screen.findByRole("button", { name: /Pagar com cartão/i });
  return user;
}

/** Clica em pagar e espera a tentativa terminar (o botão volta a "Pagar com cartão"). */
async function tentaCartao(vezes = 1) {
  for (let i = 0; i < vezes; i++) {
    const antes = cardMutate.mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: /Pagar com cartão/i }));
    await waitFor(() => expect(cardMutate.mock.calls.length).toBe(antes + 1));
    await waitFor(() => expect(screen.getByRole("button", { name: /Pagar com cartão/i })).toBeEnabled());
  }
}

const destaque = () => screen.queryByTestId("pix-em-destaque");
const fetchSpy = vi.spyOn(globalThis, "fetch");
const chamouEdge = (nome: string) =>
  fetchSpy.mock.calls.some(([alvo]) => String(alvo instanceof Request ? alvo.url : alvo).includes(nome));

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
});

beforeEach(() => {
  vi.clearAllMocks();
  cardMutate.mockReset();
  pixMutate.mockReset();
  pixMutate.mockResolvedValue({
    payment_id: "p1",
    status: "pending",
    qr_code: "00020126ABCDEF5204000053039865802BR6304TEST",
    qr_code_url: null,
    expires_at: null,
  });
  acceptMutate.mockResolvedValue({ ok: true, version: 1 });
});

afterEach(() => {
  fetchSpy.mockClear();
});

describe("Step4Payment: PIX em destaque depois de recusa do cartão", () => {
  it("a 1ª recusa não mostra o destaque e o cartão segue liberado", async () => {
    cardMutate.mockRejectedValue(recusa());
    await abreCartao();
    await tentaCartao();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Pagamento recusado pelo emissor."));
    expect(destaque()).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Pagar com PIX/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pagar com cartão/i })).toBeEnabled();
  });

  it("a 2ª recusa mostra a mensagem e o botão principal, sem travar o cartão", async () => {
    cardMutate.mockRejectedValue(recusa());
    await abreCartao();
    await tentaCartao(2);

    const aviso = await screen.findByTestId("pix-em-destaque");
    expect(aviso).toHaveAttribute("role", "alert");
    expect(aviso).toHaveTextContent(
      "O cartão foi recusado de novo. Você pode pagar com PIX, com o mesmo valor, e a reserva confirma na hora.",
    );
    const cta = screen.getByRole("button", { name: /Pagar com PIX/i });
    // Variante primária do Button.
    expect(cta.className).toContain("bg-mp-primary");
    expect(cta).toBeEnabled();
    // A 3ª tentativa de cartão continua possível.
    expect(screen.getByRole("button", { name: /Pagar com cartão/i })).toBeEnabled();
    cardMutate.mockResolvedValueOnce({ payment_id: "pc1", status: "paid", installments: 1, charged_amount: 100, interest_amount: 0, saved_card: true });
    await tentaCartao();
    expect(cardMutate).toHaveBeenCalledTimes(3);
  });

  it("o botão só troca para a aba PIX da mesma reserva: não gera cobrança nem cria reserva", async () => {
    cardMutate.mockRejectedValue(recusa());
    const user = await abreCartao();
    await tentaCartao(2);
    fetchSpy.mockClear();

    await user.click(screen.getByRole("button", { name: /Pagar com PIX/i }));

    expect(screen.getByRole("tab", { name: /PIX/i })).toHaveAttribute("aria-selected", "true");
    const gerar = await screen.findByRole("button", { name: "Gerar PIX" });
    expect(pixMutate).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /Copiar código PIX/i })).not.toBeInTheDocument();
    expect(chamouEdge("create-pix-charge")).toBe(false);
    expect(chamouEdge("create-booking")).toBe(false);

    // O código nasce no botão de sempre, com o mesmo corpo de sempre.
    await user.click(gerar);
    await waitFor(() => expect(pixMutate).toHaveBeenCalledTimes(1));
    expect(pixMutate).toHaveBeenCalledWith({ booking_code: "MP-ABC123" });
    expect(chamouEdge("create-booking")).toBe(false);
  });

  it("antifraude no limite: destaque já na 1ª recusa, cartão travado e nada de PIX automático", async () => {
    cardMutate.mockRejectedValue(recusa("antifraud_limit"));
    const user = await abreCartao();
    fireEvent.click(screen.getByRole("button", { name: /Pagar com cartão/i }));

    const aviso = await screen.findByTestId("pix-em-destaque");
    expect(aviso).toHaveTextContent(/Você pode pagar com PIX, com o mesmo valor, e a reserva confirma na hora/);
    expect(screen.getAllByRole("button", { name: /Pagar com PIX/i })).toHaveLength(1);
    expect(screen.getByRole("button", { name: /Pagar com cartão/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Google Pay" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: /Pagar com PIX/i }));
    expect(screen.getByRole("tab", { name: /PIX/i })).toHaveAttribute("aria-selected", "true");
    expect(pixMutate).not.toHaveBeenCalled();
  });

  it("antifraude reprovado na 1ª vez mantém o aviso que já existia; na 2ª entra o destaque, um botão só", async () => {
    cardMutate.mockRejectedValue(recusa("antifraud_reproved"));
    await abreCartao();
    await tentaCartao();
    expect(await screen.findByRole("alert")).toHaveTextContent(/No PIX a reserva confirma na hora/);
    expect(destaque()).not.toBeInTheDocument();

    await tentaCartao();
    expect(await screen.findByTestId("pix-em-destaque")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Pagar com PIX/i })).toHaveLength(1);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });

  it("recusa do Google Pay conta junto com a do cartão", async () => {
    cardMutate.mockRejectedValue(recusa());
    const user = await abreCartao();
    await tentaCartao();
    expect(destaque()).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Google Pay" }));
    expect(await screen.findByTestId("pix-em-destaque")).toBeInTheDocument();
  });

  it("'unconfirmed' não conta como recusa e nunca oferece pagar de novo", async () => {
    // Uma recusa, depois o gateway fica sem responder (cartão talvez cobrado).
    cardMutate.mockRejectedValueOnce(recusa()).mockResolvedValueOnce(semResposta).mockRejectedValue(recusa());
    await abreCartao();
    await tentaCartao();
    await tentaCartao();
    await waitFor(() => expect(toast.warning).toHaveBeenCalled());
    // Só uma recusa de verdade até aqui: sem destaque.
    expect(destaque()).not.toBeInTheDocument();
    // Mesmo que venha outra recusa antes de a reserva recarregar, a tela não oferece o PIX.
    await tentaCartao();
    expect(destaque()).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Pagar com PIX/i })).not.toBeInTheDocument();
  });

  it("depois de duas recusas, um 'unconfirmed' tira o destaque da tela", async () => {
    cardMutate.mockRejectedValueOnce(recusa()).mockRejectedValueOnce(recusa()).mockResolvedValueOnce(semResposta);
    await abreCartao();
    await tentaCartao(2);
    expect(await screen.findByTestId("pix-em-destaque")).toBeInTheDocument();
    await tentaCartao();
    await waitFor(() => expect(destaque()).not.toBeInTheDocument());
  });

  it("pagamento esperando confirmação: o destaque some e o PIX não pode ser gerado", async () => {
    cardMutate.mockRejectedValue(recusa());
    const user = await abreCartao();
    await tentaCartao(2);
    expect(await screen.findByTestId("pix-em-destaque")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "reserva recarregou pendente" }));
    expect(destaque()).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Pagar com PIX/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /PIX/i }));
    expect(screen.queryByRole("button", { name: "Gerar PIX" })).not.toBeInTheDocument();
  });

  it("erro local não conta: documento inválido duas vezes não mostra o destaque", async () => {
    await abreCartao();
    fireEvent.change(screen.getByLabelText("CPF ou CNPJ"), { target: { value: "111" } });
    for (let i = 1; i <= 2; i++) {
      fireEvent.click(screen.getByRole("button", { name: /Pagar com cartão/i }));
      await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(i));
    }
    expect(toast.error).toHaveBeenCalledWith("Informe um CPF ou CNPJ válido para a cobrança.");
    expect(cardMutate).not.toHaveBeenCalled();
    expect(destaque()).not.toBeInTheDocument();
  });

  it("falha ao gravar o aceite não é recusa do cartão", async () => {
    acceptMutate.mockRejectedValue(new Error("Falha ao registrar o aceite"));
    await abreCartao({ termsAccepted: false });
    for (let i = 1; i <= 2; i++) {
      fireEvent.click(screen.getByRole("button", { name: /Pagar com cartão/i }));
      await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(i));
    }
    expect(cardMutate).not.toHaveBeenCalled();
    expect(destaque()).not.toBeInTheDocument();
  });

  it("o corpo da cobrança e o rastro são os mesmos em todas as tentativas", async () => {
    cardMutate.mockRejectedValue(recusa());
    await abreCartao();
    await tentaCartao(3);
    for (const [body] of cardMutate.mock.calls) {
      expect(body).toEqual({ booking_code: "MP-ABC123", installments: 1, payment_method_id: "pm_1" });
    }
    const ctx = { saved_card: true, installments: 1, brand: null };
    expect(logEvent.mock.calls).toEqual(
      [1, 2, 3].flatMap(() => [
        ["MP-ABC123", "client:card_attempt", null, ctx],
        ["MP-ABC123", "client:card_charge_failed", 402, { ...ctx, message: "Pagamento recusado pelo emissor." }],
      ]),
    );
  });
});
