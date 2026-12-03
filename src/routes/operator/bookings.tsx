import * as React from "react";
import { useNavigate } from "react-router-dom";
import { useUrlFilters } from "@/lib/useUrlFilters";
import { hasActiveFilters } from "@/lib/urlFilters.logic";
import { useOperatorLocations } from "@/features/locations/api";
import {
  ATTENDANCE_OPTIONS,
  PAYMENT_OPTIONS,
  MORE_FILTER_KEYS,
  addOnParam,
  countActiveFilters,
  attendanceParam,
  pcdParam,
  yesNoParam,
} from "@/features/bookings/bookingFilterOptions";
import { ExtraBookingFilters } from "@/features/bookings/ExtraBookingFilters";
import type { PaymentMethodFilter } from "@/features/bookings/bookingList.logic";
import { PeriodPicker } from "@/features/manager-filters/PeriodPicker";
import {
  DEFAULT_PERIOD,
  periodFromUrl,
  periodToUrl,
  resolvePeriod,
} from "@/features/manager-filters/managerFilters.logic";
import { Label } from "@/components/ui/label";
import {
  BookingFiltersPanel,
  COMPACT_FIELD,
  FilterSelect,
} from "@/features/bookings/BookingFiltersPanel";
import { PageHeader } from "@/components/shared/PageHeader";
import { BookingTable } from "@/features/bookings/BookingTable";
import { BookingsPager } from "@/features/bookings/BookingsPager";
import { BookingsScopeLine } from "@/features/bookings/BookingsScopeLine";
import { ExportBookingsButton } from "@/features/bookings/ExportBookingsButton";
import { BookingColumnsPicker } from "@/features/bookings/BookingColumnsPicker";
import { useBookingColumns } from "@/features/bookings/useBookingColumns";
import { columnHeader } from "@/features/bookings/bookingColumns.logic";
import { BulkAttendanceBar } from "@/features/bookings/BulkAttendanceBar";
import { useSeesMoney } from "@/auth/useSeesMoney";
import { useSeesBookingAmounts } from "@/auth/useSeesBookingAmounts";
import { useWlBookingActions } from "@/features/wl-bookings/api";
import type { SourceFilter } from "@/features/bookings/unifiedBookingRow.logic";
import { useBookingsPage, type BookingPageFilters } from "@/features/bookings/api";
import { useHasWl } from "@/features/companies/useHasWl";
import { useAuth } from "@/auth/context";
import type { BookingStatus } from "@/types/domain";

// O estacionamento só vê reserva que virou venda (08/10/2026, `partnerSeesBooking`; no servidor,
// `p_partner_view`): pendente e expirada não entram no filtro porque não aparecem para ele.
const statusOptions: { value: BookingStatus | "all"; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "confirmed", label: "Confirmada" },
  { value: "checked_in", label: "Em uso" },
  { value: "completed", label: "Concluída" },
  { value: "no_show", label: "No-show" },
  { value: "cancelled", label: "Cancelada" },
];

const PAGE_SIZE = 50;

/** Filtros da lista no endereço, com o valor padrão de cada um (padrão não vai para a URL). */
const FILTROS = {
  q: "",
  status: "all",
  origem: "all",
  // Check-in: o atalho do seletor de período em `periodo` e as pontas do personalizado em
  // `de`/`ate` (as mesmas chaves dos dois campos de data que ele substituiu em 03/12/2026).
  periodo: "",
  de: "",
  ate: "",
  unidade: "all",
  pagamento: "all",
  comparecimento: "all",
  pcd: "all",
  adicional: "all",
  campanha: "all",
  placa: "all",
  afiliado: "all",
  pagina: "1",
};

/**
 * Reservas do estacionamento: uma lista só, com as do Hub e, para quem tem white-label, as do
 * site, cada uma com a sua etiqueta (reservas-unificadas-hub-wl.md § 3). Quem não tem white-label
 * vê a tela como sempre foi: sem etiqueta, sem filtro de origem.
 */
