import { Link, useLoaderData } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { destinationKeyword } from "@/lib/seo";
import { formatBRL, formatDate } from "@/lib/format";
import { temVolumeParaNota } from "@/lib/reviews-volume.mjs";
import { ganchosMenorPorDia, menorPorDia } from "@/lib/menor-por-dia.mjs";
import { buildMetaDescription } from "@/lib/seo";
import {
  pesquisadoPorDuracao,
  pesquisadoRows,
  type PesquisadoInput,
  type PesquisadoRow,
} from "@/features/destinations/destinoPrices.logic";
import { TabelaPrecoPesquisado } from "@/features/destinations/TabelaPrecoPesquisado";
import {
  breadcrumbSchema,
  priceTableOffersSchema,
  webPageSchema,
  type PriceTableItem,
} from "@/lib/jsonld";
import { serializarJsonLd } from "@/lib/jsonld-seguro";
import { cn } from "@/lib/utils";
import { OgImage } from "@/lib/ogImage";
import {
  buildMatrix,
  destinationSummary,
  durationLabel,
  formatDistance,
  listingPath,
  metaDescription,
  motoUnits,
  priceFor,
  unitLabel,
  vanUnits,
  type MatrixRow,
  type PriceDestination,
  type PriceUnit,
} from "@/features/price-index/priceIndex.logic";
import { temPaginaMaisBarato } from "@/features/price-index/maisBarato.logic";
import { SITE_URL } from "@/lib/site";
import { caminhoDestino, caminhoMaisBarato, caminhoPrecos } from "@/lib/urls";

export type PrecosDestinoData = {
  days: number[];
  destination: PriceDestination;
  /** Demais destinos do índice, para o cross-link no fim da página. */
  others: { slug: string; name: string; short_name: string | null }[];
  /**
   * Lotes mapeados da praça com o preço pesquisado (ADR-010). Numa praça sem parceiro
   * (`destination.units` vazio) são eles a tabela inteira; com parceiro, entram numa seção
   * à parte, sem reserva. Preço pesquisado é texto com data, nunca oferta.
   */
  lotes?: PesquisadoInput[];
  /** Momento do build (ou da navegação) em que o motor foi consultado. */
  generatedAt: string;
};

/** "30/11/2026" quando a pesquisa é de um dia só; "entre 26/11/2026 e 01/12/2026" quando não é. */
function periodoDaPesquisa(rows: PesquisadoRow[]): { de: string; ate: string } {
  const datas = rows.map((r) => r.researchedAt.slice(0, 10)).sort();
  return { de: datas[0], ate: datas[datas.length - 1] };
}

/** "280 m do terminal" em aeroporto e rodoviária; nos demais, só a distância. */
function distanciaLabel(dest: PriceDestination, m: number | null): string | null {
  const d = formatDistance(m);
  if (!d) return null;
  return dest.type === "airport" || dest.type === "bus_terminal" ? `${d} do terminal` : d;
}

/**
 * As linhas da tabela como itens de preço do JSON-LD: nome, ficha, capa e o total de cada
 * duração. A conversão mora aqui, e não no `jsonld.ts`, porque `MatrixRow` é o formato da
 * tabela desta página; o schema em si é o mesmo do índice e da página de mais barato.
 */
function itensDePreco(dest: PriceDestination, rows: MatrixRow[]): PriceTableItem[] {
  const nome = dest.short_name ?? dest.name;
  return rows.map((row) => ({
    name: row.label,
    variant: row.unit.parking_type_name,
    url: listingPath(row.unit),
    description: `Estacionamento perto de ${nome}, com reserva online pela Movepark.`,
    // A mesma capa que a busca e a página da unidade usam. Metade das unidades guarda
    // caminho relativo do legado, e o `priceTableOffersSchema` absolutiza.
    image: row.unit.photo,
    porDuracao: row.cells
      .filter((c): c is typeof c & { total: number } => c.total != null)
      .map((c) => ({ days: c.days, total: c.total })),
  }));
}

/**
 * Página de preços de um destino (/precos/<slug>): a matriz real de 1, 7, 15 e
 * 30 diárias das unidades parceiras, com o balcão riscado ao lado. Answer-first
 * (o menor preço por duração abre a página) e pré-renderizada no build, porque
 * crawler de IA não executa JS. A mesma tabela sai em Markdown no build
 * (generate-geo-artifacts) e responde em /precos/<slug> via Accept: text/markdown.
 */
