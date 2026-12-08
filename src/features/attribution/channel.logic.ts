// Canal de aquisição na tela (docs/specs/canais-de-aquisicao.md).
//
// A classificação é do banco (`marketing_channel`): aqui só a ordem fixa da lista, o rótulo de
// reserva (quando a RPC não mandar) e as contas de apresentação: participação, variação sobre o
// período anterior e a mistura semanal em 100%. Canal desconhecido aparece como veio, no fim.

import type { MarketingChannelKey, MarketingChannelSummary } from "@/types/domain";

/** A lista fechada, na ordem em que a tela a apresenta quando os valores empatam. */
export const CHANNEL_ORDER: MarketingChannelKey[] = [
  "google_ads",
  "busca_organica",
  "meta_ads",
  "social_organico",
  "ia",
  "site_parceiro",
  "site_movepark",
  "mia",
  "crm",
  "direto",
  "outro",
];

/** Rótulo de reserva: a RPC manda o dela (`marketing_channel_label`), e os dois têm que bater. */
export const CHANNEL_LABEL: Record<MarketingChannelKey, string> = {
  google_ads: "Google Ads",
  busca_organica: "Busca orgânica",
  meta_ads: "Meta Ads",
  social_organico: "Redes sociais",
  ia: "Assistentes de IA",
  site_parceiro: "Site do estacionamento",
  site_movepark: "Site Movepark",
  mia: "Mia (WhatsApp e chat)",
  crm: "CRM e automação",
  direto: "Direto ou sem origem",
  outro: "Outro",
};

export function channelLabel(channel: string, fromRpc?: string | null): string {
  if (fromRpc && fromRpc.trim()) return fromRpc;
  return (CHANNEL_LABEL as Record<string, string>)[channel] ?? channel;
}

export function isKnownChannel(channel: string): channel is MarketingChannelKey {
  return (CHANNEL_ORDER as string[]).includes(channel);
}

export type ChannelRowView = {
  channel: string;
  label: string;
  paid: number;
  revenue: number;
  /** Participação na receita paga do período, em % inteiro. */
  share: number;
  /** Variação da receita sobre o período anterior, em % inteiro; null quando não havia nada antes. */
  delta: number | null;
  prevRevenue: number;
  hubPaid: number;
  wlPaid: number;
};

/** Linhas do card: por receita, desc; canal sem venda paga no período sai da lista. */
export function channelRows(summary: MarketingChannelSummary | undefined): ChannelRowView[] {
  if (!summary) return [];
  const total = Number(summary.totals?.revenue ?? 0);
  return (summary.channels ?? [])
    .filter((c) => Number(c.paid) > 0 || Number(c.revenue) > 0)
    .map((c) => {
      const revenue = Number(c.revenue ?? 0);
      const prev = Number(c.prev_revenue ?? 0);
      return {
        channel: c.channel,
        label: channelLabel(c.channel, c.label),
        paid: Number(c.paid ?? 0),
        revenue,
        share: total > 0 ? Math.round((revenue / total) * 100) : 0,
        delta: prev > 0 ? Math.round(((revenue - prev) / prev) * 100) : null,
        prevRevenue: prev,
        hubPaid: Number(c.hub_paid ?? 0),
        wlPaid: Number(c.wl_paid ?? 0),
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.paid - a.paid || ordem(a.channel) - ordem(b.channel));
}

function ordem(channel: string): number {
  const i = (CHANNEL_ORDER as string[]).indexOf(channel);
  return i === -1 ? CHANNEL_ORDER.length : i;
}

/** Texto curto da variação: "+12%", "-8%", "novo" (nada antes) ou "=" (igual). */
export function deltaLabel(delta: number | null): string {
  if (delta === null) return "novo";
  if (delta === 0) return "=";
  return `${delta > 0 ? "+" : ""}${delta}%`;
}

export type WeeklyMixPoint = { week: string; label: string } & Record<string, number | string>;

/**
 * Série semanal para as barras empilhadas em 100%: uma linha por semana, uma chave por canal com
 * a receita paga. `channels` vem em ordem de receita total, para a legenda e a ordem das pilhas
 * seguirem a lista ao lado. Semanas sem venda não aparecem (o eixo é das semanas com dado).
 */
export function weeklyMix(summary: MarketingChannelSummary | undefined): {
  points: WeeklyMixPoint[];
  channels: string[];
} {
  if (!summary || !summary.by_week?.length) return { points: [], channels: [] };
  const totalPorCanal = new Map<string, number>();
  const porSemana = new Map<string, WeeklyMixPoint>();
  for (const w of summary.by_week) {
    const revenue = Number(w.revenue ?? 0);
    if (revenue <= 0) continue;
    totalPorCanal.set(w.channel, (totalPorCanal.get(w.channel) ?? 0) + revenue);
    const ponto = porSemana.get(w.week) ?? { week: w.week, label: weekLabel(w.week) };
    ponto[w.channel] = Number(ponto[w.channel] ?? 0) + revenue;
    porSemana.set(w.week, ponto);
  }
  const channels = [...totalPorCanal.entries()]
    .sort((a, b) => b[1] - a[1] || ordem(a[0]) - ordem(b[0]))
    .map(([c]) => c);
  const points = [...porSemana.values()].sort((a, b) => a.week.localeCompare(b.week));
  return { points, channels };
}

/** "2026-11-30" vira "30/11". */
export function weekLabel(isoDate: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  return m ? `${m[3]}/${m[2]}` : isoDate;
}
