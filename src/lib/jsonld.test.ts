import { describe, expect, it } from "vitest";
import type { ListingDetail } from "@/features/listing/api";
import type { GooglePlaceSnapshot } from "@/types/domain";
import {
  blogPostingSchema,
  breadcrumbSchema,
  destinationOffersSchema,
  destinationSchema,
  faqSchema,
  itemListSchema,
  parkingFacilitySchema,
  localBusinessSchema,
  priceTableOffersSchema,
  productOfferSchema,
  youTubeVideoSchema,
  datasetSchema,
  organizationSchema,
  webApplicationSchema,
  webPageSchema,
  webSiteSchema,
  SITE_ID,
} from "./jsonld";

type Overrides = {
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  description?: string | null;
  review_avg?: number | null;
  review_count?: number;
  photos?: string[];
  tipos?: { photos: string[] }[];
  base_price?: number;
  checkout_mode?: "hub" | "external";
  google?: GooglePlaceSnapshot | null;
};

function makeListing(o: Overrides = {}): ListingDetail {
  // usa "key in o" pra honrar override explícito como null (??  cairia no default)
  const address = "address" in o ? o.address : "Rua X, 100";
  const latitude = "latitude" in o ? o.latitude : -23.5;
  const longitude = "longitude" in o ? o.longitude : -46.6;
  const description = "description" in o ? o.description : "Coberta e segura";
  return {
    company: { slug: "aeropark", name: "Aeropark" },
    location: {
      name: "Aeroporto Guarulhos",
      slug: "aeroporto-guarulhos",
      public_slug: "aeropark",
      public_name: "Aeropark - Estacionamento Aeroporto Guarulhos",
      destination: { public_slug: "aeroporto-guarulhos" },
      checkout_mode: o.checkout_mode ?? "hub",
      phone: "+551130000000",
      email: "contato@aeropark",
      address,
      latitude,
      longitude,
      review_avg: "review_avg" in o ? o.review_avg : null,
      review_count: o.review_count ?? 0,
      photos: o.photos ?? [],
    },
    parking_type: { name: "Vaga Coberta", code: "covered", description },
    company_parking_type: { base_price: o.base_price ?? 30 },
    google: "google" in o ? o.google : null,
    tipos: o.tipos ?? [],
    // demais campos de ListingDetail não são usados pelos schemas
  } as unknown as ListingDetail;
}

describe("localBusinessSchema", () => {
  it("LocalBusiness não leva isPartOf, que é propriedade de CreativeWork", () => {
    // O Semrush acusava as 9 fichas auditadas em 02/10/2026 (Conteúdo 65).
    expect((localBusinessSchema(makeListing()) as Record<string, unknown>).isPartOf).toBeUndefined();
  });

  it("monta LocalBusiness/ParkingFacility com url canônica do hub", () => {
    const s = localBusinessSchema(makeListing());
    expect(s["@type"]).toEqual(["LocalBusiness", "ParkingFacility"]);
    // Uma ficha por estacionamento: o nome e a URL do schema são os mesmos do H1 e do
    // canonical, sem o tipo de vaga.
    expect(s.name).toBe("Aeropark - Estacionamento Aeroporto Guarulhos");
    expect(s.url).toBe("https://movepark.co/estacionamentos/aeroporto-guarulhos/aeropark");
    expect(s.address).toMatchObject({ "@type": "PostalAddress", addressCountry: "BR" });
    expect(s.geo).toMatchObject({ "@type": "GeoCoordinates", latitude: -23.5 });
  });

  it("omite address e geo quando ausentes", () => {
    const s = localBusinessSchema(makeListing({ address: null, latitude: null, longitude: null }));
    expect(s.address).toBeUndefined();
    expect(s.geo).toBeUndefined();
  });

  it("inclui image com as fotos da unidade quando há fotos; omite quando não há", () => {
    const fotos = ["https://cdn/p1.jpg", "https://cdn/p2.jpg"];
    expect(localBusinessSchema(makeListing({ photos: fotos })).image).toEqual(fotos);
    expect(localBusinessSchema(makeListing()).image).toBeUndefined();
  });

  it("usa o resumo TLDR como description quando fornecido (senão a descrição do tipo)", () => {
    expect(localBusinessSchema(makeListing()).description).toBe("Coberta e segura");
    expect(localBusinessSchema(makeListing(), { description: "Resumo TLDR." }).description).toBe(
      "Resumo TLDR.",
    );
  });
});

/**
 * Casos que esperam o `Product` publicado. Falha alto em vez de espalhar `!`, porque o nó nulo
 * tem describe próprio: se um caso destes começar a devolver nulo, o erro é aqui e não um
 * `undefined` silencioso três linhas abaixo.
 */
function produto(...args: Parameters<typeof productOfferSchema>) {
  const s = productOfferSchema(...args);
  if (!s) throw new Error("esperava Product publicado, veio null");
  return s;
}

describe("productOfferSchema", () => {
  it("usa base_price com 2 casas e moeda BRL", () => {
    const s = produto(makeListing());
    expect(s["@type"]).toBe("Product");
    expect(s.offers).toMatchObject({
      "@type": "Offer",
      priceCurrency: "BRL",
      price: "30.00",
      availability: "https://schema.org/InStock",
    });
  });

  it("sem avaliações não inclui aggregateRating nem review", () => {
    const s = produto(makeListing());
    expect(s.aggregateRating).toBeUndefined();
    expect(s.review).toBeUndefined();
  });

  it("nao deixa a nota do Google virar aggregateRating: o Google proibe marcar avaliacao de outro site como sua", () => {
    const s = produto(
      makeListing({
        review_avg: null,
        review_count: 0,
        google: {
          place_id: "ChIJ_x",
          rating: 4.8,
          user_rating_count: 500,
          maps_uri: "https://maps.google.com/?cid=1",
          reviews: [],
          fetched_at: new Date().toISOString(),
        },
      }),
    );
    expect(s.aggregateRating).toBeUndefined();
    expect(JSON.stringify(s)).not.toContain("aggregateRating");
  });

  it("inclui image (exigido pelo rich result de Product) quando há fotos", () => {
    const fotos = ["https://cdn/p1.jpg"];
    expect(produto(makeListing({ photos: fotos })).image).toEqual(fotos);
    expect(produto(makeListing()).image).toBeUndefined();
  });

  it("usa o resumo TLDR como description quando fornecido", () => {
    expect(produto(makeListing(), [], { description: "Resumo TLDR." }).description).toBe(
      "Resumo TLDR.",
    );
    expect(produto(makeListing()).description).toBe("Coberta e segura");
  });

  it("com avaliações inclui AggregateRating (regra self-serving do Google)", () => {
    const s = produto(makeListing({ review_avg: 4.8, review_count: 248 }));
    expect(s.aggregateRating).toMatchObject({
      "@type": "AggregateRating",
      ratingValue: 4.8,
      reviewCount: 248,
      bestRating: 5,
    });
  });

  /**
   * Piso de volume (Conteúdo 30): `AggregateRating` com `reviewCount: 1` acende a estrela do
   * Google sobre uma opinião, e é esse número que a IA repete depois.
   */
  it("abaixo do piso de volume não publica nota nem review[]", () => {
    const s = produto(makeListing({ review_avg: 5, review_count: 2 }), [
      { author: "Ana", rating: 5, comment: "Ótimo", date: "2026-06-01T10:00:00Z" },
    ]);
    expect(s.aggregateRating).toBeUndefined();
    expect(s.review).toBeUndefined();
  });

  it("inclui review[] quando há reviews e avaliações", () => {
    const s = produto(makeListing({ review_avg: 5, review_count: 9 }), [
      { author: "Ana", rating: 5, comment: "Ótimo", date: "2026-06-01T10:00:00Z" },
    ]);
    expect(s.review).toHaveLength(1);
    expect(s.review![0]).toMatchObject({
      "@type": "Review",
      author: { "@type": "Person", name: "Ana" },
      datePublished: "2026-06-01",
      reviewRating: { "@type": "Rating", ratingValue: 5, bestRating: 5 },
      reviewBody: "Ótimo",
    });
  });

  it("ignora review[] quando não há avaliações publicadas", () => {
    const s = produto(makeListing({ review_count: 0 }), [
      { author: "X", rating: 4, comment: "y", date: "2026-06-01T10:00:00Z" },
    ]);
    expect(s.review).toBeUndefined();
  });
});

