// Edge Function: /get-payment-config
// Config pública de pagamento para o checkout: a PUBLIC KEY do Pagar.me (tokenização client-side) e a
// POLÍTICA de parcelamento (app_setting, bloqueada por RLS para o consumidor). Sem auth (CORS aberto).
// A public key é publishable — seguro expor. verify_jwt = false no deploy.
//
// GET /functions/v1/get-payment-config
// → { public_key, installment_policy, google_pay }  (google_pay: null quando desligado)
// Com `google_pay.audience = "testers"` o botão só sai para quem `is_tester()`: o front manda o
// JWT do usuário logado no Authorization e a resposta deixa de ser cacheável publicamente.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { montarConfigPublica } from "./logic.ts";
import { parseGooglePayConfig } from "../_shared/payments/google-pay.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const { data: settings } = await admin
    .from("app_setting")
    .select("key, value")
    .in("key", ["card_installment_policy", "google_pay"]);
  const valor = (key: string) => settings?.find((s) => s.key === key)?.value ?? null;

  // Google Pay só para testadores: pergunta ao banco com o JWT de quem chamou (nunca com a
  // service role, que conta como testador). Sem sessão, ou com a anon key, dá falso.
  const gp = parseGooglePayConfig(valor("google_pay"));
  const soTestadores = gp?.audience === "testers";
  let isTester = false;
  const authHeader = req.headers.get("Authorization");
  if (soTestadores && authHeader?.startsWith("Bearer ")) {
    const userClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { auth: { persistSession: false }, global: { headers: { Authorization: authHeader } } },
    );
    const { data } = await userClient.rpc("is_tester");
    isTester = data === true;
  }

  // A rota e aberta: o corpo abaixo e publico. O montarConfigPublica recusa chave
  // com cara de secreta, para um erro de configuracao nao virar vazamento. Ver logic.ts.
  const config = montarConfigPublica(
    Deno.env.get("PAGARME_PUBLIC_KEY"),
    valor("card_installment_policy"),
    valor("google_pay"),
    isTester,
  );

  return new Response(
    JSON.stringify(config),
    {
      status: 200,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": soTestadores ? "private, no-store" : "public, max-age=60",
      },
    },
  );
});
