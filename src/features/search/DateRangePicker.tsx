import * as React from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { DateRange } from "react-day-picker";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { ALTURA_DO_HEADER } from "@/components/shared/headerOculto.logic";
import { SEARCH_FIELD_CELL, SEARCH_FIELD_DIVIDER } from "./searchFieldStyles";
import {
  TIME_SLOTS,
  dayAriaLabel,
  disabledDays,
  fmtTime,
  isTimeSlotPast,
  mergeRange,
  nextRange,
  pickerPhase,
  previewRange,
  setTime,
} from "./DateRangePicker.logic";
import {
  DEFAULT_PLACEMENT,
  PANEL_SIZE_ESTIMATE,
  VIEWPORT_MARGIN,
  choosePanelPlacement,
  samePlacement,
  scrollToFitBelow,
  type PanelPlacement,
  type PanelPlacementPreference,
} from "./DateRangePicker.placement";

type Props = {
  from: Date | null;
  to: Date | null;
  onChange: (from: Date | null, to: Date | null) => void;
  triggerClassName?: string;
  /**
   * Abre o painel por fora: cada vez que o número muda, o calendário abre (popover no desktop,
   * folha no celular). É o "Ver outras datas" do aviso de esgotado da ficha. Sem a prop, ou com
   * ela parada, nada muda: quem abre é o toque nos campos, como sempre.
   */
  openSignal?: number;
  /**
   * Onde o painel prefere abrir no tablet e no desktop. `below` (padrão) é a barra de
   * busca; `beside` é o card lateral da ficha, que abre ao lado do campo para o painel
   * caber inteiro com o card grudado no topo. Ver `DateRangePicker.placement.ts`.
   */
  placement?: PanelPlacementPreference;
  /**
   * Quando o painel não cabe inteiro nem embaixo nem em cima do campo, rola a página só
   * o necessário para ele caber embaixo, em vez de subir por cima do campo. É da barra
   * do banner da home, que fica no meio da janela. Fica desligado por padrão de
   * propósito: a barra do header já está no topo, e dentro de um diálogo a rolagem
   * mexeria na página travada atrás dele.
   */
  scrollToFit?: boolean;
};

/**
 * Teto de espera pelo fim da rolagem suave. O `scrollend` avisa antes nos navegadores
 * que o têm; este prazo cobre os que não têm e a rolagem interrompida pela pessoa.
 */
const SCROLL_SETTLE_MS = 800;

const startOfToday = () => new Date(new Date().toDateString());

/**
 * A faixa do período cobre também as células da entrada e da saída, arredondada no
 * lado de fora, pra leitura ser de um bloco contínuo com as pontas dentro dele. O
 * círculo da ponta é desenhado **por dentro** da célula (no `DayContent`), acima da
 * faixa.
 *
 * A faixa é um `::before` em `z-0` e o círculo sobe pra `z-10`. Uma tentativa
 * anterior usou `-z-10` no `::before`, e aí a faixa era pintada atrás do fundo
 * branco do popover: sumia justamente nas pontas.
 *
 * Cada utilitária aparece escrita por extenso: o JIT do Tailwind varre o fonte em
 * busca do nome completo. Juntar strings prontas como aqui é seguro; o que quebraria
 * é montar o nome por pedaço (`before:bg-${tom}`), que ele não consegue ler.
 */
const BAND =
  "relative !bg-transparent before:absolute before:inset-0 before:z-0 before:content-['']";
/** Faixa do intervalo confirmado (azul da marca). */
const BAND_START_PALE = `${BAND} before:rounded-l-full before:bg-mp-pale`;
const BAND_END_PALE = `${BAND} before:rounded-r-full before:bg-mp-pale`;
/** Faixa da prévia sob o cursor (cinza neutro). */
const BAND_START_SOFT = `${BAND} before:rounded-l-full before:bg-surface-soft`;
const BAND_END_SOFT = `${BAND} before:rounded-r-full before:bg-surface-soft`;
/** Célula da ponta sem faixa (entrada sozinha): só o círculo, sem fundo no botão. */
const CAP_ONLY = "relative !bg-transparent";
/** O círculo em si, desenhado dentro da célula e acima da faixa. */
const CIRCLE = "relative z-10 flex h-10 w-10 items-center justify-center rounded-full";

/** O que o rodapé diz quando a pessoa toca em Aplicar com a escolha pela metade. */
const DICA_FALTA_SAIDA = "Agora escolha a data de saída";

