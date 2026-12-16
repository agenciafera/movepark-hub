// Retomar uma conversa do WhatsApp fora da janela de 24 horas (07/12/2026).
//
// Passadas 24 horas da última mensagem do cliente, o WhatsApp recusa texto livre: só sai
// modelo aprovado pela Meta. A caixa de Conversas não tinha como mandar um, e a equipe
// ficava sem caminho para chamar o cliente de volta. O modelo `movepark_retomar_atendimento`
// tem dois botões de resposta rápida; o toque em qualquer um deles reabre a janela.
//
// Uma regra, duas superfícies: a Edge `mia-inbox` (botão "Retomar conversa" na tela) e a
// tool `inbox_resume_conversation` do MCP do Manager (ADR-012) chamam esta mesma função.
//
// O telefone sai da conversa gravada no beast-bots, nunca de quem chama: aceitar o número
// transformaria isto num disparador para qualquer telefone.
//
// Ver docs/specs/caixa-de-entrada-conversas.md.

import { sendWhatsAppTemplate, type SendTemplateArgs } from "./whatsapp.ts";

export const MODELO_DE_RETOMADA = "movepark_retomar_atendimento";
const JANELA_MS = 24 * 60 * 60 * 1000;

export type Janela = { aberta: boolean; ultimaDoCliente: string | null; fechaEm: string | null };

/** A janela de 24 horas conta da última fala do cliente. Sem fala do cliente, está fechada. */
export function janelaDoWhatsApp(
  falas: ReadonlyArray<{ papel?: string; em?: string }> | null | undefined,
  agora = Date.now(),
): Janela {
  let ultima: number | null = null;
  for (const f of falas ?? []) {
    if (f.papel !== "cliente" || !f.em) continue;
    const t = Date.parse(f.em);
    if (Number.isFinite(t) && (ultima === null || t > ultima)) ultima = t;
  }
  if (ultima === null) return { aberta: false, ultimaDoCliente: null, fechaEm: null };
  const fecha = ultima + JANELA_MS;
  return {
    aberta: agora < fecha,
    ultimaDoCliente: new Date(ultima).toISOString(),
    fechaEm: new Date(fecha).toISOString(),
  };
}

/**
 * O nome que vai na variável do modelo. A Meta recusa parâmetro com quebra de linha, tab ou
 * mais de quatro espaços seguidos (132018), então isso sai aqui, antes do envio.
 */
export function nomeParaModelo(v: unknown): string {
  if (typeof v !== "string") return "";
  return v.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim().slice(0, 60);
}

type Componente = { type?: string; text?: string; buttons?: Array<{ text?: string }> };

/** O texto como o cliente vê, para gravar na conversa: corpo com o nome e os botões. */
export function textoDoModelo(componentes: unknown, nome: string): string {
  const lista = Array.isArray(componentes) ? (componentes as Componente[]) : [];
  const corpo = lista.find((c) => String(c.type).toUpperCase() === "BODY")?.text ?? "";
  const botoes = lista
    .find((c) => String(c.type).toUpperCase() === "BUTTONS")
    ?.buttons?.map((b) => b.text)
    .filter((t): t is string => !!t) ?? [];
  const texto = corpo.replace(/\{\{\s*nome\s*\}\}/g, nome);
  return botoes.length ? `${texto}\n\n${botoes.map((b) => `[${b}]`).join(" ")}` : texto;
}

export type ChamarBeastBots = (corpo: Record<string, unknown>) => Promise<{ ok: boolean; status: number; json: unknown }>;

/** O `/inbox` do beast-bots com o token de admin. Só no servidor. */
export function beastBotsDoAmbiente(env: (k: string) => string): ChamarBeastBots | null {
  const base = env("MASTRA_BASE_URL").replace(/\/+$/, "");
  const token = env("MASTRA_ADMIN_TOKEN");
  if (!base || !token) return null;
  return async (corpo) => {
    const r = await fetch(`${base}/inbox`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ agentId: "movepark-hub", ...corpo }),
      signal: AbortSignal.timeout(45_000),
    });
    let json: unknown = null;
    try {
      json = await r.json();
    } catch {
      json = null;
    }
    return { ok: r.ok, status: r.status, json };
  };
}

