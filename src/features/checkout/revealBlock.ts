// Traz um bloco inteiro para a área útil da tela: abaixo do cabeçalho e da contagem regressiva
// presos no topo, acima da gaveta de resumo presa no rodapé do mobile. Só rola, não mexe no foco
// (foco em botão não abre teclado, mas tiraria o leitor de tela do aviso que acabou de ser lido).

/** Marca, no DOM, o que fica preso no topo ou no rodapé do checkout e cobre o conteúdo. */
export const ATRIBUTO_FIXO = "data-checkout-fixo";

/** Respiro entre o bloco e o que está preso na tela. */
export const FOLGA_PX = 16;

export type MedidasDoBloco = {
  /** Topo e base do bloco, em coordenadas da janela. */
  blockTop: number;
  blockBottom: number;
  /** Base do que está preso no topo (0 quando não há nada). */
  topLimit: number;
  /** Topo do que está preso no rodapé (a altura da janela quando não há nada). */
  bottomLimit: number;
  gap?: number;
};

/**
 * Quanto rolar (positivo desce a página) para o bloco caber inteiro entre os dois limites, com a
 * folga. Zero quando ele já está à vista. Rola sempre o mínimo. Se o bloco é mais alto que o
 * espaço, vence a base dele, que é onde fica o botão.
 */
export function scrollDeltaToReveal({
  blockTop,
  blockBottom,
  topLimit,
  bottomLimit,
  gap = FOLGA_PX,
}: MedidasDoBloco): number {
  const topo = topLimit + gap;
  const base = bottomLimit - gap;
  if (blockTop >= topo && blockBottom <= base) return 0;
  const cabe = blockBottom - blockTop <= base - topo;
  if (!cabe || blockBottom > base) return Math.ceil(blockBottom - base);
  return Math.floor(blockTop - topo);
}

function visiveis(lado: "topo" | "rodape"): DOMRect[] {
  return Array.from(document.querySelectorAll(`[${ATRIBUTO_FIXO}="${lado}"]`))
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.height > 0); // `display: none` (a gaveta no desktop) mede zero
}

/** Rola a página, se preciso, até o bloco inteiro ficar à vista. Devolve o quanto rolou. */
export function revealBlock(el: HTMLElement | null | undefined): number {
  if (!el || typeof window === "undefined") return 0;
  const bloco = el.getBoundingClientRect();
  if (bloco.height <= 0) return 0; // fora do layout: não há o que mostrar
  const altura = window.innerHeight;
  // O teto de meia tela protege contra um elemento marcado que ainda não esteja preso no topo.
  const topLimit = Math.min(Math.max(0, ...visiveis("topo").map((r) => r.bottom)), altura / 2);
  const bottomLimit = Math.max(
    Math.min(altura, ...visiveis("rodape").map((r) => r.top)),
    altura / 2,
  );
  const delta = scrollDeltaToReveal({
    blockTop: bloco.top,
    blockBottom: bloco.bottom,
    topLimit,
    bottomLimit,
  });
  if (delta === 0) return 0;
  const semAnimacao =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollBy({ top: delta, behavior: semAnimacao ? "auto" : "smooth" });
  return delta;
}
