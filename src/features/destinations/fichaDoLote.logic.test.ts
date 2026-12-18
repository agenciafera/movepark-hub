import { describe, expect, it } from "vitest";
import type { ProspectCard } from "@/types/domain";
import type { PriceUnit } from "@/features/price-index/priceIndex.logic";
import { comparativoDoDestino } from "@/features/listing/fichaConteudo.logic";
import { precoPesquisado } from "@/features/destinations/loteMapeadoPreco.logic";
import {
  caminhoComDatas,
  caminhoDoComparador,
  queryDeDatas,
  cepDoEndereco,
  fraseContraOOficial,
  ladoALado,
  pontosDoLote,
  sobreOsDadosDoLote,
} from "./fichaDoLote.logic";

const NOW = new Date("2026-12-18T12:00:00Z");
/** `formatBRL` separa o "R$" com espaço não separável; o teste compara com espaço comum. */
const n = (s: string | null | undefined) => (s ?? "").replace(/\u00a0/g, " ");
const DESTINO = "aeroporto-viracopos";
const BANDEIRA = `/estacionamentos/${DESTINO}/bandeira-park`;

function lote(o: Partial<ProspectCard> & { totais?: (number | null)[] } = {}): ProspectCard {
  const { totais = [24.99, 125.93, 233.85, 323.7], ...resto } = o;
  return {
    id: "bandeira",
    name: "Bandeira Park",
    slug: "bandeira-park-viracopos",
    public_slug: "bandeira-park",
    public_path: BANDEIRA,
    distance_km: 2.9,
    researched_at: "2026-12-10",
    researched_daily_brl: totais[0] ?? null,
    researched_weekly_brl: totais[1] ?? null,
    researched_biweekly_brl: totais[2] ?? null,
    researched_monthly_brl: totais[3] ?? null,
    ...resto,
  } as unknown as ProspectCard;
}

function unidade(o: Partial<PriceUnit> & { totais: (number | null)[] }): PriceUnit {
  const { totais, ...resto } = o;
  return {
    company_slug: "virapark",
    company_name: "Virapark",
    location_slug: "virapark",
    location_name: "Virapark",
    public_path: `/estacionamentos/${DESTINO}/virapark`,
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
  } as PriceUnit;
}

const VP = unidade({ totais: [40, 209.3, 373.5, 747] });
const GARAGEINN = unidade({
  company_slug: "garageinn",
  company_name: "Garageinn",
  location_slug: "garageinn",
  public_path: `/estacionamentos/${DESTINO}/garageinn`,
  parking_type_code: "avulsa",
  distance_m: 979,
  totais: [59.99, 321.3, 688.5, 1377],
});
const OFICIAL = lote({
  id: "oficial",
  name: "Estacionamento Oficial de Viracopos (Estapar)",
  slug: "oficial-vcp",
  public_slug: "oficial",
  public_path: `/estacionamentos/${DESTINO}/oficial`,
  distance_km: 0.3,
  researched_at: "2026-12-01",
  totais: [90, 400, null, null],
});

