/**
 * Texto da linha "o que está na tela" da lista de reservas (03/12/2026). O operador abria a
 * lista, clicava em Exportar e não tinha como saber de que período era aquela planilha, nem
 * quantas reservas iam nela. A linha diz as duas coisas, inclusive na lista padrão, em que o
 * recorte é "todas as datas".
 */
import { format, isSameDay, isSameMonth, isSameYear, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import type {
  PeriodPreset,
  PeriodState,
  Range,
} from "@/features/manager-filters/managerFilters.logic";

export type ScopeInput = {
  /** Total do recorte, pelo servidor. `undefined` enquanto carrega. */
  total: number | undefined;
  /** Qual data o período recorta: a chegada no pátio ou a compra. */
  dateField: "check_in_at" | "created_at";
  /** Período aplicado; `null` é todas as datas. */
  period: PeriodState | null;
  /** O período resolvido (`from` inclusivo, `to` exclusivo); `null` com `period` nulo. */
  range: Range | null;
  /** Termo buscado, quando a busca atravessa o período (Manager). */
  searchAcrossPeriod?: string;
};

export type ScopeSummary = {
  /** "48 reservas", "1 reserva" ou null enquanto conta. */
  count: string | null;
  /** O recorte em palavras: "check-in de 1 a 5 de outubro de 2026". */
  scope: string;
};

const fmt = (n: number) => n.toLocaleString("pt-BR");

/** Intervalo por extenso, com a ponta final como dia inclusivo (o que a pessoa escolheu). */
export function formatRangeLong(range: Range): string {
  const start = range.from;
  const end = subDays(range.to, 1);
  const full = (d: Date) => format(d, "d 'de' MMMM 'de' yyyy", { locale: ptBR });
  if (isSameDay(start, end)) return full(start);
  if (isSameMonth(start, end) && isSameYear(start, end)) {
    return `${format(start, "d")} a ${full(end)}`;
  }
  if (isSameYear(start, end)) {
    return `${format(start, "d 'de' MMMM", { locale: ptBR })} a ${full(end)}`;
  }
  return `${full(start)} a ${full(end)}`;
}

/** O atalho em frase: "check-in hoje", "feitas nos últimos 30 dias". */
const PRESET_PHRASE: Record<Exclude<PeriodPreset, "custom">, string> = {
  today: "hoje",
  yesterday: "ontem",
  thisWeek: "nesta semana",
  lastWeek: "na semana passada",
  last7: "nos últimos 7 dias",
  thisMonth: "neste mês",
  lastMonth: "no mês passado",
  last30: "nos últimos 30 dias",
  last90: "nos últimos 90 dias",
  thisYear: "neste ano",
  lastYear: "no ano passado",
  tomorrow: "amanhã",
  nextWeek: "na semana que vem",
  next7: "nos próximos 7 dias",
  next14: "nos próximos 14 dias",
  next30: "nos próximos 30 dias",
  nextMonth: "no mês que vem",
  next90: "nos próximos 90 dias",
};

export function scopeSummary(input: ScopeInput): ScopeSummary {
  const count =
    input.total === undefined
      ? null
      : `${fmt(input.total)} ${input.total === 1 ? "reserva" : "reservas"}`;

  const term = input.searchAcrossPeriod?.trim();
  if (term) return { count, scope: `busca por "${term}", em todas as datas` };

  const noun = input.dateField === "check_in_at" ? "check-in" : "feitas";
  if (!input.period || !input.range) return { count, scope: `${noun} em todas as datas` };

  const datas = formatRangeLong(input.range);
  if (input.period.preset === "custom") return { count, scope: `${noun} de ${datas}` };
  return { count, scope: `${noun} ${PRESET_PHRASE[input.period.preset]} (${datas})` };
}
