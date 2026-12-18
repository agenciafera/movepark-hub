import * as React from "react";
import { Link, useLoaderData, useParams, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, ArrowRight, Buildings, Bus, CalendarX, Car, Heart, Info, MapPin, SealCheck, ShieldCheck } from "@phosphor-icons/react";
import { MarkdownRestrito } from "@/components/shared/MarkdownRestrito";
import { useFichaSemNavegacao } from "@/components/shared/useFichaSemNavegacao";
import { temAviso } from "@/lib/markdownRestrito";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { EmptyState } from "@/components/shared/EmptyState";
import { PhotoGrid } from "@/features/listing/PhotoGrid";
import { galeriaDaFicha } from "@/features/listing/fotos.logic";
import { AmenityList } from "@/features/listing/AmenityList";
import { HowToArrive } from "@/features/listing/HowToArrive";
import { textoDeChegada } from "@/features/listing/howToArrive.logic";
import { idDoYoutube } from "@/lib/youtube";
import { TerminalDistances } from "@/features/listing/TerminalDistances";
import { ReservationCard } from "@/features/listing/ReservationCard";
import { trackEcommerce } from "@/lib/analytics";
import { listingEcommerce, partnerFromListing } from "@/lib/analytics-ecommerce";
import { ListingStickyBar } from "@/features/listing/ListingStickyBar";
import { aPartirDe, type PriceShowcase, type ReservationSummary } from "@/features/listing/reservation.logic";
import { ListingTrustBar } from "@/features/listing/ListingTrustBar";
import { basicCancelLabel } from "@/features/listing/fareMatrix.logic";
import { buildListingTldr, nearestTerminal } from "@/features/listing/tldr.logic";
import { ReviewsBlock } from "@/features/reviews/ReviewsBlock";
import { GoogleReviewsBlock } from "@/features/reviews/GoogleReviewsBlock";
import { RatingBadge } from "@/features/reviews/RatingStars";
import { useLocationReviews } from "@/features/reviews/api";
import {
  useListing,
  useLocationTerminals,
  useLocationTypePrices,
  usePriceShowcase,
  type ListingDetail,
  type TerminalDistance,
} from "@/features/listing/api";
import type { PriceUnit } from "@/features/price-index/priceIndex.logic";
import { FatosDaUnidadeBlock } from "@/features/listing/FatosDaUnidade";
import { fatosDaUnidade, tabelaDePrecoDaUnidade } from "@/features/listing/fatosDaUnidade.logic";
import {
  ComparativoBlock,
  LinksDoDestinoBlock,
  PontosBlock,
  PrecoPorDiaBlock,
  SobreOsDadosBlock,
  type PostDoDestino,
} from "@/features/listing/FichaConteudo";
import {
  aberturaDaFicha,
  distanciaDaUnidade,
  faixasDePreco,
  fonteDoPreco,
  fraseDaDistanciaComparada,
  frasePorDia,
  pontosDaFicha,
  porDiaDaUnidade,
  respostaDaVolta,
  sobreOsDados,
  type ComparativoDoDestino,
} from "@/features/listing/fichaConteudo.logic";
import { VizinhosDoLoteBlock } from "@/features/destinations/VizinhosDoLote";
import type { VizinhosDoLote } from "@/features/destinations/vizinhosDoLote.logic";
import { Breadcrumb } from "@/components/shared/Breadcrumb";
import { isSnapshotFresh } from "@/features/reviews/google.logic";
import { formatDistance, formatRating } from "@/lib/format";
import { useSavedListings } from "@/features/search/useSavedListings";
import { useFaqCombined, type FaqCombinedItem } from "@/features/faqs/api";
import { FaqList } from "@/features/faqs/FaqList";
import { groupFaqsByScope } from "@/features/faqs/FaqList.logic";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { optimizedImageUrl } from "@/lib/storage";
import { parkingTitle } from "@/lib/parkingName";
import {
  listingDescription,
  listingHeading,
  listingTitle,
  marcaDaFicha,
  priceHeading,
  proximityAnchorLabel,
  seoLabelPrimary,
  vizinhosHeading,
} from "@/lib/seo";
import { cn } from "@/lib/utils";
import { temAvaliacao } from "@/lib/reviews-volume.mjs";
import { CANCELLATION_POLICY_LINES_GENERIC } from "@/features/bookings/cancellation.logic";
import { isTypeDescriptorAmenity } from "@/features/search/amenities.logic";
import { UpgradeVagaNudge } from "@/features/listing/UpgradeVagaNudge";
import { pickUpgradeTarget } from "@/features/listing/upgrade.logic";
import { GUARANTEE_PROMISE } from "@/features/guarantee/copy";
import { getLocationCapabilities } from "@/features/listing/capabilities";
import { Go2ParkLiveChip } from "@/features/go2park/Go2ParkLive";
import { contasDoConsumidorLigadas } from "@/lib/features";
import {
  cnpjFormatado,
  localBusinessSchema,
  productOfferSchema,
  breadcrumbSchema,
  faqSchema,
  NO,
  webPageSchema,
  type SchemaReview,
} from "@/lib/jsonld";
import { serializarJsonLd } from "@/lib/jsonld-seguro";
import { clusterHreflang, type Locale } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";
import { caminhoDestino, caminhoFicha } from "@/lib/urls";
import { GoogleLogo } from "@phosphor-icons/react";

/**
 * O que o loader da ficha entrega. A rota `/estacionamentos/:destino/:lote` serve as duas
 * famílias, então o dado vem discriminado: aqui só interessa `kind: "unidade"`.
 */
type ListingLoaderData =
  | {
      kind: "unidade";
      listing: ListingDetail;
      faqs: FaqCombinedItem[] | null;
      showcase: PriceShowcase | null;
      terminais?: TerminalDistance[] | null;
      precos?: PriceUnit[] | null;
      comparativo?: ComparativoDoDestino | null;
      vizinhos?: VizinhosDoLote | null;
      posts?: PostDoDestino[] | null;
      alternativas?: { locale: Locale; caminho: string }[];
    }
  | { kind: "mapeado" }
  | null;

/** A query da ficha com a vaga escolhida, preservando o resto (datas, origem). */
function paramsComVaga(atual: URLSearchParams, vaga: string): string {
  const p = new URLSearchParams(atual);
  p.set("vaga", vaga);
  return p.toString();
}

