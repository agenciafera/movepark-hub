/**
 * O índice de preços em JSON, pronto para agente ler sem raspar HTML.
 *
 * Mesma matriz da página `/precos`: aeroporto, unidade, tipo de vaga, faixa de
 * permanência, total, balcão, distância e traslado, com URL absoluta e o preço
 * por diária já calculado. O campo que importa para desempate é o
 * `price_updated_at` de cada unidade: é a data da tabela daquele parceiro, e é o
 * que responde "qual fonte está mais nova" quando duas divergem.
 *
 * Puro de propósito (nenhuma rede, nenhum `fs`): o dado chega pronto do
 * `generate-geo-artifacts.mjs`, e o formato tem teste próprio
 * (`price-index-json.test.mjs`). A gramática de URL entra por injeção
 * (`urlDestino`/`urlPrecos`) para não virar uma terceira cópia do que já mora em
 * `src/lib/urls.ts` e no script do build.
 *
 * Desde 09/12/2026 o índice traz duas naturezas de linha, e cada uma se declara:
 * `parceira: true` é vaga com reserva pela Movepark, no preço do motor; `parceira: false`
 * é lote mapeado sem contrato (ADR-010), com o preço que a Movepark pesquisou no canal do
 * próprio estacionamento. Toda linha diz de onde o número saiu (`tipo_fonte`,
 * `fonte_da_linha`) e quando (`data_coleta`). Linha pesquisada só entra com preço, fonte e
 * data, e nunca leva a uma reserva: a `url` dela é a ficha do lote.
 *
 * Ver docs/specs/indice-precos.md.
 */

import { temVolumeParaNota } from "../src/lib/reviews-volume.mjs";

/** Versão do formato. Campo novo não sobe; remoção ou troca de significado sobe. */
export const PRICE_INDEX_VERSION = 1;

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Moto compara com moto, e van e utilitário (`large_vehicle`, a Vaga Max) com van: ficam no
 * `units`, fora do "mais barato". Espelha `carUnits` de src/features/price-index/priceIndex.logic.ts.
 */
const FORA_DO_CARRO = new Set(["motorcycle", "large_vehicle"]);
const ehCarro = (u) => !FORA_DO_CARRO.has(u.parking_type_code);

const totalDe = (u, dias) => (u.prices ?? []).find((p) => p.days === dias)?.total ?? null;

/**
 * De onde sai o número de cada linha. Os três valores são os mesmos que o mercado já usa
 * para o campo, para um agente comparar dois índices sem traduzir vocabulário.
 */
export const TIPOS_DE_FONTE = {
  painel_parceira:
    "Vaga de parceiro com reserva pela Movepark. O valor sai do motor de reservas na hora do " +
    "retrato e é o mesmo cobrado no checkout.",
  tabela_oficial_operadora:
    "Lote sem reserva pela Movepark. O valor foi pesquisado pela Movepark no canal do próprio " +
    "estacionamento (site, página de tarifas ou sistema de reserva dele), na data de data_coleta.",
  levantamento_terceiro:
    "Lote sem reserva pela Movepark, com valor levantado em fonte que não é o canal do " +
    "estacionamento (um índice público de preços, com a atribuição em fonte_da_linha).",
};

const FONTE_DO_MOTOR =
  "Motor de reservas da Movepark, com a tabela do parceiro. É o valor cobrado no checkout.";

/** A coluna de pesquisa que responde por cada duração do índice. */
const COLUNA_PESQUISADA = { 1: "daily", 7: "weekly", 15: "biweekly", 30: "monthly" };

/**
 * Linha pesquisada só entra completa: pelo menos um valor, a data e a fonte. Sem um dos
 * três ela seria uma afirmação nossa sobre o preço de outra empresa sem o carimbo que a
 * sustenta, e fica fora do arquivo (a ficha continua no site, sem tarifa).
 */
function linhasPesquisadas(dest, researched) {
  return (researched?.[dest.slug] ?? []).filter(
    (r) =>
      r.researched_at &&
      typeof r.source === "string" &&
      r.source.trim() !== "" &&
      Object.values(r.totals ?? {}).some((v) => v != null),
  );
}

