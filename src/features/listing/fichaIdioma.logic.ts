/**
 * O conteúdo da ficha de unidade em inglês (`/en/airport-parking/<destino>/<lote>`).
 *
 * Decisão Q-024, de 18/12/2026: a unidade entra no multi-idioma. O concorrente publica a
 * ficha da Virapark em inglês com `hreflang`, e a nossa respondia 404. Ver
 * docs/specs/multilingue.md e docs/specs/ficha-unidade-modelo.md.
 *
 * Tudo aqui é texto escrito a partir de DADO (cadastro, índice de preço, comparativo), o
 * mesmo dado da ficha portuguesa. Nada é tradução de frase: as contas vêm prontas de
 * `fichaConteudo.logic.ts` e `fatosDaUnidade.logic.ts`, e este arquivo só as escreve em
 * inglês. Por isso a página existe para qualquer unidade no mesmo dia, sem tradutor.
 *
 * O que NÃO sai daqui: texto livre do banco em português (aviso do estacionamento, "como
 * chegar", avaliações de clientes). Entra só o que tem tradução publicada em `faq_i18n`.
 *
 * ADR-009: fato da unidade (endereço, horário, transfer, preço de tabela) renderiza sempre.
 * Nenhuma frase promete cancelamento, alteração ou garantia: a página diz onde a reserva
 * fecha e de quem são as regras, lendo `getLocationCapabilities`.
 *
 * Só inglês por enquanto. O espanhol entra quando alguém escrever o texto: `LOCALES_DA_FICHA`
 * (`@/lib/i18n`) é a lista que as rotas, o sitemap e o `hreflang` consultam.
 */

import {
  LOCALES_DA_FICHA,
  caminhoDaFichaNoIdioma,
  type Locale,
  type LocaleTraduzido,
} from "@/lib/i18n";
import { nomeDaVaga } from "@/lib/i18nVaga";
import { localBusinessSchema, productOfferSchema } from "@/lib/jsonld";
import { isSnapshotFresh } from "@/features/reviews/google.logic";
import { getLocationCapabilities } from "./capabilities";
import {
  ehSelfPark,
  hostDoCheckoutExterno,
  porDiaDaUnidade,
  type ComparativoDoDestino,
  type DistanciaDaUnidade,
  type PorDia,
} from "./fichaConteudo.logic";
import { tabelaDePrecoDaUnidade } from "./fatosDaUnidade.logic";
import type { ListingDetail } from "./api";
import type { PriceShowcase } from "./reservation.logic";
import type { PriceUnit } from "@/features/price-index/priceIndex.logic";

// ---------------------------------------------------------------------------
// Formato
// ---------------------------------------------------------------------------

