/**
 * O corpo do gêmeo Markdown da ficha de unidade, tirado do HTML que o build renderizou.
 *
 * Por que do HTML e não do banco (18/12/2026): a ficha ganhou abertura, resumo, comparativo,
 * pontos fortes e de atenção, chegada e volta, vizinhos e origem dos dados, tudo calculado
 * em `src/features/listing/fichaConteudo.logic.ts`. O gêmeo, que é o que agente de IA lê,
 * seguia só com a tabela de preço. Recalcular os mesmos textos aqui em `.mjs` criaria uma
 * segunda cópia da regra, e a página e o gêmeo passariam a responder coisas diferentes para
 * a mesma consulta. Lendo o HTML pronto, o gêmeo diz exatamente o que a página diz, para
 * qualquer unidade, e bloco novo na página entra aqui ao ganhar um `id` de seção.
 *
 * Só entra texto que está na página: nada é escrito à mão neste arquivo além dos títulos
 * de seção. Avaliação de cliente não entra (texto de terceiro); a nota agregada, sim.
 */

import { Window } from "happy-dom";

const limpa = (s) =>
  (s ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const IGNORA = new Set(["SVG", "IMG", "BUTTON", "SCRIPT", "STYLE", "IFRAME", "INPUT", "PICTURE"]);
const BLOCO = new Set([
  "P",
  "DIV",
  "SECTION",
  "UL",
  "OL",
  "LI",
  "TABLE",
  "DL",
  "DT",
  "DD",
  "H2",
  "H3",
  "H4",
  "ARTICLE",
  "HEADER",
  "FOOTER",
  "NAV",
  "FIGURE",
  "FIGCAPTION",
]);

/** Texto corrido de um nó, com os links em Markdown e URL absoluta. */
function emLinha(no, siteUrl) {
  let out = "";
  for (const f of no.childNodes) {
    if (f.nodeType === 3) {
      out += f.textContent;
      continue;
    }
    if (f.nodeType !== 1) continue;
    const tag = f.tagName.toUpperCase();
    if (IGNORA.has(tag) && tag !== "BUTTON") continue;
    if (f.getAttribute?.("aria-hidden") === "true") continue;
    if (tag === "BR") {
      out += " ";
      continue;
    }
    if (tag === "A") {
      const texto = limpa(emLinha(f, siteUrl).replace(/\[([^\]]*)\]\([^)]*\)/g, "$1"));
      const href = f.getAttribute("href") ?? "";
      if (!texto) continue;
      // Âncora da própria página ("Ver como chegar") não leva a lugar nenhum no gêmeo.
      if (href.startsWith("#")) continue;
      if (!href) {
        out += ` ${texto} `;
        continue;
      }
      const url = href.startsWith("/") ? `${siteUrl}${href}` : href;
      out += ` [${texto}](${url}) `;
      continue;
    }
    if (tag === "STRONG" || tag === "B") {
      const t = limpa(emLinha(f, siteUrl));
      if (t) out += ` **${t}** `;
      continue;
    }
    out += ` ${emLinha(f, siteUrl)} `;
  }
  return out;
}

const linha = (no, siteUrl) =>
  limpa(emLinha(no, siteUrl))
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")");

const temFilhoDeBloco = (no) => [...no.children].some((f) => BLOCO.has(f.tagName.toUpperCase()));

function tabela(no, siteUrl) {
  const linhas = [...no.querySelectorAll("tr")].map((tr) =>
    [...tr.querySelectorAll("th,td")].map((c) => linha(c, siteUrl).replace(/\|/g, "/")),
  );
  const validas = linhas.filter((l) => l.length > 0);
  if (validas.length < 2) return [];
  const [cab, ...resto] = validas;
  const legenda = no.querySelector("caption");
  return [
    ...(legenda && limpa(legenda.textContent) ? [`${limpa(legenda.textContent)}:`, ""] : []),
    `| ${cab.join(" | ")} |`,
    `| ${cab.map(() => "---").join(" | ")} |`,
    ...resto.map((l) => `| ${l.join(" | ")} |`),
    "",
  ];
}

/**
 * Converte um nó em linhas de Markdown. `nivel` é o do primeiro título encontrado: os
 * demais são rebaixados em relação a ele, para a hierarquia do gêmeo começar em `##`.
 */
