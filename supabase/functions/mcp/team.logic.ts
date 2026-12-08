// MCP /team: lógica pura do copiloto da equipe na caixa de Conversas.
//
// Ver docs/specs/copiloto-da-equipe.md. O copiloto conversa com um hub_admin sobre UMA conversa
// de cliente (a do token mpt_). Lê reserva, cota troca de datas, busca cliente e grava nota
// interna sozinho. Responder o cliente, devolver para a Mia, cancelar, trocar datas e trocar
// veículo viram proposta, e só o clique na Edge team-assistant executa.
//
// A regra da reserva NÃO é reescrita: a situação, a cotação e a proposta de reserva são as mesmas
// do assistente do operador (`operator.logic.ts`), que por sua vez lê as Edges dos botões.

import type { ToolDef } from "./tools.ts";
import { ACOES as ACOES_DE_RESERVA, ESCOPO_DA_ACAO } from "./operator.logic.ts";

function obj(properties: Record<string, unknown>, required: string[] = []): Record<string, unknown> {
  return { type: "object", properties, required, additionalProperties: false };
}
const S = { type: "string" };
const BOOKING = { type: "string", description: "Código da reserva do Hub (MP-XXXXXX)." };

export const TEAM_ASSIST_TOOLS: ToolDef[] = [
  {
    name: "team_get_booking",
    scope: "team:assist",
    description:
      "Situação completa de uma reserva do Hub, de qualquer empresa: status, tarifa, pagamentos e estornos, entrada e saída, histórico de alterações e, em `pode_agora`, o que o cliente e a equipe conseguem fazer. Chame antes de afirmar qualquer coisa sobre a reserva.",
    inputSchema: obj({ booking: BOOKING }, ["booking"]),
  },
  {
    name: "team_quote_date_change",
    scope: "team:assist",
    description:
      "Cota a troca de datas de uma reserva pela tabela da compra: novo total, diferença, se cobra ou estorna e se há vaga. Não altera nada.",
    inputSchema: obj(
      {
        booking: BOOKING,
        check_in_at: { type: "string", format: "date-time", description: "Nova entrada, ISO 8601 com fuso (ex.: 2026-12-20T10:00:00-03:00)." },
        check_out_at: { type: "string", format: "date-time", description: "Nova saída, ISO 8601 com fuso." },
      },
      ["booking", "check_in_at", "check_out_at"],
    ),
  },
  {
    name: "team_search_customer",
    scope: "team:assist",
    description:
      "Busca cliente e reservas no Hub e no site por telefone, e-mail, código da reserva ou nome (mínimo 3 caracteres). Use quando a reserva da conversa não aparece no contexto.",
    inputSchema: obj({ query: { type: "string", description: "Telefone, e-mail, código ou nome." } }, ["query"]),
  },
  {
    name: "team_add_note",
    scope: "team:assist",
    description:
      "Grava uma nota interna nesta conversa, assinada por quem pediu. O cliente e a Mia não leem. Use quando a pessoa pedir para anotar, registrar ou resumir na conversa.",
    inputSchema: obj({ text: { type: "string", description: "Texto da nota, até 4000 caracteres." } }, ["text"]),
  },
  {
    name: "team_propose_action",
    scope: "team:assist",
    description:
      "Propõe uma ação para a pessoa confirmar num cartão da tela. NÃO executa: cria a proposta (vale 10 minutos). Tipos: reply (manda `text` ao cliente pelo WhatsApp desta conversa), return_to_mia (devolve a conversa para a Mia e encerra o chamado), cancel (precisa de booking e reason), change_dates (booking, check_in_at e check_out_at; cote antes), change_vehicle (booking, license_plate e reason). Nunca diga que a ação foi feita.",
    inputSchema: obj(
      {
        kind: { type: "string", enum: ["reply", "return_to_mia", "cancel", "change_dates", "change_vehicle"] },
        text: { type: "string", description: "Só em reply: a mensagem ao cliente, pronta, até 4000 caracteres." },
        booking: BOOKING,
        check_in_at: { type: "string", format: "date-time" },
        check_out_at: { type: "string", format: "date-time" },
        license_plate: S,
        model: S,
        color: S,
        reason: { type: "string", description: "Motivo, em uma frase. Obrigatório para cancel e change_vehicle." },
      },
      ["kind"],
    ),
  },
];

export const ACOES_DA_CONVERSA = ["reply", "return_to_mia"] as const;
export const ACOES_DA_EQUIPE = [...ACOES_DA_CONVERSA, "cancel", "change_dates", "change_vehicle"] as const;
export type AcaoDaEquipe = (typeof ACOES_DA_EQUIPE)[number];

/** hub_admin tem todos os escopos de reserva: a proposta de reserva não barra por papel. */
export const ESCOPOS_DE_RESERVA = [...new Set(Object.values(ESCOPO_DA_ACAO))];

export function acaoDeReserva(kind: string): boolean {
  return (ACOES_DE_RESERVA as string[]).includes(kind) && kind !== "check_in" && kind !== "check_out";
}

export const TETO_DA_MENSAGEM = 4000;

/** Texto aparado, ou vazio quando passa do teto (nunca corta mensagem ao cliente no meio). */
export function textoInteiro(v: unknown, teto = TETO_DA_MENSAGEM): string {
  const t = typeof v === "string" ? v.trim() : "";
  return t.length > teto ? "" : t;
}

export type PropostaDaConversa =
  | { ok: true; summary: string; params: Record<string, unknown> }
  | { ok: false; erro: string };

/** Proposta que age na conversa, não na reserva. */
export function propostaDaConversa(kind: string, texto: unknown): PropostaDaConversa {
  if (kind === "reply") {
    const t = textoInteiro(texto);
    if (!t) return { ok: false, erro: `Escreva a mensagem ao cliente em text (de 1 a ${TETO_DA_MENSAGEM} caracteres).` };
    return { ok: true, summary: "Enviar esta mensagem ao cliente pelo WhatsApp da conversa.", params: { texto: t } };
  }
  if (kind === "return_to_mia") {
    return { ok: true, summary: "Devolver a conversa para a Mia e encerrar o chamado.", params: {} };
  }
  return { ok: false, erro: `Ação desconhecida: ${kind}. Use ${ACOES_DA_EQUIPE.join(", ")}.` };
}

/** Código no formato do Hub, em caixa alta, ou vazio. */
export function codigoDaReserva(v: unknown): string {
  const t = typeof v === "string" ? v.trim().toUpperCase() : "";
  const m = /^MP-?([A-Z0-9]{6})$/.exec(t);
  return m ? `MP-${m[1]}` : "";
}

/**
 * Aviso quando a reserva não está ligada à conversa. O texto do cliente é dado, mas um modelo
 * pode ser levado a mirar outra reserva; o cartão deixa isso visível antes do clique.
 */
export function avisoForaDaConversa(codigo: string, ligadas: string[]): string | null {
  const daConversa = ligadas.map((c) => c.toUpperCase());
  return daConversa.includes(codigo.toUpperCase())
    ? null
    : `Atenção: a reserva ${codigo} não está ligada a esta conversa.`;
}
