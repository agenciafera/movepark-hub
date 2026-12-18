import { describe, expect, it } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { RouterProvider, createMemoryRouter } from "react-router-dom";

import type { ListingDetail } from "@/features/listing/api";
import type { PriceUnit } from "@/features/price-index/priceIndex.logic";
import FichaIdiomaPage, { type FichaIdiomaLoaderData } from "@/routes/ficha-idioma";

const PT = "/estacionamentos/aeroporto-viracopos/virapark";
const EN = "/en/airport-parking/viracopos-airport/virapark";

const LISTING = {
  company: { name: "Virapark", slug: "virapark" },
  external_checkout_url: "https://www.virapark.com.br/reservar?aff=mp",
  vaga_photos: [],
  location: {
    id: "loc-1",
    slug: "virapark",
    public_slug: "virapark",
    checkout_mode: "external",
    address: "Antiga Rodovia Santos Dumont, Km 64, Campinas - SP",
    is_24h: true,
    has_shuttle: true,
    shuttle_frequency_minutes: 15,
    shuttle_to_terminal_minutes: 10,
    go2park_enabled: true,
    latitude: -23.0,
    longitude: -47.1,
    google_place_id: null,
    photos: [],
    destination: { city: "Campinas", code: "VCP", public_slug: "aeroporto-viracopos" },
  },
  company_parking_type: { base_price: 0 },
  tipos: [{ code: "covered", name: "Vaga Coberta" }],
  amenities: [{ code: "self_park", name: "Self-park", icon: null, category: "service" }],
  google: null,
} as unknown as ListingDetail;

const SHOWCASE = {
  lowDaily: 24.9,
  highDaily: 40,
  entry: { days: 1, total: 40 },
  offerCount: 2,
  porDuracao: [
    { days: 1, total: 40 },
    { days: 15, total: 373.5 },
  ],
};

const PRECOS = [
  {
    company_slug: "virapark",
    company_name: "Virapark",
    location_slug: "virapark",
    location_name: "Virapark",
    public_path: PT,
    parking_type_code: "covered",
    parking_type_name: "Vaga Coberta",
    checkout_mode: "external",
    review_avg: null,
    review_count: 0,
    has_shuttle: true,
    shuttle_minutes: 10,
    distance_m: 3695,
    min_stay_days: null,
    price_updated_at: "2026-12-03T15:07:47Z",
    prices: [
      { days: 1, total: 40, old_total: null },
      { days: 7, total: 209.3, old_total: null },
    ],
  },
] as PriceUnit[];

function setup(dados: FichaIdiomaLoaderData | "padrao" = "padrao") {
  const data: FichaIdiomaLoaderData =
    dados === "padrao"
      ? {
          locale: "en",
          listing: LISTING,
          destinoIdioma: { slug: "viracopos-airport", rotulo: "Viracopos Airport" },
          caminhoPt: PT,
          precos: PRECOS,
          showcase: SHOWCASE,
          terminais: null,
          comparativo: null,
          vizinhos: [{ nome: "Garageinn", lote: "garageinn", texto: "979 m away" }],
          alternativas: [
            { locale: "pt-BR", caminho: PT },
            { locale: "en", caminho: EN },
          ],
        }
      : dados;
  const router = createMemoryRouter(
    [
      {
        path: "/en/airport-parking/:destino/:lote",
        element: <FichaIdiomaPage />,
        loader: () => data,
      },
    ],
    { initialEntries: [EN] },
  );
  return render(
    <HelmetProvider>
      <RouterProvider router={router} />
    </HelmetProvider>,
  );
}

const noHead = (sel: string) => document.head.querySelector(sel);