function blocos(no, siteUrl, ctx) {
  const out = [];
  for (const f of no.children) {
    const tag = f.tagName.toUpperCase();
    if (IGNORA.has(tag)) continue;
    if (f.getAttribute("aria-hidden") === "true" || f.hasAttribute("data-md-ignore")) continue;
    if (/^H[1-6]$/.test(tag)) {
      const t = linha(f, siteUrl);
      if (!t) continue;
      const n = Number(tag[1]);
      if (ctx.base == null) ctx.base = n;
      const nivel = Math.min(6, Math.max(2, 2 + (n - ctx.base) + ctx.desloca));
      out.push(`${"#".repeat(nivel)} ${t}`, "");
      continue;
    }
    if (tag === "TABLE") {
      out.push(...tabela(f, siteUrl));
      continue;
    }
    if (tag === "UL" || tag === "OL") {
      const itens = [...f.children]
        .filter((li) => li.tagName.toUpperCase() === "LI")
        .map((li) => linha(li, siteUrl))
        .filter(Boolean);
      if (itens.length) out.push(...itens.map((i) => `- ${i}`), "");
      continue;
    }
    if (tag === "DL") {
      const itens = [];
      let termo = null;
      for (const el of f.querySelectorAll("dt,dd")) {
        if (el.tagName.toUpperCase() === "DT") termo = linha(el, siteUrl);
        else {
          const v = linha(el, siteUrl);
          if (v) itens.push(termo ? `- **${termo}:** ${v}` : `- ${v}`);
          termo = null;
        }
      }
      if (itens.length) out.push(...itens, "");
      continue;
    }
    if (temFilhoDeBloco(f)) {
      out.push(...blocos(f, siteUrl, ctx));
      continue;
    }
    // O próprio nó entra na conta, e não só os filhos: um link solto dentro da seção
    // perderia a URL.
    const t = linha({ childNodes: [f] }, siteUrl);
    if (t) out.push(t, "");
  }
  return out;
}

const secao = (no, siteUrl, desloca = 0) =>
  no ? blocos(no, siteUrl, { base: null, desloca }) : [];

const arruma = (t) =>
  limpa(t)
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")");

/**
 * A resposta guarda as quebras de linha do texto do banco (a página usa `pre-line`): cada
 * linha vira um parágrafo, e linha que abre com "•" vira item de lista.
 */
function respostaEmLinhas(painel, siteUrl) {
  const paragrafos = painel.querySelectorAll("p");
  const fontes = paragrafos.length ? [...paragrafos] : [painel];
  const out = [];
  let emLista = false;
  for (const f of fontes) {
    for (const bruta of emLinha(f, siteUrl).split("\n")) {
      const t = arruma(bruta);
      if (!t) continue;
      const item = /^[•*-]\s+/.test(t);
      if (emLista && !item) out.push("");
      out.push(item ? `- ${t.replace(/^[•*-]\s+/, "")}` : t);
      if (!item) out.push("");
      emLista = item;
    }
  }
  if (emLista) out.push("");
  return out;
}

/** Perguntas e respostas do acordeão, que mantém a resposta no DOM mesmo fechada. */
function perguntas(no, siteUrl) {
  if (!no) return [];
  const out = [];
  for (const h of no.querySelectorAll("h3")) {
    const gatilho = h.querySelector("button");
    if (!gatilho) continue;
    const pergunta = limpa(gatilho.textContent);
    const id = gatilho.getAttribute("aria-controls");
    const painel = id ? no.querySelector(`[id="${id}"]`) : h.nextElementSibling;
    const resposta = painel ? respostaEmLinhas(painel, siteUrl) : [];
    if (!pergunta || resposta.length === 0) continue;
    out.push(`### ${pergunta}`, "", ...resposta);
  }
  return out;
}

/**
 * Lê o HTML da ficha e devolve as partes do gêmeo. Cada parte é uma lista de linhas, vazia
 * quando a página não tem o bloco. Quem monta o arquivo decide a ordem.
 *
 * @param {string} html HTML completo da ficha, como o build escreveu em `dist/`.
 * @param {string} siteUrl Origem canônica, para os links saírem absolutos.
 */
