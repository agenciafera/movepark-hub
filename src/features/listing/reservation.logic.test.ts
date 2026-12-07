import { describe, expect, it } from "vitest";
import {
  addOnsTotal,
  bookingTotal,
  mergeUnitFares,
  selectedAddOns,
  type AddOnOption,
  perDayPrice,
  showcaseFromPrice,
  aPartirDe,
  buildPriceShowcase,
  diasDaVitrine,
  counterSavings,
  loginGatePath,
} from "./reservation.logic";

const OPTS: AddOnOption[] = [
  { id: "a", name: "Lava-jato", description: null, price: 30 },
  { id: "b", name: "Enceramento", description: null, price: 20 },
  { id: "c", name: "Detalhe", description: null, price: 50 },
];

describe("selectedAddOns", () => {
  it("filtra preservando a ordem do catálogo", () => {
    expect(selectedAddOns(OPTS, ["c", "a"]).map((o) => o.id)).toEqual(["a", "c"]);
  });
  it("vazio quando nada selecionado", () => {
    expect(selectedAddOns(OPTS, [])).toEqual([]);
  });
});

describe("addOnsTotal", () => {
  it("soma os selecionados", () => {
    expect(addOnsTotal(OPTS, ["a", "b"])).toBe(50);
  });
  it("ignora ids inexistentes", () => {
    expect(addOnsTotal(OPTS, ["a", "x"])).toBe(30);
  });
});

describe("bookingTotal", () => {
  it("desconto incide só no estacionamento; add-ons por cima", () => {
    expect(bookingTotal(100, 10, 50)).toBe(140);
  });
  it("desconto não deixa o estacionamento negativo", () => {
    expect(bookingTotal(30, 50, 20)).toBe(20);
  });
  it("sem desconto nem add-ons retorna o preço", () => {
    expect(bookingTotal(80, 0, 0)).toBe(80);
  });
  it("soma a Tarifa (E2.8) por cima", () => {
    expect(bookingTotal(100, 10, 50, 12.9)).toBe(152.9);
    expect(bookingTotal(80, 0, 0, 24.9)).toBe(104.9);
    expect(bookingTotal(80, 0, 0)).toBe(80); // sem tarifa = comportamento antigo
  });
});

describe("mergeUnitFares", () => {
  const FARES = [
    { id: "basic", surcharge: 0, tagline: "Grátis" },
    { id: "flex", surcharge: 12.9, tagline: "+ R$ 12,90" },
    { id: "superflex", surcharge: 24.9, tagline: "+ R$ 24,90" },
  ];
  const fmt = { reais: (c: number) => c / 100, brl: (r: number) => `R$ ${r.toFixed(2)}` };

  it("sem dados da unidade devolve os defaults intactos", () => {
    expect(mergeUnitFares(FARES, [], fmt)).toEqual(FARES);
  });

  it("sobrescreve com o preço efetivo da unidade (override por unidade)", () => {
    const out = mergeUnitFares(
      FARES,
      [
        { tier: "basica", price_cents: 0 },
        { tier: "flex", price_cents: 1500 },
        { tier: "superflex", price_cents: 2490 },
      ],
      fmt,
    );
    expect(out.map((f) => f.surcharge)).toEqual([0, 15, 24.9]);
    expect(out.find((f) => f.id === "flex")?.tagline).toBe("+ R$ 15.00");
    expect(out.find((f) => f.id === "basic")?.tagline).toBe("Grátis");
  });

  it("descarta tiers desativados na unidade e mapeia basic↔basica", () => {
    const out = mergeUnitFares(
      FARES,
      [
        { tier: "basica", price_cents: 0 },
        { tier: "flex", price_cents: 1290 },
      ],
      fmt,
    );
    expect(out.map((f) => f.id)).toEqual(["basic", "flex"]);
  });
});

describe("perDayPrice", () => {
  it("divide o total pelas diárias, que é o que o rótulo promete", () => {
    // Regressão do bug visto na single do Virapark: o card mostrava R$ 224,10 com o sufixo
    // "/ diária", quando esse era o total de 9 diárias. Valia para toda unidade.
    expect(perDayPrice(224.1, 9)).toBeCloseTo(24.9, 2);
  });

  it("uma diária é o próprio valor", () => {
    expect(perDayPrice(40, 1)).toBe(40);
  });

  it("sem datas escolhidas não divide por zero", () => {
    expect(perDayPrice(40, 0)).toBe(40);
  });

  it("divisão que não fecha ao centavo devolve a fração, sem arredondar por conta própria", () => {
    // Quem arredonda é o formatBRL na hora de mostrar; a conta aqui fica exata para o
    // arredondamento acontecer uma vez só.
    expect(perDayPrice(100, 3)).toBeCloseTo(33.3333, 3);
  });
});

