// Leva o cliente até o campo que falta corrigir: rola e põe o foco nele.

/**
 * Rola até o campo e põe o foco nele. `block: "center"` deixa o campo no meio da tela, fora do
 * alcance do cabeçalho e da barra fixa do rodapé no mobile. Quem pediu menos movimento ao sistema
 * recebe o salto direto, sem animação.
 */
export function focusField(el: HTMLElement | null | undefined): void {
  if (!el) return;
  const semAnimacao =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (typeof el.scrollIntoView === "function") {
    el.scrollIntoView({ behavior: semAnimacao ? "auto" : "smooth", block: "center" });
  }
  el.focus({ preventScroll: true });
}