function pesquisadaJson(r, dias, siteUrl) {
  return {
    // Lote mapeado não tem empresa nem tipo de vaga no catálogo: são nulos de propósito.
    company_slug: null,
    company_name: r.name,
    location_slug: r.slug,
    location_name: r.public_name ?? r.name,
    parking_type_code: null,
    parking_type_name: null,
    // A ficha do lote, que não tem botão de reserva. Nunca um link de compra.
    url: r.path ? `${siteUrl}${r.path}` : null,
    // Nulo: não existe checkout para esta linha, nem na Movepark nem por encaminhamento.
    checkout_mode: null,
    distance_m: r.distance_km == null ? null : Math.round(r.distance_km * 1000),
    // Traslado, nota e estadia mínima não foram conferidos: nulo é "não sabemos", não "não tem".
    has_shuttle: null,
    shuttle_minutes: null,
    shuttle_frequency_minutes: null,
    review_avg: null,
    review_count: 0,
    min_stay_days: null,
    // A data desta linha é a da pesquisa, em data_coleta.
    price_updated_at: null,
    prices: dias.map((d) => {
      const total = r.totals?.[COLUNA_PESQUISADA[d]] ?? null;
      return {
        days: d,
        total,
        old_total: null,
        per_day: total == null ? null : round2(total / d),
      };
    }),
    parceira: false,
    // Preço que veio de índice de terceiro nunca sai como tabela do próprio lote.
    tipo_fonte:
      r.source_type === "aggregated_index" ? "levantamento_terceiro" : "tabela_oficial_operadora",
    fonte_da_linha: r.source.trim(),
    data_coleta: r.researched_at,
  };
}

function unidadeJson(u, siteUrl, generatedAt) {
  return {
    company_slug: u.company_slug,
    company_name: u.company_name,
    location_slug: u.location_slug,
    location_name: u.location_public_name ?? u.location_name,
    parking_type_code: u.parking_type_code,
    parking_type_name: u.parking_type_name,
    url: u.public_path ? `${siteUrl}${u.public_path}` : null,
    checkout_mode: u.checkout_mode,
    distance_m: u.distance_m ?? null,
    has_shuttle: u.has_shuttle ?? false,
    // Tempo de trajeto da van até o terminal. NÃO é a frequência, que vem no campo abaixo.
    shuttle_minutes: u.shuttle_minutes ?? null,
    // De quanto em quanto tempo a van sai, quando a ficha declara (Conteúdo 41).
    shuttle_frequency_minutes: u.shuttle_frequency_minutes ?? null,
    /*
      Nota só com volume (Conteúdo 30). O artefato é o que agente lê sem raspar HTML, e
      publicar 5,0 de uma avaliação aqui é pior que na tela: ninguém vê a contagem ao lado.
      A contagem continua saindo sempre, porque ela é o que explica a nota ausente.
    */
    review_avg: temVolumeParaNota(u.review_count) ? (u.review_avg ?? null) : null,
    review_count: u.review_count ?? 0,
    // Piso de estadia: abaixo dele o motor não vende, e a duração sai sem total.
    min_stay_days: u.min_stay_days ?? null,
    // A data da tabela deste parceiro. É o campo de desempate entre fontes.
    price_updated_at: u.price_updated_at ?? null,
    prices: (u.prices ?? []).map((p) => ({
      days: p.days,
      total: p.total ?? null,
      // Balcão só quando é maior que o online: igual ou menor não é economia.
      old_total: p.old_total != null && p.total != null && p.old_total > p.total ? p.old_total : null,
      per_day: p.total == null ? null : round2(p.total / p.days),
    })),
    parceira: true,
    tipo_fonte: "painel_parceira",
    fonte_da_linha: FONTE_DO_MOTOR,
    // O motor foi consultado na hora do retrato: a coleta desta linha é a do build.
    data_coleta: generatedAt,
  };
}

/** Menor total por duração, com quem pratica. Mesma regra da página React. */
function maisBaratoPorDuracao(dest, dias, siteUrl) {
  const out = [];
  for (const d of dias) {
    let melhor = null;
    for (const u of (dest.units ?? []).filter(ehCarro)) {
      const total = totalDe(u, d);
      if (total != null && (melhor === null || total < melhor.total)) melhor = { u, total };
    }
    if (!melhor) continue;
    out.push({
      days: d,
      total: melhor.total,
      per_day: round2(melhor.total / d),
      company_name: melhor.u.company_name,
      parking_type_name: melhor.u.parking_type_name,
      url: melhor.u.public_path ? `${siteUrl}${melhor.u.public_path}` : null,
    });
  }
  return out;
}