/**
 * Distância e tempo até o terminal para a meta description: "a 3,7 km do terminal, 10 min de
 * transfer", e a versão só com a distância. Vazio sem distância: a meta segue com a cidade.
 */
function proximidadeDaMeta(
  distancia: { km: number; ancora: "terminal" | "destino" } | null,
  minutos: number | null,
  destino: { type: string | null } | null,
): string[] {
  if (!distancia) return [];
  const alvo = destino?.type === "airport" ? "do aeroporto" : "do destino";
  const onde = `a ${formatDistance(distancia.km)} ${distancia.ancora === "terminal" ? "do terminal" : alvo}`;
  // Com o tempo de van primeiro; se não couber nos 155 caracteres, só a distância.
  return minutos != null ? [`${onde}, ${minutos} min de transfer`, onde] : [onde];
}

export default function ListingPage() {
  const params = useParams<{ destino: string; lote: string }>();
  const [searchParams] = useSearchParams();
  const saved = useSavedListings();
  const loaderDataBruto = useLoaderData() as ListingLoaderData | undefined;
  // A rota é compartilhada com a ficha do lote mapeado; aqui só interessa a unidade.
  const loaderData = loaderDataBruto?.kind === "unidade" ? loaderDataBruto : undefined;

  // O tipo de vaga não é mais uma página, é a oferta em evidência dentro da ficha. `?vaga=`
  // só escolhe qual, e o canonical ignora a query: as três páginas por unidade repartiam
  // endereço, fotos, FAQ e avaliações entre documentos quase idênticos.
  const vaga = searchParams.get("vaga") ?? undefined;

  // O dado do loader só serve de `initialData` quando é do MESMO tipo que a URL pede. No
  // navegador o vite-react-ssg troca o loader por um fetch do JSON do build indexado por
  // PATHNAME: a query string não chega nele, e ele devolve sempre a ficha do tipo padrão (o mais
  // barato). Semear essa ficha na chave de `?vaga=uncovered` marcava a chave com o tipo errado e,
  // como `initialData` conta como dado fresco, o fetch certo nunca acontecia: a página abria em
  // Coberta e clicar nas outras tags não mudava nada. Em dev o loader roda de verdade e enxerga a
  // query, então lá a ficha bate e o aproveitamento continua.
  const fichaDoLoader = loaderData?.listing;
  const loaderBateComVaga = !!fichaDoLoader && (!vaga || fichaDoLoader.parking_type.code === vaga);

  const { data: listing, isLoading, error } = useListing(
    params.destino,
    params.lote,
    vaga,
    { initialData: loaderBateComVaga ? fichaDoLoader : undefined },
  );
  // Quem chegou pela origem do parceiro que pediu (Pare Seguro) não ganha saída para outro
  // estacionamento: sem "voltar pra busca" e sem o link da página de cada pergunta, que tem a
  // busca no cabeçalho. Quem chega pela Movepark tem os dois. Ver cascaDaFicha.logic.ts.
  const semNavegacao = useFichaSemNavegacao(listing?.location.id);
  const companySlug = listing?.company.slug;
  const locationSlug = listing?.location.slug;
  const parkingTypeCode = listing?.parking_type.code;

  // Faixa de diária do motor de preço: alimenta o "a partir de" do card e o `AggregateOffer` do
  // JSON-LD com o MESMO número, que é o que o ADR-009 pede. O loader já trouxe no build; o hook
  // cobre a navegação por link.
  const { data: showcase, isPending: showcasePending } = usePriceShowcase(
    companySlug,
    locationSlug,
    parkingTypeCode,
    // Mesma regra da ficha: a faixa do build é do tipo padrão. `?? undefined` porque
    // `initialData: null` também conta como dado e mataria o fetch quando o build falhou.
    loaderBateComVaga ? (loaderData?.showcase ?? undefined) : undefined,
    listing?.tipos.find((t) => t.code === parkingTypeCode)?.min_stay_days,
  );

  // GA4 `view_item`: uma vez por oferta (unidade + tipo de vaga), com o "a partir de" do motor.
  // Espera a faixa responder para o evento sair com preço; se ela falhar, sai sem.
  const ofertaVista = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!listing || showcasePending || ofertaVista.current === listing.id) return;
    ofertaVista.current = listing.id;
    const entrada = aPartirDe(showcase);
    trackEcommerce(
      "view_item",
      listingEcommerce(listing, entrada ? { total: entrada.total, days: entrada.days } : null),
      { partner: partnerFromListing(listing) },
    );
  }, [listing, showcase, showcasePending]);

  const { data: reviews } = useLocationReviews(
    (listing?.location.review_count ?? 0) > 0 ? listing?.location.id : undefined,
    8,
  );
  // O JSON-LD tem que dizer o mesmo que a página. Se a nota sai da tela e continua no schema,
  // o Google exibe no resultado de busca uma avaliação que a unidade não mostra, e o
  // ADR-009 vale para o que a Movepark publica, não só para o que renderiza.
  const schemaReviews: SchemaReview[] = getLocationCapabilities(listing?.location).reviews
    ? (reviews ?? []).map((r) => ({
        author: r.author_name,
        rating: r.rating,
        comment: r.comment,
        date: r.created_at,
      }))
    : [];

  // No SSG o loader já trouxe o FAQ (as respostas têm que estar no HTML do
  // build); o hook cobre só quando o loader não entregou.
  const loadedFaqs = loaderData?.faqs ?? null;
  const faqQuery = useFaqCombined({
    locationId: listing?.location.id,
    enabled: !loadedFaqs && !!listing?.location.id,
  });
  const faqItems = loadedFaqs ?? faqQuery.data;
  const faqLoading = !loadedFaqs && faqQuery.isLoading;

  // TLDR-first (E3.2): resumo extraível gerado dos dados da unidade. Alimenta apenas a meta
  // description e o JSON-LD (description): extração por IA, sem bloco visível na página.
  // Reusa a query de terminais do bloco "Distância aos terminais" (cache, sem fetch extra).
  // Os terminais e a tabela de preço não dependem de `?vaga=`, então o dado do loader vale para
  // qualquer tipo em evidência (ao contrário da ficha e da faixa de diária).
  const { data: terminals } = useLocationTerminals(listing?.location.id, {
    initialData: loaderData?.terminais ?? undefined,
  });
  const tldr = listing
    ? buildListingTldr(listing, {
        nearest: nearestTerminal(terminals ?? []),
        // Mesma fonte do "a partir de" do card de reserva: a estadia mais curta do motor.
        // Sem isso a unidade espelhada (`base_price` 0) ia pro índice sem preço na meta.
        from: aPartirDe(showcase),
      })
    : null;

  const fromStr = searchParams.get("from");
  const toStr = searchParams.get("to");
  const initialFrom = fromStr ? new Date(fromStr) : null;
  const initialTo = toStr ? new Date(toStr) : null;

  const mobileCardRef = React.useRef<HTMLDivElement>(null);
  // Nasce visível no mobile: preço é a informação nº 1 da decisão e não pode exigir
  // scroll. O observer abaixo só a ESCONDE quando o card de reserva já está na tela.
  const [showStickyBar, setShowStickyBar] = React.useState(true);
  // Resumo vivo do card de reserva do mobile pra alimentar o CTA fixo com o total real.
  const [summary, setSummary] = React.useState<ReservationSummary | null>(null);
  // "Ver outras datas" da barra fixa: cada toque abre o calendário do card do mobile.
  const [sinalDeDatasMobile, setSinalDeDatasMobile] = React.useState(0);

  // Upsell de upgrade de vaga (E2.1.4): preços de todos os tipos da unidade pra mesma duração.
  // Sem datas escolhidas o card reporta days = 0, e 0 passaria pelo `??` e desligaria as queries de
  // preço (que exigem days > 0). Então só vale a duração do card quando ela é positiva; senão cai
  // nas datas da URL e, na falta delas, em 1 diária (o nudge ainda mostra um delta real).
  const summaryDays = summary?.days && summary.days > 0 ? summary.days : null;
  const upsellDays =
    summaryDays ??
    (initialFrom && initialTo
      ? Math.max(1, Math.ceil((initialTo.getTime() - initialFrom.getTime()) / 86_400_000))
      : 1);
  const { types: typePrices } = useLocationTypePrices({
    companySlug,
    locationSlug,
    days: upsellDays,
  });

  React.useEffect(() => {
    const el = mobileCardRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting),
      // rootMargin encolhe a base da viewport em 35%: o card de reserva só conta como
      // "à vista" quando sobe pro miolo da tela, não quando apenas espia no rodapé no
      // load. Assim a barra nasce visível (card ainda embaixo) e some só quando o card
      // está de fato na tela, onde o CTA próprio dele assume.
      { threshold: 0, rootMargin: "0px 0px -35% 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [listing]);

  // Título, H1 e descrição saem de @/lib/seo, que é onde mora a razão da forma. Resumo
  // curto: a marca da unidade abre o título (785 cliques do período vêm de consulta de
  // marca de parceiro) e o tipo de vaga fecha, que é o que faz as três páginas da mesma
  // unidade deixarem de disputar entre si.
  const seoArgs = listing
    ? {
        publicName: listing.location.public_name,
        companyName: listing.company.name,
        parkingTypeName: listing.parking_type.name,
        destination: listing.location.destination,
        locationName: listing.location.name,
      }
    : null;
  const pageTitle = seoArgs
    ? listingTitle({ ...seoArgs, hasShuttle: listing?.location.has_shuttle })
    : "Estacionamento | Movepark";
  // A SERP recebe a description persuasiva (palavra-chave, menor preço, CTA) e o JSON-LD segue
  // recebendo o resumo factual do `tldr`. Antes as duas eram a mesma frase, e a SERP abria com
  // "Vaga Coberta no Aeropark", que não é a consulta de ninguém.
  const pageDesc =
    seoArgs && listing
      ? listingDescription({
          ...seoArgs,
          city: listing.location.destination?.city ?? null,
          proximity: proximidadeDaMeta(
            distanciaDaUnidade(terminals ?? [], loaderData?.precos),
            listing.location.shuttle_to_terminal_minutes,
            listing.location.destination,
          ),
          fromPrice: aPartirDe(showcase)?.total ?? null,
          fromDays: aPartirDe(showcase)?.days,
          hubCheckout: getLocationCapabilities(listing.location).hubCheckout,
        })
      : "";
  // Canonical sem a query: `?vaga=` escolhe a oferta em evidência, não cria outra página.
  const caminho =
    listing?.location.destination?.public_slug && listing.location.public_slug
      ? caminhoFicha(listing.location.destination.public_slug, listing.location.public_slug)
      : "";
  const pageUrl = caminho ? `${SITE_URL}${caminho}` : "";
  const hreflangs = clusterHreflang(
    (loaderData?.alternativas ?? []).map((a) => ({
      locale: a.locale,
      caminho: `${SITE_URL}${a.caminho}`,
    })),
  );
  // A galeria abre com as fotos do tipo de vaga em evidência e segue com as da unidade.
  const galeria = listing ? galeriaDaFicha(listing.vaga_photos, listing.location.photos) : [];
  // og:image relativa é inválida (o scraper social não resolve o caminho relativo
  // das fotos importadas do legado): absolutiza sobre o domínio canônico. É a primeira foto
  // da galeria, a mesma que abre a página.
  const ogImageRaw = galeria[0]
    ? optimizedImageUrl(galeria[0], { width: 1200, height: 630, resize: "cover" })
    : undefined;
  const ogImage = ogImageRaw?.startsWith("/") ? `${SITE_URL}${ogImageRaw}` : ogImageRaw;
  // Identidade legal visível: espelha o legalName/taxID do LocalBusiness (unidade > empresa).
  const cnpjDaUnidade = listing
    ? cnpjFormatado(listing.location.tax_id ?? listing.company.tax_id)
    : undefined;
  const razaoSocialDaUnidade = listing
    ? (listing.location.legal_name ?? listing.company.legal_name)
    : null;

  // Mesma regra para a FAQ: um único FAQPage por página, com as respostas idênticas às
  // visíveis (ADR-002). Na unidade externa a global não aparece, então não pode ir no schema.
  const faqForSchema = getLocationCapabilities(listing?.location).globalFaq
    ? faqItems
    : (faqItems ?? []).filter((f) => f.scope !== "global");
  const faqSchemaData =
    faqForSchema && faqForSchema.length > 0
      ? faqSchema(faqForSchema.map((f) => ({ question: f.question, answer: f.answer })))
      : null;

  // Nulo quando a unidade não tem preço nem nota publicável, que é o caso de toda unidade de
  // checkout externo. `Product` sem `offers`, `review` ou `aggregateRating` é inválido para o
  // Google, então nesse caso a página não emite o bloco.
  const productSchemaData = listing
    ? productOfferSchema(listing, schemaReviews, {
        description: tldr?.summary,
        showcase: showcase ?? null,
      })
    : null;

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-[1280px] px-4 py-6 desktop:px-8">
        <Skeleton className="mb-6 h-6 w-32" />
        <Skeleton className="mb-3 h-8 w-2/3" />
        <Skeleton className="mb-6 h-4 w-1/2" />
        <Skeleton className="mb-8 h-[420px] w-full rounded-md" />
        <div className="grid grid-cols-1 gap-8 desktop:grid-cols-[1fr_400px]">
          <div className="space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
          <Skeleton className="h-96 w-full rounded-md" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto w-full max-w-[1280px] px-4 py-12 desktop:px-8">
        <div className="rounded-md border border-error bg-badge-cancelled-bg p-4 text-body-sm text-error">
          {(error as Error).message}
        </div>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="mx-auto w-full max-w-[1280px] px-4 py-12 desktop:px-8">
        <EmptyState
          title="Vaga não encontrada"
          description="Pode ter sido removida pelo estacionamento. Volte pra busca."
          action={
            <Button asChild>
              <Link to="/">Voltar pra home</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const isSaved = saved.isSaved(listing.id);
  // ADR-009: tudo que promete condição de transação passa por aqui. Fato da unidade (fotos,
  // endereço, amenidades, shuttle, distância) segue renderizando sempre.
  const caps = getLocationCapabilities(listing.location);
  // Só sobe: pickUpgradeTarget devolve o próximo tipo mais caro, ou null se já é o topo (E2.1.4).
  // Na unidade externa o upsell sai junto: ele empurra para outro tipo de vaga que também fecha
  // fora, com preço que o Hub não cobra.
  const upgradeTarget = caps.hubCheckout ? pickUpgradeTarget(listing.parking_type.code, typePrices) : null;
  const upgradeNudge = upgradeTarget ? (
    <UpgradeVagaNudge
      target={upgradeTarget}
      to={`?${paramsComVaga(searchParams, upgradeTarget.code)}`}
    />
  ) : null;
  const marca = marcaDaFicha({
    publicName: listing.location.public_name,
    companyName: listing.company.name,
  });
  // A distância que a ficha publica: terminal mais perto, ou o destino quando ele não tem
  // terminal cadastrado. A mesma em todos os blocos (resumo, abertura, comparativo, meta).
  const distancia = distanciaDaUnidade(terminals ?? [], loaderData?.precos);
  const fatos = fatosDaUnidade(listing, {
    marca,
    terminais: terminals ?? [],
    distanciaAoDestinoKm: distancia?.ancora === "destino" ? distancia.km : null,
  });
  const tabelaDePreco = loaderData?.precos
    ? tabelaDePrecoDaUnidade(loaderData.precos, listing.tipos)
    : null;
  // Conteúdo próprio da ficha (18/12/2026): abertura, preço por dia, comparativo com o destino,
  // pontos fortes e de atenção, origem dos dados. Lógica em fichaConteudo.logic.ts; o modelo
  // vale para toda ficha de unidade. Ver docs/specs/ficha-unidade-modelo.md.
  const destinoDaFicha = listing.location.destination;
  const abertura = aberturaDaFicha(listing, { marca, distancia, from: aPartirDe(showcase) });
  const seriePorDia = porDiaDaUnidade(tabelaDePreco);
  const comparativo = loaderData?.comparativo ?? null;
  // A régua do bloco de avaliações do Google: snapshot vencido ou sem nota não entra.
  const g = listing.google;
  const notaGoogle =
    g && g.rating != null && g.user_rating_count > 0 && isSnapshotFresh(g.fetched_at)
      ? { rating: g.rating, count: g.user_rating_count }
      : null;
  const pontos = pontosDaFicha(listing, { marca, serie: seriePorDia, comparativo, google: notaGoogle });
  const dadosDaPagina = sobreOsDados(listing, {
    marca,
    precoConferidoEm: tabelaDePreco?.conferidoEm ?? null,
    distancia,
    googleFetchedAt: notaGoogle ? (g?.fetched_at ?? null) : null,
    comparativo,
  });
  const volta = respostaDaVolta(faqItems);
  // Links para o resto do destino só para quem não chegou pela origem do parceiro (a mesma
  // regra do "voltar pra busca"). No build não há visitante, então o HTML sai com eles.
  const caminhoDoDestino =
    !semNavegacao && destinoDaFicha?.public_slug ? caminhoDestino(destinoDaFicha.public_slug) : null;
  const caminhoDaTabela = caminhoDoDestino ? `${caminhoDoDestino}/precos` : null;
  const rotuloDoDestino = destinoDaFicha ? seoLabelPrimary(destinoDaFicha) : "";
  const hasDescription = (listing.capacity ?? 0) > 0 || !!listing.parking_type.description;
  // A página é por tipo de vaga: descritores de tipo (Coberto, Valet…) saem da lista de amenidades,
  // senão contradizem o próprio tipo do card (86ajmwawc).
  const amenities = listing.amenities.filter((a) => !isTypeDescriptorAmenity(a.code));
  const hasAmenities = amenities.length > 0;
  const hasShuttle =
    listing.location.shuttle_to_terminal_minutes != null ||
    listing.location.shuttle_frequency_minutes != null;
  const shuttleMin = listing.location.shuttle_to_terminal_minutes;

  return (
    <>
      {/* Vaga garantida, cancelamento grátis e preço travado: as três são promessa de
          transação, e nenhuma é nossa quando a reserva fecha fora. */}
      {caps.guaranteedSpot && <ListingTrustBar cancelSub={basicCancelLabel(listing.fares) ?? undefined} />}
      {/* pb no mobile reserva a altura da barra fixa de preço (que agora nasce
          visível), pra o fim do conteúdo não ficar atrás dela. No desktop a barra
          não existe, então volta ao py-8. */}
      <div className="mx-auto w-full max-w-[1280px] px-4 pt-8 pb-[calc(5.5rem+var(--safe-bottom))] desktop:px-8 desktop:pb-8">
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDesc} />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDesc} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={pageUrl} />
        <meta name="twitter:card" content={ogImage ? "summary_large_image" : "summary"} />
        {ogImage && <meta property="og:image" content={ogImage} />}
        {ogImage && <meta property="og:image:width" content="1200" />}
        {ogImage && <meta property="og:image:height" content="630" />}
        {ogImage && <meta name="twitter:image" content={ogImage} />}
        <link rel="canonical" href={pageUrl} />
        {/* O cluster de idiomas da ficha (Q-024): só existe quando o loader achou a versão
            traduzida, e é recíproco com a canônica própria de `ficha-idioma.tsx`. */}
        {hreflangs.map((h) => (
          <link key={h.hreflang} rel="alternate" hrefLang={h.hreflang} href={h.href} />
        ))}
        <script type="application/ld+json">
          {serializarJsonLd(localBusinessSchema(listing, { description: tldr?.summary, showcase: showcase ?? null }))}
        </script>
        {/* O `WebPage` é o que liga a ficha ao site: o nó do lugar não aceita `isPartOf`. */}
        {pageUrl && (
          <script type="application/ld+json">
            {serializarJsonLd(
              webPageSchema({ url: pageUrl, name: pageTitle, mainEntity: NO.lugar(pageUrl) }),
            )}
          </script>
        )}
        {productSchemaData && (
          <script type="application/ld+json">{serializarJsonLd(productSchemaData)}</script>
        )}
        <script type="application/ld+json">
          {serializarJsonLd(
            // Início › aeroporto › unidade. Até 02/12/2026 o segundo nível era a própria ficha
            // com o nome do aeroporto (`location.name`), e a ficha ficava sem pai na hierarquia.
            // Só no JSON-LD: a tela segue sem link para a praça (pedido da Pare Seguro).
            breadcrumbSchema([
              { name: "Início", url: SITE_URL },
              ...(listing.location.destination?.public_slug
                ? [
                    {
                      name:
                        listing.location.destination.short_name ??
                        listing.location.destination.name,
                      url: `${SITE_URL}${caminhoDestino(listing.location.destination.public_slug)}`,
                    },
                  ]
                : []),
              { name: seoArgs ? listingHeading(seoArgs) : listing.location.name, url: pageUrl },
            ]),
          )}
        </script>
        {faqSchemaData && (
          <script type="application/ld+json">{serializarJsonLd(faqSchemaData)}</script>
        )}
      </Helmet>

      {/* "Voltar pra busca" só para quem veio de uma busca e não chegou pela origem do parceiro.
          Sem `dest` o link abriria uma busca vazia (quem chega pelo Google não buscou nada). */}
      {!semNavegacao && searchParams.get("dest") && (
        <Button variant="ghost" size="sm" asChild className="-ml-3 mb-4">
          <Link to={`/search?${searchParams.toString()}`}>
            <ArrowLeft className="h-4 w-4" />
            Voltar pra busca
          </Link>
        </Button>
      )}

      {/* Trilha visível, a mesma do JSON-LD. Era só schema: a ficha não tinha um link no HTML
          para a página do aeroporto. Some para quem chegou pela origem do parceiro. */}
      {caminhoDoDestino && destinoDaFicha && (
        <Breadcrumb
          className="mb-4"
          items={[
            { label: "Início", to: "/" },
            { label: destinoDaFicha.short_name ?? destinoDaFicha.name, to: caminhoDoDestino },
            { label: marca },
          ]}
        />
      )}

      {/* Header */}
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="space-y-2">
          {/* Logo do estacionamento acima do nome (23/11/2026): o cliente confundia a marca do
              parceiro com a Movepark. Sai do cadastro (unidade antes da empresa), então vale para
              todo parceiro com logo; sem logo, a ficha abre direto no nome. Ver
              docs/specs/logo-do-estacionamento.md. */}
          {listing.logo?.light && (
            <img
              src={listing.logo.light}
              alt={listing.company.name}
              height={40}
              className="mb-1 h-9 w-auto max-w-[180px] object-contain object-left tablet:h-10 tablet:max-w-[200px]"
              data-testid="listing-logo"
            />
          )}
          {/* "{marca} - Estacionamento {destino}", o mesmo nome do card que trouxe o cliente
              até aqui, do <title> e do JSON-LD. Sai de `location.public_name`. */}
          <h1 className="text-balance text-display-xl text-ink">
            {seoArgs ? listingHeading(seoArgs) : parkingTitle(listing.company.name, listing.location.name)}
          </h1>
          {/* Rascunho só abre para testador (RLS), e ele precisa saber que o público não vê. */}
          {listing.location.is_draft && (
            <span
              data-testid="draft-pill"
              className="inline-flex rounded-full bg-badge-pending-bg px-3 py-1 text-[12px] font-bold text-badge-pending-fg"
            >
              Rascunho: o público ainda não vê esta unidade
            </span>
          )}
          {/* O tipo de vaga é escolha dentro da ficha, não uma página por tipo: as três da
              mesma unidade repetiam endereço, fotos, FAQ e avaliações. Com um tipo só, o
              seletor não existe e a linha vira o rótulo de sempre. */}
          {listing.tipos.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de vaga">
              {listing.tipos.map((t) => {
                const atual = t.code === listing.parking_type.code;
                return (
                  <Link
                    key={t.code}
                    id={`vaga-${t.code}`}
                    to={`?${paramsComVaga(searchParams, t.code)}`}
                    replace
                    aria-current={atual ? "true" : undefined}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-body-sm transition-colors",
                      atual
                        ? "border-mp-primary bg-mp-primary/10 font-medium text-ink"
                        : "border-hairline text-muted hover:border-mp-primary hover:text-ink",
                    )}
                  >
                    {t.name}
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="text-display-sm text-muted">{listing.parking_type.name}</p>
          )}

          {/* Social proof row */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {/* Sem reserva no Hub não há avaliação nossa. Renderizar o chip mostraria nota
                de um histórico que não se aplica mais a esta unidade. */}
            {caps.reviews && (
              <RatingBadge
                avg={listing.location.review_avg}
                count={listing.location.review_count}
                href="#avaliacoes"
              />
            )}

            {listing.location.address && (
              <div className="flex items-center gap-1.5 text-body-sm text-muted">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="line-clamp-1">{listing.location.address}</span>
              </div>
            )}

            {hasShuttle && (
              <div className="flex items-center gap-1.5 text-body-sm text-muted">
                <Bus className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Transfer{shuttleMin ? ` em ${shuttleMin} min` : " gratuito"}
                </span>
              </div>
            )}

            {/* Rastreio ao vivo da van: fato da unidade (ADR-009), então fica fora do gate de
                capacidade e aparece também em unidade de checkout externo. O bloco completo
                mora em "Como chegar"; aqui é só o sinal, ao lado do tempo de transfer. */}
            {listing.location.go2park_enabled && <Go2ParkLiveChip />}

            {/* Nota do Google perto do topo: fato da unidade (ADR-009), então vale também na
                externa, que não tem nota Movepark. O bloco completo fica mais abaixo. */}
            {notaGoogle && (
              <a
                href="#avaliacoes-google"
                data-testid="google-rating-chip"
                className="flex items-center gap-1.5 text-body-sm text-muted underline-offset-2 hover:text-ink hover:underline"
              >
                <GoogleLogo className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>
                  {formatRating(notaGoogle.rating)} no Google (
                  {notaGoogle.count.toLocaleString("pt-BR")})
                </span>
              </a>
            )}
          </div>

          {/* Abertura em texto corrido: onde fica, quanto custa, como chega e onde reserva. */}
          <p
            className="max-w-[68ch] text-pretty pt-1 text-body-md text-body"
            data-testid="abertura-da-ficha"
          >
            {abertura}
          </p>
        </div>

        {contasDoConsumidorLigadas() && (
          <button
            type="button"
            onClick={() => saved.toggle(listing.id)}
            aria-label={isSaved ? "Remover dos salvos" : "Salvar nos favoritos"}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-hairline px-3 py-2 text-body-sm text-ink hover:shadow-tier"
          >
            <Heart className={cn("h-4 w-4", isSaved ? "fill-mp-primary stroke-mp-primary" : "")} />
            <span className="hidden tablet:inline">{isSaved ? "Salvo" : "Salvar"}</span>
          </button>
        )}
      </div>

      {/* Galeria de fotos */}
      <PhotoGrid
        title={listing.location.name}
        photoUrls={galeria}
        videoId={idDoYoutube(listing.vaga_video_url)}
      />

      {/* Mobile: card de reserva logo após as fotos */}
      <div ref={mobileCardRef} className="mt-6 desktop:hidden">
        {upgradeNudge && <div className="mb-3">{upgradeNudge}</div>}
        <ReservationCard
          listing={listing}
          initialFrom={initialFrom}
          initialTo={initialTo}
          showcase={showcase}
          onSummaryChange={setSummary}
          openDatesSignal={sinalDeDatasMobile}
          semNavegacao={semNavegacao}
        />
      </div>

      {/* Corpo em 2 colunas */}
      <div className="mt-10 grid grid-cols-1 gap-12 desktop:grid-cols-[1fr_400px]">
        {/* `min-w-0` não é enfeite: `1fr` é `minmax(auto, 1fr)`, e sem ele a coluna não
            encolhe abaixo do min-content do que está dentro. A trilha de avaliações do
            Google esticou a coluna de 768px para 1.001px, e os 233px saíram do card de
            reserva, que foi parar fora da tela com o check-in cortado. O `overflow-x-auto`
            da própria trilha não resolve: o min-content atravessa os blocos até o item da
            grade, e só `min-w-0` aqui segura. Vale para qualquer coisa larga que entre
            nesta coluna, não só para a trilha. */}
        <div className="min-w-0 space-y-10">
          {/* O que é só desta unidade, antes de tudo o que se repete entre as fichas do mesmo
              aeroporto (a FAQ do destino). Ver fatosDaUnidade.logic.ts. */}
          <FatosDaUnidadeBlock marca={marca} fatos={fatos} tabela={tabelaDePreco} />
          {tabelaDePreco && (
            <PrecoPorDiaBlock
              frase={frasePorDia(seriePorDia)}
              faixas={faixasDePreco(seriePorDia)}
              fonte={fonteDoPreco(listing, tabelaDePreco.conferidoEm)}
            />
          )}
          <Separator />

          {destinoDaFicha && comparativo && (comparativo.preco.length > 0 || comparativo.distancia) && (
            <>
              <ComparativoBlock
                titulo={`Como ${marca} fica no comparativo d${destinoDaFicha.type === "bus_terminal" ? "a" : "o"} ${rotuloDoDestino}?`}
                comparativo={comparativo}
                fraseDaDistancia={
                  comparativo.distancia
                    ? fraseDaDistanciaComparada(marca, comparativo.distancia, destinoDaFicha)
                    : null
                }
                caminhoDaTabela={caminhoDaTabela}
                rotuloDaTabela={`Ver a tabela de preços: ${priceHeading(destinoDaFicha).replace(/\?$/, "")}`}
              />
              <Separator />
            </>
          )}

          {(pontos.fortes.length > 0 || pontos.atencao.length > 0) && (
            <>
              <PontosBlock pontos={pontos} />
              <Separator />
            </>
          )}

          {/* Descrição e tipo de vaga */}
          {hasDescription && (
            <>
              <section className="space-y-3">
                {(listing.capacity ?? 0) > 0 && (
                  <div className="flex items-center gap-1.5 text-body-md text-muted">
                    <Car className="h-4 w-4 shrink-0" />
                    <span>{listing.capacity} vagas</span>
                  </div>
                )}
                {listing.parking_type.description && (
                  <p data-testid="listing-type-description" className="text-body-md text-body">
                    {listing.parking_type.description}
                  </p>
                )}
              </section>
              <Separator />
            </>
          )}

          {/* O que essa vaga oferece: cards visuais */}
          {hasAmenities && (
            <>
              <section className="space-y-5">
                <h2 className="text-display-sm text-ink">O que essa vaga oferece?</h2>
                <AmenityList amenities={amenities} />
              </section>
              <Separator />
            </>
          )}

          {/* Como chegar */}
          <section className="space-y-4" id="como-chegar">
            <h2 className="text-balance text-display-sm text-ink">Chegada, transfer e volta</h2>
            <HowToArrive
              address={listing.location.address}
              latitude={listing.location.latitude}
              longitude={listing.location.longitude}
              placeId={listing.location.google_place_id}
              notice={listing.location.notice}
              hasNotice={listing.location.has_notice}
              directionsText={textoDeChegada(
                listing.vaga_directions_text,
                listing.location.directions_text,
              )}
              shuttleFrequencyMinutes={listing.location.shuttle_frequency_minutes}
              shuttleToTerminalMinutes={listing.location.shuttle_to_terminal_minutes}
              go2park={listing.location.go2park_enabled}
              go2parkWhatsapp={listing.location.go2park_whatsapp}
              companyName={listing.company.name}
              locationName={listing.location.name}
            />
            {/* A volta de viagem, aberta: a resposta é a da FAQ da própria unidade, que ficava
                fechada no acordeão (onde esperar a van, como chamar). */}
            {volta && (
              <div className="space-y-2" data-testid="volta-de-viagem">
                <h3 className="text-balance text-title-sm text-ink">Na volta de viagem</h3>
                <p className="max-w-[68ch] whitespace-pre-line text-pretty text-body-md text-body">
                  {volta.answer}
                </p>
              </div>
            )}
            <TerminalDistances
              locationId={listing.location.id}
              unidade={{
                latitude: listing.location.latitude,
                longitude: listing.location.longitude,
                destinoNome: listing.location.destination?.name ?? null,
                shuttleToTerminalMinutes: listing.location.shuttle_to_terminal_minutes,
                shuttleFrequencyMinutes: listing.location.shuttle_frequency_minutes,
              }}
            />
            {/* Identidade legal da operação, a mesma do JSON-LD: o Google cruza o dado
                estruturado com o texto visível, e CNPJ na página é sinal de confiança. */}
            {cnpjDaUnidade && (
              <p className="text-caption-sm text-muted">
                {razaoSocialDaUnidade
                  ? `Operado por ${razaoSocialDaUnidade} · CNPJ ${cnpjDaUnidade}`
                  : `CNPJ da operação: ${cnpjDaUnidade}`}
              </p>
            )}
          </section>

          {/* Aviso do estacionamento: política do parceiro que o cliente precisa saber antes de
              chegar (ex.: cobrança por mala extra). É fato da unidade, não promessa de transação,
              então renderiza em qualquer modo de checkout (ADR-009) e fica fora dos blocos de
              garantia e cancelamento. Vazio = a seção não existe. Pré-renderizado no build. */}
          {temAviso(listing.location.partner_notice_md) && (
            <>
              <Separator />
              <section className="space-y-4" id="aviso-do-estacionamento" data-testid="partner-notice">
                <h2 className="text-display-sm text-ink">Aviso do estacionamento</h2>
                <div className="flex gap-3 rounded-md border border-hairline bg-surface-soft p-4">
                  <Info className="mt-0.5 h-5 w-5 shrink-0 text-mp-indigo" aria-hidden />
                  <MarkdownRestrito
                    markdown={listing.location.partner_notice_md}
                    className="min-w-0 text-body-md text-body"
                  />
                </div>
              </section>
            </>
          )}

          {/* Avaliações Movepark: só aparecem quando a unidade já tem pelo menos uma. Parceiro
              novo não mostra "Seja o primeiro a avaliar" (decisão do Kallef, 04/11/2026): o
              vazio ao lado da nota do Google lia como unidade fraca. Na externa o bloco inteiro
              sai, inclusive quando existe avaliação histórica: ela veio de reserva feita no Hub,
              num arranjo que não vale mais para esta unidade. */}
          {caps.reviews && temAvaliacao(listing.location.review_count) && (
            <>
              <Separator />
              <ReviewsBlock
                locationId={listing.location.id}
                totalCount={listing.location.review_count}
                avg={listing.location.review_avg}
              />
            </>
          )}

          {/* Avaliações do Google: fato da unidade, não promessa de transação (ADR-009 §7 de
              avaliacoes-google.md). Renderiza sempre, inclusive na unidade externa; o próprio
              componente decide se tem o que mostrar, então não entra Separator fixo aqui (o
              space-y do container já cuida do espaçamento quando o bloco existe, e não sobra
              divisor solto quando não existe). */}
          <GoogleReviewsBlock snapshot={listing.google} placeName={listing.location.name} />

          <Separator />

          {/* FAQ. Na unidade externa só o escopo dela: a global responde por cancelamento,
              pagamento e reserva pela Movepark, que não é o que acontece aqui. */}
          <ListingFaqSection
            items={faqItems}
            isLoading={faqLoading}
            includeGlobal={caps.globalFaq}
            linkDaPergunta={!semNavegacao}
          />

          <Separator />

          {/* O que você deve saber, em 3 colunas: cancelamento + garantia + estacionamento */}
          <ListingKnowSection listing={listing} />

          {/* O resto do destino: as outras unidades, a página do aeroporto, a tabela de preços
              e os guias do blog. Só para quem não chegou pela origem do parceiro. */}
          {caminhoDoDestino && destinoDaFicha && (
            <>
              <Separator />
              <VizinhosDoLoteBlock
                vizinhos={loaderData?.vizinhos}
                heading={vizinhosHeading(destinoDaFicha)}
                sufixoDistancia={proximityAnchorLabel(destinoDaFicha)}
              />
              <LinksDoDestinoBlock
                titulo={`Guias e preços d${destinoDaFicha.type === "bus_terminal" ? "a" : "o"} ${rotuloDoDestino}`}
                caminhoDoDestino={caminhoDoDestino}
                rotuloDoDestino={`Todos os estacionamentos d${destinoDaFicha.type === "bus_terminal" ? "a" : "o"} ${rotuloDoDestino}`}
                caminhoDaTabela={caminhoDaTabela}
                rotuloDaTabela={priceHeading(destinoDaFicha)}
                posts={(loaderData?.posts ?? []).slice(0, 4)}
              />
            </>
          )}

          <Separator />
          <SobreOsDadosBlock itens={dadosDaPagina} />
        </div>

        {/* Card lateral sticky */}
        <aside className="hidden desktop:block">
          <div className="sticky top-[calc(var(--topbar-offset,5rem)+1rem)] space-y-3 transition-[top] duration-300 ease-out motion-reduce:transition-none">
            {upgradeNudge}
            <ReservationCard
              listing={listing}
              initialFrom={initialFrom}
              initialTo={initialTo}
              showcase={showcase}
              semNavegacao={semNavegacao}
            />
          </div>
        </aside>
      </div>

      {/* Sticky CTA mobile: espelha o total real da reserva (referência Airbnb) */}
      {showStickyBar && (
        <ListingStickyBar
          summary={summary}
          basePrice={listing.company_parking_type.base_price}
          onReserve={() =>
            mobileCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
          }
          // Esgotado: leva ao card (sem animação, porque a folha do calendário trava a rolagem
          // ao abrir) e abre o calendário. Fechando a folha, a pessoa já está no aviso com as
          // alternativas.
          onChangeDates={() => {
            mobileCardRef.current?.scrollIntoView({ block: "start" });
            setSinalDeDatasMobile((n) => n + 1);
          }}
        />
      )}
      </div>
    </>
  );
}

type ListingFaqSectionProps = {
  /** Falso na unidade externa: a FAQ global promete o que o Hub cumpre. */
  includeGlobal?: boolean;
  /** Falso para quem chegou pela origem do parceiro: a página da pergunta tem a busca. */
  linkDaPergunta?: boolean;
  items: FaqCombinedItem[] | undefined;
  isLoading: boolean;
};

function ListingFaqSection({
  items,
  isLoading,
  includeGlobal = true,
  linkDaPergunta = true,
}: ListingFaqSectionProps) {
  const [allOpen, setAllOpen] = React.useState(false);

  const groupsAll = items ? groupFaqsByScope(items) : null;
  // Filtra antes de qualquer contagem: senão o "Ver todas as N perguntas" prometeria um
  // número que inclui as globais escondidas.
  const visibleItems = includeGlobal
    ? items
    : groupsAll
      ? [...groupsAll.location, ...groupsAll.destination]
      : items;

  if (!isLoading && (visibleItems ?? []).length === 0) return null;

  const groups = visibleItems ? groupFaqsByScope(visibleItems) : null;
  const inlineItems = groups ? [...groups.location, ...groups.destination] : undefined;
  const hasGlobal = (groups?.global.length ?? 0) > 0;
  const totalCount = (visibleItems ?? []).length;

  return (
    <section className="space-y-4" id="faq">
      <h2 className="text-display-sm text-ink">Perguntas frequentes</h2>

      {/* Só perguntas específicas do estacionamento/destino inline */}
      <FaqList
        items={isLoading ? undefined : (inlineItems?.length ? inlineItems : visibleItems)}
        isLoading={isLoading}
        linkDaPergunta={linkDaPergunta}
      />

      {/* Link para abrir todas as perguntas */}
      {!isLoading && hasGlobal && (
        <button
          type="button"
          onClick={() => setAllOpen(true)}
          className="flex items-center gap-1 text-body-sm font-medium text-mp-indigo underline-offset-2 hover:underline"
        >
          Ver todas as {totalCount} perguntas frequentes
          <ArrowRight className="h-4 w-4" />
        </button>
      )}

      <Dialog open={allOpen} onOpenChange={setAllOpen}>
        <DialogContent className="max-h-[70vh] max-w-3xl overflow-y-auto px-12 py-10">
          <FaqList items={visibleItems} groupByScope linkDaPergunta={linkDaPergunta} />
        </DialogContent>
      </Dialog>
    </section>
  );
}

/**
 * "O que você deve saber" (ADR-009).
 *
 * Na unidade externa as duas primeiras colunas saem, porque quem cumpre cancelamento e
 * garantia é o parceiro. A terceira, que já é sobre ele, assume a declaração de
 * responsabilidade: o bloco deixa de dizer "o que a Movepark garante" e passa a dizer "quem
 * responde por esta reserva", sem deixar buraco no grid.
 */
function ListingKnowSection({ listing }: { listing: ListingDetail }) {
  const caps = getLocationCapabilities(listing.location);
  const outras = listing.other_locations.length;

  const linhasParceiro = caps.hubCheckout
    ? [
        // O selo já diz "Verificado"; esta linha diz o que isso significa, sem prometer
        // transação. O tempo de casa saiu: não agrega confiança e deixava a coluna com
        // uma linha só na maioria das empresas, que tem unidade única.
        "Estacionamento aprovado pela Movepark antes de entrar na busca.",
        outras > 0
          ? `${outras} outra${outras > 1 ? "s" : ""} unidade${outras > 1 ? "s" : ""} disponível.`
          : null,
      ]
    : [
        `A reserva desta unidade é feita e administrada por ${listing.company.name}, no site do próprio estacionamento.`,
        "Cancelamento, alteração e atendimento durante a estadia seguem as condições do estacionamento.",
        "As garantias da Movepark não se aplicam a esta reserva.",
      ];

  const columns = [
    caps.cancellation
      ? {
          icon: <CalendarX className="h-7 w-7 text-ink" />,
          title: "Política de cancelamento",
          lines: CANCELLATION_POLICY_LINES_GENERIC,
          extra: listing.location.reservation_policy ?? null,
        }
      : null,
    caps.guaranteedSpot
      ? {
          icon: <ShieldCheck className="h-7 w-7 text-ink" />,
          title: "Garantia Movepark",
          lines: [
            GUARANTEE_PROMISE,
            "Se faltar vaga na chegada, realocamos e cobrimos a diferença, ou devolvemos 100% do valor.",
          ],
          extra: null,
        }
      : null,
    {
      icon: <Buildings className="h-7 w-7 text-ink" />,
      title: listing.company.name,
      lines: linhasParceiro.filter((l): l is string => l != null),
      extra: null,
      badge: true,
    },
  ].filter((c): c is NonNullable<typeof c> => c != null);

  return (
    <section className="space-y-6">
      <h2 className="text-display-sm text-ink">O que você deve saber?</h2>
      <div
        className={cn(
          "grid grid-cols-1 gap-8 tablet:divide-x tablet:divide-hairline",
          columns.length === 3 && "tablet:grid-cols-3",
          columns.length === 2 && "tablet:grid-cols-2",
          // Uma coluna só (unidade externa): largura de leitura, não a faixa inteira.
          columns.length === 1 && "max-w-[640px]",
        )}
      >
        {columns.map((col, i) => (
          <div key={i} className={cn("space-y-3", i > 0 && "tablet:pl-8")}>
            {col.icon}
            <div className="flex items-center gap-2">
              <p className="text-body-md font-semibold text-ink">{col.title}</p>
              {"badge" in col && col.badge && (
                <span className="inline-flex items-center gap-1 rounded-full bg-mp-pale px-2 py-0.5 text-caption-sm text-mp-indigo">
                  <SealCheck className="h-3 w-3" />
                  Verificado
                </span>
              )}
            </div>
            <ul className="space-y-1">
              {col.lines.map((line, j) => (
                <li key={j} className="text-body-sm text-body">{line}</li>
              ))}
              {col.extra && (
                <li className="text-body-sm text-muted">{col.extra}</li>
              )}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