describe("ladoALado", () => {
  const args = { loteAtual: BANDEIRA, destinoSlug: DESTINO, now: NOW };

  it("põe o lote ao lado dos parceiros, do mais barato para o mais caro, e do oficial", () => {
    const t = ladoALado({
      ...args,
      prospect: lote(),
      prospects: [lote(), OFICIAL],
      unidades: [GARAGEINN, VP],
    })!;
    expect(t.dias).toEqual([1, 7, 15, 30]);
    expect(t.colunas.map((c) => [c.nome, c.tipo])).toEqual([
      ["Bandeira Park", "lote"],
      ["Virapark", "parceiro"],
      ["Garageinn", "parceiro"],
      ["Estacionamento Oficial de Viracopos (Estapar)", "oficial"],
    ]);
    expect(t.colunas[0]).toMatchObject({ caminho: null, conferidoEm: "2026-12-10" });
    expect(t.colunas[1]).toMatchObject({ totais: [40, 209.3, 373.5, 747], conferidoEm: null });
    // O oficial não tem 15 nem 30 diárias pesquisadas: a célula fica vazia, não inventada.
    expect(t.colunas[3].totais).toEqual([90, 400, null, null]);
  });

  it("só as durações pesquisadas do lote viram linha", () => {
    const p = lote({ totais: [24.99, 125.93, null, null] });
    const t = ladoALado({ ...args, prospect: p, prospects: [p], unidades: [VP] })!;
    expect(t.dias).toEqual([1, 7]);
    expect(t.colunas[1].totais).toEqual([40, 209.3]);
  });

  it("parceiro com dois tipos de vaga entra uma vez, com o menor total de cada duração", () => {
    const descoberta = unidade({ parking_type_code: "uncovered", totais: [35, 220, 380, 700] });
    const t = ladoALado({
      ...args,
      prospect: lote(),
      prospects: [lote()],
      unidades: [VP, descoberta],
    })!;
    expect(t.colunas).toHaveLength(2);
    expect(t.colunas[1].totais).toEqual([35, 209.3, 373.5, 700]);
  });

  it("sem preço pesquisado em dia, ou sem ninguém para comparar, não há tabela", () => {
    const vencido = lote({ researched_at: "2026-08-01" });
    expect(
      ladoALado({ ...args, prospect: vencido, prospects: [vencido], unidades: [VP] }),
    ).toBeNull();
    expect(ladoALado({ ...args, prospect: lote(), prospects: [lote()], unidades: [] })).toBeNull();
  });

  it("o próprio estacionamento oficial não ganha coluna de oficial", () => {
    const t = ladoALado({
      ...args,
      loteAtual: OFICIAL.public_path!,
      prospect: OFICIAL,
      prospects: [OFICIAL],
      unidades: [VP],
    })!;
    expect(t.colunas.map((c) => c.tipo)).toEqual(["lote", "parceiro"]);
  });
});

describe("fraseContraOOficial", () => {
  it("diz a diferença em reais na semana", () => {
    const t = ladoALado({
      loteAtual: BANDEIRA,
      destinoSlug: DESTINO,
      now: NOW,
      prospect: lote(),
      prospects: [lote(), OFICIAL],
      unidades: [],
    });
    expect(n(fraseContraOOficial(t))).toBe(
      "Em 7 diárias, Bandeira Park sai por R$ 125,93 e Estacionamento Oficial de Viracopos (Estapar), por R$ 400,00: R$ 274,07 a menos, pelos preços pesquisados.",
    );
  });

  it("sem oficial na tabela, a frase não existe", () => {
    const t = ladoALado({
      loteAtual: BANDEIRA,
      destinoSlug: DESTINO,
      now: NOW,
      prospect: lote(),
      prospects: [lote()],
      unidades: [VP],
    });
    expect(fraseContraOOficial(t)).toBeNull();
    expect(fraseContraOOficial(null)).toBeNull();
  });
});

describe("comparativoDoDestino na ficha do lote mapeado", () => {
  it("posiciona o lote pelo preço pesquisado e não conta a distância dele duas vezes", () => {
    const eu = lote();
    const c = comparativoDoDestino({
      loteAtual: BANDEIRA,
      unidades: [VP, GARAGEINN],
      prospects: [eu, OFICIAL],
      distanciaKm: 2.9,
      destinoSlug: DESTINO,
      now: NOW,
    });
    // 1 diária: 24,99 (lote), 40, 59,99, 90 -> o lote é o mais barato de 4.
    expect(c.preco.find((l) => l.dias === 1)).toMatchObject({
      total: 24.99,
      posicao: 1,
      de: 4,
      mediana: 50,
    });
    // 15 diárias: lote, Virapark e Garageinn (o oficial não tem) -> 3.
    expect(c.preco.find((l) => l.dias === 15)).toMatchObject({ posicao: 1, de: 3 });
    // Distância: 2,9 (lote), 3,695, 0,979, 0,3 -> 4 valores, não 5.
    expect(c.distancia).toEqual({ km: 2.9, medianaKm: 1.94, de: 4 });
  });

  it("acha o lote pelo slug quando a RPC não trouxe o public_path", () => {
    const eu = lote({ public_path: null });
    const c = comparativoDoDestino({
      loteAtual: BANDEIRA,
      unidades: [VP, GARAGEINN],
      prospects: [eu],
      distanciaKm: 2.9,
      destinoSlug: DESTINO,
      now: NOW,
    });
    expect(c.preco.find((l) => l.dias === 7)).toMatchObject({ total: 125.93, posicao: 1, de: 3 });
  });
});

