import { CalendarBlank } from "@phosphor-icons/react";
import { Skeleton } from "@/components/ui/skeleton";
import { scopeSummary, type ScopeInput } from "./bookingsScope.logic";

/**
 * Linha entre os filtros e a tabela dizendo o que está na tela: quantas reservas e de que
 * recorte de data (03/12/2026). É o que a planilha do Exportar vai levar, então fica à vista
 * mesmo na lista padrão, em que nenhum período foi escolhido.
 */
export function BookingsScopeLine(input: ScopeInput) {
  const { count, scope } = scopeSummary(input);
  return (
    <div
      data-testid="recorte-da-lista"
      className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 text-body-sm text-muted"
    >
      <CalendarBlank aria-hidden className="shrink-0 text-mp-indigo" size={16} />
      {count ? (
        <span className="font-semibold tabular-nums text-ink">{count}</span>
      ) : (
        <Skeleton className="h-4 w-24" />
      )}
      <span aria-hidden className="text-muted-soft">
        ·
      </span>
      <span>{scope}</span>
    </div>
  );
}
