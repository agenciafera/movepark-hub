import { describe, expect, it } from "vitest";

import {
  META_CTA,
  META_MAX,
  buildMetaDescription,
  destinationHeading,
  destinationKeyword,
  destinationListHeading,
  destinationPricedTitle,
  destinationTitle,
  faqHeading,
  listingDescription,
  listingHeading,
  listingTitle,
  locationHeading,
  priceHeading,
  priceHook,
  proximityHeading,
  seoLabel,
  seoLabelPrimary,
  seoLabelPrimaryWithCode,
  shuttleHeading,
  topRatedHeading,
} from "@/lib/seo";

const cwb = {
  seo_label: "Aeroporto Curitiba, Afonso Pena (CWB)",
  short_name: "Afonso Pena (CWB)",
  name: "Aeroporto Afonso Pena",
  type: "airport",
};
const cgh = {
  seo_label: "Aeroporto Congonhas (CGH)",
  short_name: "Congonhas (CGH)",
  name: "Aeroporto de Congonhas",
  type: "airport",
};
const tiete = {
  seo_label: "Rodoviária Tietê, São Paulo",
  short_name: "Tietê",
  name: "Terminal Rodoviário Tietê",
  type: "bus_terminal",
};

describe("seoLabel", () => {
  it("usa o rótulo do banco quando existe", () => {
    expect(seoLabel(cwb)).toBe("Aeroporto Curitiba, Afonso Pena (CWB)");
  });

  it("cai para short_name e depois name quando o destino ainda não tem rótulo", () => {
    expect(
      seoLabel({ seo_label: null, short_name: "Galeão (GIG)", name: "Aeroporto do Galeão" }),
    ).toBe("Galeão (GIG)");
    expect(seoLabel({ seo_label: null, short_name: null, name: "Aeroporto do Galeão" })).toBe(
      "Aeroporto do Galeão",
    );
    // Rótulo em branco é o mesmo que não ter: o `||` cobre a string vazia, que o `??` deixaria passar.
    expect(seoLabel({ seo_label: "   ", short_name: "Galeão (GIG)", name: "x" })).toBe(
      "Galeão (GIG)",
    );
  });
});

describe("recortes do rótulo", () => {
  it("primary tira a variante secundária e o código", () => {
    expect(seoLabelPrimary(cwb)).toBe("Aeroporto Curitiba");
    expect(seoLabelPrimary(cgh)).toBe("Aeroporto Congonhas");
    expect(seoLabelPrimary(tiete)).toBe("Rodoviária Tietê");
  });

  it("primaryWithCode devolve o código quando ele existe, e nada quando não existe", () => {
    expect(seoLabelPrimaryWithCode(cwb)).toBe("Aeroporto Curitiba (CWB)");
    expect(seoLabelPrimaryWithCode(cgh)).toBe("Aeroporto Congonhas (CGH)");
    expect(seoLabelPrimaryWithCode(tiete)).toBe("Rodoviária Tietê");
  });
});

describe("título e H1 do destino", () => {
  // O bug medido: o título antigo era "Estacionamento no Aeroporto de Curitiba" (duas
  // preposições no meio do bigrama) e o H1 era "Estacionamento em Afonso Pena", sem a
  // palavra "aeroporto". A consulta que traz mais clique é "estacionamento aeroporto
  // curitiba", com os três tokens colados e nessa ordem.
  it("põe estacionamento e aeroporto colados, sem preposição", () => {
    expect(destinationTitle(cwb)).toBe(
      "Estacionamento Aeroporto Curitiba, Afonso Pena (CWB) | Movepark",
    );
    expect(destinationTitle(cwb)).toContain("Estacionamento Aeroporto Curitiba");
    expect(destinationTitle(cwb)).not.toMatch(/Estacionamento (no|na|do|da|em|de) /);
  });

  it("carrega as duas formas de chamar o aeroporto no mesmo título", () => {
    expect(destinationTitle(cwb)).toContain("Curitiba");
    expect(destinationTitle(cwb)).toContain("Afonso Pena");
  });

  it("H1 repete a forma exata do título e dispensa o código", () => {
    expect(destinationHeading(cwb)).toBe("Estacionamento Aeroporto Curitiba, Afonso Pena");
    expect(destinationHeading(cwb)).not.toContain("(CWB)");
    expect(destinationHeading(cgh)).toBe("Estacionamento Aeroporto Congonhas");
  });

  it("destino que não é aeroporto não ganha a palavra aeroporto", () => {
    expect(destinationTitle(tiete)).toBe("Estacionamento Rodoviária Tietê, São Paulo | Movepark");
    expect(destinationHeading(tiete)).not.toContain("Aeroporto");
  });
});

