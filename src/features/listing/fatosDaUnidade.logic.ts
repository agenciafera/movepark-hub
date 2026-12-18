/**
 * "<marca> em resumo": os fatos da unidade no topo do corpo da ficha, antes da FAQ.
 *
 * Por que existe (auditoria de 02/12/2026 contra a xpark): a ficha deles abre com o que é só
 * daquela unidade (distância a cada terminal, tabela de 1, 7, 17 e 31 diárias, as perguntas
 * dela) em umas 500 palavras. As nossas têm de 2.200 a 2.800, mas a maior parte é a FAQ do
 * destino, igual em todas as fichas do mesmo aeroporto, e o que é próprio da unidade ficava
 * diluído e espalhado. Este bloco junta o próprio no alto, no HTML do build.
 *
 * ADR-009: distância, transfer, tipos de vaga e nota do Google são fato da unidade e saem
 * sempre. A linha "Reserva" é promessa: o cancelamento só aparece com a capacidade, e na
 * unidade externa a linha diz de quem é a reserva, como o resumo do JSON-LD já dizia.
 */

import { formatBRL, formatDistance, formatRating } from "@/lib/format";
import { isSnapshotFresh } from "@/features/reviews/google.logic";
import { artigoDoDestino, seoLabelPrimary } from "@/lib/seo";
import { INDEX_DURATIONS, type PriceUnit } from "@/features/price-index/priceIndex.logic";
import { basicCancelLabel } from "./fareMatrix.logic";
import { getLocationCapabilities } from "./capabilities";
import type { ListingDetail, TerminalDistance } from "./api";

export type FatoDaUnidade = {
  chave: "terminais" | "transfer" | "horario" | "vagas" | "estacionar" | "google" | "reserva";
  rotulo: string;
  valor: string;
};

