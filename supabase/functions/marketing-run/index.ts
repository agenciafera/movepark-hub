// Edge Function: /marketing-run
//
// Executa uma rodada de uma campanha de marketing pelo botão da tela do Manager. O motor mora em
// _shared/marketing/run.ts e é o mesmo que a tool marketing_run_campaign do MCP usa, então as
// travas valem igual para tela e IA (docs/specs/marketing-mcp.md § 6).
//
// POST /functions/v1/marketing-run   { "campaignId": uuid, "acao"?: "executar" | "simular" | "testar",
//                                      "limit"?: number, "para"?: e-mail }
// executar (padrão) → { enrolled, processed, sent, skipped, suppressed, failed, completed,
//                       dispatchEnabled, testRecipient, capRemaining }
// simular           → teste de mesa (simulate.ts): quem recebe, quem fica de fora, custo. Não grava.
// testar            → manda os e-mails da campanha para `para`, que precisa estar na lista fechada
//                     marketing_test_addresses. Não matricula nem conta no teto do dia.
// previa            → { campaignId?, locationIds?, email: { subject, preheader?, blocks } }: o e-mail
//                     montado pelo mesmo montador do envio, os problemas dos blocos e as fotos de
//                     e-mail das unidades. Não grava nada (docs/specs/email-de-campanha-em-blocos.md).
// upload            → { tipo: "image/jpeg" | "image/png" }: URL assinada para subir a imagem no
//                     bucket público marketing-media, e a URL pública que vai no bloco.
// whatsapp_templates → { sincronizar?: boolean, status?: "APPROVED" | ... }: o catálogo de templates
//                     do WhatsApp (status, categoria, variáveis, exemplo, custo); com sincronizar,
//                     lê a conta da Meta antes (docs/specs/whatsapp-meta-templates.md).
// whatsapp_template | whatsapp_salvar | whatsapp_enviar | whatsapp_duplicar | whatsapp_apagar |
// whatsapp_saude     → gestão de templates do WhatsApp pela tela: detalhe com história, rascunho
//                     ({ id?, modelo }), enviar para a Meta, duplicar ({ nome, novo_nome? }), apagar
//                     e saúde do número. As mesmas funções das ferramentas de IA (whatsapp-gestao.ts).
// testar             também aceita `telefone` (lista fechada marketing_test_phones) e `canal`
//                     ("email", "whatsapp" ou "todos", o padrão).
//
// Quem pode chamar: hub_admin (JWT do painel). É ferramenta de disparo em massa, então a trava é
// explícita e não depende só de `verify_jwt`.
//
// Rotina (desde 02/12/2026): o pg_cron `marketing-run` chama com o header `x-marketing-run-key`
// (chave no Vault, conferida por `marketing_run_expected_key`) e corpo vazio, a cada 15 minutos das
// 8h às 21h. Roda toda campanha em andamento e toda agendada que chegou na hora, uma rodada cada,
// com o ator "servidor". Com a chave geral desligada não roda nada: senão cada passagem gravaria
// uma mensagem segurada por pessoa. Antes das campanhas, a rotina sincroniza o catálogo de templates
// do WhatsApp com a Meta, mesmo com a chave desligada: o envio sempre lê o status atual.
// Spec: docs/specs/marketing-automation.md § 7.2.

// @ts-expect-error - Deno remote import
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { type Actor, runCampaign, RunError } from "../_shared/marketing/run.ts";
import { enviarTeste, previaDoEmail, simularCampanha } from "../_shared/marketing/simulate.ts";
import { lerBaseDeCusto } from "../_shared/marketing/custo.ts";
import { listarTemplates, sincronizarTemplates } from "../_shared/marketing/whatsapp.ts";
import {
  apagarTemplate,
  detalheDoTemplate,
  duplicarTemplate,
  enviarParaAprovacao,
  GestaoError,
  lerModelo,
  salvarRascunho,
  saudeDoWhatsApp,
} from "../_shared/marketing/whatsapp-gestao.ts";
import { deveRodarNaRotina, lerPedido } from "./logic.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

// deno-lint-ignore no-explicit-any
type Sb = any;

/** Uma rodada de cada campanha que a rotina deve rodar. Erro numa não para as outras. */
async function rodarRotina(admin: Sb) {
  let catalogo: unknown = null;
  try {
    catalogo = await sincronizarTemplates(admin);
  } catch (e) {
    console.error("[marketing-run] sincronização dos templates do WhatsApp falhou:", e instanceof Error ? e.message : e);
  }
  const { data: chave } = await admin
    .from("app_setting").select("value").eq("key", "marketing_dispatch_enabled").maybeSingle();
  if (String(chave?.value ?? "").toLowerCase() !== "true") {
    return { rodou: 0, motivo: "chave geral desligada", catalogo };
  }

  const { data: campanhas } = await admin
    .from("marketing_campaign")
    .select("id, name, status, scheduled_at")
    .is("deleted_at", null)
    .in("status", ["running", "scheduled"]);
  const ator: Actor = { kind: "servidor", id: null, label: "Rotina de campanhas" };
  const resultados: Array<Record<string, unknown>> = [];
  for (const c of (campanhas ?? []) as Array<{ id: string; name: string; status: string; scheduled_at: string | null }>) {
    if (!deveRodarNaRotina(c)) continue;
    try {
      const r = await runCampaign(admin, c.id, { limit: 200, actor: ator });
      resultados.push({ campanha: c.name, ...r });
    } catch (e) {
      const erro = e instanceof Error ? e.message : String(e);
      console.error(`[marketing-run] rotina, campanha ${c.id}: ${erro}`);
      resultados.push({ campanha: c.name, erro });
    }
  }
  return { rodou: resultados.length, resultados, catalogo };
}

