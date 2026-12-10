import { describe, expect, it } from "vitest";
import { fatiarPagina, filtrarPorBusca, normalizarBusca, ultimaPagina } from "./paged-list";

const itens = ["Coberto - GRU", "Descoberto - São Paulo", "Valet Viracopos"];

describe("paged-list", () => {
  it("a busca ignora acento e caixa", () => {
    expect(normalizarBusca("  SÃO Paulo ")).toBe("sao paulo");
    expect(filtrarPorBusca(itens, "sao paulo", (s) => s)).toEqual(["Descoberto - São Paulo"]);
  });

  it("cada termo precisa aparecer, em qualquer ordem", () => {
    expect(filtrarPorBusca(itens, "gru coberto", (s) => s)).toEqual(["Coberto - GRU"]);
    expect(filtrarPorBusca(itens, "gru valet", (s) => s)).toEqual([]);
  });

  it("busca vazia devolve a lista inteira, a mesma referência", () => {
    expect(filtrarPorBusca(itens, "   ", (s) => s)).toBe(itens);
  });

  it("fatia a página e segura a página que passou do fim na última", () => {
    const n = Array.from({ length: 53 }, (_, i) => i);
    expect(fatiarPagina(n, 0, 25).rows).toHaveLength(25);
    expect(fatiarPagina(n, 2, 25)).toEqual({ rows: [50, 51, 52], page: 2 });
    expect(fatiarPagina(n, 9, 25)).toEqual({ rows: [50, 51, 52], page: 2 });
    expect(fatiarPagina([], 3, 25)).toEqual({ rows: [], page: 0 });
  });

  it("última página", () => {
    expect(ultimaPagina(0, 25)).toBe(0);
    expect(ultimaPagina(25, 25)).toBe(0);
    expect(ultimaPagina(26, 25)).toBe(1);
  });
});
