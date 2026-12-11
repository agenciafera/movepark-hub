import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useProspectFullscreen } from "./useProspectFullscreen";

function esc(prevented: boolean) {
  const e = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
  if (prevented) e.preventDefault();
  window.dispatchEvent(e);
}

describe("useProspectFullscreen", () => {
  it("alterna e trava a rolagem do body enquanto está em tela cheia", () => {
    const { result } = renderHook(() => useProspectFullscreen());
    expect(result.current.fullscreen).toBe(false);
    act(() => result.current.alternar());
    expect(result.current.fullscreen).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    act(() => result.current.sair());
    expect(result.current.fullscreen).toBe(false);
    expect(document.body.style.overflow).toBe("");
  });

  it("Esc sai da tela cheia", () => {
    const { result } = renderHook(() => useProspectFullscreen(true));
    act(() => esc(false));
    expect(result.current.fullscreen).toBe(false);
  });

  it("Esc que já fechou o painel do lead ou um menu não derruba a tela cheia", () => {
    const { result } = renderHook(() => useProspectFullscreen(true));
    act(() => esc(true));
    expect(result.current.fullscreen).toBe(true);
  });
});
