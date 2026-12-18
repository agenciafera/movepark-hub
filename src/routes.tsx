import { Navigate, useLoaderData, useLocation } from "react-router-dom";
import type { RouteRecord } from "vite-react-ssg";
import type { LoaderFunctionArgs } from "react-router-dom";

import { supabase } from "@/lib/supabase";
import {
  fetchDestinationPoints,
  fetchDestinationProspects,
  fetchDestinationUnits,
} from "@/features/destinations/api";
import {
  fetchListing,
  fetchLocationTerminals,
  fetchPriceShowcase,
  type TerminalDistance,
} from "@/features/listing/api";
import { fetchGooglePlaceSnapshot } from "@/features/reviews/googleApi";
import { fetchFaqBySlug, fetchFaqCombined, fetchFaqIndex } from "@/features/faqs/api";
import type { FaqPrecoContexto } from "@/features/faqs/faqPagina.logic";
import { fetchDestinosComPrecoPesquisado, fetchPriceIndex } from "@/features/price-index/api";
import { vizinhosDoLote, type VizinhosDoLote } from "@/features/destinations/vizinhosDoLote.logic";
import { ladoALado, type LadoALado } from "@/features/destinations/fichaDoLote.logic";
import {
  comparativoDoDestino,
  distanciaDaUnidade,
  type ComparativoDoDestino,
} from "@/features/listing/fichaConteudo.logic";
import {
  INDEX_DURATIONS,
  destinationSummary,
  overallStats,
  type AirportMeta,
  type IndexProspect,
  type PriceUnit,
} from "@/features/price-index/priceIndex.logic";
import { maisBaratoPorDuracao } from "@/features/price-index/maisBarato.logic";
import { filterPosts, pageSlice, totalPages } from "@/features/blog/listing.logic";
import { fetchPostsParaRelacionar } from "@/features/blog/api";
import { escolherRelacionados, type RelatedPost } from "@/features/blog/related.logic";
import { caminhoFicha, caminhoMaisBarato, caminhoPrecos } from "@/lib/urls";

import { AppProviders } from "@/components/shared/AppProviders";
import { RootErrorBoundary } from "@/components/shared/RootErrorBoundary";
import { CascaDoConsumidor, ConsumerAppShell } from "@/components/shared/ConsumerAppShell";
import { useFichaSemNavegacao } from "@/components/shared/useFichaSemNavegacao";
import { AccountAppShell } from "@/components/shared/AccountAppShell";
import { CheckoutShell } from "@/components/shared/CheckoutShell";
import { RequireRole } from "@/auth/RequireRole";
import { RequirePlatformScope } from "@/auth/RequirePlatformScope";
import { RequireScope } from "@/auth/RequireScope";

import HomePage from "@/routes/home";
import SearchResultsPage from "@/routes/search";
import ListingPage from "@/routes/listing";
import FichaIdiomaPage, { type FichaIdiomaLoaderData } from "@/routes/ficha-idioma";
import CheckoutPage from "@/routes/checkout";
import FaqPage from "@/routes/faq";
import FaqPerguntaPage from "@/routes/faq-pergunta";
import DocsPage from "@/routes/docs";
import BookingsListPage from "@/routes/bookings-list";
import BookingDetailPage from "@/routes/bookings-detail";
import AuthCallbackPage from "@/routes/auth/callback";
import AcessoPage from "@/routes/acesso";
import LoginPage from "@/routes/login";
import DesignSystemPage from "@/routes/design-system";
import MotorPreviewPage from "@/routes/motor-preview";
import UnitPreviewPage from "@/routes/operator/unit-preview";
import OperatorRecebimento from "@/routes/operator/recebimento";
import SejaParceiroPage from "@/routes/seja-parceiro";
import SeloPage from "@/routes/selo";
import OnboardingPage from "@/routes/onboarding";
import VoucherValidatePage from "@/routes/voucher-validate";
import DestinoPage from "@/routes/destino";
import {
  aplicaTraducao,
  fetchDestinosTraduzidos,
  fetchFaqsTraduzidos,
  fetchPostsTraduzidos,
  idiomasDoDestino,
  slugDoIdioma,
} from "@/features/destinations/i18nApi";
import {
  fetchFaqTraduzidaPorSlug,
  fetchTraducoesDeFaq,
  idiomasDaFaq,
} from "@/features/faqs/i18nApi";
import {
  fetchListaTraduzida,
  fetchPostTraduzidoPorSlug,
  fetchTraducoesDePostLeve,
  idiomasDoPost,
} from "@/features/blog/i18nApi";
import {
  LOCALES_DA_FICHA,
  LOCALES_TRADUZIDOS,
  LOCALE_PADRAO,
  SEGMENTO,
  caminhoDaFichaNoIdioma,
  caminhoDaHome,
  caminhoDoIndice,
  caminhoLocalizado,
  localeDoCaminho,
  type Locale,
  type LocaleTraduzido,
} from "@/lib/i18n";
import { vizinhosEmIngles } from "@/features/listing/fichaIdioma.logic";

/** Base só para o `new URL` do loader resolver caminho relativo. Não vai para a tela. */
const SITE_URL_INTERNO = "http://local";

/** Segmento de caminho do destino por idioma, para montar a rota. */
const SEGMENTO_DESTINO = SEGMENTO.destino;
import PrecosPage, { type PrecosIndexData } from "@/routes/precos";
import PrecosDestinoPage, { type PrecosDestinoData } from "@/routes/precos-destino";
import CalculadoraPage, { type CalculadoraData } from "@/routes/calculadora";
import EstacionamentoMapeadoPage from "@/routes/estacionamento-mapeado";
import DestinosPage from "@/routes/destinos";
import NotFoundPage from "@/routes/not-found";
import BlogListingPage, { type BlogListingData } from "@/routes/blog";
import BlogIndiceIdiomaPage, { type BlogIndiceIdiomaData } from "@/routes/blog-idioma";
import HomeIdiomaPage, { type HomeIdiomaData } from "@/routes/home-idioma";
import BlogPostPage from "@/routes/blog-post";
import GrupoPage from "@/routes/grupo";
import SobrePage from "@/routes/sobre";
import TermosPage from "@/routes/termos";
import PrivacidadePage from "@/routes/privacidade";
import ContatoPage from "@/routes/contato";
import AjudaPage from "@/routes/ajuda";
import CancelamentoPage from "@/routes/cancelamento";
import SegurancaPage from "@/routes/seguranca";
import ComoFuncionaPage from "@/routes/como-funciona";
import DescontosPublicoPage from "@/routes/descontos";
import MetodologiaPage, { type MetodologiaData } from "@/routes/metodologia";
import EstacionamentoMaisBaratoPage from "@/routes/estacionamento-mais-barato";

import AccountIndexPage from "@/routes/account/index";
import AccountReservasPage from "@/routes/account/reservas";
import AccountReservaDetailPage from "@/routes/account/reserva-detail";
import AccountClubePage from "@/routes/account/clube";
import AccountDescontosPage from "@/routes/account/descontos";
import AccountIndicarPage from "@/routes/account/indicar";
import AccountProfilePage from "@/routes/account/profile";
import AccountVehiclesPage from "@/routes/account/vehicles";
import AccountAddressesPage from "@/routes/account/addresses";
import AccountCardsPage from "@/routes/account/cards";
import AccountSavedPage from "@/routes/account/saved";
import AccountPreferencesPage from "@/routes/account/preferences";
import AccountSecurityPage from "@/routes/account/security";
import CompleteProfilePage from "@/routes/account/complete-profile";

import ManagerLayout from "@/routes/manager/layout";
import ManagerDashboard from "@/routes/manager/dashboard";
import ManagerBookings from "@/routes/manager/bookings";
import ManagerBookingDetail from "@/routes/manager/booking-detail";
import OperatorBookingDetail from "@/routes/operator/booking-detail";
import OperatorWlBookingDetail from "@/routes/operator/wl-booking-detail";
import ManagerWlBookingDetail from "@/routes/manager/wl-booking-detail";
import ManagerCompanies from "@/routes/manager/companies";
import ManagerLocations from "@/routes/manager/locations";
import ManagerUsers from "@/routes/manager/users";
import ManagerCompanyAccount from "@/routes/manager/company-account";
import ManagerCompanyRecovery from "@/routes/manager/company-recovery";
import ManagerMia from "@/routes/manager/mia";
import ManagerMiaOperadores from "@/routes/manager/mia-operadores";
import ManagerFinanceBilling from "@/routes/manager/finance-billing";
import ManagerFinanceCommissions from "@/routes/manager/finance-commissions";
import ManagerFinancePayouts from "@/routes/manager/finance-payouts";
import ManagerFinanceRecipients from "@/routes/manager/finance-recipients";
import ManagerSettings from "@/routes/manager/settings";
import ManagerLegal from "@/routes/manager/legal";
import ManagerFaq from "@/routes/manager/faq";
import ManagerFaqCategorias from "@/routes/manager/faq-categorias";
import ManagerPartners from "@/routes/manager/partners";
import ManagerSales from "@/routes/manager/vendas";
import ManagerDestinations from "@/routes/manager/destinations";
import ManagerLotesMapeados from "@/routes/manager/lotes-mapeados";
import ManagerPesquisaDePreco from "@/routes/manager/pesquisa-de-preco";
import ManagerConversas from "@/routes/manager/conversas";
import ManagerAuditoriaEnderecos from "@/routes/manager/auditoria-enderecos";
import ManagerEmails from "@/routes/manager/emails";
import ManagerWhiteLabel from "@/routes/manager/white-label";
import ManagerBlog from "@/routes/manager/blog";
import ManagerSocial from "@/routes/manager/social";
import ManagerApiInterna from "@/routes/manager/api-interna";
import ManagerReviews from "@/routes/manager/reviews";
import ManagerDestaques from "@/routes/manager/destaques";
import ManagerAttribution from "@/routes/manager/attribution";
import DescadastroPage from "@/routes/descadastro";
import ManagerMarketing from "@/routes/manager/marketing";
import ManagerMarketingLeads from "@/routes/manager/marketing-leads";
import ManagerMarketingSegments from "@/routes/manager/marketing-segments";
import ManagerMarketingCampaigns from "@/routes/manager/marketing-campaigns";
import ManagerMarketingModelos from "@/routes/manager/marketing-modelos";
import ManagerMarketingWhatsapp from "@/routes/manager/marketing-whatsapp";
import ManagerMarketingCampaign from "@/routes/manager/marketing-campaign";
import ManagerMarketingCupons from "@/routes/manager/marketing-cupons";
import ManagerMarketingAssistente from "@/routes/manager/marketing-assistente";

import OperatorLayout from "@/routes/operator/layout";
import OperatorDashboard from "@/routes/operator/dashboard";
import OperatorBookings from "@/routes/operator/bookings";
import OperatorRecovery from "@/routes/operator/recovery";
import OperatorLocations from "@/routes/operator/locations";
import OperatorLocationEdit from "@/routes/operator/location-edit";
import OperatorOccupancy from "@/routes/operator/occupancy";
import OperatorReports from "@/routes/operator/reports";
import OperatorFinance from "@/routes/operator/finance";
import OperatorSettings from "@/routes/operator/settings";
import OperatorFaq from "@/routes/operator/faq";
import OperatorAddons from "@/routes/operator/addons";
import ManagerTarifas from "@/routes/manager/tarifas";
import OperatorPricing from "@/routes/operator/pricing";
import OperatorCoupons from "@/routes/operator/coupons";
import OperatorReviews from "@/routes/operator/reviews";
import OperatorUsers from "@/routes/operator/users";
import OperatorApiKeys from "@/routes/operator/api-keys";