/** "A, B e C". */
function juntar(itens: string[]): string {
  if (itens.length <= 1) return itens[0] ?? "";
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/** A van: tempo até o terminal e de quanto em quanto tempo sai. Nulo sem nenhum dos dois. */
export function textoDoTransfer(min: number | null, freq: number | null): string | null {
  if (min == null && freq == null) return null;
  if (min != null && freq != null)
    return `Van até o terminal em ${min} min, saindo a cada ${freq} min`;
  if (min != null) return `Van até o terminal em ${min} min`;
  return `Van até o terminal a cada ${freq} min`;
}

export function fatosDaUnidade(
  listing: ListingDetail,
  opts: {
    marca: string;
    terminais: TerminalDistance[];
    /**
     * Distância até o destino, em km, para a unidade de destino sem terminal cadastrado
     * (Viracopos não tem `destination_point`, e a ficha da Virapark saía sem distância).
     * Vem do índice de preço, o mesmo PostGIS (ADR-001). Ver `distanciaDaUnidade`.
     */
    distanciaAoDestinoKm?: number | null;
    now?: Date;
  },
): FatoDaUnidade[] {
  const caps = getLocationCapabilities(listing.location);
  const fatos: FatoDaUnidade[] = [];

  // Todos os terminais, o mais perto primeiro. A distância é em linha reta (PostGIS, ADR-001),
  // e o texto diz isso para ninguém ler como trajeto.
  const terminais = opts.terminais
    .filter((t) => t.distance_km != null)
    .sort((a, b) => Number(b.is_nearest) - Number(a.is_nearest) || a.distance_km! - b.distance_km!);
  if (terminais.length > 0) {
    fatos.push({
      chave: "terminais",
      rotulo: terminais.length > 1 ? "Distância aos terminais" : "Distância ao terminal",
      valor: `${juntar(terminais.map((t) => `${t.point_name} a ${formatDistance(t.distance_km)}`))}, em linha reta`,
    });
  }

  if (terminais.length === 0 && opts.distanciaAoDestinoKm != null) {
    const d = listing.location.destination;
    fatos.push({
      chave: "terminais",
      rotulo: "Distância",
      valor: d
        ? `${formatDistance(opts.distanciaAoDestinoKm)} d${artigoDoDestino(d)} ${seoLabelPrimary(d)}, em linha reta`
        : `${formatDistance(opts.distanciaAoDestinoKm)}, em linha reta`,
    });
  }

  const transfer = textoDoTransfer(
    listing.location.shuttle_to_terminal_minutes,
    listing.location.shuttle_frequency_minutes,
  );
  if (transfer) fatos.push({ chave: "transfer", rotulo: "Transfer", valor: transfer });

  // Só o 24 horas: horário por dia da semana (`business_hours`) ainda não tem dado curado, e
  // a FAQ automática da unidade já afirma o mesmo a partir de `is_24h`.
  if (listing.location.is_24h) {
    fatos.push({ chave: "horario", rotulo: "Horário", valor: "24 horas, todos os dias" });
  }

  if (listing.tipos.length > 0) {
    fatos.push({
      chave: "vagas",
      rotulo: listing.tipos.length > 1 ? "Tipos de vaga" : "Tipo de vaga",
      valor: juntar(listing.tipos.map((t) => t.name)),
    });
  }

  // Self-park é amenidade do cadastro que a lista de comodidades esconde (descritor de tipo),
  // então sem esta linha a ficha não dizia em lugar nenhum fora da FAQ.
  if ((listing.amenities ?? []).some((a) => a.code === "self_park")) {
    fatos.push({
      chave: "estacionar",
      rotulo: "Como estaciona",
      valor: "Self-park: você mesmo estaciona e leva a chave",
    });
  }

  // A mesma régua do bloco de avaliações do Google: snapshot vencido ou sem nota não sai.
  const g = listing.google;
  if (g && g.rating != null && g.user_rating_count > 0 && isSnapshotFresh(g.fetched_at, opts.now)) {
    const n = g.user_rating_count;
    fatos.push({
      chave: "google",
      rotulo: "Nota no Google",
      valor: `${formatRating(g.rating)} de 5 em ${n.toLocaleString("pt-BR")} ${n === 1 ? "avaliação" : "avaliações"}`,
    });
  }

  if (caps.hubCheckout) {
    const cancel = basicCancelLabel(listing.fares) ?? "até 24h antes";
    fatos.push({
      chave: "reserva",
      rotulo: "Reserva",
      valor: caps.cancellation
        ? `Pela Movepark, com cancelamento grátis ${cancel} do check-in`
        : "Pela Movepark",
    });
  } else {
    fatos.push({
      chave: "reserva",
      rotulo: "Reserva",
      valor: `Feita e administrada por ${opts.marca}`,
    });
  }

  return fatos;
}

export type CelulaDePreco = {
  codigo: string;
  total: number | null;
  porDia: number | null;
  /** Estadia mínima do tipo quando a duração da linha fica abaixo dela. */
  minimo: number | null;
};

export type TabelaDePreco = {
  tipos: { codigo: string; nome: string }[];
  linhas: { dias: number; celulas: CelulaDePreco[] }[];
  /** A amostra mais recente do motor para a unidade (ISO), quando o índice informa. */
  conferidoEm: string | null;
};

/**
 * A tabela de 1, 7, 15 e 30 diárias da unidade, uma coluna por tipo de vaga, na ordem em que a
 * ficha oferece os tipos (o mais barato primeiro). Sai do `destination_price_index`, o mesmo
 * motor da tabela do destino, então os dois lugares dizem o mesmo número.
 */
export function tabelaDePrecoDaUnidade(
  unidades: PriceUnit[],
  ordemDosTipos: { code: string }[],
): TabelaDePreco | null {
  const posicao = new Map(ordemDosTipos.map((t, i) => [t.code, i]));
  const comPreco = unidades
    .filter((u) => u.prices.some((p) => p.total != null && p.total > 0))
    .sort(
      (a, b) =>
        (posicao.get(a.parking_type_code) ?? 99) - (posicao.get(b.parking_type_code) ?? 99) ||
        a.parking_type_code.localeCompare(b.parking_type_code),
    );
  if (comPreco.length === 0) return null;

  const linhas = INDEX_DURATIONS.map((dias) => ({
    dias,
    celulas: comPreco.map((u): CelulaDePreco => {
      const total = u.prices.find((p) => p.days === dias)?.total ?? null;
      const valido = total != null && total > 0 ? total : null;
      return {
        codigo: u.parking_type_code,
        total: valido,
        porDia: valido != null ? Math.round((valido / dias) * 100) / 100 : null,
        minimo:
          valido == null && u.min_stay_days != null && dias < u.min_stay_days
            ? u.min_stay_days
            : null,
      };
    }),
  })).filter((l) => l.celulas.some((c) => c.total != null || c.minimo != null));

  const datas = comPreco.map((u) => u.price_updated_at).filter((d): d is string => !!d);
  return {
    tipos: comPreco.map((u) => ({ codigo: u.parking_type_code, nome: u.parking_type_name })),
    linhas,
    conferidoEm: datas.length > 0 ? datas.sort().at(-1)! : null,
  };
}

/** "R$ 18,90/dia" para a linha de mais de uma diária: curto para caber na coluna do celular. */
export function textoPorDia(celula: CelulaDePreco): string | null {
  return celula.porDia != null ? `${formatBRL(celula.porDia)}/dia` : null;
}
