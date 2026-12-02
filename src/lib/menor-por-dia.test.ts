import { describe, expect, it } from "vitest";
import { fraseMenorPorDia, ganchoPorDia, menorPorDia } from "@/lib/menor-por-dia.mjs";

// O `Intl` separa "R$" do número com espaço não separável; o teste compara o texto lido.
const norm = (t: string | null) => t && t.replace(/\u00a0/g, " ");

describe("menorPorDia", () => {
  // Guarulhos em 02/12/2026, vaga descoberta. A Pare Seguro não tem 1 diária (mínimo de 2).
  const gru = [
    { days: 1, total: 16.9, onde: "Aerovalet", vaga: "Vaga Descoberta" },
    { days: 7, total: 76.3, onde: "Pare Seguro", vaga: "Vaga Descoberta" },
    { days: 15, total: 178.5, onde: "Aerovalet", vaga: "Vaga Descoberta" },
    { days: 30, total: 199.9, onde: "Pare Seguro", vaga: "Vaga Descoberta" },
  ];

  it("acha o pacote de 30 diárias da Pare Seguro como o menor por dia", () => {
    const m = menorPorDia(gru);
    expect(m?.onde).toBe("Pare Seguro");
    expect(m?.days).toBe(30);
    expect(m?.perDay).toBeCloseTo(6.663, 3);
  });

  it("ignora duração sem preço (abaixo da estadia mínima)", () => {
    const m = menorPorDia([
      { days: 1, total: null, onde: "Pare Seguro", vaga: "Vaga Descoberta" },
      { days: 7, total: 76.3, onde: "Pare Seguro", vaga: "Vaga Descoberta" },
    ]);
    expect(m?.days).toBe(7);
  });

  it("empate em centavos fica com a primeira opção (a estadia mais curta)", () => {
    const m = menorPorDia([
      { days: 7, total: 70, onde: "A", vaga: "v" },
      { days: 14, total: 140, onde: "B", vaga: "v" },
    ]);
    expect(m?.onde).toBe("A");
  });

  it("sem preço nenhum devolve null", () => {
    expect(menorPorDia([{ days: 1, total: null, onde: "A", vaga: "v" }])).toBeNull();
    expect(menorPorDia([])).toBeNull();
  });
});

describe("frase e gancho", () => {
  const m = menorPorDia([
    { days: 30, total: 199.9, onde: "Pare Seguro", vaga: "Vaga Descoberta" },
  ])!;

  it("escreve quem, a vaga, a duração e o total", () => {
    expect(norm(fraseMenorPorDia(m, "em Guarulhos"))).toBe(
      "Menor preço por dia em Guarulhos: R$ 6,66, no Pare Seguro (Vaga Descoberta), em 30 diárias por R$ 199,90.",
    );
  });

  it("o gancho da description carrega a condição da duração", () => {
    expect(norm(ganchoPorDia(m))).toBe("A partir de R$ 6,66 por dia em 30 diárias.");
    expect(norm(ganchoPorDia({ perDay: 16.9, days: 1 }))).toBe("A partir de R$ 16,90 a diária.");
    expect(ganchoPorDia(null)).toBeNull();
  });
});