/**
 * ADR-009 no dado estruturado (regressão de 12/08/2026).
 *
 * A doc de `parkingFacilitySchema` já dizia que `Offer` é promessa e que o ADR vale para schema
 * igual vale para tela. O `productOfferSchema` não cumpria.
 */
describe("productOfferSchema · unidade externa", () => {
  it("não publica aggregateRating de avaliação que a página esconde", () => {
    const s = produto(
      makeListing({ checkout_mode: "external", review_avg: 5, review_count: 1 }),
    );
    expect(s.aggregateRating).toBeUndefined();
    expect(s.review).toBeUndefined();
  });

  it("cala sobre o estoque, porque quem controla a vaga é o parceiro", () => {
    const s = produto(makeListing({ checkout_mode: "external" }));
    expect(s.offers).toMatchObject({ price: "30.00", priceCurrency: "BRL" });
    expect((s.offers as { availability?: string }).availability).toBeUndefined();
  });

  it("mantém o preço, que é informação da unidade e a página mostra", () => {
    const s = produto(makeListing({ checkout_mode: "external", base_price: 24.9 }));
    expect((s.offers as { price?: string }).price).toBe("24.90");
  });
});

describe("productOfferSchema · preço zero", () => {
  it("omite offers inteiro em vez de publicar R$ 0,00", () => {
    // Offer sem `price` é inválida para o Google, então não dá para emitir a oferta muda. Sem
    // preço não há oferta. As unidades espelhadas têm base_price = 0.
    const s = produto(makeListing({ base_price: 0, review_avg: 4.5, review_count: 10 }));
    expect(s.offers).toBeUndefined();
  });
});

/**
 * Regressão de 19/08/2026 (Search Console: "Especifique offers, review ou aggregateRating").
 *
 * O gate do ADR-009 tirou a oferta falsa e a nota escondida, e deixou a casca: um `Product` só
 * com nome, descrição e foto. As dezessete páginas de unidade do sitemap caíam nesse caso, todas
 * de checkout externo com `base_price = 0`, e o Google reprovava o item inteiro.
 */
describe("productOfferSchema · nó sem nada que qualifique", () => {
  it("devolve null quando não há preço nem nota, em vez de um Product inválido", () => {
    expect(productOfferSchema(makeListing({ base_price: 0, review_count: 0 }))).toBeNull();
  });

  it("é exatamente o caso da unidade externa em produção", () => {
    // Externa derruba `reviews` por capacidade, e o espelho de preço deixa base_price = 0.
    const s = productOfferSchema(
      makeListing({ checkout_mode: "external", base_price: 0, review_avg: 5, review_count: 1 }),
    );
    expect(s).toBeNull();
  });

  it("publica quando sobra ao menos uma das três: só nota basta", () => {
    const s = produto(makeListing({ base_price: 0, review_avg: 4.9, review_count: 30 }));
    expect(s.offers).toBeUndefined();
    expect(s.aggregateRating).toBeDefined();
  });

  it("publica quando sobra ao menos uma das três: só preço basta", () => {
    const s = produto(makeListing({ base_price: 24.9, review_count: 0 }));
    expect(s.aggregateRating).toBeUndefined();
    expect(s.offers).toBeDefined();
  });
});

/**
 * A oferta vinda do motor de preço (19/08/2026).
 *
 * `base_price` é campo de catálogo que ninguém preencheu nas espelhadas e que `simulate_price`
 * nem lê. Apagar o nó resolvia o erro do Search Console jogando fora um preço que existe; a
 * faixa do motor devolve o `Product` válido com o mesmo número que o card mostra.
 */
describe("productOfferSchema · faixa do motor de preço", () => {
  const faixa = {
    lowDaily: 21.12,
    entry: { days: 1, total: 119.2 },
    highDaily: 119.2,
    offerCount: 4,
    porDuracao: [
      { days: 1, total: 119.2 },
      { days: 7, total: 475.23 },
      { days: 15, total: 554.4 },
      { days: 30, total: 633.6 },
    ],
  };

  it("publica AggregateOffer com a faixa de diária, mesmo com base_price zero", () => {
    const s = produto(makeListing({ base_price: 0, checkout_mode: "external" }), [], {
      showcase: faixa,
    });
    expect(s.offers).toMatchObject({
      "@type": "AggregateOffer",
      priceCurrency: "BRL",
      lowPrice: "21.12",
      highPrice: "119.20",
      offerCount: 4,
    });
  });

  it("continua calando sobre estoque na externa, porque a vaga é do parceiro", () => {
    const s = produto(makeListing({ base_price: 0, checkout_mode: "external" }), [], {
      showcase: faixa,
    });
    expect((s.offers as { availability?: string }).availability).toBeUndefined();
  });

  it("na unidade própria afirma InStock, que ali é verdade", () => {
    const s = produto(makeListing({ base_price: 0 }), [], { showcase: faixa });
    expect((s.offers as { availability?: string }).availability).toBe(
      "https://schema.org/InStock",
    );
  });

  it("a faixa manda sobre base_price, para não existirem dois preços diferentes", () => {
    const s = produto(makeListing({ base_price: 30 }), [], { showcase: faixa });
    expect(s.offers).toMatchObject({ "@type": "AggregateOffer", lowPrice: "21.12" });
  });

  it("sem faixa, base_price segue de reserva como Offer simples", () => {
    const s = produto(makeListing({ base_price: 30 }));
    expect(s.offers).toMatchObject({ "@type": "Offer", price: "30.00" });
  });

  it("o nó nulo continua de rede quando não há faixa, nem base_price, nem nota", () => {
    expect(productOfferSchema(makeListing({ base_price: 0 }), [], { showcase: null })).toBeNull();
  });
});

/**
 * Caminho relativo do legado (`/Estacionamentos/...`) é o formato de metade das unidades. Em
 * JSON-LD o buscador não resolve URL relativa, e `image` é campo exigido no Product.
 */
