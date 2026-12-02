import { describe, expect, it } from "vitest";
import { ordenarTiposPorPreco } from "./tipoPadrao.logic";

const espelhado = [
  { code: "covered", base_price: 0 },
  { code: "uncovered", base_price: 0 },
  { code: "valet", base_price: 0 },
];

describe("ordenarTiposPorPreco", () => {
  // Regressão de 02/12/2026: com `base_price` 0 nos três tipos, a ficha do Aeropark Guarulhos
  // abria na coberta (R$ 174,30 em 7 diárias) e não na descoberta (R$ 132,30).
  it("unidade espelhada abre no tipo mais barato do motor, não no primeiro do alfabeto", () => {
    const precos = new Map([
      ["covered", 174.3],
      ["uncovered", 132.3],
      ["valet", 593.9],
    ]);
    expect(ordenarTiposPorPreco(espelhado, precos).map((t) => t.code)).toEqual([
      "uncovered",
      "covered",
      "valet",
    ]);
  });

  it("tipo sem preço no motor vai para o fim", () => {
    const precos = new Map<string, number | null>([
      ["covered", null],
      ["uncovered", 200],
      ["valet", 0],
    ]);
    expect(ordenarTiposPorPreco(espelhado, precos)[0].code).toBe("uncovered");
  });

  it("sem nenhum preço vale a ordem antiga: base_price e depois o código", () => {
    const tipos = [
      { code: "valet", base_price: 30 },
      { code: "uncovered", base_price: 20 },
      { code: "covered", base_price: 20 },
    ];
    expect(ordenarTiposPorPreco(tipos, new Map()).map((t) => t.code)).toEqual([
      "covered",
      "uncovered",
      "valet",
    ]);
  });

  it("empate de preço desempata pelo código, para o build não alternar a oferta", () => {
    const precos = new Map([
      ["uncovered", 100],
      ["covered", 100],
    ]);
    expect(ordenarTiposPorPreco(espelhado.slice(0, 2), precos)[0].code).toBe("covered");
  });
});
