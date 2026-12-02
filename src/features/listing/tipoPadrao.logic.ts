/**
 * Qual tipo de vaga a ficha abre em evidência: o mais barato **pelo motor de preço**.
 *
 * A ordem era por `base_price`, e em toda unidade espelhada do white-label o `base_price` é 0
 * nos três tipos. O empate caía no código em ordem alfabética, "covered" antes de "uncovered",
 * e a ficha abria na vaga coberta, que é a mais cara. O número errado ia junto para o card,
 * a meta description, o `<title>` da SERP e o `AggregateOffer`: em 02/12/2026 o Aeropark
 * Guarulhos anunciava R$ 24,90 por dia (coberta, 7 diárias), o motor vendia a descoberta a
 * R$ 18,90 e um comparador mostrava a mesma unidade por R$ 17,90 no resultado do Google.
 *
 * A comparação usa uma estadia de referência só (`DIAS_REFERENCIA_TIPO`), porque cada tipo pode
 * ter estadia mínima diferente e "a partir de" de durações diferentes não se compara. Tipo sem
 * preço no motor vai para o fim e, entre eles, vale a ordem antiga (`base_price`, depois o
 * código), que também é o desempate: a página não troca de oferta entre um build e outro.
 */

/** A semana: a compra mais comum e a referência da matriz de preço do destino. */
export const DIAS_REFERENCIA_TIPO = 7;

type TipoOrdenavel = { code: string; base_price: number };

export function ordenarTiposPorPreco<T extends TipoOrdenavel>(
  tipos: T[],
  precoPorCodigo: ReadonlyMap<string, number | null>,
): T[] {
  const preco = (t: T) => {
    const p = precoPorCodigo.get(t.code);
    return p != null && Number.isFinite(p) && p > 0 ? p : null;
  };
  return [...tipos].sort((a, b) => {
    const pa = preco(a);
    const pb = preco(b);
    if (pa != null && pb != null && pa !== pb) return pa - pb;
    if (pa != null && pb == null) return -1;
    if (pa == null && pb != null) return 1;
    return a.base_price - b.base_price || a.code.localeCompare(b.code);
  });
}
