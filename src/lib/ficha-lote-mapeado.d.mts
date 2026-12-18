/** Declaração de tipo do `ficha-lote-mapeado.mjs`, para o front importar com tipo. */

export interface LinhaDoPrecoDoLote {
  days: number;
  label: string;
  total: number;
  perDay: number;
}

export interface PrecoDoLote {
  linhas: LinhaDoPrecoDoLote[];
  /** Data da pesquisa (ISO). */
  researchedAt: string;
}

export interface PerguntaDoLote {
  chave: "preco" | "endereco" | "reserva" | "traslado" | "alternativas";
  question: string;
  answer: string;
}

export function sujeitoDoLote(nome: string, preposicao?: "o" | "de" | "em" | "a"): string;

export function tituloDoLoteMapeado(args: {
  marca: string;
  lugar: string | null;
  temPreco: boolean;
  temAvaliacoes: boolean;
}): string;

export function h1DoLoteMapeado(args: {
  marca: string;
  lugar: string | null;
  temPreco: boolean;
  temAvaliacoes: boolean;
}): string;

export function perguntasDoLoteMapeado(args: {
  nome: string;
  endereco: string | null;
  /** "2,9 km". */
  distanciaTexto: string | null;
  /** Como a frase chama o destino: "Viracopos (VCP)". */
  referencia: string;
  preco: PrecoDoLote | null;
  temReservaNoDestino: boolean;
  /** Parceiros do mesmo destino com reserva online, com o preço já em texto. */
  alternativas?: { nome: string; preco: string | null }[];
}): PerguntaDoLote[];

export function aberturaDoLoteMapeado(args: {
  nome: string;
  distanciaTexto: string | null;
  referencia: string;
  preco: PrecoDoLote | null;
}): string;
