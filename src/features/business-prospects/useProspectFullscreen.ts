import * as React from "react";

/**
 * Tela cheia do quadro de prospecção: o quadro ocupa a janela sem o shell do Manager em volta.
 * Segue o `useFullscreen` compartilhado (sem a Fullscreen API do navegador, `Esc` sai, o body não
 * rola atrás), com uma diferença: aqui o painel do lead, a janela de vendedores e os menus de
 * filtro abrem por cima do quadro, e o `Esc` que fecha um deles não pode derrubar a tela cheia
 * junto. O Radix marca o evento com `preventDefault` quando o `Esc` fecha uma camada dele, então
 * evento já tratado é ignorado.
 */
export function useProspectFullscreen(inicial = false) {
  const [fullscreen, setFullscreen] = React.useState(inicial);

  React.useEffect(() => {
    if (!fullscreen) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) setFullscreen(false);
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [fullscreen]);

  React.useEffect(() => {
    if (!fullscreen || typeof document === "undefined") return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = anterior;
    };
  }, [fullscreen]);

  const sair = React.useCallback(() => setFullscreen(false), []);
  const alternar = React.useCallback(() => setFullscreen((v) => !v), []);

  return { fullscreen, sair, alternar };
}
