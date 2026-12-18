/**
 * O conteúdo próprio da ficha de unidade, além do "<marca> em resumo".
 *
 * Por que existe (comparação de 18/12/2026 contra a ficha da Virapark na xpark): a nossa
 * ficha tinha fotos, mapa, avaliações e FAQ que a deles não tem, mas deixava de dizer no
 * corpo o que a deles diz em texto corrido: a que distância fica, quanto sai por dia, como
 * a unidade se compara com o resto do aeroporto, o que ela tem de bom e o que pede atenção.
 * Parte disso existia só dentro de resposta de FAQ, fechada no acordeão.
 *
 * Tudo aqui é lógica pura sobre dado que já existe (cadastro da unidade, índice de preço,
 * lotes mapeados). Nenhum texto é escrito à mão por unidade: o modelo vale para qualquer
 * ficha, e a que não tem o dado só não ganha a frase. Ver docs/specs/ficha-unidade-modelo.md.
 *
 * ADR-009: distância, horário, transfer, self-park e preço de tabela são fato da unidade.
 * O que fala de reserva, cancelamento e reembolso lê `getLocationCapabilities`.
 * ADR-001: nenhuma distância é calculada aqui. As duas fontes (`location_point_proximity` e
 * `destination_price_index.distance_m`) vêm do PostGIS; este arquivo só compara e escreve.
 */

import type { ProspectCard } from "@/types/domain";
import { formatBRL, formatDate, formatDistance } from "@/lib/format";
import { artigoDoDestino, seoLabelPrimary, type SeoDestination } from "@/lib/seo";
import { precoPesquisado } from "@/features/destinations/loteMapeadoPreco.logic";
import { caminhoFicha } from "@/lib/urls";
import { INDEX_DURATIONS, carUnits, type PriceUnit } from "@/features/price-index/priceIndex.logic";
import { getLocationCapabilities } from "./capabilities";
import type { TabelaDePreco } from "./fatosDaUnidade.logic";
import type { ListingDetail, TerminalDistance } from "./api";

const arred = (n: number) => Math.round(n * 100) / 100;

/** Mediana de uma lista não vazia. */
export function mediana(valores: number[]): number | null {
  const v = valores.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const meio = Math.floor(v.length / 2);
  return v.length % 2 === 1 ? v[meio] : arred((v[meio - 1] + v[meio]) / 2);
}

// ---------------------------------------------------------------------------
// Distância
// ---------------------------------------------------------------------------

export type DistanciaDaUnidade = {
  km: number;
  /** "terminal" quando o destino tem ponto cadastrado; senão a distância é até o destino. */
  ancora: "terminal" | "destino";
  /** Nome do terminal mais perto, quando a âncora é um terminal. */
  ponto: string | null;
};

/**
 * A distância que a ficha publica: o terminal mais perto quando o destino tem pontos
 * cadastrados, senão a distância até o destino, que o índice de preço já traz.
 *
 * O segundo caminho existe porque Viracopos não tem `destination_point` nenhum, e por isso
 * a ficha da Virapark saía sem distância: o número (3,7 km) só aparecia em resposta de FAQ.
 */
export function distanciaDaUnidade(
  terminais: TerminalDistance[],
  precos: PriceUnit[] | null | undefined,
): DistanciaDaUnidade | null {
  const comDistancia = terminais.filter((t) => t.distance_km != null);
  const perto =
    comDistancia.find((t) => t.is_nearest) ??
    [...comDistancia].sort((a, b) => a.distance_km! - b.distance_km!)[0];
  if (perto) return { km: perto.distance_km!, ancora: "terminal", ponto: perto.point_name };

  const metros = (precos ?? [])
    .map((u) => u.distance_m)
    .filter((m): m is number => m != null && Number.isFinite(m));
  if (metros.length === 0) return null;
  return { km: Math.min(...metros) / 1000, ancora: "destino", ponto: null };
}

/** "do Aeroporto Viracopos", "da Rodoviária Tietê". */
function doDestino(d: SeoDestination): string {
  return `d${artigoDoDestino(d)} ${seoLabelPrimary(d)}`;
}

// ---------------------------------------------------------------------------
// Texto de abertura
// ---------------------------------------------------------------------------

const temAmenidade = (listing: ListingDetail, codigo: string) =>
  (listing.amenities ?? []).some((a) => a.code === codigo);

