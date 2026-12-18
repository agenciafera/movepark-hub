// Lógica pura da saída do estado "Esgotado pro seu período." da ficha. Sem React/Supabase.
//
// O aviso de esgotado era beco sem saída (Clarity, dez/2026: cliques mortos na frase e no botão
// apagado). A saída tem dois caminhos: outras datas na mesma unidade (abre o calendário) e
// outros estacionamentos do mesmo destino com vaga no MESMO período. As alternativas saem de
// UMA chamada à busca do destino, a mesma da `/search`, e nunca de consulta por unidade.

import { tituloDaUnidade } from "@/lib/parkingName";
import { caminhoDestino } from "@/lib/urls";
import type { SearchFilters, SearchResultItem } from "@/features/search/useSearchResults";

/** Quantas alternativas cabem no aviso sem empurrar o total e o botão para fora da tela. */
export const MAX_ALTERNATIVAS = 3;

/**
 * Params da URL atual que seguem viagem para a busca e para a ficha da alternativa: a origem
 * da venda (`src`), o cupom de campanha e o veículo. UTM não entra: a chegada mora na sessão.
 */
const PARAMS_QUE_VIAJAM = ["src", "cupom", "coupon", "vehicle"] as const;

export type AlternativaDoEsgotado = {
  locationId: string;
  nome: string;
  /** Nome do tipo de vaga mais barato com vaga no período. */
  vaga: string;
  /** Ficha da alternativa, já com as datas e a vaga escolhidas. */
  href: string;
  /** Total da estadia no período escolhido. */
  total: number;
  days: number;
  distanceKm: number | null;
};

function periodoValido(from: Date | null, to: Date | null): from is Date {
  return (
    !!from && !!to && !Number.isNaN(from.getTime()) && !Number.isNaN(to.getTime()) && to > from
  );
}

function diarias(from: Date, to: Date): number {
  return Math.max(1, Math.ceil((to.getTime() - from.getTime()) / 86_400_000));
}

/**
 * Filtros da busca de alternativas, ou null quando ela não deve rodar.
 *
 * Só roda com o período esgotado, datas válidas e código de destino. O formato é o mesmo dos
 * filtros padrão da `/search` (carro, menor preço, 50 itens), então quem segue para a busca
 * encontra o resultado já em cache.
 */
export function filtrosDasAlternativas(args: {
  esgotado: boolean;
  destCode: string | null | undefined;
  from: Date | null;
  to: Date | null;
}): SearchFilters | null {
  const { esgotado, destCode, from, to } = args;
  if (!esgotado || !destCode || !periodoValido(from, to)) return null;
  return {
    dest: destCode,
    from: from.toISOString(),
    to: to!.toISOString(),
    vehicle: "car",
    sort: "price_asc",
    limit: 50,
  };
}

/** Query string da saída: destino, datas e o que da URL atual vale levar junto. */
export function paramsDaSaida(args: {
  search: string;
  destCode?: string | null;
  from: Date | null;
  to: Date | null;
}): URLSearchParams {
  const atual = new URLSearchParams(args.search);
  const params = new URLSearchParams();
  if (args.destCode) params.set("dest", args.destCode);
  if (periodoValido(args.from, args.to)) {
    params.set("from", args.from.toISOString());
    params.set("to", args.to!.toISOString());
  }
  for (const chave of PARAMS_QUE_VIAJAM) {
    const valor = atual.get(chave);
    if (valor) params.set(chave, valor);
  }
  return params;
}

/**
 * Para onde vai o "Ver estacionamentos disponíveis em <destino>".
 *
 * Com código, a busca do destino no período escolhido. Sem código (destino que a busca não
 * ancora), a página do destino. Sem nenhum dos dois, não há saída honesta e o link não sai.
 */
export function urlDaBuscaDoDestino(args: {
  destCode: string | null | undefined;
  destPublicSlug?: string | null;
  search: string;
  from: Date | null;
  to: Date | null;
}): string | null {
  if (args.destCode) return `/search?${paramsDaSaida(args).toString()}`;
  if (args.destPublicSlug) return caminhoDestino(args.destPublicSlug);
  return null;
}

/**
 * Escolhe as alternativas a partir do resultado da busca do destino.
 *
 * Sai a própria unidade, o que está esgotado, o que não tem ficha (`public_path`) e o que não
 * vende a estadia escolhida (sem preço, ou estadia mínima maior que o período). A busca devolve
 * uma linha por tipo de vaga: fica a primeira de cada unidade, que na ordem da busca (menor
 * preço) é a oferta mais barata dela. A ordem da busca é mantida.
 */
export function selecionarAlternativas(
  results: readonly SearchResultItem[] | null | undefined,
  args: {
    selfLocationId: string;
    destCode: string | null | undefined;
    search: string;
    from: Date | null;
    to: Date | null;
    max?: number;
  },
): AlternativaDoEsgotado[] {
  const { selfLocationId, from, to, max = MAX_ALTERNATIVAS } = args;
  if (!results || !periodoValido(from, to)) return [];
  const dias = diarias(from, to!);
  const vistas = new Set<string>();
  const alternativas: AlternativaDoEsgotado[] = [];
  for (const item of results) {
    if (alternativas.length >= max) break;
    const loc = item.location;
    if (loc.id === selfLocationId || vistas.has(loc.id)) continue;
    if (!loc.public_path) continue;
    if (item.availability?.sold_out) continue;
    if (!(item.price?.total > 0)) continue;
    if (item.min_stay_days != null && item.min_stay_days > dias) continue;
    vistas.add(loc.id);
    const params = paramsDaSaida(args);
    params.set("vaga", item.parking_type.code);
    alternativas.push({
      locationId: loc.id,
      nome: tituloDaUnidade(loc.public_name, item.operator.name, loc.name),
      vaga: item.parking_type.name,
      href: `${loc.public_path}?${params.toString()}`,
      total: item.price.total,
      days: item.price.days > 0 ? item.price.days : dias,
      distanceKm: loc.distance_km,
    });
  }
  return alternativas;
}
