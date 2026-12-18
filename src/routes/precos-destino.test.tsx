import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import PrecosDestinoPage, { type PrecosDestinoData } from "@/routes/precos-destino";
import { formatBRL } from "@/lib/format";
import type { PriceUnit } from "@/features/price-index/priceIndex.logic";

const DIAS = [1, 7, 15, 30];

function unit(overrides: Partial<PriceUnit>): PriceUnit {
  return {
    company_slug: "aerovalet",
    public_path: "/estacionamentos/aeroporto-guarulhos/aerovalet",
    company_name: "Aerovalet",
    location_slug: "aeroporto-guarulhos",
    location_name: "Aeroporto de Guarulhos",
    parking_type_code: "uncovered",
    parking_type_name: "Vaga Descoberta",
    checkout_mode: "external",
    review_avg: null,
    review_count: 0,
    has_shuttle: false,
    shuttle_minutes: null,
    distance_m: 477,
    min_stay_days: null,
    price_updated_at: "2026-08-14T10:00:00Z",
    photo: "/Estacionamentos/aerovalet/guarulhos/capa.webp",
    prices: [
      { days: 1, total: 18.9, old_total: 22.68 },
      { days: 7, total: 111.3, old_total: 133.56 },
      { days: 15, total: 223.5, old_total: 268.2 },
      { days: 30, total: 447, old_total: 536.4 },
    ],
    ...overrides,
  };
}

const DATA: PrecosDestinoData = {
  days: DIAS,
  destination: {
    slug: "aeroporto-internacional-de-sao-paulo-guarulhos",
    public_slug: "aeroporto-internacional-de-sao-paulo-guarulhos",
    code: "GRU",
    name: "Aeroporto Internacional de São Paulo Guarulhos",
    short_name: "Guarulhos (GRU)",
    type: "airport",
    city: "Guarulhos",
    state: "SP",
    units: [
      unit({}),
      unit({
        company_slug: "aeropark",
        company_name: "Aeropark",
        // Ficha própria: no JSON-LD o item da lista é a URL, e duas empresas dividindo a
        // mesma ficha seria dado errado antes de ser teste errado.
        public_path: "/estacionamentos/aeroporto-guarulhos/aeropark",
        min_stay_days: 2,
        prices: [
          { days: 1, total: null, old_total: null },
          { days: 7, total: 132.3, old_total: 158.76 },
          { days: 15, total: 268.5, old_total: 322.2 },
          { days: 30, total: 537, old_total: 644.4 },
        ],
      }),
    ],
  },
  others: [{ slug: "aeroporto-de-congonhas", name: "Aeroporto de Congonhas", short_name: "Congonhas (CGH)" }],
  generatedAt: "2026-08-14T15:00:00Z",
};

function setup(data: PrecosDestinoData | null = DATA) {
  const router = createMemoryRouter(
    [
      {
        path: "/estacionamentos/:destino/precos",
        element: <PrecosDestinoPage />,
        loader: () => data,
      },
    ],
    { initialEntries: ["/estacionamentos/aeroporto-guarulhos/precos"] },
  );
  return render(
    <HelmetProvider>
      <RouterProvider router={router} />
    </HelmetProvider>,
  );
}

