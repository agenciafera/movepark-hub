/**
 * Lógica pura dos chips de distância por terminal (sem React), testável.
 *
 * Cada chip abre uma explicação curta com o link do trajeto. Os chips eram tocados sem
 * resposta (Clarity, nov/2026): quem toca na distância quer o caminho até o terminal.
 */

export type TrajetoAteTerminal = {
  /** Coordenadas da unidade, origem do trajeto. */
  latitude: number | null;
  longitude: number | null;
  /** Nome do terminal, como está no catálogo ("Terminal 2"). */
  terminal: string;
  /** Nome do aeroporto, para o Google resolver o terminal certo. */
  destino: string | null;
};

/**
 * Link de rota do Google Maps da unidade até o terminal. Nulo sem coordenadas da unidade:
 * sem origem, o Google partiria de onde a pessoa está, e o número do chip é outro.
 *
 * O terminal vai por nome, com o aeroporto junto ("Terminal 2, Aeroporto Internacional de
 * Guarulhos"), porque o catálogo de pontos não expõe coordenadas para o cliente.
 */
export function hrefDoTrajeto(t: TrajetoAteTerminal): string | null {
  if (t.latitude == null || t.longitude == null) return null;
  const destination = t.destino ? `${t.terminal}, ${t.destino}` : t.terminal;
  const p = new URLSearchParams({
    api: "1",
    origin: `${t.latitude},${t.longitude}`,
    destination,
    travelmode: "driving",
  });
  return `https://www.google.com/maps/dir/?${p.toString()}`;
}

/**
 * A frase da van no diálogo do terminal. Nula quando a unidade não informa nada: o diálogo
 * então fala só da distância, sem inventar transfer.
 */
export function fraseDoTransfer(min: number | null, freq: number | null): string | null {
  if (min == null && freq == null) return null;
  if (min != null && freq != null) {
    return `A van do estacionamento leva cerca de ${min} min até o terminal e sai a cada ${freq} min.`;
  }
  if (min != null) return `A van do estacionamento leva cerca de ${min} min até o terminal.`;
  return `A van do estacionamento sai a cada ${freq} min.`;
}
