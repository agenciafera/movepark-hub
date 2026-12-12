import type { ProspectStatus } from "@/types/domain";
import type { ProspectListItem } from "./api";
import { PROSPECT_STAGES, prospectStatusLabel } from "./prospectStatusLabels";

/**
 * Regras do kanban de prospecção. Diferente do de Solicitações, o movimento é livre: qualquer
 * etapa vai para qualquer etapa, porque quem conduz a negociação é o vendedor.
 */

export type ProspectColumn = {
  status: ProspectStatus;
  label: string;
  prospects: ProspectListItem[];
};

/** Situação do próximo lembrete, para o selo do card. */
export type ReminderState = "atrasado" | "hoje" | "futuro";

/** Data local (aaaa-mm-dd) de um instante, no fuso de quem olha a tela. */
function localDay(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Atrasado: já passou da hora. Hoje: ainda hoje, mais tarde. Futuro: outro dia. Sem lembrete
 * aberto, null.
 */
export function reminderState(nextReminderAt: string | null, now: Date): ReminderState | null {
  if (!nextReminderAt) return null;
  const due = new Date(nextReminderAt);
  if (due.getTime() <= now.getTime()) return "atrasado";
  if (localDay(due) === localDay(now)) return "hoje";
  return "futuro";
}

/** Dias inteiros desde que o lead entrou na etapa atual. */
export function daysInStage(statusChangedAt: string, now: Date): number {
  const ms = now.getTime() - new Date(statusChangedAt).getTime();
  return Math.max(0, Math.floor(ms / 86_400_000));
}

/** Ordem dentro da coluna: lembrete vencido primeiro, depois o mais próximo, depois o resto. */
function byUrgency(a: ProspectListItem, b: ProspectListItem): number {
  const ra = a.next_reminder_at ? new Date(a.next_reminder_at).getTime() : Infinity;
  const rb = b.next_reminder_at ? new Date(b.next_reminder_at).getTime() : Infinity;
  if (ra !== rb) return ra - rb;
  return a.nome_fantasia.localeCompare(b.nome_fantasia, "pt-BR");
}

/** Uma coluna por etapa, na ordem da negociação, inclusive as vazias. */
export function groupByStage(prospects: ProspectListItem[]): ProspectColumn[] {
  return PROSPECT_STAGES.map((status) => ({
    status,
    label: prospectStatusLabel[status],
    prospects: prospects.filter((p) => p.status === status).sort(byUrgency),
  }));
}

/** Soltar na própria coluna não faz nada; em qualquer outra, move. */
export function canMoveTo(from: ProspectStatus, to: ProspectStatus): boolean {
  return from !== to;
}

/** "all": todos. "mine": do usuário logado. "none": sem responsável. Senão, o id de alguém. */
export type ResponsibleFilter = "all" | "mine" | "none" | (string & {});

export type BoardFilters = {
  responsible: ResponsibleFilter;
  /** Siglas escolhidas. Vazio = todos os aeroportos. */
  aeroportos: string[];
  status: ProspectStatus | null;
  /** Só leads com lembrete atrasado ou de hoje. */
  onlyDue: boolean;
  search: string;
};

export const EMPTY_BOARD_FILTERS: BoardFilters = {
  responsible: "all",
  aeroportos: [],
  status: null,
  onlyDue: false,
  search: "",
};

export function hasActiveFilters(f: BoardFilters): boolean {
  return (
    f.responsible !== "all" ||
    f.aeroportos.length > 0 ||
    !!f.status ||
    f.onlyDue ||
    f.search.trim() !== ""
  );
}

function normalize(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export function filterProspects(
  prospects: ProspectListItem[],
  f: BoardFilters,
  ctx: { userId: string | null; now: Date },
): ProspectListItem[] {
  const q = normalize(f.search.trim());
  const digits = f.search.replace(/\D/g, "");
  return prospects.filter((p) => {
    if (f.responsible === "mine" && p.responsible_id !== ctx.userId) return false;
    if (f.responsible === "none" && p.responsible_id) return false;
    if (
      f.responsible !== "all" &&
      f.responsible !== "mine" &&
      f.responsible !== "none" &&
      p.responsible_id !== f.responsible
    )
      return false;
    if (f.aeroportos.length > 0 && !f.aeroportos.includes(airportKey(p.aeroporto))) return false;
    if (f.status && p.status !== f.status) return false;
    if (f.onlyDue) {
      const st = reminderState(p.next_reminder_at, ctx.now);
      if (st !== "atrasado" && st !== "hoje") return false;
    }
    if (q) {
      const hay = normalize(`${p.nome_fantasia} ${p.razao_social ?? ""} ${p.socio_admin ?? ""}`);
      const cnpjHit = digits.length >= 3 && p.cnpj.replace(/\D/g, "").includes(digits);
      if (!hay.includes(q) && !cnpjHit) return false;
    }
    return true;
  });
}

/** Sigla normalizada: a importação grava maiúscula, mas o cadastro à mão pode não gravar. */
export function airportKey(code: string): string {
  return code.trim().toUpperCase();
}

/** Aeroportos presentes na lista com a quantidade de leads: o mais cheio primeiro. */
export function airportCounts(prospects: ProspectListItem[]): { code: string; count: number }[] {
  const m = new Map<string, number>();
  for (const p of prospects)
    m.set(airportKey(p.aeroporto), (m.get(airportKey(p.aeroporto)) ?? 0) + 1);
  return [...m.entries()]
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
}

/** Liga ou desliga um aeroporto no filtro. */
export function toggleAirport(selected: string[], code: string): string[] {
  const k = airportKey(code);
  return selected.includes(k) ? selected.filter((c) => c !== k) : [...selected, k];
}

/**
 * Os aeroportos que cada pessoa trabalha ficam guardados no navegador, por usuário: quem abre a
 * tela todo dia para GRU e VCP não precisa marcar de novo. Guardado só o que é sigla válida.
 */
export function airportStorageKey(userId: string | null): string {
  return `prospect-airports:${userId ?? "anon"}`;
}

export function parseStoredAirports(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return [...new Set(v.filter((x): x is string => typeof x === "string").map(airportKey))].filter(
      (c) => /^[A-Z0-9-]{2,20}$/.test(c),
    );
  } catch {
    return [];
  }
}

/** Quantos leads têm lembrete atrasado ou de hoje. */
export function dueCount(prospects: ProspectListItem[], now: Date): number {
  return prospects.filter((p) => {
    const st = reminderState(p.next_reminder_at, now);
    return st === "atrasado" || st === "hoje";
  }).length;
}

/** Nome curto de uma pessoa: nome completo ou, sem ele, o começo do e-mail. */
export function personLabel(fullName: string | null | undefined, email?: string | null): string {
  const n = fullName?.trim();
  if (n) return n;
  if (email) return email.split("@")[0];
  return "Sem nome";
}

/**
 * Datas que a pesquisa gravou no formato do banco (`2026-05-21`) viram `21/05/2026` na tela,
 * inclusive no meio de um texto ("ATIVA (desde 2026-05-21)"). O resto do texto fica como está.
 */
export function isoDatesToBR(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, "$3/$2/$1");
}

