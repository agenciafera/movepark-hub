import * as React from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { CaretRight, Info, ShieldCheck, X } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { DateRangePicker } from "@/features/search/DateRangePicker";
import { useAuth } from "@/auth/context";
import { WhatsappMark } from "@/components/shared/SocialMarks";
import { useZonaDeCta } from "@/features/support/zonaDeCta";
import { linkDoWhatsappDoSite, mensagemDoCard } from "@/features/support/whatsappDoSite";
import { formatBRL, formatDuration } from "@/lib/format";
import { originFromSrc } from "@/lib/bookingOrigin";
import { trackEcommerce } from "@/lib/analytics";
import { listingEcommerce, partnerFromListing } from "@/lib/analytics-ecommerce";
import { bookingAttributionPayload } from "@/lib/utm";
import { gaIdsPayload } from "@/lib/ga-cookie";
import {
  parseCouponParam,
  getStoredCoupon,
  storeCoupon,
  clearStoredCoupon,
} from "@/lib/coupon";
import {
  storeBookingIntent,
  getBookingIntent,
  clearBookingIntent,
  isAutoSubmitReady,
} from "@/lib/bookingIntent";
import {
  useSimulatePrice,
  useAvailability,
  useDebounced,
  useCreateBooking,
  useValidateCoupon,
  type ListingDetail,
} from "./api";
import { availabilityUi, isSoldOut } from "./availability.logic";
import { SaidaDoEsgotado } from "./SaidaDoEsgotado";
import { useUnitFares } from "@/features/fares/api";
import { fareReais, type FareOption as CatalogFare } from "@/lib/fares";
import { DEFAULT_CATALOG, UI_TIER_OF, farePresentation, sortCatalog } from "./fareMatrix.logic";
import { PriceTableDialog } from "./PriceTableDialog";
import { getLocationCapabilities } from "./capabilities";
import { withSearchDates } from "./externalCheckout";
import { hostDoCheckoutExterno } from "./fichaConteudo.logic";
import { recordExitClick } from "./exitClick";
import { FareComparisonDialog } from "./FareComparisonDialog";
import { couponDiscountLabel, couponErrorMessage, type CouponPreview } from "./coupon.logic";
import {
  bookingTotal,
  type ReservationSummary,
  perDayPrice,
  counterSavings,
  aPartirDe,
  showcaseFromPrice,
  loginGatePath,
} from "./reservation.logic";
import { cn } from "@/lib/utils";

type Props = {
  listing: ListingDetail;
  initialFrom: Date | null;
  initialTo: Date | null;
  /**
   * Faixa de diária do motor de preço, vinda do loader. É o "a partir de" quando a estadia
   * escolhida não tem total. Sem ela o card cai em `base_price`, que é 0 nas espelhadas.
   */
  showcase?: import("./reservation.logic").PriceShowcase | null;
  /** Publica o resumo vivo (total/datas/cancelamento) pro CTA fixo do mobile. */
  onSummaryChange?: (summary: ReservationSummary) => void;
  /**
   * Abre o calendário deste card por fora: cada mudança do número abre. É como a barra fixa do
   * celular aciona o "Ver outras datas" no card do mobile.
   */
  openDatesSignal?: number;
  /**
   * Quem chegou pela origem do parceiro não ganha saída para outro estacionamento
   * (`useFichaSemNavegacao`): o aviso de esgotado fica só com "Ver outras datas".
   */
  semNavegacao?: boolean;
};

type FareTier = "basic" | "flex" | "superflex";

type FareOption = {
  id: FareTier;
  label: string;
  surcharge: number;
  tagline: string;
  tooltip: string[];
  badgeText: string;
  cancellationLine: string;
};

/**
 * As tarifas do card, montadas a partir do CATÁLOGO (`get_unit_fares`): preço, on/off, janela de
 * cancelamento e benefícios. Até o catálogo responder vale o padrão (`DEFAULT_CATALOG`). Antes a
 * matriz era escrita aqui e ignorava Manager › Tarifas.
 */
