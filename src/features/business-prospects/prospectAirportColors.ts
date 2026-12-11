/**
 * Cor fixa por aeroporto na prospecção (11/12/2026). O vendedor trabalha por praça e precisa
 * achar os leads dela no olho, no filtro e no card.
 *
 * A cor é FIXA por sigla, nunca pela posição na lista: se fosse pela ordem, a chegada de um
 * aeroporto novo trocaria a cor de todos os outros e quem já se acostumou com "GRU azul" se
 * perderia. Os 12 aeroportos de maior volume têm cor escrita à mão (distintas entre si); qualquer
 * outra sigla cai numa cor calculada da própria sigla, que também não muda.
 *
 * O design system não tem paleta categórica (só marca e status), então ela mora aqui. Cada cor
 * traz fundo claro, texto escuro com contraste AA sobre o fundo, e um tom forte para o ponto e a
 * faixa do card.
 */

export type AirportColor = {
  /** Fundo claro da etiqueta e do botão selecionado. */
  bg: string;
  /** Texto e borda: contraste AA sobre `bg`. */
  fg: string;
  /** Tom forte: ponto do botão e faixa lateral do card. */
  dot: string;
};

export const AIRPORT_PALETTE: readonly AirportColor[] = [
  { bg: "#E3EEFF", fg: "#1D4ED8", dot: "#2563EB" }, // azul
  { bg: "#DDF4F1", fg: "#0F766E", dot: "#14B8A6" }, // verde-água
  { bg: "#FEF1D6", fg: "#92400E", dot: "#F59E0B" }, // âmbar
  { bg: "#FDE4EA", fg: "#BE123C", dot: "#E11D48" }, // rosa
  { bg: "#EDE9FE", fg: "#5B21B6", dot: "#7C3AED" }, // violeta
  { bg: "#E2F5E4", fg: "#166534", dot: "#22C55E" }, // verde
  { bg: "#FFE8D9", fg: "#9A3412", dot: "#F97316" }, // laranja
  { bg: "#DDF3FB", fg: "#0E7490", dot: "#06B6D4" }, // ciano
  { bg: "#FBE3F7", fg: "#A21CAF", dot: "#D946EF" }, // magenta
  { bg: "#ECF6D6", fg: "#3F6212", dot: "#84CC16" }, // lima
  { bg: "#E5E7FF", fg: "#3730A3", dot: "#6366F1" }, // índigo
  { bg: "#EEECEA", fg: "#57534E", dot: "#A8A29E" }, // pedra
];

/** Os aeroportos de maior volume, cada um com uma cor só dele. Só cresce; não reordene. */
const FIXED: Record<string, number> = {
  GRU: 0,
  VCP: 1,
  CGH: 2,
  GIG: 3,
  BSB: 4,
  CNF: 5,
  POA: 6,
  SDU: 7,
  CWB: 8,
  SSA: 9,
  REC: 10,
  FOR: 11,
};

function hashIndex(code: string): number {
  let h = 0;
  for (const ch of code) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % AIRPORT_PALETTE.length;
}

/** Cor do aeroporto pela sigla (sem diferenciar maiúscula). */
export function airportColor(code: string): AirportColor {
  const key = code.trim().toUpperCase();
  const idx = FIXED[key] ?? hashIndex(key);
  return AIRPORT_PALETTE[idx];
}
