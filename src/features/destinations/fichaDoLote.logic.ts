/**
 * O conteúdo próprio da ficha do lote MAPEADO (ADR-010), além do resumo e da tabela de preço.
 *
 * Por que existe (atividade do ClickUp `17tn9eadx4u`, 18/12/2026): a ficha do Bandeira Park teve
 * 2.029 impressões e 3 cliques em 27 dias, e quem entrava rolava até cinco comentários do Google
 * antes de ver onde dava para reservar. A página tinha o dado (preço pesquisado, distância, nota,
 * os parceiros do aeroporto), mas não o cruzava: não dizia como o lote fica contra os vizinhos,
 * contra o estacionamento oficial, nem de onde vinha cada número.
 *
 * Tudo aqui é lógica pura sobre dado que já existe. Nenhum texto é escrito à mão por lote: o
 * modelo vale para as ~130 fichas, e a que não tem o dado só não ganha o bloco.
 *
 * O que este arquivo NÃO faz, e cada item é regra do projeto:
 * - promessa de reserva, traslado, horário ou vaga coberta do lote (ADR-009/ADR-010). O que
 *   ninguém conferiu aparece como "não conferido", nunca como afirmação;
 * - `Offer` com o preço pesquisado (ADR-010) e telefone (Q-021);
 * - cálculo de distância (ADR-001): os km chegam prontos do PostGIS, aqui só se compara.
 */

import type { ProspectCard } from "@/types/domain";
import { formatBRL, formatDate, formatDistance } from "@/lib/format";
import { carUnits, INDEX_DURATIONS, type PriceUnit } from "@/features/price-index/priceIndex.logic";
import { PRECO_PESQUISADO_TTL_DIAS } from "@/features/destinations/destinoPrices.logic";
import { nomeDeExibicaoDoLote } from "@/features/destinations/loteMapeado.logic";
import {
  precoPesquisado,
  type PrecoPesquisado,
} from "@/features/destinations/loteMapeadoPreco.logic";
import {
  textoDaPosicao,
  type ComparativoDoDestino,
  type OrigemDoDado,
  type PontosDaFicha,
} from "@/features/listing/fichaConteudo.logic";
import { marcaDaFicha } from "@/lib/seo";
import { caminhoFicha } from "@/lib/urls";

// ---------------------------------------------------------------------------
// Lado a lado: o lote, os parceiros com reserva online e o estacionamento oficial
// ---------------------------------------------------------------------------

/** Quantos parceiros entram na tabela: mais que isso ela não cabe no celular. */
export const PARCEIROS_NO_LADO_A_LADO = 3;

export type ColunaLadoALado = {
  nome: string;
  /** Caminho da ficha. Nulo na coluna do próprio lote. */
  caminho: string | null;
  tipo: "lote" | "parceiro" | "oficial";
  /** Total da estadia em cada duração de `dias`, na mesma ordem. */
  totais: (number | null)[];
  /** Data da pesquisa (ISO) no lote e no oficial. No parceiro o preço é o do motor hoje. */
  conferidoEm: string | null;
};

export type LadoALado = {
  dias: number[];
  colunas: ColunaLadoALado[];
};

/** O estacionamento oficial do destino é um lote mapeado que se chama assim. */
function ehOficial(p: ProspectCard): boolean {
  return /\boficia(l|is)\b/i.test(p.name);
}

/**
 * A tabela de 1, 7, 15 e 30 diárias com o lote ao lado de quem reserva online e do
 * estacionamento oficial do destino.
 *
 * Só as durações em que o lote tem preço pesquisado viram linha, e só existe tabela com pelo
 * menos uma coluna além da dele: comparar o lote com ele mesmo não é comparativo. Parceiro entra
 * com a vaga de carro mais barata, a mesma régua da tabela do destino.
 */
