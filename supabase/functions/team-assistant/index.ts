// Edge Function: /team-assistant
// Ponte do copiloto da equipe, na tela de Conversas do Manager, com o agente `movepark-equipe`
// do beast-bots. Ver docs/specs/copiloto-da-equipe.md.
//
// POST /functions/v1/team-assistant
// Authorization: Bearer <JWT do hub_admin>
//   { acao: "enviar", thread_id, mensagem }  → { reply, used_tools, actions: [...] }
//   { acao: "historico", thread_id }         → { mensagens, actions }
//   { acao: "limpar", thread_id }            → { ok }
//   { acao: "confirmar", action_id }         → { status, resumo, pix? }
//   { acao: "descartar", action_id }         → { ok }
//
// ## Esta Edge é a fronteira de confiança
//
// O beast-bots confia em quem tem o token de serviço, então tudo que decide acesso acontece AQUI:
// a sessão (JWT), o papel hub_admin, a chave ligada e o teto de uso. O beast-bots NUNCA recebe o
// JWT: recebe um token `mpt_` que vale só na superfície /team do MCP, só para esta pessoa e esta
// conversa de cliente, e que é apagado no fim do turno (30 minutos é o teto, não o uso).
//
// A conversa do cliente (falas, notas e reservas) é lida aqui e vai no contexto do turno. Ela
// é DADO: o cliente escreve o que quiser, e a persona trata como tal.
//
// ## O copiloto propõe, a pessoa executa
//
// Ler, cotar, buscar e anotar acontecem sozinhos. Responder o cliente, devolver para a Mia,
// cancelar, trocar datas e trocar veículo viram proposta (`team_assistant_action`). Quem executa é
// o `confirmar`, no clique, com o JWT da pessoa e pelas MESMAS Edges dos botões da tela
// (`mia-inbox`, `cancel-booking`, `change-booking-dates(-paid)`, `change-booking-vehicle`).

// @ts-expect-error - Deno remote import
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  type AcaoGravada,
  agoraEmSaoPaulo,
  codigosDoHub,
  comoExecutarDaEquipe,
  contextoDaConversa,
  type Corpo,
  dentroDoLimite,
  lerConfig,
  lerCorpo,
  memoriaDe,
  novoToken,
  podeConfirmar,
  resumoDaEquipe,
  TOKEN_MINUTOS,
} from "./logic.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// @ts-expect-error - Deno global
const env = (k: string) => Deno.env.get(k) ?? "";

/** O agente cujas conversas a caixa de entrada mostra (o mesmo da mia-inbox). */
const AGENTE_DA_CAIXA = "movepark-hub";

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// deno-lint-ignore no-explicit-any
type Sb = any;

const COLUNAS_ACAO = "id, kind, summary, effect_cents, status, expires_at, result, error, created_at, params";

function cartao(a: Record<string, unknown>) {
  const params = (a.params ?? {}) as Record<string, unknown>;
  return {
    id: a.id, kind: a.kind, summary: a.summary, effect_cents: a.effect_cents, status: a.status,
    expires_at: a.expires_at, result: a.result ?? null, error: a.error ?? null,
    booking_code: params.booking_code ?? null,
    // A mensagem do reply aparece inteira no cartão: é ela que a pessoa confere antes do clique.
    texto: typeof params.texto === "string" ? params.texto : null,
  };
}

async function conversaAtual(admin: Sb, userId: string, threadId: string): Promise<string | null> {
  const { data } = await admin
    .from("team_assistant_message").select("conversation_id")
    .eq("profile_id", userId).eq("thread_id", threadId)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  return data?.conversation_id ?? null;
}