describe("image absoluta", () => {
  it("prefixa o host no caminho relativo e não mexe no que já é absoluto", () => {
    const fotos = ["/Estacionamentos/x/1.webp", "https://cdn.exemplo/2.jpg"];
    const esperado = ["https://movepark.co/Estacionamentos/x/1.webp", "https://cdn.exemplo/2.jpg"];
    expect(produto(makeListing({ photos: fotos })).image).toEqual(esperado);
    expect(localBusinessSchema(makeListing({ photos: fotos })).image).toEqual(esperado);
  });

  // 05/11/2026: cada tipo de vaga pode ter fotos próprias, e a ficha mostra as do tipo
  // escolhido. O schema descreve o estacionamento inteiro, então leva as de todos os tipos.
  it("junta as fotos da unidade e as de cada tipo de vaga, sem repetir", () => {
    const listing = makeListing({
      photos: ["/Estacionamentos/x/fachada.avif"],
      tipos: [
        { photos: ["/Estacionamentos/x/patio.avif"] },
        { photos: ["/Estacionamentos/x/toldo.avif", "/Estacionamentos/x/fachada.avif"] },
      ],
    });
    const esperado = [
      "https://movepark.co/Estacionamentos/x/fachada.avif",
      "https://movepark.co/Estacionamentos/x/patio.avif",
      "https://movepark.co/Estacionamentos/x/toldo.avif",
    ];
    expect(localBusinessSchema(listing).image).toEqual(esperado);
    expect(produto(listing).image).toEqual(esperado);
  });
});

/**
 * Mesmo defeito de `productOfferSchema`, na vitrine do destino: parceiro sem preço na matriz
 * do build virava um `Product` só com nome, descrição e URL, que o Google reprova.
 */
describe("destinationOffersSchema · parceiro sem preço", () => {
  const comPreco = {
    name: "Aeropark",
    url: "/p/aeropark/gru/covered",
    price: { lowPrice: 18.9, highPrice: 447, offerCount: 4, guaranteedSpot: false },
  };

  it("entra como ParkingFacility, não como Product mudo", () => {
    const s = destinationOffersSchema({
      partners: [{ name: "Sem Preço", url: "/p/x/y/covered", price: null }],
      mapped: [],
    });
    const item = s[0] as { "@type": string; offers?: unknown };
    expect(item["@type"]).toBe("ParkingFacility");
    expect(item.offers).toBeUndefined();
  });

  it("publica image absoluta, que o Google pede no Product", () => {
    const s = destinationOffersSchema({
      partners: [{ ...comPreco, image: "/Estacionamentos/x/1.webp" }],
      mapped: [],
    });
    const item = s[0] as { image?: string[] };
    expect(item.image).toEqual(["https://movepark.co/Estacionamentos/x/1.webp"]);
  });

  it("sem capa cadastrada, omite image em vez de publicar caminho vazio", () => {
    const s = destinationOffersSchema({ partners: [{ ...comPreco, image: null }], mapped: [] });
    expect((s[0] as { image?: string[] }).image).toBeUndefined();
  });

  it("com porDuracao, low e high são a diária e a escada diz a janela", () => {
    const s = destinationOffersSchema({
      partners: [
        {
          ...comPreco,
          price: {
            lowPrice: 76.3,
            highPrice: 420,
            offerCount: 2,
            guaranteedSpot: false,
            porDuracao: [
              { days: 7, total: 76.3 },
              { days: 30, total: 199.9 },
            ],
          },
        },
      ],
      mapped: [],
    });
    const item = s[0] as {
      offers?: {
        lowPrice: string;
        highPrice: string;
        priceSpecification?: { price: string; eligibleQuantity: { minValue: number } }[];
      };
    };
    // 76,30 em 7 dias é R$ 10,90/dia. 199,90 em 30 é R$ 6,66/dia. Não é diária de 76 a 420.
    expect(item.offers?.lowPrice).toBe("6.66");
    expect(item.offers?.highPrice).toBe("10.90");
    expect(item.offers?.priceSpecification).toEqual([
      expect.objectContaining({
        price: "10.90",
        eligibleQuantity: expect.objectContaining({ minValue: 7, maxValue: 29 }),
      }),
      expect.objectContaining({
        price: "6.66",
        eligibleQuantity: expect.objectContaining({ minValue: 30 }),
      }),
    ]);
  });

  it("quem tem preço segue como Product com AggregateOffer", () => {
    const s = destinationOffersSchema({ partners: [comPreco], mapped: [] });
    const item = s[0] as { "@type": string; offers?: { lowPrice: string } };
    expect(item["@type"]).toBe("Product");
    expect(item.offers?.lowPrice).toBe("18.90");
  });

  it("vagas do mesmo lote viram um item só, porque o item da lista é a URL", () => {
    // Guarulhos publicava 19 itens para 15 fichas, e o teste de resultados ricos reprovava
    // a lista inteira com "Identical property values given, but unique values are required".
    const s = destinationOffersSchema({
      partners: [
        { ...comPreco, name: "Aeropark", variant: "Vaga Coberta" },
        {
          ...comPreco,
          name: "Aeropark",
          variant: "Vaga Descoberta",
          price: { lowPrice: 15.9, highPrice: 380, offerCount: 4, guaranteedSpot: false },
        },
      ],
      mapped: [],
    });

    expect(s).toHaveLength(1);
    const item = s[0] as { name: string; offers?: { lowPrice: string; highPrice: string; offerCount: number } };
    expect(item.name).toBe("Aeropark");
    expect(item.offers?.lowPrice).toBe("15.90");
    expect(item.offers?.highPrice).toBe("447.00");
    expect(item.offers?.offerCount).toBe(8);
  });

  it("lote mapeado que já é parceiro não repete a ficha na lista", () => {
    const s = destinationOffersSchema({
      partners: [comPreco],
      mapped: [{ name: "Aeropark", url: "/p/aeropark/gru/covered" }],
    });
    expect(s).toHaveLength(1);
  });

  it("nenhum item da lista fica sem offers, review nem aggregateRating", () => {
    const s = destinationOffersSchema({
      partners: [comPreco, { name: "Sem Preço", url: "/p/x/y/covered", price: null }],
      mapped: [{ name: "Lote mapeado", url: "/estacionamento/z" }],
    });
    const produtosMudos = (s as { "@type": string; offers?: unknown }[]).filter(
      (item) => item["@type"] === "Product" && !item.offers,
    );
    expect(produtosMudos).toHaveLength(0);
  });
});

describe("breadcrumbSchema", () => {
  it("numera as posições a partir de 1", () => {
    const s = breadcrumbSchema([
      { name: "Home", url: "https://movepark.co" },
      { name: "Busca", url: "https://movepark.co/search" },
    ]);
    expect(s["@type"]).toBe("BreadcrumbList");
    expect(s.itemListElement).toHaveLength(2);
    expect(s.itemListElement[0]).toMatchObject({ position: 1, name: "Home" });
    expect(s.itemListElement[1]).toMatchObject({ position: 2, item: "https://movepark.co/search" });
  });
});

describe("itemListSchema", () => {
  it("monta ItemList numerando posições a partir de 1", () => {
    const s = itemListSchema([
      { name: "Aeroporto de Guarulhos", url: "https://movepark.co/destinos/aeroporto-de-guarulhos" },
      { name: "Congonhas", url: "https://movepark.co/destinos/congonhas" },
    ]);
    expect(s["@type"]).toBe("ItemList");
    expect(s.itemListElement).toHaveLength(2);
    expect(s.itemListElement[0]).toMatchObject({
      "@type": "ListItem",
      position: 1,
      name: "Aeroporto de Guarulhos",
      url: "https://movepark.co/destinos/aeroporto-de-guarulhos",
    });
    expect(s.itemListElement[1]).toMatchObject({ position: 2, name: "Congonhas" });
  });
});

