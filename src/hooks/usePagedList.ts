import * as React from "react";
import { fatiarPagina, filtrarPorBusca } from "@/lib/paged-list";

/**
 * Busca e paginação de uma lista já carregada: devolve só as linhas da página, o total depois da
 * busca e o controle de página. Digitar na busca volta para a primeira página.
 *
 * `texto` diz o que da linha é pesquisável; sem ele a lista só pagina.
 */
export function usePagedList<T>(
  items: T[],
  opts: { pageSize?: number; texto?: (item: T) => string; resetKey?: unknown } = {},
) {
  const pageSize = opts.pageSize ?? 25;
  const [busca, setBusca] = React.useState("");
  const [page, setPage] = React.useState(0);
  const { texto, resetKey } = opts;
  const filtrados = React.useMemo(
    () => (texto ? filtrarPorBusca(items, busca, texto) : items),
    // `texto` costuma ser função criada a cada render; o que muda o resultado é a lista e a busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, busca],
  );
  React.useEffect(() => setPage(0), [busca, resetKey]);
  const fatia = fatiarPagina(filtrados, page, pageSize);
  return {
    rows: fatia.rows,
    page: fatia.page,
    setPage,
    pageSize,
    /** Itens depois da busca (é o total do paginador). */
    total: filtrados.length,
    /** Itens antes da busca. */
    totalSemBusca: items.length,
    busca,
    setBusca,
  };
}
