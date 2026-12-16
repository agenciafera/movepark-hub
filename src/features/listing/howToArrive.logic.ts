/**
 * Traslado (PRD-11) — compõe a linha honesta "a cada 15 min · ~6 min ao terminal" a partir
 * dos minutos estruturados. Cada parte é opcional: o parceiro pode informar só a frequência,
 * só o tempo, ou nada (retorna null e o bloco "Como chegar" omite a linha de traslado).
 */
export type ShuttleInfo = {
  frequencyMinutes: number | null;
  toTerminalMinutes: number | null;
};

export function formatShuttle(info: ShuttleInfo): string | null {
  const parts: string[] = [];
  if (info.frequencyMinutes != null && info.frequencyMinutes > 0) {
    parts.push(`a cada ${info.frequencyMinutes} min`);
  }
  if (info.toTerminalMinutes != null && info.toTerminalMinutes > 0) {
    parts.push(`~${info.toTerminalMinutes} min ao terminal`);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * Texto do "Como chegar" da vaga em evidência (docs/specs/chegada-e-video-por-vaga.md). O texto
 * próprio da vaga (`location_parking_type.directions_text`) substitui o da unidade; vazio ou só
 * espaço, vale o da unidade, como antes.
 */
export function textoDeChegada(
  daVaga: string | null | undefined,
  daUnidade: string | null | undefined,
): string | null {
  const vaga = (daVaga ?? "").trim();
  if (vaga !== "") return vaga;
  const unidade = (daUnidade ?? "").trim();
  return unidade !== "" ? unidade : null;
}