describe("PrecosDestinoPage", () => {
  it("abre com o h1 do destino e a resposta rápida com o menor preço por duração", async () => {
    setup();
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Preços de estacionamento em Guarulhos (GRU)",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Resposta rápida" })).toBeInTheDocument();
    // O menor 30 dias é o Aerovalet (R$ 447,00); a frase precisa dizer quem pratica.
    const resposta = screen.getByRole("heading", { name: "Resposta rápida" }).closest("section")!;
    expect(resposta.textContent).toContain("30 diárias");
    expect(resposta.textContent).toContain("Aerovalet");
  });

  /**
   * A página não declarava data de modificação nenhuma, e o carimbo visível ficava sozinho no
   * cabeçalho. O `WebPage` publica a mesma data, para a máquina ler o que o humano lê.
   */
  it("emite WebPage com dateModified igual à data da tabela de parceiro", async () => {
    setup();
    await screen.findByRole("heading", { level: 1 });

    const pagina = await waitFor(() => {
      const achado = [...document.querySelectorAll('script[type="application/ld+json"]')]
        .map((s) => JSON.parse(s.textContent ?? "{}"))
        .find((d) => d?.["@type"] === "WebPage");
      expect(achado).toBeDefined();
      return achado as { dateModified: string; url: string };
    });

    expect(pagina.dateModified).toBe("2026-08-14T10:00:00Z");
    expect(pagina.url).toContain("/estacionamentos/aeroporto-internacional-de-sao-paulo-guarulhos/precos");
  });

  it("a tabela sai no HTML com balcão riscado e economia calculada", async () => {
    setup();
    const tabela = await screen.findByRole("table");
    // Balcão do Aerovalet em 7 diárias, riscado.
    expect(tabela.textContent).toContain(formatBRL(158.76));
    // Economia de 17% do Aerovalet na diária (18,90 contra 22,68).
    expect(tabela.textContent).toContain("17% menor online");
  });

  it("célula abaixo da estadia mínima explica a regra em vez de esconder a linha", async () => {
    setup();
    expect(await screen.findByText("entrada a partir de 2 diárias")).toBeInTheDocument();
  });

  it("cada linha tem o link Reservar apontando para a página da vaga", async () => {
    setup();
    const links = await screen.findAllByRole("link", { name: "Reservar" });
    expect(links[0]).toHaveAttribute(
      "href",
      "/estacionamentos/aeroporto-guarulhos/aerovalet",
    );
  });

  it("cruza com os preços dos outros destinos", async () => {
    setup();
    const link = await screen.findByRole("link", { name: "Congonhas (CGH)" });
    expect(link).toHaveAttribute("href", "/estacionamentos/aeroporto-de-congonhas/precos");
  });

  it("linka a página mais barato do mesmo destino", async () => {
    // Regressão da Conteúdo 65: três das seis páginas "mais barato" não recebiam link interno.
    setup();
    const link = await screen.findByRole("link", {
      name: "Estacionamento mais barato em Guarulhos (GRU)",
    });
    expect(link).toHaveAttribute(
      "href",
      "/estacionamentos/aeroporto-internacional-de-sao-paulo-guarulhos/mais-barato",
    );
  });

  it("destino sem preço explica em vez de quebrar", async () => {
    setup(null);
    expect(await screen.findByText("Sem tabela de preços por aqui")).toBeInTheDocument();
  });

  it("publica image absoluta no Product, que o Google pede", async () => {
    setup();
    await screen.findByRole("heading", { level: 1 });

    // O JSON-LD vai para o `document.head` pelo Helmet, que injeta fora do ciclo de render. Ler o
    // head direto depois do `findByRole` assume que a injeção já aconteceu, e nem sempre aconteceu:
    // com a suíte cheia isso vira falha intermitente ("Cannot read properties of undefined"), que
    // aparece e some conforme a ordem dos arquivos entre os workers. Espera a lista existir.
    const lista = await waitFor(() => {
      const achado = [...document.querySelectorAll('script[type="application/ld+json"]')]
        .map((s) => JSON.parse(s.textContent ?? "{}"))
        .find((d) => Array.isArray(d) && d[0]?.["@type"] === "Product");
      expect(achado).toBeDefined();
      return achado as { image?: string[] }[];
    });
    expect(lista[0].image).toEqual([
      "https://movepark.co/Estacionamentos/aerovalet/guarulhos/capa.webp",
    ]);
    expect(lista.every((p) => p.image)).toBe(true);
  });

  it("carimba a validade do preço e a escada de diária por janela", async () => {
    setup();
    await screen.findByRole("heading", { level: 1 });

    const lista = await waitFor(() => {
      const achado = [...document.querySelectorAll('script[type="application/ld+json"]')]
        .map((s) => JSON.parse(s.textContent ?? "{}"))
        .find((d) => Array.isArray(d) && d[0]?.["@type"] === "Product");
      expect(achado).toBeDefined();
      return achado as {
        offers: {
          validFrom: string;
          priceValidUntil: string;
          lowPrice: string;
          highPrice: string;
          priceSpecification: { price: string; eligibleQuantity: { minValue: number } }[];
        };
      }[];
    });

    const offers = lista[0].offers;
    // Conferido em 14/08/2026; o número vale por 90 dias a partir daí.
    expect(offers.validFrom).toBe("2026-08-14");
    expect(offers.priceValidUntil).toBe("2026-11-12");
    // Faixa é o menor e o maior total da linha (diária avulsa e 30 diárias).
    expect(offers.lowPrice).toBe("18.90");
    expect(offers.highPrice).toBe("447.00");
    // A escada diz a diária de cada janela: 111,30 em 7 dias são 15,90 por dia.
    expect(offers.priceSpecification).toContainEqual(
      expect.objectContaining({
        price: "15.90",
        eligibleQuantity: expect.objectContaining({ minValue: 7 }),
      }),
    );
  });

  it("deixa fora do JSON-LD a linha sem preço em nenhuma duração", async () => {
    // `Math.min()` de lista vazia é `Infinity`, e Product sem offers válida o Google reprova
    // como item inválido, o que derruba a lista inteira. A linha segue visível na tabela.
    setup({
      ...DATA,
      destination: {
        ...DATA.destination,
        units: [
          unit({}),
          unit({
            company_slug: "sem-preco",
            company_name: "Sem Preço",
            public_path: "/estacionamentos/aeroporto-guarulhos/sem-preco",
            prices: DIAS.map((days) => ({ days, total: null, old_total: null })),
          }),
        ],
      },
    });
    await screen.findByRole("heading", { level: 1 });

    // Mesma espera do caso acima: o Helmet injeta no head fora do ciclo de render.
    const lista = await waitFor(() => {
      const achado = [...document.querySelectorAll('script[type="application/ld+json"]')]
        .map((s) => JSON.parse(s.textContent ?? "{}"))
        .find((d) => Array.isArray(d) && d[0]?.["@type"] === "Product");
      expect(achado).toBeDefined();
      return achado as unknown[];
    });
    expect(lista).toHaveLength(1);
    expect(JSON.stringify(lista)).not.toContain("Infinity");
    expect(JSON.stringify(lista)).not.toContain("Sem Preço");
  });
});

