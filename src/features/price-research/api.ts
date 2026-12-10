import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { prospectLocationsKeys } from "@/features/prospect-locations/api";
import type {
  PriceResearchCoverageRow,
  PriceResearchRecentRow,
  PriceResearchRow,
} from "@/types/domain";

/**
 * Pesquisa de preço de lote mapeado (E0.17 · ADR-009 / ADR-010).
 *
 * Desde 10/12/2026 o robô pesquisa e publica sozinho o que passa na validação. Aqui um
 * hub_admin revisa o que não passou, vê o que foi publicado, desfaz e acompanha a cobertura
 * por praça. Nada nesta tela escreve direto em `prospect_location`: as RPCs substituem os
 * quatro preços, a data e a fonte de uma vez, porque a linha publicada descreve uma leitura só.
 *
 * Spec: docs/specs/pesquisa-de-preco-concorrente.md
 */

export const priceResearchKeys = {
  all: ["price-research"] as const,
  pending: () => [...priceResearchKeys.all, "pending"] as const,
  recent: () => [...priceResearchKeys.all, "recent"] as const,
  coverage: () => [...priceResearchKeys.all, "coverage"] as const,
};

/** `numeric` do Postgres chega como string no PostgREST; a tela precisa de número. */
function toNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

async function fetchPending(): Promise<PriceResearchRow[]> {
  const { data, error } = await supabase.rpc("manager_price_research_pending");
  if (error) throw error;
  return (data ?? []).map((row) => ({
    ...row,
    daily_brl: toNumber(row.daily_brl),
    weekly_brl: toNumber(row.weekly_brl),
    biweekly_brl: toNumber(row.biweekly_brl),
    monthly_brl: toNumber(row.monthly_brl),
    atual_daily_brl: toNumber(row.atual_daily_brl),
    atual_weekly_brl: toNumber(row.atual_weekly_brl),
    atual_biweekly_brl: toNumber(row.atual_biweekly_brl),
    atual_monthly_brl: toNumber(row.atual_monthly_brl),
    confidence: toNumber(row.confidence),
  })) as unknown as PriceResearchRow[];
}

async function fetchRecent(): Promise<PriceResearchRecentRow[]> {
  const { data, error } = await supabase.rpc("manager_price_research_recent");
  if (error) throw error;
  return (data ?? []).map((row) => ({
    ...row,
    daily_brl: toNumber(row.daily_brl),
    weekly_brl: toNumber(row.weekly_brl),
    biweekly_brl: toNumber(row.biweekly_brl),
    monthly_brl: toNumber(row.monthly_brl),
    confidence: toNumber(row.confidence),
    anterior_daily_brl: toNumber(row.anterior_daily_brl),
    anterior_weekly_brl: toNumber(row.anterior_weekly_brl),
  })) as unknown as PriceResearchRecentRow[];
}

async function fetchCoverage(): Promise<PriceResearchCoverageRow[]> {
  const { data, error } = await supabase.rpc("manager_price_research_coverage");
  if (error) throw error;
  return (data ?? []) as unknown as PriceResearchCoverageRow[];
}

/** Admin (hub_admin): o que o robô achou e não publicou sozinho. */
export function usePriceResearchPending() {
  return useQuery({ queryKey: priceResearchKeys.pending(), queryFn: fetchPending });
}

/** Admin (hub_admin): o que entrou nas fichas nos últimos 30 dias, pelo robô ou por gente. */
export function usePriceResearchRecent() {
  return useQuery({ queryKey: priceResearchKeys.recent(), queryFn: fetchRecent });
}

/** Admin (hub_admin): fichas com e sem preço em cada praça, e o motivo de falha mais comum. */
export function usePriceResearchCoverage() {
  return useQuery({ queryKey: priceResearchKeys.coverage(), queryFn: fetchCoverage });
}

/** Desfaz a última publicação de uma ficha: voltam o preço, a data e a fonte anteriores. */
export function useRevertPriceResearch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, note }: { id: string; note?: string | null }) => {
      const { error } = await supabase.rpc("manager_price_research_revert", {
        p_id: id,
        ...(note ? { p_note: note } : {}),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: priceResearchKeys.all });
      qc.invalidateQueries({ queryKey: prospectLocationsKeys.all });
    },
  });
}

export type PriceResearchDecision = {
  id: string;
  action: "apply" | "reject";
  note?: string | null;
};

/**
 * Aplica ou recusa uma proposta.
 *
 * Invalida também a lista de lotes mapeados: aplicar muda o preço da ficha, e as duas telas
 * mostram o mesmo dado.
 */
export function useDecidePriceResearch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, action, note }: PriceResearchDecision) => {
      const { error } = await supabase.rpc("manager_price_research_decide", {
        p_id: id,
        p_action: action,
        ...(note ? { p_note: note } : {}),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: priceResearchKeys.all });
      qc.invalidateQueries({ queryKey: prospectLocationsKeys.all });
    },
  });
}
