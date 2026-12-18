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

/** Um lote mapeado do destino, no formato que os blocos em Markdown leem. */
export interface LoteParaMarkdown {
  id: string;
  /** Nome de exibição, sem a razão social. */
  nome: string;
  /** Nome como está no banco: é nele que se reconhece o estacionamento oficial. */
  nomeBruto: string;
  /** `/estacionamentos/<destino>/<lote>`. */
  caminho: string;
  distanciaKm: number | null;
  preco: PrecoDoLote | null;
}

export function blocosDoLoteEmMarkdown(args: {
  nome: string;
  referencia: string;
  siteUrl: string;
  /** Caminho da tabela de preços do destino, ou nulo. */
  caminhoDaTabela: string | null;
  lote: LoteParaMarkdown & {
    latitude: number | null;
    longitude: number | null;
    placeId?: string | null;
    google: { rating: number | null; count: number; lidoEm: string | null } | null;
  };
  /** Todos os lotes mapeados do destino, o próprio incluído. */
  lotes: LoteParaMarkdown[];
  /** Unidades do índice de preço do destino, como vêm do índice. */
  unidades: unknown[];
}): string[];
