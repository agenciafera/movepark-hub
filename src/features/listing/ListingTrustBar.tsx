import * as React from "react";
import { Link } from "react-router-dom";
import { CalendarX, CaretRight, ShieldCheck, Tag } from "@phosphor-icons/react";
import type { ComponentType } from "react";
import type { IconProps } from "@phosphor-icons/react";

/** No Phosphor, `Icon` é valor; o tipo do componente é este. */
type Icon = ComponentType<IconProps>;
import { cn } from "@/lib/utils";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GUARANTEE_POLICY } from "@/features/guarantee/copy";
import { CANCELLATION_POLICY_LINES_GENERIC } from "@/features/bookings/cancellation.logic";

/**
 * Barra de confiança nas páginas de estacionamento, logo abaixo do header. Mantém os
 * 3 principais diferenciais da Movepark à vista (por que reservar aqui e não na
 * concorrência). Rola junto com o conteúdo (não é mais sticky): a versão fixa roubava
 * espaço vertical e incomodava no scroll.
 *
 * No mobile é um carrossel: mostra um diferencial por vez, avança sozinho de um em um
 * e o usuário pode arrastar (swipe) pro lado. Sob `prefers-reduced-motion` o avanço
 * automático para; o swipe continua funcionando.
 *
 * Cada diferencial é um botão que abre a explicação num diálogo. O selo "Vaga
 * garantida" era um dos elementos com mais cliques mortos da ficha (Clarity, nov/2026):
 * a pessoa tocava querendo saber o que a promessa cobre e nada acontecia.
 */
/** A janela de cancelamento vem do catálogo (Básica); o texto não é escrito aqui. */
function diferenciais(cancelSub: string): Diferencial[] {
  return [
    {
      icon: ShieldCheck,
      title: "Vaga garantida",
      sub: "ou cobrimos a diferença",
      explicacao: GUARANTEE_POLICY,
      link: null,
    },
    {
      icon: CalendarX,
      title: "Cancelamento grátis",
      sub: cancelSub,
      explicacao: [
        ...CANCELLATION_POLICY_LINES_GENERIC,
        "Depois desse prazo, o cancelamento fica com o suporte.",
      ],
      link: { to: "/cancelamento", label: "Ver a política de cancelamento" },
    },
    {
      icon: Tag,
      title: "Preço travado",
      sub: "sem surpresa no balcão",
      explicacao: [
        "O valor que você vê na reserva é o que você paga. O estacionamento recebe a reserva com o preço fechado, então não tem acréscimo no balcão nem surpresa na saída.",
        "Se você mudar as datas, o preço é recalculado pela mesma tabela antes de você confirmar.",
      ],
      link: null,
    },
  ];
}
type Diferencial = {
  icon: Icon;
  title: string;
  sub: string;
  /** Parágrafos curtos do diálogo de explicação. */
  explicacao: string[];
  link: { to: string; label: string } | null;
};

const AUTO_ADVANCE_MS = 3500;

function TrustItem({
  d,
  showSub = false,
  onOpen,
}: {
  d: Diferencial;
  showSub?: boolean;
  onOpen: (d: Diferencial) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(d)}
      aria-haspopup="dialog"
      className="flex shrink-0 items-center gap-2.5 rounded-md py-1 pl-1 pr-2 text-left transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
    >
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mp-pale text-mp-indigo">
        <d.icon className="h-4 w-4" />
      </span>
      <div className="leading-tight">
        <p className="whitespace-nowrap text-caption font-medium text-ink">{d.title}</p>
        {showSub && <p className="whitespace-nowrap text-caption-sm text-muted">{d.sub}</p>}
      </div>
      {/* O chevron é o que diz que o selo abre: sem ele, lê como etiqueta. */}
      <CaretRight className="h-3.5 w-3.5 shrink-0 text-muted-soft" aria-hidden />
    </button>
  );
}

/**
 * Carrossel do mobile. Scroll-snap horizontal (um item por "slide"), então o swipe é
 * nativo. O auto-avanço rola pro próximo slide a cada alguns segundos, em loop, e
 * pausa enquanto o dedo está na tela. Sob reduced-motion o timer nem monta.
 */
