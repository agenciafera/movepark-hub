import * as React from "react";
import { Confetti } from "@phosphor-icons/react";
import {
  CELEBRATION_MS,
  PROSPECT_WON_EVENT,
  cheerLine,
  makeConfetti,
  playAirHorn,
  type ProspectWonDetail,
} from "./prospectCelebration.logic";
import { ProspectCelebrationCar } from "./ProspectCelebrationCar";

type Party = { key: number; name: string; responsible: string | null };

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * A festa da venda: buzina, chuva de confete na tela inteira, um monster truck que cruza a parte
 * de baixo da tela e empina no meio e um selo "Venda Fechada!" com o
 * parabéns ao responsável pelo lead e o nome do lead, por alguns segundos. Não bloqueia clique (pointer-events-none) e fica acima da tela
 * cheia e do painel do lead. Com "reduzir movimento" ligado no sistema, o confete não cai e o
 * monster truck não passa: fica só o selo e a buzina.
 */
export function ProspectCelebration() {
  const [party, setParty] = React.useState<Party | null>(null);

  React.useEffect(() => {
    function onWon(e: Event) {
      const { name, responsible } = (e as CustomEvent<ProspectWonDetail>).detail;
      playAirHorn();
      setParty({ key: Date.now(), name, responsible: responsible ?? null });
    }
    window.addEventListener(PROSPECT_WON_EVENT, onWon);
    return () => window.removeEventListener(PROSPECT_WON_EVENT, onWon);
  }, []);

  React.useEffect(() => {
    if (!party) return;
    const t = window.setTimeout(() => setParty(null), CELEBRATION_MS);
    return () => window.clearTimeout(t);
  }, [party]);

  // Recalcula a cada venda (party novo): confete novo e a checagem de "reduzir movimento".
  const { motion, pieces } = React.useMemo(() => {
    const on = Boolean(party) && !prefersReducedMotion();
    return { motion: on, pieces: on ? makeConfetti(120) : [] };
  }, [party]);

  if (!party) return null;

  return (
    <div
      key={party.key}
      data-testid="prospect-celebration"
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-[100] overflow-hidden"
    >
      <style>{`
        @keyframes mp-won-fall {
          0% { transform: translate3d(0, -12vh, 0) rotate(0deg); opacity: 0; }
          6% { opacity: 1; }
          100% { transform: translate3d(var(--drift), 108vh, 0) rotate(var(--spin)); opacity: 1; }
        }
        @keyframes mp-won-pop {
          0% { transform: translate(-50%, -50%) scale(0.6); opacity: 0; }
          12% { transform: translate(-50%, -50%) scale(1.06); opacity: 1; }
          20% { transform: translate(-50%, -50%) scale(1); }
          85% { opacity: 1; }
          100% { transform: translate(-50%, -50%) scale(1); opacity: 0; }
        }
      `}</style>

      {pieces.map((p, i) => (
        <span
          key={i}
          aria-hidden
          className="absolute top-0 block"
          style={
            {
              left: `${p.left}%`,
              width: p.width,
              height: p.round ? p.width : p.height,
              borderRadius: p.round ? "9999px" : 2,
              background: p.color,
              "--drift": `${p.drift}vw`,
              "--spin": `${p.rotate}deg`,
              animation: `mp-won-fall ${p.duration}ms ${p.delay}ms cubic-bezier(.25,.6,.45,1) forwards`,
              opacity: 0,
            } as React.CSSProperties
          }
        />
      ))}

      {motion && <ProspectCelebrationCar />}

      <div
        role="status"
        className="absolute left-1/2 top-1/2 flex flex-col items-center gap-2 rounded-xl bg-canvas px-8 py-6 text-center shadow-tier"
        style={{ animation: `mp-won-pop ${CELEBRATION_MS}ms ease-out forwards` }}
      >
        <Confetti size={44} weight="fill" className="text-success" />
        <span className="text-title-sm font-semibold text-ink">Venda Fechada!</span>
        <span className="max-w-80 text-pretty text-body">{cheerLine(party.responsible)}</span>
        <span className="max-w-72 text-pretty text-caption text-muted">{party.name}</span>
      </div>
    </div>
  );
}
