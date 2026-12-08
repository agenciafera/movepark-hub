import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { supabase } from "@/lib/supabase";
import { untypedRpc } from "@/lib/untypedRpc";
import {
  bookingParkingAmount,
  type PriceBreakdownLike,
} from "@/features/bookings/bookingMoney.logic";
import { AGENDA_STATUSES } from "./operatorInsights.logic";
import type { BookingWithRelations, DailyFlow, ManagerOverview } from "@/types/domain";
import type { Range } from "@/features/manager-filters/managerFilters.logic";
import { fetchCompanyPrivate } from "@/features/companies/api";
import {
  summarizeRanges,
  averageLeadTimeDays,
  channelMix,
  type OccupancyDayRow,
} from "./dashboardMetrics.logic";

/**
 * Resumo do período no Manager (RPC `manager_dashboard_overview`, só hub_admin).
 * Receita, diárias vendidas, permanência, destino e novos x recorrentes saem
 * agregados do banco: o front não varre reserva pra somar.
 */
export function useManagerOverview(
  range: Range,
  compareRange: Range | null,
  locationIds?: string[],
  /** Origem dos cards analíticos (16/11/2026): só Hub, só site ou as duas. */
  source: "hub" | "wl" | "all" = "hub",
) {
  const from = range.from.toISOString();
  const to = range.to.toISOString();
  const compareFrom = compareRange?.from.toISOString() ?? null;
  const compareTo = compareRange?.to.toISOString() ?? null;
  return useQuery({
    queryKey: [
      "dashboard",
      "manager-overview",
      from,
      to,
      compareFrom,
      compareTo,
      locationIds,
      source,
    ],
    staleTime: 60_000,
    queryFn: async (): Promise<ManagerOverview> => {
      const { data, error } = await supabase.rpc("manager_dashboard_overview", {
        p_from: from,
        p_to: to,
        // Sem comparação escolhida, a RPC cai no período anterior do mesmo tamanho.
        ...(compareFrom && compareTo
          ? { p_compare_from: compareFrom, p_compare_to: compareTo }
          : {}),
        ...(locationIds?.length ? { p_location_ids: locationIds } : {}),
        p_source: source,
      });
      if (error) throw error;
      return data as unknown as ManagerOverview;
    },
  });
}

/**
 * Fluxo de veículos hora a hora num dia (RPC `manager_daily_flow`, só hub_admin).
 * `date` é a data local no formato `yyyy-MM-dd`; a hora sai no fuso de cada unidade.
 */
export function useManagerDailyFlow(
  date: string,
  locationIds?: string[],
  source: "hub" | "wl" | "all" = "hub",
  enabled = true,
) {
  return useQuery({
    queryKey: ["dashboard", "manager-daily-flow", date, locationIds, source],
    enabled,
    staleTime: 60_000,
    queryFn: async (): Promise<DailyFlow> => {
      const { data, error } = await supabase.rpc("manager_daily_flow", {
        p_date: date,
        ...(locationIds?.length ? { p_location_ids: locationIds } : {}),
        p_source: source,
      });
      if (error) throw error;
      return data as unknown as DailyFlow;
    },
  });
}

/** Hoje no formato que a RPC de fluxo espera. */
export function todayIsoDate() {
  return format(new Date(), "yyyy-MM-dd");
}

/**
 * Meta de receita da empresa (centavos) e o que ela já vendeu contra isso. Nula
 * quer dizer "sem meta": o card mostra só o realizado em vez de inventar um alvo.
 */
export function useCompanyRevenueGoal(companyId: string | undefined) {
  return useQuery({
    queryKey: ["dashboard", "revenue-goal", companyId],
    enabled: !!companyId,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<number | null> => {
      // Coluna interna: sai pela RPC, que só devolve a empresa do próprio usuário.
      const privados = await fetchCompanyPrivate([companyId!]);
      return privados.get(companyId!)?.monthly_revenue_goal_cents ?? null;
    },
  });
}

/** Define a meta (RPC `operator_set_revenue_goal`, exige `finance:write`). */
export function useSetRevenueGoal(companyId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (goalCents: number | null) => {
      if (!companyId) throw new Error("Empresa não identificada.");
      const { error } = await supabase.rpc("operator_set_revenue_goal", {
        p_company_id: companyId,
        p_goal_cents: goalCents ?? 0,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["dashboard", "revenue-goal"] }),
  });
}

