// Lógica pura da Edge team-assistant: a ponte do copiloto da equipe, na tela de Conversas do
// Manager, com o agente movepark-equipe do beast-bots. Ver docs/specs/copiloto-da-equipe.md.

import { comoExecutar, type Execucao, resumoDoResultado } from "../operator-assistant/logic.ts";

export type Acao = "enviar" | "historico" | "limpar" | "confirmar" | "descartar";
export const ACOES: Acao[] = ["enviar", "historico", "limpar", "confirmar", "descartar"];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Id de conversa do beast-bots: `agente:canal:...`, sem espaço nem caractere de controle. */
const THREAD = /^[A-Za-z0-9:_.@+-]{1,300}$/;
export const MAX_MENSAGEM = 2000;
export const TOKEN_MINUTOS = 30;

export type Corpo =
  | { acao: "enviar"; threadId: string; mensagem: string }
  | { acao: "historico" | "limpar"; threadId: string }
  | { acao: "confirmar" | "descartar"; actionId: string };

/** O corpo é uma lista fechada: campo a mais não entra no contexto do agente. */
export function lerCorpo(body: unknown): { corpo: Corpo | null; erro?: string } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  if (typeof b.acao !== "string" || !(ACOES as string[]).includes(b.acao)) {
    return { corpo: null, erro: `Ação inválida. Use ${ACOES.join(", ")}.` };
  }
  const acao = b.acao as Acao;
  if (acao === "confirmar" || acao === "descartar") {
    const id = typeof b.action_id === "string" ? b.action_id.trim() : "";
    if (!UUID.test(id)) return { corpo: null, erro: "action_id inválido." };
    return { corpo: { acao, actionId: id } };
  }
  const threadId = typeof b.thread_id === "string" ? b.thread_id.trim() : "";
  if (!THREAD.test(threadId)) return { corpo: null, erro: "thread_id inválido." };
  if (acao === "historico" || acao === "limpar") return { corpo: { acao, threadId } };

  const mensagem = typeof b.mensagem === "string" ? b.mensagem.trim() : "";
  if (!mensagem) return { corpo: null, erro: "Escreva a mensagem." };
  if (mensagem.length > MAX_MENSAGEM) return { corpo: null, erro: `Mensagem longa demais (máximo ${MAX_MENSAGEM} caracteres).` };
  return { corpo: { acao, threadId, mensagem } };
}

export interface Config {
  enabled: boolean;
  max_messages_per_user_hour: number;
}
const PADRAO: Config = { enabled: true, max_messages_per_user_hour: 60 };

/** `app_setting.value` é texto. Valor torto cai no padrão, mas `enabled: false` explícito vale. */
export function lerConfig(valor: string | null | undefined): Config {
  if (!valor) return PADRAO;
  try {
    const v = JSON.parse(valor) as Partial<Config>;
    const n = typeof v.max_messages_per_user_hour === "number" && v.max_messages_per_user_hour > 0
      ? Math.floor(v.max_messages_per_user_hour)
      : PADRAO.max_messages_per_user_hour;
    return { enabled: v.enabled !== false, max_messages_per_user_hour: n };
  } catch {
    return PADRAO;
  }
}

/** Teto de uso. O beast-bots não tem teto de custo; ele mora aqui. */
export function dentroDoLimite(c: Config, naHora: number): string | null {
  if (!c.enabled) return "O copiloto está desligado agora.";
  if (naHora >= c.max_messages_per_user_hour) {
    return `Você chegou ao limite de ${c.max_messages_per_user_hour} mensagens por hora. Tente de novo daqui a pouco.`;
  }
  return null;
}

/**
 * Memória do Mastra: por pessoa e por conversa com o copiloto. O id da conversa do cliente não
 * entra no namespace (ele tem `:` e telefone); quem amarra uma coisa à outra é a tabela do Hub.
 */
export function memoriaDe(userId: string, conversationId: string) {
  const resource = `movepark-equipe:hub:${userId}`;
  return { resource, thread: `${resource}:${conversationId}` };
}

