import type { ProspectGoalPeriod } from "./api";

/**
 * Meta de contatos da prospecção (12/12/2026). Cada pessoa tem meta de N contatos por período
 * (padrão: 5 por semana) e o quadro mostra a meta da equipe: a soma dos contatos contra a soma das
 * metas. O banco conta (um contato por lead por dia); aqui ficam os textos, o percentual e o ritmo.
 */

export const GOAL_PERIOD_OPTIONS: { value: ProspectGoalPeriod; label: string }[] = [
  { value: "day", label: "Por dia" },
  { value: "week", label: "Por semana" },
  { value: "month", label: "Por mês" },
];

const PER_PERIOD: Record<ProspectGoalPeriod, string> = {
  day: "por dia",
  week: "por semana",
  month: "por mês",
};

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export type GoalProgress = { met: boolean; missing: number; pct: number };

export function goalProgress(done: number, target: number): GoalProgress {
  const t = Math.max(1, target);
  return {
    met: done >= t,
    missing: Math.max(0, t - done),
    pct: Math.min(100, Math.round((done / t) * 100)),
  };
}

/** "5 contatos por semana", "1 contato por dia". */
export function goalSummary(target: number, period: ProspectGoalPeriod): string {
  return `${target} ${target === 1 ? "contato" : "contatos"} ${PER_PERIOD[period]}`;
}

/** Último dia do período: o banco devolve o fim exclusivo (aaaa-mm-dd). */
function lastDay(periodEnd: string): Date {
  const [y, m, d] = periodEnd.split("-").map(Number);
  return new Date(y, m - 1, d - 1);
}

/** Até quando dá para bater a meta: "até o fim do dia", "até domingo", "até 31/12". */
export function goalDeadline(period: ProspectGoalPeriod, periodEnd: string): string {
  if (period === "day") return "até o fim do dia";
  const last = lastDay(periodEnd);
  if (period === "week") return `até ${WEEKDAYS[last.getDay()]}`;
  const dd = String(last.getDate()).padStart(2, "0");
  const mm = String(last.getMonth() + 1).padStart(2, "0");
  return `até ${dd}/${mm}`;
}

/** Valida a meta digitada na tela de ajuste: inteiro de 1 a 1000. */
export function parseGoalTarget(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const n = Number(value.trim());
  return n >= 1 && n <= 1000 ? n : null;
}

const IN_PERIOD: Record<ProspectGoalPeriod, string> = {
  day: "hoje",
  week: "na semana",
  month: "no mês",
};

/** "12 de 30 contatos na semana". */
export function teamCountLabel(done: number, target: number, period: ProspectGoalPeriod): string {
  return `${done} de ${target} ${target === 1 ? "contato" : "contatos"} ${IN_PERIOD[period]}`;
}

function localDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Quanto do período já passou, de 0 a 1 (início e fim exclusivo vêm do banco, aaaa-mm-dd). */
export function periodElapsed(periodStart: string, periodEnd: string, now: Date): number {
  const start = localDate(periodStart).getTime();
  const end = localDate(periodEnd).getTime();
  if (end <= start) return 1;
  return Math.min(1, Math.max(0, (now.getTime() - start) / (end - start)));
}

export type TeamPace = {
  /** Percentual atingido (pode passar de 100). */
  pct: number;
  /** Onde a barra deveria estar agora, em %, se o time fosse no ritmo certo. */
  expectedPct: number;
  met: boolean;
  /** Dentro do ritmo: o feito alcança a parte da meta proporcional ao tempo que passou. */
  onTrack: boolean;
  missing: number;
};

export function teamPace(done: number, teamTarget: number, elapsed: number): TeamPace {
  const t = Math.max(1, teamTarget);
  return {
    pct: Math.round((done / t) * 100),
    expectedPct: Math.round(elapsed * 100),
    met: done >= t,
    onTrack: done >= Math.floor(t * elapsed),
    missing: Math.max(0, t - done),
  };
}

/** Texto ao lado da barra: "Meta batida!", "No ritmo. Faltam 18 até domingo" ou "Abaixo do ritmo. ...". */
export function teamPaceLabel(
  pace: TeamPace,
  period: ProspectGoalPeriod,
  periodEnd: string,
): string {
  if (pace.met) return "Meta batida!";
  const deadline = goalDeadline(period, periodEnd);
  return `${pace.onTrack ? "No ritmo" : "Abaixo do ritmo"}. Faltam ${pace.missing} ${deadline}`;
}