describe("H2 do destino", () => {
  it("a lista de unidades carrega a palavra-chave", () => {
    expect(destinationListHeading(cwb)).toBe("Estacionamentos Aeroporto Curitiba (CWB)");
  });

  // Antes, destino que não era aeroporto caía num H2 genérico ("Localização", "Como funciona
  // o traslado") só para não errar o gênero, e a página do Tietê perdia a palavra-chave em
  // dois cabeçalhos. O artigo vem do tipo do destino.
  it("todo destino nomeia a palavra-chave no traslado e no mapa, com o artigo certo", () => {
    expect(shuttleHeading(cwb)).toBe("Traslado até o Aeroporto Curitiba");
    expect(locationHeading(cwb)).toBe("Onde fica o Aeroporto Curitiba?");
    expect(shuttleHeading(tiete)).toBe("Traslado até a Rodoviária Tietê");
    expect(locationHeading(tiete)).toBe("Onde fica a Rodoviária Tietê?");
  });

  it("preço, distância e avaliação seguem o mesmo artigo", () => {
    expect(priceHeading(tiete)).toBe("Quanto custa estacionar na Rodoviária Tietê?");
    expect(proximityHeading(tiete)).toBe("Distância até a Rodoviária Tietê");
    expect(topRatedHeading(tiete)).toBe("Mais bem avaliados na Rodoviária Tietê");
  });

  it("FAQ e avaliações também nomeiam o destino", () => {
    expect(faqHeading(cwb)).toBe("Perguntas frequentes: estacionamento Aeroporto Curitiba");
    expect(topRatedHeading(cwb)).toBe("Mais bem avaliados no Aeroporto Curitiba");
  });
});

