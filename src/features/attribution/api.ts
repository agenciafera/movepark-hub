import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { BookingAttribution, ExternalExitClickRow, MarketingChannelSummary } from "@/types/domain";
import type { Range } from "@/features/manager-filters/managerFilters.logic";

export const attributionKeys = {
  all: ["attribution"] as const,
  range: (from: string, to: string, locationIds?: string[]) =>
    [...attributionKeys.all, from, to, locationIds] as const,
  exitClicks: (from: string, to: string, locationIds?: string[]) =>
    [...attributionKeys.all, "exit-clicks", from, to, locationIds] as const,
  channels: (from: string, to: string, compareFrom: string | null, compareTo: string | null, locationIds: string[] | undefined, source: string) =>
    [...attributionKeys.all, "channels", from, to, compareFrom, compareTo, locationIds, source] as const,
};

/**
 * Receita e reservas pagas por canal de aquisição (RPC `marketing_channel_summary`, só hub_admin),
 * com o período anterior para a variação e a série semanal para a mistura. A regra de
 * classificação mora no banco (`marketing_channel`): a tela não agrupa `utm_source` cru.
 * `source` é o mesmo filtro de origem do dashboard (Hub, white-label ou os dois).
 */
export function useMarketingChannels(
  range: Range,
  compareRange: Range | null,
  locationIds?: string[],
  source: "hub" | "wl" | "all" = "all",
) {
  const from = range.from.toISOString();
  const to = range.to.toISOString();
  const compareFrom = compareRange?.from.toISOString() ?? null;
  const compareTo = compareRange?.to.toISOString() ?? null;
  return useQuery({
    queryKey: attributionKeys.channels(from, to, compareFrom, compareTo, locationIds, source),
    staleTime: 60_000,
    queryFn: async (): Promise<MarketingChannelSummary> => {
      const { data, error } = await supabase.rpc("marketing_channel_summary", {
        p_from: from,
        p_to: to,
        ...(compareFrom && compareTo ? { p_compare_from: compareFrom, p_compare_to: compareTo } : {}),
        ...(locationIds?.length ? { p_location_ids: locationIds } : {}),
        p_source: source,
      });
      if (error) throw error;
      return data as unknown as MarketingChannelSummary;
    },
  });
}

/**
 * Atribuição de reservas por origem (hub × white-label) e UTM num período (E2.4.1),
 * com recorte opcional por unidade. Via RPC `booking_attribution` (SECURITY DEFINER,
 * só hub_admin). O eixo aqui é `created_at`: atribuição é sobre quando a venda entrou.
 */
export function useBookingAttribution(from: string, to: string, locationIds?: string[]) {
  return useQuery({
    queryKey: attributionKeys.range(from, to, locationIds),
    staleTime: 60_000,
    queryFn: async (): Promise<BookingAttribution> => {
      const { data, error } = await supabase.rpc("booking_attribution", {
        p_from: from,
        p_to: to,
        ...(locationIds?.length ? { p_location_ids: locationIds } : {}),
      });
      if (error) throw error;
      return data as unknown as BookingAttribution;
    },
  });
}

/**
 * Cliques de saída para o site do parceiro num período (E0.16), com o mesmo recorte por unidade
 * da barra de filtros. Via RPC `manager_external_exit_clicks` (SECURITY DEFINER, só hub_admin).
 *
 * É a outra ponta da atribuição: a reserva da unidade externa não nasce no Hub, então o clique é
 * o último ponto que a gente enxerga.
 */
export function useExternalExitClicks(from: string, to: string, locationIds?: string[]) {
  return useQuery({
    queryKey: attributionKeys.exitClicks(from, to, locationIds),
    staleTime: 60_000,
    queryFn: async (): Promise<ExternalExitClickRow[]> => {
      const { data, error } = await supabase.rpc("manager_external_exit_clicks", {
        p_from: from,
        p_to: to,
        ...(locationIds?.length ? { p_location_ids: locationIds } : {}),
      });
      if (error) throw error;
      return (data ?? []) as unknown as ExternalExitClickRow[];
    },
  });
}