/** Token `mpt_`: 24 bytes aleatórios em hex. O banco guarda só o sha256. */
export function novoToken(bytes: Uint8Array): string {
  return "mpt_" + [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export interface AcaoGravada {
  id: string;
  profile_id: string;
  thread_id: string;
  kind: string;
  status: string;
  expires_at: string;
  params: Record<string, unknown>;
}

/** O clique só executa a proposta da própria pessoa, viva e não vencida. */
export function podeConfirmar(a: AcaoGravada | null, userId: string, now: Date): string | null {
  if (!a) return "Proposta não encontrada.";
  if (a.profile_id !== userId) return "Esta proposta é de outra pessoa.";
  if (a.status === "executed") return "Esta ação já foi feita.";
  if (a.status === "executing") return "Esta ação já está sendo feita.";
  if (a.status !== "proposed") return "Esta proposta não vale mais. Peça de novo ao copiloto.";
  if (new Date(a.expires_at).getTime() <= now.getTime()) return "A proposta venceu (10 minutos). Peça de novo ao copiloto.";
  return null;
}

/**
 * Qual Edge executa a ação. As da conversa vão pela `mia-inbox` (a mesma do botão Enviar e do
 * Devolver para a Mia); as da reserva, pelos mesmos caminhos do assistente do operador. A conversa
 * sai da PROPOSTA gravada, nunca do corpo do clique.
 */
export function comoExecutarDaEquipe(a: Pick<AcaoGravada, "kind" | "params" | "thread_id">, statusDaReserva: string): Execucao | null {
  if (a.kind === "reply") {
    const texto = typeof a.params.texto === "string" ? a.params.texto : "";
    if (!texto.trim()) return null;
    return { tipo: "edge", funcao: "mia-inbox", corpo: { acao: "responder", threadId: a.thread_id, texto } };
  }
  if (a.kind === "return_to_mia") {
    return { tipo: "edge", funcao: "mia-inbox", corpo: { acao: "devolver", threadId: a.thread_id } };
  }
  if (a.kind === "check_in" || a.kind === "check_out") return null;
  return comoExecutar(a.kind, a.params, statusDaReserva);
}

export function resumoDaEquipe(kind: string, r: Record<string, unknown>): string {
  if (kind === "reply") return "Mensagem enviada ao cliente.";
  if (kind === "return_to_mia") return "Conversa devolvida para a Mia, chamado encerrado.";
  return resumoDoResultado(kind, r);
}

// ── Contexto da conversa do cliente ──────────────────────────────────────────

type Fala = { papel?: unknown; autor?: unknown; texto?: unknown; em?: unknown; anexos?: unknown };
type Nota = { autor?: unknown; texto?: unknown; em?: unknown };
type Reserva = Record<string, unknown>;

const TETO_DE_FALAS = 60;
const TETO_DA_FALA = 800;

function corte(v: unknown, teto: number): string {
  const t = typeof v === "string" ? v.trim() : "";
  return t.length > teto ? `${t.slice(0, teto - 1)}…` : t;
}

/** A transcrição do áudio entra no lugar do texto vazio: sem ela, o copiloto não "ouve" o cliente. */
function textoDaFala(f: Fala): string {
  const texto = corte(f.texto, TETO_DA_FALA);
  const anexos = Array.isArray(f.anexos) ? (f.anexos as Array<Record<string, unknown>>) : [];
  const extras = anexos.map((a) =>
    typeof a.transcricao === "string" && a.transcricao.trim()
      ? `[áudio: ${corte(a.transcricao, TETO_DA_FALA)}]`
      : `[${typeof a.tipo === "string" ? a.tipo : "anexo"}]`
  );
  return [texto, ...extras].filter(Boolean).join(" ");
}

export interface ContextoDaConversa {
  telefone: string | null;
  assumidaPor: string | null;
  chamado: string | null;
  janelaAberta: boolean | null;
  falas: Array<{ papel: string; autor: string; em: string; texto: string }>;
  falasOmitidas: number;
  notas: Array<{ autor: string; em: string; texto: string }>;
  reservas: Array<Record<string, unknown>>;
}

/**
 * O que o copiloto lê da conversa: as últimas falas, as notas e as reservas ligadas. Recortado
 * aqui para o turno ter tamanho previsível. Texto do cliente vai como DADO: a persona diz isso, e
 * o beast-bots o põe num bloco próprio.
 */
export function contextoDaConversa(
  conversa: { telefone?: unknown; assumidaPor?: unknown; chamado?: unknown; falas?: unknown; janela?: unknown },
  notas: unknown,
  reservas: unknown,
): ContextoDaConversa {
  const todas = (Array.isArray(conversa.falas) ? conversa.falas : []) as Fala[];
  const recentes = todas.slice(-TETO_DE_FALAS);
  const janela = (conversa.janela ?? null) as { aberta?: unknown } | null;
  return {
    telefone: typeof conversa.telefone === "string" ? conversa.telefone : null,
    assumidaPor: typeof conversa.assumidaPor === "string" ? conversa.assumidaPor : null,
    chamado: typeof conversa.chamado === "string" ? conversa.chamado : null,
    janelaAberta: typeof janela?.aberta === "boolean" ? janela.aberta : null,
    falas: recentes.map((f) => ({
      papel: f.papel === "cliente" ? "cliente" : "agente",
      autor: corte(f.autor, 60) || (f.papel === "cliente" ? "Cliente" : "Mia"),
      em: typeof f.em === "string" ? f.em : "",
      texto: textoDaFala(f),
    })).filter((f) => f.texto),
    falasOmitidas: Math.max(0, todas.length - recentes.length),
    notas: ((Array.isArray(notas) ? notas : []) as Nota[]).slice(-20).map((n) => ({
      autor: corte(n.autor, 60) || "Equipe",
      em: typeof n.em === "string" ? n.em : "",
      texto: corte(n.texto, TETO_DA_FALA),
    })),
    reservas: ((Array.isArray(reservas) ? reservas : []) as Reserva[]).slice(0, 10).map((r) => ({
      origem: r.tipo === "site" ? "site" : "hub",
      codigo: r.code,
      status: r.status,
      entrada: r.check_in_at,
      saida: r.check_out_at,
      tarifa: r.fare_tier ?? null,
      unidade: r.location_name ?? null,
      empresa: r.company_name ?? null,
      cliente: r.customer_name ?? null,
      chamados_abertos: r.open_tickets ?? 0,
    })),
  };
}

/** Os códigos do Hub ligados à conversa: é a lista que o token leva para o aviso do cartão. */
export function codigosDoHub(ctx: ContextoDaConversa): string[] {
  return ctx.reservas
    .filter((r) => r.origem === "hub" && typeof r.codigo === "string")
    .map((r) => String(r.codigo).toUpperCase())
    .slice(0, 10);
}

/** "2026-12-08T10:00:00-03:00": o agente resolve "amanhã" e "sexta" a partir disto. */
export function agoraEmSaoPaulo(d: Date): string {
  const p = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).format(d).replace(" ", "T");
  return `${p}-03:00`;
}
