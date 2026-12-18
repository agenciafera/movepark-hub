import { describe, expect, it } from "vitest";
import { scrollDeltaToReveal } from "./revealBlock";

// Janela de 390×844: cabeçalho + contagem até 108, gaveta de resumo a partir de 772.
const tela = { topLimit: 108, bottomLimit: 772 };

describe("scrollDeltaToReveal", () => {
  it("não rola quando o bloco já está inteiro à vista, com folga", () => {
    expect(scrollDeltaToReveal({ ...tela, blockTop: 300, blockBottom: 500 })).toBe(0);
    expect(scrollDeltaToReveal({ ...tela, blockTop: 124, blockBottom: 756 })).toBe(0);
  });

  it("desce o mínimo para a base ficar 16px acima da gaveta", () => {
    // O caso medido: o botão terminava em 825 e o bloco em 841, atrás da gaveta.
    expect(scrollDeltaToReveal({ ...tela, blockTop: 660, blockBottom: 841 })).toBe(85);
  });

  it("rola também quando o bloco está à vista mas colado na gaveta, sem folga", () => {
    expect(scrollDeltaToReveal({ ...tela, blockTop: 580, blockBottom: 770 })).toBe(14);
  });

  it("sobe quando o topo está atrás do cabeçalho", () => {
    expect(scrollDeltaToReveal({ ...tela, blockTop: 40, blockBottom: 220 })).toBe(-84);
  });

  it("bloco mais alto que o espaço: vence a base, onde fica o botão", () => {
    expect(scrollDeltaToReveal({ ...tela, blockTop: 200, blockBottom: 1000 })).toBe(244);
    expect(scrollDeltaToReveal({ ...tela, blockTop: -100, blockBottom: 700 })).toBe(-56);
  });

  it("sem gaveta (desktop), o limite é a própria janela", () => {
    expect(
      scrollDeltaToReveal({ blockTop: 500, blockBottom: 700, topLimit: 108, bottomLimit: 900 }),
    ).toBe(0);
  });
});
