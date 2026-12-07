import * as React from "react";

/**
 * Largura mínima do breakpoint `tablet` do Tailwind (ver `tailwind.config`). Abaixo dela a
 * página está num celular, e é onde um painel ancorado vira tela cheia.
 */
export const TABLET_MIN_WIDTH = 744;

/**
 * `true` quando a media query bate. Começa em `false` de propósito, pra bater com o HTML do
 * SSG (onde `matchMedia` não existe) e não dar mismatch de hidratação; atualiza no efeito, no
 * cliente. Mesmo desenho do `usePrefersReducedMotion`.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}

/**
 * `true` no celular (abaixo do breakpoint `tablet`). Use pra trocar de componente, e não só
 * de classe: um Popover ancorado e um Sheet em tela cheia são elementos diferentes, e o CSS
 * sozinho não troca um pelo outro.
 */
export function useIsMobile(): boolean {
  return useMediaQuery(`(max-width: ${TABLET_MIN_WIDTH - 0.02}px)`);
}
