import type { ProspectRankingPeriod, ProspectRankingRow } from "./api";

/**
 * Ranking dos vendedores (12/12/2026): quem mais vende no período, com leads contatados e
 * vendidos. O banco já entrega ordenado; aqui ficam a colocação com empate e a largura das barras.
 */

export const RANKING_PERIODS: { value: ProspectRankingPeriod; label: string }[] = [
  { value: "week", label: "Semana" },
  { value: "month", label: "Mês" },
  { value: "all", label: "Tudo" },
];

export type RankedRow = ProspectRankingRow & { place: number };

/**
 * Colocação com empate: mesmo número de vendas e de contatos divide o lugar (1, 2, 2, 4). Quem
 * não fez nada no período fica sem colocação (place 0), para não ganhar medalha por estar na lista.
 */
export function rankRows(rows: ProspectRankingRow[]): RankedRow[] {
  let place = 0;
  return rows.map((r, i) => {
    const prev = rows[i - 1];
    if (!prev || prev.sold !== r.sold || prev.contacted !== r.contacted) place = i + 1;
    return { ...r, place: r.sold === 0 && r.contacted === 0 ? 0 : place };
  });
}

/** Largura da barra em % do maior valor da lista. Valor positivo tem um mínimo visível. */
export function barWidth(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 0;
  return Math.max(6, Math.round((value / max) * 100));
}

export function countLabel(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}