export default function OperatorBookings() {
  // Filtros no endereço (13/10/2026): sobrevivem ao F5 e viajam no link. A command palette manda
  // o código da reserva em `?q=`, a mesma chave da busca.
  const { filters: f, set, clear } = useUrlFilters(FILTROS, "pagina");
  const search = f.q;
  const status = f.status as BookingStatus | "all";
  const source = f.origem as SourceFilter;
  // Sem período no endereço a lista mostra todas as datas: o pátio abre e vê quem chega.
  const period = React.useMemo(() => periodFromUrl(f), [f]);
  const range = React.useMemo(() => (period ? resolvePeriod(period) : null), [period]);
  // `from` inclusivo e `to` exclusivo (00:00 do dia seguinte); a RPC compara com `<=`, então a
  // ponta final recua um instante para o check-in marcado à meia-noite seguinte ficar de fora.
  const from = range?.from.toISOString();
  const to = range ? new Date(range.to.getTime() - 1).toISOString() : undefined;
  const unidade = f.unidade;
  // Na URL a página conta a partir de 1, como quem lê; na consulta, a partir de 0.
  const page = Math.max(0, (Number(f.pagina) || 1) - 1);
  const temFiltro = hasActiveFilters(f, FILTROS, ["pagina"]);
  const navigate = useNavigate();
  const colunas = useBookingColumns("operator");
  const { hasWl } = useHasWl();
  const { scopedCompanyId, effectiveCompanyIds, hasScope, session } = useAuth();
  const companyId = effectiveCompanyIds[0];
  // Balcão (sem finance:read): a reserva vem pelas RPCs do balcão e o valor pago some da tabela (o
  // servidor só libera `booking`/`payment` a quem tem o escopo). Operação com valores
  // (bookings:amounts, 03/12/2026) continua no balcão, mas recebe as diárias dentro do snapshot
  // reduzido, então a coluna Diárias fica; sem o escopo, ela some também.
  const seesMoney = useSeesMoney();
  const seesAmounts = useSeesBookingAmounts();
  const counter = !seesMoney;
  // Ação em massa (fase 6): quem pode marcar chegada no Hub (bookings:checkin ou :write). No site,
  // vale o que o servidor diz para quem está logado (chave de ações + permissão).
  const canCheckin =
    hasScope("bookings:checkin", companyId) || hasScope("bookings:write", companyId);
  const wlPerms = useWlBookingActions(hasWl ? companyId : undefined);
  const wlAttendance = !!wlPerms.data?.enabled && !!wlPerms.data?.attendance;
  // Filtro de unidade só quando a empresa tem mais de uma (com uma, não há o que escolher).
  const locations = useOperatorLocations(effectiveCompanyIds);
  const unidades = locations.data ?? [];
  const [selected, setSelected] = React.useState<Set<string>>(new Set());

  const filters: BookingPageFilters = React.useMemo(
    () => ({
      status: status === "all" ? undefined : [status],
      search: search || undefined,
      locationIds: unidade !== "all" ? [unidade] : undefined,
      // Admin impersonando, ou operador com mais de uma empresa: recorta pela empresa em escopo.
      // Pela empresa e não pelas unidades dela, porque a reserva do site sem vaga não tem unidade.
      companyIds: scopedCompanyId ? [scopedCompanyId] : undefined,
      source: hasWl ? source : "hub",
      partnerView: true,
      counter,
      paymentMethod: f.pagamento === "all" ? undefined : (f.pagamento as PaymentMethodFilter),
      attendance: attendanceParam(f.comparecimento),
      pcd: pcdParam(f.pcd),
      addOn: addOnParam(f.adicional),
      utmSource: f.campanha === "all" ? undefined : f.campanha,
      plateChanged: yesNoParam(f.placa),
      // Afiliado só existe no site: sem white-label o filtro nem aparece.
      affiliated: hasWl ? yesNoParam(f.afiliado) : undefined,
      // filtra por data de check-in (inclui o dia inteiro do "até")
      dateField: "check_in_at",
      from,
      to,
      page,
      pageSize: PAGE_SIZE,
    }),
    [
      status,
      search,
      unidade,
      f.pagamento,
      f.comparecimento,
      f.pcd,
      f.adicional,
      f.campanha,
      f.placa,
      f.afiliado,
      scopedCompanyId,
      hasWl,
      source,
      from,
      to,
      page,
      counter,
    ],
  );

  // Filtro novo volta para a primeira página (feito em `set`, ver useUrlFilters).
  const filtroKey = [
    status,
    search,
    source,
    from,
    to,
    unidade,
    f.pagamento,
    f.comparecimento,
    f.pcd,
    f.adicional,
    f.campanha,
    f.placa,
    f.afiliado,
    scopedCompanyId,
  ].join("|");
  // A seleção é da página que está na tela: muda o recorte ou a página, ela zera.
  React.useEffect(() => setSelected(new Set()), [filtroKey, page]);

  const { data, isLoading } = useBookingsPage(filters);
  const selecionadas = (data?.rows ?? []).filter((r) => selected.has(`${r.source}:${r.id}`));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Reservas"
        description="Gestão das reservas da sua empresa."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportBookingsButton
              filters={filters}
              options={{
                showSource: hasWl,
                showCompany: false,
                // A planilha espelha a tela (03/12/2026): diárias para quem lê diárias, "Valor
                // pago" para quem lê dinheiro, e nenhuma coluna de valor para o balcão. Revê a
                // decisão de 02/12 (valor pago só para o hub_admin): o Gerente e o Dono perdiam
                // a coluna que a tela mostra a eles.
                valueMode: seesAmounts ? "parking" : "none",
                showPaid: seesMoney || session?.role === "hub_admin",
              }}
              filePrefix="reservas"
              total={isLoading ? undefined : data?.total}
              scope={{ dateField: "check_in_at", range }}
            />
            <BookingColumnsPicker
              settings={colunas.settings}
              save={colunas.save}
              canSave={colunas.canSave}
              labelFor={(id) => columnHeader(id, { showCompany: false, valueMode: "parking" })}
            />
          </div>
        }
      />

      <BookingFiltersPanel
        search={search}
        onSearch={(v) => set({ q: v })}
        searchPlaceholder={
          hasWl
            ? "Busque por código, pedido, nome ou placa"
            : "Busque por código, nome, e-mail ou telefone"
        }
        source={hasWl ? source : undefined}
        onSource={(v) => set({ origem: v })}
        primaryClassName={unidades.length > 1 ? "desktop:grid-cols-6" : "desktop:grid-cols-5"}
        primary={
          <>
            <div className="col-span-2 flex min-w-0 flex-col gap-1">
              <Label htmlFor="booking-period">Check-in</Label>
              <PeriodPicker
                id="booking-period"
                value={period ?? DEFAULT_PERIOD}
                onChange={(p) => set(periodToUrl(p))}
                showCompare={false}
                align="start"
                allDates={{
                  active: !period,
                  label: "Todas as datas",
                  hint: "Sem recorte de check-in",
                  onPick: () => set(periodToUrl(null)),
                }}
                className={`${COMPACT_FIELD} w-full`}
              />
            </div>
            <FilterSelect
              id="booking-status"
              label="Status"
              value={status}
              options={statusOptions}
              onChange={(v) => set({ status: v })}
            />
            <FilterSelect
              id="booking-attendance"
              label="Comparecimento"
              value={f.comparecimento}
              options={ATTENDANCE_OPTIONS}
              onChange={(v) => set({ comparecimento: v })}
            />
            <FilterSelect
              id="booking-payment"
              label="Pagamento"
              value={f.pagamento}
              options={PAYMENT_OPTIONS}
              onChange={(v) => set({ pagamento: v })}
            />
            {unidades.length > 1 && (
              <FilterSelect
                id="booking-unit"
                label="Unidade"
                value={unidade}
                options={[
                  { value: "all", label: "Todas" },
                  ...unidades.map((l) => ({ value: l.id, label: l.name })),
                ]}
                onChange={(v) => set({ unidade: v })}
              />
            )}
          </>
        }
        more={
          <ExtraBookingFilters
            values={f}
            onChange={set}
            showAffiliate={hasWl}
            companyIds={scopedCompanyId ? [scopedCompanyId] : undefined}
          />
        }
        moreActive={countActiveFilters(
          f,
          hasWl ? MORE_FILTER_KEYS : MORE_FILTER_KEYS.filter((k) => k !== "afiliado"),
        )}
        canClear={temFiltro}
        onClear={clear}
      />

      <BookingsScopeLine
        total={isLoading ? undefined : data?.total}
        dateField="check_in_at"
        period={period}
        range={range}
      />

      {selecionadas.length > 0 && (
        <BulkAttendanceBar
          rows={selecionadas}
          counter={counter}
          wlAttendance={wlAttendance}
          onDone={() => setSelected(new Set())}
        />
      )}

      <BookingTable
        rows={data?.rows}
        isLoading={isLoading}
        showCompany={false}
        showSource={hasWl}
        valueMode="parking"
        columns={colunas.visible.filter(
          (id) => (id !== "paid" || !counter) && (id !== "value" || seesAmounts),
        )}
        onRowClick={(b) => navigate(`/operator/bookings/${b.code}`)}
        onWlRowClick={(w) => navigate(`/operator/bookings/site/${w.id}`)}
        selected={canCheckin ? selected : undefined}
        onSelectedChange={canCheckin ? setSelected : undefined}
      />

      <BookingsPager
        page={page}
        pageSize={PAGE_SIZE}
        total={data?.total ?? 0}
        onPage={(p) => set({ pagina: String(p + 1) })}
      />
    </div>
  );
}