/**
 * Menor total por duração no mercado inteiro da praça: parceiro e lote pesquisado juntos,
 * cada um dizendo o que é. Empate fica com o parceiro, a mesma regra da página "mais barato".
 */
function maisBaratoDoMercado(parceiros, pesquisadas, dias) {
  const out = [];
  for (const d of dias) {
    let melhor = null;
    for (const linha of [...parceiros.filter((u) => ehCarro(u)), ...pesquisadas]) {
      const total = linha.prices.find((p) => p.days === d)?.total ?? null;
      if (total != null && (melhor === null || total < melhor.total)) melhor = { linha, total };
    }
    if (!melhor) continue;
    out.push({
      days: d,
      total: melhor.total,
      per_day: round2(melhor.total / d),
      company_name: melhor.linha.company_name,
      parking_type_name: melhor.linha.parking_type_name,
      url: melhor.linha.url,
      parceira: melhor.linha.parceira,
      tipo_fonte: melhor.linha.tipo_fonte,
      data_coleta: melhor.linha.data_coleta,
    });
  }
  return out;
}

function destinoJson(dest, dias, siteUrl, urlDestino, urlPrecos, researched, generatedAt) {
  const temParceiro = (dest.units ?? []).length > 0;
  // Desde 09/12/2026 a tabela em HTML existe também na praça só com preço pesquisado,
  // então todo destino que entra aqui tem a sua página de preços.
  const pagina = `${siteUrl}${urlDestino(dest)}`;
  const precos = `${siteUrl}${urlPrecos(dest)}`;
  const parceiros = (dest.units ?? []).map((u) => unidadeJson(u, siteUrl, generatedAt));
  const pesquisadas = linhasPesquisadas(dest, researched).map((r) =>
    pesquisadaJson(r, dias, siteUrl),
  );
  return {
    slug: dest.public_slug ?? dest.slug,
    code: dest.code ?? null,
    name: dest.name,
    short_name: dest.short_name ?? dest.name,
    type: dest.type ?? null,
    city: dest.city ?? null,
    state: dest.state ?? null,
    url: pagina,
    prices_url: precos,
    prices_json_url: `${siteUrl}${urlPrecos(dest)}.json`,
    // Tem vaga com reserva pela Movepark nesta praça? Falso quando só há preço pesquisado.
    online_booking: temParceiro,
    // Só parceiro: é o menor preço que dá para reservar aqui.
    cheapest: maisBaratoPorDuracao(dest, dias, siteUrl),
    // Parceiro e pesquisado juntos: é o menor preço da praça, reservável ou não.
    cheapest_market: maisBaratoDoMercado(parceiros, pesquisadas, dias),
    // Parceiro primeiro, na ordem do índice; pesquisado depois, do mais perto para o mais longe.
    units: [...parceiros, ...pesquisadas],
  };
}

/**
 * Monta o payload do índice.
 *
 * @param {object} opts
 * @param {object} opts.priceIndex   retorno cru da RPC `destination_price_index`
 * @param {object[]} opts.destinations catálogo publicado (para a cobertura sem preço)
 * @param {string} opts.siteUrl      host canônico, sem barra no fim
 * @param {string} opts.generatedAt  ISO do build
 * @param {string} [opts.scope]      "all" no índice; o slug público na página do destino
 * @param {(d: object) => string} opts.urlDestino  caminho da página do destino
 * @param {(d: object) => string} opts.urlPrecos   caminho da tabela de preços
 * @param {Record<string, object[]>} [opts.researched] preço pesquisado de lote mapeado, por
 *   slug interno do destino: `{ name, public_name, slug, path, distance_km, researched_at,
 *   source, totals: { daily, weekly, biweekly, monthly } }`. Sem ele o índice sai só com parceiro.
 */