export function ladoALado(args: {
  prospect: ProspectCard;
  /** Caminho da ficha do lote, para ele não virar a própria coluna de comparação. */
  loteAtual: string;
  destinoSlug: string;
  prospects: ProspectCard[];
  unidades: PriceUnit[];
  now?: Date;
}): LadoALado | null {
  const now = args.now ?? new Date();
  const meu = precoPesquisado(args.prospect, now);
  if (!meu) return null;
  const dias = INDEX_DURATIONS.filter((d) => meu.linhas.some((l) => l.days === d));
  if (dias.length === 0) return null;
  const totaisDe = (p: PrecoPesquisado) =>
    dias.map((d) => p.linhas.find((l) => l.days === d)?.total ?? null);

  // Parceiros: uma coluna por ficha, com o menor total de carro em cada duração.
  const porFicha = new Map<string, { nome: string; totais: (number | null)[] }>();
  for (const u of carUnits(args.unidades)) {
    if (!u.public_path || u.public_path === args.loteAtual) continue;
    const atual = porFicha.get(u.public_path) ?? {
      nome: marcaDaFicha({ publicName: u.location_public_name, companyName: u.company_name }),
      totais: dias.map(() => null as number | null),
    };
    dias.forEach((d, i) => {
      const total = u.prices.find((p) => p.days === d)?.total ?? null;
      if (total == null || total <= 0) return;
      if (atual.totais[i] == null || total < atual.totais[i]!) atual.totais[i] = total;
    });
    porFicha.set(u.public_path, atual);
  }
  // Ordem pela primeira duração em que há preço: o mais barato fica ao lado do lote.
  const chave = (t: (number | null)[]) => t.find((v) => v != null) ?? Infinity;
  const parceiros: ColunaLadoALado[] = [...porFicha.entries()]
    .filter(([, v]) => v.totais.some((t) => t != null))
    .sort(
      ([, a], [, b]) => chave(a.totais) - chave(b.totais) || a.nome.localeCompare(b.nome, "pt-BR"),
    )
    .slice(0, PARCEIROS_NO_LADO_A_LADO)
    .map(([caminho, v]) => ({
      nome: v.nome,
      caminho,
      tipo: "parceiro" as const,
      totais: v.totais,
      conferidoEm: null,
    }));

  const oficiais: ColunaLadoALado[] = [];
  if (!ehOficial(args.prospect)) {
    const oficial = args.prospects.find((p) => p.id !== args.prospect.id && ehOficial(p));
    const pesquisa = oficial ? precoPesquisado(oficial, now) : null;
    if (oficial && pesquisa) {
      const totais = totaisDe(pesquisa);
      if (totais.some((t) => t != null)) {
        oficiais.push({
          nome: nomeDeExibicaoDoLote(oficial.name),
          caminho:
            oficial.public_path ??
            caminhoFicha(args.destinoSlug, oficial.public_slug ?? oficial.slug),
          tipo: "oficial",
          totais,
          conferidoEm: pesquisa.researchedAt,
        });
      }
    }
  }

  if (parceiros.length === 0 && oficiais.length === 0) return null;
  return {
    dias,
    colunas: [
      {
        nome: nomeDeExibicaoDoLote(args.prospect.name),
        caminho: null,
        tipo: "lote",
        totais: totaisDe(meu),
        conferidoEm: meu.researchedAt,
      },
      ...parceiros,
      ...oficiais,
    ],
  };
}

const rotuloDeDias = (d: number) => (d === 1 ? "1 diária" : `${d} diárias`);

/**
 * A frase que diz, em número, quanto o lote sai contra o estacionamento oficial: é a conta que
 * a pessoa faz de cabeça e o trecho que um buscador cita. Usa a semana quando existe, senão a
 * primeira duração em que os dois têm preço. Sem oficial na tabela, não existe.
 */
export function fraseContraOOficial(tabela: LadoALado | null): string | null {
  if (!tabela) return null;
  const lote = tabela.colunas.find((c) => c.tipo === "lote");
  const oficial = tabela.colunas.find((c) => c.tipo === "oficial");
  if (!lote || !oficial) return null;
  const comOsDois = tabela.dias
    .map((d, i) => ({ d, meu: lote.totais[i], dele: oficial.totais[i] }))
    .filter((x): x is { d: number; meu: number; dele: number } => x.meu != null && x.dele != null);
  const linha = comOsDois.find((x) => x.d === 7) ?? comOsDois[0];
  if (!linha) return null;
  const diferenca = Math.round((linha.dele - linha.meu) * 100) / 100;
  const base = `Em ${rotuloDeDias(linha.d)}, ${lote.nome} sai por ${formatBRL(linha.meu)} e ${oficial.nome}, por ${formatBRL(linha.dele)}`;
  if (diferenca > 0) return `${base}: ${formatBRL(diferenca)} a menos, pelos preços pesquisados.`;
  if (diferenca < 0) return `${base}: ${formatBRL(-diferenca)} a mais, pelos preços pesquisados.`;
  return `${base}: o mesmo valor, pelos preços pesquisados.`;
}

