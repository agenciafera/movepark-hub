import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HelmetProvider } from "react-helmet-async";
import { renderWithProviders } from "@/test/utils";
import EstacionamentoMapeadoPage from "@/routes/estacionamento-mapeado";
import type { Destination, ProspectCard as ProspectCardData } from "@/types/domain";

// O iframe do mapa some do render de teste: o happy-dom lança ao conectar um iframe.
vi.mock("@/components/shared/MapEmbed", () => ({ MapEmbed: () => null }));

const loaderData = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useLoaderData: () => loaderData() };
});

function dest(overrides: Partial<Destination> = {}): Destination {
  return {
    id: "d1",
    code: "REC",
    name: "Aeroporto Internacional do Recife/Guararapes",
    short_name: "Recife (REC)",
    slug: "aeroporto-internacional-do-recife-guararapes",
    public_slug: "aeroporto-recife",
    type: "airport",
    city: "Recife",
    state: "PE",
    country: "BR",
    latitude: -8.1264,
    longitude: -34.9236,
    is_published: true,
    ...overrides,
  } as Destination;
}

function prospect(overrides: Partial<ProspectCardData> = {}): ProspectCardData {
  return {
    id: "p1",
    name: "Talentos Park",
    slug: "talentos-park-aeroporto-recife",
    public_name: "Talentos Park - Estacionamento Aeroporto Recife",
    public_slug: "talentos-park",
    public_path: "/estacionamentos/aeroporto-recife/talentos-park",
    address: "R. Projetada, 169 - Boa Viagem, Recife - PE, 51150-650",
    latitude: -8.1309368,
    longitude: -34.9156297,
    google_maps_url: "https://maps.google.com/?cid=4598899734266939223",
    amenities: [],
    description: null,
    distance_km: 1.01,
    reference_name: null,
    google_place_id: null,
    google_rating: null,
    google_rating_count: 0,
    google_fetched_at: null,
    researched_daily_brl: null,
    researched_weekly_brl: null,
    researched_biweekly_brl: null,
    researched_monthly_brl: null,
    researched_at: null,
    ...overrides,
  };
}

function render(query = "") {
  return renderWithProviders(
    <HelmetProvider>
      <EstacionamentoMapeadoPage />
    </HelmetProvider>,
    {
      route: `/estacionamentos/aeroporto-internacional-do-recife-guararapes/talentos-park-aeroporto-recife${query}`,
    },
  );
}

beforeEach(() => {
  loaderData.mockReturnValue({ destination: dest(), prospect: prospect() });
  window.dataLayer = [];
});

