import { describe, expect, it } from "vitest";
import type { ProspectCard } from "@/types/domain";
import type { PriceUnit } from "@/features/price-index/priceIndex.logic";
import type { ListingDetail, TerminalDistance } from "./api";
import type { TabelaDePreco } from "./fatosDaUnidade.logic";
import {
  aberturaDaFicha,
  comparativoDoDestino,
  distanciaDaUnidade,
  faixasDePreco,
  fonteDoPreco,
  fraseDaDistanciaComparada,
  frasePorDia,
  hostDoCheckoutExterno,
  linksDeRota,
  mediana,
  pontosDaFicha,
  porDiaDaUnidade,
  respostaDaVolta,
  sobreOsDados,
  textoDaPosicao,
} from "./fichaConteudo.logic";

const NOW = new Date("2026-12-18T12:00:00Z");
/** `formatBRL` separa o "R$" com espaço não separável; o teste compara com espaço comum. */
const n = (s: string | null | undefined) => (s ?? "").replace(/\u00a0/g, " ");
const VCP = {
  seo_label: "Aeroporto Viracopos, Campinas (VCP)",
  short_name: "Viracopos (VCP)",
  name: "Aeroporto de Viracopos",
  type: "airport",
  city: "Campinas",
  code: "VCP",
  public_slug: "aeroporto-viracopos",
};
const VIRAPARK = "/estacionamentos/aeroporto-viracopos/virapark";