describe("destinationSchema", () => {
  const base = {
    name: "Aeroporto de Guarulhos",
    slug: "aeroporto-de-guarulhos",
    city: "Guarulhos",
    state: "SP" as string | null,
    country: "BR",
    latitude: -23.43,
    longitude: -46.47,
    meta_description: "Estacionamento perto do GRU.",
  };

  it("monta Place com a url pública de /estacionamentos e endereço/geo", () => {
    const s = destinationSchema(base);
    expect(s["@type"]).toBe("Place");
    expect(s.name).toBe("Aeroporto de Guarulhos");
    expect(s.url).toBe("https://movepark.co/estacionamentos/aeroporto-de-guarulhos");
    expect(s.description).toBe("Estacionamento perto do GRU.");
    expect(s.address).toMatchObject({
      "@type": "PostalAddress",
      addressLocality: "Guarulhos",
      addressRegion: "SP",
      addressCountry: "BR",
    });
    expect(s.geo).toMatchObject({
      "@type": "GeoCoordinates",
      latitude: -23.43,
      longitude: -46.47,
    });
  });

  it("prefere o public_slug quando existe: o slug interno vira 301 e canonical em loop", () => {
    const s = destinationSchema({ ...base, public_slug: "aeroporto-guarulhos" });
    expect(s.url).toBe("https://movepark.co/estacionamentos/aeroporto-guarulhos");
  });

  it("aeroporto ganha o subtipo Airport e o código IATA", () => {
    const s = destinationSchema({ ...base, type: "airport", code: "GRU" });
    expect(s["@type"]).toEqual(["Place", "Airport"]);
    expect(s.iataCode).toBe("GRU");
  });

  it("destino que não é aeroporto segue Place puro, sem iataCode", () => {
    const s = destinationSchema({ ...base, type: "bus_terminal", code: "tiete" });
    expect(s["@type"]).toBe("Place");
    expect(s.iataCode).toBeUndefined();
  });

  it("código sem cara de IATA não vira iataCode nem em aeroporto", () => {
    const s = destinationSchema({ ...base, type: "airport", code: "centro-sp" });
    expect(s["@type"]).toEqual(["Place", "Airport"]);
    expect(s.iataCode).toBeUndefined();
  });

  it("omite description e addressRegion quando ausentes", () => {
    const s = destinationSchema({ ...base, state: null, meta_description: null });
    expect(s.description).toBeUndefined();
    expect(s.address.addressRegion).toBeUndefined();
  });

  it("inclui image (várias proporções) quando há hero; omite quando vazio/ausente", () => {
    const imgs = ["https://cdn/hero-1200x630.jpg", "https://cdn/hero-1200x1200.jpg"];
    expect(destinationSchema({ ...base, image: imgs }).image).toEqual(imgs);
    expect(destinationSchema({ ...base, image: [] }).image).toBeUndefined();
    expect(destinationSchema(base).image).toBeUndefined();
  });

  it("aeroporto conhecido ganha sameAs pro QID da Wikidata", () => {
    const s = destinationSchema({ ...base, type: "airport", code: "GRU" });
    expect(s.sameAs).toBe("https://www.wikidata.org/wiki/Q385406");
  });

  it("sem QID mapeado (código desconhecido, ou destino que não é aeroporto), sameAs some", () => {
    expect(destinationSchema({ ...base, type: "airport", code: "ZZZ" }).sameAs).toBeUndefined();
    expect(destinationSchema({ ...base, type: "bus_terminal", code: "tiete" }).sameAs).toBeUndefined();
  });
});

describe("webPageSchema · speakable", () => {
  it("sem speakable, o campo não sai", () => {
    const s = webPageSchema({ url: "https://hub.movepark.co/faq/posso-cancelar", name: "Posso cancelar?" });
    expect(s.speakable).toBeUndefined();
  });

  it("com speakable, aponta pergunta e resposta pelo atributo data-speakable, não por classe", () => {
    const s = webPageSchema({
      url: "https://hub.movepark.co/faq/posso-cancelar",
      name: "Posso cancelar?",
      speakable: true,
    });
    expect(s.speakable).toMatchObject({
      "@type": "SpeakableSpecification",
      cssSelector: ['[data-speakable="question"]', '[data-speakable="answer"]'],
    });
  });
});

describe("faqSchema", () => {
  it("monta FAQPage com Question/Answer", () => {
    const s = faqSchema([{ question: "Posso cancelar?", answer: "Sim." }]);
    expect(s["@type"]).toBe("FAQPage");
    expect(s.mainEntity[0]).toMatchObject({
      "@type": "Question",
      name: "Posso cancelar?",
      acceptedAnswer: { "@type": "Answer", text: "Sim." },
    });
  });
});

describe("blogPostingSchema: autor", () => {
  const base = { title: "t", slug: "s", publishedAt: "2026-01-01T00:00:00Z" };

  it("nome próprio assina como Person; sem autor, assina a casa", () => {
    expect(blogPostingSchema({ ...base, authorName: "Diego Guedes" }).author).toEqual({
      "@type": "Person",
      name: "Diego Guedes",
    });
    expect(blogPostingSchema(base).author).toEqual({ "@type": "Organization", name: "Movepark" });
  });
});

describe("blogPostingSchema: imagem", () => {
  const base = { title: "t", slug: "s", publishedAt: "2026-01-01T00:00:00Z" };

  it("capa do bucket entra como está, sem duplicar o host", () => {
    // O bug: `${SITE_URL}${image}` com uma URL já absoluta produzia
    // "https://movepark.cohttps://…" nos 94 posts.
    const url = "https://mgaigbezdalbyuqiofcf.supabase.co/storage/v1/object/public/assets/blog/a.jpg";
    expect(blogPostingSchema({ ...base, image: url }).image).toBe(url);
  });

  it("caminho relativo ainda ganha o host", () => {
    expect(blogPostingSchema({ ...base, image: "/og/home.jpg" }).image).toBe(
      "https://movepark.co/og/home.jpg",
    );
    expect(blogPostingSchema({ ...base, image: "og/home.jpg" }).image).toBe(
      "https://movepark.co/og/home.jpg",
    );
  });

  it("sem capa, o campo não aparece", () => {
    expect(blogPostingSchema(base).image).toBeUndefined();
  });
});

