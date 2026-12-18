import { describe, expect, it } from "vitest";
import {
  REVIEW_CLAMP_CHARS,
  contextoDasAvaliacoes,
  isLongReviewText,
  isSnapshotFresh,
  pickCardBadge,
} from "./google.logic";

const NOW = new Date("2026-08-14T12:00:00Z");

describe("isSnapshotFresh", () => {
  it("aceita snapshot de 3 dias", () => {
    expect(isSnapshotFresh("2026-08-11T12:00:00Z", NOW)).toBe(true);
  });

  it("recusa snapshot de 31 dias, porque o limite de cache do Google e 30", () => {
    expect(isSnapshotFresh("2026-07-14T11:00:00Z", NOW)).toBe(false);
  });

  it("recusa snapshot de exatamente 30 dias, porque o limite de cache e estritamente menor", () => {
    expect(isSnapshotFresh("2026-07-15T12:00:00Z", NOW)).toBe(false);
  });

  it("recusa snapshot com data invalida, porque nao consegue calcular a idade", () => {
    expect(isSnapshotFresh("garbage", NOW)).toBe(false);
  });

  it("aceita snapshot com data futura porque a idade e negativa", () => {
    expect(isSnapshotFresh("2026-08-15T12:00:00Z", NOW)).toBe(true);
  });
});

describe("pickCardBadge", () => {
  it("prioriza a nota Movepark quando ela existe", () => {
    const out = pickCardBadge({ avg: 4.9, count: 12 }, { rating: 4.6, count: 312 });
    expect(out).toEqual({ source: "movepark", avg: 4.9, count: 12 });
  });

  it("usa a do Google quando nao ha avaliacao Movepark", () => {
    const out = pickCardBadge({ avg: null, count: 0 }, { rating: 4.6, count: 312 });
    expect(out).toEqual({ source: "google", avg: 4.6, count: 312 });
  });

  it("usa a do Google quando a Movepark tem media mas contagem zero", () => {
    const out = pickCardBadge({ avg: 5, count: 0 }, { rating: 4.6, count: 312 });
    expect(out).toEqual({ source: "google", avg: 4.6, count: 312 });
  });

  it("devolve null quando nenhuma das duas existe", () => {
    expect(pickCardBadge({ avg: null, count: 0 }, null)).toBeNull();
  });

  it("devolve null quando o Google tem place mas nenhuma avaliacao", () => {
    expect(pickCardBadge({ avg: null, count: 0 }, { rating: null, count: 0 })).toBeNull();
  });

  it("devolve null quando o Google tem avaliacao media mas nenhuma contagem", () => {
    expect(pickCardBadge({ avg: null, count: 0 }, { rating: 4.5, count: 0 })).toBeNull();
  });
});

describe("isLongReviewText", () => {
  it("nao recolhe avaliacao curta, que caberia inteira nas 6 linhas do card", () => {
    expect(isLongReviewText("Vaga coberta e transfer pontual.")).toBe(false);
  });

  it("recolhe avaliacao longa, que sozinha manda na altura do carrossel inteiro", () => {
    expect(isLongReviewText("a".repeat(281))).toBe(true);
  });

  it("nao recolhe no limite exato, porque o corte e estritamente maior", () => {
    expect(isLongReviewText("a".repeat(REVIEW_CLAMP_CHARS))).toBe(false);
  });

  it("ignora espaco nas pontas, que nao ocupa linha", () => {
    expect(isLongReviewText(`   ${"a".repeat(270)}   `)).toBe(false);
  });
});

describe("contextoDasAvaliacoes (trilha coerente com a nota, 18/12/2026)", () => {
  it("diz as duas médias quando o destaque contradiz a nota, como na Virapark", () => {
    const texto = contextoDasAvaliacoes(4.0, 4116, [1, 1, 1, 1, 5]);
    expect(texto).toContain("todas as 4.116 avaliações");
    expect(texto).toContain("a média destas 5 é 1,8, e a de todas é 4,0");
  });

  it("fica só na explicação quando o destaque acompanha a nota", () => {
    const texto = contextoDasAvaliacoes(4.6, 900, [5, 5, 4, 5, 4]);
    expect(texto).toContain("sem seleção nossa");
    expect(texto).not.toContain("não representam");
  });

  it("não escreve nada sem avaliação em destaque ou quando o destaque é o conjunto todo", () => {
    expect(contextoDasAvaliacoes(4.0, 100, [])).toBeNull();
    expect(contextoDasAvaliacoes(3.0, 3, [1, 3, 5])).toBeNull();
  });
});