const agendaSelect =
  "*, profile:profiles(id, full_name, tax_id), location:location(id, name, slug, timezone, company:company(id, name, slug)), vehicle:vehicle(id, license_plate, model, color)";

/**
 * Reservas de um dia (chegando ou saindo), pra agenda do painel do parceiro.
 * `dateIso` é a data local (`yyyy-MM-dd`); o recorte é do 00:00 ao 24:00 local.
 * `counter` (balcão, sem `finance:read`): a agenda vem da RPC `operator_day_agenda`, sem valor.
 */
export function useDayAgenda(
  dateIso: string,
  locationIds?: string[],
  opts: { counter?: boolean } = {},
) {
  const counter = opts.counter ?? false;
  return useQuery({
    queryKey: ["operator", "day-agenda", dateIso, locationIds, counter],
    queryFn: async (): Promise<BookingWithRelations[]> => {
      const [y, m, d] = dateIso.split("-").map(Number);
      const dayStart = new Date(y, (m ?? 1) - 1, d ?? 1).toISOString();
      const dayEnd = new Date(y, (m ?? 1) - 1, (d ?? 1) + 1).toISOString();
      if (counter) {
        const { data, error } = await untypedRpc("operator_day_agenda", {
          p_from: dayStart,
          p_to: dayEnd,
          p_location_ids: locationIds?.length ? locationIds : null,
          p_statuses: [...AGENDA_STATUSES],
        });
        if (error) throw new Error(error.message);
        return (Array.isArray(data) ? data : []) as BookingWithRelations[];
      }
      let q = supabase
        .from("booking")
        .select(agendaSelect)
        .or(
          `and(check_in_at.gte.${dayStart},check_in_at.lt.${dayEnd}),and(check_out_at.gte.${dayStart},check_out_at.lt.${dayEnd})`,
        )
        // Só o que vai acontecer no pátio: sem pendente, expirada nem cancelada (AGENDA_STATUSES).
        .in("status", [...AGENDA_STATUSES])
        .order("check_in_at", { ascending: true })
        .limit(200);
      if (locationIds?.length) q = q.in("location_id", locationIds);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as BookingWithRelations[];
    },
    refetchInterval: 60_000,
  });
}

export type PeriodDays = 7 | 30 | 90;

type PaidBookingRow = {
  check_in_at: string;
  check_out_at: string;
  total_amount: number | string | null;
  created_at: string;
  created_via_api_key_id: string | null;
};

/**
 * fare_tier NÃO entra aqui: o mix de tarifa (Básica/Flex/Superflex) revela quanto a
 * Movepark ganha por reserva e é visão de Super Admin, não do dono. O canal (site/API)
 * é operacional e pode aparecer para o dono.
 */
async function fetchPaidBookings(
  from: string,
  to: string,
  locationIds?: string[],
  counter = false,
): Promise<PaidBookingRow[]> {
  if (counter) {
    // Balcão (sem `finance:read`): só datas, status e canal, pela RPC `operator_booking_facts`. O
    // valor vai zerado: ocupação, diárias, permanência e canal não dependem dele, e a receita
    // nem aparece na tela deste papel.
    const { data, error } = await untypedRpc("operator_booking_facts", {
      p_from: from,
      p_to: to,
      p_location_ids: locationIds?.length ? locationIds : null,
      p_statuses: ["confirmed", "checked_in", "completed"],
    });
    if (error) throw new Error(error.message);
    return ((Array.isArray(data) ? data : []) as Omit<PaidBookingRow, "total_amount">[]).map(
      (r) => ({ ...r, total_amount: 0 }),
    );
  }
  let q = supabase
    .from("booking")
    .select(
      "check_in_at, check_out_at, total_amount, price_breakdown, created_at, created_via_api_key_id",
    )
    .gte("check_in_at", from)
    .lt("check_in_at", to)
    .in("status", ["confirmed", "checked_in", "completed"]);
  if (locationIds?.length) q = q.in("location_id", locationIds);
  const { data, error } = await q;
  if (error) throw error;
  // A receita do estacionamento é a das diárias (08/10/2026): o plano que o cliente paga é da
  // Movepark e inflava o faturamento dele aqui, sem bater com o repasse.
  return (data ?? []).map((r) => ({
    ...r,
    total_amount: bookingParkingAmount(
      r.price_breakdown as PriceBreakdownLike | null,
      Number(r.total_amount ?? 0),
    ),
  })) as PaidBookingRow[];
}

