import type { ProspectGoalPeriod } from "./api";

/**
 * Meta de contatos da prospecção (12/12/2026). Cada vendedor tem que fazer N contatos por
 * período (padrão: 5 por semana). O banco conta (um contato por lead por dia) e devolve o
 * progresso; aqui ficam só os textos e a conta da barra.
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

const PREVIOUS: Record<ProspectGoalPeriod, string> = {
  day: "Ontem",
  week: "Semana passada",
  month: "Mês passado",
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

/** Linha de baixo da barra: o que falta (ou a meta batida) e o período anterior, se ficou abaixo. */
export function goalHint(row: {
  period: ProspectGoalPeriod;
  target: number;
  done: number;
  period_end: string;
  prev_done: number;
}): string {
  const { met, missing } = goalProgress(row.done, row.target);
  const now = met
    ? "Meta batida!"
    : `${missing === 1 ? "Falta 1 contato" : `Faltam ${missing} contatos`} ${goalDeadline(
        row.period,
        row.period_end,
      )}`;
  if (row.prev_done >= row.target) return now;
  // "Meta batida!" já fecha a frase; o resto ganha ponto.
  return `${now}${met ? "" : "."} ${PREVIOUS[row.period]}: ${row.prev_done} de ${row.target}`;
}

/** Valida a meta digitada na tela de ajuste: inteiro de 1 a 1000. */
export function parseGoalTarget(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null;
  const n = Number(value.trim());
  return n >= 1 && n <= 1000 ? n : null;
}
