/**
 * Quando a reserva tem voucher, e em que papel ele aparece.
 *
 * A verdade é o servidor: a Edge `voucher-pdf` emite para `confirmed`, `checked_in` e `completed`
 * (`supabase/functions/_shared/voucher/fields.ts`). A tela divergia disso e escondia o botão em
 * `completed`, então quem terminou a viagem tinha um voucher válido no servidor e nenhum jeito de
 * baixar. Esta lista espelha a do servidor de propósito; se uma das duas mudar, a outra muda junto.
 * Ver https://app.clickup.com/t/86ajmy4d2
 */
export const VOUCHER_BOOKING_STATUSES = ["confirmed", "checked_in", "completed"] as const;

export function canDownloadVoucher(status: string): boolean {
  return (VOUCHER_BOOKING_STATUSES as readonly string[]).includes(status);
}

/**
 * Depois do check-out o documento deixa de servir para entrar e passa a servir para prestar contas
 * (reembolso corporativo, nota). Muda o papel: o QR de chegada e o "adicionar ao calendário" saem, e
 * o rótulo passa a falar de comprovante.
 */
export function isVoucherReceipt(status: string): boolean {
  return status === "completed";
}

/**
 * O que vai no QR do voucher. Unidade com integração de cancela (Cloudpark) põe o código cru do
 * provedor, que é o que a cancela lê; sem código, a página de validação do Hub. Espelha
 * `voucherQrContent` de `supabase/functions/_shared/voucher/pdf.ts` (o PDF), de propósito: a tela
 * e o papel têm que mostrar o mesmo QR. Spec: docs/specs/integracoes.md § 5.6.
 */
export function voucherQrContent(origin: string, code: string, accessCode?: string | null): string {
  const c = (accessCode ?? "").trim();
  return c || `${origin}/voucher/validate?code=${encodeURIComponent(code)}`;
}

/**
 * Quando a equipe pode mandar o voucher por e-mail. O envio é o e-mail de confirmação de novo, e
 * ele afirma "sua reserva está confirmada": por isso a reserva concluída, que ainda baixa o
 * voucher como comprovante, fica de fora. Espelha `canResendConfirmation` de
 * `supabase/functions/_shared/booking-resend.ts`; o servidor recusa as demais com 409.
 */
export function canEmailVoucher(status: string): boolean {
  return status === "confirmed" || status === "checked_in";
}

/** O que dizer à equipe depois do pedido de envio, conforme o desfecho que a Edge devolveu. */
export function emailVoucherFeedback(r: {
  outcome: "sent" | "held" | "not_sent";
  to: string;
}): { ok: boolean; message: string } {
  if (r.outcome === "sent") return { ok: true, message: `Voucher enviado para ${r.to}.` };
  if (r.outcome === "held") {
    return {
      ok: true,
      message: "A unidade ainda espera o código da cancela. O e-mail sai sozinho quando ele chegar.",
    };
  }
  return { ok: false, message: "O e-mail não saiu. Tente de novo." };
}
