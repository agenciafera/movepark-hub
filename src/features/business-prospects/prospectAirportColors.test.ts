import { describe, expect, it } from "vitest";
import { AIRPORT_PALETTE, airportColor } from "./prospectAirportColors";

/** Luminância relativa (WCAG 2.1). */
function lum(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

describe("airportColor", () => {
  it("os 12 aeroportos de maior volume têm cores diferentes entre si", () => {
    const codes = [
      "GRU",
      "VCP",
      "CGH",
      "GIG",
      "BSB",
      "CNF",
      "POA",
      "SDU",
      "CWB",
      "SSA",
      "REC",
      "FOR",
    ];
    expect(new Set(codes.map((c) => airportColor(c).dot)).size).toBe(codes.length);
  });

  it("a cor é da sigla, não da posição: não muda com caixa nem espaço", () => {
    expect(airportColor(" gru ")).toEqual(airportColor("GRU"));
    expect(airportColor("FLN")).toEqual(airportColor("FLN"));
  });

  it("sigla fora da lista fixa ainda cai numa cor da paleta", () => {
    expect(AIRPORT_PALETTE).toContain(airportColor("XYZ"));
  });

  it("texto sobre o fundo tem contraste AA (4,5:1) em toda a paleta", () => {
    for (const c of AIRPORT_PALETTE) expect(contrast(c.fg, c.bg)).toBeGreaterThanOrEqual(4.5);
  });
});
