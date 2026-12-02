import { describe, expect, it } from "vitest";
import { resumoCurto } from "./resumo-curto.mjs";

describe("resumoCurto", () => {
  it("texto que cabe sai inteiro, sem a pontuação final", () => {
    expect(resumoCurto("É a Pare Seguro.", 80)).toBe("É a Pare Seguro");
  });

  it("prefere fechar no fim de frase (regressão da FAQ de GRU, 02/12/2026)", () => {
    const answer =
      "É a Pare Seguro, a partir de R$ 6,66 por dia. São R$ 199,90 por 30 diárias e R$ 76,30 por 7.";
    // Antes saía "É a Pare Seguro, a partir de R$ 6,66 por dia. São R$".
    expect(resumoCurto(answer, 52)).toBe("É a Pare Seguro, a partir de R$ 6,66 por dia");
  });

  it("sem fim de frase longo o bastante, corta em palavra inteira", () => {
    expect(resumoCurto("Estacionamento perto do Aeroporto de Guarulhos com traslado", 40)).toBe(
      "Estacionamento perto do Aeroporto de",
    );
  });
});
