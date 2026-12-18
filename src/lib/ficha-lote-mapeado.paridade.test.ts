import { describe, expect, it } from "vitest";
import type { ProspectCard } from "@/types/domain";
import type { PriceUnit } from "@/features/price-index/priceIndex.logic";
import {
  comparativoDoDestino,
  linksDeRota,
  textoDaPosicao,
} from "@/features/listing/fichaConteudo.logic";
import { precoPesquisado } from "@/features/destinations/loteMapeadoPreco.logic";
import { nomeDeExibicaoDoLote } from "@/features/destinations/loteMapeado.logic";
import {
  fraseContraOOficial,
  ladoALado,
  pontosDoLote,
  sobreOsDadosDoLote,
} from "@/features/destinations/fichaDoLote.logic";
import { formatBRL } from "@/lib/format";
import { blocosDoLoteEmMarkdown, type LoteParaMarkdown } from "@/lib/ficha-lote-mapeado.mjs";

/**
 * O gêmeo Markdown da ficha do lote mapeado tem que dizer o mesmo que a página.
 *
 * O script de pós-build não importa TS, então `blocosDoLoteEmMarkdown` refaz a conta que a
 * página faz em `fichaDoLote.logic.ts` e `fichaConteudo.logic.ts`. Este teste monta os dois
 * lados com o mesmo dado e exige que cada frase da página esteja no Markdown: mudou a regra de
 * um lado só, quebra aqui.
 */
const NOW = new Date("2026-12-18T12:00:00Z");
const SITE = "https://exemplo.test";
const DESTINO = "aeroporto-viracopos";
const REFERENCIA = "Viracopos (VCP)";
const caminho = (slug: string) => `/estacionamentos/${DESTINO}/${slug}`;
/** `Intl` separa o "R$" com espaço não separável; a comparação ignora a diferença. */
const n = (s: string) => s.replace(/\u00a0/g, " ");

