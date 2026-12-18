import { describe, expect, it } from "vitest";
import type { PriceUnit } from "@/features/price-index/priceIndex.logic";
import type { ListingDetail } from "./api";
import { comparativoDoDestino } from "./fichaConteudo.logic";
import {
  brlEn,
  dataEn,
  destinoComCodigo,
  distanciaEn,
  fichaEmIngles,
  fichasDoDestinoNoIdioma,
  ordinalEn,
  vizinhosEmIngles,
} from "./fichaIdioma.logic";

const NOW = new Date("2026-12-18T12:00:00Z");
const VIRAPARK = "/estacionamentos/aeroporto-viracopos/virapark";
const VCP = {
  seo_label: "Aeroporto Viracopos, Campinas (VCP)",
  short_name: "Viracopos (VCP)",
  name: "Aeroporto de Viracopos",
  type: "airport",
  city: "Campinas",
  code: "VCP",
  public_slug: "aeroporto-viracopos",
};

/** A Virapark como está no cadastro em 18/12/2026: externa, coberta, self-park, 24h. */
function virapark(
  o: Partial<{
    checkout_mode: string;
    amenities: string[];
    google: unknown;
    url: string | null;
  }> = {},
) {
  return {
    company: { name: "Virapark", slug: "virapark" },
    external_checkout_url:
      o.url === undefined ? "https://www.virapark.com.br/reservar?aff=mp" : o.url,
    location: {
      checkout_mode: o.checkout_mode ?? "external",
      address: "Antiga Rodovia Santos Dumont, Km 64, Campinas - SP",
      is_24h: true,
      has_shuttle: true,
      shuttle_frequency_minutes: 15,
      shuttle_to_terminal_minutes: 10,
      go2park_enabled: true,
      destination: VCP,
    },
    tipos: [{ code: "covered", name: "Vaga Coberta" }],
    amenities: (
      o.amenities ?? [
        "self_park",
        "shuttle_free",
        "insured",
        "flight_insurance",
        "cameras_24h",
        "xyz",
      ]
    ).map((code) => ({ code, name: `pt ${code}`, icon: null, category: "x" })),
    google: o.google ?? null,
  } as unknown as ListingDetail;
}

function unidade(o: Partial<PriceUnit> & { totais: (number | null)[] }): PriceUnit {
  const { totais, ...resto } = o;
  return {
    company_slug: "virapark",
    company_name: "Virapark",
    location_slug: "virapark",
    location_name: "Virapark",
    public_path: VIRAPARK,
    parking_type_code: "covered",
    parking_type_name: "Vaga Coberta",
    checkout_mode: "external",
    review_avg: null,
    review_count: 0,
    has_shuttle: true,
    shuttle_minutes: null,
    distance_m: 3695,
    min_stay_days: null,
    price_updated_at: "2026-12-03T15:07:47Z",
    prices: [1, 7, 15, 30].map((days, i) => ({ days, total: totais[i], old_total: null })),
    ...resto,
  };
}

const VP = unidade({ totais: [40, 209.3, 373.5, 747] });
const GARAGEINN = unidade({
  company_slug: "garageinn",
  company_name: "Garageinn",
  location_slug: "garageinn",
  public_path: "/estacionamentos/aeroporto-viracopos/garageinn",
  parking_type_code: "avulsa",
  distance_m: 979,
  totais: [59.99, 321.3, 688.5, 1377],
});

const AEROVALET = unidade({
  company_slug: "aerovalet",
  company_name: "Aerovalet",
  location_slug: "aerovalet",
  public_path: "/estacionamentos/aeroporto-viracopos/aerovalet",
  distance_m: 1500,
  totais: [50, 280, 500, 900],
});

const ficha = (o: Parameters<typeof virapark>[0] = {}, precos: PriceUnit[] | null = [VP]) =>
  fichaEmIngles({
    listing: virapark(o),
    destinoEn: "Viracopos Airport",
    caminhoPt: VIRAPARK,
    precos,
    distancia: { km: 3.695, ancora: "destino", ponto: null },
    comparativo: comparativoDoDestino({
      loteAtual: VIRAPARK,
      unidades: [VP, GARAGEINN, AEROVALET],
      prospects: [],
      distanciaKm: 3.695,
    }),
    now: NOW,
  });

