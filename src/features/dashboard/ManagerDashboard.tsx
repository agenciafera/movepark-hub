import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from "recharts";
import { format, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Panel, PanelTitle } from "@/components/shared/Panel";
import { BookingTable } from "@/features/bookings/BookingTable";
import { defaultColumnSettings, visibleColumnIds } from "@/features/bookings/bookingColumns.logic";
import { useBookingsPage } from "@/features/bookings/api";
import { useRevenueByPaymentDay, useRevenueByRange } from "@/features/reports/api";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useManagerFilters } from "@/features/manager-filters/context";
import { ManagerFilterBar } from "@/features/manager-filters/ManagerFilterBar";
import { formatRangeLabel, periodLabel } from "@/features/manager-filters/managerFilters.logic";
import { FARE_TIER_LABEL } from "@/lib/fares";
import { formatBRL } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useManagerOverview, useManagerDailyFlow, useOccupancyDaily, todayIsoDate } from "./api";
import { useWlRevenue } from "@/features/finance/wlRevenue";
import { useUrlFilters } from "@/lib/useUrlFilters";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SOURCE_OPTIONS, type SourceFilter } from "@/features/bookings/unifiedBookingRow.logic";
import { mergeDailyByOrigin, originBreakdown } from "./revenueByOrigin.logic";
import { bestRevenueDay } from "./operatorInsights.logic";
import { flowTotals, hourLabel, occupancyDaySeries } from "./dashboardMetrics.logic";
import { OccupancyDailyPanel } from "./OccupancyDailyPanel";
import { ChannelsPanel } from "./ChannelsPanel";
import {
  concentration,
  dominantStay,
  networkInsight,
  rankDetail,
  rankLocations,
  share,
  shortStayShare,
  stayBars,
  unitInsight,
  compareNoun,
} from "./managerInsights.logic";

const int = (n: number | null | undefined) => Number(n ?? 0).toLocaleString("pt-BR");

/** Bloco de número dentro de um card, o mesmo desenho da "Qualidade da operação" do parceiro. */
function Bloco({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex flex-col justify-center rounded-md bg-surface-soft p-3.5">
      <div className="text-caption text-muted">{rotulo}</div>
      <div className="mt-1.5 text-display-sm tabular-nums text-ink">{valor}</div>
    </div>
  );
}

/**
 * Colunas de "Reservas recentes" na visão da unidade: as padrão, sem a da unidade (repetiria o mesmo
 * nome em toda linha) e sem a do voucher, que ficava cortada na borda do card e já está na reserva.
 */
const COLUNAS_RECENTES = visibleColumnIds(defaultColumnSettings()).filter(
  (c) => c !== "parking" && c !== "voucher",
);

/** Linha com o card largo (gráfico) e o card estreito ao lado. */
const DUAS_COLUNAS = "grid grid-cols-1 gap-5 desktop:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]";

