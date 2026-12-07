// Edge Function: /support-handoff (07/12/2026)
//
// A Mia passou a conversa para a equipe (tool `chamar_atendente` no beast-bots): avisa no
// Telegram, com o que o cliente pediu e o link da conversa no Manager. A conversa já foi marcada
// como assumida lá, então o agente está calado e ela aparece no filtro "Chamados" de Conversas.
// Ver docs/specs/chamado-de-atendimento.md § Pedido de atendimento à Mia.
//
// POST /functions/v1/support-handoff   (Authorization: Bearer <WHATSAPP_EVENTS_TOKEN>)
//   { telefone, nome, motivo, reserva?, email?, threadId }
//
// A reserva e o e-mail que a Mia recolheu viram vínculo da conversa (`inbox_thread_link`, origem
// "mia"), para a equipe abrir a conversa já com o cliente e as reservas ao lado.
//   → 200 { ok, avisado } | 400 | 401 | 405
//
// verify_jwt = false (supabase/config.toml): quem chama é o beast-bots, com o mesmo token do
// repasse da Meta (`whatsapp-events`), que já é o segredo da ponte beast-bots → Hub.

// @ts-expect-error - Deno remote import
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { avisarNoTelegram } from "../_shared/telegram.ts";
import { siteUrl } from "../_shared/site.ts";
import { tokenConfere } from "../whatsapp-events/logic.ts";
import { lerPedido } from "./logic.ts";

// @ts-expect-error - Deno global
const env = (k: string) => Deno.env.get(k) ?? "";

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } });

// @ts-expect-error - Deno global
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const recebido = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!tokenConfere(recebido, env("WHATSAPP_EVENTS_TOKEN"))) return json({ error: "unauthorized" }, 401);

  const lido = lerPedido(await req.json().catch(() => null));
  if (!lido.ok) return json({ error: lido.error }, 400);
  const p = lido.pedido;

  // Vincula antes de avisar: quem clica no link do Telegram já encontra o cliente na conversa.
  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
  const pistas = [
    ...(p.reserva ? [["reserva", p.reserva]] : []),
    ...(p.email ? [["email", p.email]] : []),
  ];
  for (const [kind, value] of pistas) {
    const { error } = await admin.rpc("inbox_thread_link_add", {
      p_thread: p.threadId,
      p_kind: kind,
      p_value: value,
      p_source: "mia",
      p_actor: null,
      p_phone: p.telefone,
    });
    if (error) console.error("[support-handoff] vínculo não gravado:", error.message);
  }

  const avisado = await avisarNoTelegram({
    titulo: "Cliente pediu atendimento à Mia",
    mensagem: p.motivo,
    campos: [
      ["Cliente", p.nome],
      ["WhatsApp", p.telefone],
      ["Reserva", p.reserva],
      ["E-mail informado", p.email],
    ],
    link: `${siteUrl()}/manager/conversas?c=${encodeURIComponent(p.threadId)}`,
  });
  console.log(`[support-handoff] thread=${p.threadId} reserva=${p.reserva ?? "-"} avisado=${avisado}`);
  return json({ ok: true, avisado });
});