describe("counterSavings", () => {
  it("calcula a economia contra o balcão", () => {
    // Virapark, 9 diárias: balcão 9 x 40 = 360, online 224,10.
    expect(counterSavings(360, 224.1)).toBeCloseTo(135.9, 2);
  });

  it("sem balcão não inventa economia", () => {
    // 50 das 58 regras têm old_price_strategy = 'none'. Riscado sem lastro é âncora falsa.
    expect(counterSavings(null, 224.1)).toBeNull();
    expect(counterSavings(undefined, 224.1)).toBeNull();
  });

  it("balcão igual ou menor não vira economia", () => {
    expect(counterSavings(224.1, 224.1)).toBeNull();
    expect(counterSavings(200, 224.1)).toBeNull();
  });

  it("compara com o que a pessoa paga, tarifa incluída", () => {
    // Tarifa Flex de 12,90 encolhe a economia anunciada, e tem que encolher mesmo: o número
    // precisa sobreviver ao total da tela.
    expect(counterSavings(360, 224.1 + 12.9)).toBeCloseTo(123, 2);
  });
});

describe("showcaseFromPrice", () => {
  it("usa o base_price quando ele é preço de verdade", () => {
    expect(showcaseFromPrice(31.9)).toBe(31.9);
  });

  it("devolve null quando não há preço para mostrar", () => {
    // Unidade espelhada: a tabela vem do parceiro e `base_price` ficou em 0. Antes disso o card
    // exibia "Total R$ 0,00" numa vaga que o parceiro só vende a partir de 3 diárias.
    expect(showcaseFromPrice(0)).toBeNull();
    expect(showcaseFromPrice(null)).toBeNull();
    expect(showcaseFromPrice(undefined)).toBeNull();
    expect(showcaseFromPrice(Number.NaN)).toBeNull();
  });
});

/**
 * A faixa de diária que alimenta o "a partir de" do card e o `AggregateOffer` do JSON-LD.
 *
 * Números reais da Aerovalet valet em Guarulhos, onde a tabela escalonada é mais extrema:
 * R$ 119,20 a diária em 1 dia e R$ 21,12 em 30. É o caso que justifica faixa em vez de um
 * preço só.
 */
describe("buildPriceShowcase", () => {
  const totais = [
    { days: 1, total: 119.2 },
    { days: 7, total: 475.23 },
    { days: 15, total: 554.4 },
    { days: 30, total: 633.6 },
  ];

  it("converte total por duração em diária e devolve a faixa", () => {
    expect(buildPriceShowcase(totais)).toEqual({
      lowDaily: 21.12,
      entry: { days: 1, total: 119.2 },
      highDaily: 119.2,
      offerCount: 4,
      porDuracao: totais,
    });
  });

  it("duração sem preço some da faixa em vez de derrubar as outras", () => {
    // Estadia mínima de 2 diárias: 1 dia não tem preço por definição, e isso é ausência de
    // oferta naquela janela, não oferta de graça.
    const s = buildPriceShowcase([
      { days: 1, total: null },
      { days: 7, total: 188.3 },
      { days: 15, total: 388.5 },
      { days: 30, total: 777 },
    ]);
    expect(s).toEqual({
      lowDaily: 25.9,
      entry: { days: 7, total: 188.3 },
      highDaily: 26.9,
      offerCount: 3,
      porDuracao: [
        { days: 7, total: 188.3 },
        { days: 15, total: 388.5 },
        { days: 30, total: 777 },
      ],
    });
  });

  it("tabela plana devolve faixa de um valor só", () => {
    const s = buildPriceShowcase([
      { days: 7, total: 195.3 },
      { days: 15, total: 418.5 },
    ]);
    expect(s).toEqual({
      lowDaily: 27.9,
      entry: { days: 7, total: 195.3 },
      highDaily: 27.9,
      offerCount: 2,
      porDuracao: [
        { days: 7, total: 195.3 },
        { days: 15, total: 418.5 },
      ],
    });
  });

  it("sem nenhuma duração com preço, não há faixa", () => {
    expect(buildPriceShowcase([{ days: 1, total: null }])).toBeNull();
    expect(buildPriceShowcase([])).toBeNull();
  });

  it("zero não é preço, do mesmo jeito que em showcaseFromPrice", () => {
    expect(buildPriceShowcase([{ days: 7, total: 0 }])).toBeNull();
  });
});

/**
 * O "a partir de" solto (Conteúdo 40). Tabela real da BePark em Confins: R$ 45,00 a diária
 * avulsa, R$ 200,00 em 7, R$ 400,00 em 15 e em 30. A menor diária da tabela é R$ 13,33, e era
 * ela que saía como "a partir de" na ficha enquanto a praça e as FAQs diziam R$ 45,00.
 */
