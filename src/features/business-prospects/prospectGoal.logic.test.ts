import { describe, expect, it } from "vitest";
import {
  goalDeadline,
  goalProgress,
  goalSummary,
  parseGoalTarget,
  periodElapsed,
  teamCountLabel,
  teamPace,
  teamPaceLabel,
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

  it("meta digitada: inteiro de 1 a 1000", () => {
    expect(parseGoalTarget("5")).toBe(5);
    expect(parseGoalTarget(" 12 ")).toBe(12);
    expect(parseGoalTarget("0")).toBeNull();
    expect(parseGoalTarget("2,5")).toBeNull();
    expect(parseGoalTarget("1001")).toBeNull();
    expect(parseGoalTarget("")).toBeNull();
  });
});

describe("meta da equipe", () => {
  it("conta o time no período", () => {
    expect(teamCountLabel(12, 30, "week")).toBe("12 de 30 contatos na semana");
    expect(teamCountLabel(0, 1, "day")).toBe("0 de 1 contato hoje");
  });

  it("quanto da semana já passou, em horário local", () => {
    // Semana de segunda 07/12 a domingo 13/12; quinta 10/12 ao meio-dia = 3,5 de 7 dias.
    expect(periodElapsed("2026-12-07", "2026-12-14", new Date(2026, 11, 10, 12))).toBe(0.5);
    expect(periodElapsed("2026-12-07", "2026-12-14", new Date(2026, 11, 1))).toBe(0);
    expect(periodElapsed("2026-12-07", "2026-12-14", new Date(2026, 11, 20))).toBe(1);
  });

  it("no ritmo quando o feito alcança a parte proporcional ao tempo", () => {
    expect(teamPace(15, 30, 0.5)).toMatchObject({
      pct: 50,
      expectedPct: 50,
      onTrack: true,
      met: false,
    });
    expect(teamPace(10, 30, 0.5)).toMatchObject({ pct: 33, onTrack: false, missing: 20 });
    expect(teamPace(0, 30, 0.01)).toMatchObject({ onTrack: true });
    expect(teamPace(40, 30, 0.5)).toMatchObject({ pct: 133, met: true, missing: 0 });
  });

  it("texto ao lado da barra", () => {
    const end = "2026-12-14";
    expect(teamPaceLabel(teamPace(10, 30, 0.5), "week", end)).toBe(
      "Abaixo do ritmo. Faltam 20 até domingo",
    );
    expect(teamPaceLabel(teamPace(15, 30, 0.5), "week", end)).toBe(
      "No ritmo. Faltam 15 até domingo",
    );
    expect(teamPaceLabel(teamPace(30, 30, 0.5), "week", end)).toBe("Meta batida!");
  });
});