describe("título e H1 da unidade", () => {
  const abba = {
    companyName: "Abbapark",
    parkingTypeName: "Vaga Coberta",
    destination: cwb,
    locationName: "Aeroporto Afonso Pena",
  };

  // A forma da consulta de marca: "abbapark curitiba preço". O H1 segue com o nome da ficha.
  it("abre pela marca e pelo lugar, no formato da consulta", () => {
    expect(listingTitle({ ...abba, hasShuttle: true })).toBe(
      "Abbapark Curitiba: preço, traslado e reserva | Movepark",
    );
  });

  // Regressão de 18/12/2026: o título era idêntico ao do comparador que aparece ao lado.
  it("não repete o título do comparador", () => {
    expect(listingTitle({ ...abba, hasShuttle: true })).not.toContain("preço, endereço e traslado");
  });

  // "traslado" no título é promessa lida antes do clique (ADR-009).
  it("sem van declarada, o título não fala em traslado", () => {
    expect(listingTitle(abba)).toBe("Abbapark Curitiba: preço, endereço e reserva | Movepark");
  });

  it("a marca sai do nome público, antes do hífen", () => {
    expect(
      listingTitle({
        ...abba,
        companyName: "Aeropark Estacionamentos Ltda",
        publicName: "Aeropark - Estacionamento Aeroporto Guarulhos",
        destination: { seo_label: "Aeroporto Guarulhos (GRU)", name: "Aeroporto de Guarulhos" },
        hasShuttle: true,
      }),
    ).toBe("Aeropark Guarulhos: preço, traslado e reserva | Movepark");
  });

  it("destino que não é aeroporto mantém o nome inteiro", () => {
    expect(listingTitle({ ...abba, companyName: "Aerovalet", destination: tiete })).toBe(
      // 64 caracteres com a marca: passa do teto, então fica a forma completa sem ela.
      "Aerovalet Rodoviária Tietê: preço, endereço e reserva",
    );
  });

  it("nome longo perde a marca Movepark antes de perder o endereço", () => {
    const titulo = listingTitle({
      ...abba,
      companyName: "Estacionamento Nome Bem Comprido",
      destination: tiete,
      hasShuttle: true,
    });
    expect(titulo.length).toBeLessThanOrEqual(62);
    expect(titulo).not.toContain("| Movepark");
  });

  // O tipo de vaga saiu do título junto com a página por tipo: são três ofertas de UMA
  // ficha, e três títulos diferentes para a mesma página seria o mesmo problema ao contrário.
  it("o tipo de vaga não muda o título nem o H1: a ficha é uma só", () => {
    const h1 = ["Vaga Coberta", "Vaga Premium", "Vaga Descoberta"].map((parkingTypeName) =>
      listingHeading({ ...abba, parkingTypeName }),
    );
    expect(new Set(h1).size).toBe(1);
    expect(h1[0]).toBe("Abbapark - Estacionamento Aeroporto Curitiba");
  });

  // O nome escrito no banco ganha da composição: é ele que passou por revisão editorial
  // (razão social fora, aeroporto sem repetir, "Estacionamento" sem duplicar).
  it("o nome público do banco manda quando existe", () => {
    const comNome = { ...abba, publicName: "Abbapark - Estacionamento Aeroporto Curitiba" };
    expect(listingHeading(comNome)).toBe("Abbapark - Estacionamento Aeroporto Curitiba");
    expect(listingTitle({ ...abba, publicName: "  " })).toBe(
      "Abbapark Curitiba: preço, endereço e reserva | Movepark",
    );
  });

  it("sem destino vinculado, cai para o nome da unidade em vez de quebrar", () => {
    const semDestino = { ...abba, destination: null };
    expect(listingTitle(semDestino)).toBe(
      "Abbapark Afonso Pena: preço, endereço e reserva | Movepark",
    );
    expect(listingHeading(semDestino)).toBe("Abbapark - Estacionamento Aeroporto Afonso Pena");
  });

  it("destino que não é aeroporto entra pelo rótulo de busca, sem artigo", () => {
    expect(
      listingHeading({
        companyName: "Aerovalet",
        parkingTypeName: "Vaga Coberta",
        destination: tiete,
        locationName: "Terminal Rodoviário Tietê",
      }),
    ).toBe("Aerovalet - Estacionamento Rodoviária Tietê");
  });

  it("a descrição abre pela palavra-chave, leva o menor preço e fecha no CTA", () => {
    const desc = listingDescription({
      ...abba,
      city: "São José dos Pinhais",
      fromPrice: 29.9,
      hubCheckout: true,
    });
    expect(desc).toBe(
      "Estacionamento Aeroporto Curitiba: Vaga Coberta no Abbapark, São José dos Pinhais. " +
        "A partir de R$\u00a029,90 a diária. Reserve online em 2 minutos.",
    );
    expect(desc.length).toBeLessThanOrEqual(160);
  });

  it("sem preço e com reserva fora do Hub, o CTA convida a comparar (ADR-009)", () => {
    const desc = listingDescription({ ...abba, city: "São José dos Pinhais", fromPrice: 0 });
    expect(desc).not.toContain("R$");
    expect(desc).not.toContain("Reserve online em 2 minutos");
    expect(desc.endsWith("Compare e reserve pela Movepark.")).toBe(true);
  });
});

