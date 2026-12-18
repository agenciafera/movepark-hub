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

// ---------------------------------------------------------------------------
// Os blocos de comparação da ficha, em Markdown
// ---------------------------------------------------------------------------
//
// Em 18/12/2026 a página ganhou a tabela lado a lado, a posição de preço, os pontos fortes e
// de atenção e a origem dos dados, mas o gêmeo Markdown ficou só com o resumo, o preço e as
// perguntas: quem lê a versão para IA não via o comparativo. O script de pós-build não importa
// TS, então a conta mora aqui também, e `ficha-lote-mapeado.paridade.test.ts` compara cada
// frase com a que a página monta (`fichaDoLote.logic.ts` e `fichaConteudo.logic.ts`). Mudou a
// regra lá, o teste cobra a mudança aqui.

/** As quatro durações do índice de preço (`INDEX_DURATIONS`). */
const DURACOES_DO_INDICE = [1, 7, 15, 30];
/** `PARCEIROS_NO_LADO_A_LADO` em fichaDoLote.logic.ts. */
const PARCEIROS_NA_TABELA = 3;
/** `PRECO_PESQUISADO_TTL_DIAS` em destinoPrices.logic.ts. */
const TTL_DO_PRECO_PESQUISADO = 90;
/** Moto e van ficam fora da tabela de carro, como em `carUnits`. */
const FORA_DO_CARRO = new Set(["motorcycle", "large_vehicle"]);

