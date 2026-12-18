/**
 * A ficha de unidade em idioma traduzido: `/en/airport-parking/<destino>/<lote>`.
 *
 * Página própria, e não a `ListingPage` com dicionário, por dois motivos. A portuguesa é
 * interativa (calendário, galeria, mapa, reserva) e cada um desses pedaços fala português;
 * meia página traduzida é pior que nenhuma. E quem chega em inglês quer saber onde fica,
 * quanto custa, como chega ao terminal e onde reserva: tudo isso é dado, e dado se escreve em
 * qualquer idioma sem tradutor (`fichaIdioma.logic.ts`).
 *
 * As seções levam `data-md`, e é por elas que o gêmeo Markdown da página nasce do HTML do
 * build (`scripts/ficha-html-para-md.mjs`): o que o agente de IA lê é o que a página diz.
 *
 * Ver docs/specs/ficha-unidade-modelo.md e docs/specs/multilingue.md.
 */

import { Link, useLoaderData } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowSquareOut, CheckCircle, Info } from "@phosphor-icons/react";

import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import type { ListingDetail, TerminalDistance } from "@/features/listing/api";
import {
  distanciaDaUnidade,
  linksDeRota,
  type ComparativoDoDestino,
} from "@/features/listing/fichaConteudo.logic";
import {
  fichaEmIngles,
  schemaDaFichaEmIngles,
  type VizinhoEn,
} from "@/features/listing/fichaIdioma.logic";
import type { PriceShowcase } from "@/features/listing/reservation.logic";
import { galeriaDaFicha } from "@/features/listing/fotos.logic";
import type { PriceUnit } from "@/features/price-index/priceIndex.logic";
import {
  LANG_HTML,
  LOCALE_PADRAO,
  OG_LOCALE,
  caminhoDaFichaNoIdioma,
  caminhoDaHome,
  caminhoLocalizado,
  clusterHreflang,
  type Locale,
  type LocaleTraduzido,
} from "@/lib/i18n";
import { NO, breadcrumbSchema, faqSchema, webPageSchema } from "@/lib/jsonld";
import { serializarJsonLd } from "@/lib/jsonld-seguro";
import { LocaleProvider } from "@/lib/LocaleContext";
import { SITE_URL } from "@/lib/site";
import { optimizedImageUrl } from "@/lib/storage";
import { cn } from "@/lib/utils";

export type FichaIdiomaLoaderData = {
  locale: LocaleTraduzido;
  listing: ListingDetail;
  /** O destino naquele idioma: slug da URL e rótulo (`destination_i18n`). */
  destinoIdioma: { slug: string; rotulo: string };
  /** Caminho da ficha em português, a âncora `pt-BR` e `x-default` do cluster. */
  caminhoPt: string;
  precos: PriceUnit[] | null;
  /** A faixa de diária do motor de preço, a mesma que alimenta a oferta da ficha portuguesa. */
  showcase: PriceShowcase | null;
  terminais: TerminalDistance[] | null;
  comparativo: ComparativoDoDestino | null;
  vizinhos: VizinhoEn[];
  /** Os idiomas em que esta ficha existe, para o seletor do rodapé. */
  alternativas: { locale: Locale; caminho: string }[];
} | null;

const CONTAINER = "mx-auto w-full max-w-[1280px] px-4 desktop:px-8";
const H2 = "text-balance text-display-sm text-ink";
const H3 = "text-balance text-title-sm text-ink";
const CORPO = "max-w-[68ch] text-pretty text-body-md text-body";
const NOTA = "max-w-[68ch] text-pretty text-caption-sm text-muted";
const TH = "px-1.5 py-3 text-caption-sm font-medium text-muted tablet:px-4";
const TD = "px-1.5 py-3 tablet:px-4";