import ParkingTypesPage from "@/routes/parking-types";

/** Redireciona rotas legadas de auth (/entrar, /signup) para o login universal,
 *  preservando a query (`?next=`). `<Navigate>` puro não carrega a search. */
function RedirectToLogin() {
  const location = useLocation();
  return <Navigate to={`/login${location.search}`} replace />;
}

/**
 * Qual das duas fichas renderizar. A decisão sai do loader, que já sabe se o slug é de
 * unidade parceira ou de lote mapeado, e não de mais uma consulta no cliente.
 */
function FichaEstacionamento() {
  const data = useLoaderData() as FichaLoaderData;
  // A unidade parceira sai sem cabeçalho e sem rodapé só para quem chegou pela origem do parceiro
  // que pediu isso (Pare Seguro, 17/11/2026; restrito à origem dela em 16/12/2026): esse cliente
  // não pode ter a busca na mão no meio da compra. Quem chega pela Movepark vê a casca inteira.
  // O lote mapeado não tem reserva e a ficha inexistente só tem a volta para a home, então os dois
  // mantêm a casca sempre. Ver src/components/shared/cascaDaFicha.logic.ts.
  const semNavegacao = useFichaSemNavegacao(
    data?.kind === "unidade" ? data.listing?.location.id : null,
  );
  return (
    <CascaDoConsumidor semNavegacao={data?.kind === "unidade" && semNavegacao}>
      {data?.kind === "mapeado" ? <EstacionamentoMapeadoPage /> : <ListingPage />}
    </CascaDoConsumidor>
  );
}

/**
 * A ficha de estacionamento (`/estacionamentos/<destino>/<lote>`), nas duas famílias.
 *
 * Unidade parceira e lote mapeado dividem a mesma URL porque, para quem busca, são a mesma
 * coisa: um estacionamento perto do destino. O que muda é o que a página promete, e isso já
 * era resolvido por capacidade (ADR-009). O ganho está na reivindicação: quando o dono
 * assume a ficha, ela deixa de ser mapeada e vira unidade **no mesmo endereço**, em vez de
 * responder 301 para uma URL nova, jogando fora o ranking no dia em que ela passa a faturar.
 * Ver docs/specs/url-estacionamentos.md.
 */
export type FichaLoaderData =
  | {
      kind: "unidade";
      listing: Awaited<ReturnType<typeof fetchListing>>;
      faqs: Awaited<ReturnType<typeof fetchFaqCombined>> | null;
      showcase: Awaited<ReturnType<typeof fetchPriceShowcase>> | null;
      terminais: TerminalDistance[] | null;
      precos: PriceUnit[] | null;
      /** Posição de preço e distância contra o resto do destino (fichaConteudo.logic.ts). */
      comparativo: ComparativoDoDestino | null;
      /** As outras unidades do destino, como na ficha do lote mapeado. */
      vizinhos: VizinhosDoLote | null;
      posts: Awaited<ReturnType<typeof fetchPostsDoDestino>>; /**
       * Os idiomas em que esta ficha existe (português e os de `LOCALES_DA_FICHA` cujo destino
       * tem tradução publicada). Alimenta o `hreflang` da página e o seletor do rodapé.
       */
      alternativas: { locale: Locale; caminho: string }[];
    }
  | {
      kind: "mapeado";
      destination: Record<string, unknown>;
      prospect: Awaited<ReturnType<typeof fetchDestinationProspects>>[number];
      faqs: Awaited<ReturnType<typeof fetchFaqCombined>> | null;
      google: Awaited<ReturnType<typeof fetchGooglePlaceSnapshot>> | null;
      posts: Awaited<ReturnType<typeof fetchPostsDoDestino>>;
      vizinhos: VizinhosDoLote | null;
      /** Posição do lote contra o destino, pelo preço pesquisado (ClickUp 17tn9eadx4u). */
      comparativo: ComparativoDoDestino | null;
      /** O lote ao lado de quem reserva online e do estacionamento oficial. */
      ladoALado: LadoALado | null;
    }
  | null;

/**
 * Os idiomas em que a ficha de uma unidade existe, com o caminho de cada um.
 *
 * O português entra sempre; o traduzido só quando o destino da unidade tem tradução
 * publicada naquele idioma, porque o slug do destino na URL é o da tradução. Devolve só o
 * português quando não há nenhum, e aí a página não emite `hreflang` (cluster de um item
 * só é ruído). Falha na leitura das traduções cai no mesmo caso, sem derrubar a ficha.
 */
async function alternativasDaFicha(
  destinationId: string | undefined,
  destinoSlug: string,
  lote: string,
): Promise<{ locale: Locale; caminho: string }[]> {
  const pt = { locale: LOCALE_PADRAO as Locale, caminho: caminhoFicha(destinoSlug, lote) };
  if (!destinationId) return [pt];
  const traducoes = await fetchDestinosTraduzidos().catch(() => []);
  const outras = LOCALES_DA_FICHA.flatMap((locale) => {
    const t = traducoes.find((x) => x.destination_id === destinationId && x.locale === locale);
    return t?.slug
      ? [
          {
            locale: locale as Locale,
            caminho: caminhoDaFichaNoIdioma({ destinoSlug: t.slug, lote, locale }),
          },
        ]
      : [];
  });
  return [pt, ...outras];
}

/**
 * A ficha de unidade em idioma traduzido (`/en/airport-parking/<destino>/<lote>`).
 *
 * Só unidade parceira: o lote mapeado segue só em português. O slug do destino na URL é o
 * da tradução, e resolve para o português pela `destination_i18n` (RLS: só publicada).
 * Lê os mesmos dados da ficha portuguesa (cadastro, índice de preço, comparativo), tudo
 * com cache de build, e nada de texto livre do banco, que é português.
 */
async function fichaIdiomaLoader({
  params,
  request,
}: LoaderFunctionArgs): Promise<FichaIdiomaLoaderData> {
  const { locale } = localeDoCaminho(new URL(request.url, SITE_URL_INTERNO).pathname);
  if (locale === LOCALE_PADRAO || !LOCALES_DA_FICHA.includes(locale)) return null;
  const lote = params.lote!;

  try {
    const traducoes = await fetchDestinosTraduzidos();
    const t = traducoes.find((x) => x.locale === locale && x.slug === params.destino);
    if (!t?.slug) return null;
    const { data: d } = await supabase
      .from("destination")
      .select("public_slug, short_name, name")
      .eq("id", t.destination_id)
      .eq("is_published", true)
      .maybeSingle();
    if (!d?.public_slug) return null;
    const destinoPt = d.public_slug as string;

    const listing = await fetchListing(destinoPt, lote);
    if (!listing) return null;

    const terminais = await fetchLocationTerminals(listing.location.id).catch(() => null);
    const indice = await fetchPriceIndex().catch(() => null);
    const precos = indice
      ? indice.destinations
          .flatMap((x) => x.units)
          .filter(
            (u) =>
              u.company_slug === listing.company.slug && u.location_slug === listing.location.slug,
          )
      : null;
    // A mesma faixa do motor que a ficha portuguesa publica no `AggregateOffer`.
    const showcase = await fetchPriceShowcase(
      listing.company.slug,
      listing.location.slug,
      listing.parking_type.code,
      listing.tipos.find((t) => t.code === listing.parking_type.code)?.min_stay_days,
    ).catch(() => null);
    const unidadesDoDestino =
      indice?.destinations.find((x) => x.public_slug === destinoPt)?.units ?? [];
    const prospects = listing.location.destination?.slug
      ? await fetchDestinationProspects(listing.location.destination.slug).catch(() => [])
      : [];
    const caminhoPt = caminhoFicha(destinoPt, lote);
    const distancia = distanciaDaUnidade(terminais ?? [], precos);
    const comparativo = indice
      ? comparativoDoDestino({
          loteAtual: caminhoPt,
          unidades: unidadesDoDestino,
          prospects,
          distanciaKm: distancia?.km ?? null,
        })
      : null;

    return {
      locale,
      listing,
      destinoIdioma: {
        slug: t.slug,
        rotulo: t.seo_label?.trim() || (d.short_name as string) || (d.name as string),
      },
      caminhoPt,
      precos,
      showcase,
      terminais,
      comparativo,
      vizinhos: vizinhosEmIngles(unidadesDoDestino, caminhoPt),
      alternativas: await alternativasDaFicha(t.destination_id, destinoPt, lote),
    };
  } catch {
    return null;
  }
}

/**
 * Uma URL por unidade parceira listada cujo destino tem tradução publicada, em cada idioma
 * de `LOCALES_DA_FICHA`. Mesmo corte de `fetchAllFichaPaths` para a unidade: gerar página
 * de unidade que a RLS esconde publicaria HTML vazio com canônica própria.
 */
async function fetchLocalizedFichaPaths(): Promise<string[]> {
  const [traducoes, { data }] = await Promise.all([
    fetchDestinosTraduzidos().catch(() => []),
    supabase
      .from("location")
      .select(
        "public_slug, destination:destination!inner(id, is_published), company:company!inner(status, onboarding_status)",
      )
      .eq("is_listed", true)
      .is("deleted_at", null)
      .eq("status", "active")
      .eq("destination.is_published", true)
      .eq("company.status", "active")
      .eq("company.onboarding_status", "active")
      .not("public_slug", "is", null),
  ]);
  const caminhos = new Set<string>();
  // deno-lint-ignore no-explicit-any
  for (const u of (data ?? []) as any[]) {
    for (const locale of LOCALES_DA_FICHA) {
      const t = traducoes.find(
        (x) => x.destination_id === u.destination?.id && x.locale === locale,
      );
      if (!t?.slug) continue;
      caminhos.add(
        caminhoDaFichaNoIdioma({ destinoSlug: t.slug, lote: u.public_slug as string, locale }),
      );
    }
  }
  return [...caminhos];
}

