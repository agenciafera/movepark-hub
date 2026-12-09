import { supabase } from "@/lib/supabase";

import type { PriceDestination, PriceIndexData } from "./priceIndex.logic";

const TTL_MS = 5 * 60 * 1000;

let cached: { at: number; data: PriceIndexData } | null = null;
let inflight: Promise<PriceIndexData | null> | null = null;

/**
 * Matriz de preços de todos os destinos, direto da RPC `destination_price_index`
 * (o cálculo é do motor no Postgres; aqui só se transporta).
 *
 * Single-flight com cache curto de propósito: no build SSG os loaders de /precos
 * e de cada /precos/<slug> rodam em paralelo, e sem isso eram 7 chamadas
 * simultâneas da mesma RPC, o bastante para esbarrar no statement timeout do
 * papel anon. Uma chamada serve todo mundo; na navegação client-side o TTL de
 * 5 minutos evita refazer a conta a cada troca de página.
 */
/**
 * Preço de UM destino numa duração fora da matriz padrão (calculadora).
 * Chamada leve (uma duração, um destino); sem memo porque cada consulta é única.
 */
export async function fetchPriceForDays(
  slug: string,
  days: number,
): Promise<PriceDestination | null> {
  const { data, error } = await supabase.rpc("destination_price_index", {
    p_days: [days],
    p_destination: slug,
  });
  if (error) throw error;
  const parsed = data as unknown as PriceIndexData | null;
  return parsed?.destinations?.[0] ?? null;
}

export async function fetchPriceIndex(): Promise<PriceIndexData | null> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.data;
  if (!inflight) {
    inflight = (async () => {
      try {
        const { data, error } = await supabase.rpc("destination_price_index", {});
        if (error) throw error;
        const parsed = (data as unknown as PriceIndexData) ?? null;
        if (parsed) cached = { at: Date.now(), data: parsed };
        return parsed;
      } finally {
        inflight = null;
      }
    })();
  }
  return inflight;
}

/** Destino publicado que tem pelo menos um lote mapeado com preço pesquisado válido. */
export type DestinoComPesquisa = {
  slug: string;
  public_slug: string | null;
  name: string;
  short_name: string | null;
};

let pesquisaCache: { at: number; data: DestinoComPesquisa[] } | null = null;
let pesquisaInflight: Promise<DestinoComPesquisa[]> | null = null;

/**
 * Quais destinos têm preço pesquisado de lote mapeado (ADR-010) dentro da validade.
 *
 * É o que decide se uma praça sem parceiro ganha página de preços. Sai de uma chamada só
 * (`prospect_researched_sources`, uma linha por lote) em vez de uma `destination_prospect_cards`
 * por destino. Mesmo single-flight do índice, pelo mesmo motivo: no build, o loader de cada
 * página de preços roda em paralelo.
 */
export async function fetchDestinosComPrecoPesquisado(): Promise<DestinoComPesquisa[]> {
  if (pesquisaCache && Date.now() - pesquisaCache.at < TTL_MS) return pesquisaCache.data;
  if (!pesquisaInflight) {
    pesquisaInflight = (async () => {
      try {
        const { data, error } = await supabase.rpc("prospect_researched_sources");
        if (error) throw error;
        const vistos = new Map<string, DestinoComPesquisa>();
        for (const r of data ?? []) {
          if (vistos.has(r.destination_slug)) continue;
          vistos.set(r.destination_slug, {
            slug: r.destination_slug,
            public_slug: r.destination_public_slug,
            name: r.destination_name,
            short_name: r.destination_short_name,
          });
        }
        const lista = [...vistos.values()];
        pesquisaCache = { at: Date.now(), data: lista };
        return lista;
      } finally {
        pesquisaInflight = null;
      }
    })();
  }
  return pesquisaInflight;
}
