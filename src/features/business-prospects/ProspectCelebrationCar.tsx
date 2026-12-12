import type { CSSProperties } from "react";

/** Quanto o carrinho leva para atravessar a tela (ms) e quanto espera para entrar. */
export const CAR_DRIVE_MS = 2800;
export const CAR_DELAY_MS = 250;

/** Ângulos dos raios da roda aerodinâmica (graus). */
const SPOKES = [0, 72, 144, 216, 288];

/**
 * O carrinho da venda: um elétrico moderno (fastback baixo, vidro escuro contínuo, farol e lanterna
 * em barra de LED, roda aerodinâmica) que atravessa a parte de baixo da tela da esquerda para a
 * direita enquanto o confete cai. Rodas girando, quique leve na carroceria, bandeirinha no teto e,
 * por ser elétrico, faíscas azuis no lugar da fumaça de escapamento. Desenho em SVG nas cores da
 * marca, sem arquivo para baixar. Quem decide se ele aparece (reduzir movimento desliga) é
 * `ProspectCelebration`.
 */
export function ProspectCelebrationCar() {
  return (
    <div
      data-testid="prospect-celebration-car"
      aria-hidden
      className="absolute left-0"
      style={{
        bottom: "9vh",
        width: "clamp(160px, 18vw, 260px)",
        transform: "translateX(-110%)",
        animation: `mp-won-drive ${CAR_DRIVE_MS}ms ${CAR_DELAY_MS}ms cubic-bezier(.35,.1,.55,1) forwards`,
      }}
    >
      <style>{`
        @keyframes mp-won-drive {
          0% { transform: translateX(-110%); }
          100% { transform: translateX(calc(100vw + 10%)); }
        }
        @keyframes mp-won-bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-1.5px); }
        }
        @keyframes mp-won-spin {
          to { transform: rotate(360deg); }
        }
        @keyframes mp-won-spark {
          0% { transform: translate(0, 0) scale(1); opacity: 0.9; }
          100% { transform: translate(-30px, var(--rise)) scale(0.3); opacity: 0; }
        }
        @keyframes mp-won-flag {
          0%, 100% { transform: skewY(0deg) scaleX(1); }
          50% { transform: skewY(-8deg) scaleX(0.85); }
        }
        @keyframes mp-won-lines {
          0% { stroke-dashoffset: 0; }
          100% { stroke-dashoffset: -40; }
        }
        .mp-car-spin { transform-box: fill-box; transform-origin: center; animation: mp-won-spin 340ms linear infinite; }
        .mp-car-body { animation: mp-won-bounce 280ms ease-in-out infinite; }
        .mp-car-spark { transform-box: fill-box; transform-origin: center; animation: mp-won-spark 600ms ease-out infinite; }
        .mp-car-flag { transform-box: fill-box; transform-origin: left center; animation: mp-won-flag 300ms ease-in-out infinite; }
        .mp-car-lines { stroke-dasharray: 14 26; animation: mp-won-lines 300ms linear infinite; }
      `}</style>
      <svg viewBox="-60 0 282 100" className="block h-auto w-full overflow-visible">
        <defs>
          <linearGradient id="mp-car-paint" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7C7EF7" />
            <stop offset="0.55" stopColor="#5D5FEF" />
            <stop offset="1" stopColor="#4446C9" />
          </linearGradient>
          <linearGradient id="mp-car-glass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3A3757" />
            <stop offset="1" stopColor="#1C1A2E" />
          </linearGradient>
        </defs>

        {/* Linhas de velocidade atrás do carro. */}
        <g
          className="mp-car-lines"
          stroke="#5D5FEF"
          strokeOpacity="0.45"
          strokeLinecap="round"
          strokeWidth="3"
        >
          <line x1="-56" y1="38" x2="0" y2="38" />
          <line x1="-44" y1="52" x2="0" y2="52" />
          <line x1="-52" y1="64" x2="0" y2="64" />
        </g>

        {/* Faíscas de energia (elétrico não solta fumaça). */}
        {[
          { cy: 58, r: 2.6, delay: 0, rise: "-8px" },
          { cy: 64, r: 2, delay: 200, rise: "6px" },
          { cy: 54, r: 1.6, delay: 400, rise: "-14px" },
        ].map((s) => (
          <circle
            key={s.delay}
            className="mp-car-spark"
            cx="4"
            cy={s.cy}
            r={s.r}
            fill="#A6DBDF"
            style={{ animationDelay: `${s.delay}ms`, "--rise": s.rise } as CSSProperties}
          />
        ))}

        {/* Sombra no chão. */}
        <ellipse cx="112" cy="91" rx="100" ry="4" fill="#29263F" fillOpacity="0.15" />

        <g className="mp-car-body">
          {/* Mastro curto e bandeirinha no teto. */}
          <line
            x1="112"
            y1="22"
            x2="116"
            y2="4"
            stroke="#29263F"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path className="mp-car-flag" d="M115.5 4.5 L134 8 L114.5 12.5 Z" fill="#DA455E" />

          {/* Carroceria fastback. */}
          <path
            d="M15 75 Q8 75 8 67 L8 57 Q8 51 13 50 C40 44 64 25 98 22 L128 21.5 C150 22 166 34 184 44 L206 49 Q216 52 216 62 L216 69 Q216 75 209 75 Z"
            fill="url(#mp-car-paint)"
          />
          {/* Vidro escuro contínuo, com coluna escondida e reflexo. */}
          <path
            d="M30 47 C52 41 72 28 99 26.5 L127 26 C144 26.5 157 35 170 45 Z"
            fill="url(#mp-car-glass)"
          />
          <path
            d="M70 33 C80 29 90 28 100 28 L96 32 C86 32 78 34 70 37 Z"
            fill="#FFFFFF"
            fillOpacity="0.18"
          />
          {/* Vinco lateral e saia escura entre as rodas. */}
          <path
            d="M24 58 L204 55"
            stroke="#FFFFFF"
            strokeOpacity="0.28"
            strokeWidth="1.2"
            fill="none"
          />
          <path d="M76 75 L150 75 L148 70.5 L78 70.5 Z" fill="#29263F" fillOpacity="0.45" />
          {/* Recorte da porta e maçaneta embutida. */}
          <line
            x1="114"
            y1="47"
            x2="116"
            y2="70"
            stroke="#29263F"
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />
          <rect x="122" y="51.5" width="11" height="2" rx="1" fill="#FFFFFF" fillOpacity="0.55" />
          {/* Selo de raio na porta da frente. */}
          <path
            d="M146 57 L141.5 63.5 L145 63.5 L143 69 L148.5 61.5 L145 61.5 Z"
            fill="#FFFFFF"
            fillOpacity="0.85"
          />
          {/* Farol em barra de LED, com brilho, e lanterna traseira de ponta a ponta. */}
          <rect x="194" y="49.5" width="21" height="3" rx="1.5" fill="#E8FBFF" />
          <ellipse cx="214" cy="51" rx="6" ry="3" fill="#E8FBFF" fillOpacity="0.35" />
          <rect x="8" y="52" width="13" height="3" rx="1.5" fill="#DA455E" />
        </g>

        {/* Rodas aerodinâmicas: pneu, aro claro e raios que giram. */}
        {[58, 168].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="76" r="15" fill="#29263F" />
            <circle cx={cx} cy="76" r="10.5" fill="#D9DCE3" />
            <g className="mp-car-spin">
              <circle cx={cx} cy="76" r="10.5" fill="none" />
              {SPOKES.map((a) => {
                const rad = (a * Math.PI) / 180;
                return (
                  <line
                    key={a}
                    x1={cx}
                    y1="76"
                    x2={cx + Math.cos(rad) * 9.5}
                    y2={76 + Math.sin(rad) * 9.5}
                    stroke="#6B7080"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                );
              })}
            </g>
            <circle cx={cx} cy="76" r="2.8" fill="#29263F" />
          </g>
        ))}
      </svg>
    </div>
  );
}
