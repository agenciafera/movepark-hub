import { describe, expect, it } from "vitest";
import type { MarketingChannelSummary } from "@/types/domain";
import {
  CHANNEL_LABEL,
  CHANNEL_ORDER,
  channelLabel,
  channelRows,
  deltaLabel,
  weeklyMix,
  weekLabel,
} from "./channel.logic";

function resumo(parcial: Partial<MarketingChannelSummary> = {}): MarketingChannelSummary {
  return {
    source: "all",
    from: "2026-11-01T00:00:00Z",
    to: "2026-12-01T00:00:00Z",
    compare_from: "2026-10-01T00:00:00Z",
    compare_to: "2026-11-01T00:00:00Z",
    totals: { bookings: 12, paid: 10, revenue: 1000, prev_paid: 8, prev_revenue: 800 },
    channels: [
      { channel: "mia", label: "Mia (WhatsApp e chat)", bookings: 3, paid: 2, revenue: 200, hub_paid: 2, wl_paid: 0, prev_paid: 0, prev_revenue: 0 },
      { channel: "google_ads", label: "Google Ads", bookings: 6, paid: 6, revenue: 600, hub_paid: 1, wl_paid: 5, prev_paid: 4, prev_revenue: 500 },
      { channel: "direto", label: "Direto ou sem origem", bookings: 2, paid: 2, revenue: 200, hub_paid: 2, wl_paid: 0, prev_paid: 4, prev_revenue: 300 },
      { channel: "crm", label: "CRM e automação", bookings: 1, paid: 0, revenue: 0, hub_paid: 0, wl_paid: 0, prev_paid: 0, prev_revenue: 0 },
    ],
    by_week: [
      { week: "2026-11-02", channel: "google_ads", paid: 3, revenue: 300 },
      { week: "2026-11-02", channel: "mia", paid: 1, revenue: 100 },
      { week: "2026-11-09", channel: "google_ads", paid: 3, revenue: 300 },
      { week: "2026-11-09", channel: "direto", paid: 2, revenue: 200 },
      { week: "2026-11-09", channel: "mia", paid: 1, revenue: 100 },
      { week: "2026-11-16", channel: "crm", paid: 0, revenue: 0 },
    ],
    ...parcial,
  };
}

describe("channelRows", () => {
  it("ordena por receita, calcula participação sobre a receita paga e tira canal sem venda", () => {
    const rows = channelRows(resumo());
    expect(rows.map((r) => r.channel)).toEqual(["google_ads", "mia", "direto"]);
    expect(rows[0]).toMatchObject({ share: 60, delta: 20, hubPaid: 1, wlPaid: 5 });
    expect(rows.find((r) => r.channel === "direto")?.delta).toBe(-33);
  });

  it("canal sem nada no período anterior vira 'novo', não divisão por zero", () => {
    const mia = channelRows(resumo()).find((r) => r.channel === "mia");
    expect(mia?.delta).toBeNull();
    expect(deltaLabel(mia?.delta ?? null)).toBe("novo");
  });

  it("empate de receita e vendas desempata pela ordem fixa da lista", () => {
    const rows = channelRows(
      resumo({
        totals: { bookings: 2, paid: 2, revenue: 200, prev_paid: 0, prev_revenue: 0 },
        channels: [
          { channel: "direto", label: "Direto ou sem origem", bookings: 1, paid: 1, revenue: 100, hub_paid: 1, wl_paid: 0, prev_paid: 0, prev_revenue: 0 },
          { channel: "meta_ads", label: "Meta Ads", bookings: 1, paid: 1, revenue: 100, hub_paid: 1, wl_paid: 0, prev_paid: 0, prev_revenue: 0 },
        ],
      }),
    );
    expect(rows.map((r) => r.channel)).toEqual(["meta_ads", "direto"]);
  });

  it("sem resumo, ou resumo sem as listas, lista vazia (a RPC pode voltar vazia ou mockada)", () => {
    expect(channelRows(undefined)).toEqual([]);
    expect(channelRows({} as MarketingChannelSummary)).toEqual([]);
    expect(weeklyMix({} as MarketingChannelSummary)).toEqual({ points: [], channels: [] });
  });
});

describe("rótulos", () => {
  it("prefere o rótulo da RPC e cai no da tela quando ele não vem", () => {
    expect(channelLabel("google_ads", "Google Ads (RPC)")).toBe("Google Ads (RPC)");
    expect(channelLabel("google_ads", null)).toBe("Google Ads");
    expect(channelLabel("canal_novo", "")).toBe("canal_novo");
  });

  it("toda chave da lista fechada tem rótulo", () => {
    for (const c of CHANNEL_ORDER) expect(CHANNEL_LABEL[c]).toBeTruthy();
  });

  it("deltaLabel", () => {
    expect(deltaLabel(12)).toBe("+12%");
    expect(deltaLabel(-8)).toBe("-8%");
    expect(deltaLabel(0)).toBe("=");
  });

  it("weekLabel vira dia/mês", () => {
    expect(weekLabel("2026-11-30")).toBe("30/11");
    expect(weekLabel("x")).toBe("x");
  });
});

describe("weeklyMix", () => {
  it("uma linha por semana com uma chave por canal, canais em ordem de receita", () => {
    const { points, channels } = weeklyMix(resumo());
    expect(channels).toEqual(["google_ads", "mia", "direto"]);
    expect(points).toHaveLength(2);
    expect(points[0]).toMatchObject({ week: "2026-11-02", label: "02/11", google_ads: 300, mia: 100 });
    expect(points[1]).toMatchObject({ direto: 200 });
  });

  it("semana só com receita zero não entra", () => {
    const { points } = weeklyMix(resumo());
    expect(points.some((p) => p.week === "2026-11-16")).toBe(false);
  });

  it("sem dado, vazio", () => {
    expect(weeklyMix(undefined)).toEqual({ points: [], channels: [] });
  });
});