describe("parkingFacilitySchema · lote mapeado (E0.17-f · ADR-010)", () => {
  const base = {
    name: "Talentos Park",
    url: "/estacionamentos/aeroporto-recife/talentos-park",
    latitude: -8.1309368,
    longitude: -34.9156297,
    address: "R. Projetada, 169 - Boa Viagem, Recife - PE, 51150-650",
    city: "Recife",
    state: "PE",
    country: "BR",
  };

  it("é ParkingFacility com geo, endereço estruturado e URL absoluta", () => {
    const s = parkingFacilitySchema(base);
    expect(s["@type"]).toBe("ParkingFacility");
    expect(s.geo).toEqual({
      "@type": "GeoCoordinates",
      latitude: -8.1309368,
      longitude: -34.9156297,
    });
    expect(s.address).toEqual({
      "@type": "PostalAddress",
      streetAddress: base.address,
      addressLocality: "Recife",
      addressRegion: "PE",
      addressCountry: "BR",
    });
    expect(s.url).toBe("https://movepark.co/estacionamentos/aeroporto-recife/talentos-park");
  });

  // O que o schema NÃO emite é a parte decidida. Se algum destes campos aparecer, o Hub
  // passa a afirmar ao Google uma coisa que não verificou (horário), que não existe
  // (avaliação), ou que não pode prometer (oferta, ADR-009). Telefone é Q-021.
  it("não emite oferta, preço, horário, avaliação nem telefone", () => {
    const s = parkingFacilitySchema(base) as Record<string, unknown>;
    expect(s.offers).toBeUndefined();
    expect(s.priceRange).toBeUndefined();
    expect(s.openingHoursSpecification).toBeUndefined();
    expect(s.aggregateRating).toBeUndefined();
    expect(s.telephone).toBeUndefined();
    expect(JSON.stringify(s)).not.toMatch(/offer|price|openingHours|aggregateRating|telephone/i);
  });

  it("endereço vazio não vira string vazia no schema", () => {
    expect(parkingFacilitySchema({ ...base, address: null }).address.streetAddress).toBeUndefined();
  });

  it("amenidades viram LocationFeatureSpecification, e a lista vazia some", () => {
    expect(parkingFacilitySchema(base).amenityFeature).toBeUndefined();
    expect(parkingFacilitySchema({ ...base, amenities: [] }).amenityFeature).toBeUndefined();
    expect(parkingFacilitySchema({ ...base, amenities: ["coberto"] }).amenityFeature).toEqual([
      { "@type": "LocationFeatureSpecification", name: "coberto", value: true },
    ]);
  });
});