/** A Virapark como está no cadastro em 18/12/2026: externa, coberta, self-park, 24h. */
function virapark(o: Partial<{ checkout_mode: string; amenities: string[]; min: number | null }> = {}) {
  return {
    company: { name: "Virapark" },
    location: {
      checkout_mode: o.checkout_mode ?? "external",
      is_24h: true,
      has_shuttle: true,
      shuttle_frequency_minutes: 15,
      shuttle_to_terminal_minutes: o.min === undefined ? 10 : o.min,
      go2park_enabled: true,
      destination: VCP,
    },
    tipos: [{ code: "covered", name: "Vaga Coberta" }],
    amenities: (o.amenities ?? ["self_park", "shuttle_free", "insured", "flight_insurance", "cameras_24h"]).map(
      (code) => ({ code, name: code, icon: null, category: "x" }),
    ),
    fares: [],
    google: null,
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

function mapeado(o: { diaria?: number; semana?: number; km?: number; em?: string | null }): ProspectCard {
  return {
    name: "Lote",
    slug: "lote",
    public_slug: "lote",
    distance_km: o.km ?? null,
    researched_at: o.em === undefined ? "2026-12-01" : o.em,
    researched_daily_brl: o.diaria ?? null,
    researched_weekly_brl: o.semana ?? null,
    researched_biweekly_brl: null,
    researched_monthly_brl: null,
  } as unknown as ProspectCard;
}

const TABELA: TabelaDePreco = {
  tipos: [{ codigo: "covered", nome: "Vaga Coberta" }],
  linhas: [
    { dias: 1, celulas: [{ codigo: "covered", total: 40, porDia: 40, minimo: null }] },
    { dias: 7, celulas: [{ codigo: "covered", total: 209.3, porDia: 29.9, minimo: null }] },
    { dias: 15, celulas: [{ codigo: "covered", total: 373.5, porDia: 24.9, minimo: null }] },
    { dias: 30, celulas: [{ codigo: "covered", total: 747, porDia: 24.9, minimo: null }] },
  ],
  conferidoEm: "2026-12-03T15:07:47Z",
};

describe("distanciaDaUnidade", () => {
  const terminal = (o: Partial<TerminalDistance>): TerminalDistance => ({
    point_name: "Terminal 2",
    point_type: "terminal",
    distance_km: 1.9,
    is_nearest: false,
    ...o,
  });

  it("usa o terminal mais perto quando o destino tem terminal cadastrado", () => {
    const d = distanciaDaUnidade(
      [terminal({ point_name: "Terminal 3", distance_km: 2.4 }), terminal({ is_nearest: true })],
      [VP],
    );
    expect(d).toEqual({ km: 1.9, ancora: "terminal", ponto: "Terminal 2" });
  });

  // Regressão de 18/12/2026: Viracopos não tem terminal cadastrado e a ficha saía sem distância.
  it("cai na distância até o destino, do índice de preço, quando não há terminal", () => {
    expect(distanciaDaUnidade([], [VP])).toEqual({ km: 3.695, ancora: "destino", ponto: null });
  });

  it("sem nenhuma das duas fontes, não inventa distância", () => {
    expect(distanciaDaUnidade([], null)).toBeNull();
    expect(distanciaDaUnidade([], [unidade({ totais: [1], distance_m: null })])).toBeNull();
  });
});

describe("aberturaDaFicha", () => {
  it("diz onde fica, quanto custa, a van e onde a reserva fecha", () => {
    const texto = aberturaDaFicha(virapark(), {
      marca: "Virapark",
      distancia: { km: 3.695, ancora: "destino", ponto: null },
      from: { days: 1, daily: 40 },
    });
    expect(n(texto)).toBe(
      "Virapark fica em Campinas, a 3,7 km do Aeroporto Viracopos em linha reta, e funciona 24 horas, todos os dias. " +
        "Vaga Coberta, a partir de R$ 40,00 a diária, com transfer gratuito até o terminal em cerca de 10 min, saindo a cada 15 min. " +
        "É self-park: você mesmo estaciona e leva a chave. " +
        "A reserva é concluída no site do próprio estacionamento.",
    );
  });

  // ADR-009: a abertura não pode dizer que a Movepark fecha uma reserva que ela não fecha.
  it("na unidade do Hub a reserva é pela Movepark; na externa, nunca", () => {
    const hub = aberturaDaFicha(virapark({ checkout_mode: "hub" }), { marca: "X", distancia: null, from: null });
    expect(hub).toContain("pela Movepark");
    const externa = aberturaDaFicha(virapark(), { marca: "X", distancia: null, from: null });
    expect(externa).not.toContain("Movepark");
  });

  it("sem preço, sem distância e sem self-park, as frases correspondentes não existem", () => {
    const texto = aberturaDaFicha(virapark({ amenities: [], min: null }), {
      marca: "Virapark",
      distancia: null,
      from: null,
    });
    expect(texto).not.toMatch(/R\$|km|self-park/);
    expect(texto).toContain("fica em Campinas, perto do Aeroporto Viracopos");
    expect(texto).toContain("com transfer até o terminal, saindo a cada 15 min");
  });
});

describe("preço por dia e faixas", () => {
  const serie = porDiaDaUnidade(TABELA);

  it("junta as durações com o mesmo valor por dia", () => {
    expect(n(frasePorDia(serie))).toBe(
      "R$ 40,00 por 1 dia; R$ 29,90 por dia em 7 diárias; R$ 24,90 por dia em 15 e 30 diárias.",
    );
  });

  it("cada faixa diz quanto fica abaixo da diária avulsa", () => {
    const faixas = faixasDePreco(serie);
    expect(n(faixas[0].texto)).toBe("R$ 40,00, sem desconto.");
    expect(n(faixas[1].texto)).toBe(
      "R$ 29,90 por dia, 25% abaixo da diária avulsa. Total de R$ 209,30.",
    );
    // O índice amostra durações: o texto não afirma degrau ("a partir de 7") que ele não conhece.
    expect(faixas.map((f) => f.rotulo + f.texto).join(" ")).not.toMatch(/a partir de/i);
  });

  it("sem tabela, nada sai", () => {
    expect(porDiaDaUnidade(null)).toEqual([]);
    expect(frasePorDia([])).toBeNull();
  });

  it("a fonte do preço muda com o modo de checkout e leva a data", () => {
    expect(fonteDoPreco(virapark(), "2026-12-03T15:07:47Z")).toBe(
      "Fonte: tabela de preços do próprio estacionamento, lida pela Movepark e atualizada em 03/12/2026.",
    );
    expect(fonteDoPreco(virapark({ checkout_mode: "hub" }), null)).toBe(
      "Fonte: tabela de preços do estacionamento no motor de reservas da Movepark.",
    );
  });
});

describe("comparativoDoDestino", () => {
  it("mediana de lista par e ímpar", () => {
    expect(mediana([3, 1, 2])).toBe(2);
    expect(mediana([1, 2, 3, 4])).toBe(2.5);
    expect(mediana([])).toBeNull();
  });

  it("posiciona a unidade entre parceiros e lotes com preço pesquisado válido", () => {
    const c = comparativoDoDestino({
      loteAtual: VIRAPARK,
      unidades: [VP, GARAGEINN],
      prospects: [
        mapeado({ diaria: 35, semana: 200, km: 2 }),
        mapeado({ diaria: 50, km: 5 }),
        // Pesquisa sem data não é preço (ADR-010): fica fora da conta de preço.
        mapeado({ diaria: 10, em: null, km: 1 }),
      ],
      distanciaKm: 3.695,
      now: NOW,
    });
    const dia = c.preco.find((l) => l.dias === 1)!;
    expect(dia).toMatchObject({ total: 40, posicao: 2, de: 4, mediana: 45 });
    expect(textoDaPosicao(dia)).toBe("2º menor preço entre 4 estacionamentos");
    const semana = c.preco.find((l) => l.dias === 7)!;
    expect(semana).toMatchObject({ posicao: 2, de: 3 });
    // 15 e 30 diárias só têm dois preços: posição entre dois não é comparativo.
    expect(c.preco.map((l) => l.dias)).toEqual([1, 7]);
    expect(c.temPesquisado).toBe(true);
    // Distância: 3,695 contra [0,979, 1, 2, 5] -> mediana de 5 valores = 2.
    expect(c.distancia).toEqual({ km: 3.695, medianaKm: 2, de: 5 });
  });

  it("com só dois estacionamentos no destino, não há comparativo", () => {
    const c = comparativoDoDestino({
      loteAtual: VIRAPARK,
      unidades: [VP, GARAGEINN],
      prospects: [],
      distanciaKm: 3.695,
      now: NOW,
    });
    expect(c.preco).toEqual([]);
    expect(c.distancia).toBeNull();
  });

  it("a frase da distância diz de que lado da mediana a unidade está", () => {
    const longe = fraseDaDistanciaComparada("Virapark", { km: 3.695, medianaKm: 2, de: 5 }, VCP);
    expect(longe).toContain("Virapark fica a 3,7 km do Aeroporto Viracopos, em linha reta");
    expect(longe).toContain("mais longe que a maioria");
    expect(fraseDaDistanciaComparada("X", { km: 1, medianaKm: 2, de: 5 }, VCP)).toContain(
      "mais perto que a maioria",
    );
  });
});

describe("pontosDaFicha", () => {
  const serie = porDiaDaUnidade(TABELA);
  const comparativo = {
    preco: [{ dias: 7, total: 209.3, posicao: 1, de: 4, mediana: 250 }],
    distancia: { km: 3.695, medianaKm: 2, de: 5 },
    temPesquisado: true,
  };

  it("os pontos fortes saem do cadastro", () => {
    const { fortes } = pontosDaFicha(virapark(), { marca: "Virapark", serie, comparativo, google: null });
    expect(fortes).toEqual([
      "Todas as vagas são cobertas.",
      "Self-park: você estaciona e fica com a chave.",
      "Transfer gratuito até o terminal, com van a cada 15 min.",
      "Transfer ao vivo: você acompanha a van no mapa pelo celular.",
      "Funciona 24 horas, todos os dias.",
      "Estacionamento segurado e seguro voo.",
      "Câmeras 24 horas.",
      "É o menor preço entre 4 estacionamentos da região em 7 diárias.",
    ]);
  });

  it("os pontos de atenção dizem o desconto condicionado, a distância e de quem é a reserva", () => {
    const { atencao } = pontosDaFicha(virapark(), {
      marca: "Virapark",
      serie,
      comparativo,
      google: { rating: 3.6, count: 100 },
    });
    expect(n(atencao[0])).toBe(
      "O menor valor por dia (R$ 24,90) aparece na estadia de 15 diárias. Para 1 dia, a diária é R$ 40,00.",
    );
    expect(atencao[1]).toContain("mais longe que a mediana da região (2 km)");
    expect(atencao[2]).toContain("A reserva é concluída no site de Virapark");
    expect(atencao[3]).toContain("3,6 de 5");
  });

  // ADR-009: na unidade do Hub ninguém diz que a garantia não vale.
  it("na unidade do Hub não há aviso sobre reserva de terceiro, nem nota 4,0 vira atenção", () => {
    const { atencao } = pontosDaFicha(virapark({ checkout_mode: "hub" }), {
      marca: "Virapark",
      serie,
      comparativo: null,
      google: { rating: 4, count: 4116 },
    });
    expect(atencao.join(" ")).not.toMatch(/site de|garantias|Google/);
  });
});

describe("rota, volta e origem dos dados", () => {
  it("monta os links do Waze e do Google Maps com o destino na unidade", () => {
    const r = linksDeRota({ latitude: -23.04, longitude: -47.13, placeId: "ChIJ_x" })!;
    expect(r.waze).toBe("https://waze.com/ul?ll=-23.04%2C-47.13&navigate=yes");
    expect(r.google).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=-23.04%2C-47.13&travelmode=driving&destination_place_id=ChIJ_x",
    );
    expect(linksDeRota({ latitude: null, longitude: -47 })).toBeNull();
  });

  it("acha a resposta da volta só na FAQ da própria unidade", () => {
    const faqs = [
      { scope: "destination", question: "Onde espero a van quando volto?", answer: "genérica" },
      { scope: "location", question: "Preciso imprimir o voucher?", answer: "não" },
      { scope: "location", question: "Onde espero a van quando volto de viagem?", answer: "Rua do Meio" },
    ];
    expect(respostaDaVolta(faqs)?.answer).toBe("Rua do Meio");
    expect(respostaDaVolta(faqs.slice(0, 2))).toBeNull();
    expect(respostaDaVolta(null)).toBeNull();
  });

  it("tira o host do link de saída, sem quebrar em URL inválida", () => {
    expect(hostDoCheckoutExterno("https://virapark.movepark.co/virapark/vaga-coberta?utm_source=movepark")).toBe(
      "virapark.movepark.co",
    );
    expect(hostDoCheckoutExterno("https://www.exemplo.com.br/x")).toBe("exemplo.com.br");
    expect(hostDoCheckoutExterno("nao é url")).toBeNull();
    expect(hostDoCheckoutExterno(null)).toBeNull();
  });

  it("'sobre os dados' só lista o que a página de fato mostra", () => {
    const tudo = sobreOsDados(virapark(), {
      marca: "Virapark",
      precoConferidoEm: "2026-12-03T15:07:47Z",
      distancia: { km: 3.695, ancora: "destino", ponto: null },
      googleFetchedAt: "2026-12-06T03:00:12Z",
      comparativo: { preco: [], distancia: { km: 3.695, medianaKm: 2, de: 5 }, temPesquisado: true },
    });
    expect(tudo.map((i) => i.rotulo)).toEqual([
      "Preços",
      "Endereço, horário e transfer",
      "Distância",
      "Comparativo",
      "Avaliações",
    ]);
    expect(tudo[0].texto).toContain("atualizada em 03/12/2026");
    // A linha declara o recorte da trilha, que é de 4 estrelas ou mais (18/12/2026).
    expect(tudo[4].texto).toContain("A ficha exibe só as avaliações de 4 estrelas ou mais");
    expect(tudo[4].texto).not.toContain("5 estrelas");
    const minimo = sobreOsDados(virapark({ checkout_mode: "hub" }), {
      marca: "Virapark",
      precoConferidoEm: null,
      distancia: null,
      googleFetchedAt: null,
      comparativo: null,
    });
    expect(minimo.map((i) => i.rotulo)).toEqual(["Preços", "Endereço, horário e transfer"]);
    expect(minimo[0].texto).toContain("motor de reservas da Movepark");
  });
});
