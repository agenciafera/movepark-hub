import { describe, expect, it } from "vitest";
import {
  fraseMenorPorDia,
  ganchoPorDia,
  ganchosMenorPorDia,
  menorPorDia,
} from "@/lib/menor-por-dia.mjs";
import { buildMetaDescription } from "@/lib/seo";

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

describe("ganchosMenorPorDia", () => {
  // Guarulhos em 02/12/2026: a diária avulsa mais barata é R$ 16,90 (Aerovalet), mas o menor
  // por dia é o pacote de 30 diárias da Pare Seguro, e é ele que o snippet tem que dizer.
  const gru = [
    { days: 1, total: 16.9 },
    { days: 7, total: 76.3 },
    { days: 15, total: 199.9 },
    { days: 30, total: 199.9 },
  ];

  it("vai do gancho completo para o curto, pelo menor preço por dia", () => {
    expect(ganchosMenorPorDia(gru).map(norm)).toEqual([
      "A partir de R$ 6,66 por dia em 30 diárias.",
      "R$ 6,66 por dia em 30 diárias.",
    ]);
  });

  it("quando a diária avulsa é o menor por dia, só existe a forma de diária", () => {
    expect(
      ganchosMenorPorDia([
        { days: 1, total: 10 },
        { days: 7, total: 90 },
      ]).map(norm),
    ).toEqual(["A partir de R$ 10,00 a diária."]);
    expect(ganchosMenorPorDia([{ days: 7, total: null }])).toEqual([]);
  });

  it("na description de Guarulhos, o preço fica mesmo com a abertura longa", () => {
    const abertura =
      "Estacionamento perto do Aeroporto de Guarulhos (GRU), com traslado aos Terminais 1, 2 e 3";
    const texto = buildMetaDescription({
      keyword: abertura,
      price: ganchosMenorPorDia(gru),
      cta: "reservar",
    });
    // A forma completa daria 163 caracteres; antes da lista de variações o preço sumia.
    expect(norm(texto)).toBe(
      `${abertura}. R$ 6,66 por dia em 30 diárias. Reserve online em 2 minutos.`,
    );
    expect(texto.length).toBeLessThanOrEqual(160);
  });

  it("com espaço sobrando, usa a forma completa", () => {
    const texto = buildMetaDescription({
      keyword: "Estacionamento Aeroporto Guarulhos",
      price: ganchosMenorPorDia(gru),
      cta: "comparar",
    });
    expect(norm(texto)).toBe(
      "Estacionamento Aeroporto Guarulhos. A partir de R$ 6,66 por dia em 30 diárias. Compare e reserve pela Movepark.",
    );
  });
});