// ---------------------------------------------------------------------------
// Pontos fortes e pontos de atenção
// ---------------------------------------------------------------------------

/** Nota do Google que conta como ponto forte, e o mínimo de avaliações para ela valer. */
const NOTA_FORTE = 4.5;
const AVALIACOES_MINIMAS = 50;

const nota = (n: number) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * O que o lote tem de bom e o que pede atenção, só com o que a página já afirma em outro bloco:
 * posição de preço, distância contra a mediana e a nota do Google, com atribuição.
 *
 * Nenhum item nasce de texto de avaliação nem de promessa do lote. O que ninguém conferiu
 * (traslado, horário, vaga coberta) entra como ponto de atenção, dito de frente.
 */
export function pontosDoLote(opts: {
  preco: PrecoPesquisado | null;
  comparativo: ComparativoDoDestino | null;
  /** Nota do Google ainda válida (a régua do bloco de avaliações), ou nula. */
  google: { rating: number; count: number } | null;
}): PontosDaFicha {
  const fortes: string[] = [];
  const atencao: string[] = [];

  const maisBarata = opts.comparativo?.preco.find((l) => l.posicao === 1);
  if (maisBarata) {
    fortes.push(
      `Tem ${textoDaPosicao(maisBarata)} da região em ${rotuloDeDias(maisBarata.dias)}, pelo preço pesquisado.`,
    );
  }
  const d = opts.comparativo?.distancia;
  // Compara o que a pessoa lê: 2,94 km contra 2,90 km sairia "2,9 km, mais longe que 2,9 km".
  const distanciaDifere = d != null && formatDistance(d.km) !== formatDistance(d.medianaKm);
  if (d && distanciaDifere && d.km < d.medianaKm) {
    fortes.push(
      `Fica a ${formatDistance(d.km)} em linha reta, mais perto que a mediana da região (${formatDistance(d.medianaKm)}).`,
    );
  }
  if (opts.google && opts.google.rating >= NOTA_FORTE && opts.google.count >= AVALIACOES_MINIMAS) {
    fortes.push(
      `Nota ${nota(opts.google.rating)} de 5 no Google, em ${opts.google.count.toLocaleString("pt-BR")} avaliações.`,
    );
  }

  atencao.push(
    opts.preco
      ? "Não vende reserva pela Movepark. O preço desta página é o da tabela do estacionamento na data da pesquisa e pode mudar sem aviso."
      : "Não vende reserva pela Movepark e não tem preço pesquisado em dia nesta página.",
  );
  const linhas = opts.preco?.linhas ?? [];
  const avulsa = linhas.find((l) => l.days === 1);
  const menor = [...linhas].sort((a, b) => a.perDay - b.perDay || a.days - b.days)[0];
  if (avulsa && menor && menor.perDay < avulsa.perDay) {
    atencao.push(
      `O menor valor por dia (${formatBRL(menor.perDay)}) aparece na estadia de ${menor.days} diárias. Para 1 dia, a diária é ${formatBRL(avulsa.total)}.`,
    );
  }
  if (d && distanciaDifere && d.km > d.medianaKm) {
    atencao.push(
      `Fica a ${formatDistance(d.km)} em linha reta, mais longe que a mediana da região (${formatDistance(d.medianaKm)}).`,
    );
  }
  if (opts.google && opts.google.rating < 4) {
    atencao.push(
      `A nota no Google é ${nota(opts.google.rating)} de 5. Leia as avaliações mais abaixo antes de decidir.`,
    );
  }
  atencao.push(
    "Traslado até o terminal, horário de funcionamento e vaga coberta não foram conferidos pela Movepark. Confirme com o estacionamento.",
  );

  return { fortes, atencao };
}

// ---------------------------------------------------------------------------
// Sobre os dados desta página
// ---------------------------------------------------------------------------

