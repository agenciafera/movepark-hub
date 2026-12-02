import { describe, expect, it } from "vitest";
import type { ProspectCard } from "@/types/domain";
import type { PriceUnit } from "@/features/price-index/priceIndex.logic";
import { vizinhosDoLote } from "./vizinhosDoLote.logic";

const NOW = new Date("2026-12-02T12:00:00Z");

function unidade(over: Partial<PriceUnit>): PriceUnit {
  return {
    company_slug: "aeropark",
    company_name: "Aeropark",
    location_slug: "aeroporto-guarulhos",
    location_name: "Aeroporto de Guarulhos",
    location_public_name: "Aeropark - Estacionamento Aeroporto Guarulhos",
    public_path: "/estacionamentos/aeroporto-guarulhos/aeropark",
    parking_type_code: "uncovered",
    parking_type_name: "Vaga Descoberta",
    checkout_mode: "external",
    review_avg: null,
    review_count: 0,
    has_shuttle: true,
    shuttle_minutes: 10,
    distance_m: 1900,
    min_stay_days: null,
    price_updated_at: null,
    prices: [
      { days: 1, total: null, old_total: null },
      { days: 7, total: 132.3, old_total: null },
      { days: 30, total: 537, old_total: null },
    ],
    ...over,
  };
}

function lote(over: Partial<ProspectCard>): ProspectCard {
  return {
    id: "p1",
    name: "Airport Park (Supera Park Estacionamento Ltda)",
    slug: "airport-park",
    public_name: null,
    public_slug: "airport-park",
    public_path: "/estacionamentos/aeroporto-guarulhos/airport-park",
    address: null,
    latitude: 0,
    longitude: 0,
    google_maps_url: null,
    amenities: [],
    description: null,
    distance_km: 2.9,
    reference_name: null,
    google_place_id: null,
    google_rating: null,
    google_rating_count: 0,
    google_fetched_at: null,
    researched_daily_brl: 59.9,
    researched_weekly_brl: null,
    researched_biweekly_brl: 599,
    researched_monthly_brl: null,
    researched_at: "2026-11-26",
    ...over,
  };
}

const base = {
  destinoSlug: "aeroporto-guarulhos",
  loteAtual: "/estacionamentos/aeroporto-guarulhos/ponce-park",
  now: NOW,
};

describe("vizinhosDoLote", () => {
  it("parceiro entra uma vez, com o tipo de vaga de carro mais barato na semana", () => {
    const { comReserva } = vizinhosDoLote({
      ...base,
      prospects: [],
      unidades: [
        unidade({
          parking_type_code: "covered",
          prices: [{ days: 7, total: 174.3, old_total: null }],
        }),
        unidade({}),
        unidade({
          parking_type_code: "motorcycle",
          prices: [{ days: 7, total: 50, old_total: null }],
        }),
      ],
    });
    expect(comReserva).toHaveLength(1);
    expect(comReserva[0]).toMatchObject({
      nome: "Aeropark",
      caminho: "/estacionamentos/aeroporto-guarulhos/aeropark",
      preco: { dias: 7, total: 132.3, porDia: 18.9, conferidoEm: null },
    });
  });

  it("lote mapeado sai sem razão social, com o preço pesquisado e a data", () => {
    const { semReserva } = vizinhosDoLote({ ...base, prospects: [lote({})], unidades: [] });
    expect(semReserva[0]).toMatchObject({
      nome: "Airport Park",
      preco: { dias: 1, total: 59.9, conferidoEm: "2026-11-26" },
      distanciaM: 2900,
    });
  });

  it("a ficha não aponta para si mesma", () => {
    const { semReserva } = vizinhosDoLote({
      ...base,
      loteAtual: "/estacionamentos/aeroporto-guarulhos/airport-park",
      prospects: [lote({})],
      unidades: [],
    });
    expect(semReserva).toEqual([]);
  });

  // ADR-010: preço de terceiro sem data em dia não aparece.
  it("preço pesquisado vencido não sai, e o lote vai para depois dos que têm preço", () => {
    const { semReserva } = vizinhosDoLote({
      ...base,
      prospects: [
        lote({
          id: "a",
          name: "Velho",
          slug: "velho",
          public_path: "/x/velho",
          researched_at: "2026-07-01",
          distance_km: 0.5,
        }),
        lote({
          id: "b",
          name: "Caro",
          slug: "caro",
          public_path: "/x/caro",
          researched_daily_brl: 80,
          distance_km: 5,
        }),
      ],
      unidades: [],
    });
    expect(semReserva.map((v) => [v.nome, v.preco?.total ?? null])).toEqual([
      ["Caro", 80],
      ["Velho", null],
    ]);
  });

  it("ordena pelo valor por dia, não pelo total", () => {
    const { semReserva } = vizinhosDoLote({
      ...base,
      prospects: [
        lote({
          id: "a",
          name: "Diária",
          slug: "a",
          public_path: "/x/a",
          researched_daily_brl: 30,
          researched_biweekly_brl: null,
        }),
        lote({
          id: "b",
          name: "Semana",
          slug: "b",
          public_path: "/x/b",
          researched_daily_brl: null,
          researched_weekly_brl: 140,
        }),
      ],
      unidades: [],
    });
    expect(semReserva.map((v) => v.nome)).toEqual(["Semana", "Diária"]);
  });
});
