import { describe, expect, it } from "vitest";
import {
  NOTA_MINIMA_EM_DESTAQUE,
  REVIEW_CLAMP_CHARS,
  avaliacoesEmDestaque,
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

describe("avaliacoesEmDestaque (4 estrelas ou mais na trilha, 18/12/2026)", () => {
  const r = (rating: number, id: string) => ({ rating, id });

  it("o mínimo é 4: o corte de só 5 estrelas foi revisto por ficar artificial", () => {
    expect(NOTA_MINIMA_EM_DESTAQUE).toBe(4);
  });

  it("fica com as de nota 4 e 5, na ordem em que o Google entregou", () => {
    const todas = [r(1, "a"), r(5, "b"), r(4, "c"), r(5, "d"), r(3, "e")];
    expect(avaliacoesEmDestaque(todas).map((x) => x.id)).toEqual(["b", "c", "d"]);
  });

  it("deixa de fora as de nota 3, 2 e 1", () => {
    expect(avaliacoesEmDestaque([r(3, "a"), r(2, "b"), r(1, "c"), r(4, "d")])).toEqual([r(4, "d")]);
  });

  it("devolve as que existem quando são menos de cinco, sem completar com nota menor", () => {
    expect(avaliacoesEmDestaque([r(5, "a"), r(4, "b"), r(2, "c")])).toEqual([r(5, "a"), r(4, "b")]);
  });

  it("devolve lista vazia quando não há nenhuma de 4 ou mais, ou quando não há avaliação", () => {
    expect(avaliacoesEmDestaque([r(3, "a"), r(1, "b")])).toEqual([]);
    expect(avaliacoesEmDestaque([])).toEqual([]);
  });

  it("compara com >=: 4,9 entra, 3,9 e 0 (nota ausente no espelho) ficam de fora", () => {
    expect(avaliacoesEmDestaque([r(4.9, "a"), r(0, "b"), r(3.9, "c"), r(5, "d")])).toEqual([
      r(4.9, "a"),
      r(5, "d"),
    ]);
  });

  it("não mexe na lista recebida, que é o snapshot do loader", () => {
    const todas = [r(1, "a"), r(5, "b"), r(4, "c")];
    const copia = [...todas];
    const saida = avaliacoesEmDestaque(todas);
    expect(todas).toEqual(copia);
    expect(saida).not.toBe(todas);
  });
});

describe("contextoDasAvaliacoes (a frase diz que a trilha é um recorte)", () => {
  it("cita o total real e quantas de 4 estrelas ou mais aparecem, como na Virapark", () => {
    expect(contextoDasAvaliacoes(4116, 3)).toBe(
      "A nota é a média de todas as 4.116 avaliações. Abaixo estão só as 3 de 4 estrelas ou mais entre as que o Google destaca agora.",
    );
  });

  it("concorda no singular quando sobra uma avaliação só", () => {
    expect(contextoDasAvaliacoes(900, 1)).toBe(
      "A nota é a média de todas as 900 avaliações. Abaixo está só a de 4 estrelas ou mais entre as que o Google destaca agora.",
    );
  });

  it("não fala mais em 5 estrelas, que deixou de ser o recorte", () => {
    expect(contextoDasAvaliacoes(4116, 3)).not.toContain("5 estrelas");
    expect(contextoDasAvaliacoes(900, 1)).not.toContain("5 estrelas");
  });

  it("não promete mais que não há seleção nossa, porque agora há", () => {
    expect(contextoDasAvaliacoes(900, 5)).not.toContain("sem seleção nossa");
  });

  it("não escreve nada sem card na trilha ou quando a trilha é o conjunto todo", () => {
    expect(contextoDasAvaliacoes(100, 0)).toBeNull();
    expect(contextoDasAvaliacoes(3, 3)).toBeNull();
  });
});
