// Edge Function: /whatsapp-events
//
// Recebe os eventos do webhook da Meta repassados pelo beast-bots (o app da Meta tem uma URL só, e
// ela é a do beast-bots, que atende a Mia). O beast-bots confere a assinatura da Meta antes de
// repassar; aqui a porta é o token próprio do repasse.
//
// POST /functions/v1/whatsapp-events   (Authorization: Bearer <WHATSAPP_EVENTS_TOKEN>)
//   corpo: o JSON cru do webhook da Meta (object "whatsapp_business_account").
//   → 200 { ok, entrega: { recebidos, achados }, templates, avisos } | 401 | 405
//
// O que faz (docs/specs/whatsapp-meta-templates.md § 4, fase 2):
// - avisos de entrega (`messages.statuses`): entregue, lida, falhou e a cobrança, gravados na
//   mensagem da campanha pelo wamid (`marketing_whatsapp_status_apply`);
// - eventos de template (status, categoria, qualidade): atualizam o catálogo e a história na hora;
// - eventos do número (qualidade): só avisam;
// - avisa a equipe por e-mail do que mudou (aprovado, recusado, pausado, reclassificado, qualidade).
//
// verify_jwt = false (supabase/config.toml): quem chama é o beast-bots, sem JWT. Responde 200 mesmo
// quando nada casa, para o repasse não insistir num evento que não é de campanha.

// @ts-expect-error - Deno remote import
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { alertarMudancasDoWhatsApp } from "../_shared/marketing/alerta.ts";
import { aplicarEventosDeTemplate, lerEventosDaMeta } from "../_shared/marketing/whatsapp-eventos.ts";
import { tokenConfere } from "./logic.ts";

// @ts-expect-error - Deno global
const env = (k: string) => Deno.env.get(k) ?? "";

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

// @ts-expect-error - Deno global
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const recebido = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!tokenConfere(recebido, env("WHATSAPP_EVENTS_TOKEN"))) return json({ error: "unauthorized" }, 401);

  const corpo = await req.json().catch(() => null);
  const ev = lerEventosDaMeta(corpo);
  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

  let entrega: unknown = null;
  if (ev.statuses.length > 0) {
    const { data, error } = await admin.rpc("marketing_whatsapp_status_apply", { p_statuses: ev.statuses });
    if (error) console.error("[whatsapp-events] avisos de entrega:", error.message);
    entrega = data;
  }
  let templates: unknown[] = [];
  try {
    templates = ev.templates.length > 0 ? await aplicarEventosDeTemplate(admin, ev.templates) : [];
  } catch (e) {
    console.error("[whatsapp-events] eventos de template:", e instanceof Error ? e.message : e);
  }
  const avisos = await alertarMudancasDoWhatsApp(admin, {
    templates: templates as Parameters<typeof alertarMudancasDoWhatsApp>[1]["templates"],
    numero: ev.numero,
  });
  return json({ ok: true, entrega, templates: templates.length, avisos });
});
