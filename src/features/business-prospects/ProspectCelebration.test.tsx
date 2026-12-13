import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { ProspectCelebration } from "./ProspectCelebration";
import { CELEBRATION_MS, celebrateWin } from "./prospectCelebration.logic";
import { CAR_DELAY_MS, CAR_DRIVE_MS } from "./ProspectCelebrationCar";

const horn = vi.hoisted(() => vi.fn(() => true));
vi.mock("./prospectCelebration.logic", async (orig) => ({
  ...(await orig<typeof import("./prospectCelebration.logic")>()),
  playAirHorn: horn,
}));

function setReducedMotion(on: boolean) {
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: on }) as unknown as typeof window.matchMedia;
}

describe("ProspectCelebration", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    horn.mockClear();
    setReducedMotion(false);
  });
  afterEach(() => vi.useRealTimers());

  it("na venda toca a buzina, mostra o selo sem o nome do estacionamento, o confete e o carrinho, e some sozinha", () => {
    render(<ProspectCelebration />);
    expect(screen.queryByTestId("prospect-celebration")).toBeNull();
    act(() => celebrateWin("Airport Park", "Pedro Henrique"));
    const party = screen.getByTestId("prospect-celebration");
    expect(horn).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Venda Fechada!")).toBeTruthy();
    expect(screen.getByText("Mandou bem demais, Pedro.")).toBeTruthy();
    expect(screen.queryByText("Airport Park")).toBeNull();
    expect(party.querySelectorAll("span[aria-hidden]").length).toBeGreaterThan(50);
    expect(party.className).toContain("pointer-events-none");
    expect(screen.getByTestId("prospect-celebration-car")).toBeTruthy();
    act(() => vi.advanceTimersByTime(CELEBRATION_MS + 10));
    expect(screen.queryByTestId("prospect-celebration")).toBeNull();
  });

  it("com reduzir movimento ligado, o confete não cai: fica o selo e a buzina", () => {
    setReducedMotion(true);
    render(<ProspectCelebration />);
    act(() => celebrateWin("Callpark"));
    const party = screen.getByTestId("prospect-celebration");
    expect(horn).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Callpark")).toBeNull();
    expect(screen.getByText("Mandou bem demais!")).toBeTruthy();
    expect(party.querySelectorAll("span[aria-hidden]").length).toBe(0);
    expect(screen.queryByTestId("prospect-celebration-car")).toBeNull();
  });

  it("o carrinho termina de atravessar antes de a festa sumir", () => {
    expect(CAR_DELAY_MS + CAR_DRIVE_MS).toBeLessThan(CELEBRATION_MS);
  });
});
