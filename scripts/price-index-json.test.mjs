import { describe, expect, it } from "vitest";

import CONTRATO from "./fixtures/precos-json-contrato-2026-12-09.json";
import { PRICE_INDEX_VERSION, TIPOS_DE_FONTE, buildPriceIndexJson } from "./price-index-json.mjs";

/**
 * O formato do /precos.json que estava no ar em 09/12/2026, antes de o índice ganhar linha
 * pesquisada: cada caminho do JSON e os tipos que ele assumia. É o contrato que quem já lê o
 * arquivo conhece. Campo novo é livre; campo antigo não some nem troca de tipo. O retrato
 * mora em `fixtures/precos-json-contrato-2026-12-09.json` (importado como CONTRATO).
 */

/** Caminho -> conjunto de tipos, no mesmo formato do arquivo de contrato. */
function formato(valor) {
  const out = {};
  const marca = (p, t) => (out[p] ??= new Set()).add(t);
  const anda = (v, p) => {
    if (v === null) return marca(p, "null");
    if (Array.isArray(v)) {
      marca(p, "array");
      for (const x of v) anda(x, `${p}[]`);
      return;
    }
    if (typeof v === "object") {
      marca(p, "object");
      for (const [k, x] of Object.entries(v)) anda(x, p ? `${p}.${k}` : k);
      return;
    }
    marca(p, typeof v);
  };
  anda(valor, "");
  return out;
}

const SITE = "https://movepark.co";
const urlDestino = (d) => `/estacionamentos/${d.public_slug ?? d.slug}`;
const urlPrecos = (d) => `${urlDestino(d)}/precos`;

/** Um destino precificado com duas vagas, uma de carro e uma de moto. */
function priceIndexFake() {
  return {
    days: [1, 7],
    destinations: [
      {
        slug: "aeroporto-internacional-de-sao-paulo-guarulhos",
        public_slug: "aeroporto-guarulhos",
        code: "GRU",
        name: "Aeroporto Internacional de São Paulo/Guarulhos",
        short_name: "Guarulhos (GRU)",
        type: "airport",
        city: "Guarulhos",
        state: "SP",
        units: [
          {
            company_slug: "aeropark",
            company_name: "Aeropark",
            location_slug: "aeroporto-guarulhos",
            location_name: "Aeroporto de Guarulhos",
            location_public_name: "Aeropark - Estacionamento Guarulhos",
            parking_type_code: "covered",
            parking_type_name: "Vaga Coberta",
            public_path: "/estacionamentos/aeroporto-guarulhos/aeropark",
            checkout_mode: "internal",
            distance_m: 1200,
            has_shuttle: true,
            shuttle_minutes: 7,
            shuttle_frequency_minutes: 20,
            review_avg: 4.8,
            review_count: 12,
            min_stay_days: null,
            price_updated_at: "2026-09-10T12:00:00+00:00",
            prices: [
              { days: 1, total: 30, old_total: 40 },
              { days: 7, total: 140, old_total: 140 },
            ],
          },
          {
            company_slug: "aerovalet",
            company_name: "Aerovalet",
            location_slug: "aeroporto-guarulhos",
            location_name: "Aeroporto de Guarulhos",
            location_public_name: "Aerovalet - Guarulhos",
            parking_type_code: "motorcycle",
            parking_type_name: "Vaga Moto",
            public_path: "/estacionamentos/aeroporto-guarulhos/aerovalet",
            checkout_mode: "external",
            distance_m: 4549,
            has_shuttle: false,
            shuttle_minutes: null,
            review_avg: null,
            review_count: 0,
            min_stay_days: 3,
            price_updated_at: "2026-09-16T04:02:06+00:00",
            prices: [
              { days: 1, total: null, old_total: null },
              { days: 7, total: 70, old_total: null },
            ],
          },
        ],
      },
    ],
  };
}

