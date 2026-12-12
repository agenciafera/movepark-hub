import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CELEBRATION_MS,
  CONFETTI_COLORS,
  PROSPECT_WON_EVENT,
  celebrateWin,
  cheerLine,
  firstName,
  isWin,
  makeConfetti,
  playAirHorn,
  primeAudio,
} from "./prospectCelebration.logic";

describe("isWin", () => {
  it("comemora só a entrada em Fechado", () => {
    expect(isWin("novo", "ganho")).toBe(true);
    expect(isWin("perdido", "ganho")).toBe(true);
    expect(isWin(null, "ganho")).toBe(true);
    expect(isWin("ganho", "ganho")).toBe(false);
    expect(isWin("ganho", "reuniao")).toBe(false);
    expect(isWin("novo", "perdido")).toBe(false);
  });
});

describe("celebrateWin", () => {
  it("avisa a janela com o nome do lead e o responsável", () => {
    const seen: unknown[] = [];
    const onWon = (e: Event) => seen.push((e as CustomEvent).detail);
    window.addEventListener(PROSPECT_WON_EVENT, onWon);
    celebrateWin("Airport Park", "Peu");
    celebrateWin("Callpark");
    window.removeEventListener(PROSPECT_WON_EVENT, onWon);
    expect(seen).toEqual([
      { name: "Airport Park", responsible: "Peu" },
      { name: "Callpark", responsible: null },
    ]);
  });
});

describe("cheerLine", () => {
  it("parabeniza o responsável pelo primeiro nome", () => {
    expect(cheerLine("Peu")).toBe("Mandou bem demais, Peu.");
    expect(cheerLine("Leonardo Henrique de Souza Silveira")).toBe("Mandou bem demais, Leonardo.");
  });
  it("quem não tem nome no perfil chega como e-mail: vale o começo dele", () => {
    expect(firstName("kallef@movepark.co")).toBe("kallef");
  });
  it("lead sem responsável fica sem nome", () => {
    expect(cheerLine(null)).toBe("Mandou bem demais!");
    expect(cheerLine("   ")).toBe("Mandou bem demais!");
  });
});

describe("makeConfetti", () => {
  it("gera as peças dentro da tela, com as cores da festa e tudo terminando antes de a festa sumir", () => {
    let seed = 1;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const pieces = makeConfetti(60, rand);
    expect(pieces).toHaveLength(60);
    for (const p of pieces) {
      expect(p.left).toBeGreaterThanOrEqual(0);
      expect(p.left).toBeLessThanOrEqual(100);
      expect(CONFETTI_COLORS).toContain(p.color);
      expect(p.delay + p.duration).toBeLessThanOrEqual(CELEBRATION_MS);
    }
  });
});

describe("buzina", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("sem Web Audio no navegador, não toca e não quebra", () => {
    vi.stubGlobal("AudioContext", undefined);
    expect(primeAudio()).toBeNull();
    expect(playAirHorn(null)).toBe(false);
  });

  it("agenda os três toques com quatro vozes cada", () => {
    const param = () => ({
      value: 0,
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    });
    const node = () => ({ connect: vi.fn() });
    const oscillators: { start: ReturnType<typeof vi.fn> }[] = [];
    const ctx = {
      currentTime: 0,
      destination: {},
      createGain: () => ({ ...node(), gain: param() }),
      createBiquadFilter: () => ({ ...node(), type: "", frequency: param() }),
      createWaveShaper: () => ({ ...node(), curve: null }),
      createOscillator: () => {
        const o = {
          ...node(),
          type: "",
          frequency: param(),
          detune: param(),
          start: vi.fn(),
          stop: vi.fn(),
        };
        oscillators.push(o);
        return o;
      },
    } as unknown as AudioContext;
    expect(playAirHorn(ctx)).toBe(true);
    expect(oscillators).toHaveLength(12);
    expect(oscillators.every((o) => o.start.mock.calls.length === 1)).toBe(true);
  });
});