describe("pontosDoLote", () => {
  const preco = precoPesquisado(lote(), NOW);

  it("tira os pontos fortes do comparativo e da nota, e sempre diz o que não foi conferido", () => {
    const p = pontosDoLote({
      preco,
      comparativo: {
        preco: [{ dias: 7, total: 125.93, posicao: 1, de: 4, mediana: 209.3 }],
        distancia: { km: 2.9, medianaKm: 3.2, de: 5 },
        temPesquisado: true,
      },
      google: { rating: 4.6, count: 800 },
    });
    expect(p.fortes).toEqual([
      "Tem o menor preço entre 4 estacionamentos da região em 7 diárias, pelo preço pesquisado.",
      "Fica a 2,9 km em linha reta, mais perto que a mediana da região (3,2 km).",
      "Nota 4,6 de 5 no Google, em 800 avaliações.",
    ]);
    expect(p.atencao[0]).toMatch(/^Não vende reserva pela Movepark\. O preço desta página/);
    expect(n(p.atencao[1])).toBe(
      "O menor valor por dia (R$ 10,79) aparece na estadia de 30 diárias. Para 1 dia, a diária é R$ 24,99.",
    );
    expect(p.atencao.at(-1)).toMatch(/não foram conferidos pela Movepark/);
  });

  it("nota baixa e distância maior viram ponto de atenção, sem esconder", () => {
    const p = pontosDoLote({
      preco: null,
      comparativo: { preco: [], distancia: { km: 5, medianaKm: 3, de: 4 }, temPesquisado: false },
      google: { rating: 3.6, count: 900 },
    });
    expect(p.fortes).toEqual([]);
    expect(p.atencao).toEqual([
      "Não vende reserva pela Movepark e não tem preço pesquisado em dia nesta página.",
      "Fica a 5 km em linha reta, mais longe que a mediana da região (3 km).",
      "A nota no Google é 3,6 de 5. Leia as avaliações mais abaixo antes de decidir.",
      "Traslado até o terminal, horário de funcionamento e vaga coberta não foram conferidos pela Movepark. Confirme com o estacionamento.",
    ]);
  });

  // Regressão de 18/12/2026, vista no Bandeira Park: 2,94 km contra mediana de 2,90 km saía
  // "Fica a 2,9 km, mais longe que a mediana da região (2,9 km)".
  it("distância que se lê igual à mediana não é ponto forte nem de atenção", () => {
    const p = pontosDoLote({
      preco: null,
      comparativo: {
        preco: [],
        distancia: { km: 2.94, medianaKm: 2.9, de: 14 },
        temPesquisado: false,
      },
      google: null,
    });
    expect([...p.fortes, ...p.atencao].some((t) => /mediana/.test(t))).toBe(false);
  });

  it("nota alta com poucas avaliações não vira ponto forte", () => {
    const p = pontosDoLote({ preco: null, comparativo: null, google: { rating: 5, count: 3 } });
    expect(p.fortes).toEqual([]);
  });
});