export default function PrecosDestinoPage() {
  const data = useLoaderData() as PrecosDestinoData | null;

  if (!data) {
    return (
      <div className="mx-auto w-full max-w-[1080px] px-4 py-16">
        <EmptyState
          title="Sem tabela de preços por aqui"
          description="Esse destino não existe ou ainda não tem estacionamento parceiro com preço."
          action={
            <Link to="/precos" className="text-mp-primary underline">
              Ver o índice de preços
            </Link>
          }
        />
      </div>
    );
  }

  const { days, destination, others, generatedAt } = data;
  const destinoSlug = destination.public_slug ?? destination.slug;
  const nome = destination.short_name ?? destination.name;
  // A validade de 90 dias é conferida de novo aqui: a página é SSG e o HTML sai congelado.
  const pesquisados = pesquisadoRows(data.lotes ?? [], destinoSlug, days);

  if (destination.units.length === 0) {
    return (
      <PrecosSoPesquisados
        destination={destination}
        days={days}
        others={others}
        pesquisados={pesquisados}
      />
    );
  }

  const matrix = buildMatrix(destination, days);
  const summary = destinationSummary(destination, days);
  const porDia = menorPorDia(
    summary.byDuration.map((d) => ({
      days: d.days,
      total: d.from,
      onde: d.unitLabel,
      vaga: d.parkingTypeName,
    })),
  );
  const motos = motoUnits(destination.units);
  const vans = vanUnits(destination.units);
  const temMinStay = matrix.rows.some((r) => r.cells.some((c) => c.minStayDays != null));

  const canonical = `${SITE_URL}${caminhoPrecos(destinoSlug)}`;
  const titulo = `Preços de estacionamento em ${nome}: diária, 7, 15 e 30 dias`;
  // O `<title>` abre pela consulta ("estacionamento aeroporto <X>"), que é o bigrama com
  // 40,6% dos cliques do período, e cabe nos 60 caracteres. O H1 da página não muda.
  const tituloSeo = `${destinationKeyword(destination)}: preços | Movepark`;
  const description = metaDescription(destination, summary);

  const breadcrumb = breadcrumbSchema([
    { name: "Início", url: SITE_URL },
    { name: "Índice de preços", url: `${SITE_URL}/precos` },
    { name: nome, url: canonical },
  ]);

  // Nulo quando nenhuma linha tem preço em duração nenhuma: `ItemList` vazia é item
  // inválido para o Google, e o bloco some em vez de sair oco.
  const produtos = priceTableOffersSchema({
    itens: itensDePreco(destination, matrix.rows),
    generatedAt,
  });

  /*
    `dateModified` com a data da tabela de parceiro, a mesma que o cabeçalho mostra.

    Sem isto a página não declarava modificação nenhuma, e frescor é o critério de desempate
    quando duas fontes publicam o mesmo número. O fallback é a data do build, para a página
    sem carimbo de preço não sair sem data.
  */
  const pagina = webPageSchema({
    url: canonical,
    name: titulo,
    dateModified: summary.lastUpdated ?? generatedAt,
  });

  return (
    <>
      <Helmet>
        <title>{tituloSeo}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={canonical} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={tituloSeo} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={canonical} />
        <script type="application/ld+json">{serializarJsonLd(breadcrumb)}</script>
        {produtos && (
          <script type="application/ld+json">{serializarJsonLd(produtos)}</script>
        )}
        <script type="application/ld+json">{serializarJsonLd(pagina)}</script>
      </Helmet>
      <OgImage area="precos" />

      <article className="mx-auto w-full max-w-[1080px] px-4 py-12">
        <nav aria-label="Trilha de navegação" className="mb-4">
          <ol className="flex flex-wrap items-center gap-1.5 text-body-sm text-muted">
            <li>
              <Link to="/" className="hover:text-ink">
                Início
              </Link>
            </li>
            <li aria-hidden className="text-muted-steel">
              ›
            </li>
            <li>
              <Link to="/precos" className="hover:text-ink">
                Índice de preços
              </Link>
            </li>
            <li aria-hidden className="text-muted-steel">
              ›
            </li>
            <li aria-current="page" className="text-ink">
              {nome}
            </li>
          </ol>
        </nav>

        <PageHeader
          variant="content"
          eyebrow="Índice de preços"
          title={`Preços de estacionamento em ${nome}`}
          description="A tabela de reserva dos estacionamentos parceiros, com o preço de balcão ao lado. O valor daqui é o mesmo do checkout."
        >
          <p className="text-caption-sm text-muted">
            Conferido no motor de reservas em{" "}
            <time dateTime={generatedAt}>{formatDate(generatedAt)}</time>
            {summary.lastUpdated && (
              <>
                {" "}
                · tabela de parceiro mais recente de{" "}
                <time dateTime={summary.lastUpdated}>{formatDate(summary.lastUpdated)}</time>
              </>
            )}
          </p>
        </PageHeader>

        {/* Resposta rápida: o menor preço por duração, extraível por buscador e IA. */}
        <section className="mt-6 rounded-lg bg-mp-pale p-5 tablet:p-6">
          <h2 className="text-title-md text-ink">Resposta rápida</h2>
          {porDia && porDia.days > 1 && (
            <p className="mt-3 text-body-md text-body">
              <strong className="font-semibold text-ink">Menor preço por dia:</strong>{" "}
              {formatBRL(porDia.perDay)}, no {porDia.onde} ({porDia.vaga}), em {porDia.days}{" "}
              diárias por {formatBRL(porDia.total)}.
            </p>
          )}
          <ul className="mt-3 space-y-2">
            {summary.byDuration.map((s) => (
              <li key={s.days} className="text-body-md text-body">
                <strong className="font-semibold text-ink">{durationLabel(s.days)}:</strong>{" "}
                a partir de {formatBRL(s.from)} no {s.unitLabel} ({s.parkingTypeName}
                {s.days > 1 && <>, {formatBRL(s.fromPerDay)} por diária</>})
              </li>
            ))}
          </ul>
          {summary.maxEconomyPct != null && (
            <p className="mt-3 text-body-md text-body">
              Reservando online, a economia sobre o balcão chega a{" "}
              <strong className="font-semibold text-ink">{summary.maxEconomyPct}%</strong> neste
              destino.
            </p>
          )}
        </section>

        <section className="mt-10">
          <h2 className="text-display-sm text-ink">Tabela de preços</h2>
          <p className="mt-2 text-body-sm text-muted">
            {summary.unitCount === 1
              ? "1 estacionamento parceiro comparado"
              : `${summary.unitCount} estacionamentos parceiros comparados`}
            , total por período.
          </p>

          <table className="mt-4 block w-full border-collapse tablet:table">
            <caption className="sr-only">
              Preços de estacionamento em {nome} por duração
            </caption>
            <thead className="hidden tablet:table-header-group">
              <tr>
                <th
                  scope="col"
                  className="border-b border-hairline py-2 pr-3 text-left text-caption-sm font-medium text-muted"
                >
                  Estacionamento
                </th>
                {matrix.days.map((d) => (
                  <th
                    key={d}
                    scope="col"
                    className="border-b border-hairline px-3 py-2 text-left text-caption-sm font-medium text-muted"
                  >
                    {durationLabel(d)}
                  </th>
                ))}
                <th scope="col" className="border-b border-hairline py-2 pl-3">
                  <span className="sr-only">Reservar</span>
                </th>
              </tr>
            </thead>
            <tbody className="block space-y-3 tablet:table-row-group">
              {matrix.rows.map((row) => (
                <tr
                  key={row.key}
                  className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border border-hairline p-4 tablet:table-row tablet:border-0 tablet:p-0"
                >
                  <td className="col-span-2 tablet:table-cell tablet:border-b tablet:border-hairline tablet:py-3 tablet:pr-3 tablet:align-top">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-title-sm text-ink">{row.label}</span>
                      <span className="text-caption-sm text-muted">
                        {row.unit.parking_type_name}
                        {distanciaLabel(destination, row.unit.distance_m) && (
                          <> · {distanciaLabel(destination, row.unit.distance_m)}</>
                        )}
                        {row.unit.has_shuttle && <> · traslado</>}
                      </span>
                      {/* Piso de volume, igual ao do selo: ver reviews-volume.mjs. */}
                      {temVolumeParaNota(row.unit.review_count) && row.unit.review_avg != null && (
                        <span className="text-caption-sm text-muted">
                          ★ {Number(row.unit.review_avg).toFixed(1).replace(".", ",")} (
                          {row.unit.review_count})
                        </span>
                      )}
                    </div>
                  </td>
                  {row.cells.map((cell) => (
                    <td
                      key={cell.days}
                      className={cn(
                        "tablet:table-cell tablet:border-b tablet:border-hairline tablet:px-3 tablet:py-3 tablet:align-top",
                        cell.isCheapest && "tablet:bg-mp-pale",
                      )}
                    >
                      <span className="block text-caption-sm text-muted tablet:hidden">
                        {durationLabel(cell.days)}
                      </span>
                      {cell.total != null ? (
                        <>
                          {cell.oldTotal != null && (
                            <span className="block text-caption-sm text-muted line-through tabular-nums">
                              {formatBRL(cell.oldTotal)}
                            </span>
                          )}
                          <span className="block text-title-md tabular-nums text-ink">
                            {formatBRL(cell.total)}
                          </span>
                          {cell.days > 1 && cell.perDay != null && (
                            <span className="block text-caption-sm tabular-nums text-muted">
                              {formatBRL(cell.perDay)} por diária
                            </span>
                          )}
                          {cell.economyPct != null && (
                            <span className="block text-caption-sm font-medium text-success">
                              {cell.economyPct}% menor online
                            </span>
                          )}
                          {cell.isCheapest && (
                            <span className="block text-caption-sm font-medium text-mp-indigo">
                              Melhor preço
                            </span>
                          )}
                        </>
                      ) : cell.minStayDays != null ? (
                        <span className="block text-caption-sm text-muted">
                          entrada a partir de {cell.minStayDays} diárias
                        </span>
                      ) : (
                        <span className="block text-caption-sm text-muted">ver na página</span>
                      )}
                    </td>
                  ))}
                  <td className="col-span-2 tablet:table-cell tablet:border-b tablet:border-hairline tablet:py-3 tablet:pl-3 tablet:text-right tablet:align-middle">
                    <Link
                      to={listingPath(row.unit)}
                      className="text-body-sm font-medium text-mp-primary underline-offset-2 hover:underline"
                    >
                      Reservar
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="mt-3 text-caption-sm text-muted">
            Preço riscado: balcão do estacionamento, sem reserva.
            {temMinStay &&
              " Onde aparece a entrada mínima, o parceiro só aceita estadias a partir daquele número de diárias."}
          </p>
        </section>

        <VagaForaDaTabela titulo="Vaga de moto" units={motos} days={days} />
        <VagaForaDaTabela titulo="Vaga para van e utilitário" units={vans} days={days} />

        {/* O resto do mercado: lote mapeado com o preço pesquisado e a data de cada linha.
            Sem botão de reserva e fora do JSON-LD de oferta (ADR-009 e ADR-010). */}
        {pesquisados.length > 0 && (
          <section className="mt-10">
            <h2 className="text-balance text-display-sm text-ink">
              Sem reserva online em parceria com a Movepark
            </h2>
            <p className="mt-2 text-pretty text-body-md text-body">
              Preços que a Movepark pesquisou para cada estacionamento, com a data da pesquisa. A
              reserva é com o próprio estacionamento, e o valor pode ter mudado desde então.
            </p>
            <TabelaPrecoPesquisado rows={pesquisados} days={days} />
          </section>
        )}

        <section className="mt-10">
          <h2 className="text-display-sm text-ink">De onde vêm estes preços?</h2>
          <p className="mt-3 text-body-md text-body">
            Do motor de preços da Movepark, o mesmo que calcula sua reserva. O valor desta página
            é o cobrado no checkout e muda junto com a tabela do parceiro.
          </p>
          <p className="mt-3 text-body-md text-body">
            O preço riscado é o balcão: a tarifa de quem chega sem reservar. Quando reservar
            online sai mais barato, a diferença aparece na própria célula.
          </p>
          <Link
            to="/precos"
            className="mt-3 inline-block text-body-sm font-medium text-mp-indigo underline-offset-2 hover:underline"
          >
            Ver o índice completo de preços
          </Link>
          {/* Sem este link, a "mais barato" de Congonhas, do Tietê e de Confins não recebia link
              interno de página nenhuma (auditoria de 26/10/2026, Conteúdo 65). */}
          {temPaginaMaisBarato(destination) && (
            <Link
              to={caminhoMaisBarato(destinoSlug)}
              className="mt-3 block text-body-sm font-medium text-mp-indigo underline-offset-2 hover:underline"
            >
              Estacionamento mais barato em {nome}
            </Link>
          )}
        </section>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Button asChild>
            <Link to={caminhoDestino(destinoSlug)}>Ver estacionamentos em {nome}</Link>
          </Button>
          <Link
            to="/search"
            className="text-body-sm font-medium text-mp-indigo underline-offset-2 hover:underline"
          >
            Buscar por data
          </Link>
        </div>

        {others.length > 0 && (
          <section className="mt-10 border-t border-hairline pt-8">
            <h2 className="text-display-sm text-ink">Preços em outros destinos</h2>
            <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              {others.map((o) => (
                <li key={o.slug}>
                  <Link
                    to={caminhoPrecos(o.slug)}
                    className="text-body-md text-ink underline-offset-2 hover:text-mp-primary hover:underline"
                  >
                    {o.short_name ?? o.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </>
  );
}

/**
 * Vaga que não compara com carro (moto, van e utilitário): fica fora da tabela e sai numa
 * linha por unidade, com o preço de cada duração que o motor cota.
 */
function VagaForaDaTabela({
  titulo,
  units,
  days,
}: {
  titulo: string;
  units: PriceUnit[];
  days: number[];
}) {
  if (units.length === 0) return null;
  return (
    <section className="mt-8">
      <h3 className="text-title-md text-ink">{titulo}</h3>
      <ul className="mt-2 space-y-1">
        {units.map((u) => (
          <li key={`${u.company_slug}/${u.location_slug}`} className="text-body-sm text-body">
            {unitLabel(u, units)}:{" "}
            {days
              .map((d) => {
                const total = priceFor(u, d)?.total;
                return total != null ? `${durationLabel(d)} ${formatBRL(total)}` : null;
              })
              .filter(Boolean)
              .join(", ")}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * A mesma página numa praça sem parceiro: a tabela inteira é preço pesquisado de lote
 * mapeado (ADR-010). Nada aqui leva a uma reserva nem vira oferta no JSON-LD, e cada
 * número aparece com a data em que foi conferido (ADR-009). Se todos os preços venceram
 * depois do build, a página diz isso em vez de mostrar tabela vazia.
 */
function PrecosSoPesquisados({
  destination,
  days,
  others,
  pesquisados,
}: {
  destination: PriceDestination;
  days: number[];
  others: PrecosDestinoData["others"];
  pesquisados: PesquisadoRow[];
}) {
  const destinoSlug = destination.public_slug ?? destination.slug;
  const nome = destination.short_name ?? destination.name;
  const canonical = `${SITE_URL}${caminhoPrecos(destinoSlug)}`;

  if (pesquisados.length === 0) {
    return (
      <div className="mx-auto w-full max-w-[1080px] px-4 py-16">
        <Helmet>
          <meta name="robots" content="noindex, follow" />
        </Helmet>
        <EmptyState
          title="Os preços pesquisados daqui venceram"
          description={`A pesquisa de preços em ${nome} tem mais de 90 dias e saiu do ar até ser refeita.`}
          action={
            <Link to={caminhoDestino(destinoSlug)} className="text-mp-primary underline">
              Ver estacionamentos em {nome}
            </Link>
          }
        />
      </div>
    );
  }

  const porDuracao = pesquisadoPorDuracao(pesquisados, days);
  const periodo = periodoDaPesquisa(pesquisados);
  const quantos =
    pesquisados.length === 1
      ? "1 estacionamento com preço pesquisado"
      : `${pesquisados.length} estacionamentos com preço pesquisado`;
  const titulo = `Preços de estacionamento em ${nome}: diária, 7, 15 e 30 dias`;
  const tituloSeo = `${destinationKeyword(destination)}: preços | Movepark`;
  // "Confira a tabela", e não "reserve": prometer reserva por este valor seria oferta que a
  // Movepark não tem como cumprir nesta praça (ADR-009).
  const description = buildMetaDescription({
    keyword: `${destinationKeyword(destination)}: quanto custa`,
    extra: quantos,
    price: ganchosMenorPorDia(porDuracao.map((d) => ({ days: d.days, total: d.total }))),
    cta: "conferir",
  });

  const breadcrumb = breadcrumbSchema([
    { name: "Início", url: SITE_URL },
    { name: "Índice de preços", url: `${SITE_URL}/precos` },
    { name: nome, url: canonical },
  ]);
  // A data da página é a da pesquisa mais recente, a mesma que o cabeçalho mostra.
  const pagina = webPageSchema({ url: canonical, name: titulo, dateModified: periodo.ate });

  return (
    <>
      <Helmet>
        <title>{tituloSeo}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={canonical} />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={tituloSeo} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={canonical} />
        <script type="application/ld+json">{serializarJsonLd(breadcrumb)}</script>
        <script type="application/ld+json">{serializarJsonLd(pagina)}</script>
      </Helmet>
      <OgImage area="precos" />

      <article className="mx-auto w-full max-w-[1080px] px-4 py-12">
        <nav aria-label="Trilha de navegação" className="mb-4">
          <ol className="flex flex-wrap items-center gap-1.5 text-body-sm text-muted">
            <li>
              <Link to="/" className="hover:text-ink">
                Início
              </Link>
            </li>
            <li aria-hidden className="text-muted-steel">
              ›
            </li>
            <li>
              <Link to="/precos" className="hover:text-ink">
                Índice de preços
              </Link>
            </li>
            <li aria-hidden className="text-muted-steel">
              ›
            </li>
            <li aria-current="page" className="text-ink">
              {nome}
            </li>
          </ol>
        </nav>

        <PageHeader
          variant="content"
          eyebrow="Índice de preços"
          title={`Preços de estacionamento em ${nome}`}
          description="Os preços que a Movepark pesquisou em cada estacionamento da região, com a data da pesquisa. Aqui ainda não dá para reservar pela Movepark."
        >
          <p className="text-caption-sm text-muted">
            {periodo.de === periodo.ate ? (
              <>
                Preços pesquisados em <time dateTime={periodo.ate}>{formatDate(periodo.ate)}</time>
              </>
            ) : (
              <>
                Preços pesquisados entre{" "}
                <time dateTime={periodo.de}>{formatDate(periodo.de)}</time> e{" "}
                <time dateTime={periodo.ate}>{formatDate(periodo.ate)}</time>
              </>
            )}
          </p>
        </PageHeader>

        {/* Resposta rápida: o menor preço pesquisado por duração, com quem pratica e a data. */}
        <section className="mt-6 rounded-lg bg-mp-pale p-5 tablet:p-6">
          <h2 className="text-title-md text-ink">Resposta rápida</h2>
          <ul className="mt-3 space-y-2">
            {porDuracao.map((s) => (
              <li key={s.days} className="text-body-md text-body">
                <strong className="font-semibold text-ink">{durationLabel(s.days)}:</strong> a
                partir de {formatBRL(s.total)} no {s.label}
                {s.days > 1 && <> ({formatBRL(s.perDay)} por diária)</>}, preço pesquisado em{" "}
                <time dateTime={s.researchedAt}>{formatDate(s.researchedAt)}</time>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-pretty text-body-md text-body">
            A reserva é feita direto com o estacionamento, e o valor pode ter mudado desde a
            pesquisa.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="text-display-sm text-ink">Tabela de preços</h2>
          <p className="mt-2 text-body-sm text-muted">{quantos}, total por período.</p>
          <TabelaPrecoPesquisado rows={pesquisados} days={days} />
        </section>

        <section className="mt-10">
          <h2 className="text-display-sm text-ink">De onde vêm estes preços?</h2>
          <p className="mt-3 text-pretty text-body-md text-body">
            Da pesquisa da Movepark no site, na página de tarifas ou no sistema de reserva de
            cada estacionamento. Cada linha traz a data em que o valor foi conferido, e preço
            com mais de 90 dias sai da tabela.
          </p>
          <p className="mt-3 text-pretty text-body-md text-body">
            A Movepark ainda não tem estacionamento parceiro em {nome}, por isso não há reserva
            online nesta página.{" "}
            <Link
              to="/seja-parceiro"
              className="font-medium text-mp-indigo underline-offset-2 hover:underline"
            >
              Tem um estacionamento na região? Seja parceiro
            </Link>
            .
          </p>
          <Link
            to="/precos"
            className="mt-3 inline-block text-body-sm font-medium text-mp-indigo underline-offset-2 hover:underline"
          >
            Ver o índice completo de preços
          </Link>
        </section>

        <div className="mt-8">
          <Button asChild>
            <Link to={caminhoDestino(destinoSlug)}>Ver estacionamentos em {nome}</Link>
          </Button>
        </div>

        {others.length > 0 && (
          <section className="mt-10 border-t border-hairline pt-8">
            <h2 className="text-display-sm text-ink">Preços em outros destinos</h2>
            <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
              {others.map((o) => (
                <li key={o.slug}>
                  <Link
                    to={caminhoPrecos(o.slug)}
                    className="text-body-md text-ink underline-offset-2 hover:text-mp-primary hover:underline"
                  >
                    {o.short_name ?? o.name}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </article>
    </>
  );
}
