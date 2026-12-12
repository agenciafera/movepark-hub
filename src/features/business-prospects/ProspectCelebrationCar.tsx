import type { CSSProperties } from "react";

/** Quanto o monster truck leva para atravessar a tela (ms) e quanto espera para entrar. */
export const CAR_DRIVE_MS = 1700;
export const CAR_DELAY_MS = 150;

/**
 * Curva da aceleração: começa rodando devagar e termina rápida (ease-in). A mesma curva move o
 * caminhão e gira as rodas, então o giro acompanha a distância percorrida.
 */
const THROTTLE = "cubic-bezier(.32,.22,.8,.6)";

/** Rodas: centro (x) e raio, no sistema do desenho. O eixo traseiro é o pivô do empinar. */
const REAR_X = 60;
const FRONT_X = 176;
const AXLE_Y = 100;
const WHEEL_R = 26;

/**
 * O monster truck da venda: entra pela esquerda na parte de baixo da tela e vai acelerando sem parar
 * até sumir pela direita; conforme ganha velocidade, a frente sobe e ele termina empinado sobre a
 * roda traseira, levantando poeira e com linhas de velocidade atrás. Pneus gigantes com cravo,
 * suspensão alta com amortecedor laranja, barra de luz no teto e bandeirinha na caçamba. Desenho
 * original em SVG nas cores da marca, sem arquivo para baixar.
 *
 * Andar (translateX), girar as rodas, empinar (rotate no eixo traseiro) e a poeira são animações
 * com a mesma duração e o mesmo atraso, então andam juntas: a aceleração é a causa e o empinar, a
 * consequência, subindo em curva suave de 10% a 76% do trajeto. Quem decide se ele aparece
 * (reduzir movimento desliga) é `ProspectCelebration`.
 */