const km1 = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const nota1 = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** `formatDistance` do app: metros abaixo de 1 km, senão km com uma casa. */
function distanciaBR(km) {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km1.format(km)} km`;
}

const rotuloDeDias = (d) => (d === 1 ? "1 diária" : `${d} diárias`);
const arred = (n) => Math.round(n * 100) / 100;

function mediana(valores) {
  const v = valores.filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  if (v.length === 0) return null;
  const meio = Math.floor(v.length / 2);
  return v.length % 2 === 1 ? v[meio] : arred((v[meio - 1] + v[meio]) / 2);
}

const ehOficial = (nome) => /\boficia(l|is)\b/i.test(nome);
const marcaDaUnidade = (u) =>
  (u.location_public_name ?? "").split(" - ")[0].trim() || String(u.company_name ?? "").trim();
const carros = (unidades) => unidades.filter((u) => !FORA_DO_CARRO.has(u.parking_type_code));
const totalDaUnidade = (u, dias) => {
  const total = (u.prices ?? []).find((p) => p.days === dias)?.total ?? null;
  return total != null && total > 0 ? total : null;
};
const totalDoPreco = (preco, dias) => preco?.linhas.find((l) => l.days === dias)?.total ?? null;

/** `ladoALado` em fichaDoLote.logic.ts. */
function tabelaLadoALado({ lote, lotes, unidades }) {
  if (!lote.preco) return null;
  const dias = DURACOES_DO_INDICE.filter((d) => lote.preco.linhas.some((l) => l.days === d));
  if (dias.length === 0) return null;

  const porFicha = new Map();
  for (const u of carros(unidades)) {
    if (!u.public_path || u.public_path === lote.caminho) continue;
    const atual = porFicha.get(u.public_path) ?? {
      nome: marcaDaUnidade(u),
      totais: dias.map(() => null),
    };
    dias.forEach((d, i) => {
      const total = totalDaUnidade(u, d);
      if (total == null) return;
      if (atual.totais[i] == null || total < atual.totais[i]) atual.totais[i] = total;
    });
    porFicha.set(u.public_path, atual);
  }
  const chave = (t) => t.find((v) => v != null) ?? Infinity;
  const parceiros = [...porFicha.entries()]
    .filter(([, v]) => v.totais.some((t) => t != null))
    .sort(
      ([, a], [, b]) => chave(a.totais) - chave(b.totais) || a.nome.localeCompare(b.nome, "pt-BR"),
    )
    .slice(0, PARCEIROS_NA_TABELA)
    .map(([caminho, v]) => ({
      nome: v.nome,
      caminho,
      tipo: "parceiro",
      totais: v.totais,
      conferidoEm: null,
    }));

  const oficiais = [];
  if (!ehOficial(lote.nomeBruto)) {
    const oficial = lotes.find((p) => p.id !== lote.id && ehOficial(p.nomeBruto));
    if (oficial?.preco) {
      const totais = dias.map((d) => totalDoPreco(oficial.preco, d));
      if (totais.some((t) => t != null)) {
        oficiais.push({
          nome: oficial.nome,
          caminho: oficial.caminho,
          tipo: "oficial",
          totais,
          conferidoEm: oficial.preco.researchedAt,
        });
      }
    }
  }

  if (parceiros.length === 0 && oficiais.length === 0) return null;
  return {
    dias,
    colunas: [
      {
        nome: lote.nome,
        caminho: null,
        tipo: "lote",
        totais: dias.map((d) => totalDoPreco(lote.preco, d)),
        conferidoEm: lote.preco.researchedAt,
      },
      ...parceiros,
      ...oficiais,
    ],
  };
}

/** `fraseContraOOficial` em fichaDoLote.logic.ts. */
function fraseContraOOficial(tabela) {
  const lote = tabela?.colunas.find((c) => c.tipo === "lote");
  const oficial = tabela?.colunas.find((c) => c.tipo === "oficial");
  if (!lote || !oficial) return null;
  const comOsDois = tabela.dias
    .map((d, i) => ({ d, meu: lote.totais[i], dele: oficial.totais[i] }))
    .filter((x) => x.meu != null && x.dele != null);
  const linha = comOsDois.find((x) => x.d === 7) ?? comOsDois[0];
  if (!linha) return null;
  const diferenca = arred(linha.dele - linha.meu);
  const base = `Em ${rotuloDeDias(linha.d)}, ${lote.nome} sai por ${brl.format(linha.meu)} e ${oficial.nome}, por ${brl.format(linha.dele)}`;
  if (diferenca > 0) return `${base}: ${brl.format(diferenca)} a menos, pelos preços pesquisados.`;
  if (diferenca < 0) return `${base}: ${brl.format(-diferenca)} a mais, pelos preços pesquisados.`;
  return `${base}: o mesmo valor, pelos preços pesquisados.`;
}

/** `comparativoDoDestino` em fichaConteudo.logic.ts, com o lote mapeado como unidade atual. */
function comparativoDoLote({ lote, lotes, unidades }) {
  const pesquisas = lotes.map((p) => p.preco).filter(Boolean);
  const preco = [];
  for (const dias of DURACOES_DO_INDICE) {
    const parceiros = new Map();
    for (const u of carros(unidades)) {
      const chave = u.public_path ?? `${u.company_slug}/${u.location_slug}`;
      const total = totalDaUnidade(u, dias);
      if (total == null) continue;
      const atual = parceiros.get(chave);
      if (atual == null || total < atual) parceiros.set(chave, total);
    }
    const meu = parceiros.get(lote.caminho) ?? totalDoPreco(lote.preco, dias);
    if (meu == null) continue;
    const pesquisados = pesquisas.map((p) => totalDoPreco(p, dias)).filter((t) => t != null);
    const todos = [...parceiros.values(), ...pesquisados];
    if (todos.length < 3) continue;
    preco.push({
      dias,
      total: meu,
      posicao: todos.filter((t) => t < meu).length + 1,
      de: todos.length,
      mediana: mediana(todos),
    });
  }

  let distancia = null;
  if (lote.distanciaKm != null) {
    const outros = new Map();
    for (const u of unidades) {
      const chave = u.public_path ?? `${u.company_slug}/${u.location_slug}`;
      if (chave === lote.caminho || u.distance_m == null) continue;
      outros.set(chave, u.distance_m / 1000);
    }
    const mapeados = lotes
      .filter((p) => p.id !== lote.id)
      .map((p) => p.distanciaKm)
      .filter((km) => km != null && Number.isFinite(km));
    const todas = [lote.distanciaKm, ...outros.values(), ...mapeados];
    if (todas.length >= 3) {
      distancia = { km: lote.distanciaKm, medianaKm: mediana(todas), de: todas.length };
    }
  }
  return { preco, distancia, temPesquisado: pesquisas.length > 0 };
}

/** `textoDaPosicao` em fichaConteudo.logic.ts. */
const textoDaPosicao = (l) =>
  l.posicao === 1
    ? `o menor preço entre ${l.de} estacionamentos`
    : `${l.posicao}º menor preço entre ${l.de} estacionamentos`;

/** `pontosDoLote` em fichaDoLote.logic.ts. */
function pontosDoLote({ preco, comparativo, google }) {
  const fortes = [];
  const atencao = [];
  const maisBarata = comparativo.preco.find((l) => l.posicao === 1);
  if (maisBarata) {
    fortes.push(
      `Tem ${textoDaPosicao(maisBarata)} da região em ${rotuloDeDias(maisBarata.dias)}, pelo preço pesquisado.`,
    );
  }
  const d = comparativo.distancia;
  const distanciaDifere = d != null && distanciaBR(d.km) !== distanciaBR(d.medianaKm);
  if (d && distanciaDifere && d.km < d.medianaKm) {
    fortes.push(
      `Fica a ${distanciaBR(d.km)} em linha reta, mais perto que a mediana da região (${distanciaBR(d.medianaKm)}).`,
    );
  }
  if (google && google.rating >= 4.5 && google.count >= 50) {
    fortes.push(
      `Nota ${nota1.format(google.rating)} de 5 no Google, em ${google.count.toLocaleString("pt-BR")} avaliações.`,
    );
  }

  atencao.push(
    preco
      ? "Não vende reserva pela Movepark. O preço desta página é o da tabela do estacionamento na data da pesquisa e pode mudar sem aviso."
      : "Não vende reserva pela Movepark e não tem preço pesquisado em dia nesta página.",
  );
  const linhas = preco?.linhas ?? [];
  const avulsa = linhas.find((l) => l.days === 1);
  const menor = [...linhas].sort((a, b) => a.perDay - b.perDay || a.days - b.days)[0];
  if (avulsa && menor && menor.perDay < avulsa.perDay) {
    atencao.push(
      `O menor valor por dia (${brl.format(menor.perDay)}) aparece na estadia de ${menor.days} diárias. Para 1 dia, a diária é ${brl.format(avulsa.total)}.`,
    );
  }
  if (d && distanciaDifere && d.km > d.medianaKm) {
    atencao.push(
      `Fica a ${distanciaBR(d.km)} em linha reta, mais longe que a mediana da região (${distanciaBR(d.medianaKm)}).`,
    );
  }
  if (google && google.rating < 4) {
    // Na página a frase manda ler as avaliações "mais abaixo"; aqui elas ficam na ficha.
    atencao.push(
      `A nota no Google é ${nota1.format(google.rating)} de 5. Leia as avaliações na ficha antes de decidir.`,
    );
  }
  atencao.push(
    "Traslado até o terminal, horário de funcionamento e vaga coberta não foram conferidos pela Movepark. Confirme com o estacionamento.",
  );
  return { fortes, atencao };
}

/** `sobreOsDadosDoLote` em fichaDoLote.logic.ts. */
function origemDosDados({ preco, temDistancia, google, googleLidoEm, temComparativo }) {
  const itens = [];
  itens.push({
    rotulo: "Preços",
    texto: preco
      ? `Pesquisados pela Movepark no canal do próprio estacionamento em ${dataBR(preco.researchedAt)}. Não são oferta nem reserva pela Movepark. Sem nova conferência em ${TTL_DO_PRECO_PESQUISADO} dias, o valor sai da página.`
      : `Este estacionamento não tem preço pesquisado em dia. A Movepark só publica preço de terceiro com a data da pesquisa, e por ${TTL_DO_PRECO_PESQUISADO} dias.`,
  });
  itens.push({
    rotulo: "Nome e endereço",
    texto:
      "Mapeados pela Movepark a partir de fontes públicas. O estacionamento não é parceiro e não revisou esta página.",
  });
  if (temDistancia) {
    itens.push({
      rotulo: "Distância",
      texto:
        "Calculada pela Movepark em linha reta, a partir das coordenadas do estacionamento. O trajeto de carro ou de van é maior.",
    });
  }
  if (temComparativo) {
    itens.push({
      rotulo: "Comparativo",
      texto:
        "Junta os estacionamentos com reserva online na Movepark, pelo preço de hoje, e os que tiveram o preço pesquisado por nós no canal de cada um, com a data na tabela de preços do destino. Usa a vaga de carro mais barata de cada um.",
    });
  }
  if (google) {
    // A página fala também do texto das avaliações; o Markdown só leva a nota.
    itens.push({
      rotulo: "Avaliações",
      texto: googleLidoEm
        ? `Nota do perfil do estacionamento no Google, lida em ${dataBR(googleLidoEm)}.`
        : "Nota do perfil do estacionamento no Google.",
    });
  }
  itens.push({
    rotulo: "Traslado, horário e vaga coberta",
    texto:
      "Não conferidos. A Movepark só publica o que verificou, então esta página não afirma nem nega nenhum dos três.",
  });
  return itens;
}

/** `linksDeRota` em fichaConteudo.logic.ts. */
function linksDeRota({ latitude, longitude, placeId }) {
  if (latitude == null || longitude == null) return null;
  const ll = `${latitude},${longitude}`;
  const g = new URLSearchParams({ api: "1", destination: ll, travelmode: "driving" });
  if (placeId) g.set("destination_place_id", placeId);
  return {
    waze: `https://waze.com/ul?ll=${encodeURIComponent(ll)}&navigate=yes`,
    google: `https://www.google.com/maps/dir/?${g.toString()}`,
  };
}