/** "R$ 1,200.00": o real com a pontuação que o leitor de inglês espera. */
export function brlEn(valor: number): string {
  return `R$ ${valor.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** "3.7 km", "979 m". */
export function distanciaEn(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  const arred = Math.round(km * 10) / 10;
  return `${Number.isInteger(arred) ? String(arred) : arred.toFixed(1)} km`;
}

/** "Dec 3, 2026", sempre no fuso de Brasília, que é o da tabela. */
export function dataEn(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "America/Sao_Paulo",
  });
}

/** "1st", "2nd", "3rd", "8th", "11th", "22nd". */
export function ordinalEn(n: number): string {
  const resto100 = n % 100;
  if (resto100 >= 11 && resto100 <= 13) return `${n}th`;
  const sufixo = { 1: "st", 2: "nd", 3: "rd" }[n % 10] ?? "th";
  return `${n}${sufixo}`;
}

function juntarEn(itens: string[]): string {
  if (itens.length <= 1) return itens[0] ?? "";
  if (itens.length === 2) return `${itens[0]} and ${itens[1]}`;
  return `${itens.slice(0, -1).join(", ")} and ${itens[itens.length - 1]}`;
}

const estadia = (dias: number) => (dias === 1 ? "1 day" : `${dias} days`);

/**
 * Comodidades em inglês, pelo `code`. Conjunto fechado e vocabulário de produto, como o tipo
 * de vaga em `i18nVaga.ts`. Código desconhecido fica de fora: nome em português no meio da
 * lista em inglês é pior que um item a menos.
 */
const COMODIDADE_EN: Record<string, string> = {
  battery_service: "Battery maintenance",
  cameras_24h: "24-hour cameras",
  car_wash: "Car wash available",
  cover_protection: "Car cover",
  ev_charger: "EV charger",
  flight_insurance: "Flight insurance",
  gated_access: "Gated entrance",
  insured: "Insured parking",
  lounge: "Waiting lounge",
  motorcycle: "Motorcycle spots",
  on_site_24h: "Staff on site 24 hours",
  pcd: "Accessible spots",
  restroom: "Restrooms",
  self_park: "Self-park",
  shuttle_free: "Free shuttle",
  valet: "Valet",
  vending_machine: "Snack and drink machine",
  walking_distance: "Walking distance to the terminal",
  wifi: "Free Wi-Fi",
};

const CODIGOS_COBERTOS = new Set(["covered", "garage", "premium"]);

// ---------------------------------------------------------------------------
// Conteúdo
// ---------------------------------------------------------------------------

export type PerguntaEn = { pergunta: string; resposta: string };
export type ParEn = { rotulo: string; texto: string };

export type FichaEmIngles = {
  marca: string;
  destino: string;
  titulo: string;
  descricao: string;
  h1: string;
  abertura: string;
  fatos: ParEn[];
  tabela: {
    tipos: string[];
    linhas: { duracao: string; celulas: { total: string | null; porDia: string | null }[] }[];
    nota: string;
  } | null;
  porDia: string | null;
  faixas: ParEn[];
  fonte: string | null;
  comparativo: {
    linhas: { duracao: string; aqui: string; posicao: string; mediana: string }[];
    distancia: string | null;
    nota: string;
  } | null;
  fortes: string[];
  atencao: string[];
  chegada: { endereco: string | null; transfer: string | null; aoVivo: string | null };
  comodidades: string[];
  reserva: { texto: string; botao: string; href: string; externo: boolean };
  perguntas: PerguntaEn[];
  sobreOsDados: ParEn[];
};

export type EntradaDaFichaEn = {
  listing: ListingDetail;
  /** Nome do destino em inglês (`destination_i18n.seo_label`), sem o código. */
  destinoEn: string;
  /** Caminho da ficha em português, para onde vai quem reserva unidade de checkout Hub. */
  caminhoPt: string;
  precos: PriceUnit[] | null;
  distancia: DistanciaDaUnidade | null;
  comparativo: ComparativoDoDestino | null;
  now?: Date;
};

/** "Viracopos Airport (VCP)": o código entra uma vez só, e só quando é IATA. */
export function destinoComCodigo(nome: string, codigo: string | null | undefined): string {
  const limpo = nome.trim();
  // Só código IATA de verdade merece parênteses: a rodoviária guarda um slug no campo
  // (`tiete`), e a ficha dela saiu com "(tiete)" no H1 em 18/12/2026.
  const iata = codigo?.trim();
  return iata && /^[A-Z]{3}$/.test(iata) && !limpo.includes(iata) ? `${limpo} (${iata})` : limpo;
}

function frasePorDiaEn(serie: PorDia[]): string | null {
  if (serie.length === 0) return null;
  const grupos: { porDia: number; dias: number[] }[] = [];
  for (const p of serie) {
    const ultimo = grupos.at(-1);
    if (ultimo && ultimo.porDia === p.porDia) ultimo.dias.push(p.dias);
    else grupos.push({ porDia: p.porDia, dias: [p.dias] });
  }
  const partes = grupos.map((g) =>
    g.dias.length === 1 && g.dias[0] === 1
      ? `${brlEn(g.porDia)} for 1 day`
      : `${brlEn(g.porDia)} per day on ${juntarEn(g.dias.map(String))}-day stays`,
  );
  return `${partes.join("; ")}.`;
}

function faixasEn(serie: PorDia[]): ParEn[] {
  const avulsa = serie.find((p) => p.dias === 1);
  return serie.map((p) => {
    if (p.dias === 1) return { rotulo: "Single day", texto: `${brlEn(p.total)}, no discount.` };
    const pct =
      avulsa && avulsa.porDia > p.porDia ? Math.round((1 - p.porDia / avulsa.porDia) * 100) : null;
    return {
      rotulo: `${p.dias}-day stay`,
      texto: `${brlEn(p.porDia)} per day${pct ? `, ${pct}% below the single-day rate` : ""}. Total ${brlEn(p.total)}.`,
    };
  });
}

/**
 * Tudo o que a ficha em inglês escreve, pronto para a página só renderizar. Cada pedaço some
 * sozinho quando falta o dado: página sem preço não tem tabela, e não tem frase sobre preço.
 */
export function fichaEmIngles(e: EntradaDaFichaEn): FichaEmIngles {
  const now = e.now ?? new Date();
  const { listing } = e;
  const loc = listing.location;
  const caps = getLocationCapabilities(loc);
  const marca = listing.company.name;
  const destino = destinoComCodigo(e.destinoEn, loc.destination?.code);
  const cidade = loc.destination?.city?.trim() || null;
  const tem = (codigo: string) => (listing.amenities ?? []).some((a) => a.code === codigo);
  const selfPark = ehSelfPark(listing);
  const valet = tem("valet") || listing.tipos.some((t) => t.code === "valet");
  const vanGratis = tem("shuttle_free");
  const temVan = loc.has_shuttle || loc.shuttle_frequency_minutes != null;
  const tipos = listing.tipos.map((t) => nomeDaVaga("en", t.code, t.name));
  const host = hostDoCheckoutExterno(listing.external_checkout_url);
  const externo = !caps.hubCheckout;

  const tabelaPt = e.precos ? tabelaDePrecoDaUnidade(e.precos, listing.tipos) : null;
  const serie = porDiaDaUnidade(tabelaPt);
  const avulsa = serie.find((p) => p.dias === 1) ?? null;
  const menor = [...serie].sort((a, b) => a.porDia - b.porDia || a.dias - b.dias)[0] ?? null;
  const atualizadoEm = tabelaPt?.conferidoEm ? dataEn(tabelaPt.conferidoEm) : null;

  const google =
    listing.google &&
    listing.google.rating != null &&
    listing.google.user_rating_count > 0 &&
    isSnapshotFresh(listing.google.fetched_at, now)
      ? {
          nota: listing.google.rating,
          total: listing.google.user_rating_count,
          lidoEm: dataEn(listing.google.fetched_at),
        }
      : null;

  // -- Transfer, em uma frase reutilizada na abertura, no resumo e nas perguntas.
  const minutos = loc.shuttle_to_terminal_minutes;
  const frequencia = loc.shuttle_frequency_minutes;
  const detalheDaVan = [
    minutos != null ? `a ride of about ${minutos} min` : null,
    frequencia != null ? `leaving every ${frequencia} min` : null,
  ]
    .filter(Boolean)
    .join(", ");

  // -- Abertura.
  const frases: string[] = [];
  const onde = e.distancia
    ? `${cidade ? `in ${cidade}, ` : ""}${distanciaEn(e.distancia.km)} from ${destino} in a straight line`
    : `${cidade ? `in ${cidade}, ` : ""}near ${destino}`;
  frases.push(
    `${marca} is a parking lot ${onde}${loc.is_24h ? ", open 24 hours a day, every day" : ""}.`,
  );
  const preco = avulsa
    ? menor && menor.porDia < avulsa.porDia
      ? `from ${brlEn(avulsa.total)} for one day, or ${brlEn(menor.porDia)} per day on a ${menor.dias}-day stay`
      : `from ${brlEn(avulsa.total)} per day`
    : menor
      ? `from ${brlEn(menor.porDia)} per day on a ${menor.dias}-day stay`
      : null;
  const van = temVan
    ? `${vanGratis ? "a free shuttle" : "a shuttle"} to the terminal${detalheDaVan ? ` (${detalheDaVan})` : ""}`
    : null;
  if (tipos.length > 0 || preco || van) {
    const oferta = [tipos.length > 0 ? juntarEn(tipos) : null, preco].filter(Boolean).join(", ");
    frases.push(
      `${oferta ? `${oferta.charAt(0).toUpperCase()}${oferta.slice(1)}` : "Parking"}${van ? `, with ${van}` : ""}.`,
    );
  }
  if (selfPark) frases.push("It is self-park: you park the car yourself and keep the key.");
  frases.push(
    externo
      ? "You complete the booking on the lot's own website, which is in Portuguese."
      : "You book online with Movepark. The date picker and the checkout are in Portuguese.",
  );

  // -- Resumo.
  const fatos: ParEn[] = [];
  if (e.distancia) {
    fatos.push({
      rotulo: "Distance",
      texto: `${distanciaEn(e.distancia.km)} from ${destino}, in a straight line`,
    });
  }
  if (temVan) {
    fatos.push({
      rotulo: "Shuttle",
      texto: `${vanGratis ? "Free shuttle" : "Shuttle"} to the terminal${detalheDaVan ? `, ${detalheDaVan}` : ""}`,
    });
  }
  if (loc.is_24h) fatos.push({ rotulo: "Hours", texto: "24 hours a day, every day" });
  if (tipos.length > 0) {
    fatos.push({ rotulo: tipos.length > 1 ? "Spot types" : "Spot type", texto: juntarEn(tipos) });
  }
  if (selfPark) {
    fatos.push({ rotulo: "How you park", texto: "Self-park: you park and keep the key" });
  } else if (valet) {
    fatos.push({ rotulo: "How you park", texto: "Valet: an attendant parks the car" });
  }
  if (google) {
    fatos.push({
      rotulo: "Google rating",
      texto: `${google.nota.toFixed(1)} out of 5, from ${google.total.toLocaleString("en-US")} reviews`,
    });
  }
  fatos.push({
    rotulo: "Booking",
    texto: externo
      ? `On ${host ?? "the lot's own website"}, run by ${marca}`
      : "Online with Movepark",
  });
  if (loc.address) fatos.push({ rotulo: "Address", texto: loc.address });

  // -- Tabela de preço.
  const tabela =
    tabelaPt && tabelaPt.linhas.length > 0
      ? {
          tipos: tabelaPt.tipos.map((t) => nomeDaVaga("en", t.codigo, t.nome)),
          linhas: tabelaPt.linhas.map((l) => ({
            duracao: estadia(l.dias),
            celulas: l.celulas.map((c) => ({
              total: c.total != null ? brlEn(c.total) : null,
              porDia: c.porDia != null && l.dias > 1 ? `${brlEn(c.porDia)} per day` : null,
            })),
          })),
          nota: `Total for the stay, in Brazilian reais (R$)${atualizadoEm ? `, from the price list updated on ${atualizadoEm}` : ""}. The price of your booking is the one shown after you pick the dates.`,
        }
      : null;

  const fonte = tabela
    ? externo
      ? `Source: ${marca}'s own price list, read by Movepark${atualizadoEm ? ` and updated on ${atualizadoEm}` : ""}.`
      : `Source: Movepark's booking engine, the same prices as the checkout${atualizadoEm ? `, updated on ${atualizadoEm}` : ""}.`
    : null;

  // -- Comparativo.
  const comparativo =
    e.comparativo && (e.comparativo.preco.length > 0 || e.comparativo.distancia)
      ? {
          linhas: e.comparativo.preco.map((l) => ({
            duracao: estadia(l.dias),
            aqui: brlEn(l.total),
            posicao:
              l.posicao === 1
                ? `Lowest price of ${l.de} lots`
                : `${ordinalEn(l.posicao)} lowest price of ${l.de} lots`,
            mediana: brlEn(l.mediana),
          })),
          distancia: e.comparativo.distancia
            ? (() => {
                const d = e.comparativo!.distancia!;
                const base = `${marca} is ${distanciaEn(d.km)} from ${destino}, in a straight line. The median for the ${d.de} lots in the area is ${distanciaEn(d.medianaKm)}`;
                if (d.km > d.medianaKm) {
                  return `${base}, so this one is farther than most${temVan ? " and you reach the terminal by shuttle" : ""}.`;
                }
                if (d.km < d.medianaKm) return `${base}, so this one is closer than most.`;
                return `${base}, the same as this one.`;
              })()
            : null,
          nota: e.comparativo.temPesquisado
            ? "The ranking uses each lot's cheapest car spot, covered or not. It counts the lots with online booking on Movepark and the ones whose price we researched ourselves, each with its own date."
            : "The ranking uses each lot's cheapest car spot, covered or not, among the lots with online booking on Movepark.",
        }
      : null;

  // -- Pontos fortes e de atenção: as mesmas condições de `pontosDaFicha`, em inglês.
  const fortes: string[] = [];
  const atencao: string[] = [];
  if (listing.tipos.length > 0 && listing.tipos.every((t) => CODIGOS_COBERTOS.has(t.code))) {
    fortes.push("Every spot is covered.");
  }
  if (selfPark) fortes.push("Self-park: you park the car and keep the key.");
  if (temVan) {
    fortes.push(
      frequencia != null
        ? `${vanGratis ? "Free shuttle" : "Shuttle included"} to the terminal, with a van every ${frequencia} min.`
        : `${vanGratis ? "Free shuttle" : "Shuttle included"} to the terminal.`,
    );
  }
  if (loc.go2park_enabled) {
    fortes.push("Live shuttle tracking: you follow the van on a map on your phone.");
  }
  if (loc.is_24h) fortes.push("Open 24 hours a day, every day.");
  const seguros = [
    tem("insured") ? "insured parking" : null,
    tem("flight_insurance") ? "flight insurance" : null,
  ].filter((s): s is string => s != null);
  if (seguros.length > 0) {
    const frase = juntarEn(seguros);
    fortes.push(`${frase.charAt(0).toUpperCase()}${frase.slice(1)}.`);
  }
  if (tem("cameras_24h")) fortes.push("24-hour cameras.");
  const maisBarata = e.comparativo?.preco.find((l) => l.posicao === 1);
  if (maisBarata) {
    fortes.push(
      `Lowest price of ${maisBarata.de} lots in the area for a ${maisBarata.dias}-day stay.`,
    );
  }

  if (avulsa && menor && menor.porDia < avulsa.porDia) {
    atencao.push(
      `The lowest rate per day (${brlEn(menor.porDia)}) applies to a ${menor.dias}-day stay. For a single day you pay ${brlEn(avulsa.total)}.`,
    );
  }
  const d = e.comparativo?.distancia;
  if (d && d.km > d.medianaKm) {
    atencao.push(
      `It is ${distanciaEn(d.km)} away, farther than the area median (${distanciaEn(d.medianaKm)}). Allow for the shuttle ride on the way out and on the way back.`,
    );
  }
  if (externo) {
    atencao.push(
      `You complete the booking on ${marca}'s website, in Portuguese. Cancellation, changes and refunds follow the lot's rules, and Movepark's guarantees do not apply to it.`,
    );
  } else {
    atencao.push("The booking steps on Movepark (date picker and checkout) are in Portuguese.");
  }
  if (google && google.nota < 4) {
    atencao.push(
      `The Google rating is ${google.nota.toFixed(1)} out of 5. Read the reviews on Google before you book.`,
    );
  }

  // -- Chegada.
  const chegada = {
    endereco: loc.address ?? null,
    transfer: temVan
      ? `${vanGratis ? "Free shuttle" : "Shuttle"} to the terminal${detalheDaVan ? `: ${detalheDaVan}` : ""}.`
      : null,
    aoVivo: loc.go2park_enabled
      ? "Live shuttle tracking by Go2Park: you follow the van on a map on your phone, with no app to install."
      : null,
  };

  const comodidades = (listing.amenities ?? [])
    .map((a) => COMODIDADE_EN[a.code])
    .filter((n): n is string => Boolean(n));

  // -- Reserva.
  const reserva = externo
    ? {
        externo: true,
        texto: `You complete the booking on ${host ?? "the lot's own website"}, run by ${marca}. The site is in Portuguese. Cancellation, changes and support follow the lot's terms.`,
        botao: host ? `Book on ${host}` : `Book with ${marca}`,
        href: listing.external_checkout_url ?? e.caminhoPt,
      }
    : {
        externo: false,
        texto:
          "You pick the dates and pay on Movepark. Those steps are in Portuguese, and the price is the one shown before you pay.",
        botao: "Choose dates",
        href: e.caminhoPt,
      };

  // -- Perguntas, escritas dos mesmos dados. As traduzidas do banco entram na página, depois.
  const perguntas: PerguntaEn[] = [];
  if (serie.length > 0) {
    perguntas.push({
      pergunta: `How much does ${marca} cost for ${juntarEn(serie.map((p) => String(p.dias)))} days?`,
      resposta: `${serie
        .map((p) => `${brlEn(p.total)} for ${estadia(p.dias)}`)
        .join(
          "; ",
        )}. These are totals for the cheapest spot type, in Brazilian reais${atualizadoEm ? `, from the price list updated on ${atualizadoEm}` : ""}.`,
    });
  }
  if (loc.address) {
    perguntas.push({
      pergunta: `Where is ${marca} and how far is it from the terminal?`,
      resposta: `The address is ${loc.address}.${e.distancia ? ` It is ${distanciaEn(e.distancia.km)} from ${destino} in a straight line; the drive is longer.` : ""}`,
    });
  }
  perguntas.push({
    pergunta: `Does ${marca} have a shuttle to the terminal?`,
    resposta: temVan
      ? `Yes. ${vanGratis ? "The shuttle is free" : "The shuttle is included"}${
          frequencia != null ? ` and a van leaves every ${frequencia} minutes` : ""
        }.${minutos != null ? ` The ride to the terminal takes about ${minutos} minutes.` : ""}${
          loc.go2park_enabled ? " You can follow the van on a map on your phone." : ""
        }`
      : `${marca} does not list a shuttle. Check how you get to the terminal before you book.`,
  });
  if (tipos.length > 0) {
    const coberta = listing.tipos.every((t) => CODIGOS_COBERTOS.has(t.code))
      ? "Every spot is covered."
      : `Spot types: ${juntarEn(tipos)}.`;
    const comoEstaciona = selfPark
      ? " It is self-park: you park the car yourself and keep the key."
      : valet
        ? " It is valet: an attendant parks the car for you."
        : "";
    perguntas.push({
      pergunta: `Is parking at ${marca} covered? Is it valet or self-park?`,
      resposta: `${coberta}${comoEstaciona}`,
    });
  }
  if (loc.is_24h) {
    perguntas.push({
      pergunta: `Is ${marca} open 24 hours?`,
      resposta:
        "Yes. It is open 24 hours a day, every day, so you can drop off and pick up the car at any time.",
    });
  }
  perguntas.push({
    pergunta: `How do I book ${marca}?`,
    resposta: reserva.texto,
  });

  // -- Origem dos dados.
  const sobreOsDados: ParEn[] = [];
  if (tabela) {
    sobreOsDados.push({
      rotulo: "Prices",
      texto: externo
        ? `${marca}'s public price list, read by Movepark straight from the lot's booking site${atualizadoEm ? ` and updated on ${atualizadoEm}` : ""}. The price of your booking is the one shown after you pick the dates.`
        : `${marca}'s price list in Movepark's booking engine${atualizadoEm ? `, updated on ${atualizadoEm}` : ""}. The price of your booking is the one shown after you pick the dates.`,
    });
  }
  sobreOsDados.push({
    rotulo: "Address, hours and shuttle",
    texto: `${marca}'s record on Movepark, as reported by the lot.`,
  });
  if (e.distancia) {
    sobreOsDados.push({
      rotulo: "Distance",
      texto:
        "Measured by Movepark in a straight line from the lot's coordinates. The drive or the shuttle ride is longer.",
    });
  }
  if (comparativo) {
    sobreOsDados.push({
      rotulo: "Comparison",
      texto: e.comparativo?.temPesquisado
        ? "Covers the lots with online booking on Movepark and the ones whose price we researched on each lot's own website."
        : "Covers the lots with online booking on Movepark.",
    });
  }
  if (google) {
    sobreOsDados.push({
      rotulo: "Google rating",
      texto: `The rating of the lot's Google profile, read on ${google.lidoEm}.`,
    });
  }

  // -- Título e descrição.
  const destinoCurto = e.destinoEn.trim();
  const titulo = `${marca} parking near ${destinoCurto}: prices and shuttle | Movepark`;
  const partesDaDescricao = [
    `${marca} is ${e.distancia ? `${distanciaEn(e.distancia.km)} from` : "near"} ${destinoCurto}${loc.is_24h ? ", open 24 hours" : ""}.`,
    menor
      ? `From ${brlEn(menor.porDia)} per day${menor.dias > 1 ? ` on a ${menor.dias}-day stay` : ""}.`
      : null,
    "Prices, shuttle and how to book.",
  ].filter(Boolean);

  return {
    marca,
    destino,
    titulo,
    descricao: partesDaDescricao.join(" "),
    h1: `${marca}: parking near ${destino}`,
    abertura: frases.join(" "),
    fatos,
    tabela,
    porDia: frasePorDiaEn(serie),
    faixas: faixasEn(serie),
    fonte,
    comparativo,
    fortes,
    atencao,
    chegada,
    comodidades,
    reserva,
    perguntas,
    sobreOsDados,
  };
}

