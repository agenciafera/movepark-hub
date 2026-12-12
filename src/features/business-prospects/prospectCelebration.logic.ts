import type { ProspectStatus } from "@/types/domain";

/**
 * Comemoração da venda (12/12/2026): quando um lead vai para Fechado, toca uma buzina e cai
 * confete na tela de quem moveu. Vale para o arrastar no kanban e para o seletor de etapa do
 * painel do lead, que avisam por um evento da janela; quem desenha a festa é
 * `ProspectCelebration`, montado uma vez no quadro.
 *
 * A buzina é sintetizada na hora pelo Web Audio (nenhum arquivo de áudio para baixar nem licença
 * para conferir).
 */

export const PROSPECT_WON_EVENT = "prospect:won";

export type ProspectWonDetail = {
  /** Nome do lead. */
  name: string;
  /** Nome (ou e-mail) do responsável pelo lead, para o parabéns. Sem responsável, null. */
  responsible: string | null;
};

/** Só comemora a entrada em Fechado: reabrir ou mexer num lead que já estava fechado não conta. */
export function isWin(from: ProspectStatus | null | undefined, to: ProspectStatus): boolean {
  return to === "ganho" && from !== "ganho";
}

export function celebrateWin(name: string, responsible: string | null = null): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<ProspectWonDetail>(PROSPECT_WON_EVENT, { detail: { name, responsible } }),
  );
}

/**
 * Primeiro nome para o parabéns: "Leonardo Henrique de Souza" vira "Leonardo". Quem não tem nome
 * no perfil chega como e-mail, e aí vale o começo dele.
 */
export function firstName(value: string | null | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;
  const base = v.includes("@") ? v.split("@")[0] : v.split(/\s+/)[0];
  return base || null;
}

/** Frase do selo: "Mandou bem demais, Peu." Lead sem responsável fica sem nome. */
export function cheerLine(responsible: string | null | undefined): string {
  const n = firstName(responsible);
  return n ? `Mandou bem demais, ${n}.` : "Mandou bem demais!";
}

// ── Buzina ──────────────────────────────────────────────────────────────────

type AudioCtor = typeof AudioContext;

let audioCtx: AudioContext | null = null;

function audioConstructor(): AudioCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * Cria (ou retoma) o contexto de áudio. Chamada no gesto do usuário (soltar o card, escolher a
 * etapa), porque o navegador só deixa tocar som depois de uma interação; a buzina toca quando o
 * banco confirma a mudança.
 */
export function primeAudio(): AudioContext | null {
  const Ctor = audioConstructor();
  if (!Ctor) return null;
  try {
    audioCtx ??= new Ctor();
    if (audioCtx.state === "suspended") void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

/** Curva de saturação leve: deixa a onda "rasgada" como a de uma buzina de ar. */
function saturation(amount = 18): Float32Array<ArrayBuffer> {
  const n = 1024;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((1 + amount) * x) / (1 + amount * Math.abs(x));
  }
  return curve;
}

/** Os três toques da buzina: dois curtos e um longo. Em segundos, a partir do início. */
export const HORN_BLASTS: readonly (readonly [start: number, length: number])[] = [
  [0, 0.16],
  [0.22, 0.16],
  [0.44, 0.8],
];

/** Notas sobrepostas de cada toque (Hz) e o desafino de cada uma (cents), para soar encorpado. */
const HORN_VOICES: readonly (readonly [freq: number, detune: number])[] = [
  [440, -7],
  [440, 8],
  [659, 0],
  [880, 4],
];

export function playAirHorn(ctx: AudioContext | null = primeAudio()): boolean {
  if (!ctx) return false;
  try {
    const t0 = ctx.currentTime + 0.03;
    const out = ctx.createGain();
    out.gain.value = 0.3;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 3200;
    const shaper = ctx.createWaveShaper();
    shaper.curve = saturation();
    lowpass.connect(shaper);
    shaper.connect(out);
    out.connect(ctx.destination);

    for (const [start, length] of HORN_BLASTS) {
      const s = t0 + start;
      const e = s + length;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, s);
      env.gain.exponentialRampToValueAtTime(1, s + 0.02);
      env.gain.setValueAtTime(1, e - 0.06);
      env.gain.exponentialRampToValueAtTime(0.0001, e);
      env.connect(lowpass);
      for (const [freq, detune] of HORN_VOICES) {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        // Começa um pouco abaixo e sobe: é o "engasgo" do ar no começo da buzinada.
        osc.frequency.setValueAtTime(freq * 0.9, s);
        osc.frequency.exponentialRampToValueAtTime(freq, s + 0.05);
        osc.detune.value = detune;
        const voice = ctx.createGain();
        voice.gain.value = 0.22;
        osc.connect(voice);
        voice.connect(env);
        osc.start(s);
        osc.stop(e + 0.02);
      }
    }
    return true;
  } catch {
    return false;
  }
}

// ── Confete ─────────────────────────────────────────────────────────────────

/** Cores da marca e de festa. */
export const CONFETTI_COLORS = ["#5D5FEF", "#DA455E", "#A6DBDF", "#F5A623", "#22C55E", "#29263F"];

export type ConfettiPiece = {
  /** Posição horizontal de partida, em % da largura. */
  left: number;
  /** Deriva lateral durante a queda, em vw (negativo vai para a esquerda). */
  drift: number;
  delay: number;
  duration: number;
  color: string;
  rotate: number;
  width: number;
  height: number;
  round: boolean;
};

export function makeConfetti(count: number, rand: () => number = Math.random): ConfettiPiece[] {
  return Array.from({ length: count }, (_, i) => ({
    left: Math.round(rand() * 100),
    drift: Math.round((rand() - 0.5) * 24),
    delay: Math.round(rand() * 600),
    duration: 2200 + Math.round(rand() * 1600),
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    rotate: Math.round(360 + rand() * 720),
    width: 6 + Math.round(rand() * 6),
    height: 8 + Math.round(rand() * 8),
    round: rand() < 0.25,
  }));
}

/** Quanto tempo a festa fica na tela (ms): a queda mais longa mais o atraso máximo. */
export const CELEBRATION_MS = 4400;
