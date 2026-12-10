// Busca e paginação de uma lista que já está carregada no navegador. Lógica pura, sem React.
//
// Serve para catálogo de tamanho limitado (posts, perguntas, lotes mapeados): a lista vem inteira
// e a tela mostra uma página por vez. Lista que cresce sem teto (extrato, reservas, eventos)
// pagina no servidor, e não passa por aqui.

/** Minúsculas e sem acento, para "sao paulo" achar "São Paulo". */
export function normalizarBusca(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Filtra pelos termos digitados. Cada termo (separado por espaço) precisa aparecer no texto do
 * item, em qualquer ordem: "gru coberto" acha "Coberto - GRU".
 */
export function filtrarPorBusca<T>(items: T[], busca: string, texto: (item: T) => string): T[] {
  const termos = normalizarBusca(busca).split(/\s+/).filter(Boolean);
  if (termos.length === 0) return items;
  return items.filter((item) => {
    const alvo = normalizarBusca(texto(item));
    return termos.every((t) => alvo.includes(t));
  });
}

/** Última página válida (base zero) para um total e um tamanho de página. */
export function ultimaPagina(total: number, pageSize: number): number {
  return Math.max(0, Math.ceil(total / pageSize) - 1);
}

/** A fatia da página pedida. Página além do fim cai na última, nunca numa tela vazia. */
export function fatiarPagina<T>(items: T[], page: number, pageSize: number): { rows: T[]; page: number } {
  const p = Math.min(Math.max(0, page), ultimaPagina(items.length, pageSize));
  return { rows: items.slice(p * pageSize, (p + 1) * pageSize), page: p };
}
