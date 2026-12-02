/**
 * "Outros estacionamentos perto do <destino>" na ficha do lote mapeado.
 *
 * Por que existe (auditoria de 02/12/2026 contra a xpark): cada ficha deles aponta para todas
 * as vizinhas do aeroporto, com o "a partir de" ao lado, e as nossas só apontavam para a FAQ.
 * São 128 fichas de lote mapeado que aparecem na busca pela marca do estacionamento e não
 * passavam relevância nem visita para as outras unidades do mesmo aeroporto, inclusive as que
 * reservam pela Movepark.
 *
 * Dois grupos, como na página do destino (ADR-010): quem reserva online vem primeiro e com o
 * preço do motor; o lote mapeado vem separado, com o preço pesquisado e a data dele, porque é
 * preço de terceiro e não oferta. Lógica pura: o loader monta no build e a página só desenha.
 */

import type { ProspectCard } from "@/types/domain";
import { carUnits, type PriceUnit } from "@/features/price-index/priceIndex.logic";
import { nomeDeExibicaoDoLote } from "@/features/destinations/loteMapeado.logic";
import { precoPesquisado } from "@/features/destinations/loteMapeadoPreco.logic";
import { marcaDaFicha } from "@/lib/seo";
import { caminhoFicha } from "@/lib/urls";
import { formatBRL, formatDate } from "@/lib/format";

/** A semana: a mesma referência da tabela do destino e da vaga padrão da ficha. */
export const DIAS_REFERENCIA_VIZINHO = 7;

export type PrecoDoVizinho = {
  /** Estadia a que o preço se refere: 7 quando existe, senão a mais curta publicada. */
  dias: number;
  total: number;
  porDia: number;
  /** Data da pesquisa (ISO), só no lote mapeado. No parceiro o preço é o do motor hoje. */
  conferidoEm: string | null;
};

export type Vizinho = {
  nome: string;
  caminho: string;
  preco: PrecoDoVizinho | null;
  /** Em metros: o mesmo PostGIS da página do destino (ADR-001). */
  distanciaM: number | null;
};

export type VizinhosDoLote = {
  comReserva: Vizinho[];
  semReserva: Vizinho[];
};

const arred = (n: number) => Math.round(n * 100) / 100;

/** A estadia de referência quando existe; senão a mais curta com preço. */
function escolherEstadia(precos: { dias: number; total: number }[]) {
  const validos = precos.filter((p) => p.dias > 0 && Number.isFinite(p.total) && p.total > 0);
  return (
    validos.find((p) => p.dias === DIAS_REFERENCIA_VIZINHO) ??
    [...validos].sort((a, b) => a.dias - b.dias)[0] ??
    null
  );
}

/** Uma linha por unidade parceira, com o tipo de vaga de carro mais barato na referência. */
function parceiros(unidades: PriceUnit[], loteAtual: string): Vizinho[] {
  const porCaminho = new Map<string, Vizinho>();
  for (const u of carUnits(unidades)) {
    if (!u.public_path || u.public_path === loteAtual) continue;
    const estadia = escolherEstadia(u.prices.map((p) => ({ dias: p.days, total: p.total ?? NaN })));
    const preco: PrecoDoVizinho | null = estadia
      ? {
          dias: estadia.dias,
          total: estadia.total,
          porDia: arred(estadia.total / estadia.dias),
          conferidoEm: null,
        }
      : null;
    const atual = porCaminho.get(u.public_path);
    const maisBarato = !atual || (preco && (!atual.preco || preco.porDia < atual.preco.porDia));
    if (maisBarato) {
      porCaminho.set(u.public_path, {
        nome: marcaDaFicha({ publicName: u.location_public_name, companyName: u.company_name }),
        caminho: u.public_path,
        preco: preco ?? atual?.preco ?? null,
        distanciaM: u.distance_m,
      });
    }
  }
  return [...porCaminho.values()];
}

function mapeados(prospects: ProspectCard[], destinoSlug: string, loteAtual: string, now: Date) {
  const lista: Vizinho[] = [];
  for (const p of prospects) {
    const caminho = p.public_path ?? caminhoFicha(destinoSlug, p.public_slug ?? p.slug);
    if (caminho === loteAtual) continue;
    const pesquisa = precoPesquisado(p, now);
    const estadia = pesquisa
      ? escolherEstadia(pesquisa.linhas.map((l) => ({ dias: l.days, total: l.total })))
      : null;
    lista.push({
      nome: nomeDeExibicaoDoLote(p.name),
      caminho,
      preco:
        estadia && pesquisa
          ? {
              dias: estadia.dias,
              total: estadia.total,
              porDia: arred(estadia.total / estadia.dias),
              conferidoEm: pesquisa.researchedAt,
            }
          : null,
      distanciaM: p.distance_km == null ? null : Math.round(p.distance_km * 1000),
    });
  }
  return lista;
}

/**
 * Ordem: com preço antes de sem preço, e dentro disso pelo valor por dia. Sem preço, quem fica
 * mais perto vem antes; empate final pelo nome, para o build não embaralhar a lista.
 */
function ordenar(a: Vizinho, b: Vizinho): number {
  if (a.preco && b.preco && a.preco.porDia !== b.preco.porDia)
    return a.preco.porDia - b.preco.porDia;
  if (a.preco && !b.preco) return -1;
  if (!a.preco && b.preco) return 1;
  const da = a.distanciaM ?? Infinity;
  const db = b.distanciaM ?? Infinity;
  if (da !== db) return da - db;
  return a.nome.localeCompare(b.nome, "pt-BR");
}

export function vizinhosDoLote(args: {
  destinoSlug: string;
  /** Caminho da ficha que está sendo montada, para ela não apontar para si mesma. */
  loteAtual: string;
  prospects: ProspectCard[];
  unidades: PriceUnit[];
  now?: Date;
}): VizinhosDoLote {
  const now = args.now ?? new Date();
  const comReserva = parceiros(args.unidades, args.loteAtual).sort(ordenar);
  const jaListados = new Set(comReserva.map((v) => v.caminho));
  const semReserva = mapeados(args.prospects, args.destinoSlug, args.loteAtual, now)
    .filter((v) => !jaListados.has(v.caminho))
    .sort(ordenar);
  return { comReserva, semReserva };
}

/** "R$ 18,90 por dia em 7 diárias" ou "R$ 59,90 a diária", com a data no preço pesquisado. */
export function textoDoPreco(preco: PrecoDoVizinho): string {
  const valor =
    preco.dias === 1
      ? `${formatBRL(preco.total)} a diária`
      : `${formatBRL(preco.porDia)} por dia em ${preco.dias} diárias`;
  return preco.conferidoEm ? `${valor}, conferido em ${formatDate(preco.conferidoEm)}` : valor;
}
