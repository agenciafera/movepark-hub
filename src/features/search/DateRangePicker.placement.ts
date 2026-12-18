/**
 * Onde o painel de datas abre no tablet e no desktop (no celular ele é uma folha em
 * tela cheia e nada disto se aplica).
 *
 * O painel tem cerca de 490px com mês de cinco semanas e 536px com mês de seis. Preso
 * em "sempre para baixo", ele só cabia com o campo no topo da janela: no card lateral
 * da ficha, em 1366x768, sobravam 28 dos 35 dias; em 1280x720, 21; e com o campo perto
 * da base da janela, nenhum. O resto ficava atrás do rodapé, numa rolagem interna.
 *
 * A regra agora é: o painel abre inteiro sempre que a janela comporta a altura dele.
 * A ordem de tentativa depende de quem chama:
 *
 *   - "beside" (card lateral da ficha): ao lado do campo, à esquerda e depois à
 *     direita. De lado, o Radix desliza o painel na vertical até caber, então a
 *     posição do campo na janela deixa de importar, e o card (preço, total, botão)
 *     segue visível enquanto a pessoa escolhe a data.
 *   - "below" (barra de busca): embaixo do campo, como sempre foi.
 *
 * Quando a preferência não cabe, as duas caem na mesma escada: embaixo, em cima e,
 * por último, embaixo com o painel subindo por cima do campo o quanto falta para
 * caber. Só quando a janela é mais baixa que o próprio painel é que volta o teto de
 * altura com rolagem interna (`fits: false`).
 */

export type PanelPlacementPreference = "below" | "beside";

export type PanelSide = "bottom" | "top" | "left" | "right";

/** Retângulo em coordenadas da janela, como o `getBoundingClientRect`. */
export type Box = { top: number; bottom: number; left: number; right: number };

export type Size = { width: number; height: number };

export type PanelPlacement = {
  side: PanelSide;
  /** Distância entre o campo e o painel. Negativa quando o painel cobre o campo. */
  sideOffset: number;
  /** O painel sobe por cima do campo porque não coube inteiro em nenhum dos lados. */
  overlapsAnchor: boolean;
  /** `false` só quando a janela é mais baixa que o painel: aí vale o teto com rolagem. */
  fits: boolean;
};

/** Respiro entre o campo e o painel. */
export const PANEL_GAP = 8;
/** Respiro mínimo entre o painel e a borda da janela. */
export const VIEWPORT_MARGIN = 8;

/**
 * Tamanho do painel antes de ele existir no DOM para ser medido: o pior caso, com mês
 * de seis semanas (calendário 368 + horários 105 + rodapé 61 + borda).
 */
export const PANEL_SIZE_ESTIMATE: Size = { width: 306, height: 536 };

export const DEFAULT_PLACEMENT: PanelPlacement = {
  side: "bottom",
  sideOffset: PANEL_GAP,
  overlapsAnchor: false,
  fits: true,
};

export function choosePanelPlacement({
  anchor,
  viewport,
  panel = PANEL_SIZE_ESTIMATE,
  preference = "below",
}: {
  anchor: Box;
  viewport: Size;
  panel?: Size;
  preference?: PanelPlacementPreference;
}): PanelPlacement {
  const used = PANEL_GAP + VIEWPORT_MARGIN;
  const roomBelow = viewport.height - anchor.bottom - used;
  const roomAbove = anchor.top - used;
  const roomLeft = anchor.left - used;
  const roomRight = viewport.width - anchor.right - used;
  const fitsInViewport = viewport.height - 2 * VIEWPORT_MARGIN >= panel.height;

  const at = (side: PanelSide): PanelPlacement => ({ ...DEFAULT_PLACEMENT, side });

  if (preference === "beside" && fitsInViewport) {
    if (roomLeft >= panel.width) return at("left");
    if (roomRight >= panel.width) return at("right");
  }
  if (roomBelow >= panel.height) return at("bottom");
  if (roomAbove >= panel.height) return at("top");

  if (fitsInViewport) {
    // Encosta a base do painel na margem de baixo da janela. O arredondamento é para
    // baixo: meio pixel a mais já contaria como estouro.
    const top = Math.floor(viewport.height - VIEWPORT_MARGIN - panel.height);
    return {
      side: "bottom",
      sideOffset: Math.min(PANEL_GAP, top - Math.ceil(anchor.bottom)),
      overlapsAnchor: true,
      fits: true,
    };
  }

  return { ...at(roomBelow >= roomAbove ? "bottom" : "top"), fits: false };
}

export function samePlacement(a: PanelPlacement, b: PanelPlacement): boolean {
  return (
    a.side === b.side &&
    a.sideOffset === b.sideOffset &&
    a.overlapsAnchor === b.overlapsAnchor &&
    a.fits === b.fits
  );
}