// ---------------------------------------------------------------------------
// As outras unidades do destino que também têm ficha em inglês
// ---------------------------------------------------------------------------

export type VizinhoEn = { nome: string; lote: string; texto: string };

/**
 * As outras unidades parceiras do mesmo destino, com distância e o menor preço de 1 dia.
 *
 * Só unidade parceira: lote mapeado não tem ficha em inglês, e link para página que não
 * existe naquele idioma é o defeito que o `check-internal-links` reprova no build.
 */
export function vizinhosEmIngles(unidades: PriceUnit[], caminhoPtAtual: string): VizinhoEn[] {
  const porFicha = new Map<string, PriceUnit[]>();
  for (const u of unidades) {
    if (!u.public_path || u.public_path === caminhoPtAtual) continue;
    porFicha.set(u.public_path, [...(porFicha.get(u.public_path) ?? []), u]);
  }
  const saida: (VizinhoEn & { ordem: number })[] = [];
  for (const [caminho, tipos] of porFicha) {
    const lote = caminho.split("/").filter(Boolean).pop();
    if (!lote) continue;
    const umDia = tipos
      .flatMap((u) => u.prices.filter((p) => p.days === 1).map((p) => p.total))
      .filter((t): t is number => t != null && t > 0);
    const metros = tipos
      .map((u) => u.distance_m)
      .filter((m): m is number => m != null && Number.isFinite(m));
    const menor = umDia.length > 0 ? Math.min(...umDia) : null;
    const partes = [
      metros.length > 0 ? `${distanciaEn(Math.min(...metros) / 1000)} away` : null,
      menor != null ? `from ${brlEn(menor)} for 1 day` : null,
    ].filter(Boolean);
    saida.push({
      nome: tipos[0].company_name,
      lote,
      texto: partes.join(" · "),
      ordem: menor ?? Number.POSITIVE_INFINITY,
    });
  }
  return saida
    .sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome))
    .map(({ ordem: _ordem, ...v }) => v);
}