async function fichaLoader({ params, request }: LoaderFunctionArgs): Promise<FichaLoaderData> {
  const destino = params.destino!;
  const lote = params.lote!;
  // `?vaga=` só escolhe a oferta em evidência. A URL canônica é sem ela, então o build
  // pré-renderiza a página com o tipo padrão. ATENÇÃO: no navegador de produção este loader não
  // roda. O vite-react-ssg o substitui por um fetch do JSON do build indexado por PATHNAME, sem
  // query string, e devolve sempre a ficha do tipo padrão. Quem honra `?vaga=` no cliente é a
  // query da página (`useListing`), que ignora o dado do loader quando o tipo não bate. A leitura
  // abaixo vale no build e no `bun run dev`, onde o loader ainda roda de verdade.
  const vaga = new URL(request.url, "http://local").searchParams.get("vaga") ?? undefined;

  try {
    const listing = await fetchListing(destino, lote, vaga);
    if (listing) {
      // FAQ no loader porque a página é pré-renderizada: as respostas e o FAQPage
      // (JSON-LD) precisam sair no HTML do build. Falha aqui não derruba a página;
      // o hook do cliente cobre quando `faqs` vem nulo.
      const faqs = await fetchFaqCombined({ locationId: listing.location.id }).catch(() => null);
      // A faixa de diária também no loader, e pelo mesmo motivo do FAQ: o "a partir de" do card e
      // o `AggregateOffer` do JSON-LD precisam sair no HTML do build. `base_price` não serve para
      // isso (é 0 em toda unidade espelhada), então o preço vem do motor.
      const showcase = await fetchPriceShowcase(
        listing.company.slug,
        listing.location.slug,
        listing.parking_type.code,
        listing.tipos.find((t) => t.code === listing.parking_type.code)?.min_stay_days,
      ).catch(() => null);
      // "<marca> em resumo": distância aos terminais e a tabela de 1, 7, 15 e 30 diárias, também
      // no HTML do build. A tabela vem do índice de preço, single-flight com cache: as fichas
      // dividem uma chamada da RPC no build inteiro. Falhou, o pedaço só não aparece.
      const terminais = await fetchLocationTerminals(listing.location.id).catch(() => null);
      const indice = await fetchPriceIndex().catch(() => null);
      const precos = indice
        ? indice.destinations
            .flatMap((d) => d.units)
            .filter(
              (u) =>
                u.company_slug === listing.company.slug &&
                u.location_slug === listing.location.slug,
            )
        : null;

      // O resto do destino, para a ficha se comparar e ligar as vizinhas (18/12/2026, ver
      // docs/specs/ficha-unidade-modelo.md). Tudo no build: comparativo, vizinhos e posts
      // precisam sair no HTML. Cada pedaço falha sozinho e só o bloco dele some.
      const destinoDaUnidade = listing.location.destination;
      const unidadesDoDestino =
        indice?.destinations.find((d) => d.public_slug === destino)?.units ?? [];
      const prospects = destinoDaUnidade?.slug
        ? await fetchDestinationProspects(destinoDaUnidade.slug).catch(() => [])
        : [];
      const loteAtual = caminhoFicha(destino, lote);
      const distancia = distanciaDaUnidade(terminais ?? [], precos);
      const comparativo = indice
        ? comparativoDoDestino({
            loteAtual,
            unidades: unidadesDoDestino,
            prospects,
            distanciaKm: distancia?.km ?? null,
          })
        : null;
      const vizinhos = indice
        ? vizinhosDoLote({
            destinoSlug: destino,
            loteAtual,
            prospects,
            unidades: unidadesDoDestino,
          })
        : null;
      const posts = destinoDaUnidade?.id
        ? await fetchPostsDoDestino(destinoDaUnidade.id).catch(() => [])
        : [];
      const alternativas = await alternativasDaFicha(destinoDaUnidade?.id, destino, lote);
      return {
        kind: "unidade",
        listing,
        faqs,
        showcase,
        terminais,
        precos,
        comparativo,
        vizinhos,
        posts,
        alternativas,
      };
    }
  } catch {
    // Cai no lote mapeado: erro de rede na primeira leitura não pode decidir que a ficha
    // não existe.
  }

  return await fichaMapeadaLoader(destino, lote);
}

/** Página do lote MAPEADO (E0.17-e). Sem preço, sem reserva, sem caminho para uma. */
async function fichaMapeadaLoader(destino: string, lote: string): Promise<FichaLoaderData> {
  const { data: destination } = await supabase
    .from("destination")
    .select("*")
    .eq("public_slug", destino)
    .eq("is_published", true)
    .maybeSingle();
  if (!destination) return null;

  // A RPC já aplica `is_published` e `converted_at is null`, e é `security invoker`: o
  // telefone não vem nem aqui, no build. Ficha convertida some da lista e a página deixa
  // de ser gerada; o worker cobre a janela até o próximo build.
  const prospects = await fetchDestinationProspects(destination.slug as string).catch(() => []);
  const prospect = prospects.find((p) => p.public_slug === lote);
  if (!prospect) return null;

  // FAQ do AEROPORTO, nunca da unidade: lote mapeado não tem FAQ própria por
  // desenho (ADR-010), mas as perguntas do destino (traslado, segurança,
  // gabarito) são fato do aeroporto e valem aqui. Só escopo `destination`: a
  // global fala de reserva pela Movepark, que esta página não oferece.
  const faqs = await fetchFaqCombined({ destinationId: destination.id as string })
    .then((items) => items.filter((f) => f.scope === "destination"))
    .catch(() => null);

  // Avaliações do Google, a única prova social que este lote pode ter: nota Movepark exige
  // `booking`, e lote mapeado não gera nenhum. Buscado aqui, no loader, para o bloco sair no
  // HTML do build (§6 e §8 de avaliacoes-google.md). Falha não derruba a página: sem snapshot
  // a seção só não existe. O `google_place_id` vem da RPC porque o grant de coluna do Q-021
  // não deixa o front ler direto da tabela.
  const google = prospect.google_place_id
    ? await fetchGooglePlaceSnapshot(prospect.google_place_id).catch(() => null)
    : null;

  // Posts do aeroporto, com o da marca deste lote na frente quando existe. Aqui, e não
  // em hook de cliente, porque a ficha é pré-renderizada e o link precisa sair no HTML.
  const posts = await fetchPostsDoDestino(destination.id as string).catch(() => []);

  // As outras unidades do aeroporto, com preço, para a ficha ligar as vizinhas como a página
  // do destino liga. O índice é single-flight com cache: as ~130 fichas dividem UMA chamada da
  // RPC no build. Falhou, o bloco só não aparece.
  // Do mesmo índice saem o comparativo (posição e mediana) e a tabela lado a lado: o lote
  // entra com o preço pesquisado, os parceiros com o do motor (ADR-010). Tudo no build.
  const loteAtual = caminhoFicha(destino, lote);
  const unidades = await fetchPriceIndex()
    .then((indice) => indice?.destinations.find((d) => d.slug === destination.slug)?.units ?? [])
    .catch(() => null);
  const vizinhos = unidades
    ? vizinhosDoLote({ destinoSlug: destino, loteAtual, prospects, unidades })
    : null;
  const comparativo = unidades
    ? comparativoDoDestino({
        loteAtual,
        unidades,
        prospects,
        distanciaKm: prospect.distance_km,
        destinoSlug: destino,
      })
    : null;
  const ladoALadoDoLote = unidades
    ? ladoALado({ prospect, loteAtual, destinoSlug: destino, prospects, unidades })
    : null;

  return {
    kind: "mapeado",
    destination,
    prospect,
    faqs,
    google,
    posts,
    vizinhos,
    comparativo,
    ladoALado: ladoALadoDoLote,
  };
}

/**
 * Uma URL por estacionamento, das duas famílias. O tipo de vaga saiu da URL: eram 17
 * páginas para 9 lotes, com endereço, fotos, FAQ e avaliações repetidos em cada uma.
 */
async function fetchAllFichaPaths(): Promise<string[]> {
  const [unidades, mapeados] = await Promise.all([
    supabase
      .from("location")
      .select(
        "public_slug, destination:destination!inner(public_slug, is_published), company:company!inner(status, onboarding_status)",
      )
      // Só pré-renderiza unidade publicamente listada (gate de recebedor ativo) e de empresa
      // no ar, que é o mesmo corte da vitrine: gerar HTML de unidade que a RLS esconde
      // publicaria uma página vazia com canonical próprio.
      .eq("is_listed", true)
      .is("deleted_at", null)
      .eq("status", "active")
      .eq("destination.is_published", true)
      .eq("company.status", "active")
      .eq("company.onboarding_status", "active")
      .not("public_slug", "is", null),
    supabase
      .from("prospect_location")
      .select("public_slug, destination:destination!inner(public_slug, is_published)")
      .eq("is_published", true)
      .is("converted_at", null)
      .eq("destination.is_published", true)
      .not("public_slug", "is", null),
  ]);

  // deno-lint-ignore no-explicit-any
  const caminho = (r: any): string | null => {
    const destino = r.destination?.public_slug as string | undefined;
    const lote = r.public_slug as string | undefined;
    return destino && lote ? caminhoFicha(destino, lote) : null;
  };

  return [...(unidades.data ?? []), ...(mapeados.data ?? [])]
    .map(caminho)
    .filter((p): p is string => p !== null);
}

/**
 * Posts publicados de um destino, para o bloco "leia também" sair no HTML do BUILD.
 *
 * Existia só como hook de cliente (`useRelatedPosts`), e por isso a página de destino
 * de Viracopos, com 11 posts publicados sobre a praça (7 deles de 19 mil caracteres),
 * chegava ao crawler com UM link de blog, e era o do índice `/blog/`. Nenhum post
 * recebia link da página que rankeia para o aeroporto.
 *
 * Campos enxutos de propósito: o card precisa de slug, título e resumo, e baixar
 * `body_md` de 6 posts no loader custaria ~120 KB por página gerada.
 */
async function fetchPostsDoDestino(destinationId: string) {
  const { data } = await supabase
    .from("blog_post")
    .select("id, slug, title, excerpt, published_at, cover_image_url")
    .eq("destination_id", destinationId)
    .eq("is_published", true)
    .is("deleted_at", null)
    .order("published_at", { ascending: false })
    .limit(6);
  return data ?? [];
}

/**
 * O destino, as unidades VENDÁVEIS, os lotes MAPEADOS (E0.17-d), o FAQ, a matriz de
 * preços e os destinos irmãos.
 *
 * Tudo carrega aqui, e não em hook do cliente, porque a página é pré-renderizada e
 * crawler de IA não executa JS. Cada item tem um motivo próprio:
 *
 * - **mapeados:** o selo "Sem reserva online em parceria com a Movepark" é a frase que explica por que aquele card
 *   não tem preço nem botão, e precisa estar no HTML do build.
 * - **FAQ:** as respostas e o `FAQPage` saem no build por ADR-002.
 * - **preços:** a tabela de 1/7/15/30 diárias é a resposta de "quanto custa", a consulta
 *   de maior intenção da página. `fetchPriceIndex` é single-flight com cache, então os 27
 *   destinos compartilham UMA chamada da RPC no build (o papel anon derruba a query por
 *   statement timeout se cada página abrir a sua).
 * - **irmãos:** o bloco de cross-link entre destinos dependia de `usePublishedDestinations`,
 *   um hook de cliente, e por isso não existia no HTML pré-renderizado. Eram 26 links
 *   internos por página que nenhum crawler via.
 */