describe("aPartirDe", () => {
  const bepark = [
    { days: 1, total: 45 },
    { days: 7, total: 200 },
    { days: 15, total: 400 },
    { days: 30, total: 400 },
  ];

  it("é a diária avulsa, não a menor diária da tabela", () => {
    const s = buildPriceShowcase(bepark);
    expect(s?.lowDaily).toBe(13.33);
    expect(aPartirDe(s)).toEqual({ days: 1, total: 45, daily: 45 });
  });

  it("com estadia mínima, é a estadia mais curta vendida e diz a duração", () => {
    const s = buildPriceShowcase([
      { days: 1, total: null },
      { days: 7, total: 188.3 },
      { days: 30, total: 777 },
    ]);
    expect(aPartirDe(s)).toEqual({ days: 7, total: 188.3, daily: 26.9 });
  });

  it("sem vitrine não inventa preço", () => {
    expect(aPartirDe(null)).toBeNull();
  });
});

describe("loginGatePath — só cliente reserva", () => {
  const base = { pathname: "/p/aeropark/unidade-1/coberto", search: "?cupom=volta10" };

  it("cliente logado passa direto (sem desvio)", () => {
    expect(loginGatePath({ ...base, hasSession: true, role: "customer" })).toBeNull();
  });

  it("deslogado vai pro login com a ficha como next", () => {
    expect(loginGatePath({ ...base, hasSession: false, role: null })).toBe(
      "/login?next=%2Fp%2Faeropark%2Funidade-1%2Fcoberto%3Fcupom%3Dvolta10",
    );
  });

  /* Diagnóstico de 03/12/2026: o `next` chegava ao login sem as datas, e quem perdia a
     intenção do sessionStorage voltava para a ficha e escolhia tudo de novo. */
  it("leva as datas escolhidas no next, preservando o resto da query", () => {
    const from = new Date("2027-01-10T11:00:00.000Z");
    const to = new Date("2027-01-13T21:00:00.000Z");
    const gate = loginGatePath({ ...base, hasSession: false, role: null, from, to })!;
    const next = decodeURIComponent(gate.replace("/login?next=", ""));
    const q = new URLSearchParams(next.split("?")[1]);
    expect(next.startsWith("/p/aeropark/unidade-1/coberto?")).toBe(true);
    expect(q.get("cupom")).toBe("volta10");
    expect(q.get("from")).toBe("2027-01-10T11:00:00.000Z");
    expect(q.get("to")).toBe("2027-01-13T21:00:00.000Z");
  });

  it("só a entrada escolhida não vai no next: meia data não pré-preenche nada", () => {
    const gate = loginGatePath({
      ...base,
      hasSession: false,
      role: null,
      from: new Date("2027-01-10T11:00:00.000Z"),
      to: null,
    });
    expect(gate).toBe("/login?next=%2Fp%2Faeropark%2Funidade-1%2Fcoberto%3Fcupom%3Dvolta10");
  });

  it("conta que não reserva leva trocar=1, senão o login a devolveria em silêncio", () => {
    for (const role of ["company_operator", "hub_admin"]) {
      expect(loginGatePath({ ...base, hasSession: true, role })).toBe(
        "/login?next=%2Fp%2Faeropark%2Funidade-1%2Fcoberto%3Fcupom%3Dvolta10&trocar=1",
      );
    }
  });
});

// Regressão de 03/12/2026: a Pare Seguro (descoberta, mínimo de 2 diárias) saía na ficha como
// "a partir de R$ 15,90 a diária", porque `simulate_price` precifica 1 diária mesmo abaixo do
// mínimo. O checkout recusa essa compra.
describe("vitrine com estadia mínima", () => {
  it("consulta a partir da mínima e inclui a própria mínima", () => {
    expect(diasDaVitrine([1, 7, 15, 30], null)).toEqual([1, 7, 15, 30]);
    expect(diasDaVitrine([1, 7, 15, 30], 2)).toEqual([2, 7, 15, 30]);
    expect(diasDaVitrine([1, 7, 15, 30], 7)).toEqual([7, 15, 30]);
  });

  it('o "a partir de" é a mínima, com a duração, e não a diária avulsa', () => {
    const s = buildPriceShowcase(
      [
        { days: 1, total: 15.9 },
        { days: 2, total: 31.8 },
        { days: 7, total: 76.3 },
      ],
      2,
    );
    expect(s?.entry).toEqual({ days: 2, total: 31.8 });
    expect(aPartirDe(s)).toEqual({ days: 2, total: 31.8, daily: 15.9 });
  });
});