/** Grade de cards iguais, com tantas colunas quanto cards (até 3). */
function colunas(n: number): string {
  if (n >= 3) return "grid grid-cols-1 gap-5 tablet:grid-cols-2 desktop:grid-cols-3";
  if (n === 2) return "grid grid-cols-1 gap-5 desktop:grid-cols-2";
  return "grid grid-cols-1 gap-5";
}
const oneDecimal = (n: number) =>
  Number(n ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Meia-lua da rede: quantas unidades geraram receita, do total ativo. */
const ARC_LENGTH = 282.74;

function NetworkGauge({ earning, total }: { earning: number; total: number }) {
  const filled = total > 0 ? (earning / total) * ARC_LENGTH : 0;
  return (
    <div className="mx-auto w-full max-w-[212px]">
      <div className="relative aspect-[212/112]">
        <svg
          viewBox="0 0 212 112"
          preserveAspectRatio="xMidYMax meet"
          className="block h-full w-full"
        >
          <path
            d="M16 100 A90 90 0 0 1 196 100"
            fill="none"
            stroke="hsl(var(--surface-strong))"
            strokeWidth="18"
            strokeLinecap="round"
          />
          {/* Zero não desenha: a ponta arredondada pinta um ponto mesmo com
              traço de comprimento zero, e o ponto lia como "tem algo". */}
          {filled > 0 && (
            <path
              d="M16 100 A90 90 0 0 1 196 100"
              fill="none"
              stroke="hsl(var(--mp-primary))"
              strokeWidth="18"
              strokeLinecap="round"
              strokeDasharray={`${filled.toFixed(1)} ${ARC_LENGTH}`}
            />
          )}
        </svg>
        <div className="absolute inset-x-0 bottom-0 text-center">
          <div className="text-display-xl tabular-nums leading-none text-ink">{int(earning)}</div>
        </div>
      </div>
      <p className="mt-2 text-center text-caption text-muted">
        de {int(total)} {total === 1 ? "unidade" : "unidades"}
      </p>
    </div>
  );
}

/**
 * Origem no endereço (`?origem=hub|wl`), como na lista de Reservas: sobrevive ao F5. `data` é a
 * base do gráfico de receita (09/11/2026): `checkin` (quando o carro entra) ou `pagamento` (quando
 * o dinheiro entrou, a conta que bate com o gateway).
 */
const FILTROS = { origem: "all", data: "checkin" };

export default function ManagerDashboard() {
  const { period, range, compareRange, scopedLocationIds } = useManagerFilters();
  // Filtro de origem (13/10/2026). Desde 16/11/2026 todos os cards seguem a origem escolhida:
  // leitura, rede com receita, concentração, ticket, permanência, ranking, clientes, destino, fluxo
  // e recentes juntam a venda do site (RPCs com `p_source`). Só a comissão, o repasse e as tarifas
  // continuam do Hub, porque o dinheiro do site não passa pela Movepark e tarifa só existe no Hub.
  const { filters: of, set: setFiltro } = useUrlFilters(FILTROS);
  const origem = of.origem as SourceFilter;
  const verHub = origem !== "wl";
  const verSite = origem !== "hub";
  const porPagamento = of.data === "pagamento";
  const [flowDate, setFlowDate] = React.useState(todayIsoDate);
  const navigate = useNavigate();

  const overview = useManagerOverview(range, compareRange, scopedLocationIds, origem);
  const revenue = useRevenueByRange(
    range.from.toISOString(),
    range.to.toISOString(),
    scopedLocationIds,
  );
  // Site white-label (fase 5, D6): mesma regra do resto, total com a quebra por origem.
  const wlQ = useWlRevenue({
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    locationIds: scopedLocationIds,
  });
  const wl = wlQ.data?.total ?? { created: 0, paid: 0, paid_amount: 0 };
  // Gráfico por dia do pagamento: só busca quando a pessoa escolhe essa base. No white-label não
  // há data de pagamento, e a mais próxima é a da compra (o site cobra na hora).
  const revenuePaid = useRevenueByPaymentDay(
    range.from.toISOString(),
    range.to.toISOString(),
    scopedLocationIds,
    porPagamento && verHub,
  );
  const wlPaidQ = useWlRevenue(
    {
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      locationIds: scopedLocationIds,
      dateField: "created_at",
    },
    porPagamento && verSite,
  );
  // Uma unidade filtrada: a tela vira a da unidade (16/11/2026). Fluxo por hora e reservas
  // recentes são da operação de um pátio e só são buscados nessa tela.
  const umaUnidade = scopedLocationIds?.length === 1;
  const flow = useManagerDailyFlow(flowDate, scopedLocationIds, origem, umaUnidade);
  // Ocupação por dia (13/11/2026): Hub e site contados das reservas, para toda unidade. Segue o
  // filtro de origem como a receita: com uma origem só, o gráfico mostra só ela.
  const occ = useOccupancyDaily(
    scopedLocationIds,
    format(range.from, "yyyy-MM-dd"),
    format(subDays(range.to, 1), "yyyy-MM-dd"),
  );
  // Lista única (Hub + site), as 20 compras mais recentes da origem escolhida.
  const recent = useBookingsPage(
    {
      source: origem,
      locationIds: scopedLocationIds,
      page: 0,
      pageSize: 10,
    },
    umaUnidade,
  );

  const cur = overview.data?.current;
  const network = overview.data?.network ?? { locations_total: 0, locations_with_revenue: 0 };
  const money = overview.data?.money ?? { commission: 0, payout: 0 };
  const label = periodLabel(period, range);

  const hubDaily = porPagamento ? revenuePaid : revenue;
  const siteDaily = porPagamento ? wlPaidQ : wlQ;
  const daily = React.useMemo(
    () =>
      mergeDailyByOrigin(
        verHub ? (hubDaily.data ?? []).map((d) => ({ date: d.date, value: d.total })) : [],
        verSite ? (siteDaily.data?.by_day ?? []) : [],
      ),
    [hubDaily.data, siteDaily.data, verHub, verSite],
  );
  const chartLoading = (verHub && hubDaily.isLoading) || (verSite && siteDaily.isLoading);
  // A RPC soma o site quando a origem o inclui; a receita do Hub vem da quebra por origem.
  const hubRevenue = verHub ? (cur?.hub_revenue ?? cur?.revenue ?? 0) : 0;
  const siteRevenue = verSite ? wl.paid_amount : 0;
  // Quebra por origem só com "Todas" e venda no site; com uma origem só, não há o que quebrar.
  const temSite = origem === "all" && wl.paid_amount > 0;
  const receitaTotal = hubRevenue + siteRevenue;
  const hubBookings = cur?.hub_bookings ?? cur?.bookings ?? 0;
  const hubVehicleDays = cur?.hub_vehicle_days ?? cur?.vehicle_days ?? 0;
  // Tarifa só existe no Hub: o card some com a origem só do site e quando o recorte não tem
  // nenhuma reserva do Hub (numa unidade que vende só pelo site ele mostrava R$ 0,00).
  const temTarifas = verHub && hubBookings > 0;
  // De quem são os números dos cards: " do Hub", " do white-label" ou nada (a rede, as duas).
  const deQuem = origem === "hub" ? " do Hub" : origem === "wl" ? " do white-label" : "";
  const tituloReceita =
    origem === "hub"
      ? "Receita do Hub"
      : origem === "wl"
        ? "Receita do white-label"
        : umaUnidade
          ? "Receita da unidade"
          : "Receita da rede";
  const best = bestRevenueDay(daily);
  // Por pagamento, o recorte do gráfico é outro (quem pagou no período, não quem entrou), então o
  // total sai do próprio gráfico e não do card de cima, que segue por check-in.
  const chartHub = porPagamento ? daily.reduce((acc, d) => acc + d.hub, 0) : hubRevenue;
  const chartSite = porPagamento ? daily.reduce((acc, d) => acc + d.wl, 0) : wl.paid_amount;
  const chartTotal = porPagamento ? chartHub + chartSite : receitaTotal;
  const chartTemSite = origem === "all" && chartSite > 0;

  const ranking = rankLocations(overview.data?.top_locations ?? [], cur?.revenue ?? 0);
  const conc = concentration(overview.data?.top_locations ?? [], cur?.revenue ?? 0);
  const bars = stayBars(overview.data?.length_of_stay ?? []);
  const dominant = dominantStay(overview.data?.length_of_stay ?? []);
  const shortStay = shortStayShare(overview.data?.length_of_stay ?? []);
  const fares = overview.data?.by_fare ?? [];
  const fareTotal = fares.reduce((acc, f) => acc + Number(f.revenue), 0);
  // Reservas que pagaram alguma tarifa (a básica sai de graça e não conta).
  const comTarifaPaga = fares
    .filter((f) => Number(f.revenue) > 0)
    .reduce((acc, f) => acc + f.bookings, 0);
  const customers = overview.data?.customers ?? { new: 0, returning: 0 };
  const customersTotal = customers.new + customers.returning;
  const destinations = overview.data?.by_destination ?? [];
  const destinationRevenue = destinations.reduce((acc, d) => acc + Number(d.revenue), 0);

  const insight = networkInsight({
    revenue: cur?.revenue ?? 0,
    network,
    concentration: conc,
    customers,
    scope: origem === "hub" ? "hub" : origem === "wl" ? "wl" : "rede",
  });

  const idle = network.locations_total - network.locations_with_revenue;
  const entries = flowTotals(flow.data?.entries ?? []);
  const exits = flowTotals(flow.data?.exits ?? []);
  const flowChart = (flow.data?.entries ?? []).map((e, i) => ({
    hour: hourLabel(e.hour),
    entradas: e.vehicles,
    saidas: flow.data?.exits[i]?.vehicles ?? 0,
  }));

  const unidade = umaUnidade ? overview.data?.top_locations?.[0] : undefined;
  const variosDestinos = destinations.length > 1;
  const leitura = umaUnidade
    ? unitInsight({
        revenue: cur?.revenue ?? 0,
        previousRevenue: overview.data?.previous.revenue ?? 0,
        bookings: cur?.bookings ?? 0,
        vehicleDays: cur?.vehicle_days ?? 0,
        ticket: cur?.ticket ?? 0,
        customers,
        compareLabel: compareNoun(period.compare),
        money: formatBRL,
      })
    : insight;

  const card_leitura = (
    <section className="bg-dashboard-hero flex flex-col overflow-hidden rounded-lg p-7 text-white">
      <span className="self-start rounded-full bg-white/20 px-3 py-1.5 text-caption font-bold">
        Leitura do período
      </span>
      {overview.isLoading ? (
        <div className="mt-auto space-y-2.5 pt-6">
          <Skeleton className="h-7 w-4/5 bg-white/20" />
          <Skeleton className="h-4 w-3/5 bg-white/15" />
        </div>
      ) : leitura ? (
        <div className="mt-auto pt-6">
          <p className="text-display-md leading-tight text-white">{leitura.title}</p>
          <p className="mt-2.5 text-body-sm leading-relaxed text-white/80">{leitura.detail}</p>
        </div>
      ) : (
        <p className="mt-6 text-body-md text-white/80">
          Sem unidade ativa no recorte escolhido. A leitura aparece assim que entrar movimento.
        </p>
      )}
    </section>
  );
  const card_receita = (
    <section className="flex flex-col overflow-hidden rounded-lg bg-mp-primary p-7 text-white">
      <div>
        <div className="text-body-sm font-medium text-white/90">{tituloReceita}</div>
        <div className="mt-1 text-caption text-white/70">realizado no período</div>
      </div>
      {overview.isLoading || wlQ.isLoading ? (
        <Skeleton className="mt-5 h-10 w-44 bg-white/20" />
      ) : (
        <div
          // Na rede a receita passa de R$ 1 milhão, e no tamanho cheio "R$ 1.698.146,34" era
          // cortado no card de um terço da largura (16/11/2026).
          className={cn(
            "mt-5 whitespace-nowrap tabular-nums leading-none text-white",
            formatBRL(receitaTotal).length > 12 ? "text-display-xl" : "text-display-2xl",
          )}
          data-testid="receita-rede"
        >
          {formatBRL(receitaTotal)}
        </div>
      )}
      {temSite && (
        <div className="mt-2 text-caption text-white/80" data-testid="receita-por-origem">
          {originBreakdown(hubRevenue, wl.paid_amount, formatBRL)}
        </div>
      )}
      <div className="mt-2 text-caption text-white/80">
        {verHub ? (
          <>
            {int(hubBookings)} {hubBookings === 1 ? "reserva paga" : "reservas pagas"}
            {temSite ? " no Hub" : ""} · {int(hubVehicleDays)}{" "}
            {hubVehicleDays === 1 ? "diária" : "diárias"}
            {temSite ? ` · ${int(wl.paid)} no white-label` : ""}
          </>
        ) : (
          `${int(wl.paid)} ${wl.paid === 1 ? "reserva paga" : "reservas pagas"} no site`
        )}
      </div>

      {verHub && (
        <div className="mt-auto space-y-2 pt-6">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-caption text-white/75">A repassar aos parceiros</span>
            <span className="text-body-sm font-bold tabular-nums text-white">
              {formatBRL(money.payout)}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-caption text-white/75">Comissão retida</span>
            <span className="text-body-sm font-bold tabular-nums text-white">
              {formatBRL(money.commission)}
            </span>
          </div>
        </div>
      )}
      {!verHub && (
        <p className="mt-auto pt-6 text-caption leading-relaxed text-white/75">
          O dinheiro do site cai direto na conta do estacionamento; repasse e comissão são só da
          venda pelo Hub.
        </p>
      )}
    </section>
  );
  const card_rede = (
    <Panel className="flex flex-col">
      <PanelTitle aside={label.toLowerCase()}>Rede com receita</PanelTitle>
      <div className="my-5">
        {overview.isLoading ? (
          <Skeleton className="mx-auto h-28 w-full max-w-[212px]" />
        ) : (
          <NetworkGauge earning={network.locations_with_revenue} total={network.locations_total} />
        )}
      </div>
      <div className="mt-auto flex flex-wrap gap-1">
        {Array.from({ length: Math.min(network.locations_total, 40) }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-4 w-4 rounded-xs",
              i < network.locations_with_revenue ? "bg-mp-primary" : "bg-surface-strong",
            )}
          />
        ))}
      </div>
      <p
        className={cn(
          "mt-3 text-caption leading-relaxed",
          idle > 0 ? "font-medium text-error" : "text-muted",
        )}
      >
        {network.locations_total === 0
          ? "Nenhuma unidade ativa no recorte escolhido."
          : idle > 0
            ? `${int(idle)} ${idle === 1 ? "unidade sem nenhuma reserva paga" : "unidades sem nenhuma reserva paga"}.`
            : "Toda a rede gerou receita no período."}
      </p>
    </Panel>
  );
  const card_receitaDia = (
    <Panel className="flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-title-md text-ink" data-testid="titulo-grafico-receita">
            {porPagamento ? "Receita por dia do pagamento," : "Receita por dia de check-in,"}{" "}
            <span className="text-mp-primary">{formatRangeLabel(range)}</span>
          </div>
          <p className="mt-1.5 text-body-sm text-muted" data-testid="total-grafico-receita">
            Total do período {formatBRL(chartTotal)}
            {chartTemSite ? ` (${originBreakdown(chartHub, chartSite, formatBRL)})` : ""}
          </p>
          {porPagamento && verSite && (
            <p className="mt-1 text-caption text-muted-soft">
              No white-label, vale a data da compra.
            </p>
          )}
          <Tabs
            value={porPagamento ? "pagamento" : "checkin"}
            onValueChange={(v) => setFiltro({ data: v })}
            className="mt-3"
          >
            <TabsList aria-label="Agrupar a receita por">
              <TabsTrigger value="checkin">Check-in</TabsTrigger>
              <TabsTrigger value="pagamento">Pagamento</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
        {best && (
          <div className="shrink-0 text-right">
            <div className="text-caption text-muted">Melhor dia</div>
            <div className="text-display-sm tabular-nums text-mp-primary">
              {formatBRL(best.total)}
            </div>
            <div className="text-caption-sm text-muted-soft">
              {format(new Date(`${best.date}T12:00:00`), "d 'de' MMM", { locale: ptBR })}
            </div>
          </div>
        )}
      </div>

      <div className="mt-6 h-[220px] min-h-[220px] flex-1">
        {chartLoading ? (
          <Skeleton className="h-full w-full" />
        ) : daily.length === 0 ? (
          <EmptyState
            title="Sem receita no período"
            description="As reservas pagas aparecem aqui assim que entrarem."
          />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={daily} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="mgr-rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--mp-primary))" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="hsl(var(--mp-primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="hsl(var(--hairline-soft))"
                strokeDasharray="4 4"
                vertical={false}
              />
              <XAxis
                dataKey="date"
                tickFormatter={(d: string) =>
                  format(new Date(`${d}T12:00:00`), "dd MMM", { locale: ptBR })
                }
                tick={{ fontSize: 11 }}
                stroke="hsl(var(--muted-soft))"
                minTickGap={32}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => formatBRL(v)}
                tick={{ fontSize: 11 }}
                stroke="hsl(var(--muted-soft))"
                width={86}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                formatter={(v: number, name: string) => [
                  formatBRL(v),
                  name === "wl" ? "White-label" : temSite || origem === "hub" ? "Hub" : "Receita",
                ]}
                labelFormatter={(d: string) =>
                  format(new Date(`${d}T12:00:00`), "d 'de' MMMM", { locale: ptBR })
                }
              />
              {verHub && (
                <Area
                  type="monotone"
                  dataKey="hub"
                  stackId="origem"
                  stroke="hsl(var(--mp-primary))"
                  strokeWidth={2.5}
                  fill="url(#mgr-rev)"
                  dot={{ r: 3, fill: "hsl(var(--canvas))", strokeWidth: 2 }}
                  activeDot={{ r: 5 }}
                />
              )}
              {(chartTemSite || origem === "wl") && (
                <Area
                  type="monotone"
                  dataKey="wl"
                  stackId="origem"
                  stroke="hsl(var(--mp-navy))"
                  strokeWidth={2}
                  fill="hsl(var(--mp-teal))"
                  fillOpacity={0.45}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              )}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </Panel>
  );
  const card_concentracao = (
    <Panel className="flex flex-col">
      <div className="min-w-0">
        <div className="text-title-md text-ink">Concentração</div>
        <div className="mt-1 text-body-sm text-muted">participação na receita{deQuem}</div>
      </div>

      <div className="mt-5 flex flex-wrap items-baseline gap-2.5">
        <span className="text-display-2xl tabular-nums leading-none text-ink">
          {conc.topShare}%
        </span>
        {conc.leader && (
          <span className="whitespace-nowrap rounded-full bg-mp-pale px-3 py-1.5 text-caption font-bold text-mp-indigo">
            só a {conc.leader.name}
          </span>
        )}
      </div>

      <div className="mt-5 flex h-2.5 gap-1">
        {ranking
          .filter((r) => r.revenue > 0)
          .slice(0, 4)
          .map((r, i) => (
            <div
              key={r.id}
              className={cn("rounded-full", i === 0 ? "bg-mp-primary" : "bg-mp-indigo")}
              style={{ width: `${r.share}%` }}
            />
          ))}
        {conc.withRevenue === 0 && <div className="w-full rounded-full bg-surface-strong" />}
      </div>

      <div className="mt-5 flex flex-col gap-0.5">
        {ranking.slice(0, 3).map((r, i) => (
          <div key={r.id} className="flex items-center gap-2.5 rounded-md px-2 py-2.5">
            <span
              className={cn(
                "h-2.5 w-2.5 shrink-0 rounded-full",
                r.revenue === 0 ? "bg-surface-strong" : i === 0 ? "bg-mp-primary" : "bg-mp-indigo",
              )}
              aria-hidden
            />
            <span className="min-w-0 truncate text-body-sm text-body">{r.name}</span>
            <span
              className={cn(
                "ml-auto text-body-sm font-bold tabular-nums",
                r.revenue === 0 ? "text-muted-soft" : "text-ink",
              )}
            >
              {r.share}%
            </span>
          </div>
        ))}
        {ranking.length === 0 && (
          <p className="py-4 text-body-sm text-muted">Nenhuma unidade ativa no recorte.</p>
        )}
      </div>

      <p className="mt-auto pt-5 text-body-sm leading-relaxed text-body">
        {conc.withRevenue === 0
          ? "Nenhuma unidade da rede registrou receita no período."
          : conc.headCount === 1
            ? `Uma única unidade responde por 80% da receita${deQuem} do período.`
            : `${conc.headCount} unidades respondem por 80% da receita${deQuem} do período.`}
      </p>
    </Panel>
  );
  const card_ocupacao = (
    <OccupancyDailyPanel
      points={occupancyDaySeries(occ.data ?? [], { hub: verHub, wl: verSite })}
      isLoading={occ.isLoading}
      rangeLabel={formatRangeLabel(range)}
      stacked={origem === "all"}
    />
  );
  const card_tarifas = (
    <Panel className="flex flex-col">
      <PanelTitle aside={label.toLowerCase()}>Receita de tarifas</PanelTitle>
      <div className="mt-4 whitespace-nowrap text-display-xl tabular-nums text-ink">
        {formatBRL(fareTotal)}
      </div>
      <div className="mt-1.5 text-body-sm text-muted">
        {share(fareTotal, hubRevenue)}% da receita do Hub
      </div>
      <div className="mt-5 flex flex-col gap-0.5">
        {fares.map((f) => (
          <div key={f.tier} className="flex items-center gap-3 py-2.5">
            <span
              className={cn(
                "h-2.5 w-2.5 shrink-0 rounded-full",
                Number(f.revenue) > 0 ? "bg-mp-primary" : "bg-surface-strong",
              )}
              aria-hidden
            />
            <span className="text-body-sm text-body">
              {FARE_TIER_LABEL[f.tier as keyof typeof FARE_TIER_LABEL] ?? f.tier}
            </span>
            <span className="text-caption text-muted-soft">
              {int(f.bookings)} {f.bookings === 1 ? "reserva" : "reservas"}
            </span>
            <span
              className={cn(
                "ml-auto text-body-sm font-bold tabular-nums",
                Number(f.revenue) > 0 ? "text-ink" : "text-muted-soft",
              )}
            >
              {formatBRL(Number(f.revenue))}
            </span>
          </div>
        ))}
        {fares.length === 0 && (
          <p className="py-4 text-body-sm text-muted">Sem reserva com tarifa no período.</p>
        )}
      </div>
      {hubBookings > 0 && (
        <p className="mt-auto pt-5 text-body-sm leading-relaxed text-body">
          {int(comTarifaPaga)} de {int(hubBookings)}{" "}
          {hubBookings === 1 ? "reserva do Hub levou" : "reservas do Hub levaram"} tarifa paga.
        </p>
      )}
    </Panel>
  );
  const card_ticket = (
    <Panel className="flex flex-col">
      <div className="text-title-md text-ink">Ticket médio</div>
      <div className="mt-4 whitespace-nowrap text-display-xl tabular-nums text-ink">
        {formatBRL(cur?.ticket ?? 0)}
      </div>
      <div className="mt-1.5 text-body-sm text-muted">
        {formatBRL(cur?.revenue_per_vehicle_day ?? 0)} por diária vendida
      </div>
      {/* Blocos 2x2 crescem até a altura da linha: ao lado do gráfico de ocupação, uma lista
          deixava um vão entre o valor e as linhas de baixo (16/11/2026). */}
      <div className="mt-5 grid flex-1 grid-cols-2 gap-3">
        <Bloco rotulo="Reservas pagas" valor={int(cur?.bookings)} />
        <Bloco rotulo="Diárias vendidas" valor={int(cur?.vehicle_days)} />
        <Bloco rotulo="Permanência média" valor={`${oneDecimal(cur?.avg_stay_days ?? 0)} dias`} />
        <Bloco rotulo="Passageiros" valor={int(cur?.passengers)} />
      </div>
    </Panel>
  );
  const card_ranking = (
    <Panel className="flex min-h-0 flex-col">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-title-md text-ink">Ranking do período</div>
          <p className="mt-1.5 text-body-sm text-muted">
            {int(ranking.length)} de {int(network.locations_total)}{" "}
            {network.locations_total === 1 ? "unidade" : "unidades"}
          </p>
        </div>
        <Link
          to="/manager/locations"
          className="shrink-0 text-body-sm font-medium text-mp-indigo underline-offset-2 hover:underline"
        >
          Ver todas
        </Link>
      </div>

      <div className="mt-5 min-h-0 flex-1 overflow-y-auto pr-1">
        {overview.isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : ranking.length === 0 ? (
          <EmptyState
            title="Nenhuma unidade ativa"
            description="O ranking aparece quando houver unidade no recorte."
          />
        ) : (
          <ol className="flex flex-col gap-0.5">
            {ranking.map((r) => (
              <li key={r.id} className="flex items-center gap-4 rounded-md px-2.5 py-3.5">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-caption font-bold tabular-nums",
                    r.position === 1 && r.revenue > 0
                      ? "bg-mp-primary text-white"
                      : r.revenue > 0
                        ? "bg-mp-pale text-mp-indigo"
                        : "bg-surface-soft text-muted-soft",
                  )}
                >
                  {r.position}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-body-sm font-medium text-ink">{r.name}</div>
                  <div className="mt-0.5 truncate text-caption text-muted">{rankDetail(r)}</div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-strong">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        r.position === 1 ? "bg-mp-primary" : "bg-mp-indigo",
                      )}
                      style={{ width: r.width }}
                    />
                  </div>
                </div>
                <span
                  className={cn(
                    "shrink-0 text-body-sm font-bold tabular-nums",
                    r.revenue > 0 ? "text-ink" : "text-muted-soft",
                  )}
                >
                  {formatBRL(r.revenue)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>

      {idle > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
          <span className="min-w-0 text-body-sm text-muted">
            {int(idle)} {idle === 1 ? "unidade sem receita" : "unidades sem receita"} no período
          </span>
          <Link
            to="/manager/locations"
            className="shrink-0 text-body-sm font-medium text-mp-indigo underline-offset-2 hover:underline"
          >
            Revisar unidades
          </Link>
        </div>
      )}
    </Panel>
  );
  const card_permanencia = (
    <Panel className="flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-title-md text-ink">Permanência das reservas</div>
          <p className="mt-1.5 text-body-sm text-muted">
            {int(cur?.bookings)} {cur?.bookings === 1 ? "reserva paga" : "reservas pagas"} no
            período
          </p>
        </div>
        {dominant && (
          <div className="shrink-0 text-right">
            <div className="text-caption text-muted">Faixa dominante</div>
            <div className="text-display-sm text-mp-primary">{dominant.label}</div>
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3.5">
        {bars.map((b) => (
          <div key={b.sort} className="flex items-center gap-3.5">
            <span className="w-[78px] shrink-0 text-body-sm text-body">{b.label}</span>
            <span className="block h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-strong">
              <span
                className={cn(
                  "block h-full rounded-full",
                  b.top ? "bg-mp-primary" : "bg-mp-indigo",
                )}
                style={{ width: b.width }}
              />
            </span>
            <span
              className={cn(
                "w-9 shrink-0 text-right text-body-sm font-bold tabular-nums",
                b.bookings > 0 ? "text-ink" : "text-muted-soft",
              )}
            >
              {int(b.bookings)}
            </span>
          </div>
        ))}
      </div>

      <p className="mt-auto pt-5 text-body-sm leading-relaxed text-body">
        {(cur?.bookings ?? 0) === 0
          ? "Sem reserva paga no período para medir a permanência."
          : `${shortStay}% das reservas ficam até 3 diárias.`}
      </p>
    </Panel>
  );
  const card_clientes = (
    <Panel className="flex flex-col">
      <div className="min-w-0">
        <div className="text-title-md text-ink">Clientes</div>
        <div className="mt-1 text-body-sm text-muted">novos e recorrentes</div>
      </div>

      <div className="mt-5 flex flex-wrap items-baseline gap-2.5">
        <span className="text-display-2xl tabular-nums leading-none text-ink">
          {share(customers.returning, customersTotal)}%
        </span>
        {customersTotal > 0 && (
          <span className="whitespace-nowrap rounded-full bg-mp-pale px-3 py-1.5 text-caption font-bold text-mp-indigo">
            já eram clientes
          </span>
        )}
      </div>

      <div className="mt-5 flex h-2.5 gap-1">
        <div
          className="rounded-full bg-mp-primary"
          style={{ width: `${share(customers.returning, customersTotal)}%` }}
        />
        <div
          className="rounded-full bg-mp-indigo"
          style={{ width: `${share(customers.new, customersTotal)}%` }}
        />
        {customersTotal === 0 && <div className="w-full rounded-full bg-surface-strong" />}
      </div>

      <div className="mt-5 flex flex-col gap-0.5">
        <div className="flex items-center gap-2.5 py-2.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-mp-primary" aria-hidden />
          <span className="min-w-0 flex-1 text-body-sm text-body">Já tinham reservado</span>
          <span className="shrink-0 text-body-sm font-bold tabular-nums text-ink">
            {int(customers.returning)}
          </span>
        </div>
        <div className="flex items-center gap-2.5 py-2.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-mp-indigo" aria-hidden />
          <span className="min-w-0 flex-1 text-body-sm text-body">Primeira reserva</span>
          <span className="shrink-0 text-body-sm font-bold tabular-nums text-ink">
            {int(customers.new)}
          </span>
        </div>
      </div>

      <p className="mt-auto pt-5 text-body-sm leading-relaxed text-body">
        {customersTotal === 0
          ? "Sem reserva paga no período para separar novos de recorrentes."
          : `${int(customers.new)} ${customers.new === 1 ? "cliente novo" : "clientes novos"} no período.`}
      </p>
    </Panel>
  );
  const card_destino = (
    <Panel className="flex min-h-0 flex-col">
      <PanelTitle aside={label.toLowerCase()}>Por destino</PanelTitle>
      <div className="mt-5 min-h-0 flex-1 overflow-y-auto pr-1">
        {overview.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : destinations.length === 0 ? (
          <EmptyState
            title="Sem reservas no período"
            description="A quebra por aeroporto aparece aqui."
          />
        ) : (
          <ul className="flex flex-col gap-3.5">
            {destinations.map((d) => {
              const pct = share(Number(d.revenue), destinationRevenue);
              return (
                <li key={`${d.code}-${d.name}`} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-body-sm">
                    <span className="truncate text-ink">{d.name}</span>
                    <span className="shrink-0 tabular-nums text-ink">
                      {formatBRL(Number(d.revenue))}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-strong">
                    <div className="h-full bg-mp-primary" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex items-baseline justify-between gap-3 text-caption-sm text-muted-soft">
                    <span>
                      {int(d.bookings)} reservas · {int(d.vehicle_days)} diárias
                    </span>
                    <span className="tabular-nums">{pct}%</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Panel>
  );
  const card_fluxo = (
    <Panel className="flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-title-md text-ink">Fluxo de veículos por hora</div>
        <Input
          type="date"
          aria-label="Dia do fluxo de veículos"
          value={flowDate}
          onChange={(e) => setFlowDate(e.target.value)}
          className="h-10 w-[170px]"
        />
      </div>
      <div className="mt-5">
        {flow.isLoading ? (
          <Skeleton className="h-56 w-full" />
        ) : entries.vehicles === 0 && exits.vehicles === 0 ? (
          <EmptyState
            title="Nenhum movimento nesse dia"
            description="Escolha outra data para ver as entradas e saídas hora a hora."
          />
        ) : (
          <>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={flowChart}>
                  <CartesianGrid
                    stroke="hsl(var(--hairline-soft))"
                    strokeDasharray="4 4"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="hour"
                    tick={{ fontSize: 11 }}
                    interval={1}
                    stroke="hsl(var(--muted-soft))"
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11 }}
                    stroke="hsl(var(--muted-soft))"
                    width={32}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="entradas"
                    name="Entradas"
                    fill="hsl(var(--mp-primary))"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="saidas"
                    name="Saídas"
                    fill="hsl(var(--mp-indigo))"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-4 text-caption text-muted">
              {int(entries.vehicles)} entradas, {int(exits.vehicles)} saídas e{" "}
              {int(entries.passengers)} passageiros.
              {entries.peakHour !== null
                ? ` Pico de chegada às ${hourLabel(entries.peakHour)}.`
                : ""}
            </p>
          </>
        )}
      </div>
    </Panel>
  );
  const card_recentes = (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-title-md text-ink">Reservas recentes</div>
        <Link
          to="/manager/attribution"
          className="text-body-sm font-medium text-mp-indigo underline-offset-2 hover:underline"
        >
          Ver a origem das reservas
        </Link>
      </div>
      <div className="mt-5">
        <BookingTable
          rows={recent.data?.rows}
          // A tela é de uma unidade: a coluna Estacionamento repetiria o mesmo nome em toda linha.
          columns={COLUNAS_RECENTES}
          isLoading={recent.isLoading}
          showSource
          onRowClick={(b) => navigate(`/manager/bookings/${b.code}`)}
          onWlRowClick={(w) => navigate(`/manager/bookings/site/${w.id}`)}
        />
      </div>
    </Panel>
  );
  // Última linha da rede: permanência, clientes (quando não couberam ao lado do ranking) e
  // tarifas (só existem no Hub). A grade acompanha quantos cards sobraram, sem buraco.
  // De onde vêm as vendas (08/12/2026): a mesma regra de canal do banco nas duas visões, com o
  // recorte de unidade, o período e o filtro de origem da tela.
  const card_canais = (
    <ChannelsPanel
      range={range}
      compareRange={compareRange}
      locationIds={scopedLocationIds}
      source={origem}
      aside={label.toLowerCase()}
    />
  );

  const linhaFinal = [
    <React.Fragment key="permanencia">{card_permanencia}</React.Fragment>,
    variosDestinos ? <React.Fragment key="clientes">{card_clientes}</React.Fragment> : null,
    temTarifas ? <React.Fragment key="tarifas">{card_tarifas}</React.Fragment> : null,
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={umaUnidade ? "Visão da unidade" : "Visão da rede"}
        // A leitura mora só no card. Repetir a mesma frase aqui e lá em cima
        // gastava duas linhas pra dizer uma coisa.
        description={
          umaUnidade
            ? `${unidade ? `${unidade.company_name}, ${unidade.name}, ` : "O resultado da unidade "}em ${formatRangeLabel(range)}.`
            : `O resultado da rede em ${formatRangeLabel(range)}.`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={origem} onValueChange={(v) => setFiltro({ origem: v })}>
              <SelectTrigger className="h-auto w-40" aria-label="Origem">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SOURCE_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.value === "all" ? "Hub e white-label" : o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <ManagerFilterBar />
          </div>
        }
      />

      {umaUnidade ? (
        <>
          {/* Uma unidade: o que mede a operação dela. Cards de rede (rede com receita,
              concentração, ranking, destino) não têm o que comparar e saem. */}
          <div className="grid grid-cols-1 gap-5 tablet:grid-cols-2 desktop:grid-cols-3">
            {card_leitura}
            {card_receita}
            {card_ticket}
          </div>
          <div className={DUAS_COLUNAS}>
            {card_receitaDia}
            {card_clientes}
          </div>
          {card_canais}
          <div className={DUAS_COLUNAS}>
            {card_ocupacao}
            {card_permanencia}
          </div>
          <div className={temTarifas ? DUAS_COLUNAS : "grid grid-cols-1 gap-5"}>
            {card_fluxo}
            {temTarifas && card_tarifas}
          </div>
          {card_recentes}
        </>
      ) : (
        <>
          {/* A rede: como as unidades se comparam. Fluxo por hora e reservas recentes são da
              operação de um pátio e só aparecem com uma unidade filtrada. */}
          <div className="grid grid-cols-1 gap-5 tablet:grid-cols-2 desktop:grid-cols-3">
            {card_leitura}
            {card_receita}
            {card_rede}
          </div>
          <div className={DUAS_COLUNAS}>
            {card_receitaDia}
            {card_concentracao}
          </div>
          {card_canais}
          <div className={DUAS_COLUNAS}>
            {card_ocupacao}
            {card_ticket}
          </div>
          {/* Altura fixa no desktop: ranking e destino rolam por dentro e terminam na mesma linha. */}
          <div className="grid grid-cols-1 gap-5 desktop:grid-cols-2 desktop:grid-rows-[520px]">
            {card_ranking}
            {variosDestinos ? card_destino : card_clientes}
          </div>
          <div className={colunas(linhaFinal.length)}>{linhaFinal}</div>
        </>
      )}
    </div>
  );
}