export type ResultadoDaRetomada =
  | { ok: true; texto: string; wamid: string | null; registrada: boolean }
  | { ok: false; status: number; error: string };

export async function retomarConversa(
  deps: {
    // deno-lint-ignore no-explicit-any
    admin: any;
    beast: ChamarBeastBots;
    enviar?: (a: SendTemplateArgs) => Promise<{ ok: boolean; error?: string; wamid?: string }>;
    agora?: number;
  },
  p: { threadId: string; nome: unknown; ator: { id: string; nome: string } },
): Promise<ResultadoDaRetomada> {
  const threadId = p.threadId.trim();
  if (!threadId) return { ok: false, status: 400, error: "Faltou a conversa." };
  const nome = nomeParaModelo(p.nome);
  if (!nome) return { ok: false, status: 400, error: "Diga o nome do cliente para a mensagem." };

  const aberta = await deps.beast({ acao: "abrir", threadId });
  if (!aberta.ok) return { ok: false, status: 502, error: `A caixa de entrada respondeu ${aberta.status}.` };
  const conversa = (aberta.json ?? {}) as { telefone?: string; falas?: Array<{ papel?: string; em?: string }> };
  const telefone = String(conversa.telefone ?? "").replace(/\D/g, "");
  if (telefone.length < 10) return { ok: false, status: 422, error: "Esta conversa não é do WhatsApp." };

  if (janelaDoWhatsApp(conversa.falas, deps.agora ?? Date.now()).aberta) {
    return { ok: false, status: 409, error: "O cliente escreveu nas últimas 24 horas. Responda direto na conversa." };
  }

  const { data: modelo, error } = await deps.admin
    .from("whatsapp_template")
    .select("name, language, status, components")
    .eq("name", MODELO_DE_RETOMADA)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) return { ok: false, status: 500, error: "Não consegui ler o modelo." };
  if (!modelo || modelo.status !== "APPROVED") {
    return { ok: false, status: 409, error: "O modelo de retomada ainda não foi aprovado pela Meta." };
  }

  const envio = await (deps.enviar ?? sendWhatsAppTemplate)({
    to: telefone,
    template: modelo.name,
    language: modelo.language ?? undefined,
    bodyParams: [nome],
    bodyNames: ["nome"],
  });
  if (!envio.ok) return { ok: false, status: 502, error: `A Meta recusou o envio: ${envio.error ?? "sem motivo"}.` };

  const texto = textoDoModelo(modelo.components, nome);
  console.log(`[inbox-retomada] enviado thread=${threadId} por=${p.ator.id} wamid=${envio.wamid ?? "?"}`);

  // A mensagem já saiu; falhar ao gravar na conversa não pode virar erro, senão a pessoa
  // manda de novo e o cliente recebe duas.
  let registrada = false;
  try {
    const r = await deps.beast({
      acao: "registrar",
      threadId,
      texto,
      modelo: modelo.name,
      assumidaPor: p.ator.id,
      assumidaPorNome: p.ator.nome,
    });
    registrada = r.ok;
    if (!r.ok) console.error(`[inbox-retomada] não registrada thread=${threadId} status=${r.status}`);
  } catch (e) {
    console.error("[inbox-retomada] não registrada:", e instanceof Error ? e.message : e);
  }
  // Retomar é atender: se quem mandou é outro atendente, o banco grava a nota de troca
  // (16/12/2026). Mesma regra do "responder" da Edge mia-inbox.
  try {
    const { error: erroAtendente } = await deps.admin.rpc("inbox_attend", {
      p_thread: threadId,
      p_actor_key: p.ator.id,
      p_actor_label: p.ator.nome || "Equipe",
    });
    if (erroAtendente) console.error("[inbox-retomada] atendente não registrado:", erroAtendente.message);
  } catch (e) {
    console.error("[inbox-retomada] atendente não registrado:", e instanceof Error ? e.message : e);
  }
  return { ok: true, texto, wamid: envio.wamid ?? null, registrada };
}