function card(o: Partial<ProspectCard> & { totais: (number | null)[] }): ProspectCard {
  const { totais, ...resto } = o;
  return {
    id: "bandeira",
    name: "Bandeira Park",
    slug: "bandeira-park",
    public_slug: "bandeira-park",
    public_path: caminho("bandeira-park"),
    latitude: -22.991637,
    longitude: -47.1119593,
    google_place_id: "ChIJabc",
    google_rating: 4.1,
    google_rating_count: 1403,
    google_fetched_at: "2026-12-15",
    distance_km: 3.4,
    researched_at: "2026-11-27",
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
    public_path: caminho("virapark"),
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

const BANDEIRA = card({ totais: [24.99, 125.93, 233.87, 323.82] });
const OFICIAL = card({
  id: "oficial",
  name: "Estacionamento Oficial de Viracopos (Estapar)",
  slug: "oficial",
  public_slug: "oficial",
  public_path: caminho("oficial"),
  distance_km: 0.3,
  researched_at: "2026-12-01",
  totais: [90, 217, null, null],
});
const OURO = card({
  id: "ouro",
  name: "Ouro Park (Ouro Park Estacionamentos Ltda)",
  slug: "ouro-park",
  public_slug: "ouro-park",
  public_path: caminho("ouro-park"),
  distance_km: 2.1,
  totais: [19.9, 110, 200, 300],
});
const PROSPECTS = [BANDEIRA, OFICIAL, OURO];
const UNIDADES = [
  unidade({ totais: [40, 209.3, 373.5, 747] }),
  unidade({
    company_slug: "garageinn",
    company_name: "Garageinn",
    location_slug: "garageinn",
    public_path: caminho("garageinn"),
    distance_m: 979,
    totais: [59.99, 321.3, 688.5, 1377],
  }),
  // Moto fica fora da tabela de carro nos dois lados.
  unidade({ parking_type_code: "motorcycle", totais: [5, 20, 40, 80] }),
];

function paraMarkdown(p: ProspectCard): LoteParaMarkdown {
  return {
    id: p.id,
    nome: nomeDeExibicaoDoLote(p.name),
    nomeBruto: p.name,
    caminho: p.public_path!,
    distanciaKm: p.distance_km,
    preco: precoPesquisado(p, NOW),
  };
}

function markdownDe(atual: ProspectCard, prospects = PROSPECTS, unidades = UNIDADES) {
  return n(
    blocosDoLoteEmMarkdown({
      nome: nomeDeExibicaoDoLote(atual.name),
      referencia: REFERENCIA,
      siteUrl: SITE,
      caminhoDaTabela: `${caminho("precos")}`,
      lote: {
        ...paraMarkdown(atual),
        latitude: atual.latitude,
        longitude: atual.longitude,
        placeId: atual.google_place_id,
        google: {
          rating: atual.google_rating,
          count: atual.google_rating_count,
          lidoEm: atual.google_fetched_at,
        },
      },
      lotes: prospects.map(paraMarkdown),
      unidades,
    }).join("\n"),
  );
}

function daPagina(atual: ProspectCard, prospects = PROSPECTS, unidades = UNIDADES) {
  const loteAtual = atual.public_path!;
  const tabela = ladoALado({
    prospect: atual,
    loteAtual,
    destinoSlug: DESTINO,
    prospects,
    unidades,
    now: NOW,
  });
  const comparativo = comparativoDoDestino({
    loteAtual,
    unidades,
    prospects,
    distanciaKm: atual.distance_km,
    destinoSlug: DESTINO,
    now: NOW,
  });
  const preco = precoPesquisado(atual, NOW);
  const pontos = pontosDoLote({
    preco,
    comparativo,
    google: { rating: atual.google_rating!, count: atual.google_rating_count },
  });
  const origens = sobreOsDadosDoLote({
    preco,
    temDistancia: atual.distance_km != null,
    googleFetchedAt: atual.google_fetched_at,
    comparativo,
    temLadoALado: tabela != null,
  });
  return { tabela, comparativo, pontos, origens };
}

describe("gêmeo Markdown do lote mapeado diz o mesmo que a página", () => {
  const md = markdownDe(BANDEIRA);
  const pagina = daPagina(BANDEIRA);

  it("traz a tabela lado a lado com as mesmas colunas e os mesmos totais", () => {
    expect(pagina.tabela).not.toBeNull();
    for (const c of pagina.tabela!.colunas) {
      expect(md).toContain(c.nome);
      if (c.caminho) expect(md).toContain(`${SITE}${c.caminho}`);
      for (const t of c.totais) if (t != null) expect(md).toContain(n(formatBRL(t)));
    }
    expect(pagina.tabela!.colunas.map((c) => c.tipo)).toEqual([
      "lote",
      "parceiro",
      "parceiro",
      "oficial",
    ]);
    expect(md).toContain(
      "| Diárias | Bandeira Park (sem reserva pela Movepark, pesquisado em 27/11/2026) | [Virapark]",
    );
    expect(md).toContain("| 15 diárias | R$ 233,87 | R$ 373,50 | R$ 688,50 | não informado |");
  });

  it("repete a frase da diferença contra o estacionamento oficial", () => {
    const frase = fraseContraOOficial(pagina.tabela);
    expect(frase).toMatch(/R\$\s91,07 a menos/);
    expect(md).toContain(n(frase!));
  });

  it("dá a mesma posição e a mesma mediana em cada duração", () => {
    expect(pagina.comparativo.preco.length).toBeGreaterThan(0);
    for (const l of pagina.comparativo.preco) {
      expect(md).toContain(
        `| ${l.dias === 1 ? "1 diária" : `${l.dias} diárias`} | ${n(formatBRL(l.total))} | ${textoDaPosicao(l)} | ${n(formatBRL(l.mediana))} |`,
      );
    }
  });

  it("lista os mesmos pontos fortes e de atenção", () => {
    expect(pagina.pontos.atencao.length).toBeGreaterThan(1);
    for (const p of [...pagina.pontos.fortes, ...pagina.pontos.atencao]) {
      expect(md).toContain(`- ${n(p)}`);
    }
  });

  it("explica a origem dos dados com o mesmo texto, menos o das avaliações", () => {
    // A página fala do texto das avaliações, que o Markdown não leva: ali só vai a nota.
    for (const o of pagina.origens.filter((o) => o.rotulo !== "Avaliações")) {
      expect(md).toContain(`- ${o.rotulo}: ${n(o.texto)}`);
    }
    expect(md).toContain(
      "- Avaliações: Nota do perfil do estacionamento no Google, lida em 15/12/2026.",
    );
    expect(md).toContain(`${SITE}/contato`);
  });

  it("aponta para as mesmas rotas do Google Maps e do Waze", () => {
    const rota = linksDeRota({
      latitude: BANDEIRA.latitude,
      longitude: BANDEIRA.longitude,
      placeId: BANDEIRA.google_place_id,
    })!;
    expect(md).toContain(`(${rota.google})`);
    expect(md).toContain(`(${rota.waze})`);
  });

  it("o lote mais barato ganha o mesmo ponto forte nos dois lados", () => {
    const mdOuro = markdownDe(OURO);
    const p = daPagina(OURO);
    expect(p.pontos.fortes.some((f) => f.includes("o menor preço entre"))).toBe(true);
    for (const f of p.pontos.fortes) expect(mdOuro).toContain(`- ${n(f)}`);
    // A razão social do nome não vai para a tabela.
    expect(mdOuro).not.toContain("Ltda");
  });

  it("sem preço pesquisado e sem vizinho, não inventa tabela nem posição", () => {
    const sozinho = card({ totais: [null, null, null, null], researched_at: null as never });
    const mdSozinho = markdownDe(sozinho, [sozinho], []);
    const p = daPagina(sozinho, [sozinho], []);
    expect(p.tabela).toBeNull();
    expect(p.comparativo.preco).toEqual([]);
    expect(mdSozinho).not.toContain("| Diárias |");
    expect(mdSozinho).not.toContain("ou um estacionamento com reserva online?");
    expect(mdSozinho).toContain(
      "- Não vende reserva pela Movepark e não tem preço pesquisado em dia nesta página.",
    );
  });

  it("não escreve travessão em nenhuma linha", () => {
    expect(md).not.toMatch(/[\u2013\u2014]/);
  });
});