function fareOptionsFromCatalog(catalog: CatalogFare[]): FareOption[] {
  const cat = sortCatalog(catalog.length ? catalog : DEFAULT_CATALOG);
  return cat.map((f, i) => {
    const surcharge = fareReais(f.price_cents);
    return {
      id: UI_TIER_OF[f.tier],
      label: f.label,
      surcharge,
      tagline: surcharge === 0 ? "Grátis" : `+ ${formatBRL(surcharge)}`,
      ...farePresentation(f, cat[i - 1] ?? null),
    };
  });
}
const FARE_OPTIONS: FareOption[] = fareOptionsFromCatalog(DEFAULT_CATALOG);

function daysBetween(a: Date | null, b: Date | null): number {
  if (!a || !b || b <= a) return 0;
  const ms = b.getTime() - a.getTime();
  return Math.max(1, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}

export function ReservationCard({
  listing,
  initialFrom,
  initialTo,
  showcase,
  onSummaryChange,
  openDatesSignal,
  semNavegacao = false,
}: Props) {
  // ADR-009. O que NÃO some na unidade externa: datas, preço e a tabela por duração. O preço
  // continua sendo informação da unidade (espelhado da tabela do parceiro, E0.13), e é o que
  // faz a pessoa decidir. O que some é o que a Movepark não cumpre: tarifa, cupom, extras e o
  // próprio checkout.
  const caps = getLocationCapabilities(listing.location);
  const hostExterno = hostDoCheckoutExterno(listing.external_checkout_url);
  // Extraído para a dep do efeito do resumo ficar explícita: `caps` é objeto novo a cada
  // render, e listar ele inteiro reexecutaria o efeito à toa.
  const promisesCancellation = caps.cancellation;
  const navigate = useNavigate();
  const location = useLocation();
  const { session, effectiveRole, isLoading: authLoading } = useAuth();
  const createBooking = useCreateBooking();

  // Retomada pós-login: uma intenção pendente (datas/tarifa/cupom/etc.) hidrata o card e
  // auto-avança pro checkout assim que a sessão e a disponibilidade ficam prontas.
  const [resumePending, setResumePending] = React.useState(false);
  const hydratedRef = React.useRef(false);
  const autoSubmittedRef = React.useRef(false);

  // A região do CTA é zona que a bolinha do WhatsApp não cobre (ver zonaDeCta.ts).
  const ctaRef = React.useRef<HTMLDivElement>(null);
  useZonaDeCta(ctaRef);

  const [openTooltip, setOpenTooltip] = React.useState<FareTier | null>(null);
  const [from, setFrom] = React.useState<Date | null>(initialFrom);
  const [to, setTo] = React.useState<Date | null>(initialTo);
  const [priceTableOpen, setPriceTableOpen] = React.useState<boolean>(false);
  const [fareComparisonOpen, setFareComparisonOpen] = React.useState<boolean>(false);
  const [selectedFare, setSelectedFare] = React.useState<FareTier>("flex");

  const validateCoupon = useValidateCoupon();
  // Cupom de campanha: da query string (?cupom=/?coupon=) ou guardado na sessão (sobrevive ao
  // round-trip de login). O `couponCode` é o código pretendido; o effect re-valida (o desconto
  // depende dos dias) e produz o `applied`. Sem gate de login (validação anônima server-side).
  const initialCoupon = parseCouponParam(location.search) ?? getStoredCoupon() ?? "";
  const [couponCode, setCouponCode] = React.useState<string | null>(initialCoupon || null);
  const [applied, setApplied] = React.useState<CouponPreview | null>(null);
  const [couponMsg, setCouponMsg] = React.useState<string | null>(null);


  // Tarifas com preço/on-off REAIS da unidade (E2.8-f); cai nos defaults se o catálogo não carregar.
  const unitFaresQuery = useUnitFares(listing.id);
  const catalog = React.useMemo(() => sortCatalog(unitFaresQuery.data?.length ? unitFaresQuery.data : DEFAULT_CATALOG), [unitFaresQuery.data]);
  const pricedFares: FareOption[] = React.useMemo(() => fareOptionsFromCatalog(catalog), [catalog]);

  const days = daysBetween(from, to);
  const debouncedDays = useDebounced(days, 300);
  const debouncedFrom = useDebounced(from, 300);
  const debouncedTo = useDebounced(to, 300);

  const sim = useSimulatePrice({
    companySlug: listing.company.slug,
    locationSlug: listing.location.slug,
    parkingTypeCode: listing.parking_type.code,
    days: debouncedDays,
  });

  const avail = useAvailability({
    companySlug: listing.company.slug,
    locationSlug: listing.location.slug,
    parkingTypeCode: listing.parking_type.code,
    from: debouncedFrom,
    to: debouncedTo,
  });
  const availUi = availabilityUi(avail.data);
  // Esgotado só vale com período escolhido: é ele que as alternativas e a barra fixa usam.
  const soldOut = !!from && !!to && days > 0 && isSoldOut(avail.data);

  // "Ver outras datas": abre o calendário (popover no desktop, folha no celular). O sinal soma
  // o clique daqui com o que vem de fora (barra fixa do celular).
  const datasRef = React.useRef<HTMLDivElement>(null);
  const [sinalDeDatas, setSinalDeDatas] = React.useState(0);
  function verOutrasDatas() {
    // O popover ancora nos campos: se eles estão fora da tela, o calendário abriria fora também.
    datasRef.current?.scrollIntoView?.({ block: "nearest" });
    setSinalDeDatas((n) => n + 1);
  }

  const pricingStale = sim.isFetching && (from !== debouncedFrom || to !== debouncedTo);

  const canReserve =
    !!from && !!to && days > 0 && sim.data?.price != null && !sim.isFetching && availUi.canReserve;

  // Re-valida o cupom pretendido sempre que ele ou as datas mudarem (o desconto depende dos dias).
  // Cobre: aplicar manual, auto-aplicar da URL/sessão, e recalcular ao trocar as datas.
  React.useEffect(() => {
    if (!couponCode || !from || !to || days <= 0) {
      setApplied(null);
      setCouponMsg(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const preview = await validateCoupon.mutateAsync({
          code: couponCode,
          location_parking_type_id: listing.id,
          check_in_at: from.toISOString(),
          check_out_at: to.toISOString(),
        });
        if (cancelled) return;
        if (preview.valid) {
          setApplied(preview);
          setCouponMsg(null);
          storeCoupon(couponCode); // sobrevive ao round-trip de login
        } else {
          setApplied(null);
          setCouponMsg(couponErrorMessage(preview.error_code));
        }
      } catch (err) {
        if (cancelled) return;
        setApplied(null);
        setCouponMsg(err instanceof Error ? err.message : "Não foi possível validar o cupom");
      }
    })();
    return () => {
      cancelled = true;
    };
    // validateCoupon é uma mutation estável; re-validar só quando código/datas/unidade mudam.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [couponCode, from, to, listing.id]);

  // Se a Tarifa selecionada não existe nesta unidade, cai pra "popular" (flex) ou a primeira válida.
  React.useEffect(() => {
    if (pricedFares.length > 0 && !pricedFares.some((f) => f.id === selectedFare)) {
      setSelectedFare(pricedFares.some((f) => f.id === "flex") ? "flex" : pricedFares[0].id);
    }
  }, [pricedFares, selectedFare]);

  function clearCoupon() {
    setApplied(null);
    setCouponCode(null);
    setCouponMsg(null);
    clearStoredCoupon();
  }

  async function handleReserve() {
    if (!from || !to) return;
    // Só cliente reserva. Quem não está logado, e quem está numa conta que não reserva
    // (operador, hub_admin), vai pro login em vez de levar um toast sem saída. A intenção
    // completa é guardada antes, pra retomar de onde parou: datas, tarifa, passageiros e
    // cupom vivem só em estado local e se perderiam no round-trip.
    const gate = loginGatePath({
      hasSession: !!session,
      role: effectiveRole,
      pathname: location.pathname,
      search: location.search,
      from,
      to,
    });
    if (gate) {
      storeBookingIntent({
        listingId: listing.id,
        returnTo: location.pathname,
        from: from.toISOString(),
        to: to.toISOString(),
        fare: effectiveFare,
        addOnIds: [],
        coupon: applied?.code ?? couponCode ?? null,
      });
      navigate(gate);
      return;
    }
    try {
      const result = await createBooking.mutateAsync({
        location_parking_type_id: listing.id,
        check_in_at: from.toISOString(),
        check_out_at: to.toISOString(),
        coupon_code: applied?.code ?? null,
        // Tarifa escolhida (E2.8): o id "basic" da UI mapeia pro enum "basica" do banco.
        fare_tier: effectiveFare === "basic" ? "basica" : effectiveFare,
        origin: originFromSrc(new URLSearchParams(location.search).get("src")),
        // UTM + prova da origem: a comissão da venda depende de onde o cliente veio (E0.3.12).
        ...bookingAttributionPayload(),
        // Ids do GA4: o `purchase` que o webhook manda pelo servidor cai na sessão desta compra.
        ...gaIdsPayload(),
      });
      // GA4 `add_to_cart`: a vaga virou reserva pendente (o "carrinho" do Hub é a reserva).
      trackEcommerce(
        "add_to_cart",
        listingEcommerce(
          listing,
          {
            total: result.total_amount,
            days: result.days,
            fareTier: effectiveFare,
            fareSurcharge,
            fareLabel: fareOption.label,
          },
          applied?.code ?? null,
        ),
        { user_id: session?.userId, partner: partnerFromListing(listing) },
      );
      navigate(`/checkout/${result.code}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao criar reserva");
    }
  }

  const parkingPrice = sim.data?.price ?? 0;
  const discount = applied?.discount ?? 0;
  // Sem adicionais nesta tela: eles são escolhidos no passo próprio do checkout,
  // que recalcula o total no servidor. Aqui o preço é vaga + tarifa − desconto.
  const parkingBase = bookingTotal(parkingPrice, discount, 0);

  // Unidade que não vende Tarifa opera na Básica, que é a grátis, e o seletor nem aparece:
  // o preço fica limpo. Fixar a TARIFA aqui, em vez de zerar o acréscimo em cada consumidor,
  // é o que impede a próxima tela que ler a tarifa de voltar a somar Flex numa unidade onde
  // a Movepark não vende Tarifa nenhuma.
  const effectiveFare: FareTier = caps.fares ? selectedFare : "basic";
  const fareOption =
    pricedFares.find((f) => f.id === effectiveFare) ??
    // Sem Básica no catálogo da unidade, a externa cai na primeira sem acréscimo antes de
    // cair na primeira da lista, que pode custar.
    (caps.fares ? undefined : pricedFares.find((f) => f.surcharge === 0)) ??
    pricedFares[0] ??
    (caps.fares ? FARE_OPTIONS[1] : FARE_OPTIONS[0]);
  const fareSurcharge = canReserve ? fareOption.surcharge : 0;
  const displayTotal = parkingBase + fareSurcharge;
  const economia = counterSavings(sim.data?.old_price, displayTotal);
  // Preço de vitrine para quando a estadia escolhida não tem total: sem datas, esgotada, ou
  // abaixo do mínimo do parceiro.
  //
  // O motor manda, e `base_price` é a reserva: ele é 0 na unidade espelhada, porque a tabela
  // vem do parceiro e esse campo do catálogo nunca foi preenchido. O número é a estadia mais
  // curta que a unidade vende (`aPartirDe`), e não a menor diária da tabela, que é a de quem
  // fica 30 dias e não pode sair como "a partir de" sem a duração ao lado (Conteúdo 40).
  const entrada =
    aPartirDe(showcase) ??
    (() => {
      const base = showcaseFromPrice(listing.company_parking_type.base_price);
      return base != null ? { days: 1, total: base, daily: base } : null;
    })();
  const fromPrice = entrada?.daily ?? null;

  const hasFareOrAddOns = canReserve && (fareSurcharge > 0 || !!applied);

  // Publica o resumo vivo pro CTA fixo do mobile (total real da reserva, estilo Airbnb).
  // Ref pro callback pra não depender da identidade dele (o pai pode passar inline).
  const onSummaryChangeRef = React.useRef(onSummaryChange);
  onSummaryChangeRef.current = onSummaryChange;
  React.useEffect(() => {
    onSummaryChangeRef.current?.({
      canReserve,
      total: canReserve ? displayTotal : listing.company_parking_type.base_price,
      days,
      from,
      to,
      cancellationLine: promisesCancellation ? fareOption.badgeText : null,
      soldOut,
    });
  }, [
    canReserve,
    soldOut,
    displayTotal,
    days,
    from,
    to,
    fareOption.badgeText,
    promisesCancellation,
    listing.company_parking_type.base_price,
  ]);

  // Hidrata o card a partir de uma intenção pendente (volta do login), uma vez, no lote certo.
  React.useEffect(() => {
    if (hydratedRef.current) return;
    const intent = getBookingIntent();
    if (!intent || intent.listingId !== listing.id) return;
    hydratedRef.current = true;
    clearBookingIntent(); // consumida, evita re-hidratar num reload manual
    const f = new Date(intent.from);
    const t = new Date(intent.to);
    if (!Number.isNaN(f.getTime())) setFrom(f);
    if (!Number.isNaN(t.getTime())) setTo(t);
    if (intent.fare === "basic" || intent.fare === "flex" || intent.fare === "superflex") {
      setSelectedFare(intent.fare);
    }
    if (intent.coupon) {
      setCouponCode(intent.coupon);
    }
    setResumePending(true);
  }, [listing.id]);

  // Cupom resolveu? (aplicado, com erro, ou inexistente): pra não auto-submeter sem o desconto.
  const couponReady = !couponCode || applied != null || couponMsg != null;

  // Auto-avança pro checkout quando a intenção retomada está pronta (sessão + disponibilidade
  // revalidada + cupom resolvido). Uma vez só, guardado pelo ref.
  React.useEffect(() => {
    if (autoSubmittedRef.current) return;
    if (
      !isAutoSubmitReady({
        pending: resumePending,
        hasSession: !!session,
        role: effectiveRole,
        authLoading,
        canReserve,
        couponReady,
      })
    ) {
      return;
    }
    autoSubmittedRef.current = true;
    setResumePending(false);
    void handleReserve();
    // handleReserve é recriada a cada render; as deps de gating cobrem a reexecução.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumePending, session, effectiveRole, authLoading, canReserve, couponReady]);

  return (
    <TooltipProvider>
      <div className="rounded-2xl border border-hairline bg-canvas p-6 shadow-tier">
        {/* Preço. O bloco inteiro abre a tabela por duração: o preço e a linha "N diárias" eram
            dos elementos mais tocados sem resposta da ficha no celular (Clarity, nov/2026). O
            link "Ver preços por duração" continua, para quem lê antes de tocar. */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setPriceTableOpen(true)}
            aria-haspopup="dialog"
            aria-label="Ver preços por duração"
            className="-m-1 block w-[calc(100%+0.5rem)] rounded-md p-1 text-left transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
          >
          {sim.data?.old_price != null && sim.data.old_price > (sim.data.price ?? 0) && (
            <div className="flex items-center gap-2">
              <span className="text-body-sm text-muted line-through tabular-nums">
                {formatBRL(perDayPrice(sim.data.old_price, days))}
              </span>
              {sim.data.discount && (
                <span className="rounded-sm bg-badge-confirmed-bg px-2 py-1 text-caption font-bold text-badge-confirmed-fg">
                  {sim.data.discount.label}
                </span>
              )}
            </div>
          )}
          {sim.isLoading || pricingStale ? (
            <Skeleton className="h-9 w-32" />
          ) : sim.data?.price != null ? (
            <div className="flex items-baseline gap-1.5">
              <span className="text-display-md text-ink tabular-nums">
                {formatBRL(perDayPrice(sim.data.price, days))}
              </span>
              <span className="text-body-sm text-muted">/ diária</span>
            </div>
          ) : fromPrice != null ? (
            <div className="text-display-sm text-ink">
              A partir de {formatBRL(fromPrice)}
              {entrada && entrada.days > 1 && (
                <span className="text-body-sm text-muted"> / diária em {entrada.days} diárias</span>
              )}
            </div>
          ) : null}
          <div className="text-body-sm text-muted">
            {days > 0
              ? `${days} ${days === 1 ? "diária" : "diárias"} · ${formatDuration(from!, to!)}`
              : "Escolha as datas"}
          </div>
          </button>
          <button
            type="button"
            onClick={() => setPriceTableOpen(true)}
            className="text-body-sm font-medium text-mp-indigo underline-offset-2 hover:underline"
          >
            Ver preços por duração
          </button>
        </div>

        <PriceTableDialog
          open={priceTableOpen}
          onOpenChange={setPriceTableOpen}
          companySlug={listing.company.slug}
          locationSlug={listing.location.slug}
          parkingTypeCode={listing.parking_type.code}
          selectedDays={days}
          title={listing.parking_type.name}
        />

        <FareComparisonDialog
          open={fareComparisonOpen}
          onOpenChange={setFareComparisonOpen}
          selectedFare={selectedFare}
          onSelect={setSelectedFare}
          fares={catalog}
        />

        <div className="my-5 h-px bg-hairline" />

        {/* Datas: mesmo seletor de intervalo (range) da busca */}
        <div
          ref={datasRef}
          className="scroll-mt-24 overflow-hidden rounded-md border border-hairline bg-canvas"
        >
          <DateRangePicker
            from={from}
            to={to}
            triggerClassName="py-3.5"
            openSignal={sinalDeDatas + (openDatesSignal ?? 0)}
            // Ao lado do card: grudado no topo, o campo não deixa altura embaixo
            // nem em cima para o calendário inteiro. De lado ele cabe, e o total
            // do card segue à vista enquanto a pessoa escolhe a data.
            placement="beside"
            onChange={(f, t) => {
              setFrom(f);
              setTo(t);
            }}
          />
        </div>

        {/* Passageiros e PCD não ficam aqui: o passo 2 do checkout pergunta os dois para toda
            unidade (Step2Vehicle). Até 07/10/2026 o card repetia a pergunta quando a unidade tinha
            as flags do legado ligadas (só a BePark tinha); as flags foram apagadas do banco. */}

        {/* Seletor de tarifa */}
        {caps.fares && (
        <div className="mt-5">
          <div className="mb-2 text-body-sm font-semibold text-ink">Escolha sua tarifa</div>
          <div className="divide-y divide-hairline overflow-hidden rounded-md border border-hairline bg-canvas">
            {pricedFares.map((fare) => {
              const isSelected = selectedFare === fare.id;
              return (
                <button
                  key={fare.id}
                  type="button"
                  onClick={() => setSelectedFare(fare.id)}
                  className={cn(
                    "flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors",
                    isSelected ? "bg-mp-pale/40" : "bg-canvas hover:bg-surface-soft",
                  )}
                >
                  {/* Radio */}
                  <span
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                      isSelected
                        ? "border-mp-primary bg-mp-primary"
                        : "border-muted-soft bg-canvas",
                    )}
                  >
                    {isSelected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </span>

                  {/* Nome */}
                  <span
                    className={cn(
                      "text-body-sm font-semibold",
                      isSelected ? "text-mp-primary" : "text-ink",
                    )}
                  >
                    {fare.label}
                  </span>

                  {/* Info tooltip: controlado para funcionar no toque mobile */}
                  <Tooltip
                    open={openTooltip === fare.id}
                    onOpenChange={(v) => setOpenTooltip(v ? fare.id : null)}
                  >
                    <TooltipTrigger asChild>
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenTooltip(openTooltip === fare.id ? null : fare.id);
                        }}
                        className="flex items-center text-muted hover:text-ink"
                      >
                        <Info className="h-3.5 w-3.5" />
                      </span>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="max-w-48">
                      <ul className="space-y-0.5">
                        {fare.tooltip.map((line) => (
                          <li key={line} className="text-caption">{line}</li>
                        ))}
                      </ul>
                    </TooltipContent>
                  </Tooltip>

                  <span className="flex-1" />

                  {/* Preço */}
                  <span
                    className={cn(
                      "shrink-0 text-body-sm font-semibold tabular-nums",
                      fare.surcharge === 0
                        ? "text-badge-confirmed-fg"
                        : isSelected
                          ? "text-mp-primary"
                          : "text-ink",
                    )}
                  >
                    {fare.tagline}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setFareComparisonOpen(true)}
            className="mt-2 flex items-center gap-1 text-caption text-mp-indigo hover:underline"
          >
            Ver o que cada tarifa inclui
            <CaretRight className="h-3 w-3" />
          </button>
        </div>
        )}

        {/* Erro do simulate_price */}
        {sim.data?.error && (
          <div className="mt-4 rounded-sm border border-error bg-badge-cancelled-bg p-2 text-caption text-error">
            {sim.data.error}
          </div>
        )}

        {/* Disponibilidade. Esgotado tem saída própria: outras datas e outros estacionamentos
            do destino com vaga no mesmo período, em vez da frase sozinha. */}
        {soldOut && availUi.message ? (
          <SaidaDoEsgotado
            message={availUi.message}
            selfLocationId={listing.location.id}
            destination={listing.location.destination ?? null}
            from={debouncedFrom}
            to={debouncedTo}
            search={location.search}
            onVerOutrasDatas={verOutrasDatas}
            semNavegacao={semNavegacao}
          />
        ) : availUi.message && (
          <div
            className={
              availUi.tone === "error"
                ? "mt-4 rounded-sm border border-error bg-badge-cancelled-bg p-2 text-caption text-error"
                : "mt-4 rounded-sm border border-hairline bg-badge-pending-bg p-2 text-caption text-badge-pending-fg"
            }
            role="status"
          >
            {availUi.message}
          </div>
        )}

        {/* Cupom de campanha (?cupom=). O campo manual saiu daqui: a escolha do cupom mora no
            checkout, onde o cliente decide olhando o total que vai pagar. Um link de campanha
            continua valendo, e o desconto aparece já aplicado. */}
        {caps.coupons && canReserve && applied && (
          <div className="mt-4">
            <div
              data-testid="coupon-applied"
              className="flex items-center justify-between gap-2 rounded-sm border border-badge-confirmed-fg/30 bg-badge-confirmed-bg p-3"
            >
              <span className="text-caption font-medium text-badge-confirmed-fg">
                {applied.code}: {couponDiscountLabel(applied)}
              </span>
              <button
                type="button"
                onClick={clearCoupon}
                className="inline-flex items-center gap-1 text-caption text-badge-confirmed-fg hover:underline"
              >
                <X className="h-3 w-3" /> Remover
              </button>
            </div>
          </div>
        )}

        {/* Total */}
        <div className="mt-5 border-t border-hairline pt-4">
          {hasFareOrAddOns && (
            <div className="mb-3 space-y-1.5">
              {parkingPrice > 0 && (
                <div className="flex justify-between">
                  <span className="text-body-sm text-muted">Estacionamento</span>
                  <span className="text-body-sm text-muted tabular-nums">{formatBRL(parkingPrice)}</span>
                </div>
              )}
              {caps.fares && fareSurcharge > 0 && (
                <div className="flex justify-between">
                  <span className="text-body-sm text-muted">Tarifa {fareOption.label}</span>
                  <span className="text-body-sm text-muted tabular-nums">{formatBRL(fareSurcharge)}</span>
                </div>
              )}
              {applied && (
                <div className="flex justify-between">
                  <span className="text-body-sm text-badge-confirmed-fg">Desconto</span>
                  <span className="text-body-sm text-badge-confirmed-fg tabular-nums">−{formatBRL(discount)}</span>
                </div>
              )}
            </div>
          )}
          {/* Sem total e sem "a partir de", a linha inteira sai. É o caso da estadia abaixo do
              mínimo do parceiro numa unidade espelhada, onde `base_price` é 0 porque a tabela
              vem de fora: "Total R$ 0,00" ali seria pior que não mostrar preço nenhum, e o
              aviso logo acima já diz quantas diárias a vaga exige. */}
          {(canReserve || fromPrice != null) && (
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-title-sm text-ink">
                Total
                {/* O total é da estadia inteira; a contagem ao lado diz isso sem a pessoa
                    voltar lá em cima para conferir. */}
                {canReserve && days > 0 && (
                  <span className="text-body-sm font-normal text-muted">
                    {" "}
                    · {days} {days === 1 ? "diária" : "diárias"}
                  </span>
                )}
              </span>
              <span className="text-display-md text-ink tabular-nums">
                {canReserve ? formatBRL(displayTotal) : formatBRL(entrada?.total ?? fromPrice!)}
              </span>
            </div>
          )}
          {/* Economia contra o balcão. Fica ao lado do Total porque as duas grandezas são da
              estadia inteira; lá em cima a comparação é por diária (riscado x preço). */}
          {canReserve && economia != null && (
            <p className="mt-1.5 text-body-sm font-semibold text-badge-confirmed-fg">
              {formatBRL(economia)} mais barato que o balcão
            </p>
          )}
        </div>

        {/* CTA. Na unidade externa o botão vira link de saída, com as datas escolhidas AQUI
            viajando junto: sem elas o cliente recomeça a seleção do outro lado. Enquanto as
            datas não estão escolhidas o botão fica travado, para o link nunca sair pela metade.
            A URL base vem pronta do servidor, com a marcação de afiliado. */}
        <div ref={ctaRef}>
        {caps.hubCheckout ? (
          <Button
            className="mt-4 w-full"
            size="default"
            onClick={handleReserve}
            disabled={!canReserve || createBooking.isPending}
          >
            {createBooking.isPending
              ? "Reservando…"
              : !from || !to
                ? "Escolher datas"
                : "Reservar agora"}
          </Button>
        ) : !from || !to ? (
          <Button className="mt-4 w-full" size="default" disabled>
            Escolher datas
          </Button>
        ) : soldOut ? (
          // Esgotado no período: o link de saída some. Mandar o cliente ao site do parceiro para
          // ele ler "não há mais vagas" lá é prometer o que a unidade não entrega (ADR-009). Sem
          // href e sem onClick, nada abre e nenhum clique de saída é registrado. A saída
          // (outras datas) é o aviso logo acima.
          <Button
            type="button"
            className="mt-4 w-full"
            size="default"
            disabled
            data-testid="external-checkout-cta"
          >
            Esgotado pro seu período
          </Button>
        ) : (
          <>
            <Button asChild className="mt-4 w-full" size="default">
              <a
                href={withSearchDates(listing.external_checkout_url, from, to) ?? undefined}
                data-testid="external-checkout-cta"
                // E0.16: é o único ponto do funil que o Hub enxerga, porque a reserva nasce do
                // outro lado. Sem `preventDefault` e sem `await`: o registro sai junto e a
                // navegação segue. Ver `exitClick.ts`.
                onClick={() => {
                  recordExitClick({ locationParkingTypeId: listing.id, from, to });
                  // GA4: a reserva nasce no site do parceiro; o clique é o fim do funil daqui.
                  trackEcommerce(
                    "external_checkout_click",
                    listingEcommerce(listing, sim.data?.price != null ? { total: displayTotal, days } : null),
                  );
                }}
              >
                Reservar no site do estacionamento
              </a>
            </Button>
          </>
        )}
        {/* Para onde o botão leva, dito antes do clique e também sem datas escolhidas: a
            reserva desta unidade fecha no site do parceiro, não aqui. */}
        {!caps.hubCheckout && (
          <p className="mt-3 text-pretty text-caption text-muted" data-testid="external-checkout-note">
            {hostExterno
              ? `Você conclui a reserva em ${hostExterno}, o site de ${listing.company.name}. `
              : `Você conclui a reserva no site de ${listing.company.name}. `}
            Cancelamento, alteração e atendimento seguem as condições do estacionamento.
          </p>
        )}

        {/* Trust badge */}
        {caps.cancellation && !avail.data?.sold_out && (
          <div className="mt-4 flex justify-center">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-badge-confirmed-bg px-3 py-1">
              <ShieldCheck className="h-4 w-4 text-badge-confirmed-fg" />
              <span className="text-body-sm font-semibold text-badge-confirmed-fg">
                {fareOption.badgeText}
              </span>
            </div>
          </div>
        )}

        {/* O contato mora onde a dúvida nasce. É o que deixa a bolinha flutuante ceder a
            vez ao botão de reservar: quem precisa falar com a Movepark tem o link aqui,
            discreto, abaixo do que a reserva promete. Só na unidade que fecha pelo Hub: na
            externa o atendimento é do estacionamento (ADR-009). */}
        {caps.hubCheckout && (
          <a
            href={linkDoWhatsappDoSite(mensagemDoCard(listing.location.name))}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex items-center justify-center gap-1.5 text-body-sm text-muted underline-offset-2 hover:text-ink hover:underline"
          >
            <WhatsappMark className="h-4 w-4 shrink-0" aria-hidden />
            <span className="text-balance">Dúvida? Fale com a Movepark no WhatsApp</span>
          </a>
        )}
        </div>
      </div>
    </TooltipProvider>
  );
}
