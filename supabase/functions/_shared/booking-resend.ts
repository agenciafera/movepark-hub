// Reenvio do e-mail de confirmação (com o voucher em anexo) pela equipe Movepark.
// Uma regra, duas superfícies: a Edge `resend-booking-confirmation` (botão da ficha da reserva no
// Manager) e a tool `resend_booking_confirmation` do MCP do Manager (ADR-012). Quem chama já
// conferiu que é hub_admin ou chave de plataforma com o escopo; aqui mora só a regra do envio.
//
// É o MESMO envio da confirmação original (`sendBookingConfirmationEmail`: template, voucher em
// anexo, QR da cancela quando há integração), com a guarda de exatamente-uma-vez
// (`booking.confirmation_email_sent_at`) zerada antes, de propósito, para o helper enviar de novo.

import { customerRecipient, sendBookingConfirmationEmail } from "./booking-confirmation.ts";

export type ResendInput = { code: string };

/** Valida o corpo do pedido. Devolve o erro pronto para a resposta 400. */
export function parseResendInput(body: unknown): { ok: true; input: ResendInput } | { ok: false; error: string } {
  const b = (body ?? {}) as { code?: unknown };
  const code = typeof b.code === "string" ? b.code.trim().toUpperCase() : "";
  if (!/^MP-[A-Z0-9]{4,12}$/.test(code)) return { ok: false, error: "code é obrigatório (ex.: MP-7K2Q9X)." };
  return { ok: true, input: { code } };
}

/**
 * Só reserva viva recebe o e-mail de novo: o template diz "sua reserva está confirmada" e "o
 * estacionamento espera você", o que seria mentira para cancelada, expirada, concluída ou não
 * comparecida. Pendente ainda não pagou, então não há o que confirmar.
 */
export function canResendConfirmation(status: string | null | undefined): boolean {
  return status === "confirmed" || status === "checked_in";
}

/**
 * Lê o desfecho do helper depois do reenvio: o carimbo novo prova o envio; carimbo ausente com
 * entrega de integração pendente significa que o e-mail ficou retido esperando o código da cancela.
 */
export function resendOutcome(sentAt: string | null, held: boolean): "sent" | "held" | "not_sent" {
  if (sentAt) return "sent";
  return held ? "held" : "not_sent";
}

export type ResendFailure = { ok: false; status: 404 | 409 | 422 | 500 | 502; error: string };

export type ResendTarget = {
  ok: true;
  id: string;
  code: string;
  status: string;
  to: string;
  previous_sent_at: string | null;
};

export type ResendResult = {
  ok: true;
  code: string;
  to: string;
  outcome: "sent" | "held" | "not_sent";
  previous_sent_at: string | null;
  sent_at: string | null;
};

type Deps = {
  recipient: typeof customerRecipient;
  send: typeof sendBookingConfirmationEmail;
};
const DEPS: Deps = { recipient: customerRecipient, send: sendBookingConfirmationEmail };

/**
 * Confere se a reserva pode receber o e-mail e para quem ele iria, sem enviar nada. É o que a
 * tool do MCP devolve antes da confirmação da pessoa, e o primeiro passo do envio.
 */
export async function resolveResendTarget(
  // deno-lint-ignore no-explicit-any
  admin: any,
  code: string,
  deps: Pick<Deps, "recipient"> = DEPS,
): Promise<ResendTarget | ResendFailure> {
  const { data: b, error } = await admin
    .from("booking")
    .select("id, code, status, confirmation_email_sent_at, customer_email, customer_name, profile_id")
    .eq("code", code)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) return { ok: false, status: 500, error: error.message };
  if (!b) return { ok: false, status: 404, error: "Reserva não encontrada." };
  if (!canResendConfirmation(b.status)) {
    return {
      ok: false,
      status: 409,
      error: `A reserva está ${b.status}; só reserva confirmada recebe o e-mail de confirmação.`,
    };
  }
  const { email } = await deps.recipient(admin, b);
  if (!email) return { ok: false, status: 422, error: "A reserva não tem e-mail de contato." };
  return {
    ok: true,
    id: b.id,
    code: b.code,
    status: b.status,
    to: email,
    previous_sent_at: b.confirmation_email_sent_at ?? null,
  };
}

/**
 * Reenvia a confirmação. `held`: a unidade tem integração de cancela com entrega pendente; o
 * e-mail sai quando o código chegar (integrations/process.ts), como na confirmação original.
 */
export async function resendBookingConfirmation(
  // deno-lint-ignore no-explicit-any
  admin: any,
  code: string,
  actor: string,
  deps: Deps = DEPS,
): Promise<ResendResult | ResendFailure> {
  const target = await resolveResendTarget(admin, code, deps);
  if (!target.ok) return target;
  const previousSentAt = target.previous_sent_at;

  // Zera a guarda de propósito: o helper só envia quando o carimbo está NULL.
  const { error: clearErr } = await admin
    .from("booking")
    .update({ confirmation_email_sent_at: null })
    .eq("id", target.id);
  if (clearErr) return { ok: false, status: 500, error: clearErr.message };

  console.log(`[resend-booking-confirmation] ${actor} reenviou a confirmação da ${target.code}`);

  try {
    await deps.send(admin, target.id);
  } catch (e) {
    // O helper já devolveu a guarda a NULL; regrava o carimbo antigo para a ficha não perder o histórico.
    if (previousSentAt) {
      await admin.from("booking").update({ confirmation_email_sent_at: previousSentAt }).eq("id", target.id);
    }
    return { ok: false, status: 502, error: `O e-mail não saiu: ${e instanceof Error ? e.message : String(e)}` };
  }

  const { data: after } = await admin
    .from("booking")
    .select("confirmation_email_sent_at")
    .eq("id", target.id)
    .maybeSingle();
  const sentAt: string | null = after?.confirmation_email_sent_at ?? null;
  const held = !sentAt;
  if (held && previousSentAt) {
    // Retido pela integração: o envio futuro vai carimbar; até lá a ficha mantém o histórico antigo.
    await admin.from("booking").update({ confirmation_email_sent_at: previousSentAt }).eq("id", target.id);
  }

  return {
    ok: true,
    code: target.code,
    to: target.to,
    outcome: resendOutcome(sentAt, held),
    previous_sent_at: previousSentAt,
    sent_at: sentAt,
  };
}