describe("Página do lote mapeado (E0.17-e · ADR-010)", () => {
  it("mostra o que a página tem: nome, selo, endereço, distância e a ausência de preço", () => {
    render();

    // O H1 leva o aeroporto junto da marca (18/12/2026), e só nomeia o que a página tem.
    expect(
      screen.getByRole("heading", { level: 1, name: "Talentos Park Recife: endereço" }),
    ).toBeInTheDocument();
    // O que ninguém conferiu é declarado, não omitido nem inventado.
    expect(screen.getByText(/Não informados\. A Movepark ainda não conferiu/)).toBeInTheDocument();
    expect(screen.getByText("Sem reserva online em parceria com a Movepark")).toBeInTheDocument();
    // No resumo e na resposta de "Onde fica?": o endereço é fato do lote nos dois lugares.
    expect(screen.getAllByText(/R\. Projetada, 169/).length).toBeGreaterThan(0);
    expect(screen.getByText(/1 km do Recife \(REC\)/)).toBeInTheDocument();
    // Preço declarado como ausente, não omitido: quem chega da busca precisa saber que a
    // falta de preço é da oferta, e não da página.
    expect(screen.getByText(/Preço: não informado/)).toBeInTheDocument();
  });

  /**
   * O entregável que a spec pede por escrito: renderizar a single de um lote mapeado e
   * afirmar que NÃO existe nenhum elemento com ação de reserva na árvore. É o que impede
   * alguém de reintroduzir o botão numa refatoração de layout, e é a diferença entre esta
   * página e a do WordPress, que hoje tem um "Gostaria de fazer uma reserva?" flutuando
   * sobre um lote onde reserva não existe.
   */
  it("não tem NENHUM caminho de reserva: sem botão de reservar, sem data, sem preço", () => {
    render();

    expect(
      screen.queryByRole("button", { name: /reservar agora|reserve|fazer reserva/i }),
    ).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByLabelText(/check-?in|check-?out|data/i)).toBeNull();
    expect(document.querySelectorAll('input[type="date"]')).toHaveLength(0);
    expect(document.body).not.toHaveTextContent(/R\$/);
    expect(document.body).not.toHaveTextContent(/por diária|diárias/i);
  });

  it("não linka o canal do parceiro, nem exibe o telefone", () => {
    render();

    const externos = [...document.querySelectorAll("a")].filter((a) =>
      /^https?:\/\//.test(a.getAttribute("href") ?? ""),
    );
    // Referral da Movepark no Analytics dele é a venda dos 20% morrendo. Os únicos links
    // externos sem snapshot do Google são os de rota (Google Maps e Waze), que levam ao
    // endereço e não ao site do lote.
    expect(externos.map((a) => new URL(a.href).hostname).sort()).toEqual([
      "waze.com",
      "www.google.com",
    ]);
    // Q-021: o telefone é guardado e não exibido. Ele nem chega ao componente (a RPC não
    // devolve a coluna), e esta asserção é o alarme para o dia em que alguém "só adicionar
    // o campo" no retorno.
    expect(document.body).not.toHaveTextContent(/98692|\(81\)/);
  });

  it("mostra as avaliações do Google quando o loader traz snapshot, e some sem ele", () => {
    // Única prova social possível aqui: nota Movepark exige `booking`, e lote mapeado não
    // gera nenhum. Vem do loader, não de hook, porque precisa sair no HTML do build.
    loaderData.mockReturnValue({
      destination: dest(),
      prospect: prospect({ google_place_id: "ChIJ_x" }),
      google: {
        place_id: "ChIJ_x",
        rating: 4.4,
        user_rating_count: 137,
        maps_uri: "https://maps.google.com/?cid=1",
        fetched_at: new Date().toISOString(),
        reviews: [],
      },
    });
    const { unmount } = render();

    expect(screen.getByRole("heading", { name: /avaliações no google/i })).toBeInTheDocument();
    expect(screen.getByText("4,4")).toBeInTheDocument();
    // O bloco traz os primeiros links externos desta página, e eles só podem apontar para o
    // Google: a atribuição é condição de uso do conteúdo. Link para o site ou o motor de
    // reserva do lote continua proibido, aqui e em qualquer bloco novo.
    const externos = [...document.querySelectorAll("a")]
      .map((a) => a.getAttribute("href") ?? "")
      .filter((h) => /^https?:\/\//.test(h));
    expect(externos.length).toBeGreaterThan(0);
    expect(externos.every((h) => /^https:\/\/((maps|www)\.google\.com|waze\.com)\//.test(h))).toBe(
      true,
    );
    // A nota do Google NÃO entra no JSON-LD: `aggregateRating` no schema afirmaria em nome
    // da Movepark uma nota que é do Google.
    const blocos = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) =>
      JSON.parse(s.textContent ?? "{}"),
    );
    expect(blocos.some((b) => "aggregateRating" in b)).toBe(false);
    unmount();

    loaderData.mockReturnValue({ destination: dest(), prospect: prospect() });
    render();
    expect(screen.queryByRole("heading", { name: /avaliações no google/i })).toBeNull();
  });

  it("o pedido de reserva vira evento, não tabela, e responde sem prometer aviso", async () => {
    const user = userEvent.setup();
    render();

    await user.click(screen.getByRole("button", { name: /me avise quando abrir/i }));

    expect(window.dataLayer).toContainEqual(
      expect.objectContaining({
        event: "prospect_demand_signal",
        prospect_slug: "talentos-park-aeroporto-recife",
      }),
    );
    // A confirmação não promete avisar ninguém: não coletamos contato, então prometer
    // seria mentira. Ela diz o que o clique faz de verdade.
    expect(screen.getByRole("status")).toHaveTextContent(/Recebemos seu pedido/i);
  });

  // Regressão de 02/12/2026: o Button base é `whitespace-nowrap` com `h-12`, e em 375px o
  // texto do pedido saía para fora do botão.
  it("o botão do pedido quebra linha em vez de vazar no celular", () => {
    render();
    const botao = screen.getByRole("button", { name: /me avise quando abrir/i });
    expect(botao.className).toMatch(/\bwhitespace-normal\b/);
    expect(botao.className).toMatch(/\bh-auto\b/);
  });

  it("a reivindicação tem bloco próprio e leva a um caminho real, não a um beco", () => {
    render();

    expect(
      screen.getByRole("heading", { name: /É o administrador deste estacionamento/i }),
    ).toBeInTheDocument();
    // O `?lote=` é o que liga o lead à ficha. Sem ele, quando a unidade nascer ninguém
    // sabe de qual lote mapeado ela veio, e o carimbo de procedência vira palpite manual.
    expect(screen.getByRole("link", { name: /Reivindicar esta página/i })).toHaveAttribute(
      "href",
      "/seja-parceiro?lote=p1",
    );
  });

  // A FORMA do schema é asserida em jsonld.test.ts, sobre a função pura. Aqui o que
  // importa provar é que a página monta o bloco com os dados do lote, e não do destino.
  it("emite o ParkingFacility do lote na página", async () => {
    render();

    const facility = await waitFor(() => {
      const blocos = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) =>
        JSON.parse(s.textContent ?? "{}"),
      );
      const encontrado = blocos.find((b) => b["@type"] === "ParkingFacility");
      expect(encontrado).toBeTruthy();
      return encontrado;
    });

    expect(facility.name).toBe("Talentos Park");
    expect(facility.geo).toEqual({
      "@type": "GeoCoordinates",
      latitude: -8.1309368,
      longitude: -34.9156297,
    });
    expect(facility.address.addressLocality).toBe("Recife");
    // Os dois slugs públicos, nunca os internos: o par antigo responde 301 e canonical
    // apontando pra URL que redireciona é loop (regressão de 29/08/2026).
    expect(facility.url).toBe("https://movepark.co/estacionamentos/aeroporto-recife/talentos-park");
  });

  /**
   * FAQ do AEROPORTO (escopo destination) na página do lote: fato do destino, sem
   * promessa de transação deste lote. A resposta fica no DOM mesmo fechada
   * (forceMount) e o FAQPage espelha o visível.
   */
  it("mostra o FAQ do aeroporto quando o loader entrega, com FAQPage espelhando", async () => {
    loaderData.mockReturnValue({
      destination: dest(),
      prospect: prospect(),
      faqs: [
        {
          id: "fd1",
          scope: "destination",
          location_id: null,
          destination_id: "d1",
          question: "Tem traslado no Recife?",
          answer: "Os parceiros credenciados levam até o terminal.",
          sort_order: 0,
          category: null,
          slug: "tem-traslado-no-recife",
        },
      ],
    });
    render();

    expect(
      screen.getByRole("heading", {
        name: /Perguntas frequentes sobre estacionar perto do Recife/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Os parceiros credenciados levam até o terminal.")).toBeInTheDocument();

    await waitFor(() => {
      const blocos = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) =>
        JSON.parse(s.textContent ?? "{}"),
      );
      const faqPage = blocos.find((b) => b["@type"] === "FAQPage");
      // Um FAQPage só (ADR-002): primeiro as perguntas do lote, depois as do aeroporto,
      // na ordem em que a tela mostra.
      expect(blocos.filter((b) => b["@type"] === "FAQPage")).toHaveLength(1);
      expect(faqPage?.mainEntity?.map((q: { name: string }) => q.name)).toEqual([
        "Quanto custa o estacionamento Talentos Park?",
        "Onde fica o estacionamento Talentos Park?",
        "O estacionamento Talentos Park tem traslado até o Recife (REC)?",
        "Dá para reservar o estacionamento Talentos Park pela Movepark?",
        "Tem traslado no Recife?",
      ]);
    });
  });

  it("sem FAQ do destino, a seção não existe", () => {
    render();
    expect(screen.queryByRole("heading", { name: /Perguntas frequentes/ })).toBeNull();
  });

  /**
   * Comparação com a xpark (ClickUp 17tn9ea7a0m, 07/12/2026): as 17 perguntas da ficha do
   * Bandeira Park eram todas do aeroporto, e o título não trazia o aeroporto junto da marca.
   */
  it("tem título de consulta de marca, resumo do lote e perguntas do próprio lote", async () => {
    render();

    await waitFor(() => expect(document.title).toBe("Talentos Park Recife: endereço | Movepark"));
    expect(
      screen.getByRole("heading", { level: 2, name: "Talentos Park em resumo" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Como chegar ao estacionamento Talentos Park?" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Perguntas sobre o estacionamento Talentos Park" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Onde fica o estacionamento Talentos Park?")).toBeInTheDocument();
    // Sem vizinho com reserva, a resposta não manda a pessoa para parceiro que não existe.
    expect(document.body).not.toHaveTextContent(/veja os estacionamentos parceiros/);
  });

  it("a razão social não entra no título", async () => {
    loaderData.mockReturnValue({
      destination: dest({ short_name: "Guarulhos (GRU)", seo_label: "Aeroporto Guarulhos (GRU)" }),
      prospect: prospect({ name: "Airport Park (Supera Park Estacionamento Ltda)" }),
    });
    render();
    await waitFor(() => expect(document.title).toBe("Airport Park Guarulhos: endereço | Movepark"));
  });
});

describe("preço pesquisado e leia também na ficha do lote", () => {
  // O relógio congela porque a ficha esconde o preço de terceiro 90 dias depois da
  // pesquisa. Só o `Date` é falso: o `waitFor` e o Helmet seguem com os timers de verdade.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-09-10T12:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /**
   * Contradição achada em 08/09/2026, na MESMA página do Bandeira Park: o topo dizia
   * "Preço: não informado. Este estacionamento ainda não publica tarifas na Movepark" e a
   * FAQ logo abaixo dizia "R$ 18,49 na descoberta", enquanto a tabela da página do destino
   * mostrava a linha dele com "preço pesquisado em 08/09/2026". As colunas `researched_*`
   * existiam e só esta tela não as lia.
   */
  it("mostra o preço pesquisado com a data, em vez de negar que ele existe", () => {
    loaderData.mockReturnValue({
      destination: dest(),
      prospect: prospect({
        researched_daily_brl: 18.49,
        researched_weekly_brl: 93.17,
        researched_monthly_brl: 239.4,
        researched_at: "2026-09-08T00:00:00Z",
      }),
    });

    render();

    const linha = screen.getByText(/Preço pesquisado por nós em/);
    expect(linha).toBeInTheDocument();
    // A data vive num <time>, com o ISO no atributo: é ela que dá lastro ao número.
    expect(linha.querySelector("time")).toHaveAttribute("datetime", "2026-09-08T00:00:00Z");
    // Na tabela (total e por diária da 1 diária) e na resposta de "Quanto custa?".
    expect(screen.getAllByText(/R\$\s?18,49/).length).toBeGreaterThan(0);
    expect(
      screen.getByRole("table", { name: /Preço total da estadia em Talentos Park/ }),
    ).toBeInTheDocument();
    // A frase que se contradizia não pode sobrar na mesma tela.
    expect(screen.queryByText(/Preço: não informado/)).not.toBeInTheDocument();
    // E continua dizendo que não é reserva pela Movepark (ADR-010).
    expect(screen.getByText(/Não é reserva pela Movepark/)).toBeInTheDocument();
  });

  it("no 90º dia da pesquisa o preço sai da ficha e a ausência volta a ser declarada", () => {
    // A segunda porta da validade, que até 27/11/2026 só a tabela do destino tinha. A
    // ficha é SSG: sem conferir na renderização, um HTML do dia 89 seguia com o preço.
    vi.setSystemTime(new Date("2026-12-07T12:00:00Z"));
    loaderData.mockReturnValue({
      destination: dest(),
      prospect: prospect({
        researched_daily_brl: 18.49,
        researched_weekly_brl: 93.17,
        researched_monthly_brl: 239.4,
        researched_at: "2026-09-08",
      }),
    });

    render();

    expect(screen.queryByText(/Preço pesquisado por nós/)).not.toBeInTheDocument();
    expect(screen.queryByText(/R\$\s?18,49/)).not.toBeInTheDocument();
    expect(screen.getByText(/Preço: não informado/)).toBeInTheDocument();
  });

  it("sem preço pesquisado, volta a declarar a ausência", () => {
    loaderData.mockReturnValue({ destination: dest(), prospect: prospect() });

    render();

    expect(screen.getByText(/Preço: não informado/)).toBeInTheDocument();
    expect(screen.queryByText(/Preço pesquisado por nós/)).not.toBeInTheDocument();
  });

  it("linka os posts do aeroporto, com o da própria marca na frente", () => {
    // Antes disso a ficha saía do build sem um único link de blog, e existem três posts
    // de marca só em Viracopos.
    loaderData.mockReturnValue({
      destination: dest(),
      prospect: prospect({ public_slug: "bandeira-park" }),
      posts: [
        {
          slug: "estacionamento-coberto-em-viracopos",
          title: "Estacionamento coberto",
          excerpt: null,
        },
        {
          slug: "bandeira-park-viracopos",
          title: "Bandeira Park Viracopos",
          excerpt: "O preço real.",
        },
      ],
    });

    render();

    const links = screen
      .getAllByRole("link")
      .map((a) => a.getAttribute("href") ?? "")
      .filter((h) => h.startsWith("/blog/"));
    expect(links[0]).toBe("/blog/bandeira-park-viracopos/");
    expect(links).toContain("/blog/estacionamento-coberto-em-viracopos/");
  });
});

/**
 * Conteúdo 64: a ficha do Ponce Park herda os links externos da URL antiga do WordPress e
 * passa essa autoridade para a página de Guarulhos com o termo de cabeça na âncora. Antes,
 * o destino só aparecia na trilha e no rodapé, com "Guarulhos (GRU)" como texto do link.
 */
describe("link contextual para o destino (Conteúdo 64)", () => {
  const gru = () =>
    dest({
      code: "GRU",
      name: "Aeroporto Internacional de São Paulo/Guarulhos",
      short_name: "Guarulhos (GRU)",
      slug: "aeroporto-internacional-de-sao-paulo-guarulhos",
      public_slug: "aeroporto-guarulhos",
      city: "Guarulhos",
      state: "SP",
    });

  it("o Ponce Park linka Guarulhos no corpo, com o termo de cabeça na âncora", () => {
    loaderData.mockReturnValue({
      destination: gru(),
      prospect: prospect({
        name: "Ponce Park",
        slug: "ponce-park-guarulhos",
        public_slug: "ponce-park",
      }),
    });

    render();

    const link = screen.getByRole("link", { name: "estacionamento no aeroporto de Guarulhos" });
    expect(link).toHaveAttribute("href", "/estacionamentos/aeroporto-guarulhos");
    // Corpo da ficha, não a trilha: link de navegação não é o link contextual que a atividade pede.
    expect(link.closest("nav")).toBeNull();
    expect(link.closest("header")).not.toBeNull();
    // A frase fala das outras opções e não promete reserva neste lote (ADR-010).
    expect(link.closest("p")).toHaveTextContent(
      "Para reservar online, veja as outras opções de estacionamento no aeroporto de Guarulhos.",
    );
  });

  it("os outros lotes mapeados não ganham o link", () => {
    loaderData.mockReturnValue({
      destination: gru(),
      prospect: prospect({ name: "Bandeira Park", public_slug: "bandeira-park" }),
    });

    render();

    expect(screen.queryByRole("link", { name: /estacionamento no aeroporto de/i })).toBeNull();
    expect(screen.queryByText(/Para reservar online, veja as outras opções/)).toBeNull();
  });
});

/**
 * Blueprint da ficha do lote não parceiro (ClickUp 17tn9eadx4u, 18/12/2026). A ficha do
 * Bandeira Park teve 2.029 impressões e 3 cliques em 27 dias, e o primeiro caminho para um
 * parceiro vinha depois de cinco comentários do Google.
 */
describe("blueprint da ficha: parceiros no topo, comparativo e origem dos dados", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-18T12:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const VIRAPARK = "/estacionamentos/aeroporto-viracopos/virapark";
  const vcp = () =>
    dest({
      code: "VCP",
      name: "Aeroporto Internacional de Viracopos",
      short_name: "Viracopos (VCP)",
      slug: "aeroporto-de-viracopos",
      public_slug: "aeroporto-viracopos",
      city: "Campinas",
      state: "SP",
    });
  const bandeira = () =>
    prospect({
      name: "Bandeira Park",
      slug: "bandeira-park-viracopos",
      public_slug: "bandeira-park",
      public_path: "/estacionamentos/aeroporto-viracopos/bandeira-park",
      address: "R. Antônio Luchiari, 1100 - Distrito Industrial, Campinas - SP, 13030-150",
      google_maps_url: "https://maps.google.com/?q=place_id:ChIJ_b",
      google_place_id: "ChIJ_b",
      distance_km: 2.9,
      researched_daily_brl: 24.99,
      researched_weekly_brl: 125.93,
      researched_at: "2026-12-10",
    });
  const comParceiros = () => ({
    destination: vcp(),
    prospect: bandeira(),
    vizinhos: {
      comReserva: [
        {
          nome: "Virapark",
          caminho: VIRAPARK,
          preco: { dias: 7, total: 209.3, porDia: 29.9, conferidoEm: null },
          distanciaM: 3695,
        },
      ],
      semReserva: [
        {
          nome: "MultiPark",
          caminho: "/estacionamentos/aeroporto-viracopos/multipark",
          preco: null,
          distanciaM: 2900,
        },
      ],
    },
    comparativo: {
      preco: [{ dias: 7, total: 125.93, posicao: 1, de: 4, mediana: 209.3 }],
      distancia: { km: 2.9, medianaKm: 3.2, de: 5 },
      temPesquisado: true,
    },
    ladoALado: {
      dias: [1, 7],
      colunas: [
        {
          nome: "Bandeira Park",
          caminho: null,
          tipo: "lote",
          totais: [24.99, 125.93],
          conferidoEm: "2026-12-10",
        },
        {
          nome: "Virapark",
          caminho: VIRAPARK,
          tipo: "parceiro",
          totais: [40, 209.3],
          conferidoEm: null,
        },
        {
          nome: "Estacionamento Oficial de Viracopos",
          caminho: "/estacionamentos/aeroporto-viracopos/oficial",
          tipo: "oficial",
          totais: [90, 400],
          conferidoEm: "2026-12-01",
        },
      ],
    },
  });

  it("mostra quem reserva online logo abaixo do topo, antes do resumo, e mede o clique", async () => {
    const user = userEvent.setup();
    loaderData.mockReturnValue(comParceiros());
    render();

    const aviso = screen.getByRole("heading", {
      name: "Com reserva online perto do Viracopos (VCP)",
    });
    const resumo = screen.getByRole("heading", { name: "Bandeira Park em resumo" });
    // Ordem no documento: o aviso com os parceiros vem antes do resumo do lote.
    expect(aviso.compareDocumentPosition(resumo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      screen.getByText(/não vende reserva pela Movepark\. Os preços dele nesta página/),
    ).toBeInTheDocument();

    const link = screen.getByRole("link", { name: "Ver preço e reservar: Virapark" });
    expect(link).toHaveAttribute("href", VIRAPARK);
    await user.click(link);
    expect(window.dataLayer).toContainEqual(
      expect.objectContaining({
        event: "prospect_partner_click",
        prospect_slug: "bandeira-park-viracopos",
        partner_path: VIRAPARK,
        position: 1,
      }),
    );
    // A barra fixa do celular volta para o mesmo bloco.
    expect(screen.getByRole("link", { name: "Ver opções com reserva online" })).toHaveAttribute(
      "href",
      "#reserva-online",
    );
  });

  it("sem parceiro no destino, não há aviso, barra nem link de reserva", () => {
    loaderData.mockReturnValue({ destination: vcp(), prospect: bandeira() });
    render();
    expect(screen.queryByRole("heading", { name: /Com reserva online perto/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Ver opções com reserva online/ })).toBeNull();
    expect(screen.queryByRole("link", { name: /Ver preço e reservar/ })).toBeNull();
  });

  it("o selo vem com o link do comparador de preços daquele aeroporto, e nunca do site do lote", () => {
    loaderData.mockReturnValue(comParceiros());
    render();

    expect(screen.getByText("Sem reserva online em parceria com a Movepark")).toBeInTheDocument();
    const cta = screen.getByRole("link", {
      name: "Comparar estacionamentos parceiros em Viracopos (VCP)",
    });
    expect(cta).toHaveAttribute("href", "/estacionamentos/aeroporto-viracopos/precos");
    // Nenhum botão com o nome do lote como se desse para reservar nele, e nenhum link para
    // fora que não seja mapa ou rota.
    expect(screen.queryByRole("link", { name: /reservar n[oa] Bandeira/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /reservar n[oa] Bandeira/i })).toBeNull();
    const externos = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href^="http"]'))
      .map((a) => new URL(a.href).hostname)
      .filter((h) => !/(^|\.)google\.com$|(^|\.)waze\.com$/.test(h));
    expect(externos).toEqual([]);
  });

  /* Clarity, dez/2026: o selo tinha borda de pílula, parecia botão e juntava cliques mortos.
     Ele segue como texto (é conteúdo de SEO), sem cara de botão, e a ação fica no link. */
  it("o selo é informação, não botão: sem pílula, sem papel clicável, com o link ao lado", () => {
    loaderData.mockReturnValue(comParceiros());
    render();

    const selo = screen.getByTestId("selo-sem-reserva");
    expect(selo).toHaveTextContent("Sem reserva online em parceria com a Movepark");
    expect(selo.tagName).toBe("SPAN");
    expect(selo.closest("a, button, [role='button']")).toBeNull();
    expect(selo.className).not.toMatch(/rounded-full|border/);
    expect(selo.className).toContain("cursor-default");

    const cta = screen.getByRole("link", {
      name: "Comparar estacionamentos parceiros em Viracopos (VCP)",
    });
    // Área de toque de 44px e cara de link.
    expect(cta.className).toContain("min-h-11");
    expect(cta.className).toContain("text-mp-primary");
  });

  it("com datas na URL, o comparador abre a busca do destino no período e o parceiro leva as datas", async () => {
    loaderData.mockReturnValue(comParceiros());
    render("?from=2027-05-10T22:00:00.000Z&to=2027-05-15T08:00:00.000Z");

    const cta = screen.getByRole("link", {
      name: "Comparar estacionamentos parceiros em Viracopos (VCP)",
    });
    await waitFor(() => expect(cta.getAttribute("href")).toMatch(/^\/search\?dest=VCP&from=/));
    const url = new URL(cta.getAttribute("href")!, "https://x.test");
    expect(url.searchParams.get("from")).toBe("2027-05-10T22:00:00.000Z");
    expect(url.searchParams.get("to")).toBe("2027-05-15T08:00:00.000Z");

    const parceiro = screen.getByRole("link", { name: "Ver preço e reservar: Virapark" });
    expect(parceiro.getAttribute("href")).toMatch(new RegExp(`^${VIRAPARK}\\?from=`));
  });

  it("sem parceiro no destino, o link não promete parceiros e leva à página do aeroporto", () => {
    loaderData.mockReturnValue({ destination: vcp(), prospect: bandeira() });
    render();

    expect(screen.queryByRole("link", { name: /Comparar estacionamentos parceiros/ })).toBeNull();
    expect(
      screen.getByRole("link", { name: "Comparar estacionamentos em Viracopos (VCP)" }),
    ).toHaveAttribute("href", "/estacionamentos/aeroporto-viracopos");
  });

  it("compara o lote com o parceiro e o oficial, com a data em quem é preço pesquisado", () => {
    loaderData.mockReturnValue(comParceiros());
    render();

    expect(
      screen.getByRole("heading", {
        name: "Bandeira Park ou um estacionamento com reserva online?",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/sem reserva pela Movepark, pesquisado em 10\/12\/2026/)).toBeInTheDocument();
    // A economia contra o oficial, em número.
    expect(document.body).toHaveTextContent(/R\$\s274,07 a menos, pelos preços pesquisados/);
    // Posição de preço no destino e os pontos derivados dela.
    expect(screen.getByText("o menor preço entre 4 estacionamentos")).toBeInTheDocument();
    expect(
      screen.getByText(/Tem o menor preço entre 4 estacionamentos da região em 7 diárias/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Traslado até o terminal, horário de funcionamento e vaga coberta não foram conferidos/,
      ),
    ).toBeInTheDocument();
    // Alternativas com H2 próprio, e o grupo sem reserva separado.
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Alternativas ao estacionamento Bandeira Park com reserva online",
      }),
    ).toBeInTheDocument();
  });

  it("diz de onde vem cada dado e como corrigir", () => {
    loaderData.mockReturnValue(comParceiros());
    render();
    expect(
      screen.getByRole("heading", { name: "Sobre os dados desta página" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Pesquisados pela Movepark no canal do próprio estacionamento em 10\/12\/2026/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Fale com a Movepark" })).toHaveAttribute(
      "href",
      "/contato",
    );
  });

  it("links de rota levam ao endereço e viram evento", async () => {
    const user = userEvent.setup();
    loaderData.mockReturnValue(comParceiros());
    render();
    const waze = screen.getByRole("link", { name: "Abrir no Waze" });
    expect(waze.getAttribute("href")).toMatch(/^https:\/\/waze\.com\/ul\?ll=/);
    await user.click(waze);
    expect(window.dataLayer).toContainEqual(
      expect.objectContaining({ event: "prospect_route_click", app: "waze" }),
    );
  });

  it("schema: aeroporto, CEP, mapa, data da conferência e lista de parceiros, sem oferta nem telefone", async () => {
    loaderData.mockReturnValue(comParceiros());
    render();

    const blocos = await waitFor(() => {
      const b = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) =>
        JSON.parse(s.textContent ?? "{}"),
      );
      expect(b.find((x) => x["@type"] === "ItemList")).toBeTruthy();
      return b;
    });
    const lugar = blocos.find((b) => b["@type"] === "ParkingFacility");
    expect(lugar.address.postalCode).toBe("13030-150");
    expect(lugar.hasMap).toBe("https://maps.google.com/?q=place_id:ChIJ_b");
    expect(lugar.containedInPlace).toEqual({
      "@type": "Airport",
      name: "Aeroporto Internacional de Viracopos",
      iataCode: "VCP",
    });
    const pagina = blocos.find((b) => b["@type"] === "WebPage");
    expect(pagina.dateModified).toBe("2026-12-10");
    expect(pagina.lastReviewed).toBe("2026-12-10");
    const lista = blocos.find((b) => b["@type"] === "ItemList");
    expect(lista.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Virapark", url: `https://movepark.co${VIRAPARK}` },
    ]);
    // Q-021 e ADR-010: telefone, oferta, nota de terceiro e horário seguem fora do schema.
    const texto = JSON.stringify(blocos);
    for (const proibido of [
      "telephone",
      '"Offer"',
      "AggregateOffer",
      '"Product"',
      "aggregateRating",
      "openingHours",
    ]) {
      expect(texto).not.toContain(proibido);
    }
  });

  it("a description abre a prova com a nota do Google quando ela existe", async () => {
    loaderData.mockReturnValue({
      ...comParceiros(),
      google: {
        place_id: "ChIJ_b",
        rating: 4.1,
        user_rating_count: 1403,
        maps_uri: "https://maps.google.com/?cid=1",
        fetched_at: "2026-12-17T10:00:00Z",
        reviews: [],
      },
    });
    render();
    await waitFor(() =>
      expect(document.querySelector('meta[name="description"]')?.getAttribute("content")).toMatch(
        /Nota 4,1 no Google/,
      ),
    );
  });
});