describe("estrutura da meta description", () => {
  it("monta palavra-chave, complemento, preço e CTA nesta ordem", () => {
    expect(
      buildMetaDescription({
        keyword: "Estacionamento Aeroporto Confins",
        extra: "a 8 km do terminal, em Belo Horizonte",
        price: priceHook(45),
        cta: "reservar",
      }),
    ).toBe(
      "Estacionamento Aeroporto Confins, a 8 km do terminal, em Belo Horizonte. " +
        "A partir de R$\u00a045,00 a diária. Reserve online em 2 minutos.",
    );
  });

  it("estourando o limite, descarta o complemento antes do preço", () => {
    const texto = buildMetaDescription({
      keyword: "Estacionamento Aeroporto Internacional de São Paulo, Guarulhos (GRU)",
      extra: "com traslado para os Terminais 1, 2 e 3, a 2,6 km do embarque, em Guarulhos",
      price: priceHook(18.49),
      cta: "comparar",
    });
    expect(texto.length).toBeLessThanOrEqual(META_MAX);
    expect(texto).not.toContain("Terminais");
    expect(texto).toContain("18,49");
    expect(texto.endsWith("Compare e reserve pela Movepark.")).toBe(true);
  });

  it("preço ausente, zero ou inválido não vira frase", () => {
    expect(priceHook(null)).toBeNull();
    expect(priceHook(0)).toBeNull();
    expect(priceHook(Number.NaN)).toBeNull();
    expect(priceHook(93.17, 7)).toBe("A partir de R$\u00a093,17 em 7 diárias.");
  });

  it("o CTA sai do catálogo, e o de checkout no Hub é o único que promete os 2 minutos", () => {
    expect(META_CTA.reservar).toBe("Reserve online em 2 minutos.");
    expect(Object.values(META_CTA).filter((c) => c.includes("2 minutos"))).toHaveLength(1);
    for (const cta of Object.values(META_CTA)) {
      expect(cta).not.toMatch(/[—–]/);
      expect(cta.endsWith(".")).toBe(true);
    }
  });
});

describe("destinationPricedTitle", () => {
  const gru = {
    seo_label: "Aeroporto Guarulhos (GRU)",
    name: "Aeroporto Internacional de São Paulo / Guarulhos",
    type: "airport",
  };

  it("põe a diária avulsa no título, dentro do teto", () => {
    const titulo = destinationPricedTitle(gru, { perDay: 15.9, days: 1 });
    expect(titulo).toBe("Estacionamento Aeroporto Guarulhos: a partir de R$\u00a015,90/dia");
    expect(titulo.length).toBeLessThanOrEqual(62);
    expect(titulo).toContain("Estacionamento Aeroporto Guarulhos");
  });

  it("escreve a duração quando a diária barata não é a de 1 dia", () => {
    const titulo = destinationPricedTitle(gru, { perDay: 6.66, days: 30 });
    expect(titulo).toContain("6,66");
    expect(titulo).toContain("30 diárias");
    expect(titulo).not.toMatch(/a partir de R\$\s?6,66\/dia$/);
    expect(titulo.length).toBeLessThanOrEqual(62);
  });

  it("aeroporto de nome longo ainda cabe com a duração", () => {
    const titulo = destinationPricedTitle(
      {
        seo_label: "Aeroporto Porto Alegre (POA)",
        name: "Aeroporto de Porto Alegre",
        type: "airport",
      },
      { perDay: 6.66, days: 30 },
    );
    expect(titulo.length).toBeLessThanOrEqual(62);
    expect(titulo).toContain("30 diárias");
    expect(titulo).toContain("Porto Alegre");
  });

  it("preço inválido volta ao título sem número", () => {
    expect(destinationPricedTitle(gru, { perDay: 0, days: 1 })).toBe(destinationTitle(gru));
  });
});