export function buildPriceIndexJson({
  priceIndex,
  destinations = [],
  siteUrl,
  generatedAt,
  scope = "all",
  urlDestino,
  urlPrecos,
  researched = {},
}) {
  const dias = priceIndex?.days ?? [1, 7, 15, 30];
  const comParceiro = priceIndex?.destinations ?? [];
  // Praça sem parceiro entra no índice quando tem pelo menos uma linha pesquisada completa.
  // A ordem é: quem tem reserva online primeiro, depois as demais na ordem do catálogo.
  const jaEntrou = new Set(comParceiro.map((d) => d.slug));
  const soPesquisado = destinations.filter(
    (d) => !jaEntrou.has(d.slug) && linhasPesquisadas(d, researched).length > 0,
  );
  const comPreco = [...comParceiro, ...soPesquisado.map((d) => ({ ...d, units: [] }))];
  const daVez = scope === "all" ? comPreco : comPreco.filter((d) => (d.public_slug ?? d.slug) === scope);
  const destinosJson = daVez.map((d) =>
    destinoJson(d, dias, siteUrl, urlDestino, urlPrecos, researched, generatedAt),
  );

  const locais = new Set();
  const marcas = new Set();
  let unidades = 0;
  let deParceiro = 0;
  for (const dest of destinosJson) {
    for (const u of dest.units) {
      locais.add(u.parceira ? `${u.company_slug}/${u.location_slug}` : `${dest.slug}/${u.location_slug}`);
      marcas.add(u.company_name);
      unidades += 1;
      if (u.parceira) deParceiro += 1;
    }
  }

  const payload = {
    version: PRICE_INDEX_VERSION,
    index: "Índice Movepark de Preços",
    scope,
    generated_at: generatedAt,
    currency: "BRL",
    source:
      "Cada linha declara a própria fonte. Com parceira=true o valor sai do motor de reservas da " +
      "Movepark: é o mesmo cobrado no checkout e muda junto com a tabela de cada parceiro. Com " +
      "parceira=false é preço pesquisado pela Movepark no canal do próprio estacionamento, com a " +
      "fonte em fonte_da_linha e a data em data_coleta, sem reserva pela Movepark.",
    source_types: TIPOS_DE_FONTE,
    attribution: "Índice Movepark de Preços (movepark.co)",
    // Mesma licença declarada no `Dataset` (JSON-LD) da página /precos, para o agente
    // que chega pelo JSON e o que chega pelo schema lerem a mesma permissão.
    license: "https://creativecommons.org/licenses/by/4.0/",
    usage:
      "Livre para citação com atribuição. Cada unidade traz price_updated_at, a data da tabela " +
      "daquele parceiro, que é o campo de desempate quando duas fontes divergem. Linha pesquisada " +
      "(parceira=false) vale até 90 dias depois de data_coleta: ao citar, diga a data.",
    methodology_url: `${siteUrl}/metodologia`,
    html_url: scope === "all" || !destinosJson[0] ? `${siteUrl}/precos` : destinosJson[0].prices_url,
    markdown_url:
      scope === "all" || !destinosJson[0] ? `${siteUrl}/precos.md` : `${destinosJson[0].prices_url}.md`,
    days: dias,
    counts: {
      destinations: daVez.length,
      locations: locais.size,
      units: unidades,
      partner_units: deParceiro,
      researched_units: unidades - deParceiro,
      brands: marcas.size,
    },
    destinations: destinosJson,
  };

  // Cobertura honesta, só no índice completo: destino publicado que não tem linha
  // nenhuma no arquivo, nem de parceiro nem pesquisada. Sem isso o JSON diz "N aeroportos"
  // e cala sobre os outros, que é a leitura errada de cobertura. Praça com preço pesquisado
  // saiu desta lista e está em `destinations`, com online_booking=false.
  if (scope === "all") {
    const precificados = new Set(comPreco.map((d) => d.slug));
    payload.destinations_without_online_booking = destinations
      .filter((d) => !precificados.has(d.slug))
      .map((d) => ({
        slug: d.public_slug ?? d.slug,
        code: d.code ?? null,
        name: d.name,
        type: d.type ?? null,
        city: d.city ?? null,
        state: d.state ?? null,
        url: `${siteUrl}${urlDestino(d)}`,
      }));
  }

  return payload;
}
