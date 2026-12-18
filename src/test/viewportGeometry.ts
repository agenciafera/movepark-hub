import { vi } from "vitest";

type Rect = { top: number; left: number; width: number; height: number };

/**
 * O happy-dom não faz layout: todo `getBoundingClientRect` devolve zeros. Para testar
 * um componente que decide posição pela geometria, este helper finge o tamanho da
 * janela e o retângulo dos elementos (o mesmo para todos, que é o que basta para a
 * âncora de um popover). Devolve a função que desfaz tudo.
 */
export function mockViewportGeometry(viewport: { width: number; height: number }, rect: Rect) {
  const original = { width: window.innerWidth, height: window.innerHeight };
  const setViewport = (v: { width: number; height: number }) => {
    Object.defineProperty(window, "innerWidth", { value: v.width, configurable: true });
    Object.defineProperty(window, "innerHeight", { value: v.height, configurable: true });
  };
  setViewport(viewport);

  const spy = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => {
    const box = {
      x: rect.left,
      y: rect.top,
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
      right: rect.left + rect.width,
      bottom: rect.top + rect.height,
    };
    return { ...box, toJSON: () => box } as DOMRect;
  });

  return () => {
    spy.mockRestore();
    setViewport(original);
  };
}
