import { describe, expect, it } from "vitest";
import type { PriceUnit } from "@/features/price-index/priceIndex.logic";
import type { ListingDetail, TerminalDistance } from "./api";
import { fatosDaUnidade, tabelaDePrecoDaUnidade, textoDoTransfer } from "./fatosDaUnidade.logic";

const NOW = new Date("2026-12-02T12:00:00Z");

function makeListing(
  o: Partial<{
    checkout_mode: "hub" | "external";
    shuttle_to_terminal_minutes: number | null;
    shuttle_frequency_minutes: number | null;
    tipos: string[];
    google: ListingDetail["google"];
  }> = {},
): ListingDetail {
  return {
    company: { name: "Aeropark Estacionamentos" },
    location: {
      checkout_mode: o.checkout_mode ?? "hub",
      shuttle_to_terminal_minutes: o.shuttle_to_terminal_minutes ?? null,
      shuttle_frequency_minutes: o.shuttle_frequency_minutes ?? null,
    },
    tipos: (o.tipos ?? ["Vaga Descoberta"]).map((name, i) => ({ code: `t${i}`, name })),
    fares: [],
    google: o.google ?? null,
  } as unknown as ListingDetail;
}

const terminal = (o: Partial<TerminalDistance>): TerminalDistance => ({
  point_name: "Terminal 2",
  point_type: "terminal",
  distance_km: 1.9,
  is_nearest: false,
  ...o,
});

const valor = (fatos: ReturnType<typeof fatosDaUnidade>, chave: string) =>
  fatos.find((f) => f.chave === chave)?.valor;

describe("fatosDaUnidade", () => {
  it("lista todos os terminais, o mais perto primeiro, e avisa que é em linha reta", () => {
    const fatos = fatosDaUnidade(makeListing(), {
      marca: "Aeropark",
      now: NOW,
      terminais: [
        terminal({ point_name: "Terminal 3", distance_km: 2.4 }),
        terminal({ point_name: "Terminal 2", distance_km: 1.9, is_nearest: true }),
        terminal({ point_name: "Terminal 1", distance_km: null }),
      ],
    });
    expect(valor(fatos, "terminais")).toBe(
      "Terminal 2 a 1,9 km e Terminal 3 a 2,4 km, em linha reta",
    );
  });

  // ADR-009: cancelamento é promessa; na unidade externa a linha diz de quem é a reserva.
  it("na unidade externa não promete cancelamento e diz quem administra a reserva", () => {
    const fatos = fatosDaUnidade(makeListing({ checkout_mode: "external" }), {
      marca: "Aeropark",
      terminais: [],
      now: NOW,
    });
    expect(valor(fatos, "reserva")).toBe("Feita e administrada por Aeropark");
    expect(fatos.map((f) => f.valor).join(" ")).not.toMatch(/cancelamento/i);
  });

  it("na unidade do Hub a reserva é pela Movepark, com o cancelamento grátis", () => {
    const fatos = fatosDaUnidade(makeListing(), { marca: "Aeropark", terminais: [], now: NOW });
    expect(valor(fatos, "reserva")).toBe(
      "Pela Movepark, com cancelamento grátis até 24h antes do check-in",
    );
  });

  it("nota do Google só com snapshot em dia", () => {
    const google = {
      place_id: "x",
      rating: 4.6,
      user_rating_count: 1234,
      maps_uri: null,
      reviews: [],
      fetched_at: "2026-11-30T00:00:00Z",
    };
    const emDia = fatosDaUnidade(makeListing({ google }), {
      marca: "Aeropark",
      terminais: [],
      now: NOW,
    });
    expect(valor(emDia, "google")).toBe("4,6 de 5 em 1.234 avaliações");

    const vencido = fatosDaUnidade(
      makeListing({ google: { ...google, fetched_at: "2025-01-01T00:00:00Z" } }),
      { marca: "Aeropark", terminais: [], now: NOW },
    );
    expect(valor(vencido, "google")).toBeUndefined();
  });

  it("junta os tipos de vaga na ordem da ficha", () => {
    const fatos = fatosDaUnidade(
      makeListing({ tipos: ["Vaga Descoberta", "Vaga Coberta", "Valet"] }),
      { marca: "Aeropark", terminais: [], now: NOW },
    );
    expect(valor(fatos, "vagas")).toBe("Vaga Descoberta, Vaga Coberta e Valet");
  });
});

describe("textoDoTransfer", () => {
  it("monta com o que a unidade informa e some sem nada", () => {
    expect(textoDoTransfer(10, 15)).toBe("Van até o terminal em 10 min, saindo a cada 15 min");
    expect(textoDoTransfer(10, null)).toBe("Van até o terminal em 10 min");
    expect(textoDoTransfer(null, 20)).toBe("Van até o terminal a cada 20 min");
    expect(textoDoTransfer(null, null)).toBeNull();
  });
});

function unidade(code: string, prices: [number, number | null][], o: Partial<PriceUnit> = {}) {
  return {
    company_slug: "aeropark",
    location_slug: "aeroporto-guarulhos",
    parking_type_code: code,
    parking_type_name: code,
    min_stay_days: null,
    price_updated_at: null,
    prices: prices.map(([days, total]) => ({ days, total, old_total: null })),
    ...o,
  } as PriceUnit;
}

describe("tabelaDePrecoDaUnidade", () => {
  it("uma coluna por tipo, na ordem da ficha, com o valor por dia", () => {
    const t = tabelaDePrecoDaUnidade(
      [
        unidade("covered", [
          [1, 49.9],
          [7, 174.3],
          [15, 360],
          [30, 690],
        ]),
        unidade(
          "uncovered",
          [
            [1, 39.9],
            [7, 132.3],
            [15, 270],
            [30, 537],
          ],
          {
            price_updated_at: "2026-12-01T10:00:00Z",
          },
        ),
      ],
      [{ code: "uncovered" }, { code: "covered" }],
    )!;
    expect(t.tipos.map((x) => x.codigo)).toEqual(["uncovered", "covered"]);
    expect(t.linhas.map((l) => l.dias)).toEqual([1, 7, 15, 30]);
    expect(t.linhas[1].celulas[0]).toMatchObject({ total: 132.3, porDia: 18.9 });
    expect(t.conferidoEm).toBe("2026-12-01T10:00:00Z");
  });

  it("abaixo da estadia mínima a linha fica e diz o mínimo; linha sem preço nem mínimo sai", () => {
    const t = tabelaDePrecoDaUnidade(
      [
        unidade(
          "uncovered",
          [
            [1, null],
            [7, 132.3],
            [15, null],
            [30, 537],
          ],
          { min_stay_days: 3 },
        ),
      ],
      [],
    )!;
    expect(t.linhas.map((l) => l.dias)).toEqual([1, 7, 30]);

    const dois = tabelaDePrecoDaUnidade(
      [
        unidade(
          "uncovered",
          [
            [1, null],
            [7, 132.3],
          ],
          { min_stay_days: 3 },
        ),
        unidade("covered", [
          [1, 49.9],
          [7, 174.3],
        ]),
      ],
      [],
    )!;
    expect(dois.linhas[0].celulas.find((c) => c.codigo === "uncovered")).toMatchObject({
      total: null,
      minimo: 3,
    });
  });

  it("sem preço nenhum não há tabela", () => {
    expect(
      tabelaDePrecoDaUnidade(
        [
          unidade("uncovered", [
            [1, null],
            [7, 0],
          ]),
        ],
        [],
      ),
    ).toBeNull();
    expect(tabelaDePrecoDaUnidade([], [])).toBeNull();
  });
});
