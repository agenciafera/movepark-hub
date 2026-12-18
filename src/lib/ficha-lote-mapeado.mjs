/**
 * Texto da ficha do lote mapeado (ADR-010) que a página e o gêmeo Markdown dizem igual.
 *
 * Existe por causa da comparação de 07/12/2026 com a xpark (atividade "Revisar a Single de
 * Estacionamento", ClickUp 17tn9ea7a0m). Na consulta "virapark" a ficha deles aparece com
 * "Virapark Viracopos: preço, endereço e traslado" e responde de cara quanto custa, onde fica
 * e o que o lote oferece. A nossa ficha do Bandeira Park tinha o mesmo dado (preço pesquisado,
 * endereço, distância medida no PostGIS e a nota do Google), mas:
 *
 * - o `<title>` era "Estacionamento Bandeira Park, em Campinas", sem o nome do aeroporto que a
 *   pessoa digita junto da marca e sem dizer o que a página responde;
 * - as 17 perguntas da página eram todas do aeroporto, nenhuma sobre o lote, então a consulta
 *   "quanto custa o bandeira park" não tinha par pergunta e resposta para citar;
 * - o gêmeo Markdown dizia que "o preço se confirma na cotação", enquanto a página mostrava a
 *   tabela pesquisada. As duas respondiam à mesma consulta com coisas diferentes.
 *
 * Por isso este arquivo é `.mjs`, como `site-host.mjs`: o script de pós-build não importa TS, e
 * duas cópias do mesmo texto voltariam a divergir.
 *
 * O que ele NÃO pode fazer, e cada linha abaixo foi escrita contra isso: prometer reserva,
 * traslado, vaga coberta ou qualquer coisa que o lote não declarou (ADR-009/ADR-010). Sem o
 * dado, a frase não existe. A nota do Google aparece no texto, atribuída, mas nunca vira
 * pergunta do FAQPage nem `aggregateRating` (§6 de avaliacoes-google.md).
 */

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** O mesmo teto de `TITLE_MAX` em `src/lib/seo.ts`: onde o Google corta o título. */
const TITULO_MAX = 62;