const catalogo = [
  {
    slug: "aeroporto-internacional-de-sao-paulo-guarulhos",
    public_slug: "aeroporto-guarulhos",
    code: "GRU",
    name: "Aeroporto Internacional de São Paulo/Guarulhos",
    type: "airport",
    city: "Guarulhos",
    state: "SP",
  },
  {
    slug: "aeroporto-de-recife",
    public_slug: "aeroporto-recife",
    code: "REC",
    name: "Aeroporto do Recife",
    type: "airport",
    city: "Recife",
    state: "PE",
  },
];

/** Preço pesquisado de lote mapeado, na forma que o gerador do build entrega. */
function pesquisadoFake() {
  return {
    // Praça COM parceiro: o lote entra depois das vagas de parceiro.
    "aeroporto-internacional-de-sao-paulo-guarulhos": [
      {
        name: "Park 222",
        public_name: "Park 222 - Estacionamento Guarulhos",
        slug: "park-222",
        path: "/estacionamentos/aeroporto-guarulhos/park-222",
        distance_km: 2.35,
        researched_at: "2026-11-26",
        source: "Site do Park 222, consultado em 26/11/2026.",
        totals: { daily: 18.99, weekly: 126, biweekly: null, monthly: null },
      },
    ],
    // Praça SEM parceiro: é o preço pesquisado que a tira da lista de cobertura.
    "aeroporto-de-recife": [
      {
        name: "Estapar",
        public_name: "Estapar - Aeroporto do Recife",
        slug: "estapar",
        path: "/estacionamentos/aeroporto-recife/estapar",
        distance_km: 0.4,
        researched_at: "2026-11-30",
        source: "Estapar Reserva, simulado em 30/11/2026.",
        totals: { daily: 60, weekly: 259, biweekly: null, monthly: null },
      },
      // Sem fonte: fica fora, mesmo com preço e data.
      {
        name: "Lote sem fonte",
        slug: "lote-sem-fonte",
        path: "/estacionamentos/aeroporto-recife/lote-sem-fonte",
        distance_km: 1,
        researched_at: "2026-11-30",
        source: null,
        totals: { daily: 10, weekly: null, biweekly: null, monthly: null },
      },
      // Sem data: fica fora.
      {
        name: "Lote sem data",
        slug: "lote-sem-data",
        path: "/estacionamentos/aeroporto-recife/lote-sem-data",
        distance_km: 1,
        researched_at: null,
        source: "Site do lote.",
        totals: { daily: 10, weekly: null, biweekly: null, monthly: null },
      },
      // Pesquisado, mas o estacionamento não publica preço: fica fora.
      {
        name: "Lote sem preço",
        slug: "lote-sem-preco",
        path: "/estacionamentos/aeroporto-recife/lote-sem-preco",
        distance_km: 1,
        researched_at: "2026-11-30",
        source: "Site do lote, que não publica tabela.",
        totals: { daily: null, weekly: null, biweekly: null, monthly: null },
      },
    ],
  };
}

function build(extra = {}) {
  return buildPriceIndexJson({
    priceIndex: priceIndexFake(),
    destinations: catalogo,
    siteUrl: SITE,
    generatedAt: "2026-09-16T10:00:00.000Z",
    urlDestino,
    urlPrecos,
    ...extra,
  });
}