describe("formato em inglês", () => {
  it("escreve o real com ponto decimal e vírgula de milhar", () => {
    expect(brlEn(40)).toBe("R$ 40.00");
    expect(brlEn(1377)).toBe("R$ 1,377.00");
  });
  it("escreve distância em km ou em metros", () => {
    expect(distanciaEn(3.695)).toBe("3.7 km");
    expect(distanciaEn(0.979)).toBe("979 m");
    expect(distanciaEn(4)).toBe("4 km");
  });
  it("escreve a data no fuso de Brasília", () => {
    expect(dataEn("2026-12-03T15:07:47Z")).toBe("Dec 3, 2026");
    // 01:00 UTC ainda é o dia anterior em Brasília.
    expect(dataEn("2026-12-04T01:00:00Z")).toBe("Dec 3, 2026");
  });
  it("escreve o ordinal", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ordinalEn)).toEqual([
      "1st",
      "2nd",
      "3rd",
      "4th",
      "11th",
      "12th",
      "13th",
      "21st",
      "22nd",
    ]);
  });
  it("põe o código do aeroporto uma vez só", () => {
    expect(destinoComCodigo("Viracopos Airport", "VCP")).toBe("Viracopos Airport (VCP)");
    expect(destinoComCodigo("Viracopos Airport (VCP)", "VCP")).toBe("Viracopos Airport (VCP)");
    expect(destinoComCodigo("Tiete Bus Terminal", null)).toBe("Tiete Bus Terminal");
    // Regressão: o destino da rodoviária guarda um slug no campo do código.
    expect(destinoComCodigo("Tietê Bus Terminal, São Paulo", "tiete")).toBe(
      "Tietê Bus Terminal, São Paulo",
    );
  });
});

describe("fichaEmIngles", () => {
  const F = ficha();

  it("abre dizendo onde fica, quanto custa, a van e onde a reserva fecha", () => {
    expect(F.h1).toBe("Virapark: parking near Viracopos Airport (VCP)");
    expect(F.abertura).toBe(
      "Virapark is a parking lot in Campinas, 3.7 km from Viracopos Airport (VCP) in a straight line, open 24 hours a day, every day. " +
        "Covered spot, from R$ 40.00 for one day, or R$ 24.90 per day on a 15-day stay, with a free shuttle to the terminal (a ride of about 10 min, leaving every 15 min). " +
        "It is self-park: you park the car yourself and keep the key. " +
        "You complete the booking on the lot's own website, which is in Portuguese.",
    );
  });

  it("monta título e descrição com distância e o menor preço por dia", () => {
    expect(F.titulo).toBe("Virapark parking near Viracopos Airport: prices and shuttle | Movepark");
    expect(F.descricao).toBe(
      "Virapark is 3.7 km from Viracopos Airport, open 24 hours. From R$ 24.90 per day on a 15-day stay. Prices, shuttle and how to book.",
    );
    expect(F.descricao.length).toBeLessThanOrEqual(160);
  });

  it("traz a tabela de 1, 7, 15 e 30 dias com o valor por dia", () => {
    expect(F.tabela?.tipos).toEqual(["Covered spot"]);
    expect(
      F.tabela?.linhas.map((l) => [l.duracao, l.celulas[0].total, l.celulas[0].porDia]),
    ).toEqual([
      ["1 day", "R$ 40.00", null],
      ["7 days", "R$ 209.30", "R$ 29.90 per day"],
      ["15 days", "R$ 373.50", "R$ 24.90 per day"],
      ["30 days", "R$ 747.00", "R$ 24.90 per day"],
    ]);
    expect(F.tabela?.nota).toContain("updated on Dec 3, 2026");
    expect(F.porDia).toBe(
      "R$ 40.00 for 1 day; R$ 29.90 per day on 7-day stays; R$ 24.90 per day on 15 and 30-day stays.",
    );
    expect(F.faixas[1]).toEqual({
      rotulo: "7-day stay",
      texto: "R$ 29.90 per day, 25% below the single-day rate. Total R$ 209.30.",
    });
  });

  it("compara preço e distância com o destino", () => {
    expect(F.comparativo?.linhas[0]).toEqual({
      duracao: "1 day",
      aqui: "R$ 40.00",
      posicao: "Lowest price of 3 lots",
      mediana: "R$ 50.00",
    });
    expect(F.comparativo?.distancia).toContain(
      "farther than most and you reach the terminal by shuttle",
    );
  });

  it("lista pontos fortes e de atenção pelas mesmas condições da ficha portuguesa", () => {
    expect(F.fortes).toEqual([
      "Every spot is covered.",
      "Self-park: you park the car and keep the key.",
      "Free shuttle to the terminal, with a van every 15 min.",
      "Live shuttle tracking: you follow the van on a map on your phone.",
      "Open 24 hours a day, every day.",
      "Insured parking and flight insurance.",
      "24-hour cameras.",
      "Lowest price of 3 lots in the area for a 1-day stay.",
    ]);
    expect(F.atencao[0]).toBe(
      "The lowest rate per day (R$ 24.90) applies to a 15-day stay. For a single day you pay R$ 40.00.",
    );
    expect(F.atencao.some((a) => a.includes("Movepark's guarantees do not apply"))).toBe(true);
  });

  it("deixa de fora a comodidade sem nome em inglês, em vez de mostrá-la em português", () => {
    expect(F.comodidades).toEqual([
      "Self-park",
      "Free shuttle",
      "Insured parking",
      "Flight insurance",
      "24-hour cameras",
    ]);
    expect(JSON.stringify(F)).not.toContain("pt xyz");
  });

  it("responde às perguntas com os mesmos números da página", () => {
    const p = Object.fromEntries(F.perguntas.map((q) => [q.pergunta, q.resposta]));
    expect(p["How much does Virapark cost for 1, 7, 15 and 30 days?"]).toContain(
      "R$ 40.00 for 1 day; R$ 209.30 for 7 days; R$ 373.50 for 15 days; R$ 747.00 for 30 days.",
    );
    expect(p["Does Virapark have a shuttle to the terminal?"]).toBe(
      "Yes. The shuttle is free and a van leaves every 15 minutes. The ride to the terminal takes about 10 minutes. You can follow the van on a map on your phone.",
    );
    expect(p["Is parking at Virapark covered? Is it valet or self-park?"]).toBe(
      "Every spot is covered. It is self-park: you park the car yourself and keep the key.",
    );
  });

  // ADR-009: a página diz onde a reserva fecha e de quem são as regras, pela capacidade.
  it("manda a reserva externa para o site do estacionamento e não promete nada da Movepark", () => {
    expect(F.reserva).toEqual({
      externo: true,
      texto:
        "You complete the booking on virapark.com.br, run by Virapark. The site is in Portuguese. Cancellation, changes and support follow the lot's terms.",
      botao: "Book on virapark.com.br",
      href: "https://www.virapark.com.br/reservar?aff=mp",
    });
    expect(F.fonte).toContain("Virapark's own price list");
  });

  it("manda a reserva do Hub para a ficha portuguesa e avisa do idioma", () => {
    const hub = ficha({ checkout_mode: "hub", url: null });
    expect(hub.reserva.externo).toBe(false);
    expect(hub.reserva.href).toBe(VIRAPARK);
    expect(hub.abertura).toContain("You book online with Movepark.");
    expect(hub.atencao).toContain(
      "The booking steps on Movepark (date picker and checkout) are in Portuguese.",
    );
    expect(hub.atencao.some((a) => a.includes("guarantees do not apply"))).toBe(false);
    expect(hub.fonte).toContain("Movepark's booking engine");
  });

  it("sem preço, não inventa tabela nem frase de preço", () => {
    const sem = ficha({}, null);
    expect(sem.tabela).toBeNull();
    expect(sem.porDia).toBeNull();
    expect(sem.fonte).toBeNull();
    expect(sem.abertura).not.toContain("R$");
    expect(sem.perguntas.some((q) => q.pergunta.startsWith("How much"))).toBe(false);
  });

  it("só cita a nota do Google enquanto o espelho está no prazo", () => {
    const nota = { rating: 3.9, user_rating_count: 1200, fetched_at: "2026-12-10T00:00:00Z" };
    const com = ficha({ google: nota });
    expect(com.fatos).toContainEqual({
      rotulo: "Google rating",
      texto: "3.9 out of 5, from 1,200 reviews",
    });
    expect(com.atencao.some((a) => a.startsWith("The Google rating is 3.9 out of 5."))).toBe(true);
    const vencida = ficha({ google: { ...nota, fetched_at: "2026-10-01T00:00:00Z" } });
    expect(vencida.fatos.some((f) => f.rotulo === "Google rating")).toBe(false);
  });

  it("não deixa travessão nem texto em português na página", () => {
    const tudo = JSON.stringify(F);
    expect(tudo).not.toMatch(/[—–]/);
    expect(tudo).not.toMatch(/diária|Vaga Coberta|\bvaga\b|\bestacionamento\b/i);
  });
});