// ---------------------------------------------------------------------------
// A lista de fichas na página de destino traduzida
// ---------------------------------------------------------------------------

/** Título da lista de fichas na página de destino. Vazio no idioma sem ficha. */
export const ROTULO_DAS_FICHAS: Record<Locale, string> = {
  "pt-BR": "",
  en: "Each parking lot in detail, in English",
  es: "",
};

/**
 * Uma entrada por unidade da vitrine do destino, com o caminho da ficha naquele idioma.
 * Vazio em idioma fora de `LOCALES_DA_FICHA`, para a página de destino não linkar 404.
 */
export function fichasDoDestinoNoIdioma(
  unidades: { nome: string; caminhoPt: string | null | undefined }[],
  alvo: { destinoSlug: string; locale: LocaleTraduzido },
): { nome: string; caminho: string }[] {
  if (!LOCALES_DA_FICHA.includes(alvo.locale)) return [];
  const vistos = new Map<string, { nome: string; caminho: string }>();
  for (const u of unidades) {
    const lote = u.caminhoPt?.split("/").filter(Boolean).pop();
    if (!lote || vistos.has(lote)) continue;
    vistos.set(lote, {
      nome: u.nome,
      caminho: caminhoDaFichaNoIdioma({ ...alvo, lote }),
    });
  }
  return [...vistos.values()];
}

