/** Índice circular ao navegar o lightbox (prev/next dão a volta nas pontas). */
export function wrapIndex(current: number, length: number, delta: number): number {
  if (length <= 0) return 0;
  return (current + delta + length) % length;
}

/** Um slot da galeria: o vídeo da vaga, o índice de uma foto ou vazio (placeholder). */
export type SlotDaGaleria = "video" | number | null;

/**
 * Os 5 slots da galeria (1 grande + 4 pequenas no desktop; o mesmo na ordem do carrossel). Com
 * vídeo, ele ocupa o primeiro slot (o grande) e as fotos seguem a partir do segundo, começando
 * pela primeira foto, para nenhuma foto sumir da vista por causa do vídeo.
 */
export function slotsDaGaleria(totalDeFotos: number, temVideo: boolean): SlotDaGaleria[] {
  const fotos = Array.from({ length: Math.max(0, totalDeFotos) }, (_, i) => i);
  const itens: SlotDaGaleria[] = temVideo ? ["video", ...fotos] : fotos;
  return Array.from({ length: 5 }, (_, i) => itens[i] ?? null);
}
