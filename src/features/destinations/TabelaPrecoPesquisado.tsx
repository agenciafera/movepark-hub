import { Link } from "react-router-dom";
import { formatBRL, formatDate } from "@/lib/format";
import { durationLabel } from "@/features/price-index/priceIndex.logic";
import type { PesquisadoRow } from "@/features/destinations/destinoPrices.logic";

/**
 * Tabela de preço pesquisado de lote mapeado (ADR-010): o total por duração e a data da
 * pesquisa em cada linha. O nome leva à ficha do lote. Não tem botão de reserva nem vira
 * oferta no JSON-LD (ADR-009), porque a Movepark não vende essa vaga.
 *
 * Usada pela página "mais barato" e pela página de preços do destino, para as duas
 * mostrarem o mesmo número com a mesma data.
 */
export function TabelaPrecoPesquisado({ rows, days }: { rows: PesquisadoRow[]; days: number[] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[560px] text-left text-body-sm">
        <thead>
          <tr className="border-b border-hairline text-muted">
            <th className="py-2 pr-4 font-medium">Estacionamento</th>
            {days.map((d) => (
              <th key={d} className="py-2 pr-4 font-medium">
                {durationLabel(d)}
              </th>
            ))}
            <th className="py-2 font-medium">Pesquisado em</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-hairline-soft">
              <td className="py-2 pr-4 text-ink">
                {r.path ? (
                  <Link
                    to={r.path}
                    className="font-medium text-mp-indigo underline-offset-2 hover:underline"
                  >
                    {r.shortLabel}
                  </Link>
                ) : (
                  r.shortLabel
                )}
              </td>
              {r.totals.map((t, i) => (
                <td key={days[i]} className="py-2 pr-4 text-body">
                  {t == null ? <span className="text-muted">não pesquisado</span> : formatBRL(t)}
                </td>
              ))}
              <td className="py-2 text-muted">
                <time dateTime={r.researchedAt}>{formatDate(r.researchedAt)}</time>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
