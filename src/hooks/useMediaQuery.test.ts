import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useIsMobile, useMediaQuery } from "./useMediaQuery";

type Listener = () => void;

/** matchMedia falso: devolve o `matches` pedido e deixa disparar `change` na mão. */
function instalarMatchMedia(matches: boolean) {
  const listeners = new Set<Listener>();
  const mq = {
    matches,
    media: "",
    addEventListener: (_: string, l: Listener) => listeners.add(l),
    removeEventListener: (_: string, l: Listener) => listeners.delete(l),
  };
  const spy = vi.fn(() => mq);
  Object.defineProperty(window, "matchMedia", { value: spy, configurable: true, writable: true });
  return {
    spy,
    mudar(para: boolean) {
      mq.matches = para;
      listeners.forEach((l) => l());
    },
  };
}

const original = window.matchMedia;
afterEach(() => {
  Object.defineProperty(window, "matchMedia", { value: original, configurable: true, writable: true });
});

describe("useMediaQuery", () => {
  it("começa em false (igual ao HTML do SSG) e assume o valor da query no efeito", () => {
    instalarMatchMedia(true);
    const { result } = renderHook(() => useMediaQuery("(max-width: 743px)"));
    expect(result.current).toBe(true);
  });

  it("acompanha a mudança da media query", () => {
    const mm = instalarMatchMedia(false);
    const { result } = renderHook(() => useMediaQuery("(max-width: 743px)"));
    expect(result.current).toBe(false);
    act(() => mm.mudar(true));
    expect(result.current).toBe(true);
  });

  it("useIsMobile consulta a largura logo abaixo do breakpoint tablet (744px)", () => {
    const mm = instalarMatchMedia(true);
    renderHook(() => useIsMobile());
    expect(mm.spy).toHaveBeenCalledWith("(max-width: 743.98px)");
  });
});