/**
 * Seletor de datas em intervalo (range) da busca. Mantém os dois campos (Check-in / Check-out)
 * mas com UM calendário `mode="range"`: após escolher o check-in, o próximo clique já é o
 * check-out (comportamento nativo do react-day-picker), com o intervalo destacado. Os horários
 * de cada ponta são editáveis abaixo do calendário.
 *
 * No celular o painel é uma folha em tela cheia (`Sheet`), e não o popover ancorado no campo:
 * ancorado, ele disputava os 660px do viewport com o resto da página e o calendário ficava
 * espremido numa região de rolagem. Em tela cheia o calendário tem a altura toda e o rodapé
 * com o Aplicar fica fixo no alcance do polegar. No tablet e no desktop o popover continua,
 * e abre inteiro: embaixo, em cima ou ao lado do campo, conforme o espaço da janela.
 *
 * O Aplicar fica sempre ativo. Apagado, ele era o botão mais tocado sem resposta da ficha
 * (Clarity, nov/2026): a pessoa escolhia a entrada, tocava em Aplicar e nada acontecia. Agora,
 * com a escolha pela metade, o toque responde com a dica do que falta e o painel fica aberto.
 */
export function DateRangePicker({
  from,
  to,
  onChange,
  triggerClassName,
  openSignal,
  placement = "below",
  scrollToFit = false,
}: Props) {
  const [open, setOpen] = React.useState(false);
  // O valor da montagem não abre nada: só a mudança conta.
  const sinalVisto = React.useRef(openSignal);
  React.useEffect(() => {
    if (openSignal === undefined || openSignal === sinalVisto.current) return;
    sinalVisto.current = openSignal;
    setOpen(true);
  }, [openSignal]);
  const [hovered, setHovered] = React.useState<Date | null>(null);
  const [dica, setDica] = React.useState<string | null>(null);
  const isMobile = useIsMobile();
  const anchorRef = React.useRef<HTMLDivElement>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const footerRef = React.useRef<HTMLDivElement>(null);
  const [panelEl, setPanelEl] = React.useState<HTMLDivElement | null>(null);
  const [position, setPosition] = React.useState<PanelPlacement>(DEFAULT_PLACEMENT);
  /** A página está rolando para abrir espaço embaixo do campo (só com `scrollToFit`). */
  const [settling, setSettling] = React.useState(false);

  /*
    A posição é decidida aqui, e não só pelo flip do Radix, por dois motivos: o Radix
    só troca um lado pelo oposto (embaixo por em cima), e no card da ficha nenhum dos
    dois comporta o painel; e ele não sabe subir o painel por cima do campo quando é
    isso que falta para caber. A conta é refeita na abertura, na rolagem, no
    redimensionamento e quando o painel muda de altura (mês de cinco para seis semanas).
  */
  React.useLayoutEffect(() => {
    if (!open || isMobile) return;

    let frame = 0;
    let settleTimer = 0;
    let isSettling = false;

    function measure(mayScroll = false) {
      const anchor = anchorRef.current?.getBoundingClientRect();
      if (!anchor) return;
      // Altura natural: o miolo pode estar encolhido pelo teto, então vale o conteúdo.
      const height = (bodyRef.current?.scrollHeight ?? 0) + (footerRef.current?.offsetHeight ?? 0);
      const width = panelEl?.offsetWidth ?? 0;
      const viewport = { width: window.innerWidth, height: window.innerHeight };
      // +2 da borda do painel. Sem medida (antes de montar), vale o pior caso.
      const panel = height > 0 && width > 0 ? { width, height: height + 2 } : PANEL_SIZE_ESTIMATE;

      /*
        Banner da home: antes de aceitar o painel por cima do campo, tenta abrir espaço
        embaixo rolando a página. Só na abertura e quando o painel muda de altura, nunca
        em resposta à rolagem da própria pessoa, e só com o painel já montado (a conta
        com o tamanho real rola menos que a do pior caso).
      */
      if (mayScroll && scrollToFit && placement === "below" && panelEl && !isSettling) {
        const page = document.documentElement;
        const delta = scrollToFitBelow({
          anchor,
          viewport,
          panel,
          topInset: ALTURA_DO_HEADER,
          maxScroll: page.scrollHeight - viewport.height - window.scrollY,
        });
        if (delta > 0) {
          isSettling = true;
          setSettling(true);
          settleTimer = window.setTimeout(settled, SCROLL_SETTLE_MS);
          window.addEventListener("scrollend", settled, { once: true });
          // Sem `behavior`: vale o `scroll-behavior` da página, suave para quem não
          // pediu menos movimento ao sistema e instantâneo para quem pediu.
          window.scrollBy({ top: delta });
        }
      }

      /*
        Enquanto a página rola, o painel já fica no lugar final, embaixo do campo, e
        sobe junto com ele. A conta de verdade volta quando a rolagem termina: se ela
        não chegou aonde devia (pessoa interrompeu, página presa), vale a escada.
      */
      const next = isSettling
        ? DEFAULT_PLACEMENT
        : choosePanelPlacement({ anchor, viewport, panel, preference: placement });
      setPosition((prev) => (samePlacement(prev, next) ? prev : next));
    }

    function settled() {
      if (!isSettling) return;
      isSettling = false;
      window.clearTimeout(settleTimer);
      window.removeEventListener("scrollend", settled);
      setSettling(false);
      measure();
    }

    measure(true);

    const schedule = (mayScroll: boolean) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => measure(mayScroll));
    };
    const onScrollOrResize = () => schedule(false);
    // `capture` pega também a rolagem de contêiner interno, que não borbulha.
    window.addEventListener("scroll", onScrollOrResize, { capture: true, passive: true });
    window.addEventListener("resize", onScrollOrResize);
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(() => schedule(true)) : null;
    if (panelEl) observer?.observe(panelEl);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settleTimer);
      window.removeEventListener("scrollend", settled);
      window.removeEventListener("scroll", onScrollOrResize, { capture: true });
      window.removeEventListener("resize", onScrollOrResize);
      observer?.disconnect();
      setSettling(false);
    };
  }, [open, isMobile, placement, panelEl, scrollToFit]);
  const range: DateRange | undefined = from ? { from, to: to ?? undefined } : undefined;
  const phase = pickerPhase(from, to);
  const preview = previewRange(from, to, hovered);
  const previewing = preview.end !== null;

  function mudarAbertura(next: boolean) {
    // O mouse sai do calendário sem passar por onDayMouseLeave quando o popover
    // fecha; sem isto a prévia reaparece congelada na próxima abertura.
    if (!next) setHovered(null);
    if (!next) setDica(null);
    setOpen(next);
  }

  /**
   * A seleção é nossa, não do react-day-picker: `onDayClick` em vez de `onSelect`.
   * O padrão da lib reinterpretava o clique em silêncio (clicar na própria entrada
   * apagava as duas pontas; clicar antes dela trocava entrada e saída de lugar).
   * Agora a regra é uma só, e o que seria inválido nem fica clicável.
   */
  function handleDayClick(day: Date, mods: { disabled?: boolean }) {
    if (mods.disabled) return;
    setHovered(null);
    const merged = mergeRange({ from, to }, nextRange({ from, to }, day));
    onChange(merged.from, merged.to);
    // A saída chegou: a dica cumpriu o papel.
    if (merged.to) setDica(null);
  }

  /** Aplicar nunca está apagado. Com a escolha pela metade, ele diz o que falta. */
  function aplicar() {
    if (from && !to) {
      setDica(DICA_FALTA_SAIDA);
      return;
    }
    mudarAbertura(false);
  }

  const value = (d: Date | null) =>
    d ? format(d, "dd MMM · HH:mm", { locale: ptBR }) : "Adicionar data";

  const campos = (
    /* h-full (tablet+) pra o bloco preencher a altura do pill e os campos ficarem
       verticalmente centralizados, alinhados com "Onde" e "Veículo". */
    <div className="flex w-full flex-col tablet:h-full tablet:flex-row">
      {/* Divisória no wrapper, não no botão (ver searchFieldStyles). */}
      <div className={cn("min-w-0 flex-1", SEARCH_FIELD_DIVIDER)}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(SEARCH_FIELD_CELL, triggerClassName)}
        >
          <span className="text-caption font-medium text-ink">Check-in</span>
          <span className="line-clamp-1 text-body-sm text-muted">{value(from)}</span>
        </button>
      </div>
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(SEARCH_FIELD_CELL, triggerClassName)}
        >
          <span className="text-caption font-medium text-ink">Check-out</span>
          {/* Com a entrada escolhida e a saída em aberto, o campo diz o próximo
              passo em vez de repetir o placeholder neutro dos dois lados. */}
          <span
            className={cn(
              "line-clamp-1 text-body-sm",
              phase === "checkout" && !to ? "font-medium text-ink" : "text-muted",
            )}
          >
            {phase === "checkout" && !to ? "Escolha a saída" : value(to)}
          </span>
        </button>
      </div>
    </div>
  );

  /*
    Calendário e horários rolam juntos; a barra de ação fica fixa embaixo.
    Prender os horários também deixaria menos de 240px para um calendário de
    330px, e aí a rolagem só mudaria de lugar. `min-h-0` porque filho de flex
    não encolhe abaixo do conteúdo por padrão, e sem ele o overflow não corta
    nada. `overscroll-contain` para a rolagem não vazar para a página atrás.

    No tablet e no desktop a rolagem é só a rede de segurança de janela mais baixa
    que o painel: nos demais casos o painel abre inteiro (ver o posicionamento).
  */
  const miolo = (
    <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
      <Calendar
        mode="range"
        selected={range}
        onDayClick={handleDayClick}
        disabled={disabledDays(from, to)}
        defaultMonth={from ?? startOfToday()}
        onDayMouseEnter={(day, mods) => setHovered(mods.disabled ? null : day)}
        onDayMouseLeave={() => setHovered(null)}
        // No celular o calendário ocupa a largura toda da folha, com as células
        // esticadas: alvo de toque maior e sem faixa vazia nas bordas.
        className={cn(isMobile && "px-4 py-3")}
        // Prévia do intervalo sob o cursor. Fica mais clara que o intervalo confirmado
        // (miolo tracejado, ponta só contornada) pra não passar por escolha já feita.
        modifiers={{
          ...(preview.middle ? { preview_middle: preview.middle } : {}),
          ...(preview.end ? { preview_end: preview.end } : {}),
        }}
        // Cinza neutro na prévia, azul da marca só no intervalo confirmado: o olho
        // separa "seria isto" de "é isto" sem precisar de legenda. A ponta sob o
        // cursor fica só contornada, porque ainda não é escolha.
        modifiersClassNames={{
          preview_middle: "!rounded-none !bg-surface-soft !text-ink",
          preview_end: cn(BAND_END_SOFT, "!text-ink"),
        }}
        // A faixa engloba as pontas; o círculo vem por dentro, no DayContent. Sem
        // saída o react-day-picker marca o mesmo dia como início E fim, por isso as
        // duas classes andam juntas.
        classNames={{
          day_range_start: to ? BAND_START_PALE : previewing ? BAND_START_SOFT : CAP_ONLY,
          day_range_end: to ? BAND_END_PALE : previewing ? BAND_START_SOFT : CAP_ONLY,
          ...(isMobile
            ? {
                months: "flex w-full flex-col gap-4",
                month: "w-full space-y-3",
                head_cell: "flex-1 h-8 text-caption text-muted",
                cell: "flex-1 h-11 text-center relative",
                day: "h-11 w-full p-0 rounded-full text-body-sm font-normal aria-selected:opacity-100 inline-flex items-center justify-center",
              }
            : {}),
        }}
        components={{
          // `labels.labelDay` existe nos defaults do react-day-picker 8.10 mas não é
          // usado no render, então o rótulo vai por aqui: número visível pro olho,
          // frase completa pro leitor de tela. O círculo da ponta também mora aqui,
          // pra ficar acima da faixa em vez de disputar com ela.
          DayContent: ({ date, activeModifiers }) => {
            const mods = activeModifiers as {
              range_start?: boolean;
              range_end?: boolean;
              preview_end?: boolean;
            };
            const escolhida = mods.range_start || mods.range_end;
            return (
              <>
                <span
                  aria-hidden
                  className={cn(
                    CIRCLE,
                    escolhida && "bg-mp-primary font-medium text-white",
                    // Sob o cursor a ponta é só contorno: ainda não é escolha.
                    !escolhida &&
                      mods.preview_end &&
                      "bg-canvas text-ink ring-1 ring-inset ring-mp-primary",
                  )}
                >
                  {date.getDate()}
                </span>
                <span className="sr-only">{dayAriaLabel(date, activeModifiers, phase)}</span>
              </>
            );
          },
        }}
      />
      <div className="flex items-end gap-3 border-t border-hairline p-4">
        <div className="flex-1">
          <Label htmlFor="checkin-time" className="mb-2 block">
            Check-in
          </Label>
          <Select
            value={fmtTime(from, "08:00")}
            onValueChange={(t) => from && onChange(setTime(from, t), to)}
            disabled={!from}
          >
            <SelectTrigger id="checkin-time">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {TIME_SLOTS.map((t) => (
                <SelectItem key={t} value={t} disabled={!!from && isTimeSlotPast(from, t)}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex-1">
          <Label htmlFor="checkout-time" className="mb-2 block">
            Check-out
          </Label>
          <Select
            value={fmtTime(to, "18:00")}
            onValueChange={(t) => to && onChange(from, setTime(to, t))}
            disabled={!to}
          >
            <SelectTrigger id="checkout-time">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {TIME_SLOTS.map((t) => (
                <SelectItem key={t} value={t} disabled={!!to && isTimeSlotPast(to, t)}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );

  /* "Limpar datas" é a saída explícita do estado. Antes o jeito de zerar era
     clicar de novo na entrada, que apagava tudo por acidente e sem avisar.

     `shrink-0` + fundo próprio: esta barra é a única parte que não rola, e é
     o que garante que o "Aplicar" esteja sempre no alcance do polegar. A dica
     fala por `role="status"`: o leitor de tela anuncia o que faltou sem roubar
     o foco do botão. */
  const rodape = (
    <div
      ref={footerRef}
      className={cn(
        "flex shrink-0 items-center justify-between gap-3 border-t border-hairline bg-canvas p-3",
        isMobile && "pb-[max(0.75rem,var(--safe-bottom))]",
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => {
          onChange(null, null);
          setDica(null);
        }}
        disabled={!from && !to}
      >
        Limpar datas
      </Button>
      <div className="flex min-w-0 items-center gap-3">
        {dica && (
          <p role="status" className="text-right text-caption font-medium text-mp-indigo">
            {dica}
          </p>
        )}
        <Button type="button" size={isMobile ? "default" : "sm"} onClick={aplicar}>
          Aplicar
        </Button>
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <>
        {campos}
        <Sheet open={open} onOpenChange={mudarAbertura}>
          <SheetContent side="bottom" aria-describedby={undefined}>
            <div className="flex shrink-0 items-center gap-3 border-b border-hairline px-4 py-3 pr-14">
              <SheetTitle className="text-title-md">Quando você viaja?</SheetTitle>
            </div>
            {/* Os mesmos dois campos, agora dentro da folha: a pessoa vê o que já
                escolheu enquanto mexe no calendário, e cada toque num dia atualiza
                o campo correspondente na hora. */}
            <div className="shrink-0 border-b border-hairline">{campos}</div>
            {miolo}
            {rodape}
          </SheetContent>
        </Sheet>
      </>
    );
  }

  const beside = position.side === "left" || position.side === "right";

  return (
    <Popover open={open} onOpenChange={mudarAbertura}>
      <PopoverAnchor asChild ref={anchorRef}>
        {campos}
      </PopoverAnchor>

      {/*
        O painel abre inteiro, sem rolagem interna, sempre que a janela comporta a
        altura dele. O lado e a distância vêm de `choosePanelPlacement`; o Radix
        cuida do ajuste fino: com `sticky="always"` ele desliza o painel ao longo do
        campo até caber na janela, que é o que mantém o painel inteiro quando abre
        ao lado do card da ficha, esteja o campo no topo ou na base da janela.

        Até dez/2026 era `side="bottom"` com `avoidCollisions={false}` e teto de
        altura, herança de quando o celular usava este mesmo popover (18/08/2026).
        O celular passou a abrir em folha de tela cheia e o teto ficou mordendo só o
        desktop: no card lateral da ficha o calendário aparecia cortado, com parte
        dos dias e os horários atrás do rodapé.

        O teto continua como rede de segurança, para a janela mais baixa que o
        painel: aí o miolo rola e o "Aplicar" segue visível. De lado o teto é a
        própria janela, porque ali o painel desliza e o espaço útil é ela inteira.
        Quando o painel sobe por cima do campo, a colisão fica desligada: a posição
        já foi calculada para caber e o flip só atrapalharia.

        No banner da home (`scrollToFit`), em vez de cobrir o campo a página rola o
        que falta para o painel caber embaixo. Enquanto ela rola, colisão e teto ficam
        desligados: o painel acompanha o campo e termina inteiro, sem virar para cima
        nem encolher no meio do caminho.
      */}
      <PopoverContent
        ref={setPanelEl}
        align="start"
        side={position.side}
        sideOffset={position.sideOffset}
        avoidCollisions={!position.overlapsAnchor && !settling}
        collisionPadding={VIEWPORT_MARGIN}
        sticky="always"
        data-panel-placement={position.overlapsAnchor ? "overlap" : position.side}
        data-panel-settling={settling ? "" : undefined}
        className={cn(
          "flex w-auto flex-col overflow-hidden p-0",
          beside || position.overlapsAnchor || settling
            ? "max-h-[calc(100dvh-1rem)]"
            : "max-h-[var(--radix-popper-available-height)]",
        )}
      >
        {miolo}
        {rodape}
      </PopoverContent>
    </Popover>
  );
}