describe("sobreOsDadosDoLote", () => {
  it("diz a data e a validade do preço, e de onde vêm distância, comparativo e avaliações", () => {
    const itens = sobreOsDadosDoLote({
      preco: precoPesquisado(lote(), NOW),
      temDistancia: true,
      googleFetchedAt: "2026-12-17T10:00:00Z",
      comparativo: null,
      temLadoALado: true,
    });
    expect(itens.map((i) => i.rotulo)).toEqual([
      "Preços",
      "Nome e endereço",
      "Distância",
      "Comparativo",
      "Avaliações",
      "Traslado, horário e vaga coberta",
    ]);
    expect(itens[0].texto).toMatch(
      /em 10\/12\/2026\. Não são oferta nem reserva pela Movepark\. Sem nova conferência em 90 dias/,
    );
    expect(itens[4].texto).toMatch(/lidas em 17\/12\/2026/);
    // A linha declara o recorte da trilha, que é de 4 estrelas ou mais (18/12/2026).
    expect(itens[4].texto).toContain("A ficha exibe só as avaliações de 4 estrelas ou mais");
    expect(itens[4].texto).not.toContain("5 estrelas");
  });

  it("sem preço, sem distância e sem nota, fica só o que é verdade para qualquer lote", () => {
    const itens = sobreOsDadosDoLote({
      preco: null,
      temDistancia: false,
      googleFetchedAt: null,
      comparativo: null,
      temLadoALado: false,
    });
    expect(itens.map((i) => i.rotulo)).toEqual([
      "Preços",
      "Nome e endereço",
      "Traslado, horário e vaga coberta",
    ]);
    expect(itens[0].texto).toMatch(/não tem preço pesquisado em dia/);
  });

  it("nenhum texto usa travessão", () => {
    const textos = [
      ...sobreOsDadosDoLote({
        preco: null,
        temDistancia: true,
        googleFetchedAt: "2026-12-17",
        comparativo: null,
        temLadoALado: true,
      }).map((i) => i.texto),
      ...pontosDoLote({ preco: null, comparativo: null, google: null }).atencao,
    ];
    for (const t of textos) expect(t).not.toMatch(/[\u2014\u2013]/);
  });
});

describe("cepDoEndereco", () => {
  it("lê o CEP do endereço mapeado e normaliza o hífen", () => {
    expect(cepDoEndereco("R. Antônio Luchiari, 1100 - Campinas - SP, 13030-150")).toBe("13030-150");
    expect(cepDoEndereco("Av. X, 10, 13030150, Brasil")).toBe("13030-150");
    expect(cepDoEndereco("R. Projetada, 1100 - Boa Viagem")).toBeNull();
    expect(cepDoEndereco(null)).toBeNull();
  });
});

describe("datas da URL seguem para quem reserva online", () => {
  const q = "from=2027-05-10T22%3A00%3A00.000Z&to=2027-05-15T08%3A00%3A00.000Z";

  it("queryDeDatas só devolve período completo, legível e na ordem", () => {
    expect(queryDeDatas(`?${q}&utm_source=x`)).toBe(q);
    expect(queryDeDatas("?from=2027-05-10T22:00:00.000Z")).toBeNull();
    expect(queryDeDatas("?from=ontem&to=amanha")).toBeNull();
    expect(queryDeDatas("?from=2027-05-15T08:00:00.000Z&to=2027-05-10T22:00:00.000Z")).toBeNull();
    expect(queryDeDatas("")).toBeNull();
  });

  it("caminhoComDatas pendura as datas e não mexe no caminho sem elas", () => {
    expect(caminhoComDatas("/estacionamentos/a/b", q)).toBe(`/estacionamentos/a/b?${q}`);
    expect(caminhoComDatas("/estacionamentos/a/b?vaga=x", q)).toBe(`/estacionamentos/a/b?vaga=x&${q}`);
    expect(caminhoComDatas("/estacionamentos/a/b", null)).toBe("/estacionamentos/a/b");
  });

  it("o comparador vai para a busca só com datas, parceiro e código do destino", () => {
    const base = { caminhoPadrao: "/estacionamentos/a/precos", destCode: "VCP", temParceiros: true };
    expect(caminhoDoComparador({ ...base, query: q })).toBe(`/search?dest=VCP&${q}`);
    expect(caminhoDoComparador({ ...base, query: null })).toBe("/estacionamentos/a/precos");
    expect(caminhoDoComparador({ ...base, temParceiros: false, query: q })).toBe(
      "/estacionamentos/a/precos",
    );
    expect(caminhoDoComparador({ ...base, destCode: null, query: q })).toBe(
      "/estacionamentos/a/precos",
    );
  });
});