/** De onde vem cada número da ficha do lote mapeado e de quando ele é. */
export function sobreOsDadosDoLote(opts: {
  preco: PrecoPesquisado | null;
  temDistancia: boolean;
  googleFetchedAt: string | null;
  comparativo: ComparativoDoDestino | null;
  temLadoALado: boolean;
}): OrigemDoDado[] {
  const itens: OrigemDoDado[] = [];
  itens.push({
    rotulo: "Preços",
    texto: opts.preco
      ? `Pesquisados pela Movepark no canal do próprio estacionamento em ${formatDate(opts.preco.researchedAt)}. Não são oferta nem reserva pela Movepark. Sem nova conferência em ${PRECO_PESQUISADO_TTL_DIAS} dias, o valor sai da página.`
      : `Este estacionamento não tem preço pesquisado em dia. A Movepark só publica preço de terceiro com a data da pesquisa, e por ${PRECO_PESQUISADO_TTL_DIAS} dias.`,
  });
  itens.push({
    rotulo: "Nome e endereço",
    texto:
      "Mapeados pela Movepark a partir de fontes públicas. O estacionamento não é parceiro e não revisou esta página.",
  });
  if (opts.temDistancia) {
    itens.push({
      rotulo: "Distância",
      texto:
        "Calculada pela Movepark em linha reta, a partir das coordenadas do estacionamento. O trajeto de carro ou de van é maior.",
    });
  }
  const temComparativo =
    opts.temLadoALado ||
    (opts.comparativo != null &&
      (opts.comparativo.preco.length > 0 || opts.comparativo.distancia != null));
  if (temComparativo) {
    itens.push({
      rotulo: "Comparativo",
      texto:
        "Junta os estacionamentos com reserva online na Movepark, pelo preço de hoje, e os que tiveram o preço pesquisado por nós no canal de cada um, com a data na tabela de preços do destino. Usa a vaga de carro mais barata de cada um.",
    });
  }
  if (opts.googleFetchedAt) {
    itens.push({
      rotulo: "Avaliações",
      texto: `Nota e avaliações do perfil do estacionamento no Google, lidas em ${formatDate(opts.googleFetchedAt)}. A ficha exibe só as avaliações de 4 estrelas ou mais, e o texto sai como foi escrito, sem edição.`,
    });
  }
  itens.push({
    rotulo: "Traslado, horário e vaga coberta",
    texto:
      "Não conferidos. A Movepark só publica o que verificou, então esta página não afirma nem nega nenhum dos três.",
  });
  return itens;
}

// ---------------------------------------------------------------------------
// Dado estruturado
// ---------------------------------------------------------------------------

/** O CEP escrito no endereço ("..., 13030-150"), no formato 00000-000. Nulo quando não há. */
export function cepDoEndereco(endereco: string | null | undefined): string | null {
  const m = /\b(\d{5})-?(\d{3})\b/.exec(endereco ?? "");
  return m ? `${m[1]}-${m[2]}` : null;
}

/**
 * As datas que a pessoa trouxe na URL (`from`/`to`, ISO), prontas para seguir no link de quem
 * reserva online. Null quando falta uma delas, quando não dá para ler ou quando a saída não
 * vem depois da entrada: link com meia data abriria a busca num período que ninguém escolheu.
 */
export function queryDeDatas(search: string): string | null {
  const params = new URLSearchParams(search);
  const from = params.get("from");
  const to = params.get("to");
  if (!from || !to) return null;
  const f = new Date(from).getTime();
  const t = new Date(to).getTime();
  if (Number.isNaN(f) || Number.isNaN(t) || t <= f) return null;
  return new URLSearchParams({ from, to }).toString();
}

/** O caminho com as datas da URL penduradas, ou intacto quando não há datas. */
export function caminhoComDatas(caminho: string, query: string | null | undefined): string {
  if (!query) return caminho;
  return `${caminho}${caminho.includes("?") ? "&" : "?"}${query}`;
}

/**
 * Para onde vai o "Comparar estacionamentos" da ficha do lote mapeado.
 *
 * Sem datas na URL, a página de preços (ou a do destino, sem parceiro): é o link que sai no
 * HTML do build. Com datas e parceiro, a busca do destino já no período da pessoa.
 */
export function caminhoDoComparador(args: {
  caminhoPadrao: string;
  destCode: string | null | undefined;
  temParceiros: boolean;
  query: string | null | undefined;
}): string {
  if (!args.query || !args.temParceiros || !args.destCode) return args.caminhoPadrao;
  return `/search?dest=${encodeURIComponent(args.destCode)}&${args.query}`;
}