async function destinoLoader({ params, request }: LoaderFunctionArgs) {
  // O idioma vem do CAMINHO, e não de cabeçalho nem de cookie: a URL é o contrato, e
  // a mesma URL tem que devolver a mesma página para qualquer visitante, inclusive
  // para o crawler, que não manda `Accept-Language`.
  const { locale } = localeDoCaminho(new URL(request.url, SITE_URL_INTERNO).pathname);

  // Em idioma traduzido o slug da URL é o daquele idioma, e pode não existir em
  // `destination.public_slug`. A resolução passa pela tabela de tradução, e só acha
  // o que a RLS deixa ver, ou seja, tradução publicada.
  let publicSlug = params.destino!;
  if (locale !== LOCALE_PADRAO) {
    const { data: t } = await supabase
      .from("destination_i18n")
      .select("destination_id")
      .eq("locale", locale)
      .eq("slug", params.destino!)
      .maybeSingle();
    if (!t) return null;
    const { data: d } = await supabase
      .from("destination")
      .select("public_slug")
      .eq("id", t.destination_id)
      .maybeSingle();
    if (!d?.public_slug) return null;
    publicSlug = d.public_slug;
  }

  const { data } = await supabase
    .from("destination")
    .select("*")
    .eq("public_slug", publicSlug)
    .eq("is_published", true)
    .maybeSingle();
  if (!data) return null;
  // Falha em qualquer um não pode derrubar a página: sem lote mapeado a seção só não
  // existe, sem unidade vendável a lista volta a depender da busca no cliente, sem FAQ o
  // hook do cliente cobre e sem preço a tabela some. Em paralelo porque nenhuma depende
  // da outra.
  const [prospects, units, faqs, index, irmaos, points, posts, traducoes] = await Promise.all([
    fetchDestinationProspects(data.slug as string).catch(() => []),
    fetchDestinationUnits(data).catch(() => []),
    fetchFaqCombined({ destinationId: data.id as string }).catch(() => null),
    fetchPriceIndex().catch(() => null),
    (async () => {
      const { data: irmaos } = await supabase
        .from("destination")
        .select("id, name, short_name, seo_label, type, slug, public_slug, is_popular, sort_order")
        .eq("is_published", true)
        .order("sort_order");
      return irmaos ?? [];
    })().catch(() => []),
    fetchDestinationPoints(data.id as string).catch(() => []),
    fetchPostsDoDestino(data.id as string).catch(() => []),
    // Idiomas em que ESTE destino já tem tradução publicada. Alimenta o cluster de
    // hreflang; a RLS garante que rascunho não chega aqui, então rascunho não vira
    // hreflang apontando para página que não existe.
    fetchDestinosTraduzidos().catch(() => []),
  ]);
  // FAQ e post no idioma da URL. Quem não tem tradução publicada é DESCARTADO, e não
  // completado com o português: pergunta em português no meio de uma lista em inglês
  // faz a página parecer descuidada justo onde ela deveria provar cuidado.
  const faqsDoDestino = faqs ?? [];
  const postsDoDestino = posts ?? [];
  const [faqsNoIdioma, postsNoIdioma] =
    locale === LOCALE_PADRAO
      ? [faqsDoDestino, postsDoDestino]
      : await Promise.all([
          fetchFaqsTraduzidos(
            faqsDoDestino.filter((f) => f.scope === "destination").map((f) => f.id),
            locale,
          )
            .then((t) =>
              aplicaTraducao(
                faqsDoDestino.filter((f) => f.scope === "destination"),
                t,
                (f, tr) => ({
                  ...f,
                  question: tr.question ?? f.question,
                  answer: tr.answer ?? f.answer,
                  body_md: tr.body_md ?? null,
                  slug: tr.slug ?? null,
                }),
              ),
            )
            .catch(() => []),
          fetchPostsTraduzidos(
            postsDoDestino.map((p) => p.id),
            locale,
          )
            .then((t) =>
              aplicaTraducao(postsDoDestino, t, (p, tr) => ({
                ...p,
                title: tr.title ?? p.title,
                excerpt: tr.excerpt ?? p.excerpt,
                slug: tr.slug ?? p.slug,
              })),
            )
            .catch(() => []),
        ]);

  return {
    destination: data,
    prospects,
    units,
    priceDestination:
      index?.destinations?.find(
        (d: { public_slug: string | null }) => d.public_slug === publicSlug,
      ) ?? null,
    related: irmaos,
    points: points.map((p) => ({ id: p.id, name: p.name })),
    idiomas: idiomasDoDestino(traducoes, data.id as string, publicSlug),
    faqs: faqsNoIdioma,
    posts: postsNoIdioma,
    locale,
    traducao:
      locale === LOCALE_PADRAO
        ? null
        : (traducoes.find((t) => t.destination_id === data.id && t.locale === locale) ?? null),
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Uma URL por destino TRADUZIDO, em cada idioma publicado.
 *
 * Nasce vazio e cresce sozinho: enquanto não houver linha publicada em
 * `destination_i18n`, o build não gera nenhuma rota de idioma. É o portão do projeto
 * de multilíngue visto da ponta do SSG, e é o que permite a fundação ir para a `main`
 * sem publicar página meio traduzida.
 */
async function fetchLocalizedDestinationPaths(): Promise<string[]> {
  const [traducoes, { data }] = await Promise.all([
    fetchDestinosTraduzidos().catch(() => []),
    supabase
      .from("destination")
      .select("id, public_slug")
      .eq("is_published", true)
      .not("public_slug", "is", null),
  ]);
  const porId = new Map((data ?? []).map((d) => [d.id as string, d.public_slug as string]));
  return traducoes
    .filter((t) => porId.has(t.destination_id))
    .map((t) =>
      caminhoLocalizado({
        familia: "destino",
        slug: slugDoIdioma(t, porId.get(t.destination_id)!),
        locale: t.locale,
      }),
    );
}

async function fetchAllDestinationPaths(): Promise<string[]> {
  const { data } = await supabase
    .from("destination")
    .select("public_slug")
    .eq("is_published", true)
    .not("public_slug", "is", null);
  return (data ?? []).map((d) => `/estacionamentos/${d.public_slug as string}`);
}

const BLOG_SELECT =
  // `public_slug` e `is_published` do destino não são enfeite: sem o primeiro o CTA da
  // sidebar cai no slug legado, e sem o segundo ele oferece página de destino que o SSG
  // não gera (Portugal). Os dois viraram link morto no blog inteiro até 30/08/2026.
  "*, destination:destination(id, name, short_name, slug, public_slug, is_published)," +
  " category:blog_category(id, name, slug)," +
  " author:blog_author(id, name, slug)," +
  " tags:blog_post_tag(tag:blog_tag(id, name, slug))";

/** O PostgREST devolve a N:N aninhada; a listagem e a página usam `tags: [...]`. */
// deno-lint-ignore no-explicit-any
function flattenTags(rows: any[]): any[] {
  return rows.map((row) => ({
    ...row,
    // deno-lint-ignore no-explicit-any
    tags: (row.tags ?? []).map((t: any) => t.tag).filter(Boolean),
  }));
}

async function blogPostLoader({ params, request }: LoaderFunctionArgs) {
  // Mesmo contrato do destino e da FAQ: o idioma vem do CAMINHO, e em idioma
  // traduzido o slug da URL é o do idioma, não o português. Resolver o post pelo
  // slug português aqui devolveria 404 em toda página traduzida.
  const { locale } = localeDoCaminho(new URL(request.url, SITE_URL_INTERNO).pathname);

  let slugPt = params.slug!;
  let traducao = null as Awaited<ReturnType<typeof fetchPostTraduzidoPorSlug>>;
  if (locale !== LOCALE_PADRAO) {
    traducao = await fetchPostTraduzidoPorSlug(params.slug!, locale).catch(() => null);
    if (!traducao) return null;
    const { data: original } = await supabase
      .from("blog_post")
      .select("slug")
      .eq("id", traducao.blog_post_id)
      .maybeSingle();
    if (!original?.slug) return null;
    slugPt = original.slug as string;
  }

  const { data } = await supabase
    .from("blog_post")
    .select(BLOG_SELECT)
    .eq("slug", slugPt)
    .eq("is_published", true)
    .is("deleted_at", null)
    .maybeSingle();
  if (!data) return null;

  const post = flattenTags([data])[0];

  // Normalizar quebras de linha escapadas do JSON (proteção contra duplo-escape do banco)
  if (post?.body_md && typeof post.body_md === "string") {
    post.body_md = post.body_md.replace(/\\n/g, "\n");
  }

  const idiomas = await fetchTraducoesDePostLeve()
    .then((t) => idiomasDoPost(t, post.id as string))
    .catch(() => []);
  /*
    Carimbo de frescor do preço, buscado aqui para sair no HTML pré-renderizado: crawler de
    IA não executa JS, e uma data que só aparece no cliente não data nada. Uma linha por
    post, e só para post com destino. A falha não derruba a página: sem carimbo o post
    renderiza como antes.
  */
  const destinoSlug = post?.destination?.slug as string | undefined;
  if (destinoSlug) {
    const { data: frescor } = await supabase
      .rpc("destination_price_freshness", { p_destination: destinoSlug })
      .maybeSingle();
    post.price_updated_at = frescor?.price_updated_at ?? null;
  }

  /*
    "Leia também" da lateral, escolhido aqui para os links saírem no HTML do build.

    Era buscado no navegador (`useRelatedPosts`), e o crawler não via: com o arquivo do
    blog fora do sitemap (Conteúdo 65), 4 posts ficaram sem nenhum link vindo de página
    indexável. A escolha é por vizinho de data no destino (`related.logic.ts`), que dá
    link a todo post de destino com dois posts ou mais. O loader lê o destino inteiro e
    devolve só os 3 escolhidos, que é o que vai serializado na página.

    Só em português: em idioma traduzido o bloco some (ver `blog-post.tsx`), e a lista
    vazia mantém o hook desligado. Na falha o campo fica de fora e a página cai no hook
    do cliente, como antes.
  */
  let relacionados: RelatedPost[] | undefined = [];
  if (locale === LOCALE_PADRAO && post.destination_id) {
    relacionados = await fetchPostsParaRelacionar(post.destination_id as string)
      .then((posts) => escolherRelacionados(posts, post.slug as string))
      .catch(() => undefined);
  }

  // Em idioma traduzido a página lê título, resumo e corpo de `traducao`. Mandar o
  // português junto seria peso morto no HTML, e o corpo de um post é a maior string
  // da página: foi o que tirei da FAQ depois de ver 7,5 KB de português invisível.
  const carga =
    locale === LOCALE_PADRAO ? post : { ...post, body_md: "", excerpt: null, ai_summary: null };

  // Rótulo e slug do destino no idioma da página, para o CTA da lateral não dizer
  // "Flying out of Aeroporto Internacional de São Paulo/Guarulhos?" e o botão não
  // mandar para a página portuguesa quando existe a traduzida.
  let destinoLabel: string | null = null;
  let destinoSlugTraduzido: string | null = null;
  if (locale !== LOCALE_PADRAO && post.destination?.id) {
    const t = (await fetchDestinosTraduzidos().catch(() => [])).find(
      (x) => x.destination_id === post.destination?.id && x.locale === locale,
    );
    destinoLabel = t?.seo_label?.trim() || null;
    destinoSlugTraduzido = t?.slug?.trim() || null;
  }

  return {
    ...carga,
    locale,
    traducao,
    idiomas,
    destinoLabel,
    destinoSlug: destinoSlugTraduzido,
    relacionados,
  };
}

/**
 * Uma URL por post TRADUZIDO, em cada idioma publicado.
 *
 * Nasce vazio, igual ao do destino e ao da FAQ: sem linha completa em
 * `blog_post_i18n` (slug, título e corpo), o build não gera rota de idioma nenhuma.
 */
async function fetchLocalizedBlogPaths(): Promise<string[]> {
  const traducoes = await fetchTraducoesDePostLeve().catch(() => []);
  return traducoes.map((t) =>
    caminhoLocalizado({ familia: "blog", slug: t.slug, locale: t.locale }),
  );
}

/**
 * Os slugs vêm do WordPress e são contrato de URL: cada um destes paths é uma
 * página que o Google já conhece. Ver docs/specs/blog.md.
 */
async function fetchAllBlogPaths(): Promise<string[]> {
  const { data } = await supabase
    .from("blog_post")
    .select("slug")
    .eq("is_published", true)
    .is("deleted_at", null);
  return (data ?? []).map((p) => `/blog/${p.slug as string}`);
  // Nota: Inclui posts normais E guias completos (slug começa com "guia-completo-")
}

/**
 * Posts publicados para a listagem, SEM `body_md`.
 *
 * O `BLOG_SELECT` usa `*` porque a página do post precisa do corpo. Aqui não:
 * com o corpo, cada execução deste loader (e são 155 no build, mais uma a cada
 * primeira navegação para uma rota de listagem) baixava 593 KB em vez de 133 KB.
 */
const BLOG_LIST_SELECT =
  "id, slug, title, excerpt, cover_image_url, published_at," +
  " destination:destination(id, name, short_name, slug)," +
  " category:blog_category(id, name, slug)," +
  " author:blog_author(id, name, slug)," +
  " tags:blog_post_tag(tag:blog_tag(id, name, slug))";

async function fetchListablePosts() {
  const { data } = await supabase
    .from("blog_post")
    .select(BLOG_LIST_SELECT)
    .eq("is_published", true)
    .is("deleted_at", null)
    .order("published_at", { ascending: false });
  return flattenTags(data ?? []);
}

type BlogKind = "index" | "categoria" | "tag" | "autor" | "aeroporto";

/**
 * Loader único da listagem: índice, arquivo de taxonomia e paginação são a mesma
 * tela com um recorte diferente. `page` vem da URL e a fatia sai daqui, então o
 * HTML de cada página carrega 12 posts em vez dos 93.
 */
function blogListingLoader(kind: BlogKind) {
  return async ({ params }: LoaderFunctionArgs): Promise<BlogListingData> => {
    const page = Math.max(1, Number(params.page ?? 1) || 1);
    const slug = params.slug ?? null;
    const todos = await fetchListablePosts();

    const filtrados = slug ? filterPosts(todos, { [kind]: slug } as Record<string, string>) : todos;

    let name: string | null = null;
    let description: string | null = null;
    if (slug) {
      const primeiro = filtrados[0];
      if (kind === "categoria") {
        const { data } = await supabase
          .from("blog_category")
          .select("name, description")
          .eq("slug", slug)
          .maybeSingle();
        name = data?.name ?? slug;
        description = data?.description ?? null;
      } else if (kind === "tag") {
        name = primeiro?.tags?.find((t: { slug: string }) => t.slug === slug)?.name ?? slug;
      } else if (kind === "autor") {
        name = primeiro?.author?.name ?? slug;
      } else if (kind === "aeroporto") {
        name = primeiro?.destination?.name ?? slug;
      }
    }

    const base = slug ? `/blog/${kind}/${slug}` : "/blog";
    return {
      posts: pageSlice(filtrados, page),
      page,
      total: totalPages(filtrados.length),
      kind,
      slug,
      name,
      description,
      base,
    };
  };
}

/**
 * O loader da listagem só roda no build e no primeiro carregamento.
 *
 * Sem isto o router revalidava a rota a cada mudança de URL, inclusive a query
 * `?q=` da busca, e cada revalidação refazia a consulta inteira no servidor.
 * Depois do primeiro paint a listagem opera sobre o acervo em memória.
 */
const naoRevalidar = () => false;

/** Uma URL por fatia de página, para o crawler alcançar o post da última página. */
function blogListingPaths(kind: BlogKind, comPaginas: boolean) {
  return async (): Promise<string[]> => {
    const todos = await fetchListablePosts();

    if (kind === "index") {
      const total = totalPages(todos.length);
      return Array.from({ length: Math.max(0, total - 1) }, (_, i) => `/blog/page/${i + 2}`);
    }

    const chave = {
      categoria: (p: { category?: { slug: string } | null }) => p.category?.slug,
      autor: (p: { author?: { slug: string } | null }) => p.author?.slug,
      aeroporto: (p: { destination?: { slug: string } | null }) => p.destination?.slug,
    } as const;

    const slugs = new Map<string, number>();
    if (kind === "tag") {
      for (const p of todos) {
        for (const t of p.tags ?? []) slugs.set(t.slug, (slugs.get(t.slug) ?? 0) + 1);
      }
    } else {
      for (const p of todos) {
        const s = chave[kind](p);
        if (s) slugs.set(s, (slugs.get(s) ?? 0) + 1);
      }
    }

    const paths: string[] = [];
    for (const [slug, count] of slugs) {
      if (!comPaginas) {
        paths.push(`/blog/${kind}/${slug}`);
        continue;
      }
      for (let page = 2; page <= totalPages(count); page++) {
        paths.push(`/blog/${kind}/${slug}/page/${page}`);
      }
    }
    return paths;
  };
}

/**
 * Página "mais barato" (/estacionamento-mais-barato/<slug>): vencedor e vice por
 * duração, do mesmo índice de preços de /precos. Uma página por consulta de
 * dinheiro, com dado compacto no loader (o índice inteiro não viaja no HTML).
 */
async function maisBaratoLoader({ params }: LoaderFunctionArgs) {
  const index = await fetchPriceIndex().catch(() => null);
  if (!index) return null;
  const dest = index.destinations.find((d) => d.public_slug === params.destino);
  if (!dest) return null;
  const linhas = maisBaratoPorDuracao(dest, index.days);
  if (linhas.length === 0) return null;
  const resumo = destinationSummary(dest, index.days);
  // Os lotes mapeados da região (inclusive o oficial do aeroporto, quando está
  // cadastrado) entram com o preço pesquisado, quando há: sem eles, a praça de um
  // parceiro só afirmava que o parceiro era "o mais barato" (Conteúdo 39). Preço
  // pesquisado é texto com data, nunca oferta (ADR-010). Só os campos que a página
  // usa viajam no HTML.
  const lotes = await fetchDestinationProspects(dest.slug)
    .then((ps) =>
      ps.map((p) => ({
        name: p.name,
        public_name: p.public_name,
        slug: p.slug,
        public_slug: p.public_slug,
        public_path: p.public_path,
        researched_daily_brl: p.researched_daily_brl,
        researched_weekly_brl: p.researched_weekly_brl,
        researched_biweekly_brl: p.researched_biweekly_brl,
        researched_monthly_brl: p.researched_monthly_brl,
        researched_at: p.researched_at,
      })),
    )
    .catch(() => []);
  return {
    destino: {
      name: dest.name,
      short_name: dest.short_name,
      slug: dest.public_slug ?? dest.slug,
      code: dest.code,
    },
    linhas,
    unitCount: resumo.unitCount,
    lotes,
    generatedAt: new Date().toISOString(),
  };
}

/** Uma URL de "mais barato" por destino que tem ao menos um preço no índice. */
async function fetchAllMaisBaratoPaths(): Promise<string[]> {
  const index = await fetchPriceIndex().catch(() => null);
  if (!index) return [];
  return index.destinations
    .filter((d) => maisBaratoPorDuracao(d, index.days).length > 0)
    .filter((d) => d.public_slug)
    .map((d) => caminhoMaisBarato(d.public_slug as string));
}

/**
 * FAQ do hub /faq: global + destination, no build (SSG). O acervo inteiro sai no
 * HTML com o FAQPage; a busca da página filtra em memória sobre este dado.
 */
async function faqIndexLoader({ request }: LoaderFunctionArgs) {
  const { locale } = localeDoCaminho(new URL(request.url, SITE_URL_INTERNO).pathname);
  const todas = await fetchFaqIndex().catch(() => []);
  if (locale === LOCALE_PADRAO) return { locale, itens: todas };

  /*
    Em idioma traduzido o índice lista SÓ o que está traduzido.

    Manter a pergunta em português na lista inglesa entregaria um índice bilíngue em que
    cada item leva a uma página em português. É o mesmo defeito do portão do `hreflang`,
    aqui multiplicado por item. Índice curto é honesto; índice misturado não.

    O slug também troca: em idioma traduzido o link é `/en/faq/<slug-en>`, e montar a URL
    com o slug português foi exatamente o que foi a produção quebrado em 25/09/2026.
  */
  const traducoes = await fetchTraducoesDeFaq().catch(() => []);
  const porId = new Map(traducoes.filter((t) => t.locale === locale).map((t) => [t.faq_id, t]));
  const itens = todas.flatMap((f) => {
    const t = porId.get(f.id);
    return t ? [{ ...f, question: t.question, answer: t.answer, slug: t.slug }] : [];
  });
  return { locale, itens };
}

/**
 * Página da pergunta (/faq/<slug>). `null` vira estado de não encontrada.
 *
 * Junto da pergunta vai um contexto COMPACTO de preço (índice de preços do
 * motor): a página mostra "quanto custa estacionar no aeroporto X" com dado
 * real. Compacto porque o loader é serializado no HTML de cada uma das ~40
 * páginas; mandar o índice inteiro multiplicaria o peso à toa.
 */
async function faqPerguntaLoader({ params, request }: LoaderFunctionArgs) {
  // Mesmo contrato do destino: o idioma vem do CAMINHO, e em idioma traduzido o slug
  // da URL é o daquele idioma, então a resolução passa pela tabela de tradução antes
  // de chegar na pergunta original.
  const { locale } = localeDoCaminho(new URL(request.url, SITE_URL_INTERNO).pathname);

  let slugPt = params.slug!;
  let traducao = null as Awaited<ReturnType<typeof fetchFaqTraduzidaPorSlug>>;
  if (locale !== LOCALE_PADRAO) {
    traducao = await fetchFaqTraduzidaPorSlug(params.slug!, locale).catch(() => null);
    if (!traducao) return null;
    const { data: original } = await supabase
      .from("faq")
      .select("slug")
      .eq("id", traducao.faq_id)
      .maybeSingle();
    if (!original?.slug) return null;
    slugPt = original.slug as string;
  }

  const data = await fetchFaqBySlug(slugPt).catch(() => null);
  if (!data) return null;

  const idiomas = await fetchTraducoesDeFaq()
    .then((t) => idiomasDaFaq(t, data.faq.id))
    .catch(() => []);

  const index = await fetchPriceIndex().catch(() => null);
  let precos: FaqPrecoContexto = null;
  if (index) {
    if (data.faq.destination?.slug) {
      const dest = index.destinations.find((d) => d.slug === data.faq.destination?.slug);
      if (dest) {
        const resumo = destinationSummary(dest, index.days);
        precos = {
          kind: "destino",
          destino: {
            slug: dest.slug,
            // Sem copiar o público aqui, o `public_slug ?? slug` da tela caía no legado e
            // a FAQ linkava `/estacionamentos/<slug antigo>/precos`, que não existe.
            public_slug: dest.public_slug,
            unitCount: resumo.unitCount,
            partnerCount: resumo.partnerCount,
            byDuration: resumo.byDuration.map((d) => ({
              days: d.days,
              from: d.from,
              fromPerDay: d.fromPerDay,
            })),
          },
        };
      }
    } else {
      const stats = overallStats(index);
      precos = {
        kind: "rede",
        rede: {
          destinationCount: stats.destinationCount,
          unitCount: stats.unitCount,
          minDailyFrom: stats.minDailyFrom,
        },
      };
    }
  }

  // O rótulo do aeroporto no idioma da página. `aeroportoEmProsa` monta a frase em
  // português por construção ("Aeroporto de <curto>"), então em idioma traduzido ela
  // produziria "Aeroporto de Guarulhos Airport". Quem sabe o nome certo é o
  // `seo_label` do `destination_i18n`, que já foi escrito naquele idioma.
  let destinoLabel: string | null = null;
  let destinoSlug: string | null = null;
  if (locale !== LOCALE_PADRAO && data.faq.destination?.id) {
    const t = (await fetchDestinosTraduzidos().catch(() => [])).find(
      (x) => x.destination_id === data.faq.destination?.id && x.locale === locale,
    );
    destinoLabel = t?.seo_label?.trim() || null;
    // Só vale o slug de uma tradução PUBLICADA: sem ela a página de destino naquele
    // idioma não existe, e o link levaria a 404. Foi o defeito que já subiu em
    // produção uma vez, com o cluster de hreflang montado no slug português.
    destinoSlug = t?.slug?.trim() || null;
  }

  // Em idioma traduzido a página lê pergunta, resposta e corpo de `traducao`, e a lista
  // de relacionadas nem renderiza. Mandar o português junto no payload de hidratação é
  // peso morto que o leitor não vê e o crawler vê: eram 7,5 KB por página.
  // Sai o que a página comprovadamente não lê em idioma traduzido: `related` (o bloco
  // é gateado em `locale === LOCALE_PADRAO`) e `body_md` (a linha do `corpo` não cruza
  // idioma). `faq.answer` FICA, mesmo sendo a maior string: ela é a rede do `??` em
  // `traducao?.answer ?? faq.answer`. Hoje a CHECK `faq_i18n_publicavel` garante que
  // toda tradução publicada tem resposta, mas não quero a página em branco caso essa
  // constraint saia um dia. Isso já tira a maior parte dos 7,5 KB.
  const payload =
    locale === LOCALE_PADRAO ? data : { ...data, related: [], faq: { ...data.faq, body_md: null } };

  return { ...payload, precos, locale, traducao, idiomas, destinoLabel, destinoSlug };
}

/** Uma URL por pergunta publicada com slug (global e destination). */
/**
 * Uma URL por pergunta TRADUZIDA, em cada idioma publicado.
 *
 * Nasce vazio, igual ao do destino: sem linha publicada em `faq_i18n` com slug
 * próprio, o build não gera rota de idioma nenhuma.
 */
async function fetchLocalizedFaqPaths(): Promise<string[]> {
  const traducoes = await fetchTraducoesDeFaq().catch(() => []);
  return traducoes.map((t) =>
    caminhoLocalizado({ familia: "faq", slug: t.slug, locale: t.locale }),
  );
}

async function fetchAllFaqPaths(): Promise<string[]> {
  const { data } = await supabase
    .from("faq")
    .select("slug")
    .eq("is_published", true)
    .is("deleted_at", null)
    .not("slug", "is", null);
  return (data ?? []).map((f) => `/faq/${f.slug as string}`);
}

/**
 * Metodologia (/metodologia): a tabela de "quando cada tabela mudou" sai do
 * banco, pelo mesmo `destination_price_freshness` que carimba o preço no resto
 * do site. São duas datas por destino, e elas são coisas diferentes: a mudança
 * da tabela do parceiro e a última conferência do espelhamento, que roda de 3
 * em 3 horas. Falhou no build, a seção perde a tabela e mantém a explicação.
 */
async function metodologiaLoader(): Promise<MetodologiaData> {
  const { data, error } = await supabase.rpc("destination_price_freshness", {
    p_destination: undefined,
  });
  if (error || !data) return { frescor: [] };

  const { data: destinos } = await supabase
    .from("destination")
    .select("slug, short_name, name")
    .eq("is_published", true);
  const nomes = new Map((destinos ?? []).map((d) => [d.slug, d.short_name ?? d.name]));

  return {
    frescor: data
      // Destino sem nome publicado ficaria como slug cru na tela.
      .filter((f) => nomes.has(f.destination_slug))
      .map((f) => ({
        slug: f.destination_slug,
        nome: nomes.get(f.destination_slug) as string,
        mudouEm: f.price_updated_at,
        conferidaEm: f.price_verified_at,
      })),
  };
}

/**
 * Índice de preços (/precos): a matriz 1/7/15/30 dos destinos precificados sai
 * do motor numa chamada só (RPC destination_price_index), e o catálogo inteiro
 * de aeroportos publicados entra junto, com os lotes mapeados de cada um
 * (ADR-010) para a tabela não deixar aeroporto de fora. Os lotes vêm em série
 * por blocos pequenos: 24 RPCs simultâneas no build esbarram no statement
 * timeout do papel anon. O carimbo generatedAt é a data de "conferido em".
 */
async function precosLoader(): Promise<PrecosIndexData | null> {
  const [data, comPesquisa] = await Promise.all([
    fetchPriceIndex().catch(() => null),
    fetchDestinosComPrecoPesquisado().catch(() => []),
  ]);
  const { data: destinos } = await supabase
    .from("destination")
    .select("slug, public_slug, code, name, short_name, city, state")
    .eq("is_published", true)
    .eq("type", "airport")
    .order("sort_order");
  const aeroportos = (destinos ?? []) as AirportMeta[];
  if (!data && aeroportos.length === 0) return null;

  const prospects: Record<string, IndexProspect[]> = {};
  const LOTE = 6;
  for (let i = 0; i < aeroportos.length; i += LOTE) {
    await Promise.all(
      aeroportos.slice(i, i + LOTE).map(async (a) => {
        const cards = await fetchDestinationProspects(a.slug).catch(() => []);
        prospects[a.slug] = cards.map((p) => ({
          name: p.name,
          slug: p.slug,
          public_path: p.public_path,
          distance_km: p.distance_km,
        }));
      }),
    );
  }

  return {
    data: data ?? { days: [...INDEX_DURATIONS], destinations: [] },
    aeroportos,
    prospects,
    // Praça sem parceiro que ganhou página de preços pelo preço pesquisado.
    comPrecoPesquisado: comPesquisa
      .filter((d) => !(data?.destinations ?? []).some((x) => x.slug === d.slug))
      .map((d) => d.slug),
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Página de preços do destino (/estacionamentos/<destino>/precos). Busca o índice inteiro,
 * e não só o destino, porque o fim da página cruza com os preços dos demais.
 *
 * Desde 09/12/2026 a página existe também para praça sem parceiro, quando há lote mapeado
 * com preço pesquisado válido (ADR-010). Nessa praça o destino sai do catálogo com `units`
 * vazio, e o que a página mostra são os `lotes`.
 */
async function precosDestinoLoader({
  params,
}: LoaderFunctionArgs): Promise<PrecosDestinoData | null> {
  const [data, comPesquisa] = await Promise.all([
    fetchPriceIndex().catch(() => null),
    fetchDestinosComPrecoPesquisado().catch(() => []),
  ]);
  let destination = data?.destinations.find((d) => d.public_slug === params.destino) ?? null;
  if (!destination) {
    if (!params.destino || !comPesquisa.some((d) => d.public_slug === params.destino)) return null;
    const { data: row } = await supabase
      .from("destination")
      .select("slug, public_slug, code, name, short_name, type, city, state")
      .eq("public_slug", params.destino)
      .eq("is_published", true)
      .maybeSingle();
    if (!row) return null;
    destination = { ...row, units: [] };
  }
  const slugInterno = destination.slug;
  // Só os campos que a tabela usa viajam no HTML (a fonte, por exemplo, mora no precos.json).
  const lotes = comPesquisa.some((d) => d.slug === slugInterno)
    ? await fetchDestinationProspects(slugInterno)
        .then((ps) =>
          ps.map((p) => ({
            name: p.name,
            public_name: p.public_name,
            slug: p.slug,
            public_slug: p.public_slug,
            public_path: p.public_path,
            researched_daily_brl: p.researched_daily_brl,
            researched_weekly_brl: p.researched_weekly_brl,
            researched_biweekly_brl: p.researched_biweekly_brl,
            researched_monthly_brl: p.researched_monthly_brl,
            researched_at: p.researched_at,
          })),
        )
        .catch(() => [])
    : [];
  if (destination.units.length === 0 && lotes.length === 0) return null;

  // Cross-link: quem tem parceiro primeiro, depois as praças só com preço pesquisado.
  const others: PrecosDestinoData["others"] = [];
  const vistos = new Set<string>([slugInterno]);
  for (const d of [...(data?.destinations ?? []), ...comPesquisa]) {
    if (!d.public_slug || vistos.has(d.slug)) continue;
    vistos.add(d.slug);
    others.push({ slug: d.public_slug, name: d.name, short_name: d.short_name });
  }
  return {
    days: data?.days ?? [...INDEX_DURATIONS],
    destination,
    others,
    lotes,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Calculadora: o índice inteiro (responde na hora nas durações padrão) mais os
 * lotes mapeados de cada destino, que fecham a lista sem preço (ADR-010).
 */
async function calculadoraLoader(): Promise<CalculadoraData | null> {
  const data = await fetchPriceIndex().catch(() => null);
  if (!data || data.destinations.length === 0) return null;
  // O select cobre TODOS os destinos publicados, com ou sem parceiro precificado.
  const { data: catalogoRaw } = await supabase
    .from("destination")
    .select("slug, public_slug, name, short_name, state")
    .eq("is_published", true)
    .order("sort_order");
  const catalogo = (catalogoRaw ?? []) as CalculadoraData["catalogo"];
  // Lotes mapeados de cada destino, em blocos de 6 para não esbarrar no
  // statement timeout do papel anon durante o build.
  const prospects: CalculadoraData["prospects"] = {};
  const slugs = catalogo.map((c) => c.slug);
  for (let i = 0; i < slugs.length; i += 6) {
    const bloco = await Promise.all(
      slugs.slice(i, i + 6).map(async (s) => {
        const cards = await fetchDestinationProspects(s).catch(() => []);
        return [
          s,
          cards.map((p) => ({
            name: p.name,
            slug: p.slug,
            public_path: p.public_path,
            distance_km: p.distance_km,
          })),
        ] as const;
      }),
    );
    for (const [s, cards] of bloco) prospects[s] = cards;
  }
  return {
    data,
    catalogo,
    prospects,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Loader do índice do blog num idioma traduzido.
 *
 * O idioma vem do CAMINHO, como em toda rota de idioma: `/en/blog` e `/es/blog`
 * compartilham o mesmo `element`, e ler o idioma de `params` não daria, porque ele é
 * segmento fixo da rota, não parâmetro.
 *
 * A fatia da página sai daqui para o HTML do build já trazer os cards. Página fora do
 * intervalo devolve lista vazia, e a tela cai no estado vazio em vez de quebrar.
 */
async function blogIndiceIdiomaLoader({
  request,
}: LoaderFunctionArgs): Promise<BlogIndiceIdiomaData | null> {
  const { locale } = localeDoCaminho(new URL(request.url, SITE_URL_INTERNO).pathname);
  if (locale === LOCALE_PADRAO) return null;

  const page = paginaDoCaminhoDoBlog(new URL(request.url, SITE_URL_INTERNO).pathname);
  const todos = await fetchListaTraduzida(locale as LocaleTraduzido).catch(() => []);
  return {
    locale: locale as LocaleTraduzido,
    posts: pageSlice(todos, page),
    page,
    total: totalPages(todos.length),
  };
}

/** `/en/blog/page/3` devolve 3. Duplica a leitura do componente por ser outro contexto. */
function paginaDoCaminhoDoBlog(pathname: string): number {
  const seg = pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  const i = seg.indexOf("page");
  return i < 0 ? 1 : Math.max(1, Number(seg[i + 1]) || 1);
}

/**
 * Uma URL por fatia da paginação do índice traduzido.
 *
 * A página 1 é a própria rota do índice, então só as seguintes entram aqui, igual ao
 * índice português. Com menos de 13 posts traduzidos num idioma a lista sai vazia, e é
 * o comportamento certo: não existe página 2 para pré-renderizar.
 */
function blogIndiceIdiomaPaths(locale: LocaleTraduzido) {
  return async (): Promise<string[]> => {
    const todos = await fetchListaTraduzida(locale).catch(() => []);
    const total = totalPages(todos.length);
    const base = caminhoDoIndice("blog", locale);
    return Array.from({ length: Math.max(0, total - 1) }, (_, i) => `${base}/page/${i + 2}`);
  };
}

/**
 * Loader da home de um idioma traduzido.
 *
 * Três consultas, todas em lote: os destinos publicados, as traduções deles naquele
 * idioma e a prova social. Uma consulta por destino estouraria o statement timeout do
 * papel anônimo, que é a armadilha que já apareceu na página de destino.
 *
 * Destino sem tradução naquele idioma FICA FORA da grade, em vez de entrar com o
 * rótulo português: o card levaria o leitor para uma URL que não existe no idioma, e é
 * a mesma regra do `hreflang` e do `aplicaTraducao`.
 */
async function homeIdiomaLoader({ request }: LoaderFunctionArgs): Promise<HomeIdiomaData | null> {
  const { locale } = localeDoCaminho(new URL(request.url, SITE_URL_INTERNO).pathname);
  if (locale === LOCALE_PADRAO) return null;
  const idioma = locale as LocaleTraduzido;

  const [destinos, traducoes, clientes, postsDoIdioma] = await Promise.all([
    supabase
      .from("destination")
      .select("id, name, short_name, slug, public_slug, city, state, is_popular, sort_order")
      .eq("is_published", true)
      .order("sort_order")
      .then((r) => r.data ?? []),
    fetchDestinosTraduzidos().catch(() => []),
    supabase
      .from("app_setting")
      .select("value")
      .eq("key", "social_proof_customers")
      .maybeSingle()
      .then((r) => Number(r.data?.value)),
    supabase
      .from("blog_post_i18n")
      .select("locale")
      .eq("locale", idioma)
      .not("slug", "is", null)
      .not("title", "is", null)
      .not("body_md", "is", null)
      .limit(1)
      .then((r) => r.data ?? []),
  ]);

  const porDestino = new Map(
    traducoes.filter((t) => t.locale === idioma).map((t) => [t.destination_id, t]),
  );

  const grade = destinos.flatMap((d) => {
    const t = porDestino.get(d.id as string);
    const slug = t?.slug?.trim();
    if (!slug) return [];
    return [
      {
        id: d.id as string,
        rotulo: (t?.seo_label?.trim() || (d.short_name as string) || (d.name as string)) as string,
        slug,
        cidade: d.city as string,
        estado: (d.state as string | null) ?? null,
        popular: Boolean(d.is_popular),
      },
    ];
  });

  return {
    locale: idioma,
    destinos: grade,
    // Valor sujo ou zerado esconde o bloco, em vez de anunciar "+0 clientes".
    clientes: Number.isFinite(clientes) && clientes > 0 ? Math.floor(clientes) : 0,
    temBlog: postsDoIdioma.length > 0,
  };
}

/**
 * Uma URL por destino publicado que tem preço para mostrar: unidade de parceiro precificada
 * ou lote mapeado com preço pesquisado válido.
 */
async function fetchAllPrecosPaths(): Promise<string[]> {
  const [data, comPesquisa] = await Promise.all([
    fetchPriceIndex().catch(() => null),
    fetchDestinosComPrecoPesquisado().catch(() => []),
  ]);
  const slugs = new Set<string>();
  for (const d of [...(data?.destinations ?? []), ...comPesquisa]) {
    if (d.public_slug) slugs.add(d.public_slug);
  }
  return [...slugs].map((s) => caminhoPrecos(s));
}

// Índice de destinos: carrega os publicados no build (SSG) p/ o crawler ver os links.
async function destinosLoader() {
  const { data } = await supabase
    .from("destination")
    .select(
      "id, code, name, short_name, slug, public_slug, type, city, state, country, latitude, longitude, is_popular, sort_order",
    )
    .eq("is_published", true)
    .order("sort_order");
  return data ?? [];
}

export const routes: RouteRecord[] = [
  {
    element: <AppProviders />,
    // Trata "build velho" (deploy novo invalidou assets com hash) recarregando 1x,
    // em vez de estourar "Unexpected Application Error!" no loader SSG. Ver stale-build.ts.
    errorElement: <RootErrorBoundary />,
    children: [
      // Rotas públicas com ConsumerAppShell
      {
        element: <ConsumerAppShell />,
        children: [
          { path: "/", element: <HomePage /> },
          // A home de cada idioma. Não é a tradução da portuguesa: a de lá abre com a
          // busca e com os cards de unidade, e os dois levam a rotas que só existem em
          // português (`/search` e `/estacionamentos/<destino>/<lote>`). Ver o cabeçalho
          // de `home-idioma.tsx`.
          ...LOCALES_TRADUZIDOS.map((locale) => ({
            path: caminhoDaHome(locale),
            element: <HomeIdiomaPage />,
            loader: homeIdiomaLoader,
          })),
          { path: "/search", element: <SearchResultsPage /> },
          { path: "/faq", element: <FaqPage />, loader: faqIndexLoader },
          ...LOCALES_TRADUZIDOS.map((locale) => ({
            path: `/${locale}/${SEGMENTO.faq[locale]}`,
            element: <FaqPage />,
            loader: faqIndexLoader,
          })),
          {
            path: "/faq/:slug",
            element: <FaqPerguntaPage />,
            loader: faqPerguntaLoader,
            getStaticPaths: fetchAllFaqPaths,
          },
          ...LOCALES_TRADUZIDOS.map((locale) => ({
            path: `/${locale}/${SEGMENTO.faq[locale]}/:slug`,
            element: <FaqPerguntaPage />,
            loader: faqPerguntaLoader,
            getStaticPaths: async () =>
              (await fetchLocalizedFaqPaths()).filter((p) => p.startsWith(`/${locale}/`)),
          })),
          { path: "/sobre", element: <SobrePage /> },
          { path: "/termos", element: <TermosPage /> },
          { path: "/privacidade", element: <PrivacidadePage /> },
          { path: "/contato", element: <ContatoPage /> },
          { path: "/ajuda", element: <AjudaPage /> },
          { path: "/cancelamento", element: <CancelamentoPage /> },
          {
            // Segurança e seguro: objeção nº 1 depois do preço, e o tema em que os dois
            // concorrentes tinham página própria e a Movepark não (auditoria de 24/09/2026).
            path: "/estacionamento-de-aeroporto-e-seguro",
            element: <SegurancaPage />,
          },
          // Descadastro de marketing pelo link do e-mail. Público e sem login de propósito.
          { path: "/descadastro", element: <DescadastroPage /> },
          { path: "/como-funciona", element: <ComoFuncionaPage /> },
          { path: "/descontos", element: <DescontosPublicoPage /> },
          { path: "/metodologia", element: <MetodologiaPage />, loader: metodologiaLoader },
          { path: "/grupo", element: <GrupoPage /> },
          { path: "/docs", element: <DocsPage /> },
          { path: "/seja-parceiro", element: <SejaParceiroPage /> },
          { path: "/selo", element: <SeloPage /> },
          { path: "/motor-preview", element: <MotorPreviewPage /> },
          { path: "/blog", element: <BlogListingPage />, loader: blogListingLoader("index") },
          {
            path: "/blog/page/:page",
            element: <BlogListingPage />,
            loader: blogListingLoader("index"),
            shouldRevalidate: naoRevalidar,
            getStaticPaths: blogListingPaths("index", false),
          },
          {
            path: "/blog/categoria/:slug",
            element: <BlogListingPage />,
            loader: blogListingLoader("categoria"),
            shouldRevalidate: naoRevalidar,
            getStaticPaths: blogListingPaths("categoria", false),
          },
          {
            path: "/blog/categoria/:slug/page/:page",
            element: <BlogListingPage />,
            loader: blogListingLoader("categoria"),
            shouldRevalidate: naoRevalidar,
            getStaticPaths: blogListingPaths("categoria", true),
          },
          {
            path: "/blog/tag/:slug",
            element: <BlogListingPage />,
            loader: blogListingLoader("tag"),
            shouldRevalidate: naoRevalidar,
            getStaticPaths: blogListingPaths("tag", false),
          },
          {
            path: "/blog/tag/:slug/page/:page",
            element: <BlogListingPage />,
            loader: blogListingLoader("tag"),
            shouldRevalidate: naoRevalidar,
            getStaticPaths: blogListingPaths("tag", true),
          },
          {
            path: "/blog/autor/:slug",
            element: <BlogListingPage />,
            loader: blogListingLoader("autor"),
            shouldRevalidate: naoRevalidar,
            getStaticPaths: blogListingPaths("autor", false),
          },
          {
            path: "/blog/autor/:slug/page/:page",
            element: <BlogListingPage />,
            loader: blogListingLoader("autor"),
            shouldRevalidate: naoRevalidar,
            getStaticPaths: blogListingPaths("autor", true),
          },
          {
            path: "/blog/aeroporto/:slug",
            element: <BlogListingPage />,
            loader: blogListingLoader("aeroporto"),
            shouldRevalidate: naoRevalidar,
            getStaticPaths: blogListingPaths("aeroporto", false),
          },
          {
            path: "/blog/aeroporto/:slug/page/:page",
            element: <BlogListingPage />,
            loader: blogListingLoader("aeroporto"),
            shouldRevalidate: naoRevalidar,
            getStaticPaths: blogListingPaths("aeroporto", true),
          },
          {
            path: "/blog/:slug",
            element: <BlogPostPage />,
            loader: blogPostLoader,
            getStaticPaths: fetchAllBlogPaths,
          },
          ...LOCALES_TRADUZIDOS.map((locale) => ({
            path: `/${locale}/${SEGMENTO.blog[locale]}/:slug`,
            element: <BlogPostPage />,
            loader: blogPostLoader,
            getStaticPaths: async () =>
              (await fetchLocalizedBlogPaths()).filter((p) => p.startsWith(`/${locale}/`)),
          })),
          // O índice do blog em cada idioma. Vem DEPOIS da rota do post de propósito:
          // `page` é segmento fixo e o React Router o resolve antes de `:slug`, mas a
          // ordem deixa explícito que `/en/blog/page/2` é paginação, e não um post
          // chamado "page". Sem estas rotas o post traduzido não tinha índice para onde
          // voltar, e `/en/blog` respondia 404.
          ...LOCALES_TRADUZIDOS.map((locale) => ({
            path: `/${locale}/${SEGMENTO.blog[locale]}`,
            element: <BlogIndiceIdiomaPage />,
            loader: blogIndiceIdiomaLoader,
          })),
          ...LOCALES_TRADUZIDOS.map((locale) => ({
            path: `/${locale}/${SEGMENTO.blog[locale]}/page/:page`,
            element: <BlogIndiceIdiomaPage />,
            loader: blogIndiceIdiomaLoader,
            shouldRevalidate: naoRevalidar,
            getStaticPaths: blogIndiceIdiomaPaths(locale),
          })),
          { path: "/precos", element: <PrecosPage />, loader: precosLoader },
          {
            path: "/calculadora-estacionamento-aeroporto",
            element: <CalculadoraPage />,
            loader: calculadoraLoader,
          },
          {
            // O comparador de app foi centralizado na calculadora (15/08/2026);
            // a URL antiga chegou a ir ao ar e redireciona para não virar 404.
            path: "/uber-ou-estacionamento-aeroporto",
            element: <Navigate to="/calculadora-estacionamento-aeroporto?modo=app" replace />,
          },
          // Uma pasta para o catálogo inteiro. `precos` e `mais-barato` são segmentos
          // estáticos e o React Router os resolve antes de `:lote`, que é por isso que os
          // dois são reservados no banco (nenhum lote pode se chamar assim).
          { path: "/estacionamentos", element: <DestinosPage />, loader: destinosLoader },
          {
            path: "/estacionamentos/:destino",
            element: <DestinoPage />,
            loader: destinoLoader,
            getStaticPaths: fetchAllDestinationPaths,
          },
          ...LOCALES_TRADUZIDOS.map((locale) => ({
            // A mesma página, no caminho daquele idioma. O segmento é traduzido
            // (`/en/airport-parking/`), e não só prefixado, porque a palavra do
            // caminho é a que se busca naquele idioma.
            path: `/${locale}/${SEGMENTO_DESTINO[locale]}/:destino`,
            element: <DestinoPage />,
            loader: destinoLoader,
            getStaticPaths: async () =>
              (await fetchLocalizedDestinationPaths()).filter((p) => p.startsWith(`/${locale}/`)),
          })),
          {
            path: "/estacionamentos/:destino/precos",
            element: <PrecosDestinoPage />,
            loader: precosDestinoLoader,
            getStaticPaths: fetchAllPrecosPaths,
          },
          {
            path: "/estacionamentos/:destino/mais-barato",
            element: <EstacionamentoMaisBaratoPage />,
            loader: maisBaratoLoader,
            getStaticPaths: fetchAllMaisBaratoPaths,
          },
          ...LOCALES_DA_FICHA.map((locale) => ({
            // A ficha de unidade no idioma (Q-024). Página própria, escrita a partir do dado.
            path: `/${locale}/${SEGMENTO_DESTINO[locale]}/:destino/:lote`,
            element: <FichaIdiomaPage />,
            loader: fichaIdiomaLoader,
            getStaticPaths: async () =>
              (await fetchLocalizedFichaPaths()).filter((p) => p.startsWith(`/${locale}/`)),
          })),
          {
            path: "/estacionamentos/:destino/:lote",
            element: <FichaEstacionamento />,
            loader: fichaLoader,
            getStaticPaths: fetchAllFichaPaths,
          },
          {
            element: <RequireRole roles={["customer"]} />,
            children: [
              { path: "/bookings", element: <BookingsListPage /> },
              { path: "/bookings/:code", element: <BookingDetailPage /> },
            ],
          },
          // 404 de verdade, nas duas metades. `/404` existe como página para o build emitir
          // `dist/404.html`, que é o corpo que o worker serve com status 404; o catch-all
          // renderiza o MESMO componente na navegação interna. As duas moram aqui dentro, e
          // não fora do shell, porque precisam render a árvore idêntica: se o HTML servido
          // vier com header e a árvore hidratada não, o React reclama de mismatch.
          // Ver docs/specs/borda-cloudflare.md.
          { path: "/404", element: <NotFoundPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },

      // Checkout com shell minimalista (sem footer, sem nav, sem search)
      {
        element: <CheckoutShell />,
        children: [{ path: "/checkout/:code", element: <CheckoutPage /> }],
      },

      // Auth universal e passwordless (clientes + backoffice)
      { path: "/login", element: <LoginPage /> },
      { path: "/auth/callback", element: <AuthCallbackPage /> },
      // Link de acesso ao Recebimento: entra logado como dono da empresa (segredo no caminho)
      { path: "/acesso/:token", element: <AcessoPage /> },
      // Rotas legadas → /login (preservam ?next=)
      { path: "/entrar", element: <RedirectToLogin /> },
      { path: "/signup", element: <RedirectToLogin /> },

      // Validação de voucher / check-in por QR (público, conteúdo por papel)
      { path: "/voucher/validate", element: <VoucherValidatePage /> },

      { path: "/design-system", element: <DesignSystemPage /> },

      // Área de conta (customer-only)
      {
        element: <RequireRole roles={["customer"]} />,
        children: [
          { path: "/account/complete-profile", element: <CompleteProfilePage /> },
          {
            path: "/account",
            element: <AccountAppShell />,
            children: [
              { index: true, element: <AccountIndexPage /> },
              { path: "reservas", element: <AccountReservasPage /> },
              { path: "reservas/:code", element: <AccountReservaDetailPage /> },
              { path: "clube", element: <AccountClubePage /> },
              { path: "descontos", element: <AccountDescontosPage /> },
              { path: "indicar", element: <AccountIndicarPage /> },
              { path: "profile", element: <AccountProfilePage /> },
              { path: "vehicles", element: <AccountVehiclesPage /> },
              { path: "addresses", element: <AccountAddressesPage /> },
              { path: "cards", element: <AccountCardsPage /> },
              { path: "saved", element: <AccountSavedPage /> },
              { path: "preferences", element: <AccountPreferencesPage /> },
              { path: "security", element: <AccountSecurityPage /> },
            ],
          },
        ],
      },

      // Vendedor da prospecção (11/12/2026): papel de cliente com escopo de plataforma
      // prospects:read. Fica fora do grupo hub_admin e do ManagerLayout de propósito: o menu do
      // Manager busca reservas e financeiro, que o vendedor não pode ver.
      {
        element: <RequirePlatformScope scope="prospects:read" />,
        children: [{ path: "/manager/vendas", element: <ManagerSales /> }],
      },

      // Manager (hub_admin)
      {
        element: <RequireRole roles={["hub_admin"]} />,
        children: [
          {
            path: "/manager",
            element: <ManagerLayout />,
            children: [
              { index: true, element: <ManagerDashboard /> },
              { path: "bookings", element: <ManagerBookings /> },
              // Tela da reserva (18/09/2026): substitui o popup, com os valores destrinchados.
              { path: "bookings/:code", element: <ManagerBookingDetail /> },
              // Reserva do site white-label, no mesmo layout (reservas unificadas, fase 3).
              { path: "bookings/site/:id", element: <ManagerWlBookingDetail /> },
              { path: "companies", element: <ManagerCompanies /> },
              { path: "partners", element: <ManagerPartners /> },
              { path: "destinations", element: <ManagerDestinations /> },
              { path: "lotes-mapeados", element: <ManagerLotesMapeados /> },
              { path: "pesquisa-de-preco", element: <ManagerPesquisaDePreco /> },
              { path: "conversas", element: <ManagerConversas /> },
              { path: "auditoria-enderecos", element: <ManagerAuditoriaEnderecos /> },
              // Eventos do SES: devolução, reclamação e entrega por destinatário (19/11/2026).
              { path: "emails", element: <ManagerEmails /> },
              { path: "white-label", element: <ManagerWhiteLabel /> },
              { path: "blog", element: <ManagerBlog /> },
              // Fila de publicação do Instagram (E3.6).
              { path: "social", element: <ManagerSocial /> },
              { path: "api-interna", element: <ManagerApiInterna /> },
              { path: "companies/:id/locations", element: <ManagerLocations /> },
              {
                path: "companies/:companyId/locations/:locationId/parking-types",
                element: <ParkingTypesPage />,
              },
              // Conta do parceiro (E0.3.7): extrato estilo conta bancária, com saque e estorno.
              { path: "companies/:companyId/conta", element: <ManagerCompanyAccount /> },
              // Reservas não concluídas que ainda dá para recuperar (12/11/2026).
              { path: "companies/:companyId/recovery", element: <ManagerCompanyRecovery /> },
              { path: "users", element: <ManagerUsers /> },
              { path: "finance/billing", element: <ManagerFinanceBilling /> },
              { path: "finance/commissions", element: <ManagerFinanceCommissions /> },
              { path: "finance/payouts", element: <ManagerFinancePayouts /> },
              { path: "finance/recipients", element: <ManagerFinanceRecipients /> },
              { path: "attribution", element: <ManagerAttribution /> },
              { path: "marketing", element: <ManagerMarketing /> },
              { path: "marketing/leads", element: <ManagerMarketingLeads /> },
              { path: "marketing/segmentos", element: <ManagerMarketingSegments /> },
              { path: "marketing/campanhas", element: <ManagerMarketingCampaigns /> },
              { path: "marketing/campanhas/:id", element: <ManagerMarketingCampaign /> },
              { path: "marketing/modelos", element: <ManagerMarketingModelos /> },
              { path: "marketing/whatsapp", element: <ManagerMarketingWhatsapp /> },
              { path: "marketing/cupons", element: <ManagerMarketingCupons /> },
              { path: "marketing/assistente", element: <ManagerMarketingAssistente /> },
              { path: "marketing/assistente/:conversa", element: <ManagerMarketingAssistente /> },
              { path: "reviews", element: <ManagerReviews /> },
              { path: "destaques", element: <ManagerDestaques /> },
              { path: "faq", element: <ManagerFaq /> },
              { path: "faq/categorias", element: <ManagerFaqCategorias /> },
              { path: "tarifas", element: <ManagerTarifas /> },
              { path: "settings", element: <ManagerSettings /> },
              // Ferramenta de time: a Mia de teste como página (era bolinha flutuante).
              { path: "mia", element: <ManagerMia /> },
              // Mia para operadores: conversas, perguntas sem resposta e a base que ela consulta.
              { path: "mia-operadores", element: <ManagerMiaOperadores /> },
              { path: "legal", element: <ManagerLegal /> },
            ],
          },
        ],
      },

      // Operator (company_operator)
      {
        element: <RequireRole roles={["company_operator"]} />,
        children: [
          {
            path: "/operator",
            element: <OperatorLayout />,
            children: [
              // Sem escopo: visíveis a todos os papéis (a ação na página é gateada por RLS/RPC).
              { index: true, element: <OperatorDashboard /> },
              { path: "bookings", element: <OperatorBookings /> },
              // A mesma tela da reserva do Manager, no lugar da ficha lateral (18/09/2026).
              { path: "bookings/:code", element: <OperatorBookingDetail /> },
              { path: "bookings/site/:id", element: <OperatorWlBookingDetail /> },
              { path: "locations", element: <OperatorLocations /> },
              { path: "locations/:locationId/editar", element: <OperatorLocationEdit /> },
              {
                path: "locations/:locationId/parking-types",
                element: <ParkingTypesPage />,
              },
              { path: "faq", element: <OperatorFaq /> },
              { path: "reports", element: <OperatorReports /> },
              { path: "settings", element: <OperatorSettings /> },
              // Gateadas por escopo (ADR-005) — espelham o filtro da sidebar e o gate do servidor.
              {
                element: <RequireScope scope="occupancy:read" />,
                children: [{ path: "occupancy", element: <OperatorOccupancy /> }],
              },
              // Contato de quem não comprou (LGPD): só Dono e Gerente (12/11/2026).
              {
                element: <RequireScope scope="bookings:recovery" />,
                children: [{ path: "recovery", element: <OperatorRecovery /> }],
              },
              {
                element: <RequireScope scope="addons:write" />,
                children: [{ path: "addons", element: <OperatorAddons /> }],
              },
              {
                element: <RequireScope scope="pricing:write" />,
                children: [{ path: "pricing", element: <OperatorPricing /> }],
              },
              {
                element: <RequireScope scope="coupons:write" />,
                children: [{ path: "coupons", element: <OperatorCoupons /> }],
              },
              {
                element: <RequireScope scope="reviews:read" />,
                children: [{ path: "reviews", element: <OperatorReviews /> }],
              },
              {
                element: <RequireScope scope="team:read" />,
                children: [{ path: "users", element: <OperatorUsers /> }],
              },
              {
                element: <RequireScope scope="finance:read" />,
                children: [{ path: "finance", element: <OperatorFinance /> }],
              },
              {
                element: <RequireScope scope="api-keys:write" />,
                children: [{ path: "api-keys", element: <OperatorApiKeys /> }],
              },
            ],
          },
        ],
      },

      // Onboarding do parceiro (Stage 2) — full-page, fora do shell do operador
      {
        element: <RequireRole roles={["company_operator"]} />,
        children: [
          { path: "/onboarding", element: <OnboardingPage /> },
          // Preview travado da unidade (E1.9) — dono vê a unidade via RLS da própria empresa,
          // independente de is_active/status (sem exigir foto/KYC). Ver preview-listing.md §6.4.
          { path: "/operator/preview/:locationId", element: <UnitPreviewPage /> },
          { path: "/operator/recebimento", element: <OperatorRecebimento /> },
        ],
      },
    ],
  },
];
