/**
 * O preço pesquisado na ficha do lote mapeado.
 *
 * Existe por causa de uma contradição achada em 08/09/2026 na MESMA página do
 * Bandeira Park: o topo dizia "Preço: não informado. Este estacionamento ainda não
 * publica tarifas na Movepark" enquanto a FAQ logo abaixo dizia "R$ 18,49 na
 * descoberta", e a tabela da página do destino mostrava a mesma linha com "preço
 * pesquisado em 08/09/2026". As colunas `researched_*` existiam, a tabela do destino
 * as lia, e a ficha do lote não.
 *
 * A frase "não informado" continua valendo, e é importante que continue: quem chega
 * da busca precisa saber que a falta de preço é da oferta, não da página. O que muda
 * é que ela passa a ser a EXCEÇÃO, e não o texto fixo.
 *
 * O que este módulo não faz: inventar duração que não foi pesquisada. Lote com
 * diária e semana pesquisadas mostra duas linhas, não quatro com célula vazia.
 */

import { isPesquisaFresca } from "@/features/destinations/destinoPrices.logic";
import type { ProspectCard } from "@/types/domain";

export type PrecoPesquisadoLinha = {
  days: number;
  label: string;
  total: number;
  /** Valor por dia, para a linha de mais de uma diária. */
  perDay: number;
};

export type PrecoPesquisado = {
  linhas: PrecoPesquisadoLinha[];
  /** Data da pesquisa (ISO). O schema do banco exige data quando há preço. */
  researchedAt: string;
};

const DURACOES: { days: number; campo: keyof ProspectCard; label: string }[] = [
  { days: 1, campo: "researched_daily_brl", label: "1 diária" },
  { days: 7, campo: "researched_weekly_brl", label: "7 diárias" },
  { days: 15, campo: "researched_biweekly_brl", label: "15 diárias" },
  { days: 30, campo: "researched_monthly_brl", label: "30 diárias" },
];

/**
 * As linhas de preço pesquisado do lote, ou null quando não há preço.
 *
 * Sem `researched_at` também devolve null, mesmo com valor preenchido: preço de
 * terceiro sem data é afirmação sem lastro, e a constraint do banco já diz isso.
 *
 * Vencido (90 dias) também devolve null, e a ficha volta a dizer "não informado". A RPC
 * já não entrega o vencido, mas a ficha é SSG: sem conferir aqui, o HTML de um build do
 * dia 89 seguia com o preço. Até 27/11/2026 só a tabela do destino tinha esta porta.
 */
export function precoPesquisado(
  p: ProspectCard | null | undefined,
  now: Date = new Date(),
): PrecoPesquisado | null {
  if (!p?.researched_at) return null;
  if (!isPesquisaFresca(p.researched_at, now)) return null;
  const linhas: PrecoPesquisadoLinha[] = [];
  for (const d of DURACOES) {
    const bruto = p[d.campo];
    const total = typeof bruto === "string" ? Number(bruto) : (bruto as number | null);
    if (total == null || !Number.isFinite(total) || total <= 0) continue;
    linhas.push({ days: d.days, label: d.label, total, perDay: total / d.days });
  }
  return linhas.length > 0 ? { linhas, researchedAt: p.researched_at } : null;
}

/**
 * Posts do destino para a ficha do lote, com o da própria marca na frente.
 *
 * O casamento é por PREFIXO do slug (`bandeira-park` casa
 * `bandeira-park-viracopos`), e não por nome, porque nome tem acento, sufixo de
 * destino e maiúscula, e cada variação viraria um link perdido. Prefixo erra para o
 * lado seguro: no máximo não acha, e aí a lista fica só com os posts do destino.
 */
export function postsDoLote<T extends { slug: string }>(
  posts: T[] | undefined,
  prospectSlug: string | null | undefined,
  limite = 3,
): T[] {
  const lista = posts ?? [];
  if (!prospectSlug) return lista.slice(0, limite);
  const daMarca = lista.filter((p) => p.slug.startsWith(prospectSlug));
  const resto = lista.filter((p) => !p.slug.startsWith(prospectSlug));
  return [...daMarca, ...resto].slice(0, limite);
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/**
 * O preço pesquisado na meta description, da forma mais curta para a mais longa que cabe.
 *
 * A ficha já mostra o preço com a data desde 08/09/2026, e a description seguia dizendo só
 * "Veja as opções e como chegar": o resultado do Google saía sem número, contra o
 * concorrente que mostra preço e data no snippet. A frase diz de onde vem o valor ("no site
 * do estacionamento") porque este lote não reserva pela Movepark (ADR-010), e carrega a data
 * porque preço de terceiro sem data é afirmação sem lastro. Usa a linha da estadia mais curta,
 * a mesma que abre a lista na página.
 */
export function ganchoDoPrecoPesquisado(
  preco: PrecoPesquisado | null,
  google: { rating: number; count: number } | null = null,
): string[] {
  // A nota do Google abre a prova quando existe (18/12/2026): as buscas por avaliação e por
  // "é bom" somaram 313 impressões e nenhum clique na ficha do Bandeira Park, com a description
  // falando só de preço. Vem atribuída e é a mesma que a página mostra. Se a frase com a nota
  // não couber, valem as variações antigas, só de preço.
  const nota = google
    ? google.rating.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    : null;
  const avaliacoes = google ? google.count.toLocaleString("pt-BR") : null;
  const linha = preco?.linhas[0];
  if (!preco || !linha) {
    return nota ? [`Nota ${nota} no Google, em ${avaliacoes} avaliações.`] : [];
  }
  const [ano, mes, dia] = preco.researchedAt.slice(0, 10).split("-");
  const data = `${dia}/${mes}/${ano}`;
  const valor = brl.format(linha.total);
  const periodo = linha.days === 1 ? "a diária" : `em ${linha.days} diárias`;
  return [
    ...(nota
      ? [
          `Nota ${nota} no Google (${avaliacoes} avaliações). Preço pesquisado em ${data}: ${valor} ${periodo}.`,
          `Nota ${nota} no Google. ${valor} ${periodo}, pesquisado em ${data}.`,
        ]
      : []),
    `Preço no site do estacionamento, conferido em ${data}: ${valor} ${periodo}.`,
    `${valor} ${periodo} no site do estacionamento (${data}).`,
  ];
}
