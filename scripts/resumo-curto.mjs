/**
 * Corte da description dos gêmeos Markdown (`generate-geo-artifacts.mjs`). Espelha o `encolher`
 * de `src/lib/seo.ts`, que corta a description do HTML: as duas têm que fechar no mesmo lugar.
 */

/** As primeiras `max` letras de um texto, fechando em palavra inteira e sem pontuação solta. */
export function resumoCurto(texto, max) {
  const limpo = String(texto ?? "")
    .replace(/[#*_`>\[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (limpo.length <= max) return limpo.replace(/[.,;:]$/, "");
  // Fim de frase primeiro, igual ao `encolher` de src/lib/seo.ts. Sem isto o gêmeo da FAQ
  // "mais barato" de GRU saiu "a partir de R$ 6,66 por dia. São R$." (02/12/2026), enquanto
  // o HTML, que já usava a regra, fechava na frase.
  const fimDeFrase = limpo.lastIndexOf(". ", max);
  if (fimDeFrase >= 40) return limpo.slice(0, fimDeFrase);
  const corte = limpo.slice(0, max);
  const espaco = corte.lastIndexOf(" ");
  return (espaco > 0 ? corte.slice(0, espaco) : corte).replace(/[.,;:]$/, "");
}
