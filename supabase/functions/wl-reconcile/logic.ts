// Lógica pura da reconciliação WL→Hub (E2.5.2) — testável sem rede.
import { wlNumberOrNull, type WlReconcileDay } from "../_shared/wl/client.ts";

export interface ReconcileRow {
  date: string;
  external: number;
  capacity: number | null;
  available: number | null;
}

/** Inteiro finito ou `null`. Ausente, texto solto e NaN viram `null`, nunca 0. */
function intOrNull(v: unknown): number | null {
  const n = wlNumberOrNull(v);
  return n === null ? null : Math.trunc(n);
}

/**
 * Linhas pra wl_reconcile_apply, por dia: `external` = sold_wl (vendas próprias do WL), mais o
 * que o WL diz de `capacity` e `available`. Quando o WL não manda `available` (ou `capacity`)
 * numérico, vai `null`: 0 quer dizer esgotado e só vale quando o WL disse 0. Aceita tanto o dia
 * já lido para a reconciliação quanto a linha crua.
 */
export function buildReconcileRows(
  days: Array<Partial<WlReconcileDay> | Record<string, unknown>>,
): ReconcileRow[] {
  return (days ?? [])
    .filter((d) => d && d.date)
    .map((d) => {
      const sold = wlNumberOrNull(d.sold_wl) ?? 0;
      return {
        date: String(d.date),
        external: Math.max(0, sold),
        capacity: intOrNull(d.capacity),
        available: intOrNull(d.available),
      };
    });
}

/**
 * Resposta sem nenhum dia é falha da vaga, não leitura boa: carimbar `reconciled_at` com ela
 * diria que o WL foi lido quando não se sabe nada do período.
 */
export function assertReconcileRows(rows: ReconcileRow[]): ReconcileRow[] {
  if (!rows.length) throw new Error("WL não devolveu nenhum dia de disponibilidade");
  return rows;
}

/** Janela de reconciliação (hoje .. hoje+N) em YYYY-MM-DD (UTC). */
export function reconcileWindow(today: Date, daysAhead = 90): { start: string; end: string } {
  const iso = (dt: Date) => dt.toISOString().slice(0, 10);
  const end = new Date(today);
  end.setUTCDate(end.getUTCDate() + daysAhead);
  return { start: iso(today), end: iso(end) };
}