describe("vizinhosEmIngles", () => {
  it("lista as outras unidades com distância e o menor preço de 1 dia, sem a própria", () => {
    expect(vizinhosEmIngles([VP, GARAGEINN], VIRAPARK)).toEqual([
      { nome: "Garageinn", lote: "garageinn", texto: "979 m away · from R$ 59.99 for 1 day" },
    ]);
  });
  it("junta os tipos de vaga da mesma unidade numa linha só, pelo menor preço", () => {
    const outro = {
      ...GARAGEINN,
      parking_type_code: "covered",
      prices: [{ days: 1, total: 49, old_total: null }],
    };
    expect(vizinhosEmIngles([GARAGEINN, outro], VIRAPARK)).toEqual([
      { nome: "Garageinn", lote: "garageinn", texto: "979 m away · from R$ 49.00 for 1 day" },
    ]);
  });
});

describe("fichasDoDestinoNoIdioma", () => {
  const unidades = [
    { nome: "Virapark", caminhoPt: VIRAPARK },
    { nome: "Virapark", caminhoPt: VIRAPARK },
    { nome: "Sem caminho", caminhoPt: null },
  ];
  it("monta um link por unidade, com o slug do destino no idioma", () => {
    expect(
      fichasDoDestinoNoIdioma(unidades, { destinoSlug: "viracopos-airport", locale: "en" }),
    ).toEqual([{ nome: "Virapark", caminho: "/en/airport-parking/viracopos-airport/virapark" }]);
  });
  it("não linka ficha em idioma que ainda não existe", () => {
    expect(
      fichasDoDestinoNoIdioma(unidades, { destinoSlug: "aeropuerto-viracopos", locale: "es" }),
    ).toEqual([]);
  });
});
