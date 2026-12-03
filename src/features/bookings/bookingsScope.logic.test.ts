import { describe, expect, it } from "vitest";
import {
  DEFAULT_PERIOD,
  resolvePeriod,
  type PeriodState,
} from "@/features/manager-filters/managerFilters.logic";
import { formatRangeLong, scopeSummary } from "./bookingsScope.logic";

// Quinta-feira, 3 de dezembro de 2026.
const NOW = new Date(2026, 11, 3, 10, 0);
const state = (p: Partial<PeriodState>): PeriodState => ({ ...DEFAULT_PERIOD, ...p });
const resolved = (p: Partial<PeriodState>) => {
  const period = state(p);
  return { period, range: resolvePeriod(period, NOW) };
};

describe("formatRangeLong", () => {
  it("um dia só sai por extenso", () => {
    expect(formatRangeLong(resolved({ preset: "today" }).range)).toBe("3 de dezembro de 2026");
  });

  it("mesmo mês repete só a ponta final por extenso", () => {
    const r = resolved({ preset: "custom", customFrom: "2026-10-01", customTo: "2026-10-05" });
    expect(formatRangeLong(r.range)).toBe("1 a 5 de outubro de 2026");
  });

  it("meses diferentes no mesmo ano nomeiam os dois meses", () => {
    expect(formatRangeLong(resolved({ preset: "last30" }).range)).toBe(
      "4 de novembro a 3 de dezembro de 2026",
    );
  });

  it("anos diferentes escrevem as duas datas inteiras", () => {
    const r = resolved({ preset: "custom", customFrom: "2025-12-28", customTo: "2026-01-02" });
    expect(formatRangeLong(r.range)).toBe("28 de dezembro de 2025 a 2 de janeiro de 2026");
  });
});

describe("scopeSummary (linha do que está na tela)", () => {
  it("lista padrão do pátio: todas as datas de check-in, com a contagem", () => {
    expect(
      scopeSummary({ total: 1240, dateField: "check_in_at", period: null, range: null }),
    ).toEqual({ count: "1.240 reservas", scope: "check-in em todas as datas" });
  });

  it("enquanto conta, a contagem fica vazia e o recorte já aparece", () => {
    const s = scopeSummary({ total: undefined, dateField: "check_in_at", period: null, range: null });
    expect(s.count).toBeNull();
    expect(s.scope).toBe("check-in em todas as datas");
  });

  it("singular com uma reserva", () => {
    expect(
      scopeSummary({ total: 1, dateField: "check_in_at", period: null, range: null }).count,
    ).toBe("1 reserva");
  });

  it("atalho mostra o nome e as datas por extenso", () => {
    const { period, range } = resolved({ preset: "today" });
    expect(scopeSummary({ total: 8, dateField: "check_in_at", period, range }).scope).toBe(
      "check-in hoje (3 de dezembro de 2026)",
    );
    expect(scopeSummary({ total: 8, dateField: "created_at", period, range }).scope).toBe(
      "feitas hoje (3 de dezembro de 2026)",
    );
  });

  it("no Manager, o padrão de 30 dias diz as datas que a planilha vai levar", () => {
    const { period, range } = resolved({ preset: "last30" });
    expect(scopeSummary({ total: 312, dateField: "created_at", period, range }).scope).toBe(
      "feitas nos últimos 30 dias (4 de novembro a 3 de dezembro de 2026)",
    );
  });

  it("personalizado é só as datas", () => {
    const { period, range } = resolved({
      preset: "custom",
      customFrom: "2026-10-01",
      customTo: "2026-10-05",
    });
    expect(scopeSummary({ total: 48, dateField: "check_in_at", period, range }).scope).toBe(
      "check-in de 1 a 5 de outubro de 2026",
    );
  });

  it("busca que atravessa o período avisa que o recorte não vale", () => {
    const { period, range } = resolved({ preset: "last30" });
    expect(
      scopeSummary({ total: 3, dateField: "created_at", period, range, searchAcrossPeriod: "ana" })
        .scope,
    ).toBe('busca por "ana", em todas as datas');
  });
});