function normalizar(s) {
  return String(s ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

function comecaComEstacionamento(nome) {
  return /^estacionamentos?\b/.test(normalizar(nome));
}

/** "A, B e C". */
function juntar(itens) {
  if (itens.length <= 1) return itens[0] ?? "";
  return `${itens.slice(0, -1).join(", ")} e ${itens[itens.length - 1]}`;
}

function dataBR(iso) {
  const [ano, mes, dia] = String(iso).slice(0, 10).split("-");
  return `${dia}/${mes}/${ano}`;
}

/**
 * O lote como sujeito da frase: "o estacionamento Bandeira Park".
 *
 * O substantivo resolve o artigo, como em `get-faq/marca.ts`: o banco não guarda o gênero da
 * marca ("a Pare Seguro", "o Aeropark"). Quando o nome já abre com "Estacionamento", ele mesmo
 * é o substantivo ("o Estacionamento Bambuzal"), senão sairia "o estacionamento Estacionamento".
 */
export function sujeitoDoLote(nome, preposicao = "o") {
  const artigo = { o: "o", de: "do", em: "no", a: "ao" }[preposicao] ?? "o";
  return comecaComEstacionamento(nome) ? `${artigo} ${nome}` : `${artigo} estacionamento ${nome}`;
}

/**
 * "<marca> <lugar>: preço, endereço e avaliações | Movepark", o formato da consulta de marca,
 * o mesmo de `listingTitle` na ficha do parceiro. Cada parte só entra com o dado na página:
 * "preço" pede preço pesquisado em dia, "avaliações" pede nota do Google.
 *
 * Quando a marca já carrega o lugar ("MultiPark Viracopos", "Estacionamento Oficial de
 * Viracopos"), o lugar não se repete.
 */
export function tituloDoLoteMapeado({ marca, lugar, temPreco, temAvaliacoes }) {
  const base =
    lugar && !normalizar(marca).includes(normalizar(lugar)) ? `${marca} ${lugar}` : marca;
  const partes = [temPreco && "preço", "endereço", temAvaliacoes && "avaliações"].filter(Boolean);
  const completo = juntar(partes);
  const curto = temPreco ? "preço e endereço" : "endereço";
  const variacoes = [
    `${base}: ${completo} | Movepark`,
    `${base}: ${completo}`,
    `${base}: ${curto} | Movepark`,
    `${base}: ${curto}`,
    base,
  ];
  for (const v of variacoes) if (v.length <= TITULO_MAX) return v;
  const corte = base.slice(0, TITULO_MAX + 1);
  return corte.slice(0, corte.lastIndexOf(" ") > 0 ? corte.lastIndexOf(" ") : TITULO_MAX).trim();
}

/**
 * O H1 da ficha: "<marca> <lugar>: preço, endereço e avaliações", a mesma frase do `<title>`
 * sem a assinatura e sem teto de tamanho. Até 18/12/2026 o H1 era só a marca ("Bandeira Park"),
 * sem o aeroporto que a pessoa digita junto dela.
 */
export function h1DoLoteMapeado({ marca, lugar, temPreco, temAvaliacoes }) {
  const base =
    lugar && !normalizar(marca).includes(normalizar(lugar)) ? `${marca} ${lugar}` : marca;
  const partes = [temPreco && "preço", "endereço", temAvaliacoes && "avaliações"].filter(Boolean);
  return `${base}: ${juntar(partes)}`;
}

/** "1 diária por R$ 24,99" / "7 diárias por R$ 125,93 (R$ 17,99 por diária)". */
function fraseDaLinha(l) {
  const total = `${l.label} por ${brl.format(l.total)}`;
  return l.days > 1 ? `${total} (${brl.format(l.perDay)} por diária)` : total;
}

/**
 * As perguntas do próprio lote, na ordem em que a ficha as mostra.
 *
 * Três, e só fatos que a página já exibe: preço pesquisado (com origem e data), endereço com a
 * distância em linha reta, e se dá para reservar pela Movepark. Sem preço, a primeira pergunta
 * continua, porque "quanto custa" é a consulta de marca mais comum e a resposta honesta ("não
 * publica tarifa aqui") é melhor do que nenhuma. Sem endereço, a segunda não existe.
 *
 * `temReservaNoDestino` decide a última frase da resposta de reserva: em 21 dos 26 destinos não
 * há unidade vendável, e mandar a pessoa para "os parceiros perto do aeroporto" ali seria
 * promessa sem oferta.
 *
 * Desde 18/12/2026 entram mais duas. "Tem traslado?" responde a consulta mais comum depois do
 * preço com o que a Movepark sabe de verdade: ninguém conferiu, e a página diz isso em vez de
 * calar (ADR-010: sem fonte, não se afirma nem se nega). "Quais as alternativas com reserva
 * online?" só existe quando `alternativas` traz parceiro do mesmo destino, com o preço do motor.
 *
 * @param {{ alternativas?: { nome: string, preco: string | null }[] }} args
 * @returns {{ chave: "preco" | "endereco" | "reserva" | "traslado" | "alternativas", question: string, answer: string }[]}
 */
export function perguntasDoLoteMapeado({
  nome,
  endereco,
  distanciaTexto,
  referencia,
  preco,
  temReservaNoDestino,
  alternativas = [],
}) {
  const perguntas = [];

  const respostaPreco = preco?.linhas?.length
    ? `Pela pesquisa da Movepark em ${dataBR(preco.researchedAt)}, no canal do próprio ` +
      `estacionamento: ${juntar(preco.linhas.map(fraseDaLinha))}. A tabela é ` +
      `${sujeitoDoLote(nome, "de")} e pode mudar sem aviso, porque a reserva é direto com ele, ` +
      `não pela Movepark.`
    : `${capitalizar(sujeitoDoLote(nome))} não publica tarifa na Movepark, então o preço se ` +
      `confirma direto com ele.` +
      (temReservaNoDestino
        ? ` Os estacionamentos com reserva online perto do ${referencia} mostram o total da estadia na hora.`
        : "");
  perguntas.push({
    chave: "preco",
    question: `Quanto custa ${sujeitoDoLote(nome)}?`,
    answer: respostaPreco,
  });

  if (endereco) {
    perguntas.push({
      chave: "endereco",
      question: `Onde fica ${sujeitoDoLote(nome)}?`,
      answer: distanciaTexto
        ? `Na ${endereco}, a ${distanciaTexto} em linha reta do ${referencia}.`
        : `Na ${endereco}.`,
    });
  }

  perguntas.push({
    chave: "traslado",
    question: `${capitalizar(sujeitoDoLote(nome))} tem traslado até o ${referencia}?`,
    answer:
      `A Movepark não conferiu se ${sujeitoDoLote(nome)} oferece traslado, nem o horário de ` +
      `funcionamento ou se a vaga é coberta. Confirme direto com o estacionamento antes de sair de casa.`,
  });

  perguntas.push({
    chave: "reserva",
    question: `Dá para reservar ${sujeitoDoLote(nome)} pela Movepark?`,
    answer:
      `Ainda não. A Movepark mapeou ${sujeitoDoLote(nome)}, mas ele não vende reserva online ` +
      `por aqui: a reserva é direto com o estacionamento.` +
      (temReservaNoDestino
        ? ` Para reservar online com o preço fechado na hora, veja os estacionamentos parceiros perto do ${referencia}.`
        : ""),
  });

  if (alternativas.length > 0) {
    const lista = juntar(alternativas.map((a) => (a.preco ? `${a.nome} (${a.preco})` : a.nome)));
    perguntas.push({
      chave: "alternativas",
      question: `Quais as alternativas ${sujeitoDoLote(nome, "a")} com reserva online?`,
      answer:
        `Perto do ${referencia}, ${alternativas.length === 1 ? "quem vende" : "vendem"} reserva online pela Movepark` +
        `${alternativas.length === 1 ? " é" : ":"} ${lista}. O preço é o de hoje na tabela de cada um, e o total da estadia fecha na hora da reserva.`,
    });
  }

  return perguntas;
}

function capitalizar(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * A primeira frase da ficha, a que responde antes de qualquer bloco (answer-first): onde fica,
 * a que distância e de quem é a reserva. É também o parágrafo de abertura do gêmeo Markdown.
 */
export function aberturaDoLoteMapeado({ nome, distanciaTexto, referencia, preco }) {
  const onde = distanciaTexto
    ? `${capitalizar(sujeitoDoLote(nome))} fica a ${distanciaTexto} em linha reta do ${referencia}.`
    : `${capitalizar(sujeitoDoLote(nome))} fica perto do ${referencia}.`;
  const reserva = preco?.linhas?.length
    ? ` Ele não vende reserva pela Movepark: os preços abaixo são da tabela do próprio estacionamento, conferida por nós em ${dataBR(preco.researchedAt)}.`
    : " Ele não vende reserva pela Movepark e ainda não publica tarifa por aqui.";
  return onde + reserva;
}