/**
 * O lugar e a oferta da ficha em inglês, em dado estruturado.
 *
 * Saem dos MESMOS construtores da ficha portuguesa (`localBusinessSchema`,
 * `productOfferSchema`), para que endereço, coordenada, horário, faixa de preço e os gates de
 * capacidade (ADR-009) não tenham segunda cópia. O que muda é só o que é texto: descrição,
 * nome das comodidades e a unidade da faixa de preço.
 *
 * Os `@id` são os da ficha portuguesa de propósito: é o mesmo estacionamento e a mesma oferta
 * descritos em outro idioma, e um `@id` novo criaria um segundo lugar para o buscador
 * consolidar. O `url` de cada nó é o da página em inglês, que é onde este texto está.
 *
 * A nota das avaliações internas não entra: a página em inglês não mostra essas avaliações,
 * e schema sem par visível é o que o ADR-009 proíbe. Sem oferta, o `Product` não existe.
 */
export function schemaDaFichaEmIngles(e: {
  listing: ListingDetail;
  urlEn: string;
  descricao: string;
  comodidades: string[];
  showcase: PriceShowcase | null;
}) {
  const opts = { description: e.descricao, showcase: e.showcase };
  const base = localBusinessSchema(e.listing, opts);
  const lugar = {
    ...base,
    url: e.urlEn,
    amenityFeature: e.comodidades.length
      ? e.comodidades.map((name) => ({
          "@type": "LocationFeatureSpecification",
          name,
          value: true,
        }))
      : undefined,
    priceRange: e.showcase
      ? `${brlEn(e.showcase.lowDaily)} - ${brlEn(e.showcase.highDaily)} per day`
      : undefined,
    paymentAccepted: base.paymentAccepted ? "PIX, credit card" : undefined,
  };

  const produto = productOfferSchema(e.listing, [], opts);
  const oferta = produto?.offers
    ? {
        ...produto,
        offers: {
          ...produto.offers,
          url: e.urlEn,
          // A escada de preço traz a unidade por extenso ("dia", "dias"): em inglês aqui.
          ...("priceSpecification" in produto.offers && produto.offers.priceSpecification
            ? {
                priceSpecification: produto.offers.priceSpecification.map((faixa) => ({
                  ...faixa,
                  unitText: "day",
                  eligibleQuantity: { ...faixa.eligibleQuantity, unitText: "days" },
                })),
              }
            : {}),
        },
        aggregateRating: undefined,
        review: undefined,
      }
    : null;

  return { lugar, oferta };
}
