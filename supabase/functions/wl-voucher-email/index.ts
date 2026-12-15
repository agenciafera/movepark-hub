// Edge Function: /wl-voucher-email
// Envia ao cliente o voucher de uma reserva feita no site white-label do parceiro (Manager ›
// Reservas › reserva do site, botão "Enviar voucher por e-mail"). O voucher é o PDF que o site
// emitiu; o Hub anexa e manda para o contato do pedido, com a marca do estacionamento. A regra é
// a mesma da tool `send_wl_booking_voucher` do MCP do Manager: _shared/wl-voucher-email.ts.
//
// POST /functions/v1/wl-voucher-email
//   Authorization: Bearer <JWT de hub_admin>  (ou a service role, para uso interno pela CLI)
//   { wl_booking_id: "<uuid>", email?: "destino@exemplo.com" }
//   `email` é opcional: quando vem, o voucher vai para ele em vez do contato da reserva.
// → { ok: true, order_number, company_name, to, attached }
//   403 se não for hub_admin | 404 reserva inexistente | 409 reserva que não está confirmada no site
//   422 sem e-mail na reserva nem informado, sem voucher ou link fora do bucket do site | 502 falha no envio
//
// `attached: false`: o PDF não baixou e o e-mail saiu só com o botão que abre o voucher.
// Toda tentativa de envio deixa linha em `wl_booking_action_log` (ação `voucher_email`).
// verify_jwt = true (config.toml): o claim `role` é lido sem conferir assinatura, de propósito.

// @ts-expect-error - Deno remote import
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { parseWlVoucherInput, sendWlVoucherEmail } from "../_shared/wl-voucher-email.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}
function env(k: string): string {
  // @ts-expect-error - Deno env
  return Deno.env.get(k)!;
}

/** Claim `role` do JWT (sem verificar assinatura: o gate verify_jwt da plataforma já fez isso). */
function isServiceRole(token: string): boolean {
  if (token === env("SUPABASE_SERVICE_ROLE_KEY")) return true;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload?.role === "service_role";
  } catch {
    return false;
  }
}

// @ts-expect-error - Deno global
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Autenticação necessária" }, 401);

  const token = authHeader.slice("Bearer ".length).trim();
  let actor = { profileId: null as string | null, label: "service_role" };
  if (!isServiceRole(token)) {
    const userClient = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
      auth: { persistSession: false },
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) return json({ error: "Sessão inválida" }, 401);
    const { data: isAdmin } = await userClient.rpc("is_hub_admin");
    if (isAdmin !== true) return json({ error: "Só a equipe Movepark envia o voucher por e-mail." }, 403);
    actor = { profileId: userData.user.id, label: userData.user.id };
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const parsed = parseWlVoucherInput(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const r = await sendWlVoucherEmail(admin, parsed.id, actor, parsed.email);
  if (!r.ok) return json({ error: r.error }, r.status);
  return json(r);
});
