// Lógica pura do reenvio do e-mail de confirmação (Manager › Reservas). Mora em
// `_shared/booking-resend.ts` desde 15/12/2026, porque a tool `resend_booking_confirmation` do MCP
// do Manager usa a mesma regra; este arquivo só reexporta.

export {
  canResendConfirmation,
  parseResendInput,
  type ResendInput,
  resendOutcome,
} from "../_shared/booking-resend.ts";