// Rótulo curto no cabeçalho da coluna; a frase completa ("sem reserva online em parceria com
// a Movepark") sai na legenda embaixo da tabela. Igual ao `SUBTITULO` de FichaDoLote.tsx.
const LEGENDA_DA_COLUNA = {
  lote: "sem reserva pela Movepark",
  parceiro: "reserva online",
  oficial: "sem reserva pela Movepark",
};

/**
 * Os blocos de comparação da ficha, em linhas de Markdown, na ordem da página: lado a lado,
 * posição no destino, rota, pontos fortes e de atenção, e a origem dos dados.
 *
 * Bloco sem dado não sai, como na página. `siteUrl` chega de fora porque o host nunca é
 * escrito à mão (`site-host.mjs`).
 */
export function blocosDoLoteEmMarkdown({
  nome,
  referencia,
  siteUrl,
  caminhoDaTabela,
  lote,
  lotes,
  unidades,
}) {
  const md = [];
  const tabela = tabelaLadoALado({ lote, lotes, unidades });
  const comparativo = comparativoDoLote({ lote, lotes, unidades });
  const google =
    lote.google?.rating != null && lote.google.count > 0
      ? { rating: lote.google.rating, count: lote.google.count }
      : null;

  if (tabela) {
    const cabecalho = tabela.colunas.map((c) => {
      const rotulo = c.caminho ? `[${c.nome}](${siteUrl}${c.caminho})` : c.nome;
      const data = c.conferidoEm ? `, pesquisado em ${dataBR(c.conferidoEm)}` : "";
      return `${rotulo} (${LEGENDA_DA_COLUNA[c.tipo]}${data})`;
    });
    md.push(
      `## ${nome} ou um estacionamento com reserva online?`,
      "",
      `| Diárias | ${cabecalho.join(" | ")} |`,
      `| --- | ${tabela.colunas.map(() => "---").join(" | ")} |`,
      ...tabela.dias.map(
        (d, i) =>
          `| ${rotuloDeDias(d)} | ${tabela.colunas
            .map((c) => (c.totais[i] != null ? brl.format(c.totais[i]) : "não informado"))
            .join(" | ")} |`,
      ),
      "",
    );
    const frase = fraseContraOOficial(tabela);
    if (frase) md.push(frase, "");
    md.push(
      'Total da estadia, na vaga de carro mais barata de cada um. Onde há reserva online, o preço é o de hoje e fecha na hora. Onde diz "sem reserva pela Movepark", o estacionamento não tem reserva online em parceria com a Movepark. Preço pesquisado é o da tabela do estacionamento na data indicada e pode ter mudado.',
      "",
    );
  }

  const fraseDaDistancia = comparativo.distancia
    ? `${nome} fica a ${distanciaBR(comparativo.distancia.km)} do ${referencia}, em linha reta. A mediana dos ${comparativo.distancia.de} estacionamentos da região é ${distanciaBR(comparativo.distancia.medianaKm)}.`
    : null;
  if (comparativo.preco.length > 0 || fraseDaDistancia) {
    md.push(`## Como ${sujeitoDoLote(nome)} fica entre os estacionamentos do ${referencia}?`, "");
    if (comparativo.preco.length > 0) {
      md.push(
        "| Diárias | Nesta unidade | Posição | Mediana da região |",
        "| --- | --- | --- | --- |",
        ...comparativo.preco.map(
          (l) =>
            `| ${rotuloDeDias(l.dias)} | ${brl.format(l.total)} | ${textoDaPosicao(l)} | ${brl.format(l.mediana)} |`,
        ),
        "",
      );
    }
    if (fraseDaDistancia) md.push(fraseDaDistancia, "");
    if (comparativo.preco.length > 0) {
      md.push(
        "A conta usa a vaga de carro mais barata de cada estacionamento, coberta ou não, e junta os que têm reserva online com os que tiveram o preço pesquisado por nós, cada um com a sua data." +
          (caminhoDaTabela
            ? ` Tabela de preços do ${referencia}: ${siteUrl}${caminhoDaTabela}`
            : ""),
        "",
      );
    }
  }

  const rota = linksDeRota(lote);
  if (rota) {
    md.push(
      `## Como chegar ${sujeitoDoLote(nome, "a")}?`,
      "",
      `- [Traçar rota no Google Maps](${rota.google})`,
      `- [Abrir no Waze](${rota.waze})`,
      "",
    );
  }

  const pontos = pontosDoLote({ preco: lote.preco, comparativo, google });
  md.push("## Pontos fortes e pontos de atenção", "");
  if (pontos.fortes.length > 0) {
    md.push("### Pontos fortes", "", ...pontos.fortes.map((p) => `- ${p}`), "");
  }
  md.push("### Pontos de atenção", "", ...pontos.atencao.map((p) => `- ${p}`), "");

  const origens = origemDosDados({
    preco: lote.preco,
    temDistancia: lote.distanciaKm != null,
    google,
    googleLidoEm: lote.google?.lidoEm ?? null,
    temComparativo: tabela != null || comparativo.preco.length > 0 || comparativo.distancia != null,
  });
  md.push(
    "## Sobre os dados desta página",
    "",
    ...origens.map((o) => `- ${o.rotulo}: ${o.texto}`),
    "",
    `Viu um dado errado ou é responsável por este estacionamento? Fale com a Movepark: ${siteUrl}/contato`,
    "",
  );
  return md;
}
