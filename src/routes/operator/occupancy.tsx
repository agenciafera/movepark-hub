import * as React from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { subDays } from "date-fns";
import { PeriodPicker } from "@/features/manager-filters/PeriodPicker";
import {
  DEFAULT_PERIOD,
  periodFromUrl,
  periodToUrl,
  resolvePeriod,
  toDayString,
  type PeriodState,
} from "@/features/manager-filters/managerFilters.logic";
import { useUrlFilters } from "@/lib/useUrlFilters";
import { EmptyState } from "@/components/shared/EmptyState";
import { useOperatorLocations } from "@/features/locations/api";
import {
  useLocationOccupancy,
  useSetDateBlocked,
  useWlExternalOccupancy,
} from "@/features/availability/api";
import { buildOccupancyMatrix, withExternal } from "@/features/availability/occupancy.logic";
import {
  OccupancyCalendar,
  OccupancyLegend,
  type CalendarDay,
} from "@/features/availability/OccupancyCalendar";
import { useAuth } from "@/auth/context";
import { useHasWl } from "@/features/companies/useHasWl";

/**
 * Período no endereço (03/12/2026), com o seletor do dashboard no lugar dos dois campos de data.
 * A Ocupação olha para a frente, então os atalhos são de futuro e o padrão é "próximos 14 dias",
 * os mesmos 14 dias que os campos abriam.
 */
const FILTROS = { periodo: "next14", de: "", ate: "" };
const PADRAO: PeriodState = { ...DEFAULT_PERIOD, preset: "next14", compare: "none" };

export default function OperatorOccupancy() {
  const { effectiveCompanyIds } = useAuth();
  const { hasWl } = useHasWl();
  const companyId = effectiveCompanyIds[0];
  const { data: locations, isLoading: loadingLocs } = useOperatorLocations(effectiveCompanyIds);

  const [locationId, setLocationId] = React.useState<string>("");
  const { filters: f, set } = useUrlFilters(FILTROS);
  const period = React.useMemo(() => periodFromUrl(f) ?? PADRAO, [f]);
  const range = React.useMemo(() => resolvePeriod(period), [period]);
  // A RPC e o calendário recebem dia inicial e dia final inclusivos.
  const from = toDayString(range.from);
  const to = toDayString(subDays(range.to, 1));

  // seleciona a primeira unidade automaticamente
  React.useEffect(() => {
    if (!locationId && locations && locations.length > 0) {
      setLocationId(locations[0].id);
    }
  }, [locations, locationId]);

  const { data: rows, isLoading, error } = useLocationOccupancy(
    locationId || undefined,
    from,
    to,
  );
  const matrix = React.useMemo(() => buildOccupancyMatrix(rows ?? []), [rows]);

  // Pull ao vivo do WL (vagas vendidas por fora) — best-effort.
  const { data: wl } = useWlExternalOccupancy(
    companyId,
    locationId || undefined,
    from,
    to,
  );
  const wlByLpt = wl?.byLpt ?? {};

  const setBlocked = useSetDateBlocked();

  async function applyBlock(lptId: string, date: string, blocked: boolean) {
    await setBlocked.mutateAsync({ locationParkingTypeId: lptId, date, blocked });
  }

  async function toggleBlock(lptId: string, date: string, blocked: boolean) {
    const next = !blocked;
    try {
      await applyBlock(lptId, date, next);
      toast.success(next ? "Data bloqueada" : "Data liberada", {
        action: {
          label: "Desfazer",
          onClick: () => {
            applyBlock(lptId, date, blocked).catch((err: unknown) => {
              toast.error(err instanceof Error ? err.message : "Falha ao desfazer");
            });
          },
        },
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao atualizar a data");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Ocupação"
        description="Vagas reservadas por data em cada tipo de vaga. Clique numa data para bloquear/liberar reservas (reforma, evento, lotação por fora)."
      />

      <Card>
        <CardContent className="flex flex-wrap items-end gap-4 p-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="loc">Unidade</Label>
            <select
              id="loc"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
              disabled={loadingLocs || (locations ?? []).length === 0}
              className="h-10 min-w-56 rounded-sm border border-hairline bg-canvas px-3 text-body-sm"
            >
              {(locations ?? []).map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="occupancy-period">Período</Label>
            <PeriodPicker
              id="occupancy-period"
              value={period}
              onChange={(p) => set(periodToUrl(p))}
              showCompare={false}
              horizon="future"
              align="start"
              className="h-10 w-full tablet:w-[230px]"
            />
          </div>
        </CardContent>
      </Card>

      {wl && wl.failed > 0 && (
        <p role="status" className="-mt-2 text-caption text-error">
          Não conseguimos ler agora as vendas do seu site. Os números abaixo mostram só as reservas
          feitas pela Movepark.
        </p>
      )}

      {wl?.ready && (
        <p className="-mt-2 text-caption text-muted">
          Os números somam as reservas do hub e as vagas vendidas no white-label (ao vivo). O número
          embaixo do dia é o total de vagas ocupadas.
        </p>
      )}

      {loadingLocs || isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : error ? (
        <div className="rounded-md border border-error bg-badge-cancelled-bg p-4 text-body-sm text-error">
          Erro ao carregar ocupação:{" "}
          {error instanceof Error ? error.message : "desconhecido"}
        </div>
      ) : matrix.rows.length === 0 ? (
        <EmptyState
          title="Sem dados de ocupação"
          description="Escolha uma unidade e um período com vagas ativas."
        />
      ) : (
        <div className="flex flex-col gap-6">
          {matrix.rows.map((row) => {
            const data: Record<string, CalendarDay> = {};
            for (const d of matrix.dates) {
              const cell = row.cells[d];
              if (!cell) continue;
              const ext = wlByLpt[row.lptId]?.[d] ?? 0;
              const eff = withExternal(cell.booked, ext, cell.capacity);
              data[d] = {
                count: eff.count,
                capacity: cell.capacity,
                pct: eff.pct,
                booked: cell.booked,
                external: ext,
                blocked: cell.blocked,
              };
            }
            return (
              <Card key={row.lptId}>
                <CardContent className="flex flex-col gap-4 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-col gap-0.5">
                      <h3 className="text-body font-medium text-ink">{row.name}</h3>
                      <p className="text-caption text-muted">
                        Clique numa data para bloquear ou liberar as vendas.
                      </p>
                    </div>
                    <OccupancyLegend />
                  </div>
                  <OccupancyCalendar
                    from={from}
                    to={to}
                    data={data}
                    onToggle={(date, blocked) => toggleBlock(row.lptId, date, blocked)}
                    disabled={setBlocked.isPending}
                    showWl={hasWl}
                  />
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