export function ProspectCelebrationCar() {
  const sync = `${CAR_DRIVE_MS}ms ${CAR_DELAY_MS}ms both`;
  return (
    <div
      data-testid="prospect-celebration-car"
      aria-hidden
      className="absolute left-0"
      style={{
        bottom: "7vh",
        width: "clamp(180px, 20vw, 290px)",
        transform: "translateX(-102%)",
        animation: `mp-won-drive ${sync} ${THROTTLE}`,
      }}
    >
      <style>{`
        @keyframes mp-won-drive {
          0% { transform: translateX(-102%); }
          100% { transform: translateX(calc(100vw + 30%)); }
        }
        @keyframes mp-won-wheel-roll {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(4320deg); }
        }
        @keyframes mp-won-wheelie {
          0%, 10% { transform: rotate(0deg); animation-timing-function: cubic-bezier(.45,0,.55,1); }
          76% { transform: rotate(-24deg); animation-timing-function: ease-in-out; }
          100% { transform: rotate(-21deg); }
        }
        @keyframes mp-won-thrust {
          0%, 8% { opacity: 0; }
          50%, 100% { opacity: 1; }
        }
        @keyframes mp-won-bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-2.5px); }
        }
        @keyframes mp-won-dust {
          0% { transform: translate(0, 0) scale(0.5); opacity: 0.8; }
          100% { transform: translate(-38px, -16px) scale(1.6); opacity: 0; }
        }
        @keyframes mp-won-flag {
          0%, 100% { transform: skewY(0deg) scaleX(1); }
          50% { transform: skewY(-10deg) scaleX(0.8); }
        }
        @keyframes mp-won-lines {
          0% { stroke-dashoffset: 0; }
          100% { stroke-dashoffset: -40; }
        }
        .mp-truck-wheelie { transform-box: view-box; transform-origin: ${REAR_X}px ${AXLE_Y}px; animation: mp-won-wheelie ${sync}; }
        .mp-truck-thrust { animation: mp-won-thrust ${sync} linear; }
        .mp-truck-body { animation: mp-won-bounce 240ms ease-in-out infinite; }
        .mp-truck-spin { transform-box: fill-box; transform-origin: center; animation: mp-won-wheel-roll ${sync} ${THROTTLE}; }
        .mp-truck-dust { transform-box: fill-box; transform-origin: center; animation: mp-won-dust 520ms ease-out infinite; }
        .mp-truck-flag { transform-box: fill-box; transform-origin: left center; animation: mp-won-flag 280ms ease-in-out infinite; }
        .mp-truck-lines { stroke-dasharray: 14 26; animation: mp-won-lines 260ms linear infinite; }
      `}</style>
      <svg viewBox="-72 -14 290 146" className="block h-auto w-full overflow-visible">
        <defs>
          <linearGradient id="mp-truck-paint" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#7C7EF7" />
            <stop offset="0.55" stopColor="#5D5FEF" />
            <stop offset="1" stopColor="#4446C9" />
          </linearGradient>
        </defs>

        {/* Sombra no chão (não empina junto). */}
        <ellipse cx="118" cy="128" rx="96" ry="4.5" fill="#29263F" fillOpacity="0.15" />

        {/* Cresce com a velocidade: linhas de velocidade e poeira saindo da roda traseira. */}
        <g className="mp-truck-thrust">
          <g
            className="mp-truck-lines"
            stroke="#5D5FEF"
            strokeOpacity="0.45"
            strokeLinecap="round"
            strokeWidth="3.5"
          >
            <line x1="-68" y1="58" x2="-6" y2="58" />
            <line x1="-56" y1="80" x2="-6" y2="80" />
            <line x1="-64" y1="102" x2="-6" y2="102" />
          </g>
          {[
            { cx: REAR_X - 18, r: 7, delay: 0 },
            { cx: REAR_X - 10, r: 5.5, delay: 170 },
            { cx: REAR_X - 24, r: 4.5, delay: 340 },
          ].map((d) => (
            <circle
              key={d.delay}
              className="mp-truck-dust"
              cx={d.cx}
              cy="122"
              r={d.r}
              fill="#9C8562"
              fillOpacity="0.6"
              style={{ animationDelay: `${d.delay}ms` } as CSSProperties}
            />
          ))}
        </g>

        <g className="mp-truck-wheelie">
          {/* Suspensão: braços escuros e amortecedores laranja. */}
          <g strokeLinecap="round">
            <line x1={REAR_X} y1={AXLE_Y} x2="40" y2="62" stroke="#29263F" strokeWidth="4" />
            <line x1={REAR_X} y1={AXLE_Y} x2="84" y2="62" stroke="#29263F" strokeWidth="4" />
            <line x1={REAR_X + 6} y1="94" x2="70" y2="60" stroke="#F5A623" strokeWidth="6" />
            <line x1={FRONT_X} y1={AXLE_Y} x2="152" y2="62" stroke="#29263F" strokeWidth="4" />
            <line x1={FRONT_X} y1={AXLE_Y} x2="196" y2="62" stroke="#29263F" strokeWidth="4" />
            <line x1={FRONT_X - 6} y1="94" x2="166" y2="60" stroke="#F5A623" strokeWidth="6" />
            <line
              x1={REAR_X}
              y1={AXLE_Y}
              x2={FRONT_X}
              y2={AXLE_Y}
              stroke="#29263F"
              strokeWidth="3"
              strokeOpacity="0.6"
            />
          </g>

          <g className="mp-truck-body">
            {/* Mastro e bandeirinha na caçamba. */}
            <line
              x1="26"
              y1="38"
              x2="20"
              y2="10"
              stroke="#29263F"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path className="mp-truck-flag" d="M20.5 10.5 L42 15 L19.5 20 Z" fill="#DA455E" />

            {/* Picape alta: caçamba, cabine e capô. */}
            <path
              d="M20 64 Q14 64 14 58 L14 42 Q14 38 18 38 L80 37 L88 14 Q90 9 96 9 L130 9 Q136 9 140 14 L154 34 L198 38 Q208 39 208 48 L208 58 Q208 64 202 64 Z"
              fill="url(#mp-truck-paint)"
            />
            {/* Para-choques escuros. */}
            <rect x="200" y="54" width="14" height="8" rx="2.5" fill="#29263F" />
            <rect x="8" y="54" width="12" height="8" rx="2.5" fill="#29263F" />
            {/* Janela da cabine com coluna. */}
            <path d="M95 16 Q96 14 99 14 L128 14 Q132 14 134 17 L145 33 L92 33 Z" fill="#2A2742" />
            <line x1="114" y1="14" x2="114" y2="33" stroke="url(#mp-truck-paint)" strokeWidth="3" />
            <path d="M100 17 L110 17 L105 24 L98 24 Z" fill="#FFFFFF" fillOpacity="0.2" />
            {/* Divisão caçamba/cabine, faixa lateral e maçaneta. */}
            <line
              x1="82"
              y1="38"
              x2="82"
              y2="62"
              stroke="#29263F"
              strokeOpacity="0.3"
              strokeWidth="1.5"
            />
            <path d="M20 50 L204 48" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="3" />
            <rect
              x="120"
              y="40"
              width="10"
              height="2.5"
              rx="1.25"
              fill="#29263F"
              fillOpacity="0.4"
            />
            {/* Barra de luz no teto, farol e lanterna. */}
            <rect x="98" y="3" width="30" height="4.5" rx="2" fill="#F5A623" />
            <rect x="201" y="41" width="7" height="6" rx="1.5" fill="#FFE9A8" />
            <rect x="14" y="41" width="4" height="7" rx="1" fill="#DA455E" />
          </g>

          {/* Pneus gigantes: borracha, cravos que giram e roda clara. */}
          {[REAR_X, FRONT_X].map((cx) => (
            <g key={cx}>
              <circle cx={cx} cy={AXLE_Y} r={WHEEL_R} fill="#29263F" />
              <g className="mp-truck-spin">
                <circle
                  cx={cx}
                  cy={AXLE_Y}
                  r={WHEEL_R - 4}
                  fill="none"
                  stroke="#55516F"
                  strokeWidth="7"
                  strokeDasharray="6 5.5"
                />
                <circle cx={cx} cy={AXLE_Y} r="12" fill="#D9DCE3" />
                {[0, 60, 120].map((a) => (
                  <line
                    key={a}
                    x1={cx - 11 * Math.cos((a * Math.PI) / 180)}
                    y1={AXLE_Y - 11 * Math.sin((a * Math.PI) / 180)}
                    x2={cx + 11 * Math.cos((a * Math.PI) / 180)}
                    y2={AXLE_Y + 11 * Math.sin((a * Math.PI) / 180)}
                    stroke="#8A8EA0"
                    strokeWidth="2.4"
                  />
                ))}
              </g>
              <circle cx={cx} cy={AXLE_Y} r="4" fill="#29263F" />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}
