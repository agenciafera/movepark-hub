/** Declaração de tipo do `menor-por-dia.mjs`, para o front importar com tipo. */

export interface OpcaoPorDia {
  days: number;
  total: number | null;
  /** Quem pratica (marca do parceiro). */
  onde: string;
  /** Tipo de vaga, já no idioma da página. */
  vaga: string;
}

export interface MenorPorDia extends OpcaoPorDia {
  total: number;
  perDay: number;
}

export declare function menorPorDia(opcoes: (OpcaoPorDia | null | undefined)[]): MenorPorDia | null;

export declare function fraseMenorPorDia(m: MenorPorDia, lugar: string): string;

export declare function ganchoPorDia(m: { perDay: number; days: number } | null): string | null;

/** Do mais completo para o mais curto; vazio quando não há preço. */
export declare function ganchosMenorPorDia(
  opcoes: ({ days: number; total: number | null } | null | undefined)[],
): string[];