describe("ficha de unidade em inglês", () => {
  it("escreve a página em inglês, com H1, abertura e a tabela de preço", async () => {
    setup();
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Virapark: parking near Viracopos Airport (VCP)",
      }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("abertura-da-ficha")).toHaveTextContent(
      "Virapark is a parking lot in Campinas, 3.7 km from Viracopos Airport (VCP)",
    );
    const tabela = screen.getByRole("table", { name: "Price by length of stay" });
    expect(within(tabela).getByText("R$ 209.30")).toBeInTheDocument();
    expect(within(tabela).getByText("R$ 29.90 per day")).toBeInTheDocument();
  });

  // O par que a spec de multilíngue manda conferir junto: página traduzida que canonicaliza
  // para a portuguesa se declara duplicata dela e some do índice.
  it("se autocanonicaliza e fecha o cluster de hreflang com a portuguesa", async () => {
    setup();
    await waitFor(() => expect(noHead('link[rel="canonical"]')).not.toBeNull());
    expect(noHead('link[rel="canonical"]')?.getAttribute("href")).toMatch(new RegExp(`${EN}$`));
    const alt = (lang: string) =>
      noHead(`link[rel="alternate"][hreflang="${lang}"]`)?.getAttribute("href") ?? "";
    expect(alt("en")).toMatch(new RegExp(`${EN}$`));
    expect(alt("pt-BR")).toMatch(new RegExp(`${PT}$`));
    expect(alt("x-default")).toMatch(new RegExp(`${PT}$`));
    expect(document.documentElement.getAttribute("lang")).toBe("en");
  });

  it("emite o FAQPage com as mesmas respostas que estão na tela", async () => {
    setup();
    await waitFor(() =>
      expect(document.head.querySelectorAll('script[type="application/ld+json"]').length).toBe(5),
    );
    const nos = [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((s) =>
      JSON.parse(s.textContent ?? "{}"),
    );
    const faq = nos.find((n) => n["@type"] === "FAQPage");
    for (const q of faq.mainEntity) {
      expect(screen.getByRole("heading", { level: 3, name: q.name })).toBeInTheDocument();
      // A resposta de como reservar repete a nota do bloco de reserva, de propósito.
      expect(screen.getAllByText(q.acceptedAnswer.text).length).toBeGreaterThan(0);
    }
    const pagina = nos.find((n) => n["@type"] === "WebPage");
    expect(pagina.inLanguage).toBe("en");
    expect(pagina.mainEntity["@id"]).toMatch(new RegExp(`${PT}#business$`));
  });

  // O concorrente declara lugar e oferta na página em inglês; a nossa só declarava WebPage.
  it("declara o lugar e a oferta, com o @id da ficha portuguesa e texto em inglês", async () => {
    setup();
    await waitFor(() =>
      expect(document.head.querySelectorAll('script[type="application/ld+json"]').length).toBe(5),
    );
    const nos = [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((s) =>
      JSON.parse(s.textContent ?? "{}"),
    );
    const lugar = nos.find(
      (n) => Array.isArray(n["@type"]) && n["@type"].includes("ParkingFacility"),
    );
    expect(lugar["@id"]).toMatch(new RegExp(`${PT}#business$`));
    expect(lugar.url).toMatch(new RegExp(`${EN}$`));
    expect(lugar.priceRange).toBe("R$ 24.90 - R$ 40.00 per day");
    expect(lugar.amenityFeature.length).toBeGreaterThan(0);
    // Unidade de checkout externo: meio de pagamento é promessa de quem fecha a reserva.
    expect(lugar.paymentAccepted).toBeUndefined();

    const oferta = nos.find((n) => n["@type"] === "Product");
    expect(oferta["@id"]).toMatch(new RegExp(`${PT}#product$`));
    expect(oferta.offers.url).toMatch(new RegExp(`${EN}$`));
    expect(oferta.offers.lowPrice).toBe("24.90");
    expect(oferta.offers.priceSpecification[0].unitText).toBe("day");
    // Externo não afirma estoque, e a página em inglês não mostra avaliação interna.
    expect(oferta.offers.availability).toBeUndefined();
    expect(oferta.aggregateRating).toBeUndefined();
    expect(JSON.stringify([lugar, oferta])).not.toMatch(/diária|"dias?"/);
  });

  // ADR-009: checkout externo sai para o site do parceiro, sem promessa da Movepark.
  it("leva a reserva externa ao site do estacionamento e diz de quem são as regras", async () => {
    setup();
    const botao = await screen.findByRole("link", { name: /Book on virapark\.com\.br/ });
    expect(botao).toHaveAttribute("href", "https://www.virapark.com.br/reservar?aff=mp");
    expect(screen.getByTestId("external-checkout-note")).toHaveTextContent(
      "Cancellation, changes and support follow the lot's terms.",
    );
    expect(screen.getByRole("link", { name: /in Portuguese/ })).toHaveAttribute("href", PT);
  });

  it("liga as vizinhas na ficha em inglês e o destino na página em inglês", async () => {
    setup();
    expect(await screen.findByRole("link", { name: "Garageinn" })).toHaveAttribute(
      "href",
      "/en/airport-parking/viracopos-airport/garageinn",
    );
    const migalha = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(migalha).getByRole("link", { name: "Viracopos Airport (VCP)" })).toHaveAttribute(
      "href",
      "/en/airport-parking/viracopos-airport",
    );
  });

  it("marca as seções que o gêmeo Markdown lê", async () => {
    const { container } = setup();
    await screen.findByRole("heading", { level: 1 });
    expect(container.querySelector("[data-ficha-idioma]")).not.toBeNull();
    const ids = [...container.querySelectorAll("section[data-md]")].map((s) => s.id);
    expect(ids).toEqual([
      "booking",
      "resumo",
      "precos",
      "pontos",
      "como-chegar",
      "faq",
      "",
      "sobre-os-dados",
    ]);
  });

  it("sem dado do loader, mostra a página de não encontrado sem indexar", async () => {
    setup(null);
    expect(await screen.findByText("We could not find this parking lot")).toBeInTheDocument();
    await waitFor(() =>
      expect(noHead('meta[name="robots"]')?.getAttribute("content")).toBe("noindex"),
    );
  });
});