/** A unidade é self-park: o cliente estaciona e leva a chave. Vem da amenidade do cadastro. */
export function ehSelfPark(listing: ListingDetail): boolean {
  return temAmenidade(listing, "self_park");
}

function juntar(itens: string[]): string {
  if (itens.length <= 1) return itens[0] ?? "";
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

/**
 * As duas ou três frases que abrem a ficha, logo abaixo do H1: onde fica, quanto custa, como
 * se chega ao terminal e onde a reserva fecha. É o que a página não dizia em texto corrido.
 */
export function aberturaDaFicha(
  listing: ListingDetail,
  opts: {
    marca: string;
    distancia: DistanciaDaUnidade | null;
    /** O "a partir de" do card (`aPartirDe`), para a abertura dizer o mesmo número. */
    from: { days: number; daily: number } | null;
  },
): string {
  const caps = getLocationCapabilities(listing.location);
  const destino = listing.location.destination;
  const cidade = destino?.city?.trim() || null;
  const frases: string[] = [];

  // Frase 1: onde fica e quando funciona.
  const emCidade = cidade ? `em ${cidade}, ` : "";
  const onde =
    opts.distancia && destino
      ? `fica ${emCidade}a ${formatDistance(opts.distancia.km)} ${doDestino(destino)} em linha reta`
      : destino
        ? `fica ${emCidade}perto ${doDestino(destino)}`
        : null;
  const horario = listing.location.is_24h ? "funciona 24 horas, todos os dias" : null;
  if (onde && horario) frases.push(`${opts.marca} ${onde}, e ${horario}.`);
  else if (onde) frases.push(`${opts.marca} ${onde}.`);
  else if (horario) frases.push(`${opts.marca} ${horario}.`);

  // Frase 2: o que vende, por quanto, e a van.
  const tipos = juntar(listing.tipos.map((t) => t.name));
  const preco = opts.from
    ? opts.from.days > 1
      ? `a partir de ${formatBRL(opts.from.daily)} por dia em ${opts.from.days} diárias`
      : `a partir de ${formatBRL(opts.from.daily)} a diária`
    : null;
  const freq = listing.location.shuttle_frequency_minutes;
  const min = listing.location.shuttle_to_terminal_minutes;
  const temTransfer = listing.location.has_shuttle || freq != null || min != null;
  const transfer = temTransfer
    ? [
        temAmenidade(listing, "shuttle_free")
          ? "com transfer gratuito até o terminal"
          : "com transfer até o terminal",
        min != null ? `em cerca de ${min} min` : null,
        freq != null ? `saindo a cada ${freq} min` : null,
      ]
        .filter(Boolean)
        .join(", ")
        .replace("terminal, em cerca", "terminal em cerca")
    : null;
  const f2 = [tipos || null, preco, transfer].filter((p): p is string => p != null);
  if (f2.length > 0) frases.push(`${f2.join(", ")}.`);

  // Frase 3: como se estaciona e de quem é a reserva.
  if (ehSelfPark(listing)) frases.push("É self-park: você mesmo estaciona e leva a chave.");
  frases.push(
    caps.hubCheckout
      ? "A reserva é feita aqui, pela Movepark."
      : "A reserva é concluída no site do próprio estacionamento.",
  );

  return frases.join(" ");
}

// ---------------------------------------------------------------------------
// Quanto sai por dia e as faixas da tabela
// ---------------------------------------------------------------------------

export type PorDia = { dias: number; total: number; porDia: number };

/** O valor por dia em cada duração, do tipo de vaga mais barato (a primeira coluna da tabela). */
export function porDiaDaUnidade(tabela: TabelaDePreco | null): PorDia[] {
  if (!tabela) return [];
  const linhas: PorDia[] = [];
  for (const l of tabela.linhas) {
    const c = l.celulas[0];
    if (c?.total != null && c.porDia != null) {
      linhas.push({ dias: l.dias, total: c.total, porDia: c.porDia });
    }
  }
  return linhas;
}

/** "R$ 40,00 por 1 dia; R$ 29,90 por dia em 7 diárias; R$ 24,90 por dia em 15 e 30 diárias." */
export function frasePorDia(serie: PorDia[]): string | null {
  if (serie.length === 0) return null;
  // Durações seguidas com o mesmo valor por dia viram uma oração só.
  const grupos: { porDia: number; dias: number[] }[] = [];
  for (const p of serie) {
    const ultimo = grupos.at(-1);
    if (ultimo && ultimo.porDia === p.porDia) ultimo.dias.push(p.dias);
    else grupos.push({ porDia: p.porDia, dias: [p.dias] });
  }
  const partes = grupos.map((g) =>
    g.dias.length === 1 && g.dias[0] === 1
      ? `${formatBRL(g.porDia)} por 1 dia`
      : `${formatBRL(g.porDia)} por dia em ${juntar(g.dias.map(String))} diárias`,
  );
  return `${partes.join("; ")}.`;
}

export type FaixaDePreco = { rotulo: string; texto: string };

/**
 * As faixas que a tabela publica, com a regra de cada desconto: a diária avulsa e, em cada
 * duração de referência, quanto o dia fica mais barato que ela.
 *
 * O índice amostra 1, 7, 15 e 30 diárias, não o degrau exato da tabela do parceiro. Por isso
 * o texto diz "em 7 diárias" e não "a partir de 7": afirmar o degrau seria inventar regra.
 */
export function faixasDePreco(serie: PorDia[]): FaixaDePreco[] {
  const avulsa = serie.find((p) => p.dias === 1) ?? null;
  const faixas: FaixaDePreco[] = [];
  for (const p of serie) {
    if (p.dias === 1) {
      faixas.push({ rotulo: "Diária avulsa", texto: `${formatBRL(p.total)}, sem desconto.` });
      continue;
    }
    const pct =
      avulsa && avulsa.porDia > p.porDia ? Math.round((1 - p.porDia / avulsa.porDia) * 100) : null;
    faixas.push({
      rotulo: `Estadia de ${p.dias} diárias`,
      texto:
        pct != null
          ? `${formatBRL(p.porDia)} por dia, ${pct}% abaixo da diária avulsa. Total de ${formatBRL(p.total)}.`
          : `${formatBRL(p.porDia)} por dia. Total de ${formatBRL(p.total)}.`,
    });
  }
  return faixas;
}

/** De onde vem o preço da tabela e de quando ele é. Fato, vale nos dois modos de checkout. */
export function fonteDoPreco(listing: ListingDetail, conferidoEm: string | null): string {
  const externo = !getLocationCapabilities(listing.location).hubCheckout;
  const origem = externo
    ? "Fonte: tabela de preços do próprio estacionamento, lida pela Movepark"
    : "Fonte: tabela de preços do estacionamento no motor de reservas da Movepark";
  return conferidoEm ? `${origem} e atualizada em ${formatDate(conferidoEm)}.` : `${origem}.`;
}

// ---------------------------------------------------------------------------
// Comparativo com o destino
// ---------------------------------------------------------------------------

export type LinhaDoComparativo = {
  dias: number;
  total: number;
  /** Posição da unidade entre os estacionamentos com preço nessa duração (1 = o mais barato). */
  posicao: number;
  de: number;
  mediana: number;
};

export type ComparativoDoDestino = {
  preco: LinhaDoComparativo[];
  distancia: { km: number; medianaKm: number; de: number } | null;
  /** Há lote com preço pesquisado na conta: o texto precisa dizer de onde vem esse número. */
  temPesquisado: boolean;
};

/** Menor total de carro de cada unidade parceira na duração, por caminho da ficha. */
function totaisDosParceiros(unidades: PriceUnit[], dias: number): Map<string, number> {
  const porFicha = new Map<string, number>();
  for (const u of carUnits(unidades)) {
    const chave = u.public_path ?? `${u.company_slug}/${u.location_slug}`;
    const total = u.prices.find((p) => p.days === dias)?.total ?? null;
    if (total == null || total <= 0) continue;
    const atual = porFicha.get(chave);
    if (atual == null || total < atual) porFicha.set(chave, total);
  }
  return porFicha;
}

/**
 * Como a unidade fica contra os outros estacionamentos do mesmo destino: posição e mediana
 * de preço por duração, e a distância contra a mediana.
 *
 * Entram na conta os parceiros (preço do motor) e os lotes mapeados com preço pesquisado
 * ainda válido (ADR-010). A página diz isso ao lado do número e manda para a tabela do
 * destino, onde cada preço pesquisado aparece com a data. Nada disso vira `Offer`.
 * Com menos de três estacionamentos na duração a linha não sai: posição entre dois não é
 * comparativo.
 *
 * Vale também para a ficha do lote mapeado (blueprint de 18/12/2026): quando `loteAtual` é um
 * dos `prospects`, o preço dele na conta é o pesquisado, que já estava entre os "todos".
 * `destinoSlug` só serve para achar esse lote quando a RPC não trouxe o `public_path`.
 */
export function comparativoDoDestino(args: {
  /** Caminho da ficha atual (`/estacionamentos/<destino>/<lote>`). */
  loteAtual: string;
  unidades: PriceUnit[];
  prospects: ProspectCard[];
  /** Distância que a ficha publica para esta unidade, em km. */
  distanciaKm: number | null;
  /** Slug público do destino, para reconhecer o lote mapeado sem `public_path`. */
  destinoSlug?: string;
  now?: Date;
}): ComparativoDoDestino {
  const now = args.now ?? new Date();
  const caminhoDoLote = (p: ProspectCard) =>
    p.public_path ??
    (args.destinoSlug ? caminhoFicha(args.destinoSlug, p.public_slug ?? p.slug) : null);
  const loteMapeado = args.prospects.find((p) => caminhoDoLote(p) === args.loteAtual) ?? null;
  const minhaPesquisa = loteMapeado ? precoPesquisado(loteMapeado, now) : null;
  const pesquisas = args.prospects
    .map((p) => precoPesquisado(p, now))
    .filter((p): p is NonNullable<typeof p> => p != null);

  const preco: LinhaDoComparativo[] = [];
  for (const dias of INDEX_DURATIONS) {
    const parceiros = totaisDosParceiros(args.unidades, dias);
    const meu =
      parceiros.get(args.loteAtual) ??
      minhaPesquisa?.linhas.find((l) => l.days === dias)?.total ??
      null;
    if (meu == null) continue;
    const pesquisados = pesquisas
      .map((p) => p.linhas.find((l) => l.days === dias)?.total ?? null)
      .filter((t): t is number => t != null);
    const todos = [...parceiros.values(), ...pesquisados];
    if (todos.length < 3) continue;
    preco.push({
      dias,
      total: meu,
      posicao: todos.filter((t) => t < meu).length + 1,
      de: todos.length,
      mediana: mediana(todos)!,
    });
  }

  let distancia: ComparativoDoDestino["distancia"] = null;
  if (args.distanciaKm != null) {
    const outros = new Map<string, number>();
    for (const u of args.unidades) {
      const chave = u.public_path ?? `${u.company_slug}/${u.location_slug}`;
      if (chave === args.loteAtual || u.distance_m == null) continue;
      outros.set(chave, u.distance_m / 1000);
    }
    // O próprio lote mapeado já entra por `distanciaKm`: sem o filtro contaria duas vezes.
    const mapeados = args.prospects
      .filter((p) => p !== loteMapeado)
      .map((p) => p.distance_km)
      .filter((km): km is number => km != null && Number.isFinite(km));
    const todas = [args.distanciaKm, ...outros.values(), ...mapeados];
    if (todas.length >= 3) {
      distancia = { km: args.distanciaKm, medianaKm: mediana(todas)!, de: todas.length };
    }
  }

  return { preco, distancia, temPesquisado: pesquisas.length > 0 };
}

/** "2º menor preço entre 9 estacionamentos" / "o menor preço entre 9 estacionamentos". */
export function textoDaPosicao(l: LinhaDoComparativo): string {
  return l.posicao === 1
    ? `o menor preço entre ${l.de} estacionamentos`
    : `${l.posicao}º menor preço entre ${l.de} estacionamentos`;
}

/** A frase da distância comparada: mais perto, mais longe ou na mediana. */
export function fraseDaDistanciaComparada(
  marca: string,
  d: NonNullable<ComparativoDoDestino["distancia"]>,
  destino: SeoDestination,
): string {
  const base = `${marca} fica a ${formatDistance(d.km)} ${doDestino(destino)}, em linha reta. A mediana dos ${d.de} estacionamentos da região é ${formatDistance(d.medianaKm)}`;
  if (d.km > d.medianaKm)
    return `${base}: esta unidade fica mais longe que a maioria, e o caminho até o terminal é pelo transfer.`;
  if (d.km < d.medianaKm) return `${base}: esta unidade fica mais perto que a maioria.`;
  return `${base}.`;
}

// ---------------------------------------------------------------------------
// Pontos fortes e pontos de atenção
// ---------------------------------------------------------------------------

export type PontosDaFicha = { fortes: string[]; atencao: string[] };

const CODIGOS_COBERTOS = new Set(["covered", "valet_covered"]);

/**
 * O que a unidade tem de bom e o que pede atenção, derivado do cadastro e da tabela.
 *
 * "Ponto de atenção" não é asterisco (ADR-009 proíbe nota que contradiga bloco visível): é
 * informação que a página já afirma em outro lugar, dita de frente. Nenhum item nasce de
 * avaliação de cliente nem de texto livre.
 */
export function pontosDaFicha(
  listing: ListingDetail,
  opts: {
    marca: string;
    serie: PorDia[];
    comparativo: ComparativoDoDestino | null;
    /** Nota do Google ainda válida (a régua do bloco de avaliações), ou nula. */
    google: { rating: number; count: number } | null;
  },
): PontosDaFicha {
  const caps = getLocationCapabilities(listing.location);
  const fortes: string[] = [];
  const atencao: string[] = [];
  const loc = listing.location;

  if (listing.tipos.length > 0 && listing.tipos.every((t) => CODIGOS_COBERTOS.has(t.code))) {
    fortes.push("Todas as vagas são cobertas.");
  }
  if (ehSelfPark(listing)) fortes.push("Self-park: você estaciona e fica com a chave.");
  if (loc.has_shuttle || loc.shuttle_frequency_minutes != null) {
    const gratis = temAmenidade(listing, "shuttle_free") ? "gratuito" : "incluso";
    fortes.push(
      loc.shuttle_frequency_minutes != null
        ? `Transfer ${gratis} até o terminal, com van a cada ${loc.shuttle_frequency_minutes} min.`
        : `Transfer ${gratis} até o terminal.`,
    );
  }
  if (loc.go2park_enabled)
    fortes.push("Transfer ao vivo: você acompanha a van no mapa pelo celular.");
  if (loc.is_24h) fortes.push("Funciona 24 horas, todos os dias.");
  const seguros = [
    temAmenidade(listing, "insured") ? "estacionamento segurado" : null,
    temAmenidade(listing, "flight_insurance") ? "seguro voo" : null,
  ].filter((s): s is string => s != null);
  if (seguros.length > 0) {
    const frase = juntar(seguros);
    fortes.push(`${frase.charAt(0).toUpperCase()}${frase.slice(1)}.`);
  }
  if (temAmenidade(listing, "cameras_24h")) fortes.push("Câmeras 24 horas.");
  const maisBarata = opts.comparativo?.preco.find((l) => l.posicao === 1);
  if (maisBarata) {
    fortes.push(
      `É ${textoDaPosicao(maisBarata)} da região em ${maisBarata.dias === 1 ? "1 diária" : `${maisBarata.dias} diárias`}.`,
    );
  }

  // Atenção 1: o menor valor por dia só vale em estadia longa.
  const avulsa = opts.serie.find((p) => p.dias === 1);
  const menor = [...opts.serie].sort((a, b) => a.porDia - b.porDia || a.dias - b.dias)[0];
  if (avulsa && menor && menor.porDia < avulsa.porDia) {
    atencao.push(
      `O menor valor por dia (${formatBRL(menor.porDia)}) aparece na estadia de ${menor.dias} diárias. Para 1 dia, a diária é ${formatBRL(avulsa.total)}.`,
    );
  }
  // Atenção 2: longe do terminal, depende da van.
  const d = opts.comparativo?.distancia;
  if (d && d.km > d.medianaKm) {
    atencao.push(
      `Fica a ${formatDistance(d.km)}, mais longe que a mediana da região (${formatDistance(d.medianaKm)}). Conte o tempo do transfer na ida e na volta.`,
    );
  }
  // Atenção 3: de quem são as regras da reserva.
  if (!caps.hubCheckout) {
    atencao.push(
      `A reserva é concluída no site de ${opts.marca}. Cancelamento, alteração e reembolso seguem as regras do estacionamento, e as garantias da Movepark não valem para ela.`,
    );
  }
  // Atenção 4: nota do Google abaixo de 4.
  if (opts.google && opts.google.rating < 4) {
    atencao.push(
      `A nota no Google é ${opts.google.rating.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} de 5. Leia as avaliações mais abaixo antes de reservar.`,
    );
  }

  return { fortes, atencao };
}

// ---------------------------------------------------------------------------
// Rota, volta e origem dos dados
// ---------------------------------------------------------------------------

export type LinksDeRota = { waze: string; google: string };

/** "Abrir no Waze" e "Traçar rota no Google Maps". Nulo sem coordenadas da unidade. */
export function linksDeRota(alvo: {
  latitude: number | null;
  longitude: number | null;
  placeId?: string | null;
}): LinksDeRota | null {
  if (alvo.latitude == null || alvo.longitude == null) return null;
  const ll = `${alvo.latitude},${alvo.longitude}`;
  const g = new URLSearchParams({ api: "1", destination: ll, travelmode: "driving" });
  if (alvo.placeId) g.set("destination_place_id", alvo.placeId);
  return {
    waze: `https://waze.com/ul?ll=${encodeURIComponent(ll)}&navigate=yes`,
    google: `https://www.google.com/maps/dir/?${g.toString()}`,
  };
}

/**
 * A resposta da FAQ da própria unidade sobre a volta de viagem ("onde espero a van quando
 * volto?"), para a seção de chegada mostrar aberta o que ficava fechado no acordeão.
 *
 * A fonte continua sendo a linha da FAQ (ADR-002: nada é duplicado no banco). Só escopo
 * `location`: a resposta do destino é genérica e não diz onde a van DESTA unidade para.
 */
export function respostaDaVolta(
  faqs: { scope: string; question: string; answer: string }[] | null | undefined,
): { question: string; answer: string } | null {
  const item = (faqs ?? []).find(
    (f) =>
      f.scope === "location" &&
      /\bvolt[oa]\b|\bvoltar\b|\bdesembar/i.test(f.question) &&
      /\bvan\b|transfer|traslado/i.test(f.question),
  );
  return item ? { question: item.question, answer: item.answer } : null;
}

/** "virapark.movepark.co", para o CTA externo dizer para onde o clique leva. */
export function hostDoCheckoutExterno(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}

export type OrigemDoDado = { rotulo: string; texto: string };

/** "Sobre os dados desta página": de onde vem cada número e de quando ele é. */
export function sobreOsDados(
  listing: ListingDetail,
  opts: {
    marca: string;
    precoConferidoEm: string | null;
    distancia: DistanciaDaUnidade | null;
    googleFetchedAt: string | null;
    comparativo: ComparativoDoDestino | null;
  },
): OrigemDoDado[] {
  const externo = !getLocationCapabilities(listing.location).hubCheckout;
  const itens: OrigemDoDado[] = [];
  itens.push({
    rotulo: "Preços",
    texto: `${externo ? `Tabela pública de ${opts.marca}, lida pela Movepark direto do site de reservas do estacionamento` : `Tabela de ${opts.marca} no motor de reservas da Movepark`}${opts.precoConferidoEm ? `, atualizada em ${formatDate(opts.precoConferidoEm)}` : ""}. O valor da sua reserva é o que aparece depois de escolher as datas.`,
  });
  itens.push({
    rotulo: "Endereço, horário e transfer",
    texto: `Cadastro de ${opts.marca} na Movepark, informado pelo estacionamento.`,
  });
  if (opts.distancia) {
    itens.push({
      rotulo: "Distância",
      texto:
        "Calculada pela Movepark em linha reta, a partir das coordenadas do estacionamento. O trajeto de carro ou de van é maior.",
    });
  }
  if (opts.comparativo && (opts.comparativo.preco.length > 0 || opts.comparativo.distancia)) {
    itens.push({
      rotulo: "Comparativo",
      texto: opts.comparativo.temPesquisado
        ? "Considera os estacionamentos com reserva online na Movepark e os que tiveram o preço pesquisado por nós no site de cada um, com a data na tabela de preços do destino."
        : "Considera os estacionamentos com reserva online na Movepark neste destino.",
    });
  }
  if (opts.googleFetchedAt) {
    itens.push({
      rotulo: "Avaliações",
      texto: `Nota e avaliações do perfil do estacionamento no Google, lidas em ${formatDate(opts.googleFetchedAt)}. A ficha exibe só as avaliações de 4 estrelas ou mais, e o texto sai como foi escrito, sem edição.`,
    });
  }
  return itens;
}