describe("buildPriceIndexJson", () => {
  it("datar o índice não é opcional: versão, data do build e durações no topo", () => {
    const j = build();
    expect(j.version).toBe(PRICE_INDEX_VERSION);
    expect(j.generated_at).toBe("2026-09-16T10:00:00.000Z");
    expect(j.days).toEqual([1, 7]);
    expect(j.currency).toBe("BRL");
    expect(j.scope).toBe("all");
    expect(j.attribution).toContain("movepark.co");
    // A mesma licença do `Dataset` (JSON-LD) da página /precos.
    expect(j.license).toBe("https://creativecommons.org/licenses/by/4.0/");
  });

  it("cada unidade carrega a data da própria tabela, que é o desempate entre fontes", () => {
    const [dest] = build().destinations;
    expect(dest.units.map((u) => u.price_updated_at)).toEqual([
      "2026-09-10T12:00:00+00:00",
      "2026-09-16T04:02:06+00:00",
    ]);
  });

  it("trajeto e frequência da van saem em campos separados (Conteúdo 41)", () => {
    const [dest] = build().destinations;
    expect(dest.units.map((u) => [u.shuttle_minutes, u.shuttle_frequency_minutes])).toEqual([
      [7, 20],
      [null, null],
    ]);
  });

  it("usa o slug público e monta URL absoluta do destino, da tabela e do JSON", () => {
    const [dest] = build().destinations;
    expect(dest.slug).toBe("aeroporto-guarulhos");
    expect(dest.url).toBe(`${SITE}/estacionamentos/aeroporto-guarulhos`);
    expect(dest.prices_url).toBe(`${SITE}/estacionamentos/aeroporto-guarulhos/precos`);
    expect(dest.prices_json_url).toBe(`${SITE}/estacionamentos/aeroporto-guarulhos/precos.json`);
    expect(dest.units[0].url).toBe(`${SITE}/estacionamentos/aeroporto-guarulhos/aeropark`);
  });

  it("balcão só quando é maior que o online", () => {
    const [dest] = build().destinations;
    const [umaDiaria, seteDiarias] = dest.units[0].prices;
    expect(umaDiaria.old_total).toBe(40);
    // 140 contra 140 não é economia, então não vira balcão.
    expect(seteDiarias.old_total).toBeNull();
  });

  it("calcula o preço por diária e preserva o null de quem está abaixo do piso de estadia", () => {
    const [dest] = build().destinations;
    expect(dest.units[0].prices[1].per_day).toBe(20);
    const moto = dest.units[1];
    expect(moto.min_stay_days).toBe(3);
    expect(moto.prices[0]).toMatchObject({ days: 1, total: null, per_day: null });
  });

  it("vaga para van e utilitário (large_vehicle) entra em units e fica fora do mais barato", () => {
    const priceIndex = priceIndexFake();
    const [gru] = priceIndex.destinations;
    // Fixture artificial: a van mais barata que o carro em todas as durações. Na vida real a
    // Vaga Max custa R$ 70 a diária, mas o corte não pode depender de ela ser cara.
    gru.units.push({
      ...gru.units[0],
      company_slug: "pare-seguro",
      company_name: "Pare Seguro",
      parking_type_code: "large_vehicle",
      parking_type_name: "Vaga Max",
      public_path: "/estacionamentos/aeroporto-guarulhos/pare-seguro",
      prices: [
        { days: 1, total: 10, old_total: null },
        { days: 7, total: 50, old_total: null },
      ],
    });
    const [dest] = build({ priceIndex }).destinations;
    expect(dest.units.map((u) => u.parking_type_code)).toContain("large_vehicle");
    expect(dest.cheapest.map((c) => c.parking_type_name)).not.toContain("Vaga Max");
  });

  it("moto entra em units e fica fora do mais barato", () => {
    const [dest] = build().destinations;
    expect(dest.units.map((u) => u.parking_type_code)).toContain("motorcycle");
    // A vaga de moto de 7 diárias custa 70 e a de carro 140: sem o corte, ela venceria.
    expect(dest.cheapest).toEqual([
      {
        days: 1,
        total: 30,
        per_day: 30,
        company_name: "Aeropark",
        parking_type_name: "Vaga Coberta",
        url: `${SITE}/estacionamentos/aeroporto-guarulhos/aeropark`,
      },
      {
        days: 7,
        total: 140,
        per_day: 20,
        company_name: "Aeropark",
        parking_type_name: "Vaga Coberta",
        url: `${SITE}/estacionamentos/aeroporto-guarulhos/aeropark`,
      },
    ]);
  });

  it("conta destinos, locais e vagas do próprio recorte", () => {
    expect(build().counts).toEqual({
      destinations: 1,
      locations: 2,
      units: 2,
      partner_units: 2,
      researched_units: 0,
      brands: 2,
    });
  });

  it("declara a cobertura sem reserva online no índice completo", () => {
    const j = build();
    expect(j.destinations_without_online_booking).toEqual([
      {
        slug: "aeroporto-recife",
        code: "REC",
        name: "Aeroporto do Recife",
        type: "airport",
        city: "Recife",
        state: "PE",
        url: `${SITE}/estacionamentos/aeroporto-recife`,
      },
    ]);
  });

  it("recorte por destino traz só ele, com as URLs dele e sem a lista de cobertura", () => {
    const j = build({ scope: "aeroporto-guarulhos" });
    expect(j.scope).toBe("aeroporto-guarulhos");
    expect(j.destinations).toHaveLength(1);
    expect(j.html_url).toBe(`${SITE}/estacionamentos/aeroporto-guarulhos/precos`);
    expect(j.markdown_url).toBe(`${SITE}/estacionamentos/aeroporto-guarulhos/precos.md`);
    expect(j.destinations_without_online_booking).toBeUndefined();
  });

  it("índice vazio não quebra nem inventa número", () => {
    const j = buildPriceIndexJson({
      priceIndex: null,
      destinations: [],
      siteUrl: SITE,
      generatedAt: "2026-09-16T10:00:00.000Z",
      urlDestino,
      urlPrecos,
    });
    expect(j.days).toEqual([1, 7, 15, 30]);
    expect(j.destinations).toEqual([]);
    expect(j.counts).toMatchObject({ destinations: 0, locations: 0, units: 0 });
    expect(j.html_url).toBe(`${SITE}/precos`);
  });

  describe("contrato com quem já lê o arquivo (retrato de 09/12/2026)", () => {
    it("sem linha pesquisada, nenhum caminho antigo some nem troca de tipo", () => {
      const novo = formato(build());
      for (const [caminho, tipos] of Object.entries(CONTRATO.shape)) {
        expect(novo[caminho], `sumiu: ${caminho}`).toBeDefined();
        const antes = new Set(tipos.split("|"));
        for (const t of novo[caminho]) {
          expect(antes.has(t), `${caminho} virou ${t}, era ${tipos}`).toBe(true);
        }
      }
    });

    it("com linha pesquisada, toda linha continua com todos os campos antigos", () => {
      const j = build({ researched: pesquisadoFake() });
      const prefixo = "destinations[].units[].";
      const campos = Object.keys(CONTRATO.shape)
        .filter((c) => c.startsWith(prefixo) && !c.slice(prefixo.length).includes("."))
        .map((c) => c.slice(prefixo.length).replace("[]", ""));
      expect(campos).toContain("price_updated_at");
      for (const u of j.destinations.flatMap((d) => d.units)) {
        for (const campo of new Set(campos)) expect(u, campo).toHaveProperty(campo);
      }
    });

    it("a linha de parceiro é a mesma com ou sem pesquisa ao lado", () => {
      const sem = build().destinations[0].units;
      const com = build({ researched: pesquisadoFake() }).destinations[0].units;
      expect(com.filter((u) => u.parceira)).toEqual(sem);
    });

    it("version não sobe: os campos novos são aditivos", () => {
      expect(build({ researched: pesquisadoFake() }).version).toBe(CONTRATO.version);
    });
  });

  describe("fonte e data por linha", () => {
    it("linha de parceiro se declara: painel, motor de reservas e a data do retrato", () => {
      const [u] = build().destinations[0].units;
      expect(u).toMatchObject({
        parceira: true,
        tipo_fonte: "painel_parceira",
        data_coleta: "2026-09-16T10:00:00.000Z",
        checkout_mode: "internal",
      });
      expect(u.fonte_da_linha).toContain("Motor de reservas");
    });

    it("preço que veio de índice de terceiro nunca sai como tabela do próprio lote", () => {
      const researched = pesquisadoFake();
      researched["aeroporto-internacional-de-sao-paulo-guarulhos"][0].source_type = "aggregated_index";
      const [gru] = build({ researched }).destinations;
      expect(gru.units.at(-1).tipo_fonte).toBe("levantamento_terceiro");
    });

    it("lote mapeado entra depois do parceiro, com fonte, data e sem link de reserva", () => {
      const [gru] = build({ researched: pesquisadoFake() }).destinations;
      const lote = gru.units.at(-1);
      expect(lote).toMatchObject({
        parceira: false,
        tipo_fonte: "tabela_oficial_operadora",
        fonte_da_linha: "Site do Park 222, consultado em 26/11/2026.",
        data_coleta: "2026-11-26",
        company_slug: null,
        company_name: "Park 222",
        location_name: "Park 222 - Estacionamento Guarulhos",
        checkout_mode: null,
        distance_m: 2350,
        // A ficha do lote, que não vende. Nunca /p/ nem checkout.
        url: `${SITE}/estacionamentos/aeroporto-guarulhos/park-222`,
      });
      // days do fake é [1, 7]: diária e semanal, com o R$/dia calculado.
      expect(lote.prices).toEqual([
        { days: 1, total: 18.99, old_total: null, per_day: 18.99 },
        { days: 7, total: 126, old_total: null, per_day: 18 },
      ]);
    });

    it("toda linha do arquivo tem tipo_fonte conhecido, fonte e data", () => {
      const j = build({ researched: pesquisadoFake() });
      for (const u of j.destinations.flatMap((d) => d.units)) {
        expect(Object.keys(TIPOS_DE_FONTE)).toContain(u.tipo_fonte);
        expect(u.fonte_da_linha).toBeTruthy();
        expect(u.data_coleta).toBeTruthy();
      }
      expect(j.source_types).toEqual(TIPOS_DE_FONTE);
    });

    it("linha pesquisada sem preço, sem data ou sem fonte fica fora", () => {
      const j = build({ researched: pesquisadoFake() });
      const rec = j.destinations.find((d) => d.code === "REC");
      expect(rec.units.map((u) => u.company_name)).toEqual(["Estapar"]);
    });

    it("praça só com preço pesquisado sai da lista de cobertura e entra em destinations", () => {
      const j = build({ researched: pesquisadoFake() });
      expect(j.destinations.map((d) => d.code)).toEqual(["GRU", "REC"]);
      expect(j.destinations_without_online_booking).toEqual([]);
      const rec = j.destinations[1];
      expect(rec.online_booking).toBe(false);
      expect(j.destinations[0].online_booking).toBe(true);
      // A praça sem parceiro também tem tabela de preços em HTML, feita do preço pesquisado.
      expect(rec.prices_url).toBe(`${SITE}/estacionamentos/aeroporto-recife/precos`);
      expect(rec.prices_json_url).toBe(`${SITE}/estacionamentos/aeroporto-recife/precos.json`);
      // O "mais barato com reserva" é vazio; o do mercado responde.
      expect(rec.cheapest).toEqual([]);
      expect(rec.cheapest_market[0]).toMatchObject({
        days: 1,
        total: 60,
        company_name: "Estapar",
        parceira: false,
        data_coleta: "2026-11-30",
      });
    });

    it("cheapest segue só com parceiro, e cheapest_market compara a praça inteira", () => {
      const [gru] = build({ researched: pesquisadoFake() }).destinations;
      expect(gru.cheapest.map((c) => c.company_name)).toEqual(["Aeropark", "Aeropark"]);
      expect(gru.cheapest_market.map((c) => [c.days, c.company_name, c.parceira])).toEqual([
        [1, "Park 222", false],
        [7, "Park 222", false],
      ]);
    });

    it("no empate, o mercado fica com o parceiro", () => {
      const researched = pesquisadoFake();
      researched["aeroporto-internacional-de-sao-paulo-guarulhos"][0].totals.daily = 30;
      const [gru] = build({ researched }).destinations;
      expect(gru.cheapest_market[0]).toMatchObject({ days: 1, total: 30, parceira: true });
    });

    it("conta as linhas por natureza e as marcas", () => {
      expect(build({ researched: pesquisadoFake() }).counts).toEqual({
        destinations: 2,
        locations: 4,
        units: 4,
        partner_units: 2,
        researched_units: 2,
        brands: 4,
      });
    });

    it("recorte de praça só com preço pesquisado também responde", () => {
      const j = build({ researched: pesquisadoFake(), scope: "aeroporto-recife" });
      expect(j.destinations).toHaveLength(1);
      expect(j.html_url).toBe(`${SITE}/estacionamentos/aeroporto-recife/precos`);
      expect(j.markdown_url).toBe(`${SITE}/estacionamentos/aeroporto-recife/precos.md`);
    });
  });
});