/** A conversa do cliente, lida no beast-bots com o token de admin (o mesmo caminho da mia-inbox). */
async function lerConversaDoCliente(admin: Sb, threadId: string) {
  const base = env("MASTRA_BASE_URL").replace(/\/+$/, "");
  const token = env("MASTRA_ADMIN_TOKEN");
  const r = await fetch(`${base}/inbox`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ acao: "abrir", agentId: AGENTE_DA_CAIXA, threadId }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!r.ok) throw new Error(`caixa ${r.status}`);
  const conversa = await r.json();
  const [{ data: cliente }, { data: notas }] = await Promise.all([
    admin.rpc("inbox_thread_customer", { p_thread: threadId, p_phone: conversa?.telefone ?? "" }),
    admin.rpc("inbox_notes", { p_thread: threadId }),
  ]);
  return contextoDaConversa(conversa ?? {}, notas, (cliente as { reservas?: unknown } | null)?.reservas);
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!jwt) return json({ error: "Faltou o token de sessão." }, 401);

  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const { data: u, error: erroAuth } = await admin.auth.getUser(jwt);
  if (erroAuth || !u?.user) return json({ error: "Sessão inválida." }, 401);
  const userId = u.user.id as string;
  const { data: perfil } = await admin.from("profiles").select("role, full_name, first_name").eq("id", userId).maybeSingle();
  // Só o super admin: a caixa de Conversas lê cliente de toda empresa.
  if (perfil?.role !== "hub_admin") return json({ error: "Acesso restrito." }, 403);

  let bruto: unknown;
  try {
    bruto = await req.json();
  } catch {
    return json({ error: "Corpo inválido." }, 400);
  }
  const { corpo, erro } = lerCorpo(bruto);
  if (!corpo) return json({ error: erro }, 400);

  const { data: cfgRow } = await admin.from("app_setting").select("value").eq("key", "team_assistant").maybeSingle();
  const cfg = lerConfig(cfgRow?.value);

  // ── Descartar / confirmar ─────────────────────────────────────────────────
  if (corpo.acao === "descartar" || corpo.acao === "confirmar") {
    const { data: a } = await admin
      .from("team_assistant_action").select("id, profile_id, thread_id, booking_id, kind, status, expires_at, params")
      .eq("id", corpo.actionId).maybeSingle();

    if (corpo.acao === "descartar") {
      if (a && a.profile_id === userId && a.status === "proposed") {
        await admin.from("team_assistant_action")
          .update({ status: "dismissed", decided_at: new Date().toISOString() })
          .eq("id", a.id).eq("status", "proposed");
      }
      return json({ ok: true });
    }

    if (!cfg.enabled) return json({ error: "O copiloto está desligado agora." }, 503);
    const recusa = podeConfirmar(a as AcaoGravada | null, userId, new Date());
    if (recusa) {
      if (a && a.status === "proposed" && new Date(a.expires_at) <= new Date()) {
        await admin.from("team_assistant_action").update({ status: "expired" }).eq("id", a.id).eq("status", "proposed");
      }
      return json({ error: recusa }, 409);
    }
    if (!a) return json({ error: "Proposta não encontrada." }, 404);

    // Trava contra clique duplo: só um pedido passa de proposed para executing.
    const { data: travada } = await admin
      .from("team_assistant_action")
      .update({ status: "executing", decided_at: new Date().toISOString() })
      .eq("id", a.id).eq("status", "proposed").select("id").maybeSingle();
    if (!travada) return json({ error: "Esta ação já está sendo feita." }, 409);

    let statusDaReserva = "";
    if (a.booking_id) {
      const { data: reserva } = await admin.from("booking").select("status").eq("id", a.booking_id).maybeSingle();
      statusDaReserva = reserva?.status ?? "";
    }
    const exec = comoExecutarDaEquipe(a as AcaoGravada, statusDaReserva);
    let ok = false;
    let resultado: Record<string, unknown> = {};
    let falha: string | null = null;
    try {
      if (!exec || exec.tipo !== "edge") throw new Error("Ação desconhecida.");
      const r = await fetch(`${env("SUPABASE_URL")}/functions/v1/${exec.funcao}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${jwt}`, apikey: env("SUPABASE_ANON_KEY"), "Content-Type": "application/json" },
        body: JSON.stringify(exec.corpo),
        signal: AbortSignal.timeout(60_000),
      });
      resultado = await r.json().catch(() => ({}));
      ok = r.ok;
      if (!ok) falha = String(resultado.error ?? `Falhou (${r.status}).`);
    } catch (e) {
      falha = e instanceof Error ? e.message : String(e);
    }

    const resumo = ok ? resumoDaEquipe(a.kind, resultado) : `Não foi feito: ${falha}`;
    const pix = ok && resultado.mode === "charge"
      ? { copia_e_cola: resultado.qr_code ?? null, vence_em: resultado.expires_at ?? null }
      : null;
    await admin.from("team_assistant_action").update({
      status: ok ? "executed" : "failed",
      result: { resumo, ...(pix ? { pix } : {}) },
      error: ok ? null : falha,
    }).eq("id", a.id);
    console.log(`[team-assistant] confirmar uid=${userId} kind=${a.kind} ok=${ok}`);

    const conversa = await conversaAtual(admin, userId, a.thread_id);
    if (conversa) {
      await admin.from("team_assistant_message").insert({
        profile_id: userId, thread_id: a.thread_id, conversation_id: conversa, role: "system",
        content: `${ok ? "Ação confirmada" : "Ação falhou"}: ${resumo}`, action_ids: [a.id],
      });
    }
    return json({ status: ok ? "executed" : "failed", resumo, pix }, ok ? 200 : 502);
  }

  const comConversa = corpo as Exclude<Corpo, { acao: "confirmar" | "descartar" }>;
  const threadId = comConversa.threadId;

  // ── Limpar ────────────────────────────────────────────────────────────────
  if (comConversa.acao === "limpar") {
    await admin.from("team_assistant_action")
      .update({ status: "expired", decided_at: new Date().toISOString() })
      .eq("profile_id", userId).eq("thread_id", threadId).eq("status", "proposed");
    await admin.from("team_assistant_message").insert({
      profile_id: userId, thread_id: threadId, conversation_id: crypto.randomUUID(), role: "system", content: "Nova conversa",
    });
    return json({ ok: true });
  }

  // ── Histórico ─────────────────────────────────────────────────────────────
  if (comConversa.acao === "historico") {
    const conversa = await conversaAtual(admin, userId, threadId);
    if (!conversa) return json({ mensagens: [], actions: [] });
    const { data: msgs } = await admin
      .from("team_assistant_message").select("role, content, action_ids, created_at, error")
      .eq("profile_id", userId).eq("thread_id", threadId).eq("conversation_id", conversa)
      .neq("content", "Nova conversa")
      .order("created_at", { ascending: true }).limit(80);
    const ids = [...new Set((msgs ?? []).flatMap((m: { action_ids: string[] }) => m.action_ids ?? []))];
    const { data: acoes } = ids.length
      ? await admin.from("team_assistant_action").select(COLUNAS_ACAO).in("id", ids)
      : { data: [] };
    return json({
      mensagens: (msgs ?? [])
        .filter((m: Record<string, unknown>) => m.content || !m.error)
        .map((m: Record<string, unknown>) => ({ role: m.role, text: m.content, action_ids: m.action_ids ?? [], created_at: m.created_at })),
      actions: (acoes ?? []).map(cartao),
    });
  }

  // ── Enviar ────────────────────────────────────────────────────────────────
  const pedido = comConversa as Extract<Corpo, { acao: "enviar" }>;
  const base = env("MASTRA_BASE_URL").replace(/\/+$/, "");
  const tokenServico = env("MASTRA_TEAM_TOKEN");
  if (!base || !tokenServico || !env("MASTRA_ADMIN_TOKEN")) {
    return json({ error: "Copiloto não configurado: faltam MASTRA_BASE_URL, MASTRA_TEAM_TOKEN ou MASTRA_ADMIN_TOKEN." }, 503);
  }

  const umaHora = new Date(Date.now() - 3600_000).toISOString();
  const { count: naHora } = await admin.from("team_assistant_message").select("id", { count: "exact", head: true })
    .eq("profile_id", userId).eq("role", "user").gte("created_at", umaHora);
  const limite = dentroDoLimite(cfg, naHora ?? 0);
  if (limite) return json({ error: limite }, cfg.enabled ? 429 : 503);

  let contexto;
  try {
    contexto = await lerConversaDoCliente(admin, threadId);
  } catch (e) {
    console.error(`[team-assistant] conversa do cliente: ${e instanceof Error ? e.message : String(e)}`);
    return json({ error: "Não consegui ler a conversa do cliente agora. Tente de novo." }, 502);
  }

  const conversa = (await conversaAtual(admin, userId, threadId)) ?? crypto.randomUUID();
  const inicioDoTurno = new Date();
  await admin.from("team_assistant_message").insert({
    profile_id: userId, thread_id: threadId, conversation_id: conversa, role: "user", content: pedido.mensagem,
  });

  // Token do turno. Os vencidos desta pessoa saem junto, para a tabela não acumular.
  await admin.from("team_assist_session").delete().eq("profile_id", userId).lt("expires_at", new Date().toISOString());
  const token = novoToken(crypto.getRandomValues(new Uint8Array(24)));
  const { data: sessao, error: erroSessao } = await admin.from("team_assist_session").insert({
    token_hash: await sha256Hex(token), profile_id: userId, thread_id: threadId,
    booking_codes: codigosDoHub(contexto),
    expires_at: new Date(Date.now() + TOKEN_MINUTOS * 60_000).toISOString(),
  }).select("id").single();
  if (erroSessao) return json({ error: "Não consegui abrir a sessão do copiloto." }, 500);

  try {
    const { data: recentes } = await admin
      .from("team_assistant_action").select("kind, status, result, error, params")
      .eq("profile_id", userId).eq("thread_id", threadId)
      .in("status", ["executed", "failed", "dismissed"])
      .gte("decided_at", new Date(Date.now() - 30 * 60_000).toISOString())
      .order("decided_at", { ascending: false }).limit(5);

    let resposta: Response;
    try {
      resposta = await fetch(`${base}/equipe/chat`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenServico}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: pedido.mensagem }],
          requestContext: {
            "movepark.team.assistToken": token,
            "movepark.team.userName": String(perfil?.full_name || perfil?.first_name || u.user.email || "Equipe"),
            "movepark.team.now": agoraEmSaoPaulo(new Date()),
            "movepark.team.conversation": contexto,
            "movepark.team.recentActions": (recentes ?? []).map((r: Record<string, unknown>) => ({
              kind: r.kind,
              booking_code: (r.params as Record<string, unknown> | null)?.booking_code ?? null,
              status: r.status,
              result: (r.result as Record<string, unknown> | null)?.resumo ?? r.error ?? null,
            })),
          },
          memory: memoriaDe(userId, conversa),
        }),
        signal: AbortSignal.timeout(110_000),
      });
    } catch (cause) {
      await admin.from("team_assistant_message").insert({
        profile_id: userId, thread_id: threadId, conversation_id: conversa, role: "assistant", content: "",
        error: `beast-bots: ${cause instanceof Error ? cause.message : String(cause)}`,
      });
      return json({ error: "O copiloto não respondeu a tempo. Tente de novo." }, 504);
    }

    const texto = await resposta.text();
    if (!resposta.ok) {
      console.error(`[team-assistant] beast-bots ${resposta.status}: ${texto.slice(0, 300)}`);
      await admin.from("team_assistant_message").insert({
        profile_id: userId, thread_id: threadId, conversation_id: conversa, role: "assistant", content: "",
        error: `beast-bots ${resposta.status}`,
      });
      return json({ error: "O copiloto está com problema agora. Tente de novo em instantes." }, 502);
    }

    let corpoAgente: { reply?: unknown; used_tools?: unknown } = {};
    try {
      corpoAgente = JSON.parse(texto);
    } catch {
      corpoAgente = {};
    }
    const reply = typeof corpoAgente.reply === "string" ? corpoAgente.reply : "";
    const usedTools = Array.isArray(corpoAgente.used_tools) ? corpoAgente.used_tools.filter((t) => typeof t === "string") : [];

    const { data: novas } = await admin
      .from("team_assistant_action").select(COLUNAS_ACAO)
      .eq("profile_id", userId).eq("thread_id", threadId).eq("status", "proposed")
      .gte("created_at", inicioDoTurno.toISOString())
      .order("created_at", { ascending: true });
    const actions = (novas ?? []).map(cartao);

    await admin.from("team_assistant_message").insert({
      profile_id: userId, thread_id: threadId, conversation_id: conversa, role: "assistant",
      content: reply, used_tools: usedTools, action_ids: actions.map((x: { id: unknown }) => x.id),
    });

    return json({ reply, used_tools: usedTools, actions });
  } finally {
    // O token só serve durante o turno.
    await admin.from("team_assist_session").delete().eq("id", sessao.id);
  }
}

// @ts-expect-error - Deno global
if (import.meta.main) Deno.serve(handler);