export function fichaHtmlParaMd(html, siteUrl) {
  const janela = new Window({
    settings: {
      disableJavaScriptEvaluation: true,
      disableJavaScriptFileLoading: true,
      disableCSSFileLoading: true,
      disableComputedStyleRendering: true,
    },
  });
  const doc = janela.document;
  doc.write(html);
  const q = (sel) => doc.querySelector(sel);
  const porRotulo = (id) => q(`section[aria-labelledby="${id}"]`);

  const abertura = q('[data-testid="abertura-da-ficha"]');
  const notaCheckout = q('[data-testid="external-checkout-note"]');
  const partes = {
    abertura: abertura ? [linha(abertura, siteUrl), ""] : [],
    resumo: secao(q("section#resumo"), siteUrl),
    porDia: secao(q("section#preco-por-dia"), siteUrl),
    comparativo: secao(q("section#comparativo"), siteUrl),
    pontos: secao(q("section#pontos"), siteUrl),
    chegada: secao(q("section#como-chegar"), siteUrl),
    perguntas: perguntas(q("section#faq"), siteUrl),
    vizinhos: secao(porRotulo("vizinhos-titulo"), siteUrl),
    guias: secao(q("section#guias"), siteUrl),
    sobreOsDados: secao(q("section#sobre-os-dados"), siteUrl),
    reserva: notaCheckout ? [linha(notaCheckout, siteUrl), ""] : [],
  };
  janela.happyDOM?.close?.();
  return partes;
}

/** Junta as partes na ordem do gêmeo. Devolve `[]` quando a página não tem bloco nenhum. */
export function corpoDaFichaEmMd(partes) {
  const perguntas = partes.perguntas.length
    ? ["## Perguntas frequentes", "", ...partes.perguntas]
    : [];
  const reserva = partes.reserva.length ? ["## Como é a reserva", "", ...partes.reserva] : [];
  return [
    ...partes.resumo,
    ...partes.porDia,
    ...partes.comparativo,
    ...partes.pontos,
    ...partes.chegada,
    ...reserva,
    ...perguntas,
    ...partes.vizinhos,
    ...partes.guias,
    ...partes.sobreOsDados,
  ];
}

/**
 * O gêmeo Markdown INTEIRO da ficha em idioma (`/en/airport-parking/<destino>/<lote>`).
 *
 * Aqui não há nada a buscar no banco: a página em idioma já é texto escrito a partir do
 * dado, então o gêmeo é a própria página, seção por seção. Entra tudo o que está dentro de
 * `[data-ficha-idioma]` e leva `data-md`, na ordem do documento; título, descrição e
 * canônica saem do `<head>` que o build escreveu.
 *
 * Devolve `null` quando o HTML não é de uma ficha em idioma (sem o `article` ou sem H1),
 * para quem chama não escrever um arquivo vazio. Senão, o Markdown e o que o índice do
 * `llms.txt` precisa: o H1, a canônica e o idioma.
 *
 * @param {string} html HTML completo da página, como o build escreveu em `dist/`.
 * @param {string} siteUrl Origem canônica, para os links saírem absolutos.
 * @param {string} hoje Data do build (AAAA-MM-DD), para o `updated` do cabeçalho.
 */
export function fichaIdiomaHtmlParaMd(html, siteUrl, hoje) {
  const janela = new Window({
    settings: {
      disableJavaScriptEvaluation: true,
      disableJavaScriptFileLoading: true,
      disableCSSFileLoading: true,
      disableComputedStyleRendering: true,
    },
  });
  const doc = janela.document;
  doc.write(html);
  const artigo = doc.querySelector("[data-ficha-idioma]");
  const h1 = artigo?.querySelector("h1");
  if (!artigo || !h1 || !limpa(h1.textContent)) {
    janela.happyDOM?.close?.();
    return null;
  }
  // Tudo o que sai do documento é lido ANTES de fechar a janela: depois dela o nó fica vazio.
  const tituloH1 = limpa(h1.textContent);
  const meta = (sel, attr) => limpa(doc.querySelector(sel)?.getAttribute(attr) ?? "");
  const titulo = limpa(doc.querySelector("title")?.textContent ?? "") || tituloH1;
  const descricao = meta('meta[name="description"]', "content");
  const canonica = meta('link[rel="canonical"]', "href");
  const idioma = limpa(doc.documentElement.getAttribute("lang") ?? "");
  const abertura = artigo.querySelector('[data-testid="abertura-da-ficha"]');
  const aspas = (t) => `"${t.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

  const linhas = [
    "---",
    `title: ${aspas(titulo)}`,
    ...(descricao ? [`description: ${aspas(descricao)}`] : []),
    ...(canonica ? [`canonical: ${canonica}`] : []),
    ...(idioma ? [`lang: ${idioma}`] : []),
    ...(hoje ? [`updated: ${hoje}`] : []),
    "---",
    "",
    `# ${tituloH1}`,
    "",
    ...(abertura ? [linha(abertura, siteUrl), ""] : []),
  ];
  for (const s of artigo.querySelectorAll("section[data-md]")) {
    linhas.push(...secao(s, siteUrl));
  }
  janela.happyDOM?.close?.();
  return {
    md: `${linhas
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trimEnd()}\n`,
    h1: tituloH1,
    canonica,
    idioma,
  };
}
