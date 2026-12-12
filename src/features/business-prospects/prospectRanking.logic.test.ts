import { describe, expect, it } from "vitest";
import type { ProspectRankingRow } from "./api";
import { barWidth, countLabel, rankRows } from "./prospectRanking.logic";

const row = (id: string, sold: number, contacted: number): ProspectRankingRow => ({
  user_id: id,
  full_name: id,
  email: `${id}@exemplo.com`,
  avatar_url: null,
  sold,
  contacted,
});

describe("rankRows", () => {
  it("empate em vendas e contatos divide o lugar, e o seguinte pula", () => {
    const r = rankRows([row("a", 3, 9), row("b", 1, 4), row("c", 1, 4), row("d", 0, 2)]);
    expect(r.map((x) => x.place)).toEqual([1, 2, 2, 4]);
  });

  it("quem não fez nada no período fica sem colocação", () => {
    const r = rankRows([row("a", 0, 1), row("b", 0, 0)]);
    expect(r.map((x) => x.place)).toEqual([1, 0]);
  });
});

describe("barWidth", () => {
  it("é proporcional ao maior da lista, com mínimo visível e zero vazio", () => {
    expect(barWidth(5, 10)).toBe(50);
    expect(barWidth(10, 10)).toBe(100);
    expect(barWidth(1, 100)).toBe(6);
    expect(barWidth(0, 10)).toBe(0);
    expect(barWidth(0, 0)).toBe(0);
  });
});

it("countLabel acerta singular e plural", () => {
  expect(countLabel(1, "vendido", "vendidos")).toBe("1 vendido");
  expect(countLabel(0, "vendido", "vendidos")).toBe("0 vendidos");
});