/** Dias de calendário (no fuso local) de `now` até `due`: negativo no passado. */
function calendarDaysBetween(now: Date, due: Date): number {
  const a = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const b = Date.UTC(due.getFullYear(), due.getMonth(), due.getDate());
  return Math.round((b - a) / 86_400_000);
}

/** Tom do selo de data no card: vencido em vermelho, perto (até 3 dias) em laranja, longe em cinza. */
export type DueTone = "late" | "soon" | "later";

/**
 * Selo de data do próximo lembrete no card: o dia e quanto falta, como "em 18 dias" ou "há 2
 * dias". Vencido mais cedo no mesmo dia continua "hoje", mas no tom de atrasado.
 */
export function reminderDue(
  nextReminderAt: string | null,
  now: Date,
): { tone: DueTone; relative: string } | null {
  if (!nextReminderAt) return null;
  const due = new Date(nextReminderAt);
  const days = calendarDaysBetween(now, due);
  const past = due.getTime() <= now.getTime();
  let relative: string;
  if (days === 0) relative = "hoje";
  else if (days === 1) relative = "amanhã";
  else if (days === -1) relative = "ontem";
  else if (days < 0) relative = `há ${-days} dias`;
  else relative = `em ${days} dias`;
  const tone: DueTone = past ? "late" : days <= 3 ? "soon" : "later";
  return { tone, relative };
}

/** Iniciais do responsável para o avatar do card: primeiro e último nome. */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}
