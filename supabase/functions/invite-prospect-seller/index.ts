// Edge Function: /invite-prospect-seller
// Convite de vendedor da prospecção B2B (11/12/2026), pela tela Vendedores do Manager. Só
// hub_admin convida. Cria a conta se o e-mail ainda não tem uma (generateLink invite; se já existe,
// magiclink), concede os escopos de plataforma prospects:read/write pela RPC
// manager_prospect_seller_grant chamada COM O JWT de quem convida (o gate e o granted_by ficam no
// banco, num lugar só) e manda o e-mail com o link de entrada. O link leva a /login, que manda
// quem tem prospects:read para /manager/vendas.
//
// POST /functions/v1/invite-prospect-seller   Authorization: Bearer <JWT de hub_admin>
//   { email }
// → { ok: true, user_id, new_account, sent: true }
//   403 se não for hub_admin | 400 e-mail inválido ou erro do banco
//   502 se o acesso foi dado mas o e-mail não saiu ({ error, user_id, sent: false })
//
// O vendedor continua com papel `customer`: nada de empresa nem do Manager. Ver
// docs/specs/prospeccao-b2b.md.

// @ts-expect-error - Deno remote import
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getEmailConfig, sendEmail, siteUrl, tplProspectSellerInvite } from "../_shared/email.ts";
import { fallbackLinkType, grantErrorMessage, parseSellerInviteInput } from "./logic.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}
function env(k: string): string {
  // @ts-expect-error - Deno env
  return Deno.env.get(k)!;
}

// @ts-expect-error - Deno global
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ error: "Autenticação necessária" }, 401);

  const userClient = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    auth: { persistSession: false },
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData.user) return json({ error: "Sessão inválida" }, 401);
  const { data: isAdmin } = await userClient.rpc("is_hub_admin");
  if (isAdmin !== true) return json({ error: "Só a equipe Movepark dá acesso de vendedor." }, 403);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const parsed = parseSellerInviteInput(body);
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const email = parsed.email;

  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });

  // 1. Link de entrada. `invite` cria a conta; se ela já existe, magiclink.
  const redirectTo = `${siteUrl()}/login`;
  let link = await admin.auth.admin.generateLink({ type: "invite", email, options: { redirectTo } });
  const newAccount = !link.error;
  const fallback = fallbackLinkType(Boolean(link.error));
  if (fallback) {
    link = await admin.auth.admin.generateLink({ type: fallback, email, options: { redirectTo } });
  }
  const url: string | undefined = link.data?.properties?.action_link;
  const userId: string | undefined = link.data?.user?.id;
  if (link.error || !url || !userId) {
    return json({ error: link.error?.message ?? "Falha ao gerar o link de acesso." }, 400);
  }

  // 2. Acesso: a RPC roda com o JWT de quem convida (gate hub_admin e granted_by no banco).
  const { error: grantErr } = await userClient.rpc("manager_prospect_seller_grant", {
    p_email: email,
  });
  if (grantErr) return json({ error: grantErrorMessage(grantErr) }, 400);

  // Rastro: quem convidou quem. Só log; o link não é gravado.
  console.log(
    `[invite-prospect-seller] ${userData.user.id} convidou ${userId} (conta nova=${newAccount})`,
  );

  // 3. E-mail. O vendedor é equipe interna, não parceiro: envio direto, sem guarda de silêncio.
  const { data: inviter } = await admin
    .from("profiles")
    .select("full_name")
    .eq("id", userData.user.id)
    .maybeSingle();
  const { from } = await getEmailConfig(admin);
  if (!from) {
    return json(
      { error: "O acesso foi dado, mas o remetente de e-mail não está configurado.", user_id: userId, sent: false },
      502,
    );
  }
  const mail = tplProspectSellerInvite((inviter?.full_name as string | null) ?? null, url);
  const r = await sendEmail({ from, to: email, subject: mail.subject, html: mail.html });
  if (!r.ok) {
    return json(
      { error: `O acesso foi dado, mas o e-mail não saiu: ${r.error ?? "erro de envio"}`, user_id: userId, sent: false },
      502,
    );
  }

  return json({ ok: true, user_id: userId, new_account: newAccount, sent: true });
});
