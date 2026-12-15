// Envio do voucher de uma reserva do site white-label, pela equipe Movepark (15/12/2026).
// Uma regra, duas superfícies: a Edge `wl-voucher-email` (botão da ficha da reserva do site no
// Manager) e a tool `send_wl_booking_voucher` do MCP do Manager (ADR-012). Quem chama já conferiu
// que é hub_admin ou chave de plataforma com o escopo `bookings:resend`.
//
// A reserva do site mora em `wl_booking`, cópia do que o white-label vendeu. O voucher é o PDF que
// o site emitiu (`voucher_url`); o Hub não gera outro, só anexa esse e manda para o contato do
// pedido. O e-mail de confirmação do Hub não serve aqui: ele fala de tarifa, preço e QR do Hub,
// que esta reserva não tem. Toda tentativa deixa linha em `wl_booking_action_log`, e aparece na
// linha do tempo da ficha. Spec: docs/specs/reservas-wl-no-hub.md § 12.

import {
  type EmailAttachment,
  fromWithName,
  getEmailConfig,
  pdfAttachment,
  sendEmail,
  tplWlVoucher,
} from "./email.ts";
import { resolveParkingLogo } from "./voucher/fields.ts";

/** Onde o site white-label guarda os vouchers. Só daqui o Hub baixa e só para cá o e-mail aponta. */
const VOUCHER_HOST = "movepark.s3.sa-east-1.amazonaws.com";
const MAX_PDF_BYTES = 8 * 1024 * 1024;

/** O link do voucher é https e do bucket do white-label. Qualquer outro host é recusado. */
export function isTrustedVoucherUrl(url: string | null | undefined): boolean {
  try {
    const u = new URL(String(url ?? ""));
    return u.protocol === "https:" && u.hostname === VOUCHER_HOST && !u.username && !u.password;
  } catch {
    return false;
  }
}

/**
 * Só reserva confirmada no site recebe o voucher. Cancelada, estornada, expirada e pendente têm
 * (ou podem ter) um PDF antigo guardado, e mandá-lo de novo passaria por reserva válida.
 */
export function canSendWlVoucher(siteStatus: string | null | undefined): boolean {
  return siteStatus === "confirmed";
}

export function parseWlVoucherInput(
  body: unknown,
): { ok: true; id: string } | { ok: false; error: string } {
  const id = String((body as { wl_booking_id?: unknown } | null)?.wl_booking_id ?? "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return { ok: false, error: "wl_booking_id é obrigatório (o id da reserva do site)." };
  }
  return { ok: true, id };
}

export type WlVoucherFailure = { ok: false; status: 404 | 409 | 422 | 500 | 502; error: string };

export type WlVoucherTarget = {
  ok: true;
  id: string;
  company_id: string;
  order_number: string;
  company_name: string;
  location_name: string | null;
  to: string;
  customer_name: string | null;
  voucher_url: string;
  check_in_at: string | null;
  check_out_at: string | null;
  logo: { light: string | null; dark: string | null };
};

export type WlVoucherResult = {
  ok: true;
  order_number: string;
  company_name: string;
  to: string;
  /** false: o PDF não baixou e o e-mail saiu só com o botão do voucher. */
  attached: boolean;
};

/** Quem pediu: o usuário logado (Manager) ou o rótulo da chave de API (MCP). */
export type WlVoucherActor = { profileId: string | null; label: string };

