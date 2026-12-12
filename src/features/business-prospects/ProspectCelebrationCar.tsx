/** Quanto o carrinho leva para atravessar a tela (ms) e quanto espera para entrar. */
export const CAR_DRIVE_MS = 2800;
export const CAR_DELAY_MS = 250;

/**
 * O carrinho da venda: atravessa a parte de baixo da tela da esquerda para a direita enquanto o
 * confete cai, com as rodas girando, um quique leve na carroceria, a fumacinha do escapamento e
 * uma bandeirinha no teto. Desenho em SVG nas cores da marca, sem arquivo para baixar. Quem decide
 * se ele aparece (reduzir movimento desliga) é `ProspectCelebration`.
 */
export function ProspectCelebrationCar() {
  return (
    <div
      data-testid="prospect-celebration-car"
      aria-hidden
      className="absolute left-0"
      style={{
        bottom: "9vh",
        width: "clamp(150px, 17vw, 240px)",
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
          50% { transform: translateY(-2px); }
        }
        @keyframes mp-won-spin {
          to { transform: rotate(360deg); }
        }
        @keyframes mp-won-puff {
          0% { transform: translate(0, 0) scale(0.4); opacity: 0.7; }
          100% { transform: translate(-26px, -10px) scale(1.4); opacity: 0; }
        }
        @keyframes mp-won-flag {
          0%, 100% { transform: skewY(0deg) scaleX(1); }
          50% { transform: skewY(-8deg) scaleX(0.85); }
        }
        @keyframes mp-won-lines {
          0% { stroke-dashoffset: 0; }
          100% { stroke-dashoffset: -40; }
        }
        .mp-car-spin { transform-box: fill-box; transform-origin: center; animation: mp-won-spin 380ms linear infinite; }
        .mp-car-body { animation: mp-won-bounce 260ms ease-in-out infinite; }
        .mp-car-puff { transform-box: fill-box; transform-origin: center; animation: mp-won-puff 700ms ease-out infinite; }
        .mp-car-flag { transform-box: fill-box; transform-origin: left center; animation: mp-won-flag 300ms ease-in-out infinite; }
        .mp-car-lines { stroke-dasharray: 14 26; animation: mp-won-lines 300ms linear infinite; }
      `}</style>
      <svg viewBox="-60 0 280 100" className="block h-auto w-full overflow-visible">
        {/* Linhas de velocidade atrás do carro. */}
        <g
          className="mp-car-lines"
          stroke="#29263F"
          strokeOpacity="0.35"
          strokeLinecap="round"
          strokeWidth="3"
        >
          <line x1="-56" y1="40" x2="2" y2="40" />
          <line x1="-44" y1="54" x2="2" y2="54" />
          <line x1="-52" y1="66" x2="2" y2="66" />
        </g>

        {/* Fumacinha do escapamento. */}
        <circle className="mp-car-puff" cx="4" cy="70" r="5" fill="#29263F" fillOpacity="0.25" />
        <circle
          className="mp-car-puff"
          cx="4"
          cy="70"
          r="4"
          fill="#29263F"
          fillOpacity="0.2"
          style={{ animationDelay: "350ms" }}
        />

        {/* Sombra no chão. */}
        <ellipse cx="112" cy="91" rx="96" ry="4" fill="#29263F" fillOpacity="0.15" />

        <g className="mp-car-body">
          {/* Antena e bandeirinha. */}
          <line
            x1="132"
            y1="19"
            x2="138"
            y2="0"
            stroke="#29263F"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path className="mp-car-flag" d="M137 1 L158 5 L136 10 Z" fill="#DA455E" />

          {/* Carroceria. */}
          <path
            d="M16 76 Q10 76 10 68 L10 58 Q10 49 21 48 L58 45 L82 23 Q86 19 92 19 L138 19 Q145 19 150 24 L174 47 L200 51 Q212 53 212 63 L212 70 Q212 76 206 76 Z"
            fill="#5D5FEF"
          />
          {/* Vidros. */}
          <path d="M66 46 L86 26 Q88 24 92 24 L110 24 L110 46 Z" fill="#A6DBDF" />
          <path d="M116 24 L136 24 Q141 24 144 28 L162 46 L116 46 Z" fill="#A6DBDF" />
          {/* Porta e maçaneta. */}
          <line
            x1="113"
            y1="48"
            x2="113"
            y2="72"
            stroke="#29263F"
            strokeOpacity="0.3"
            strokeWidth="1.5"
          />
          <rect x="120" y="54" width="9" height="2.5" rx="1.25" fill="#29263F" fillOpacity="0.4" />
          {/* Farol e lanterna. */}
          <rect x="204" y="57" width="8" height="6" rx="2" fill="#F5A623" />
          <rect x="10" y="55" width="5" height="7" rx="1.5" fill="#DA455E" />
        </g>

        {/* Rodas: pneu, calota e raios que giram. */}
        {[56, 170].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy="76" r="15" fill="#29263F" />
            <circle cx={cx} cy="76" r="7.5" fill="#E5E7EB" />
            <g className="mp-car-spin">
              <circle cx={cx} cy="76" r="7.5" fill="none" />
              <line x1={cx - 7} y1="76" x2={cx + 7} y2="76" stroke="#29263F" strokeWidth="2" />
              <line x1={cx} y1="69" x2={cx} y2="83" stroke="#29263F" strokeWidth="2" />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
