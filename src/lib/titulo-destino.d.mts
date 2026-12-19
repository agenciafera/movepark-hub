/** Declaração de tipo do `titulo-destino.mjs`, para o front importar com tipo. */

export interface DestinoDoTitulo {
  seo_label?: string | null;
  short_name?: string | null;
  name?: string | null;
  type?: string | null;
}

export declare function tituloDestinoComPreco(
  dest: DestinoDoTitulo,
  preco: { perDayText: string; days: number; semPreco?: string },
): string;
