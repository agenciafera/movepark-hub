import * as React from "react";
import { DownloadSimple } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { downloadCsv, toCsv } from "@/lib/csv";
import { fetchBookingsForExport, type BookingPageFilters } from "./api";
import {
  EXPORT_MAX_ROWS,
  exportFileName,
  exportHeaders,
  exportProgressLabel,
  exportRow,
  type ExportOptions,
  type ExportScope,
} from "./bookingsExport.logic";

const n = (v: number) => v.toLocaleString("pt-BR");

/**
 * Baixa a lista de reservas do recorte em CSV (fase 6 das reservas unificadas). O arquivo segue os
 * filtros da tela.
 *
 * Desde 03/12/2026 a experiência é "dizer antes, não depois": o botão mostra quantas reservas vão
 * sair ("Exportar 250 reservas"), um recorte acima do teto pede decisão ANTES de baixar (encurtar
 * o período ou levar as 10.000 mais recentes), o andamento aparece enquanto a planilha é montada
 * página a página, e o nome do arquivo carrega o recorte (`exportFileName`).
 */
export function ExportBookingsButton({
  filters,
  options,
  filePrefix,
  total,
  scope,
}: {
  filters: Omit<BookingPageFilters, "page" | "pageSize">;
  options: ExportOptions;
  filePrefix: string;
  /** Total do recorte, pelo servidor; `undefined` enquanto a lista conta. */
  total?: number;
  scope: ExportScope;
}) {
  const [busy, setBusy] = React.useState(false);
  const [confirmando, setConfirmando] = React.useState(false);
  const acimaDoTeto = total !== undefined && total > EXPORT_MAX_ROWS;

  async function exportar() {
    setConfirmando(false);
    setBusy(true);
    const toastId = toast.loading(exportProgressLabel(0, Math.min(total ?? 0, EXPORT_MAX_ROWS)));
    try {
      const { total: encontradas, rows } = await fetchBookingsForExport(
        filters,
        EXPORT_MAX_ROWS,
        (fetched, soma) => toast.loading(exportProgressLabel(fetched, soma), { id: toastId }),
      );
      if (rows.length === 0) {
        toast.error("Nenhuma reserva nesse recorte para exportar.", { id: toastId });
        return;
      }
      const csv = toCsv(rows.map((r) => exportRow(r, options)), exportHeaders(options));
      downloadCsv(exportFileName(filePrefix, scope), csv);
      if (encontradas > rows.length) {
        toast.warning(
          `O arquivo tem as ${n(rows.length)} reservas mais recentes de ${n(encontradas)}.`,
          { id: toastId },
        );
      } else {
        toast.success(
          `${n(rows.length)} ${rows.length === 1 ? "reserva exportada" : "reservas exportadas"}.`,
          { id: toastId },
        );
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para exportar.", { id: toastId });
    } finally {
      setBusy(false);
    }
  }

  const rotulo =
    busy ? "Exportando..."
    : total === undefined ? "Exportar"
    : `Exportar ${n(total)} ${total === 1 ? "reserva" : "reservas"}`;

  return (
    <>
      <Button
        variant="secondary"
        onClick={() => (acimaDoTeto ? setConfirmando(true) : exportar())}
        disabled={busy || total === 0}
      >
        <DownloadSimple className="h-4 w-4" aria-hidden />
        {rotulo}
      </Button>

      <Dialog open={confirmando} onOpenChange={setConfirmando}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>A planilha leva até {n(EXPORT_MAX_ROWS)} reservas</DialogTitle>
            <DialogDescription>
              Este recorte tem {n(total ?? 0)}. Encurte o período para pegar todas, ou leve agora
              as {n(EXPORT_MAX_ROWS)} mais recentes.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmando(false)}>
              Encurtar o período
            </Button>
            <Button size="sm" onClick={exportar}>
              Levar as {n(EXPORT_MAX_ROWS)} mais recentes
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