/** Confere se a reserva pode receber o voucher e para quem ele iria, sem enviar nada. */
// deno-lint-ignore no-explicit-any
export async function resolveWlVoucherTarget(admin: any, id: string): Promise<WlVoucherTarget | WlVoucherFailure> {
  const { data: w, error } = await admin
    .from("wl_booking")
    .select(
      `id, company_id, wl_order_number, status, customer_name, customer_email, voucher_url,
       check_in_at, check_out_at,
       company:company(name, logo_url, logo_dark_url),
       location:location(name, logo_url, logo_dark_url)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error) return { ok: false, status: 500, error: error.message };
  if (!w) return { ok: false, status: 404, error: "Reserva do site não encontrada." };
  if (!canSendWlVoucher(w.status)) {
    return { ok: false, status: 409, error: "Só reserva confirmada no site recebe o voucher por e-mail." };
  }
  const to = String(w.customer_email ?? "").trim();
  if (!to) return { ok: false, status: 422, error: "A reserva não tem e-mail de contato." };
  if (!w.voucher_url) {
    return { ok: false, status: 422, error: "O site ainda não emitiu o voucher desta reserva." };
  }
  if (!isTrustedVoucherUrl(w.voucher_url)) {
    return { ok: false, status: 422, error: "O link do voucher desta reserva está fora do padrão do site." };
  }
  return {
    ok: true,
    id: w.id,
    company_id: w.company_id,
    order_number: String(w.wl_order_number),
    company_name: String(w.company?.name ?? "Estacionamento"),
    location_name: w.location?.name ?? null,
    to,
    customer_name: w.customer_name ?? null,
    voucher_url: w.voucher_url,
    check_in_at: w.check_in_at ?? null,
    check_out_at: w.check_out_at ?? null,
    logo: resolveParkingLogo(w.location, w.company),
  };
}

/** Baixa o PDF do voucher. Null quando não veio um PDF utilizável: o e-mail sai só com o botão. */
export async function downloadVoucherPdf(url: string, fetcher: typeof fetch = fetch): Promise<Uint8Array | null> {
  try {
    const res = await fetcher(url, { redirect: "error", signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return null;
    if (!(res.headers.get("content-type") ?? "").toLowerCase().includes("pdf")) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_PDF_BYTES) return null;
    return bytes;
  } catch {
    return null;
  }
}

type Deps = {
  download: (url: string) => Promise<Uint8Array | null>;
  config: typeof getEmailConfig;
  send: typeof sendEmail;
};
const DEPS: Deps = { download: (url) => downloadVoucherPdf(url), config: getEmailConfig, send: sendEmail };

// deno-lint-ignore no-explicit-any
async function registrar(admin: any, t: WlVoucherTarget, actor: WlVoucherActor, attached: boolean, erro: string | null) {
  // O rastro nunca derruba o envio: se a linha não gravar, o e-mail já saiu (ou já falhou).
  try {
    const { error } = await admin.from("wl_booking_action_log").insert({
      wl_booking_id: t.id,
      company_id: t.company_id,
      action: "voucher_email",
      request: { to: t.to, attached, by: actor.label },
      requested_by: actor.profileId,
      result: erro ? "error" : "ok",
      message: erro,
    });
    if (error) console.error("[wl-voucher-email] rastro não gravado:", t.order_number, error.message);
  } catch (e) {
    console.error("[wl-voucher-email] rastro não gravado:", t.order_number, e);
  }
}

export async function sendWlVoucherEmail(
  // deno-lint-ignore no-explicit-any
  admin: any,
  id: string,
  actor: WlVoucherActor,
  deps: Deps = DEPS,
): Promise<WlVoucherResult | WlVoucherFailure> {
  const t = await resolveWlVoucherTarget(admin, id);
  if (!t.ok) return t;

  const { from } = await deps.config(admin);
  if (!from) return { ok: false, status: 500, error: "Remetente (partner_email_from) não configurado." };

  const pdf = await deps.download(t.voucher_url);
  const attachments: EmailAttachment[] = pdf ? [pdfAttachment(`voucher-${t.order_number}.pdf`, pdf)] : [];
  const tpl = tplWlVoucher(
    {
      order_number: t.order_number,
      company_name: t.company_name,
      location_name: t.location_name,
      check_in_at: t.check_in_at,
      check_out_at: t.check_out_at,
      parking_logo: t.logo,
    },
    t.customer_name,
    t.voucher_url,
    attachments.length > 0,
  );

  // O cliente comprou no site do parceiro: o nome do remetente diz de quem é a reserva.
  const res = await deps.send({
    from: fromWithName(from, `${t.company_name} via Movepark`),
    to: t.to,
    subject: tpl.subject,
    html: tpl.html,
    attachments,
  });
  console.log(`[wl-voucher-email] ${actor.label} enviou o voucher da ${t.order_number}: ${res.ok ? "ok" : "falhou"}`);
  if (!res.ok) {
    const erro = res.error ?? "falha no SMTP";
    await registrar(admin, t, actor, attachments.length > 0, erro);
    return { ok: false, status: 502, error: `O e-mail não saiu: ${erro}` };
  }
  await registrar(admin, t, actor, attachments.length > 0, null);
  return {
    ok: true,
    order_number: t.order_number,
    company_name: t.company_name,
    to: t.to,
    attached: attachments.length > 0,
  };
}