function TrustCarousel({
  itens,
  onOpen,
}: {
  itens: Diferencial[];
  onOpen: (d: Diferencial) => void;
}) {
  const reduced = usePrefersReducedMotion();
  const trackRef = React.useRef<HTMLDivElement>(null);
  const [index, setIndex] = React.useState(0);
  // Pausa o avanço automático enquanto o usuário está arrastando.
  const pausedRef = React.useRef(false);

  const goTo = React.useCallback((i: number, smooth: boolean) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
  }, []);

  const total = itens.length;
  React.useEffect(() => {
    if (reduced) return;
    const id = window.setInterval(() => {
      if (pausedRef.current) return;
      const el = trackRef.current;
      if (!el) return;
      const count = total;
      // Lê a posição real (fonte da verdade) pra retomar de onde o usuário parou.
      const cur = el.clientWidth ? Math.round(el.scrollLeft / el.clientWidth) : 0;
      goTo((cur + 1) % count, true);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(id);
  }, [reduced, goTo, total]);

  const onScroll = () => {
    const el = trackRef.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    setIndex((prev) => (prev === i ? prev : i));
  };

  return (
    <div className="tablet:hidden">
      <div
        ref={trackRef}
        onScroll={onScroll}
        onPointerDown={() => (pausedRef.current = true)}
        onPointerUp={() => (pausedRef.current = false)}
        onPointerCancel={() => (pausedRef.current = false)}
        onPointerLeave={() => (pausedRef.current = false)}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain scrollbar-none"
      >
        {itens.map((d) => (
          <div
            key={d.title}
            className="flex w-full shrink-0 snap-center items-center justify-center px-4 py-1.5"
          >
            <TrustItem d={d} showSub onOpen={onOpen} />
          </div>
        ))}
      </div>

      {/* Indicador de posição (também navega ao toque) */}
      <div className="flex justify-center gap-1.5 pb-2">
        {itens.map((d, i) => (
          <button
            key={d.title}
            type="button"
            aria-label={`Ir para: ${d.title}`}
            aria-current={i === index}
            onClick={() => goTo(i, !reduced)}
            className={cn(
              "h-1.5 rounded-full transition-all",
              i === index ? "w-4 bg-mp-indigo" : "w-1.5 bg-hairline",
            )}
          />
        ))}
      </div>
    </div>
  );
}

/** O diálogo de explicação do diferencial tocado. Um só para a barra inteira. */
function TrustExplainer({
  item,
  onClose,
}: {
  item: Diferencial | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={item != null} onOpenChange={(v) => !v && onClose()}>
      {/* `max-w-md` e a margem lateral no celular: a explicação é curta, e o diálogo da
          base ocupava a tela de ponta a ponta em 390px. */}
      <DialogContent className="w-[calc(100%-2rem)] max-w-md tablet:w-full">
        {item && (
          <>
            <DialogHeader>
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mp-pale text-mp-indigo">
                  <item.icon className="h-5 w-5" />
                </span>
                <DialogTitle className="text-title-md">{item.title}</DialogTitle>
              </div>
              <DialogDescription className="sr-only">{item.sub}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              {item.explicacao.map((p) => (
                <p key={p} className="text-pretty text-body-md text-body">
                  {p}
                </p>
              ))}
            </div>
            {item.link && (
              <Link
                to={item.link.to}
                className="inline-flex items-center gap-1 text-body-sm font-medium text-mp-indigo underline-offset-2 hover:underline"
              >
                {item.link.label}
                <CaretRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ListingTrustBar({ cancelSub = "até 24h antes" }: { cancelSub?: string } = {}) {
  const itens = diferenciais(cancelSub);
  const [aberto, setAberto] = React.useState<Diferencial | null>(null);
  return (
    <div className="border-b border-hairline bg-canvas">
      <TrustCarousel itens={itens} onOpen={setAberto} />

      {/* Desktop: linha centralizada que rola junto com o conteúdo (sem sticky). */}
      <div className="mx-auto hidden max-w-[1280px] items-center justify-center gap-12 px-8 py-1.5 tablet:flex">
        {itens.map((d) => (
          <TrustItem key={d.title} d={d} showSub onOpen={setAberto} />
        ))}
      </div>

      <TrustExplainer item={aberto} onClose={() => setAberto(null)} />
    </div>
  );
}
