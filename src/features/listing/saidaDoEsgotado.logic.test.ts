import { describe, expect, it } from "vitest";
import type { SearchResultItem } from "@/features/search/useSearchResults";
import {
  MAX_ALTERNATIVAS,
  filtrosDasAlternativas,
  paramsDaSaida,
  selecionarAlternativas,
  urlDaBuscaDoDestino,
} from "./saidaDoEsgotado.logic";

const from = new Date("2027-05-10T22:00:00.000Z");
const to = new Date("2027-05-15T08:00:00.000Z"); // 5 diárias

function item(over: {
  id: string;
  path?: string | null;
  soldOut?: boolean;
  total?: number;
  vaga?: string;
  minStay?: number | null;
  publicName?: string | null;
}): SearchResultItem {
  return {
    id: `lpt-${over.id}-${over.vaga ?? "covered"}`,
    operator: { slug: `op-${over.id}`, name: `Operador ${over.id}` },
    location: {
      id: over.id,
      slug: `loc-${over.id}`,
      public_path: over.path === undefined ? `/estacionamentos/aeroporto-x/${over.id}` : over.path,
      public_name: over.publicName ?? null,
      name: `Unidade ${over.id}`,
      address: null,
      latitude: null,
      longitude: null,
      distance_km: 2.5,
      nearest_terminal: null,
      review_avg: null,
      review_count: 0,
      google_rating: null,
      google_rating_count: 0,
      cover_image: null,
      high_demand_today: false,
    },
    parking_type: { code: over.vaga ?? "covered", name: over.vaga ?? "Coberta" },
    capacity: 10,
    availability: {
      remaining: 5,
      sold_out: over.soldOut ?? false,
      near_capacity: false,
      near_capacity_message: null,
    },
    price: {
      total: over.total ?? 100,
      old_price: null,
      per_day: (over.total ?? 100) / 5,
      days: 5,
      showcase: false,
    },
    min_stay_days: over.minStay ?? null,
    amenities: [],
  };
}

const args = { selfLocationId: "eu", destCode: "GRU", search: "", from, to };

describe("filtrosDasAlternativas", () => {
  it("só monta a busca com período esgotado, datas válidas e código de destino", () => {
    expect(filtrosDasAlternativas({ esgotado: false, destCode: "GRU", from, to })).toBeNull();
    expect(filtrosDasAlternativas({ esgotado: true, destCode: null, from, to })).toBeNull();
    expect(filtrosDasAlternativas({ esgotado: true, destCode: "GRU", from, to: null })).toBeNull();
    expect(filtrosDasAlternativas({ esgotado: true, destCode: "GRU", from: to, to: from })).toBeNull();
  });

  it("usa o destino e o período escolhido, na ordem padrão da busca", () => {
    expect(filtrosDasAlternativas({ esgotado: true, destCode: "GRU", from, to })).toEqual({
      dest: "GRU",
      from: from.toISOString(),
      to: to.toISOString(),
      vehicle: "car",
      sort: "price_asc",
      limit: 50,
    });
  });
});

describe("paramsDaSaida e urlDaBuscaDoDestino", () => {
  it("leva destino, datas com horário, origem e cupom; deixa o resto da URL para trás", () => {
    const p = paramsDaSaida({
      search: "?vaga=covered&src=bot&cupom=VOLTA10&utm_source=x&from=velho",
      destCode: "GRU",
      from,
      to,
    });
    expect(p.get("dest")).toBe("GRU");
    expect(p.get("from")).toBe("2027-05-10T22:00:00.000Z");
    expect(p.get("to")).toBe("2027-05-15T08:00:00.000Z");
    expect(p.get("src")).toBe("bot");
    expect(p.get("cupom")).toBe("VOLTA10");
    expect(p.has("vaga")).toBe(false);
    expect(p.has("utm_source")).toBe(false);
  });

  it("com código, vai para a busca do destino no período", () => {
    const url = urlDaBuscaDoDestino({ destCode: "GRU", search: "?src=bot", from, to });
    expect(url).toBe(
      `/search?dest=GRU&from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&src=bot`,
    );
  });

  it("sem código cai na página do destino; sem nenhum dos dois não há link", () => {
    expect(
      urlDaBuscaDoDestino({ destCode: null, destPublicSlug: "rodoviaria-x", search: "", from, to }),
    ).toBe("/estacionamentos/rodoviaria-x");
    expect(urlDaBuscaDoDestino({ destCode: null, search: "", from, to })).toBeNull();
  });
});

describe("selecionarAlternativas", () => {
  it("tira a própria unidade, o esgotado, o sem ficha e o que não vende a estadia", () => {
    const r = selecionarAlternativas(
      [
        item({ id: "eu" }),
        item({ id: "esgotado", soldOut: true }),
        item({ id: "sem-ficha", path: null }),
        item({ id: "sem-preco", total: 0 }),
        item({ id: "minimo-7", minStay: 7 }),
        item({ id: "boa" }),
      ],
      args,
    );
    expect(r.map((a) => a.locationId)).toEqual(["boa"]);
  });

  it("agrupa por unidade ficando com a primeira linha (a mais barata na ordem da busca)", () => {
    const r = selecionarAlternativas(
      [
        item({ id: "a", vaga: "uncovered", total: 80 }),
        item({ id: "b", total: 90 }),
        item({ id: "a", vaga: "covered", total: 120 }),
      ],
      args,
    );
    expect(r.map((a) => [a.locationId, a.total])).toEqual([
      ["a", 80],
      ["b", 90],
    ]);
    expect(r[0].href).toContain("vaga=uncovered");
  });

  it("mantém a ordem da busca e para no limite", () => {
    const r = selecionarAlternativas(
      ["a", "b", "c", "d", "e"].map((id) => item({ id })),
      args,
    );
    expect(r).toHaveLength(MAX_ALTERNATIVAS);
    expect(r.map((a) => a.locationId)).toEqual(["a", "b", "c"]);
  });

  it("o link da alternativa abre a ficha com destino, datas, vaga e o cupom da URL", () => {
    const [a] = selecionarAlternativas([item({ id: "a", publicName: "Park A Guarulhos" })], {
      ...args,
      search: "?cupom=VOLTA10&vaga=valet",
    });
    const url = new URL(a.href, "https://x.test");
    expect(url.pathname).toBe("/estacionamentos/aeroporto-x/a");
    expect(url.searchParams.get("dest")).toBe("GRU");
    expect(url.searchParams.get("from")).toBe(from.toISOString());
    expect(url.searchParams.get("to")).toBe(to.toISOString());
    expect(url.searchParams.get("vaga")).toBe("covered");
    expect(url.searchParams.get("cupom")).toBe("VOLTA10");
    expect(a.nome).toBe("Park A Guarulhos");
    expect(a.days).toBe(5);
  });

  it("sem resultado ou sem período, devolve lista vazia", () => {
    expect(selecionarAlternativas(undefined, args)).toEqual([]);
    expect(selecionarAlternativas([item({ id: "a" })], { ...args, to: null })).toEqual([]);
  });
});