/**
 * Praça sem parceiro (09/12/2026): a página existe com o preço pesquisado de lote mapeado
 * (ADR-010). O relógio fica parado porque o preço pesquisado vence em 90 dias.
 */
describe("PrecosDestinoPage em praça só com preço pesquisado", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-09T12:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const lote = (over: Record<string, unknown>) => ({
    name: "Estapar",
    public_name: "Estapar Aeroporto do Recife",
    slug: "estapar-recife",
    public_slug: "estapar",
    public_path: "/estacionamentos/aeroporto-recife/estapar",
    researched_daily_brl: 45,
    researched_weekly_brl: 210,
    researched_biweekly_brl: null,
    researched_monthly_brl: null,
    researched_at: "2026-11-30",
    ...over,
  });

  const REC: PrecosDestinoData = {
    days: DIAS,
    destination: {
      slug: "aeroporto-internacional-do-recife",
      public_slug: "aeroporto-recife",
      code: "REC",
      name: "Aeroporto Internacional do Recife",
      short_name: "Recife (REC)",
      type: "airport",
      city: "Recife",
      state: "PE",
      units: [],
    },
    others: [{ slug: "aeroporto-guarulhos", name: "Guarulhos", short_name: "Guarulhos (GRU)" }],
    lotes: [
      lote({}),
      lote({
        name: "Aeropark Recife",
        public_name: null,
        slug: "aeropark-recife",
        public_slug: "aeropark-recife",
        public_path: "/estacionamentos/aeroporto-recife/aeropark-recife",
        researched_daily_brl: 30,
        researched_weekly_brl: 150,
        researched_at: "2026-12-01",
      }),
    ],
    generatedAt: "2026-12-09T12:00:00Z",
  };

  it("mostra a tabela com a data da pesquisa em cada linha e o link para a ficha", async () => {
    const { container } = setup(REC);
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Preços de estacionamento em Recife (REC)",
      }),
    ).toBeInTheDocument();
    const linhas = [...container.querySelectorAll("tbody tr")];
    expect(linhas).toHaveLength(2);
    // Ordenado pela semana: o mais barato primeiro.
    expect(linhas[0].textContent).toContain("Aeropark Recife");
    expect(linhas[0].textContent).toContain("01/12/2026");
    expect(linhas[1].textContent).toContain("30/11/2026");
    expect(linhas[1].textContent).toContain("não pesquisado");
    expect(screen.getByRole("link", { name: "Estapar" })).toHaveAttribute(
      "href",
      "/estacionamentos/aeroporto-recife/estapar",
    );
  });

  it("não promete reserva nem emite oferta no JSON-LD (ADR-009 e ADR-010)", async () => {
    const { container } = setup(REC);
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("link", { name: /Reservar/ })).toBeNull();
    expect(container.textContent).not.toMatch(/reserve online|mesmo do checkout|balcão/i);
    await waitFor(() => {
      const ld = [...document.head.querySelectorAll('script[type="application/ld+json"]')]
        .map((s) => s.textContent ?? "")
        .join("\n");
      expect(ld).toContain("BreadcrumbList");
      expect(ld).not.toMatch(/"Offer"|"Product"|"AggregateOffer"/);
      const meta = document.head.querySelector('meta[name="description"]')?.getAttribute("content");
      expect(meta).toContain("Confira a tabela");
      expect(meta).not.toMatch(/reserve/i);
    });
  });

  it("a resposta rápida diz o menor preço, quem pratica e quando foi pesquisado", async () => {
    setup(REC);
    const item = (await screen.findByText("7 diárias:")).closest("li");
    expect(item?.textContent).toContain(formatBRL(150));
    expect(item?.textContent).toContain("Aeropark Recife");
    expect(item?.textContent).toContain("01/12/2026");
  });

  it("preço vencido depois do build sai da página em vez de aparecer velho", async () => {
    vi.setSystemTime(new Date("2027-04-01T12:00:00Z"));
    const { container } = setup(REC);
    expect(await screen.findByText("Os preços pesquisados daqui venceram")).toBeInTheDocument();
    expect(container.querySelector("table")).toBeNull();
  });
});

describe("PrecosDestinoPage com parceiro e lote mapeado na mesma praça", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-09T12:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("o preço pesquisado entra em seção à parte, sem reserva", async () => {
    setup({
      ...DATA,
      lotes: [
        {
          name: "Estacionamento Oficial",
          public_name: null,
          slug: "oficial-gru",
          public_slug: "oficial",
          public_path: "/estacionamentos/aeroporto-guarulhos/oficial",
          researched_daily_brl: 79,
          researched_weekly_brl: null,
          researched_biweekly_brl: null,
          researched_monthly_brl: null,
          researched_at: "2026-11-20",
        },
      ],
    });
    const h2 = await screen.findByRole("heading", {
      level: 2,
      name: "Sem reserva online em parceria com a Movepark",
    });
    const secao = h2.closest("section") as HTMLElement;
    expect(secao.textContent).toContain("Estacionamento Oficial");
    expect(secao.textContent).toContain("20/11/2026");
    expect(secao.querySelector('a[href*="oficial"]')?.textContent).toBe("Estacionamento Oficial");
    expect(secao.textContent).not.toContain("Reservar");
  });
});