describe("youTubeVideoSchema", () => {
  const base = {
    videoId: "ZkbAd7B6CIo",
    name: "Movepark: o seu parceiro de estacionamento",
    description: "Apresentação da Movepark em 24 segundos.",
    uploadDate: "2024-03-21T07:19:34-07:00",
    duration: "PT24S",
    pageUrl: "https://movepark.co/seja-parceiro",
  };

  // O alerta do Search Console de 20/08/2026 era exatamente a falta deste campo.
  it("emite os quatro campos obrigatórios do Google", () => {
    const s = youTubeVideoSchema(base) as Record<string, unknown>;
    expect(s.thumbnailUrl).toBeTruthy();
    expect(s.name).toBeTruthy();
    expect(s.description).toBeTruthy();
    expect(s.uploadDate).toBeTruthy();
  });

  it("usa a miniatura grande do YouTube, não a de 480px", () => {
    // hqdefault tem 480 de largura e o Google pede 1200 para o resultado rico: entregaria o
    // dado e perderia a vitrine.
    const s = youTubeVideoSchema(base);
    expect(s.thumbnailUrl).toBe("https://i.ytimg.com/vi/ZkbAd7B6CIo/maxresdefault.jpg");
    expect(s.thumbnailUrl).not.toContain("hqdefault");
  });

  it("a miniatura e o embed são absolutos", () => {
    const s = youTubeVideoSchema(base);
    expect(s.thumbnailUrl).toMatch(/^https:\/\//);
    expect(s.embedUrl).toBe("https://www.youtube.com/embed/ZkbAd7B6CIo");
  });

  it("aponta para a página nossa que exibe o vídeo", () => {
    expect(youTubeVideoSchema(base).mainEntityOfPage).toEqual({
      "@type": "WebPage",
      "@id": "https://movepark.co/seja-parceiro",
    });
  });

  it("duração é opcional e some quando não vem", () => {
    const semDuracao = { ...base, duration: undefined };
    expect(youTubeVideoSchema(semDuracao).duration).toBeUndefined();
  });
});

describe("escada de preço no AggregateOffer", () => {
  it("emite UnitPriceSpecification por janela de diárias, com a faixa elegível", () => {
    // O fixture `faixa` acima tem porDuracao 1/7/15/30. A escada vira 4 degraus:
    // 1 a 6 dias na diária avulsa, 7 a 14, 15 a 29 e 30 sem teto.
    const escadaCompleta = {
      lowDaily: 21.12,
      entry: { days: 1, total: 119.2 },
      highDaily: 119.2,
      offerCount: 4,
      porDuracao: [
        { days: 1, total: 119.2 },
        { days: 7, total: 475.23 },
        { days: 15, total: 554.4 },
        { days: 30, total: 633.6 },
      ],
    };
    const schema = productOfferSchema(makeListing({ checkout_mode: "hub" }), [], {
      showcase: escadaCompleta,
    });
    const escada = schema?.offers?.priceSpecification;
    expect(escada).toHaveLength(4);
    expect(escada?.[0]).toMatchObject({
      "@type": "UnitPriceSpecification",
      price: "119.20",
      priceCurrency: "BRL",
      eligibleQuantity: { minValue: 1, maxValue: 6 },
    });
    expect(escada?.[3]).toMatchObject({
      price: "21.12",
      eligibleQuantity: { minValue: 30 },
    });
    expect(escada?.[3]?.eligibleQuantity?.maxValue).toBeUndefined();
  });

  it("tabela de degrau único fica sem escada: faixa sozinha já diz tudo", () => {
    const schema = productOfferSchema(makeListing({ checkout_mode: "hub" }), [], {
      showcase: { lowDaily: 27.9, entry: { days: 7, total: 195.3 }, highDaily: 27.9, offerCount: 1, porDuracao: [{ days: 7, total: 195.3 }] },
    });
    expect(schema?.offers?.priceSpecification).toBeUndefined();
  });
});

describe("organizationSchema", () => {
  it("carrega as redes oficiais, o contato e o slogan da garantia", () => {
    const s = organizationSchema();
    expect(s.sameAs).toContain("https://www.instagram.com/moveparkestacionamento");
    expect(s.contactPoint).toMatchObject({ "@type": "ContactPoint", email: "contato@movepark.co" });
    expect(s.slogan).toBe("Vaga garantida ou realocamos e cobrimos a diferença.");
  });

  it("assina com a identidade legal: razão social e CNPJ", () => {
    const s = organizationSchema();
    expect(s.legalName).toBe("Movepark Tecnologia Ltda");
    expect(s.taxID).toBe("68.183.164/0001-35");
  });
});

describe("webSiteSchema", () => {
  it("ensina a montar a busca com o mesmo parâmetro que o app usa", () => {
    const s = webSiteSchema();
    expect(s.potentialAction.target.urlTemplate).toContain("/search?dest={dest}");
    expect(s.potentialAction["query-input"]).toBe("required name=dest");
  });
});

describe("datasetSchema", () => {
  it("licencia o índice como CC-BY, grátis, com a data do build", () => {
    const s = datasetSchema({ dateModified: "2026-08-26" });
    expect(s.license).toBe("https://creativecommons.org/licenses/by/4.0/");
    expect(s.isAccessibleForFree).toBe(true);
    expect(s.dateModified).toBe("2026-08-26");
    expect(s.distribution?.map((d: { contentUrl: string }) => d.contentUrl)).toContain(
      "https://movepark.co/llms-full.txt",
    );
  });

  it("distribui o mesmo índice em JSON, Markdown e texto, com o JSON na frente", () => {
    const s = datasetSchema({ dateModified: "2026-08-26" });
    const urls = s.distribution?.map((d: { contentUrl: string }) => d.contentUrl);
    // O JSON é a forma mais rica: quem lê o Dataset para consumir precisa achar ele primeiro.
    expect(urls?.[0]).toBe("https://movepark.co/precos.json");
    expect(urls).toEqual([
      "https://movepark.co/precos.json",
      "https://movepark.co/precos.md",
      "https://movepark.co/llms-full.txt",
    ]);
    expect(
      s.distribution?.find((d: { contentUrl: string }) => d.contentUrl.endsWith(".json")),
    ).toMatchObject({ encodingFormat: "application/json" });
  });

  it("declara onde e quando o dado vale: spatialCoverage e temporalCoverage", () => {
    const s = datasetSchema({
      dateModified: "2026-08-28",
      spatial: ["Aeroporto de Congonhas", "Aeroporto de Viracopos"],
    });
    expect(s.temporalCoverage).toBe("2026-08-28");
    expect(s.spatialCoverage).toEqual([
      { "@type": "Place", name: "Aeroporto de Congonhas" },
      { "@type": "Place", name: "Aeroporto de Viracopos" },
    ]);
    expect(datasetSchema({ dateModified: "2026-08-28" }).spatialCoverage).toBeUndefined();
  });

  it("uma DataDownload por unidade, além dos 3 arquivos de sempre", () => {
    const s = datasetSchema({
      dateModified: "2026-09-28",
      units: [{ url: "/p/aeropark/gru/coberta" }, { url: "https://movepark.co/p/aerovalet/gru/coberta" }],
    });
    const urls = s.distribution?.map((d: { contentUrl: string }) => d.contentUrl);
    expect(urls).toHaveLength(5);
    // URL relativa vira absoluta; URL já absoluta não duplica o host.
    expect(urls).toContain("https://movepark.co/p/aeropark/gru/coberta");
    expect(urls).toContain("https://movepark.co/p/aerovalet/gru/coberta");
    expect(
      s.distribution?.find((d: { contentUrl: string }) => d.contentUrl.endsWith("/aeropark/gru/coberta")),
    ).toMatchObject({ "@type": "DataDownload", encodingFormat: "text/html" });
  });

  it("sem units, a distribuição segue só com os 3 arquivos (comportamento antigo intacto)", () => {
    expect(datasetSchema({ dateModified: "2026-09-28", units: [] }).distribution).toHaveLength(3);
  });
});

describe("webApplicationSchema", () => {
  it("declara a ferramenta grátis, de viagem, em português", () => {
    const s = webApplicationSchema({ name: "Calculadora", url: "https://movepark.co/x", description: "d" });
    expect(s.applicationCategory).toBe("TravelApplication");
    expect(s.offers).toMatchObject({ price: "0" });
    expect(s.inLanguage).toBe("pt-BR");
  });
});

describe("taxID no LocalBusiness", () => {
  it("formata o CNPJ do catálogo no padrão de registro", () => {
    const listing = makeListing();
    listing.company.tax_id = "17163995000104";
    expect(localBusinessSchema(listing).taxID).toBe("17.163.995/0001-04");
  });

  it("CNPJ já pontuado sai normalizado igual", () => {
    const listing = makeListing();
    listing.company.tax_id = "59.075.010/0003-09";
    expect(localBusinessSchema(listing).taxID).toBe("59.075.010/0003-09");
  });

  it("sem CNPJ ou com dado sem cara de CNPJ, o campo não existe", () => {
    expect(localBusinessSchema(makeListing()).taxID).toBeUndefined();
    const sujo = makeListing();
    sujo.company.tax_id = "123";
    expect(localBusinessSchema(sujo).taxID).toBeUndefined();
  });

  /** 14 dígitos não bastam: o registro de teste do catálogo falha no módulo 11. */
  it("CNPJ com dígito verificador errado não vira identidade", () => {
    const fake = makeListing();
    fake.company.tax_id = "12312312321313";
    expect(localBusinessSchema(fake).taxID).toBeUndefined();
  });

  /** Aerovalet: um CNPJ por praça. A identidade da unidade vence a da empresa. */
  it("identidade da unidade tem precedência sobre a da empresa", () => {
    const listing = makeListing();
    listing.company.tax_id = "17163995000104";
    listing.company.legal_name = "Empresa Guarda-Chuva Ltda";
    listing.location.tax_id = "10471072000766";
    listing.location.legal_name = "B.M.L. Serviços de Estacionamento Ltda";
    const s = localBusinessSchema(listing);
    expect(s.taxID).toBe("10.471.072/0007-66");
    expect(s.legalName).toBe("B.M.L. Serviços de Estacionamento Ltda");
  });

  it("a razão social do catálogo sai como legalName, e sem ela o campo não existe", () => {
    const listing = makeListing();
    listing.company.legal_name = "Traces Estacionamentos e Participações Ltda";
    expect(localBusinessSchema(listing).legalName).toBe(
      "Traces Estacionamentos e Participações Ltda",
    );
    expect(localBusinessSchema(makeListing()).legalName).toBeUndefined();
  });
});

describe("perfil local da unidade no LocalBusiness", () => {
  it("comodidades visíveis saem como amenityFeature", () => {
    const listing = makeListing();
    listing.amenities = [
      { code: "shuttle", name: "Traslado até o terminal", icon: null, category: "servico" },
      { code: "covered", name: "Vaga coberta", icon: null, category: "estrutura" },
    ];
    const s = localBusinessSchema(listing);
    expect(s.amenityFeature).toEqual([
      { "@type": "LocationFeatureSpecification", name: "Traslado até o terminal", value: true },
      { "@type": "LocationFeatureSpecification", name: "Vaga coberta", value: true },
    ]);
    expect(localBusinessSchema(makeListing()).amenityFeature).toBeUndefined();
  });

  it("o perfil do Google vira hasMap quando o snapshot existe", () => {
    const listing = makeListing();
    listing.google = {
      place_id: "abc",
      rating: 4.6,
      user_rating_count: 10,
      maps_uri: "https://maps.google.com/?cid=123",
      reviews: [],
      fetched_at: "2026-08-28T00:00:00Z",
    };
    expect(localBusinessSchema(listing).hasMap).toBe("https://maps.google.com/?cid=123");
    expect(localBusinessSchema(makeListing()).hasMap).toBeUndefined();
  });

  it("aeroporto do destino entra como containedInPlace com iataCode", () => {
    const listing = makeListing();
    listing.location.destination = {
      seo_label: null,
      short_name: "Guarulhos (GRU)",
      name: "Aeroporto Internacional de Guarulhos",
      type: "airport",
      city: "Guarulhos",
      code: "GRU",
      public_slug: "aeroporto-guarulhos",
    };
    expect(localBusinessSchema(listing).containedInPlace).toEqual({
      "@type": "Airport",
      name: "Aeroporto Internacional de Guarulhos",
      iataCode: "GRU",
    });
  });

  /**
   * `business_hours` vence `is_24h` sempre que existe.
   *
   * A unidade de Nova Iguaçu é o caso real que obriga essa ordem: `is_24h = false`,
   * 07:00 às 20:00 e fechada domingo. Se a flag mandasse ali, o schema afirmaria ao
   * Google um domingo aberto que não existe.
   */
  it("business_hours curado vence a flag de 24h", () => {
    const listing = makeListing();
    listing.location.is_24h = false;
    listing.location.business_hours = {
      mon: { open: "07:00", close: "20:00" },
      sun: null,
    };
    expect(localBusinessSchema(listing).openingHoursSpecification).toEqual([
      { "@type": "OpeningHoursSpecification", dayOfWeek: "Monday", opens: "07:00", closes: "20:00" },
    ]);
  });

  /**
   * Sem `business_hours`, a flag responde. Passou a valer em 26/09/2026, quando o dono
   * confirmou que toda unidade de aeroporto listada opera 24 horas. Antes disso a flag
   * era `NOT NULL DEFAULT true` e emitir horário dela seria afirmar escala não verificada.
   */
  it("sem business_hours e com is_24h, emite 24 horas nos sete dias", () => {
    const listing = makeListing();
    listing.location.is_24h = true;
    listing.location.business_hours = null;
    const spec = localBusinessSchema(listing).openingHoursSpecification;
    expect(spec).toHaveLength(1);
    expect(spec?.[0]).toMatchObject({ opens: "00:00", closes: "23:59" });
    expect(spec?.[0].dayOfWeek).toHaveLength(7);
    expect(spec?.[0].dayOfWeek).toContain("Sunday");
  });

  it("sem business_hours e sem is_24h, nenhum horário é afirmado", () => {
    const listing = makeListing();
    listing.location.is_24h = false;
    listing.location.business_hours = null;
    expect(localBusinessSchema(listing).openingHoursSpecification).toBeUndefined();
  });

  it("a faixa de diárias visível vira priceRange", () => {
    const s = localBusinessSchema(makeListing(), {
      showcase: {
        lowDaily: 24.99,
        highDaily: 39.9,
        offerCount: 2,
        porDuracao: [{ days: 1, total: 39.9 }],
      } as never,
    });
    expect(s.priceRange).toBe("R$ 24,99 - R$ 39,90 por diária");
    expect(localBusinessSchema(makeListing()).priceRange).toBeUndefined();
  });

  /** Meio de pagamento é promessa de transação (ADR-009): só onde o checkout é do Hub. */
  it("paymentAccepted só sai onde a reserva fecha no Hub", () => {
    const hub = localBusinessSchema(makeListing({ checkout_mode: "hub" }));
    expect(hub.paymentAccepted).toBe("PIX, Cartão de crédito");
    expect(hub.currenciesAccepted).toBe("BRL");
    const externa = localBusinessSchema(makeListing({ checkout_mode: "external" }));
    expect(externa.paymentAccepted).toBeUndefined();
    expect(externa.currenciesAccepted).toBeUndefined();
  });
});


/**
 * O bloco de preço das páginas de preço (/precos, /precos/<slug> e a de mais barato).
 * O que ele publica é o que a tabela mostra, e o que ele cala é promessa que não é nossa.
 */
describe("priceTableOffersSchema", () => {
  const GERADO_EM = "2026-09-16T12:00:00Z";

  const item = (over: Partial<Parameters<typeof priceTableOffersSchema>[0]["itens"][number]> = {}) => ({
    name: "Aerovalet",
    variant: "Vaga Descoberta",
    url: "/estacionamentos/aeroporto-guarulhos/aerovalet",
    description: "Estacionamento perto de Guarulhos (GRU), com reserva online pela Movepark.",
    image: "/Estacionamentos/aerovalet/capa.webp",
    porDuracao: [
      { days: 1, total: 18.9 },
      { days: 7, total: 111.3 },
      { days: 30, total: 447 },
    ],
    ...over,
  });

  type Produto = {
    "@context"?: string;
    "@type": string;
    name: string;
    url: string;
    image?: string[];
    offers: {
      lowPrice: string;
      highPrice: string;
      offerCount: number;
      priceCurrency: string;
      availability?: string;
      validFrom?: string;
      priceValidUntil?: string;
      priceSpecification?: { price: string; eligibleQuantity: { minValue: number; maxValue?: number } }[];
    };
  };

  const produtos = (s: ReturnType<typeof priceTableOffersSchema>) =>
    (s ?? []) as unknown as Produto[];

  it("publica um Product com AggregateOffer por linha da tabela", () => {
    const s = priceTableOffersSchema({ itens: [item()], generatedAt: GERADO_EM });
    expect(s).toHaveLength(1);
    const [p] = produtos(s);
    expect(p["@context"]).toBe("https://schema.org");
    expect(p["@type"]).toBe("Product");
    expect(p.name).toBe("Aerovalet · Vaga Descoberta");
    expect(p.offers.priceCurrency).toBe("BRL");
  });

  it("a faixa é o menor e o maior total da linha, que é o que a célula mostra", () => {
    const [p] = produtos(priceTableOffersSchema({ itens: [item()], generatedAt: GERADO_EM }));
    expect(p.offers.lowPrice).toBe("18.90");
    expect(p.offers.highPrice).toBe("447.00");
    expect(p.offers.offerCount).toBe(3);
  });

  it("a escada traz a diária de cada janela, com a faixa de dias em que ela vale", () => {
    const [p] = produtos(priceTableOffersSchema({ itens: [item()], generatedAt: GERADO_EM }));
    expect(p.offers.priceSpecification).toEqual([
      expect.objectContaining({
        price: "18.90",
        eligibleQuantity: expect.objectContaining({ minValue: 1, maxValue: 6 }),
      }),
      expect.objectContaining({
        price: "15.90",
        eligibleQuantity: expect.objectContaining({ minValue: 7, maxValue: 29 }),
      }),
      // A última janela não tem teto: acima dela a diária segue a mesma.
      expect.objectContaining({
        price: "14.90",
        eligibleQuantity: expect.not.objectContaining({ maxValue: expect.anything() }),
      }),
    ]);
  });

  it("carimba a validade do preço: 90 dias a partir da conferência", () => {
    const [p] = produtos(priceTableOffersSchema({ itens: [item()], generatedAt: GERADO_EM }));
    expect(p.offers.validFrom).toBe("2026-09-16");
    expect(p.offers.priceValidUntil).toBe("2026-12-15");
  });

  it("não afirma disponibilidade: estoque de unidade externa não é nosso (ADR-009)", () => {
    const [p] = produtos(priceTableOffersSchema({ itens: [item()], generatedAt: GERADO_EM }));
    expect(p.offers.availability).toBeUndefined();
    expect(JSON.stringify(p)).not.toContain("InStock");
  });

  it("absolutiza URL e capa, que o buscador não resolve em caminho relativo", () => {
    const [p] = produtos(priceTableOffersSchema({ itens: [item()], generatedAt: GERADO_EM }));
    expect(p.url).toBe("https://movepark.co/estacionamentos/aeroporto-guarulhos/aerovalet");
    expect(p.image).toEqual(["https://movepark.co/Estacionamentos/aerovalet/capa.webp"]);
  });

  it("sem capa cadastrada, omite image em vez de publicar caminho vazio", () => {
    const [p] = produtos(
      priceTableOffersSchema({ itens: [item({ image: null })], generatedAt: GERADO_EM }),
    );
    expect(p.image).toBeUndefined();
  });

  it("linha sem preço em duração nenhuma fica fora da lista", () => {
    // A linha continua visível na tabela ("ver na página"); Product sem offers válida o
    // Google reprova como item inválido e derruba a lista inteira junto.
    const s = priceTableOffersSchema({
      itens: [
        item(),
        item({ name: "Sem Preço", url: "/estacionamentos/x/sem-preco", porDuracao: [] }),
      ],
      generatedAt: GERADO_EM,
    });
    expect(s).toHaveLength(1);
    expect(JSON.stringify(s)).not.toContain("Sem Preço");
  });

  it("duração sem preço não vira oferta de R$ 0,00", () => {
    const [p] = produtos(
      priceTableOffersSchema({
        itens: [item({ porDuracao: [{ days: 1, total: 0 }, { days: 7, total: 111.3 }] })],
        generatedAt: GERADO_EM,
      }),
    );
    expect(p.offers.offerCount).toBe(1);
    expect(p.offers.lowPrice).toBe("111.30");
  });

  it("nada precificado devolve null, porque ItemList vazia é item inválido", () => {
    expect(priceTableOffersSchema({ itens: [], generatedAt: GERADO_EM })).toBeNull();
    expect(
      priceTableOffersSchema({ itens: [item({ porDuracao: [] })], generatedAt: GERADO_EM }),
    ).toBeNull();
  });

  /**
   * O teste de resultados ricos do Google reprovou a lista inteira de Guarulhos com
   * "Identical property values given, but unique values are required": a tabela tem uma
   * linha por vaga, a ficha é do lote, e o item da lista é identificado pela URL.
   */
  it("junta as vagas que dividem a mesma ficha num Product só, com URL única", () => {
    const s = priceTableOffersSchema({
      itens: [
        item(),
        item({
          variant: "Vaga Coberta",
          porDuracao: [
            { days: 1, total: 24.9 },
            { days: 7, total: 150 },
          ],
        }),
      ],
      generatedAt: GERADO_EM,
    });

    expect(s).toHaveLength(1);
    const urls = produtos(s).map((p) => p.url);
    expect(new Set(urls).size).toBe(urls.length);

    const [p] = produtos(s);
    // O nome perde o tipo de vaga: é o lote que aquela URL descreve.
    expect(p.name).toBe("Aerovalet");
    // A faixa cobre as duas tabelas, e a escada some porque duas tabelas dariam dois
    // preços para a mesma janela de dias.
    expect(p.offers.lowPrice).toBe("18.90");
    expect(p.offers.highPrice).toBe("447.00");
    expect(p.offers.offerCount).toBe(5);
    expect(p.offers.priceSpecification).toBeUndefined();
  });

  /**
   * O invólucro `ItemList` saiu em 17/09/2026: o teste de resultados ricos o lê como
   * tentativa de carrossel, que só existe para Course, Movie, Recipe e Restaurant, e
   * reprovava a página inteira com os produtos válidos ao lado.
   */
  it("é uma lista de Product, sem invólucro de ItemList", () => {
    const s = priceTableOffersSchema({
      itens: [item(), item({ name: "Aeropark", url: "/estacionamentos/aeroporto-guarulhos/aeropark" })],
      generatedAt: GERADO_EM,
    });
    expect(Array.isArray(s)).toBe(true);
    expect(JSON.stringify(s)).not.toContain("ItemList");
    expect(produtos(s).map((p) => p["@type"])).toEqual(["Product", "Product"]);
  });

  it("a ordem do array é a ordem da tabela", () => {
    const s = priceTableOffersSchema({
      itens: [item(), item({ name: "Aeropark", url: "/estacionamentos/aeroporto-guarulhos/aeropark" })],
      generatedAt: GERADO_EM,
    });
    expect(produtos(s).map((p) => p.name)).toEqual([
      "Aerovalet · Vaga Descoberta",
      "Aeropark · Vaga Descoberta",
    ]);
  });
});

/**
 * `@id`: a mesma unidade citada em duas páginas tem que ser UMA entidade.
 *
 * Medido em 26/09/2026: a Bandeira Park usava 35 `@id` e a Movepark tinha zero nas páginas
 * que rankeiam. Sem `@id`, a unidade listada na página de destino e a descrita na página
 * dela são duas coisas que por acaso têm o mesmo nome, e nenhuma autoridade acumula.
 */
describe("grafo de entidade: @id", () => {
  const URL_FICHA = "https://movepark.co/estacionamentos/aeroporto-viracopos/garageinn";

  it("a oferta na lista do destino e a da página da unidade têm o mesmo @id", () => {
    const naLista = destinationOffersSchema({
      partners: [
        {
          name: "Garageinn",
          url: "/estacionamentos/aeroporto-viracopos/garageinn",
          price: { lowPrice: 18.9, highPrice: 447, offerCount: 4, guaranteedSpot: false },
        },
      ],
      mapped: [],
    })[0] as Record<string, unknown>;

    const listing = makeListing();
    listing.location.public_slug = "garageinn";
    listing.location.destination!.public_slug = "aeroporto-viracopos";
    const naPagina = productOfferSchema(listing, [], {
      showcase: {
        lowDaily: 18.9,
        entry: { days: 1, total: 30 },
        highDaily: 30,
        offerCount: 2,
        porDuracao: [
          { days: 1, total: 30 },
          { days: 30, total: 567 },
        ],
      },
    }) as Record<string, unknown>;

    expect(naLista["@id"]).toBe(`${URL_FICHA}#product`);
    expect(naPagina?.["@id"]).toBe(naLista["@id"]);
  });

  it("o lugar usa fragmento diferente da oferta, porque os tipos não são o mesmo", () => {
    // Na lista a unidade com preço sai como `Product` e na página dela como
    // `LocalBusiness`. Mesmo `@id` para tipos incompatíveis é pior que nenhum `@id`.
    const listing = makeListing();
    listing.location.public_slug = "garageinn";
    listing.location.destination!.public_slug = "aeroporto-viracopos";
    expect(localBusinessSchema(listing)["@id"]).toBe(`${URL_FICHA}#business`);
    expect(localBusinessSchema(listing)["@id"]).not.toBe(`${URL_FICHA}#product`);
  });

  it("parceiro sem preço na lista consolida com o LocalBusiness da página dele", () => {
    const naLista = destinationOffersSchema({
      partners: [{ name: "Garageinn", url: "/estacionamentos/aeroporto-viracopos/garageinn", price: null }],
      mapped: [],
    })[0] as Record<string, unknown>;
    const listing = makeListing();
    listing.location.public_slug = "garageinn";
    listing.location.destination!.public_slug = "aeroporto-viracopos";
    expect(naLista["@id"]).toBe(localBusinessSchema(listing)["@id"]);
  });

  it("todo nó de página aponta para o site, e o destino se identifica", () => {
    const d = destinationSchema({
      slug: "aeroporto-de-viracopos",
      public_slug: "aeroporto-viracopos",
      code: "VCP",
      name: "Aeroporto de Viracopos",
      type: "airport",
      city: "Campinas",
      state: "SP",
      country: "BR",
      latitude: -23,
      longitude: -47,
    }) as Record<string, unknown>;
    expect(d["@id"]).toBe("https://movepark.co/estacionamentos/aeroporto-viracopos#place");
    // `isPartOf` é de `CreativeWork`: no `Place` ele é inválido (Conteúdo 65). O elo com o
    // site é o `WebPage`, que aponta para o lugar por `mainEntity`.
    expect(d.isPartOf).toBeUndefined();
    const pagina = webPageSchema({
      url: "https://movepark.co/estacionamentos/aeroporto-viracopos",
      name: "Estacionamento Aeroporto Viracopos",
      mainEntity: d["@id"] as string,
    });
    expect(pagina.isPartOf).toEqual({ "@id": SITE_ID });
    expect(pagina.mainEntity).toEqual({ "@id": d["@id"] });
  });
});