export default function FichaIdiomaPage() {
  const dados = useLoaderData() as FichaIdiomaLoaderData;

  if (!dados) {
    return (
      <div className={cn(CONTAINER, "py-20")}>
        <Helmet htmlAttributes={{ lang: LANG_HTML.en }}>
          <title>Parking lot not found | Movepark</title>
          <meta name="robots" content="noindex" />
        </Helmet>
        <EmptyState
          title="We could not find this parking lot"
          description="It may have been renamed or is no longer listed."
          action={
            <Button asChild>
              <Link to={caminhoDaHome("en")}>See all airports</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const {
    locale,
    listing,
    destinoIdioma,
    caminhoPt,
    precos,
    showcase,
    terminais,
    comparativo,
    vizinhos,
  } = dados;
  const lote = listing.location.public_slug ?? listing.location.slug;
  const distancia = distanciaDaUnidade(terminais ?? [], precos);
  const F = fichaEmIngles({
    listing,
    destinoEn: destinoIdioma.rotulo,
    caminhoPt,
    precos,
    distancia,
    comparativo,
  });

  const caminho = caminhoDaFichaNoIdioma({ destinoSlug: destinoIdioma.slug, lote, locale });
  const canonical = `${SITE_URL}${caminho}`;
  const urlPt = `${SITE_URL}${caminhoPt}`;
  const caminhoDoDestino = caminhoLocalizado({
    familia: "destino",
    slug: destinoIdioma.slug,
    locale,
  });
  // O cluster é fechado pelos dois lados: esta página declara a portuguesa e a si mesma, e a
  // portuguesa declara esta (`listing.tsx`). Canônica própria, nunca a da portuguesa.
  const hreflangs = clusterHreflang([
    { locale: LOCALE_PADRAO, caminho: urlPt },
    { locale, caminho: canonical },
  ]);

  const schema = schemaDaFichaEmIngles({
    listing,
    urlEn: canonical,
    descricao: F.abertura,
    comodidades: F.comodidades,
    showcase,
  });

  const rota = linksDeRota({
    latitude: listing.location.latitude,
    longitude: listing.location.longitude,
    placeId: listing.location.google_place_id,
  });
  const capa = galeriaDaFicha(listing.vaga_photos, listing.location.photos)[0] ?? null;
  const capaUrl = capa
    ? optimizedImageUrl(capa, { width: 1200, height: 630, resize: "cover" })
    : null;

  return (
    <LocaleProvider locale={locale}>
      <Helmet htmlAttributes={{ lang: LANG_HTML[locale] }}>
        <title>{F.titulo}</title>
        <meta name="description" content={F.descricao} />
        <link rel="canonical" href={canonical} />
        {hreflangs.map((h) => (
          <link key={h.hreflang} rel="alternate" hrefLang={h.hreflang} href={h.href} />
        ))}
        <meta property="og:locale" content={OG_LOCALE[locale]} />
        <meta property="og:locale:alternate" content={OG_LOCALE[LOCALE_PADRAO]} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={F.titulo} />
        <meta property="og:description" content={F.descricao} />
        <meta property="og:url" content={canonical} />
        {capaUrl && <meta property="og:image" content={capaUrl} />}
        {/*
          O lugar e a oferta são as MESMAS entidades nos dois idiomas: os nós repetem o `@id`
          da ficha portuguesa, em vez de criar um segundo estacionamento em inglês.
        */}
        <script type="application/ld+json">{serializarJsonLd(schema.lugar)}</script>
        {schema.oferta && (
          <script type="application/ld+json">{serializarJsonLd(schema.oferta)}</script>
        )}
        <script type="application/ld+json">
          {serializarJsonLd(
            webPageSchema({ url: canonical, name: F.titulo, locale, mainEntity: NO.lugar(urlPt) }),
          )}
        </script>
        <script type="application/ld+json">
          {serializarJsonLd(
            breadcrumbSchema([
              { name: "Movepark", url: `${SITE_URL}${caminhoDaHome(locale)}` },
              { name: F.destino, url: `${SITE_URL}${caminhoDoDestino}` },
              { name: F.marca, url: canonical },
            ]),
          )}
        </script>
        {F.perguntas.length > 0 && (
          <script type="application/ld+json">
            {serializarJsonLd(
              faqSchema(F.perguntas.map((p) => ({ question: p.pergunta, answer: p.resposta }))),
            )}
          </script>
        )}
      </Helmet>

      <article className={cn(CONTAINER, "space-y-12 py-10 desktop:py-14")} data-ficha-idioma="">
        <header className="space-y-5">
          <nav aria-label="Breadcrumb" className="text-body-sm text-muted" data-md-ignore="">
            <Link to={caminhoDaHome(locale)} className="underline-offset-2 hover:underline">
              Movepark
            </Link>
            <span aria-hidden> / </span>
            <Link to={caminhoDoDestino} className="underline-offset-2 hover:underline">
              {F.destino}
            </Link>
          </nav>
          <h1 className="text-balance text-display-xl text-ink">{F.h1}</h1>
          <p
            data-testid="abertura-da-ficha"
            className="max-w-[68ch] text-pretty text-body-md text-body"
          >
            {F.abertura}
          </p>
          {capaUrl && (
            <img
              src={capaUrl}
              alt={`${F.marca} parking lot near ${F.destino}`}
              width={1200}
              height={630}
              className="aspect-[1200/630] w-full max-w-[880px] rounded-lg object-cover"
            />
          )}
        </header>

        <section className="space-y-4" id="booking" data-md="" aria-labelledby="booking-titulo">
          <h2 id="booking-titulo" className={H2}>
            How to book
          </h2>
          <p className={CORPO} data-testid="external-checkout-note">
            {F.reserva.texto}
          </p>
          <div className="flex flex-wrap gap-3">
            {F.reserva.externo ? (
              <Button asChild>
                <a href={F.reserva.href} target="_blank" rel="noopener noreferrer">
                  {F.reserva.botao}
                  <ArrowSquareOut className="ml-1.5 h-4 w-4" aria-hidden />
                </a>
              </Button>
            ) : (
              <Button asChild>
                <Link to={F.reserva.href}>{F.reserva.botao}</Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link to={caminhoPt}>See photos and reviews (in Portuguese)</Link>
            </Button>
          </div>
        </section>

        {F.fatos.length > 0 && (
          <section className="space-y-4" id="resumo" data-md="" aria-labelledby="resumo-titulo">
            <h2 id="resumo-titulo" className={H2}>
              {F.marca} at a glance
            </h2>
            <dl className="grid grid-cols-1 gap-x-8 gap-y-4 tablet:grid-cols-2">
              {F.fatos.map((f) => (
                <div key={f.rotulo} className="space-y-0.5">
                  <dt className="text-caption-sm text-muted">{f.rotulo}</dt>
                  <dd className="text-pretty text-body-md text-ink">{f.texto}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {F.tabela && (
          <section className="space-y-5" id="precos" data-md="" aria-labelledby="precos-titulo">
            <h2 id="precos-titulo" className={H2}>
              {F.marca} prices
            </h2>
            <div className="overflow-x-auto rounded-md border border-hairline">
              <table className="w-full border-collapse text-body-sm tabular-nums">
                <caption className="sr-only">Price by length of stay</caption>
                <thead>
                  <tr className="border-b border-hairline bg-surface-soft">
                    <th scope="col" className={cn(TH, "text-left")}>
                      Stay
                    </th>
                    {F.tabela.tipos.map((t) => (
                      <th key={t} scope="col" className={cn(TH, "text-right")}>
                        {t}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {F.tabela.linhas.map((l) => (
                    <tr key={l.duracao} className="border-b border-hairline-soft last:border-b-0">
                      <th
                        scope="row"
                        className={cn(TD, "whitespace-nowrap text-left font-normal text-ink")}
                      >
                        {l.duracao}
                      </th>
                      {l.celulas.map((c, i) => (
                        <td key={i} className={cn(TD, "text-right text-ink")}>
                          {c.total ?? "n/a"}
                          {c.porDia && (
                            <span className="block text-caption-sm text-muted">{c.porDia}</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className={NOTA}>{F.tabela.nota}</p>

            {F.porDia && (
              <div className="space-y-2">
                <h3 className={H3}>Price per day</h3>
                <p className={CORPO}>{F.porDia}</p>
              </div>
            )}
            {F.faixas.length > 1 && (
              <div className="space-y-2">
                <h3 className={H3}>Rates by length of stay</h3>
                <dl className="grid grid-cols-1 gap-x-8 gap-y-3 tablet:grid-cols-2">
                  {F.faixas.map((f) => (
                    <div key={f.rotulo} className="space-y-0.5">
                      <dt className="text-caption-sm text-muted">{f.rotulo}</dt>
                      <dd className="text-pretty text-body-md tabular-nums text-ink">{f.texto}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            {F.fonte && <p className={NOTA}>{F.fonte}</p>}
          </section>
        )}

        {F.comparativo && (
          <section
            className="space-y-5"
            id="comparativo"
            data-md=""
            aria-labelledby="comparativo-titulo"
          >
            <h2 id="comparativo-titulo" className={H2}>
              {F.marca} compared with other lots near {F.destino}
            </h2>
            {F.comparativo.linhas.length > 0 && (
              <div className="overflow-x-auto rounded-md border border-hairline">
                <table className="w-full border-collapse text-body-sm tabular-nums">
                  <caption className="sr-only">Price position by length of stay</caption>
                  <thead>
                    <tr className="border-b border-hairline bg-surface-soft">
                      <th scope="col" className={cn(TH, "text-left")}>
                        Stay
                      </th>
                      <th scope="col" className={cn(TH, "text-right")}>
                        {F.marca}
                      </th>
                      <th scope="col" className={cn(TH, "text-left")}>
                        Position
                      </th>
                      <th scope="col" className={cn(TH, "text-right")}>
                        Area median
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {F.comparativo.linhas.map((l) => (
                      <tr key={l.duracao} className="border-b border-hairline-soft last:border-b-0">
                        <th
                          scope="row"
                          className={cn(TD, "whitespace-nowrap text-left font-normal text-ink")}
                        >
                          {l.duracao}
                        </th>
                        <td className={cn(TD, "whitespace-nowrap text-right text-ink")}>
                          {l.aqui}
                        </td>
                        <td className={cn(TD, "text-left text-body")}>{l.posicao}</td>
                        <td className={cn(TD, "whitespace-nowrap text-right text-ink")}>
                          {l.mediana}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {F.comparativo.distancia && (
              <div className="space-y-2">
                <h3 className={H3}>Distance compared</h3>
                <p className={CORPO}>{F.comparativo.distancia}</p>
              </div>
            )}
            <p className={NOTA}>
              {F.comparativo.nota}{" "}
              <Link
                to={caminhoDoDestino}
                className="font-medium text-mp-indigo underline-offset-2 hover:underline"
              >
                See every parking lot near {F.destino}
              </Link>
            </p>
          </section>
        )}

        {(F.fortes.length > 0 || F.atencao.length > 0) && (
          <section className="space-y-5" id="pontos" data-md="" aria-labelledby="pontos-titulo">
            <h2 id="pontos-titulo" className={H2}>
              What to know before you book
            </h2>
            <div className="grid grid-cols-1 gap-8 tablet:grid-cols-2">
              {F.fortes.length > 0 && (
                <div className="space-y-3">
                  <h3 className={H3}>Strengths</h3>
                  <ul className="space-y-2">
                    {F.fortes.map((p) => (
                      <li key={p} className="flex gap-2 text-body-md text-body">
                        <CheckCircle
                          className="mt-0.5 h-5 w-5 shrink-0 text-badge-confirmed-fg"
                          aria-hidden
                        />
                        <span className="text-pretty">{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {F.atencao.length > 0 && (
                <div className="space-y-3">
                  <h3 className={H3}>Points to watch</h3>
                  <ul className="space-y-2">
                    {F.atencao.map((p) => (
                      <li key={p} className="flex gap-2 text-body-md text-body">
                        <Info className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden />
                        <span className="text-pretty">{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {(F.chegada.endereco || F.chegada.transfer) && (
          <section
            className="space-y-4"
            id="como-chegar"
            data-md=""
            aria-labelledby="como-chegar-titulo"
          >
            <h2 id="como-chegar-titulo" className={H2}>
              Getting there and the shuttle
            </h2>
            {F.chegada.endereco && (
              <p className={CORPO}>
                <strong className="font-medium text-ink">Address:</strong> {F.chegada.endereco}
              </p>
            )}
            {F.chegada.transfer && <p className={CORPO}>{F.chegada.transfer}</p>}
            {F.chegada.aoVivo && <p className={CORPO}>{F.chegada.aoVivo}</p>}
            {rota && (
              <ul className="flex flex-wrap gap-x-6 gap-y-2 text-body-md">
                <li>
                  <a
                    href={rota.google}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-mp-indigo underline-offset-2 hover:underline"
                  >
                    Directions on Google Maps
                  </a>
                </li>
                <li>
                  <a
                    href={rota.waze}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-mp-indigo underline-offset-2 hover:underline"
                  >
                    Open in Waze
                  </a>
                </li>
              </ul>
            )}
            {F.comodidades.length > 0 && (
              <div className="space-y-2">
                <h3 className={H3}>Amenities</h3>
                <ul className="grid grid-cols-1 gap-x-8 gap-y-1.5 text-body-md text-body tablet:grid-cols-2">
                  {F.comodidades.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {F.perguntas.length > 0 && (
          <section className="space-y-5" id="faq" data-md="" aria-labelledby="faq-titulo">
            <h2 id="faq-titulo" className={H2}>
              Questions about {F.marca}
            </h2>
            <div className="space-y-5">
              {F.perguntas.map((p) => (
                <div key={p.pergunta} className="space-y-1.5">
                  <h3 className={H3}>{p.pergunta}</h3>
                  <p className={CORPO}>{p.resposta}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {vizinhos.length > 0 && (
          <section className="space-y-4" data-md="" aria-labelledby="vizinhos-titulo">
            <h2 id="vizinhos-titulo" className={H2}>
              Other parking lots near {F.destino}
            </h2>
            <ul className="space-y-2">
              {vizinhos.map((v) => (
                <li key={v.lote} className="text-body-md text-body">
                  <Link
                    to={caminhoDaFichaNoIdioma({
                      destinoSlug: destinoIdioma.slug,
                      lote: v.lote,
                      locale,
                    })}
                    className="font-medium text-mp-indigo underline-offset-2 hover:underline"
                  >
                    {v.nome}
                  </Link>
                  {v.texto ? `: ${v.texto}` : ""}
                </li>
              ))}
            </ul>
          </section>
        )}

        {F.sobreOsDados.length > 0 && (
          <section
            className="space-y-4"
            id="sobre-os-dados"
            data-md=""
            aria-labelledby="sobre-os-dados-titulo"
          >
            <h2 id="sobre-os-dados-titulo" className={H2}>
              About the data on this page
            </h2>
            <dl className="grid grid-cols-1 gap-x-8 gap-y-4 tablet:grid-cols-2">
              {F.sobreOsDados.map((f) => (
                <div key={f.rotulo} className="space-y-0.5">
                  <dt className="text-caption-sm text-muted">{f.rotulo}</dt>
                  <dd className="text-pretty text-body-sm text-body">{f.texto}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </article>
    </LocaleProvider>
  );
}