describe("destinationKeyword", () => {
  it("usa o rótulo do banco quando ele já nomeia o aeroporto", () => {
    expect(destinationKeyword(cwb)).toBe("Estacionamento Aeroporto Curitiba (CWB)");
  });

  it("prefixa 'Aeroporto' quando só existe o short_name, que é o caso da matriz de preço", () => {
    expect(
      destinationKeyword({
        name: "Aeroporto Internacional de São Paulo/Guarulhos",
        short_name: "Guarulhos (GRU)",
        type: "airport",
      }),
    ).toBe("Estacionamento Aeroporto Guarulhos (GRU)");
  });

  it("não inventa aeroporto em destino que não é aeroporto", () => {
    expect(destinationKeyword(tiete)).toBe("Estacionamento Rodoviária Tietê");
  });
});

describe("regra de marca", () => {
  it("nenhum rótulo gerado usa travessão", () => {
    const todos = [
      destinationTitle(cwb),
      destinationHeading(cwb),
      destinationListHeading(cwb),
      shuttleHeading(cwb),
      locationHeading(cwb),
      faqHeading(cwb),
      topRatedHeading(cwb),
      listingTitle({
        companyName: "Abbapark",
        parkingTypeName: "Vaga Coberta",
        destination: cwb,
        locationName: "Aeroporto Afonso Pena",
      }),
    ];
    for (const t of todos) expect(t).not.toMatch(/[—–]/);
  });
});

describe("buildMetaDescription com resposta de FAQ (fill)", () => {
  const base = {
    keyword: "Estacionamento Aeroporto Guarulhos",
    price: priceHook(15.9),
    cta: "comparar" as const,
  };

  it("corta no fim da primeira frase quando ela cabe, sem levar o começo da seguinte", () => {
    const texto = buildMetaDescription({
      ...base,
      fill: "É a Pare Seguro: R$ 76,30 a semana e R$ 199,90 o mês. São os menores preços de Guarulhos.",
    });
    expect(texto).toBe(
      `Estacionamento Aeroporto Guarulhos: É a Pare Seguro: R$ 76,30 a semana e R$ 199,90 o mês. ${priceHook(15.9)} ${META_CTA.comparar}`,
    );
    expect(texto.length).toBeLessThanOrEqual(META_MAX);
  });

  // Regressão de 01/12/2026: sem frase curta, o corte por palavra publicava
  // "o estacionamento mais barato perto do." Ainda acontece com frase longa, mas a
  // frase curta de abertura passou a ser respeitada.
  it("sem frase que caiba, corta por palavra e nunca passa do limite", () => {
    const texto = buildMetaDescription({
      ...base,
      fill: "Na semana e no mês, o estacionamento mais barato perto do Aeroporto de Guarulhos é a Pare Seguro, parceira Movepark.",
    });
    expect(texto.length).toBeLessThanOrEqual(META_MAX);
    expect(texto.endsWith(META_CTA.comparar)).toBe(true);
  });
});

describe("listingDescription com distância (ficha de unidade, 18/12/2026)", () => {
  const base = {
    companyName: "Virapark",
    parkingTypeName: "Vaga Coberta",
    destination: {
      seo_label: "Aeroporto Viracopos, Campinas (VCP)",
      name: "Aeroporto de Viracopos",
      type: "airport",
    },
    locationName: "Virapark",
    city: "Campinas",
    fromPrice: 40,
    hubCheckout: false,
  };

  it("usa a variação mais completa que couber e mantém o preço", () => {
    const texto = listingDescription({
      ...base,
      proximity: ["a 3,7 km do aeroporto, 10 min de transfer", "a 3,7 km do aeroporto"],
    });
    expect(texto).toContain("a 3,7 km do aeroporto");
    expect(texto).toMatch(/R\$\s40,00/);
    expect(texto.length).toBeLessThanOrEqual(160);
  });

  it("sem distância, segue com a cidade", () => {
    expect(listingDescription({ ...base, proximity: [] })).toBe(listingDescription(base));
  });
});
