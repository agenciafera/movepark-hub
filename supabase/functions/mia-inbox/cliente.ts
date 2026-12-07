/**
 * Pistas do cliente na conversa (07/12/2026). Ver docs/specs/chamado-de-atendimento.md.
 *
 * Quando a conversa passa para a equipe, a Mia fica calada e não procura mais nada. Se o cliente
 * mandar o e-mail ou o código da reserva depois disso, ninguém liga uma coisa à outra. Aqui sai,
 * do que o cliente escreveu, o que serve para achar o cadastro: e-mail, código do Hub
 * (MP-XXXXXX) e número do pedido do site (AAMMDD-NNNN). A Edge vincula sozinha o que casar.
 */

export type FalaComPapel = { papel?: string; texto?: string | null };
export type Pistas = { emails: string[]; reservas: string[] };

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const CODIGO_HUB = /\bMP-?[A-Za-z0-9]{6}\b/gi;
const PEDIDO_SITE = /\b\d{6}-\d{3,5}\b/g;

/** Até 5 pistas de cada tipo, só do que o CLIENTE escreveu, sem repetir. */
export function pistasDoCliente(falas: FalaComPapel[]): Pistas {
  const emails = new Set<string>();
  const reservas = new Set<string>();
  for (const f of falas) {
    if (f.papel !== "cliente" || !f.texto) continue;
    for (const m of f.texto.match(EMAIL) ?? []) emails.add(m.toLowerCase().replace(/\.+$/, ""));
    for (const m of f.texto.match(CODIGO_HUB) ?? []) reservas.add(`MP-${m.slice(-6).toUpperCase()}`);
    for (const m of f.texto.match(PEDIDO_SITE) ?? []) reservas.add(m);
  }
  return { emails: [...emails].slice(0, 5), reservas: [...reservas].slice(0, 5) };
}

export const TIPOS_DE_VINCULO = ["reserva", "email", "telefone"] as const;
export type TipoDeVinculo = (typeof TIPOS_DE_VINCULO)[number];

export function tipoDeVinculo(v: unknown): TipoDeVinculo | null {
  return typeof v === "string" && (TIPOS_DE_VINCULO as readonly string[]).includes(v)
    ? (v as TipoDeVinculo)
    : null;
}
