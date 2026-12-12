import { describe, expect, it } from "vitest";
import {
  goalDeadline,
  goalHint,
  goalProgress,
  goalSummary,
  parseGoalTarget,
} from "./prospectGoal.logic";

describe("goalProgress", () => {
  it("conta o que falta e a largura da barra, sem passar de 100%", () => {
    expect(goalProgress(3, 5)).toEqual({ met: false, missing: 2, pct: 60 });
    expect(goalProgress(5, 5)).toEqual({ met: true, missing: 0, pct: 100 });
    expect(goalProgress(8, 5)).toEqual({ met: true, missing: 0, pct: 100 });
    expect(goalProgress(0, 5)).toEqual({ met: false, missing: 5, pct: 0 });
  });
});

describe("textos", () => {
  it("resume a meta no singular e no plural", () => {
    expect(goalSummary(5, "week")).toBe("5 contatos por semana");
    expect(goalSummary(1, "day")).toBe("1 contato por dia");
    expect(goalSummary(20, "month")).toBe("20 contatos por mês");
  });

  it("prazo: a semana fecha no domingo, o mês no último dia", () => {
    // Semana de segunda 07/12 a domingo 13/12: o banco devolve o fim exclusivo, 14/12.
    expect(goalDeadline("week", "2026-12-14")).toBe("até domingo");
    expect(goalDeadline("month", "2027-01-01")).toBe("até 31/12");
    expect(goalDeadline("day", "2026-12-13")).toBe("até o fim do dia");
  });

  it("linha de baixo: o que falta e o período anterior quando ficou abaixo", () => {
    const base = { period: "week" as const, target: 5, period_end: "2026-12-14" };
    expect(goalHint({ ...base, done: 2, prev_done: 5 })).toBe("Faltam 3 contatos até domingo");
    expect(goalHint({ ...base, done: 4, prev_done: 3 })).toBe(
      "Falta 1 contato até domingo. Semana passada: 3 de 5",
    );
    expect(goalHint({ ...base, done: 6, prev_done: 0 })).toBe(
      "Meta batida! Semana passada: 0 de 5",
    );
  });

  it("meta digitada: inteiro de 1 a 1000", () => {
    expect(parseGoalTarget("5")).toBe(5);
    expect(parseGoalTarget(" 12 ")).toBe(12);
    expect(parseGoalTarget("0")).toBeNull();
    expect(parseGoalTarget("2,5")).toBeNull();
    expect(parseGoalTarget("1001")).toBeNull();
    expect(parseGoalTarget("")).toBeNull();
  });
});