// @ts-expect-error - Deno global
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const admin = createClient(
    // @ts-expect-error - Deno env
    Deno.env.get("SUPABASE_URL")!,
    // @ts-expect-error - Deno env
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  // ── Rotina: chave interna, roda o que está em andamento ────────────────────
  const chaveDaRotina = (req.headers.get("x-marketing-run-key") ?? "").trim();
  if (chaveDaRotina) {
    const { data: esperada } = await admin.rpc("marketing_run_expected_key");
    if (!esperada || chaveDaRotina !== esperada) return json({ error: "forbidden" }, 403);
    return json(await rodarRotina(admin));
  }

  // ── Gate: só hub_admin ─────────────────────────────────────────────────────
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return json({ error: "unauthorized" }, 401);
  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) return json({ error: "unauthorized" }, 401);
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profile?.role !== "hub_admin") return json({ error: "forbidden" }, 403);

  // ── Entrada ────────────────────────────────────────────────────────────────
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "payload inválido" }, 400);
  }
  const pedido = lerPedido(body);
  if (!pedido.ok) return json({ error: pedido.erro }, 400);

  const ator: Actor = { kind: "hub_admin", id: userData.user.id, label: userData.user.email ?? "hub_admin" };
  try {
    if (pedido.acao === "previa") {
      return json(await previaDoEmail(admin, {
        campaignId: pedido.campaignId,
        locationIds: pedido.locationIds,
        email: pedido.email,
      }));
    }
    if (pedido.acao === "upload") {
      const ext = pedido.tipo === "image/png" ? "png" : "jpg";
      const path = `campanhas/${crypto.randomUUID()}.${ext}`;
      const { data, error } = await admin.storage.from("marketing-media").createSignedUploadUrl(path);
      if (error || !data) throw new RunError(400, error?.message ?? "não deu para preparar o envio da imagem");
      const { data: pub } = admin.storage.from("marketing-media").getPublicUrl(path);
      return json({ path, token: data.token, url: pub.publicUrl });
    }
    if (
      pedido.acao === "whatsapp_template" || pedido.acao === "whatsapp_salvar" || pedido.acao === "whatsapp_enviar" ||
      pedido.acao === "whatsapp_duplicar" || pedido.acao === "whatsapp_apagar" || pedido.acao === "whatsapp_saude"
    ) {
      const ctx = { actor: ator, via: "tela" as const };
      const ref = { nome: pedido.nome, idioma: pedido.idioma };
      if (pedido.acao === "whatsapp_saude") return json(await saudeDoWhatsApp(admin));
      if (pedido.acao === "whatsapp_salvar") {
        return json(await salvarRascunho(admin, { id: pedido.id, modelo: lerModelo(pedido.modelo) }, ctx));
      }
      if (pedido.acao === "whatsapp_enviar") return json(await enviarParaAprovacao(admin, ref, ctx));
      if (pedido.acao === "whatsapp_duplicar") {
        return json(await duplicarTemplate(admin, { ...ref, novoNome: pedido.novoNome }, ctx));
      }
      if (pedido.acao === "whatsapp_apagar") return json(await apagarTemplate(admin, ref, ctx));
      const { data: base } = await admin.rpc("marketing_cost_basis");
      return json(await detalheDoTemplate(admin, ref, lerBaseDeCusto(base)));
    }
    if (pedido.acao === "whatsapp_templates") {
      const sincronizacao = pedido.sincronizar ? await sincronizarTemplates(admin) : null;
      const { data: base } = await admin.rpc("marketing_cost_basis");
      const templates = await listarTemplates(admin, { status: pedido.status, base: lerBaseDeCusto(base) });
      return json({ templates, sincronizacao });
    }
    if (pedido.acao === "simular") return json(await simularCampanha(admin, pedido.campaignId, ator));
    if (pedido.acao === "testar") {
      return json(await enviarTeste(admin, pedido.campaignId, {
        para: pedido.para,
        telefone: pedido.telefone,
        canal: pedido.canal,
        actor: ator,
      }));
    }
    const r = await runCampaign(admin, pedido.campaignId, { limit: pedido.limit, actor: ator });
    return json(r);
  } catch (e) {
    if (e instanceof RunError || e instanceof GestaoError) return json({ error: e.message }, e.status);
    return json({ error: e instanceof Error ? e.message : "falha ao executar a campanha" }, 500);
  }
});