/**
 * Receita, reservas, ticket e diárias vendidas do período, com a janela de
 * comparação que o parceiro escolheu. Cada janela é uma query própria e fechada:
 * comparar com o ano passado buscando tudo de uma vez traria um ano inteiro de
 * reserva pra somar dois números. Conta só reserva que vale receita.
 */
export function useOperatorPeriodSummary(
  range: Range,
  compareRange: Range | null,
  locationIds?: string[],
  opts: { counter?: boolean } = {},
) {
  const from = range.from.toISOString();
  const to = range.to.toISOString();
  const prevFrom = compareRange?.from.toISOString() ?? null;
  const prevTo = compareRange?.to.toISOString() ?? null;
  const counter = opts.counter ?? false;
  return useQuery({
    queryKey: ["dashboard", "operator-period", from, to, prevFrom, prevTo, locationIds, counter],
    queryFn: async () => {
      const [currentRows, previousRows] = await Promise.all([
        fetchPaidBookings(from, to, locationIds, counter),
        prevFrom && prevTo ? fetchPaidBookings(prevFrom, prevTo, locationIds, counter) : null,
      ]);
      return {
        ...summarizeRanges(currentRows, previousRows),
        // Antecedência e canal são do período atual.
        leadTimeDays: averageLeadTimeDays(currentRows),
        channelMix: channelMix(currentRows),
      };
    },
  });
}

/** Reservas confirmadas com check-in nos próximos `periodDays`: o olhar pra frente. */
export function useUpcomingBookingsCount(
  periodDays: number,
  locationIds?: string[],
  opts: { counter?: boolean } = {},
) {
  const counter = opts.counter ?? false;
  return useQuery({
    queryKey: ["dashboard", "operator-upcoming", periodDays, locationIds, counter],
    queryFn: async (): Promise<number> => {
      const now = new Date();
      const until = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000).toISOString();
      if (counter) {
        const { data, error } = await untypedRpc("operator_booking_facts", {
          p_from: now.toISOString(),
          p_to: until,
          p_to_inclusive: true,
          p_location_ids: locationIds?.length ? locationIds : null,
          p_statuses: ["confirmed", "checked_in"],
        });
        if (error) throw new Error(error.message);
        return Array.isArray(data) ? data.length : 0;
      }
      let q = supabase
        .from("booking")
        .select("id", { count: "exact", head: true })
        .gte("check_in_at", now.toISOString())
        .lte("check_in_at", until)
        .in("status", ["confirmed", "checked_in"]);
      if (locationIds?.length) q = q.in("location_id", locationIds);
      const { count, error } = await q;
      if (error) throw error;
      return count ?? 0;
    },
  });
}

/** Unidades da empresa em alta demanda hoje (RPC `locations_high_demand_today`). */
export function useHighDemandToday(locationIds?: string[]) {
  return useQuery({
    queryKey: ["dashboard", "high-demand-today", locationIds],
    enabled: !!locationIds?.length,
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase.rpc("locations_high_demand_today", {
        p_location_ids: locationIds!,
      });
      if (error) throw error;
      return (data ?? []).length;
    },
  });
}

/**
 * Ocupação por dia, Hub e site white-label (13/11/2026), pela RPC `location_occupancy_daily`, que
 * conta das próprias reservas e por isso cobre todo white-label, com ou sem a sincronização de
 * disponibilidade. Sem `locationIds`, vale tudo o que a pessoa vê (a RPC recorta pelo acesso).
 * `from` e `to` são datas (yyyy-MM-dd), as duas inclusas.
 */
export function useOccupancyDaily(
  locationIds: string[] | undefined,
  from: string,
  to: string,
  enabled = true,
) {
  return useQuery({
    queryKey: ["dashboard", "occupancy-daily", locationIds ?? "todas", from, to],
    enabled,
    staleTime: 30_000,
    queryFn: async (): Promise<OccupancyDayRow[]> => {
      const { data, error } = await supabase.rpc("location_occupancy_daily", {
        p_from: from,
        p_to: to,
        ...(locationIds ? { p_location_ids: locationIds } : {}),
      });
      if (error) throw error;
      return (data ?? []) as OccupancyDayRow[];
    },
  });
}
