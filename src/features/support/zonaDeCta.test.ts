import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { act } from "react";
import { ATRIBUTO_CTA_RESERVA, useZonaDeCta, zerarZonasDeCta } from "./zonaDeCta";

type Callback = (entries: { isIntersecting: boolean }[]) => void;

const observers: Callback[] = [];

/** Observer de mentira: guarda o callback para o teste empurrar a visibilidade. */
class FakeObserver {
  constructor(cb: Callback) {
    observers.push(cb);
  }
  observe() {}
  disconnect() {}
}

function marcado() {
  return document.documentElement.hasAttribute(ATRIBUTO_CTA_RESERVA);
}

describe("useZonaDeCta", () => {
  beforeEach(() => {
    observers.length = 0;
    zerarZonasDeCta();
    vi.stubGlobal("IntersectionObserver", FakeObserver);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    zerarZonasDeCta();
  });

  it("marca o <html> enquanto o CTA está na tela e desmarca quando sai", () => {
    const ref = { current: document.createElement("div") };
    renderHook(() => useZonaDeCta(ref));
    expect(marcado()).toBe(false);

    act(() => observers[0]([{ isIntersecting: true }]));
    expect(marcado()).toBe(true);

    act(() => observers[0]([{ isIntersecting: false }]));
    expect(marcado()).toBe(false);
  });

  it("com duas zonas, a marca só cai quando as duas saem da tela", () => {
    const a = { current: document.createElement("div") };
    const b = { current: document.createElement("div") };
    renderHook(() => useZonaDeCta(a));
    renderHook(() => useZonaDeCta(b));

    act(() => {
      observers[0]([{ isIntersecting: true }]);
      observers[1]([{ isIntersecting: true }]);
    });
    expect(marcado()).toBe(true);

    act(() => observers[0]([{ isIntersecting: false }]));
    expect(marcado()).toBe(true);

    act(() => observers[1]([{ isIntersecting: false }]));
    expect(marcado()).toBe(false);
  });

  it("ao desmontar com o CTA ainda visível, solta a marca (trocar de página não pode prender a bolinha)", () => {
    const ref = { current: document.createElement("div") };
    const { unmount } = renderHook(() => useZonaDeCta(ref));
    act(() => observers[0]([{ isIntersecting: true }]));
    expect(marcado()).toBe(true);

    unmount();
    expect(marcado()).toBe(false);
  });
});
