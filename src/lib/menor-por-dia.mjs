/**
 * O menor preço POR DIA de um destino: total da faixa dividido pelas diárias, o menor entre as
 * durações que a página compara.
 *
 * Existe por causa de Guarulhos (02/12/2026). A Pare Seguro virou o menor preço da praça com o
 * pacote de 30 diárias por R$ 199,90, que dá R$ 6,66 por dia, mas toda superfície abria pela
 * diária avulsa ("a partir de R$ 15,90 a diária"), e a resposta que a IA extraía nunca chegava
 * ao número que de fato é o menor. A pergunta "qual o menor preço" pede o menor por dia, e esta
 * frase passa a abrir o resumo de preço de cada destino.
 *
 * É `.mjs` pelo mesmo motivo do `resposta-mais-barato.mjs`: a página React e o gêmeo Markdown
 * (`scripts/generate-geo-artifacts.mjs`, node puro depois do build) têm que dizer a mesma frase.
 *
 * O total vem do motor e já respeita a estadia mínima (`destination_price_index`, migration
 * 20261210180000): uma duração abaixo do mínimo chega sem preço e não entra na conta.
 */

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Igual ao `formatBRL` de `src/lib/format.ts`: mesmo `Intl`, mesmo espaço não separável. */
const brl = (v) => BRL.format(v);

/**
 * A opção de menor preço por dia. Empate fica com a primeira na ordem recebida (as páginas
 * passam as durações em ordem crescente, então o empate vai para a estadia mais curta).
 */
export function menorPorDia(opcoes) {
  let melhor = null;
  for (const o of opcoes) {
    if (o == null || o.total == null || !Number.isFinite(o.total) || !(o.days > 0)) continue;
    const perDay = o.total / o.days;
    // Comparação em centavos: 199,90/30 e 6,6633 não podem perder para um empate de arredondamento.
    if (melhor === null || Math.round(perDay * 100) < Math.round(melhor.perDay * 100)) {
      melhor = { ...o, perDay };
    }
  }
  return melhor;
}

/**
 * "Menor preço por dia no Aeroporto Guarulhos: R$ 6,66, no Pare Seguro (Vaga Descoberta), em 30
 * diárias por R$ 199,90." O `lugar` já vem com a preposição ("no Aeroporto Guarulhos").
 */
export function fraseMenorPorDia(m, lugar) {
  const onde = `no ${m.onde} (${m.vaga})`;
  const cabeca = `Menor preço por dia ${lugar}: ${brl(m.perDay)}, ${onde}`;
  return m.days === 1 ? `${cabeca}.` : `${cabeca}, em ${m.days} diárias por ${brl(m.total)}.`;
}

/** Gancho da description: "A partir de R$ 6,66 por dia em 30 diárias." */
export function ganchoPorDia(m) {
  if (m == null || !Number.isFinite(m.perDay) || m.perDay <= 0) return null;
  return m.days === 1
    ? `A partir de ${brl(m.perDay)} a diária.`
    : `A partir de ${brl(m.perDay)} por dia em ${m.days} diárias.`;
}

/**
 * Os ganchos da description a partir das durações que a página compara: o menor preço por dia,
 * seja ele a diária avulsa ou um pacote, do mais completo para o mais curto. A description tenta
 * o primeiro e cai para o segundo quando a abertura do destino é longa: em Guarulhos a frase
 * completa levava a description a 163 caracteres e o preço saía inteiro do snippet.
 *
 * É o que a description do destino e da tabela de preços usam desde 02/12/2026; antes elas
 * abriam pela diária avulsa ("A partir de R$ 16,90 a diária") e escondiam do snippet o menor
 * preço da praça (R$ 6,66 por dia em 30 diárias, em Guarulhos).
 */
export function ganchosMenorPorDia(opcoes) {
  const m = menorPorDia(opcoes);
  const longo = ganchoPorDia(m);
  if (longo == null) return [];
  if (m.days === 1) return [longo];
  return [longo, `${brl(m.perDay)} por dia em ${m.days} diárias.`];
}
