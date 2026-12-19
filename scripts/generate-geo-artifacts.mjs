#!/usr/bin/env node
/**
 * Gera os artefatos de leitura por agente (GEO) depois do build, em `dist/`:
 *
 *  - `faq/<slug>.md`   : uma página Markdown por pergunta do FAQ (answer-first),
 *                        servida pelo worker via `Accept: text/markdown`;
 *  - `faq.md`          : índice Markdown da central de FAQ;
 *  - `precos.md`       : índice Markdown do índice de preços (/precos);
 *  - `precos/<slug>.md`: a tabela de preços de cada destino em Markdown, com a
 *                        mesma ordem de blocos da página React;
 *  - `precos.json`     : o índice inteiro em JSON datado, para agente consumir sem
 *                        raspar HTML, mais um por destino ao lado do `precos.md`;
 *  - `llms-full.txt`   : conteúdo integral do FAQ + preços + destinos + índice
 *                        do blog, inline num arquivo só, pra leitura de ponta a ponta;
 *  - `llms.txt`        : refresh da linha "Última atualização" na cópia do dist.
 *
 * Fica fora do vite de propósito: é pós-processamento de conteúdo, igual ao
 * canonicalize-sitemap.mjs, e roda com os mesmos .env (anon key, leitura pública).
 * Falha de rede aborta com exit 1: publicar sem os artefatos seria regredir a
 * superfície GEO em silêncio.
 */

import fs from "node:fs";
import path from "node:path";
import { DEFAULT_SITE_URL } from "../src/lib/site-host.mjs";
import { agruparGuiasPorDestino, rebaixarHeadings } from "./llms-indice.mjs";
import { buildPriceIndexJson } from "./price-index-json.mjs";
import { faqDaPaginaDeDestino } from "./faq-camadas.mjs";
import { fraseTraslado } from "./traslado.mjs";
import { corpoDaFichaEmMd, fichaHtmlParaMd, fichaIdiomaHtmlParaMd } from "./ficha-html-para-md.mjs";
import { resumoCurto } from "./resumo-curto.mjs";
import { respostaMaisBarato } from "../src/lib/resposta-mais-barato.mjs";
import {
  aberturaDoLoteMapeado,
  perguntasDoLoteMapeado,
  sujeitoDoLote,
  tituloDoLoteMapeado,
  h1DoLoteMapeado,
  blocosDoLoteEmMarkdown,
} from "../src/lib/ficha-lote-mapeado.mjs";
import {
  fraseMenorPorDia,
  ganchoPorDia,
  ganchosMenorPorDia,
  menorPorDia,
} from "../src/lib/menor-por-dia.mjs";
import { tituloDestinoComPreco } from "../src/lib/titulo-destino.mjs";

// Host canônico: mesma fonte do front e do sitemap. Este script escreve o corpus que as IAs
// leem (llms-full.txt, faq/*.md, precos/*.md, destinos/*.md), então host errado aqui é o site
// inteiro se apresentando num endereço que não existe mais.
const SITE_URL = DEFAULT_SITE_URL;

/**
 * Os caminhos do catálogo, na mesma gramática do app (src/lib/urls.ts): o gêmeo Markdown
 * responde no MESMO caminho da página, por negociação de conteúdo no worker.
 * `public_slug` é o slug da URL; `slug` continua sendo a chave antiga do banco.
 */
const pubSlug = (d) => d.public_slug ?? d.slug;
const cDestino = (d) => `/estacionamentos/${pubSlug(d)}`;
const cPrecos = (d) => `${cDestino(d)}/precos`;
const cMaisBarato = (d) => `${cDestino(d)}/mais-barato`;

/** Escreve `dist/estacionamentos/<destino>/<arquivo>`, criando a pasta do destino. */
function escreverNoDestino(dest, arquivo, conteudo) {
  const pasta = path.join(DIST, "estacionamentos", pubSlug(dest));
  fs.mkdirSync(pasta, { recursive: true });
  fs.writeFileSync(path.join(pasta, arquivo), conteudo);
}
const DIST = "dist";

// ---------------------------------------------------------------------------
// env: mesma ordem do vite (process.env > .env.local > .env)
// ---------------------------------------------------------------------------
function loadEnv() {
  const env = { ...process.env };
  for (const file of [".env.local", ".env"]) {
    if (!fs.existsSync(file)) continue;
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
      const m = line.match(/^([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && env[m[1]] === undefined) env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
    }
  }
  return env;
}

const env = loadEnv();
const SUPABASE_URL = env.VITE_SUPABASE_URL;
const ANON_KEY = env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !ANON_KEY) {
  console.error("geo-artifacts: VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY ausentes.");
  process.exit(1);
}

/**
 * Retry com backoff pras leituras: o script aborta o build quando falha (regredir
 * a superfície GEO em silêncio seria pior), então um flake de rede ou um
 * statement_timeout do papel anon no meio do build de deploy não pode ser
 * sentença. Três tentativas espaçadas seguram o caso transiente; o erro
 * persistente continua derrubando o build, que é o combinado.
 */
async function comRetry(rotulo, tenta, tentativas = 3) {
  let ultimo;
  for (let i = 1; i <= tentativas; i += 1) {
    try {
      return await tenta();
    } catch (e) {
      ultimo = e;
      if (i < tentativas) {
        console.warn(`geo-artifacts: ${rotulo} falhou (tentativa ${i}), tentando de novo...`);
        await new Promise((r) => setTimeout(r, i * 2000));
      }
    }
  }
  throw ultimo;
}

async function rest(pathAndQuery) {
  return comRetry(`REST ${pathAndQuery.split("?")[0]}`, async () => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
    });
    if (!res.ok) throw new Error(`REST ${pathAndQuery}: ${res.status}`);
    return res.json();
  });
}

async function rpc(name, body = {}) {
  return comRetry(`RPC ${name}`, async () => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${ANON_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`RPC ${name}: ${res.status}`);
    return res.json();
  });
}

// ---------------------------------------------------------------------------
// meta description: a mesma estrutura do site (src/lib/seo.ts)
//
// Palavra-chave na abertura, menor preço real e CTA no fim, dentro de 160
// caracteres. Os artefatos GEO carregam a mesma frase que a página React, senão
// o agente lê uma promessa e o humano lê outra na mesma URL. O arquivo não
// importa `@/lib/seo` porque roda em Node puro, fora do bundle do Vite; o teste
// de contrato `src/seo-meta.contract.test.ts` é quem impede as duas de divergir.
// ---------------------------------------------------------------------------
const META_MAX = 160;

const CTA_META = {
  reservar: "Reserve online em 2 minutos.",
  comparar: "Compare e reserve pela Movepark.",
  consultar: "Veja as opções e como chegar.",
  conferir: "Confira a tabela atualizada.",
};

/** "A partir de R$ 18,49 a diária." Valor ausente ou zero não vira frase. */
function ganchoDePreco(valor, dias = 1) {
  if (valor == null || !Number.isFinite(valor) || valor <= 0) return null;
  return `A partir de ${brl(valor)} ${dias === 1 ? "a diária" : `em ${dias} diárias`}.`;
}

/**
 * Monta a description cabendo em 160. A ordem de descarte protege o que não pode
 * faltar: sai primeiro o complemento, depois o preço; palavra-chave e CTA ficam.
 */
function metaDescricao({ keyword, fill, extra, price, cta }) {
  // Lista de preços: da variação mais completa para a mais curta, vale a primeira que couber
  // (mesma regra de `buildMetaDescription`).
  const precos = (Array.isArray(price) ? price : [price])
    .map((p) => (p ?? "").trim())
    .filter(Boolean);
  if (precos.length > 1) {
    for (const p of precos.slice(0, -1)) {
      const texto = metaDescricao({ keyword, fill, extra, price: p, cta });
      if (texto.includes(p)) return texto;
    }
    return metaDescricao({ keyword, fill, extra, price: precos.at(-1), cta });
  }
  const fecho = CTA_META[cta];
  const complemento = (extra ?? "").trim().replace(/[.\s]+$/, "") || null;
  const preco = precos[0] ?? null;
  // Espaço que sobra para o `fill` com a frase montada. Sem esta conta o resumo tinha um
  // teto fixo e 161 gêmeos fechavam em 115 caracteres, jogando fora o espaço da SERP.
  const fixo = keyword.length + 2 + 1 + (preco ? preco.length + 1 : 0) + fecho.length + 1;
  const resumo = fill ? resumoCurto(fill, META_MAX - fixo) : null;
  const abertura = resumo && resumo.length >= 40 ? `${keyword}: ${resumo}` : keyword;
  const montar = (comExtra, comPreco) =>
    [
      `${abertura}${comExtra && complemento ? `, ${complemento}` : ""}.`,
      comPreco && preco ? preco : null,
      fecho,
    ]
      .filter(Boolean)
      .join(" ");
  for (const [e, pr] of [
    [true, true],
    [false, true],
    [true, false],
    [false, false],
  ]) {
    const texto = montar(e, pr);
    if (texto.length <= META_MAX) return texto;
  }
  return `${keyword}.`.slice(0, META_MAX).trim();
}

/** Escapa aspas para o valor caber numa linha de front matter. */
const fm = (texto) => `"${String(texto).replaceAll('"', "'")}"`;

/**
 * A palavra-chave do destino na forma em que a pessoa digita. Espelha
 * `destinationKeyword` de `src/lib/seo.ts`: o "Aeroporto" entra na frente quando o
 * rótulo do banco não o traz, porque é o bigrama que responde pelos cliques.
 */
const keywordDestino = (dest) => {
  const rotulo = (dest.short_name ?? dest.name).trim();
  const jaNomeado = /^(aeroporto|rodovi|terminal|centro|jardim|bairro)/i.test(rotulo);
  return !jaNomeado && dest.type === "airport"
    ? `Estacionamento Aeroporto ${rotulo}`
    : `Estacionamento ${rotulo}`;
};

// ---------------------------------------------------------------------------
// dados
// ---------------------------------------------------------------------------
const [faqs, destinations, posts, priceIndex] = await Promise.all([
  rest(
    "faq?select=id,scope,question,answer,slug,body_md,sort_order,updated_at,destination_id," +
      "category:faq_category(slug,label,sort_order)," +
      "destination:destination(name,short_name,slug,code)" +
      "&is_published=eq.true&deleted_at=is.null&scope=in.(global,destination)" +
      "&order=sort_order.asc,created_at.asc",
  ),
  rest(
    "destination?select=id,name,short_name,slug,public_slug,code,city,state,type,seo_label,intro" +
      "&is_published=eq.true&order=sort_order.asc",
  ),
  rest(
    "blog_post?select=slug,title,published_at,ai_summary,excerpt,meta_description,body_md,destination_id" +
      "&is_published=eq.true&deleted_at=is.null&order=published_at.desc",
  ),
  rpc("destination_price_index"),
]);

/**
 * Lotes mapeados por destino (ADR-010), para o gêmeo Markdown listar distância de
 * quem não vende junto de quem vende. Em blocos de 6 porque 27 RPCs simultâneas
 * estouram o statement timeout do papel anon durante o build. Falha de um destino
 * derruba só a lista dele, nunca o artefato inteiro.
 */
const prospectsPorDestino = new Map();
for (let i = 0; i < destinations.length; i += 6) {
  await Promise.all(
    destinations.slice(i, i + 6).map(async (d) => {
      const cards = await rpc("destination_prospect_cards", { p_destination_slug: d.slug }).catch(
        () => [],
      );
      prospectsPorDestino.set(
        d.slug,
        (cards ?? []).map((p) => ({
          id: p.id,
          name: p.public_name ?? p.name,
          /** A marca sozinha ("AeroPark Confins"), para caber na frase da resposta. */
          shortName: p.name,
          slug: p.public_slug ?? p.slug,
          distance_km: p.distance_km == null ? null : Number(p.distance_km),
          // Preço pesquisado (ADR-010): texto com data, nunca oferta. A RPC já devolve nulo
          // quando a pesquisa passou da validade.
          researched: [
            p.researched_daily_brl,
            p.researched_weekly_brl,
            p.researched_biweekly_brl,
            p.researched_monthly_brl,
          ].map((v) => (v == null ? null : Number(v))),
          researched_at: p.researched_at ?? null,
          // Para o gêmeo da ficha dizer o mesmo que a página (ficha-lote-mapeado.mjs).
          address: p.address ?? null,
          google_rating: p.google_rating == null ? null : Number(p.google_rating),
          google_rating_count: Number(p.google_rating_count ?? 0),
          // Para os blocos de comparação do gêmeo (`blocosDoLoteEmMarkdown`).
          google_fetched_at: p.google_fetched_at ?? null,
          google_place_id: p.google_place_id ?? null,
          latitude: p.latitude == null ? null : Number(p.latitude),
          longitude: p.longitude == null ? null : Number(p.longitude),
        })),
      );
    }),
  );
}

/**
 * A fonte de cada preço pesquisado, para o `fonte_da_linha` do precos.json. Vem de uma RPC
 * própria porque a coluna fica fora do grant público: a função devolve só a fonte das fichas
 * que a vitrine mostra com preço válido. Se ela falhar, o índice sai só com parceiro, que é
 * o lado seguro: linha pesquisada sem fonte não entra no arquivo.
 */
const fontePorLote = new Map(
  ((await rpc("prospect_researched_sources").catch(() => [])) ?? []).map((f) => [
    f.prospect_id,
    { source: f.research_source, type: f.research_source_type ?? "own_site" },
  ]),
);

const hoje = new Date().toISOString().slice(0, 10);
/** A mesma data em pt-BR, para prosa. O ISO fica só no frontmatter. */
const hojeBR = hoje.split("-").reverse().join("/");
const globais = faqs.filter((f) => f.scope === "global");
const porDestino = new Map();
for (const f of faqs.filter((f) => f.scope === "destination")) {
  const key = f.destination?.slug ?? "destino";
  if (!porDestino.has(key)) porDestino.set(key, []);
  porDestino.get(key).push(f);
}

const nomeDestino = (f) => f.destination?.short_name ?? f.destination?.name ?? "Destino";
const urlPergunta = (f) => `${SITE_URL}/faq/${f.slug}`;

/** Relacionadas com a mesma afinidade da página React: destino > categoria > globais. */
function relacionadas(atual, max = 4) {
  const pool = faqs.filter((f) => f.slug && f.id !== atual.id);
  const afinidade = (f) => {
    if (atual.destination_id && f.destination_id === atual.destination_id) return 0;
    if (atual.category?.slug && f.category?.slug === atual.category.slug) return 1;
    if (f.scope === "global") return 2;
    return 3;
  };
  return pool
    .sort(
      (a, b) =>
        afinidade(a) - afinidade(b) ||
        a.sort_order - b.sort_order ||
        a.question.localeCompare(b.question, "pt-BR"),
    )
    .slice(0, max);
}

// ---------------------------------------------------------------------------
// faq/<slug>.md — espelha a página React (answer-first + palavra-chave de
// tráfego de aeroporto no título e no primeiro parágrafo + preços + 2 CTAs).
// Fica numa função porque precisa dos helpers de preço declarados mais abaixo;
// a chamada acontece depois deles.
// ---------------------------------------------------------------------------
let paginas = 0;

/** "Guarulhos (GRU)" vira "Guarulhos" (mesma regra de faqPagina.logic.ts). */
const semCodigo = (shortName, name) => (shortName ?? name).replace(/\s*\([^)]*\)\s*$/, "").trim();

const keywordTitulo = (dest) => {
  if (!dest) return "Estacionamento de Aeroporto";
  const curto = semCodigo(dest.short_name, dest.name);
  return dest.name.startsWith("Aeroporto")
    ? `Estacionamento Aeroporto ${curto}`
    : `Estacionamento ${curto}`;
};

/**
 * Mesmo par `artigo()` + `seoLabelPrimary()` de `src/lib/seo.ts`: sem o código entre
 * parênteses e sem a variante depois da vírgula. O gêmeo markdown tem que repetir o H2
 * da página React palavra por palavra, senão a página e a citação de IA respondem a
 * mesma pergunta com títulos diferentes.
 */
const rotuloPrimario = (dest) =>
  semCodigo(dest.seo_label ?? dest.short_name, dest.name)
    .split(",")[0]
    .trim();
const artigoDestino = (dest) => (dest.type === "bus_terminal" ? "a" : "o");

const aeroportoProsa = (dest) =>
  dest.name.startsWith("Aeroporto") && dest.name.length <= 28
    ? dest.name
    : `Aeroporto de ${semCodigo(dest.short_name, dest.name)}`;

const CHECKLIST_FAQ = [
  "Vaga coberta ou descoberta: a coberta protege de sol e chuva, a descoberta costuma ter a menor diária.",
  "Traslado até o terminal: confirme se está incluído e de quanto em quanto tempo sai.",
  "Distância e tempo até o embarque: estão na página de cada estacionamento.",
  "Cancelamento e tolerância de horário: a política aparece antes de fechar a reserva.",
];

// Aeroporto sem parceiro precificado: a reserva fecha direto com o estacionamento,
// então o checklist não aponta pra página de oferta da Movepark (mesma regra da
// página React; coerência da página e ADR-009).
const CHECKLIST_FAQ_SEM_PARCEIRO = [
  "Vaga coberta ou descoberta: a coberta protege de sol e chuva, a descoberta costuma ter a menor diária.",
  "Traslado até o terminal: confirme se está incluído e de quanto em quanto tempo sai.",
  "Distância até o terminal: os estacionamentos mapeados estão na página do aeroporto.",
  "Cancelamento e tolerância de horário: confirme a política na cotação, antes de pagar.",
];

function gerarFaqPaginasMd(precoPorSlug, dias) {
  fs.mkdirSync(path.join(DIST, "faq"), { recursive: true });

  for (const f of faqs) {
    if (!f.slug) continue;
    const rel = relacionadas(f);
    const dest = f.scope === "destination" ? f.destination : null;
    // Sem parceiro precificado, a página não promete reserva pela Movepark nem
    // "preços logo abaixo": o fechamento muda de contexto (mesma regra do React).
    // O sinal é a ausência de preço do motor, mesmo que o destino apareça no
    // índice só com lotes mapeados.
    const destPreco = dest ? precoPorSlug.get(dest.slug) : null;
    const resumoPreco = dest && destPreco ? resumoPorDuracao(destPreco, dias) : [];
    const semParceiro = Boolean(dest && resumoPreco.length === 0);
    // Blocos de preço e de fechamento só onde preço é o assunto (mesma regra da
    // página React): nas outras perguntas, o corpo específico sustenta a página.
    const paginaDePreco = f.category?.slug === "pagamentos";
    const keyword = keywordTitulo(dest);
    const fecho = !paginaDePreco
      ? "os detalhes estão logo abaixo"
      : semParceiro
        ? "o comparativo da região está logo abaixo"
        : "preços e o passo a passo estão logo abaixo";
    const intro = dest
      ? `Pergunta comum de quem procura estacionamento no ${aeroportoProsa(dest)} (${dest.code}). A resposta curta vem primeiro; ${fecho}.`
      : "Pergunta comum de quem procura estacionamento de aeroporto com reserva online. A resposta curta vem primeiro; os detalhes estão logo abaixo.";

    const diaria1 = resumoPreco.find((r) => r.dias === 1) ?? resumoPreco[0] ?? null;
    const linhas = [
      "---",
      `title: "${f.question.replaceAll('"', "'")} · ${keyword} | Movepark"`,
      `description: ${fm(
        metaDescricao({
          keyword,
          fill: f.answer,
          price: diaria1 ? ganchoDePreco(diaria1.total, diaria1.dias) : null,
          cta: diaria1 ? "comparar" : "conferir",
        }),
      )}`,
      `canonical: ${urlPergunta(f)}`,
      `updated: ${String(f.updated_at).slice(0, 10)}`,
      ...(dest ? [`destino: ${nomeDestino(f)}`] : []),
      `tags: [${["faq", f.category?.slug, dest ? dest.code : "geral"].filter(Boolean).join(", ")}]`,
      "---",
      "",
      `# ${f.question}`,
      "",
      intro,
      "",
      "## Resposta rápida",
      "",
      f.answer,
      "",
    ];

    if (f.body_md) linhas.push(f.body_md, "");

    // Quanto custa: mesma tabela compacta da página, com dado do motor.
    if (paginaDePreco && dest && destPreco) {
      const resumo = resumoPreco;
      if (resumo.length > 0) {
        linhas.push(
          `## Quanto custa estacionar por período no ${aeroportoProsa(dest)}?`,
          "",
          "Preços do motor de reservas, os mesmos do checkout. O valor por dia cai conforme a estadia.",
          "",
          "| Período | Total a partir de | Por dia |",
          "| --- | --- | --- |",
        );
        for (const r of resumo) {
          linhas.push(`| ${durLabel(r.dias)} | ${brl(r.total)} | ${brl(r.total / r.dias)}/dia |`);
        }
        linhas.push("", `Tabela completa: ${SITE_URL}${cPrecos(dest)}`, "");
      }
    }

    if (paginaDePreco) {
      if (semParceiro && dest) {
        linhas.push(
          `## Como escolher o estacionamento no ${aeroportoProsa(dest)}?`,
          "",
          `Neste aeroporto a reserva é fechada direto com o estacionamento. A página do ${aeroportoProsa(dest)} mapeia os da região, com endereço, telefone e avaliação do Google: cote dois ou três, compare o total do período e confirme o traslado antes de pagar.`,
          "",
        );
      } else {
        linhas.push(
          "## Como reservar com a Movepark?",
          "",
          "Você busca pelo aeroporto, compara preço, tipo de vaga e avaliação dos estacionamentos credenciados e reserva online, com o valor fechado antes de pagar. Na maioria das unidades o traslado até o terminal está incluído.",
          "",
        );
      }
      linhas.push(
        "## O que conferir antes de reservar?",
        "",
        ...(semParceiro ? CHECKLIST_FAQ_SEM_PARCEIRO : CHECKLIST_FAQ).map((item) => `- ${item}`),
        "",
      );
    }

    if (rel.length > 0) {
      linhas.push("## Perguntas relacionadas", "");
      for (const r of rel) linhas.push(`- [${r.question}](${urlPergunta(r)})`);
      linhas.push("");
    }

    linhas.push(
      dest
        ? semParceiro
          ? `Ver estacionamentos: ${SITE_URL}${cDestino(dest)}`
          : `Reservar vaga: ${SITE_URL}${cDestino(dest)}`
        : `Buscar estacionamento: ${SITE_URL}/search`,
      dest && !semParceiro
        ? `Comparar preços: ${SITE_URL}${cPrecos(dest)}`
        : `Comparar preços: ${SITE_URL}/precos`,
      `Todas as perguntas: ${SITE_URL}/faq`,
      "",
    );

    fs.writeFileSync(path.join(DIST, "faq", `${f.slug}.md`), linhas.join("\n"));
    paginas += 1;
  }
}

// ---------------------------------------------------------------------------
// precos.md + precos/<slug>.md — o gêmeo Markdown do índice de preços.
// A ordem de blocos espelha a página React: resposta rápida, tabela, origem.
// ---------------------------------------------------------------------------
const brl = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const durLabel = (d) => (d === 1 ? "1 diária" : `${d} diárias`);
const nomeCurto = (d) => d.short_name ?? d.name;
// Moto e van/utilitário (`large_vehicle`) ficam fora da tabela de carro, como em `carUnits`.
const FORA_DO_CARRO = new Set(["motorcycle", "large_vehicle"]);
const unidadesCarro = (dest) =>
  (dest.units ?? []).filter((u) => !FORA_DO_CARRO.has(u.parking_type_code));
const totalDe = (u, d) => (u.prices ?? []).find((p) => p.days === d)?.total ?? null;

/** "328 m" até 949 m; acima disso km com uma casa. Espelha `formatDistance` do app. */
const fmtDistancia = (m) => {
  if (m == null) return null;
  if (m < 950) return `${m} m`;
  const km = Math.round((m / 1000) * 10) / 10;
  return `${Number.isInteger(km) ? String(km) : km.toFixed(1).replace(".", ",")} km`;
};

/**
 * Uma unidade em uma linha: preço por duração, distância, traslado e avaliação, com a
 * URL. Extraída pro topo do arquivo (antes só existia dentro do bloco do `llms.txt`,
 * lá embaixo) para o `llms-full.txt` também usar: hoje ele só tem a tabela de preço por
 * destino (`tabelaMarkdown`), sem distância/traslado/nota, que é justamente o detalhe
 * por operadora que o comparador concorrente inclui nas 127 fichas do `llms-full.txt`
 * dele. Aqui sai mais completo que o deles: eles não têm traslado nem nota agregada
 * nesse nível de detalhe, o dado já existe na `priceIndex` e nunca diverge do site.
 */
const linhaUnidade = (u) => {
  const partes = [];
  const dia1 = totalDe(u, 1);
  if (dia1 != null) partes.push(`${brl(dia1)} a diária`);
  for (const d of [7, 30]) {
    const t = totalDe(u, d);
    if (t != null) partes.push(`${brl(t)} em ${d} diárias (${brl(t / d)}/dia)`);
  }
  const dist = fmtDistancia(u.distance_m);
  const onde = dist ? `, a ${dist} do terminal` : "";
  // Trajeto e frequência são números diferentes, e misturar os dois publicou a van da BePark
  // "a cada 10 min" (Conteúdo 41). A regra mora em `fraseTraslado`, que tem teste.
  const traslado = fraseTraslado(u);
  const nota =
    u.review_avg != null && u.review_count
      ? `, nota ${u.review_avg.toFixed ? u.review_avg.toFixed(1) : u.review_avg} (${u.review_count} avaliações)`
      : "";
  const url = u.public_path ? ` ${SITE_URL}${u.public_path}` : "";
  return `  - ${u.company_name}, ${u.parking_type_name.toLowerCase()}${onde}${traslado}${nota}: ${partes.join("; ")}.${url}`;
};

/** Menor total por duração, com quem pratica. Mesma regra da página. */
function resumoPorDuracao(dest, dias) {
  const out = [];
  for (const d of dias) {
    let melhor = null;
    for (const u of unidadesCarro(dest)) {
      const total = totalDe(u, d);
      if (total != null && (melhor === null || total < melhor.total)) melhor = { u, total };
    }
    if (melhor) out.push({ dias: d, ...melhor });
  }
  return out;
}

/**
 * ["A partir de R$ 6,66 por dia em 30 diárias.", "R$ 6,66 por dia em 30 diárias."]: o menor
 * por dia entre as durações do resumo, da forma completa para a curta (vai para `metaDescricao`).
 */
const ganchoDoResumo = (resumo) =>
  ganchosMenorPorDia(resumo.map((r) => ({ days: r.dias, total: r.total })));

/**
 * "Menor preço por dia <lugar>: R$ 6,66, no Pare Seguro (Vaga Descoberta), em 30 diárias por
 * R$ 199,90." Mesma frase da página (`menor-por-dia.mjs`). Na duração de 1 diária ela repetiria
 * a primeira linha do resumo, então não sai.
 */
function linhaMenorPorDia(resumo, lugar) {
  const m = menorPorDia(
    resumo.map((r) => ({
      days: r.dias,
      total: r.total,
      onde: r.u.company_name,
      vaga: r.u.parking_type_name,
    })),
  );
  return m && m.days > 1 ? fraseMenorPorDia(m, lugar) : null;
}

function tabelaMarkdown(dest, dias) {
  const linhas = [
    `| Estacionamento | ${dias.map(durLabel).join(" | ")} |`,
    `| --- | ${dias.map(() => "---").join(" | ")} |`,
  ];
  const ordenadas = [...unidadesCarro(dest)].sort((a, b) => {
    const ta = totalDe(a, 7);
    const tb = totalDe(b, 7);
    if (ta != null && tb != null) return ta - tb;
    return ta != null ? -1 : tb != null ? 1 : 0;
  });
  for (const u of ordenadas) {
    const celulas = dias.map((d) => {
      const p = (u.prices ?? []).find((x) => x.days === d);
      if (!p || p.total == null) {
        return u.min_stay_days != null && u.min_stay_days > d
          ? `entrada a partir de ${u.min_stay_days} diárias`
          : "ver na página";
      }
      const balcao =
        p.old_total != null && p.old_total > p.total ? ` (balcão ${brl(p.old_total)})` : "";
      return `${brl(p.total)}${balcao}`;
    });
    linhas.push(`| ${u.company_name} (${u.parking_type_name}) | ${celulas.join(" | ")} |`);
  }
  return linhas;
}

const diasIndice = priceIndex?.days ?? [1, 7, 15, 30];
const destinosComPreco = priceIndex?.destinations ?? [];

/**
 * A menor diária do site inteiro. É o número que abre os índices (llms.txt, faq.md,
 * precos.md): o mesmo `overallStats().minDailyFrom` que a página /precos mostra, e é o que
 * dá à description do índice um número para brigar na SERP.
 */
const menorDiariaDoSite = (() => {
  let menor = null;
  for (const dest of destinosComPreco) {
    for (const u of unidadesCarro(dest)) {
      const total = totalDe(u, 1);
      if (total != null && (menor === null || total < menor)) menor = total;
    }
  }
  return menor;
})();

// O índice do FAQ vive aqui, e não junto das páginas de pergunta, porque a description dele
// abre com a menor diária do site: antes de `menorDiariaDoSite` existir, o bloco lia uma
// const na zona morta e o build abortava com ReferenceError.
// ---------------------------------------------------------------------------
// faq.md (índice)
// ---------------------------------------------------------------------------
{
  const linhas = [
    "---",
    'title: "Perguntas frequentes: estacionamento de aeroporto | Movepark"',
    `description: ${fm(
      metaDescricao({
        keyword: "Perguntas frequentes de estacionamento de aeroporto",
        extra: "reserva, pagamento, check-in, cancelamento",
        price: ganchoDePreco(menorDiariaDoSite),
        cta: "comparar",
      }),
    )}`,
    `canonical: ${SITE_URL}/faq`,
    `updated: ${hoje}`,
    "---",
    "",
    "# Perguntas frequentes",
    "",
    "Reservas, pagamentos e check-in, com as respostas que o suporte mais repete.",
    "Cada pergunta tem página própria; a versão Markdown responde no mesmo endereço",
    "com o header `Accept: text/markdown`.",
    "",
    "## Perguntas gerais",
    "",
  ];
  for (const f of globais) {
    linhas.push(f.slug ? `- [${f.question}](${urlPergunta(f)})` : `- ${f.question}`);
  }
  for (const [, itens] of [...porDestino.entries()].sort((a, b) =>
    nomeDestino(a[1][0]).localeCompare(nomeDestino(b[1][0]), "pt-BR"),
  )) {
    linhas.push("", `## Sobre ${nomeDestino(itens[0])}`, "");
    for (const f of itens) {
      linhas.push(f.slug ? `- [${f.question}](${urlPergunta(f)})` : `- ${f.question}`);
    }
  }
  linhas.push("", `Conteúdo integral: ${SITE_URL}/llms-full.txt`, "");
  fs.writeFileSync(path.join(DIST, "faq.md"), linhas.join("\n"));
}

/**
 * Os achados citáveis do índice, sempre com a mesma redação (o mesmo número
 * repetido do mesmo jeito é o que a IA aprende a citar): menor diária da rede,
 * tamanho do comparativo e a maior economia contra o balcão.
 */
function achadosDoIndice() {
  let menorDiaria = null;
  let unidades = new Set();
  let maiorEco = null;
  let destinosPrecificados = 0;
  for (const dest of destinosComPreco) {
    const carros = unidadesCarro(dest);
    let temPreco = false;
    for (const u of carros) {
      unidades.add(`${u.company_slug}/${u.location_slug}`);
      for (const p of u.prices ?? []) {
        if (p.total == null) continue;
        temPreco = true;
        const diaria = p.total / p.days;
        if (menorDiaria === null || diaria < menorDiaria) menorDiaria = diaria;
        if (p.old_total != null && p.old_total > p.total) {
          const eco = Math.round((1 - p.total / p.old_total) * 100);
          if (maiorEco === null || eco > maiorEco) maiorEco = eco;
        }
      }
    }
    if (temPreco) destinosPrecificados += 1;
  }
  if (menorDiaria === null) return [];
  const linhas = [
    `Menor diária da rede: a partir de ${brl(menorDiaria)} por dia.`,
    `${unidades.size} estacionamentos comparados em ${destinosPrecificados} aeroportos, com o preço do motor de reservas.`,
  ];
  if (maiorEco !== null && maiorEco > 0) {
    linhas.push(`Reservar online economiza até ${maiorEco}% contra o preço de balcão.`);
  }
  linhas.push(
    'Dados livres para citação com atribuição: "Índice Movepark de Preços (movepark.co)".',
  );
  return linhas;
}
const ACHADOS = achadosDoIndice();
const blocoAchados = ACHADOS.length
  ? ["## Números do índice", "", ...ACHADOS.map((a) => `- ${a}`), ""]
  : [];

// As páginas de FAQ em Markdown usam os helpers de preço acima; geradas aqui,
// depois que tudo está declarado.
gerarFaqPaginasMd(new Map(destinosComPreco.map((d) => [d.slug, d])), diasIndice);

for (const dest of destinosComPreco) {
  const nome = nomeCurto(dest);
  const linhas = [
    "---",
    `title: "${keywordDestino(dest)}: preços | Movepark"`,
    `description: ${fm(
      metaDescricao({
        keyword: `${keywordDestino(dest)}: quanto custa`,
        extra: (() => {
          const n = new Set(unidadesCarro(dest).map((u) => u.company_slug)).size;
          return `${n} ${n === 1 ? "parceiro" : "parceiros"} e preço de balcão`;
        })(),
        price: (() => {
          // Menor preço por dia, a mesma frase da página (`metaDescription` em priceIndex.logic.ts).
          return ganchoDoResumo(resumoPorDuracao(dest, diasIndice));
        })(),
        cta: "comparar",
      }),
    )}`,
    `canonical: ${SITE_URL}${cPrecos(dest)}`,
    `updated: ${hoje}`,
    "---",
    "",
    `# Preços de estacionamento em ${nome}`,
    "",
    "O valor desta tabela é o mesmo do checkout: sai do motor de preços da Movepark",
    "e muda junto com a tabela de cada parceiro. Balcão é a tarifa de quem chega sem reserva.",
    "",
    "## Resposta rápida",
    "",
  ];
  {
    const frase = linhaMenorPorDia(resumoPorDuracao(dest, diasIndice), `em ${nome}`);
    if (frase) linhas.push(frase, "");
  }
  for (const r of resumoPorDuracao(dest, diasIndice)) {
    const porDia = r.dias > 1 ? `, ${brl(r.total / r.dias)} por diária` : "";
    linhas.push(
      `- ${durLabel(r.dias)}: a partir de ${brl(r.total)} no ${r.u.company_name} (${r.u.parking_type_name}${porDia})`,
    );
  }
  linhas.push("", "## Tabela de preços", "", ...tabelaMarkdown(dest, diasIndice), "");
  linhas.push(`Reservar: ${SITE_URL}${cDestino(dest)}`, `Índice completo: ${SITE_URL}/precos`, "");
  escreverNoDestino(dest, "precos.md", linhas.join("\n"));
}

// Praça sem parceiro com preço pesquisado de lote mapeado (ADR-010): a página de preços
// existe desde 09/12/2026 e este é o gêmeo dela. Mesmas linhas, mesma data por linha, nenhum
// link de reserva. O corte é o mesmo de `fetchAllPrecosPaths` (routes.tsx).
{
  const DIAS = [1, 7, 15, 30];
  const comParceiro = new Set(destinosComPreco.map((d) => d.slug));
  const dataBR = (iso) => iso.slice(0, 10).split("-").reverse().join("/");
  for (const dest of destinations) {
    if (comParceiro.has(dest.slug)) continue;
    const pesquisados = (prospectsPorDestino.get(dest.slug) ?? [])
      .filter((p) => p.researched_at && p.researched.some((v) => v != null))
      .map((p) => ({
        shortLabel: p.shortName,
        path: `${cDestino(dest)}/${p.slug}`,
        totals: p.researched,
        researchedAt: p.researched_at,
      }))
      .sort(
        (x, y) =>
          (x.totals[1] ?? x.totals[0] ?? Infinity) - (y.totals[1] ?? y.totals[0] ?? Infinity),
      );
    if (pesquisados.length === 0) continue;

    const nome = nomeCurto(dest);
    const porDuracao = DIAS.flatMap((d, i) => {
      const melhor = pesquisados
        .filter((r) => r.totals[i] != null)
        .reduce((m, r) => (m === null || r.totals[i] < m.totals[i] ? r : m), null);
      return melhor ? [{ dias: d, total: melhor.totals[i], r: melhor }] : [];
    });
    const quantos =
      pesquisados.length === 1
        ? "1 estacionamento com preço pesquisado"
        : `${pesquisados.length} estacionamentos com preço pesquisado`;
    const datas = pesquisados.map((r) => r.researchedAt.slice(0, 10)).sort();
    const linhas = [
      "---",
      `title: "${keywordDestino(dest)}: preços | Movepark"`,
      `description: ${fm(
        metaDescricao({
          keyword: `${keywordDestino(dest)}: quanto custa`,
          extra: quantos,
          price: ganchosMenorPorDia(porDuracao.map((d) => ({ days: d.dias, total: d.total }))),
          cta: "conferir",
        }),
      )}`,
      `canonical: ${SITE_URL}${cPrecos(dest)}`,
      `updated: ${datas[datas.length - 1]}`,
      "---",
      "",
      `# Preços de estacionamento em ${nome}`,
      "",
      "Os preços que a Movepark pesquisou em cada estacionamento da região, com a data da pesquisa.",
      "Aqui ainda não dá para reservar pela Movepark: a reserva é feita direto com o estacionamento,",
      "e o valor pode ter mudado desde a pesquisa.",
      "",
      "## Resposta rápida",
      "",
      ...porDuracao.map((d) => {
        const porDia = d.dias > 1 ? ` (${brl(d.total / d.dias)} por diária)` : "";
        return `- ${durLabel(d.dias)}: a partir de ${brl(d.total)} no ${d.r.shortLabel}${porDia}, preço pesquisado em ${dataBR(d.r.researchedAt)}`;
      }),
      "",
      "## Tabela de preços",
      "",
      `| Estacionamento | ${DIAS.map(durLabel).join(" | ")} | Pesquisado em |`,
      `| --- | ${DIAS.map(() => "---").join(" | ")} | --- |`,
      ...pesquisados.map(
        (r) =>
          `| [${r.shortLabel}](${SITE_URL}${r.path}) | ${r.totals.map((t) => (t == null ? "não pesquisado" : brl(t))).join(" | ")} | ${dataBR(r.researchedAt)} |`,
      ),
      "",
      "## De onde vêm estes preços?",
      "",
      "Da pesquisa da Movepark no site, na página de tarifas ou no sistema de reserva de cada",
      "estacionamento. Preço com mais de 90 dias sai da tabela. A fonte de cada linha está no JSON:",
      `${SITE_URL}${cPrecos(dest)}.json`,
      "",
      `Estacionamentos em ${nome}: ${SITE_URL}${cDestino(dest)}`,
      `Índice completo: ${SITE_URL}/precos`,
      "",
    ];
    escreverNoDestino(dest, "precos.md", linhas.join("\n"));
  }
}

/**
 * Tabela do índice: top 5 vagas por destino, ordenadas pela diária avulsa,
 * com 7 e 15 dias em R$/dia (mesmo corte editorial da página /precos).
 */
function tabelaTopMarkdown(dest, limit = 5) {
  const unidades = [...unidadesCarro(dest)].sort((a, b) => {
    for (const d of [1, 7, 15]) {
      const ta = totalDe(a, d);
      const tb = totalDe(b, d);
      if (ta != null && tb != null) {
        if (ta !== tb) return ta - tb;
        continue;
      }
      if (ta != null) return -1;
      if (tb != null) return 1;
    }
    return 0;
  });
  const linhas = [
    "| Estacionamento | Diária avulsa | 7 dias (R$/dia) | 15 dias (R$/dia) |",
    "| --- | --- | --- | --- |",
  ];
  for (const u of unidades.slice(0, limit)) {
    const celula = (d) => {
      const total = totalDe(u, d);
      if (total == null) {
        return u.min_stay_days != null && u.min_stay_days > d
          ? `mín. ${u.min_stay_days} diárias`
          : "ver na página";
      }
      return d === 1 ? brl(total) : `${brl(total / d)} (total ${brl(total)})`;
    };
    linhas.push(
      `| ${u.company_name} (${u.parking_type_name}) · [reservar](${SITE_URL}${u.public_path ?? ""}) | ${celula(1)} | ${celula(7)} | ${celula(15)} |`,
    );
  }
  if (unidades.length > limit) {
    const resto = unidades.length - limit;
    linhas.push("", `Mais ${resto} ${resto === 1 ? "vaga" : "vagas"} na tabela completa.`);
  }
  return linhas;
}

{
  const linhas = [
    "---",
    'title: "Preço de estacionamento de aeroporto por diária | Movepark"',
    `description: ${fm(
      metaDescricao({
        keyword: "Preço de estacionamento de aeroporto em tabela",
        extra: `${destinosComPreco.length} aeroportos com reserva online`,
        price: ganchoDePreco(menorDiariaDoSite),
        cta: "comparar",
      }),
    )}`,
    `canonical: ${SITE_URL}/precos`,
    `updated: ${hoje}`,
    "---",
    "",
    "# Índice de preços de estacionamento",
    "",
    "Quanto custa estacionar perto de cada aeroporto, no preço real de reserva: uma",
    "tabela por destino, ordenada pela diária mais baixa, com 7 e 15 dias em R$/dia.",
    "Toda linha é um parceiro Movepark com reserva online. A tabela completa de cada",
    "destino (com 30 diárias) vive em /estacionamentos/<destino>/precos; o Markdown responde no",
    "mesmo endereço com o header `Accept: text/markdown`.",
    "",
  ];
  for (const dest of destinosComPreco) {
    linhas.push(
      `## ${nomeCurto(dest)}`,
      "",
      ...tabelaTopMarkdown(dest),
      "",
      `Tabela completa: ${SITE_URL}${cPrecos(dest)}`,
      "",
    );
  }
  // A página /precos cobre o catálogo inteiro de aeroportos; o gêmeo Markdown
  // fecha a conta listando os que ainda não têm parceiro precificado.
  const comPreco = new Set(destinosComPreco.map((d) => d.slug));
  const semParceiro = destinations.filter((d) => d.type === "airport" && !comPreco.has(d.slug));
  if (semParceiro.length > 0) {
    linhas.push(
      "## Aeroportos ainda sem reserva online",
      "",
      "Nestes aeroportos a Movepark mapeia os estacionamentos da região; a ficha de cada",
      "um (endereço e distância) fica na página do destino, e o preço é a tabela do local.",
      "",
    );
    for (const d of semParceiro) {
      linhas.push(`- ${nomeCurto(d)}: ${SITE_URL}${cDestino(d)}`);
    }
    linhas.push("");
  }
  linhas.push(`Conteúdo integral: ${SITE_URL}/llms-full.txt`, "");
  fs.writeFileSync(path.join(DIST, "precos.md"), linhas.join("\n"));
}

// ---------------------------------------------------------------------------
// precos.json + estacionamentos/<destino>/precos.json: o índice pronto para
// agente ler, sem raspar HTML e sem chave de API.
//
// Asset estático em vez de rota da Public API, e isso é decisão registrada, não
// atalho: o gateway exige `Authorization: Bearer mp_*` em toda rota, e quem
// procuramos aqui (crawler de IA, agente que leu o llms.txt) não tem chave. O
// mesmo retrato do build que alimenta a página e o gêmeo Markdown alimenta o
// JSON, então os três nunca divergem. Ver docs/specs/indice-precos.md.
// ---------------------------------------------------------------------------
{
  // Uma marca de tempo para todos os arquivos deste build: dois números com datas
  // diferentes no mesmo retrato seria o oposto do que o índice promete.
  const geradoEm = new Date().toISOString();

  // Preço pesquisado de lote mapeado, por destino, no formato que o módulo do índice espera.
  // Quem decide se a linha entra (preço, data e fonte, os três) é o módulo, não este script.
  const researched = Object.fromEntries(
    destinations.map((d) => [
      d.slug,
      (prospectsPorDestino.get(d.slug) ?? []).map((p) => ({
        name: p.shortName,
        public_name: p.name,
        slug: p.slug,
        path: `${cDestino(d)}/${p.slug}`,
        distance_km: p.distance_km,
        researched_at: p.researched_at,
        source: fontePorLote.get(p.id)?.source ?? null,
        source_type: fontePorLote.get(p.id)?.type ?? "own_site",
        totals: {
          daily: p.researched[0],
          weekly: p.researched[1],
          biweekly: p.researched[2],
          monthly: p.researched[3],
        },
      })),
    ]),
  );

  const comum = {
    priceIndex,
    destinations,
    researched,
    siteUrl: SITE_URL,
    generatedAt: geradoEm,
    urlDestino: cDestino,
    urlPrecos: cPrecos,
  };

  const indice = buildPriceIndexJson(comum);
  fs.writeFileSync(path.join(DIST, "precos.json"), `${JSON.stringify(indice, null, 2)}\n`);

  // Um arquivo por destino que está no índice, com parceiro ou só com preço pesquisado.
  const noIndice = new Set(indice.destinations.map((d) => d.slug));
  for (const dest of destinations.filter((d) => noIndice.has(pubSlug(d)))) {
    const payload = buildPriceIndexJson({ ...comum, scope: pubSlug(dest) });
    escreverNoDestino(dest, "precos.json", `${JSON.stringify(payload, null, 2)}\n`);
  }
}

// ---------------------------------------------------------------------------
// llms-full.txt
// ---------------------------------------------------------------------------
{
  const linhas = [
    "# Movepark: conteúdo completo",
    "",
    "Este arquivo traz o conteúdo integral da central de FAQ, os destinos cobertos e",
    "o índice do blog do Movepark, inline, para leitura de ponta a ponta por sistemas",
    `de IA. Gerado no build de ${hoje}.`,
    "",
    ...(ACHADOS.length ? [...ACHADOS.map((a) => `- ${a}`), ""] : []),
    `Índice do FAQ: ${SITE_URL}/faq`,
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    "",
    "## FAQ: perguntas gerais",
    "",
  ];

  const bloco = (f) => {
    const out = [`### ${f.question}`, ""];
    if (f.slug) out.push(`URL: ${urlPergunta(f)}`, "");
    out.push(f.answer, "");
    // A pergunta é `###` aqui, então o corpo (escrito para a página, onde abre em `##`)
    // desce dois níveis. Sem isso o arquivo tinha 263 `###` para 212 perguntas e o corpo
    // de uma resposta abria seção no mesmo nível de "## FAQ: perguntas gerais".
    if (f.body_md) out.push(rebaixarHeadings(f.body_md, 2), "");
    return out;
  };

  for (const f of globais) linhas.push(...bloco(f));

  for (const [, itens] of [...porDestino.entries()].sort((a, b) =>
    nomeDestino(a[1][0]).localeCompare(nomeDestino(b[1][0]), "pt-BR"),
  )) {
    linhas.push(`## FAQ: ${nomeDestino(itens[0])}`, "");
    for (const f of itens) linhas.push(...bloco(f));
  }

  linhas.push("## Destinos com estacionamento", "");
  for (const d of destinations) {
    const cidade = [d.city, d.state].filter(Boolean).join("/");
    linhas.push(
      `- ${d.name}${d.code ? ` (${d.code})` : ""}${cidade ? `, ${cidade}` : ""}: ${SITE_URL}${cDestino(d)}`,
    );
  }

  if (destinosComPreco.length > 0) {
    linhas.push("", "## Índice de preços (motor de reservas, valor do checkout)", "");
    for (const dest of destinosComPreco) {
      linhas.push(`### ${nomeCurto(dest)}`, "", `URL: ${SITE_URL}${cPrecos(dest)}`, "");
      {
        const frase = linhaMenorPorDia(resumoPorDuracao(dest, diasIndice), `em ${nomeCurto(dest)}`);
        if (frase) linhas.push(frase, "");
      }
      // O R$/dia sai junto, igual ao `precos.md` de cada destino. Sem ele o arquivo publicava
      // só o total da faixa, e a diária mais barata do parceiro (a que decide a comparação na
      // resposta de uma IA) ficava de fora: o Virapark aparecia com os R$ 40,00 da primeira
      // diária, nunca com os R$ 24,90 que ele pratica da sétima em diante.
      for (const r of resumoPorDuracao(dest, diasIndice)) {
        const porDia = r.dias > 1 ? `, ${brl(r.total / r.dias)} por diária` : "";
        linhas.push(
          `- ${durLabel(r.dias)}: a partir de ${brl(r.total)} no ${r.u.company_name} (${r.u.parking_type_name}${porDia})`,
        );
      }
      linhas.push(...tabelaMarkdown(dest, diasIndice), "");
      // Distância, traslado e nota por unidade, além da tabela de preço: é o detalhe que faltava
      // aqui (o `llms.txt` já tinha, ver `linhaUnidade` acima). Sem isso o `llms-full.txt`
      // respondia preço mas não "qual tem traslado" ou "qual tem melhor nota" sem abrir outra URL.
      const unidadesDest = unidadesCarro(dest);
      if (unidadesDest.length > 0) {
        linhas.push("", "Detalhe por unidade:");
        for (const u of unidadesDest) linhas.push(linhaUnidade(u));
      }
      linhas.push("");
    }
  }

  linhas.push("", "## Blog (índice)", "");
  for (const p of posts) {
    // A frase do post entra junto do título: índice de títulos soltos obriga o agente a abrir
    // 86 URLs para descobrir qual responde a pergunta dele. Com a description ao lado, ele
    // escolhe na lista, e é a mesma frase que a SERP mostra.
    const resumo = (p.meta_description ?? p.ai_summary ?? p.excerpt ?? "")
      .replace(/\s+/g, " ")
      .trim();
    linhas.push(`- ${p.title}: ${SITE_URL}/blog/${p.slug}/`);
    if (resumo) linhas.push(`  ${resumo}`);
  }
  linhas.push(
    "",
    "Cada post responde em Markdown puro no mesmo endereço com `Accept: text/markdown`.",
    "",
  );

  fs.writeFileSync(path.join(DIST, "llms-full.txt"), linhas.join("\n"));
}

// ---------------------------------------------------------------------------
// destinos/<slug>.md — o gêmeo Markdown da página de destino, a página que
// disputa "estacionamento aeroporto <nome>". Mesma ordem de blocos da React:
// intro, quanto custa, estacionamentos com link, FAQ do destino.
// ---------------------------------------------------------------------------
{
  fs.mkdirSync(path.join(DIST, "estacionamentos"), { recursive: true });
  const precoPorSlugDest = new Map(destinosComPreco.map((d) => [d.slug, d]));

  for (const d of destinations) {
    const rotulo = d.seo_label ?? nomeCurto(d);
    const precoDestino = precoPorSlugDest.get(d.slug);
    const resumoTitulo = precoDestino ? resumoPorDuracao(precoDestino, diasIndice) : [];
    const menorTitulo = menorPorDia(resumoTitulo.map((r) => ({ days: r.dias, total: r.total })));
    const titulo =
      d.type === "airport" && menorTitulo
        ? tituloDestinoComPreco(d, {
            perDayText: brl(menorTitulo.perDay),
            days: menorTitulo.days,
            semPreco: `Estacionamento ${rotulo} | Movepark`,
          })
        : `Estacionamento ${rotulo} | Movepark`;
    const mapeadosDoCard = (prospectsPorDestino.get(d.slug) ?? []).length;
    const linhas = [
      "---",
      `title: ${fm(titulo)}`,
      `description: ${fm(
        metaDescricao({
          keyword: `Estacionamento ${rotulo.replace(/\s*\([^)]*\)\s*$/, "")}`,
          // Sem preço de reserva, a prova é a contagem de lotes mapeados e o fato de
          // não haver reserva online. "Compare e reserve" nessa página contradiz o HTML.
          extra: (() => {
            const cidade = [d.city, d.state].filter(Boolean).join("/") || null;
            if (!precoDestino) {
              const prova =
                mapeadosDoCard > 0
                  ? `${mapeadosDoCard} ${mapeadosDoCard === 1 ? "estacionamento mapeado" : "estacionamentos mapeados"}, sem reserva online ainda`
                  : null;
              return [cidade, prova].filter(Boolean).join(", ") || null;
            }
            const mapeados =
              mapeadosDoCard > 0
                ? `${mapeadosDoCard} ${mapeadosDoCard === 1 ? "estacionamento mapeado" : "estacionamentos mapeados"}`
                : null;
            return [cidade, mapeados].filter(Boolean).join(", ") || null;
          })(),
          price: ganchoDoResumo(resumoTitulo),
          cta: precoDestino ? "comparar" : "consultar",
        }),
      )}`,
      `canonical: ${SITE_URL}${cDestino(d)}`,
      `updated: ${hoje}`,
      "---",
      "",
      `# Estacionamento ${rotulo.replace(/\s*\([^)]*\)\s*$/, "")}`,
      "",
    ];

    if (d.intro) linhas.push(d.intro, "");

    const preco = precoPorSlugDest.get(d.slug);
    const resumo = preco ? resumoPorDuracao(preco, diasIndice) : [];
    if (resumo.length > 0) {
      // Resposta rápida primeiro (uma linha por duração), depois a matriz completa
      // por operadora. O gêmeo espelha a página React, que passou a trazer a matriz
      // em vez de só o "a partir de": resumo sem comparação não sustenta citação.
      linhas.push(`## Quanto custa estacionar n${artigoDestino(d)} ${rotuloPrimario(d)}?`, "");
      {
        const frase = linhaMenorPorDia(resumo, `n${artigoDestino(d)} ${rotuloPrimario(d)}`);
        if (frase) linhas.push(frase, "");
      }
      for (const r of resumo) {
        linhas.push(
          `- ${durLabel(r.dias)}: a partir de ${brl(r.total)} no ${r.u.company_name} (${r.u.parking_type_name})${r.dias > 1 ? `, ${brl(r.total / r.dias)} por diária` : ""}`,
        );
      }
      linhas.push("", ...tabelaMarkdown(preco, diasIndice), "");
      linhas.push(
        `Preços do motor de reservas da Movepark, conferidos em ${hojeBR}. O valor entre parênteses é o balcão do estacionamento, sem reserva.`,
        "",
        `Tabela completa: ${SITE_URL}${cPrecos(d)}`,
        `Como apuramos: ${SITE_URL}/metodologia`,
        "",
      );
    }

    // Distância medida no banco (PostGIS), a mesma lista da página React. Só quem
    // tem medida entra: distância declarada por estacionamento não vale nada aqui.
    const comDistancia = (preco ? unidadesCarro(preco) : [])
      .filter((u) => u.distance_m != null)
      .reduce((acc, u) => {
        const chave = `${u.company_slug}/${u.location_slug}`;
        if (!acc.has(chave) || acc.get(chave).distance_m > u.distance_m) acc.set(chave, u);
        return acc;
      }, new Map());
    const mapeadosDoDestino = (prospectsPorDestino.get(d.slug) ?? []).filter(
      (p) => p.distance_km != null,
    );
    const ancora = d.type === "airport" || d.type === "bus_terminal" ? " do terminal" : "";
    const linhasDistancia = [
      ...[...comDistancia.values()].map((u) => ({
        metros: u.distance_m,
        texto: `- ${u.company_name}: ${fmtDistancia(u.distance_m)}${ancora} (${SITE_URL}/p/${u.company_slug}/${u.location_slug}/${u.parking_type_code})`,
      })),
      ...mapeadosDoDestino.map((p) => ({
        metros: Math.round(p.distance_km * 1000),
        texto: `- ${p.name}: ${fmtDistancia(Math.round(p.distance_km * 1000))}${ancora}, sem reserva online em parceria com a Movepark (${SITE_URL}/estacionamentos/${d.slug}/${p.slug})`,
      })),
    ].sort((a, b) => a.metros - b.metros);
    if (linhasDistancia.length > 0) {
      linhas.push(
        `## Distância até ${d.type === "airport" ? "o terminal" : nomeCurto(d)}`,
        "",
        "Medida a partir das coordenadas de cada endereço, no banco de dados da Movepark.",
        "",
        ...linhasDistancia.map((l) => l.texto),
        "",
      );
    }

    const unidades = preco ? unidadesCarro(preco) : [];
    if (unidades.length > 0) {
      linhas.push("## Estacionamentos com reserva online", "");
      const vistos = new Set();
      for (const u of unidades) {
        const chave = `${u.company_slug}/${u.location_slug}`;
        if (vistos.has(chave)) continue;
        vistos.add(chave);
        linhas.push(
          `- ${u.company_name}: ${SITE_URL}/p/${u.company_slug}/${u.location_slug}/${u.parking_type_code}`,
        );
      }
      linhas.push("");
    }

    // As mesmas duas camadas da página (ADR-002): as do destino e, depois, as gerais, que a
    // página mostra no accordion e põe no FAQPage. Sem as gerais o .md tinha metade das
    // perguntas do HTML (12 contra 21 em Congonhas, 26/11/2026).
    const { doDestino: faqsDest, gerais: faqsGerais } = faqDaPaginaDeDestino(faqs, d.slug);
    const blocoPergunta = (f) => {
      linhas.push(`### ${f.question}`, "");
      if (f.slug) linhas.push(`URL: ${urlPergunta(f)}`, "");
      linhas.push(f.answer, "");
    };
    if (faqsDest.length > 0 || faqsGerais.length > 0) {
      linhas.push("## Perguntas frequentes", "");
      faqsDest.forEach(blocoPergunta);
      if (faqsGerais.length > 0) {
        linhas.push("## Perguntas gerais sobre reservar pela Movepark", "");
        faqsGerais.forEach(blocoPergunta);
      }
    }

    linhas.push(
      `Reservar: ${SITE_URL}/search?dest=${encodeURIComponent(d.code)}`,
      `Todos os destinos: ${SITE_URL}/estacionamentos`,
      "",
    );

    linhas.push(...blocoAchados);
    fs.writeFileSync(path.join(DIST, "estacionamentos", `${pubSlug(d)}.md`), linhas.join("\n"));
  }
}

// ---------------------------------------------------------------------------
// estacionamentos/<destino>/mais-barato.md: a intenção "mais barato" em Markdown,
// com vencedor e segunda opção por duração (mesma regra da página React).
// ---------------------------------------------------------------------------
{
  // Mesmas durações da tabela de preço pesquisado da página (DESTINO_DURATIONS).
  const DIAS_PESQUISA = [1, 7, 15, 30];

  for (const dest of destinosComPreco) {
    const nome = nomeCurto(dest)
      .replace(/\s*\([^)]*\)\s*$/, "")
      .trim();
    const linhasTabela = [];
    const ranking = [];
    for (const d of diasIndice) {
      const ordenadas = unidadesCarro(dest)
        .map((u) => ({ u, total: totalDe(u, d) }))
        .filter((x) => x.total != null)
        .sort((a, b) => a.total - b.total);
      if (ordenadas.length === 0) continue;
      const [v, vice] = ordenadas;
      // Mesmo rótulo do `unitLabel` da página: empresa com mais de uma unidade na praça leva o
      // nome da unidade, senão a frase do .md e a do HTML divergiriam.
      const unidadesDaEmpresa = new Set(
        unidadesCarro(dest)
          .filter((o) => o.company_slug === v.u.company_slug)
          .map((o) => o.location_slug),
      );
      ranking.push({
        days: d,
        vencedor: {
          label:
            unidadesDaEmpresa.size > 1
              ? `${v.u.company_name} (${v.u.location_name})`
              : v.u.company_name,
          parkingTypeName: v.u.parking_type_name,
          total: v.total,
          perDay: v.total / d,
        },
      });
      linhasTabela.push(
        `| ${durLabel(d)} | ${v.u.company_name} (${v.u.parking_type_name}) | ${brl(v.total)} (${brl(v.total / d)}/dia) | ${vice ? `${vice.u.company_name}, ${brl(vice.total)}` : "sem segunda opção"} |`,
      );
    }
    if (linhasTabela.length === 0) continue;

    // O mercado da praça (Conteúdo 39): lote mapeado com preço pesquisado. A resposta sai do
    // mesmo módulo da página React, então o .md e o HTML dizem a mesma coisa.
    const lotesDaPraca = prospectsPorDestino.get(dest.slug) ?? [];
    const pesquisados = lotesDaPraca
      .filter((p) => p.researched_at && p.researched.some((v) => v != null))
      .map((p) => ({
        shortLabel: p.shortName,
        path: `${cDestino(dest)}/${p.slug}`,
        totals: p.researched,
        researchedAt: p.researched_at,
      }))
      .sort(
        (a, b) =>
          (a.totals[1] ?? a.totals[0] ?? Infinity) - (b.totals[1] ?? b.totals[0] ?? Infinity),
      );
    // Mesma regra do `aeroportoEmProsa` (src/features/faqs/faqPagina.logic.ts).
    const nomeProsa =
      !dest.name.startsWith("Aeroporto") || dest.name.length <= 28
        ? dest.name
        : `Aeroporto de ${nome}`;
    const resposta = respostaMaisBarato({
      prosa: nomeProsa,
      linhas: ranking,
      pesquisados,
      days: DIAS_PESQUISA,
    });

    const linhas = [
      "---",
      `title: "Estacionamento mais barato em ${nome} (${dest.code}) | Movepark"`,
      `description: ${fm(
        metaDescricao({
          keyword: `Estacionamento mais barato em ${nome} (${dest.code})`,
          extra: "vencedor e segunda opção por duração",
          price:
            resposta.menorDoMercado.perDay != null
              ? ganchoPorDia(resposta.menorDoMercado)
              : ganchoDePreco(resposta.menorDoMercado.total, resposta.menorDoMercado.days),
          // Menor preço de terceiro: o CTA não promete reserva por ele (ADR-009).
          cta: resposta.menorDoMercado.pesquisado ? "conferir" : "comparar",
        }),
      )}`,
      `canonical: ${SITE_URL}${cMaisBarato(dest)}`,
      `updated: ${hoje}`,
      "---",
      "",
      `# Qual é o estacionamento mais barato perto de ${nome}?`,
      "",
      resposta.direta.replace(/\u00a0/g, " "),
      "",
      "## Menor preço com reserva pela Movepark",
      "",
      "Vencedor e segunda opção por duração, com o preço do motor de reservas (o mesmo do checkout). O ranking muda quando a tabela do parceiro muda.",
      "",
      "| Período | Mais barato | Total | Segunda opção |",
      "| --- | --- | --- | --- |",
      ...linhasTabela,
      "",
      `Tabela completa e preço de balcão: ${SITE_URL}${cPrecos(dest)}`,
      `Reservar: ${SITE_URL}${cDestino(dest)}`,
      "",
    ];

    if (pesquisados.length > 0) {
      linhas.push(
        "## Sem reserva online em parceria com a Movepark",
        "",
        "Preços que a Movepark pesquisou para cada estacionamento, com a data da pesquisa. A reserva é com o próprio estacionamento, e o valor pode ter mudado desde então.",
        "",
        `| Estacionamento | ${DIAS_PESQUISA.map(durLabel).join(" | ")} | Pesquisado em |`,
        `| --- | ${DIAS_PESQUISA.map(() => "---").join(" | ")} | --- |`,
        ...pesquisados.map(
          (r) =>
            `| [${r.shortLabel}](${SITE_URL}${r.path}) | ${r.totals.map((t) => (t == null ? "não pesquisado" : brl(t))).join(" | ")} | ${r.researchedAt.split("-").reverse().join("/")} |`,
        ),
        "",
      );
    }

    const comPreco = new Set(pesquisados.map((r) => r.path));
    const mapeadosMd = lotesDaPraca.filter((m) => !comPreco.has(`${cDestino(dest)}/${m.slug}`));
    if (mapeadosMd.length > 0) {
      linhas.push(
        "## E os outros estacionamentos da região?",
        "",
        "Estes lotes ainda não têm preço pesquisado pela Movepark, incluindo o oficial do aeroporto quando existe. A ficha traz endereço, mapa e a nota do Google; o preço você confirma com o próprio estacionamento.",
        "",
        ...mapeadosMd.map((m) => `- [${m.name}](${SITE_URL}${cDestino(dest)}/${m.slug})`),
        "",
      );
    }
    linhas.push(...blocoAchados);
    escreverNoDestino(dest, "mais-barato.md", linhas.join("\n"));
  }
}

// ---------------------------------------------------------------------------
// estacionamentos/<destino>/<lote>.md: o gêmeo Markdown da página da unidade.
// Sem ele, Accept: text/markdown numa unidade cai no llms.txt genérico.
//
// Ele nascia em `p/<company>/<location>/<type>.md`, que era a URL da ficha ANTES da migração
// para `/estacionamentos/<destino>/<lote>`. O arquivo continuou sendo escrito, mas no endereço
// que ninguém mais pede: o worker procura o `.md` do caminho pedido, não achava, e devolvia o
// llms.txt com 200. Na prática, um agente que buscasse a ficha do Virapark em Markdown recebia
// o índice do site inteiro, sem os R$ 24,90 por diária que são o piso da tabela dele.
//
// O arquivo agora é UM POR UNIDADE, não por tipo de vaga, porque a URL também é: a ficha mostra
// coberta, descoberta e valet na mesma página (`?vaga=` escolhe a que fica em evidência, sem
// criar outra página). Cada tipo vira uma tabela dentro do mesmo gêmeo.
// ---------------------------------------------------------------------------
/** So codigo IATA de verdade merece parenteses; slug de terminal nao e codigo. */
const comCodigo = (dest, nome) =>
  /^[A-Z]{3}$/.test(dest.code ?? "") ? `${nome} (${dest.code})` : nome;

let unidadesMd = 0;
/** Quantos gêmeos de unidade saíram com o corpo da página, além da tabela. */
let fichasComCorpo = 0;
for (const dest of destinosComPreco) {
  const nome = nomeCurto(dest)
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();

  // Agrupa por `public_path`, que é o caminho real da ficha (o mesmo que o índice de preços
  // usa no botão Reservar). Unidade sem caminho público fica de fora: escrever num palpite de
  // rota recria exatamente o bug que este bloco conserta.
  const porFicha = new Map();
  for (const u of unidadesCarro(dest)) {
    if (!u.public_path) continue;
    const atual = porFicha.get(u.public_path) ?? [];
    atual.push(u);
    porFicha.set(u.public_path, atual);
  }

  for (const [caminho, tipos] of porFicha) {
    const corpo = [];
    for (const u of tipos) {
      const tabela = [];
      for (const d of diasIndice) {
        const total = totalDe(u, d);
        if (total == null) continue;
        tabela.push(`| ${durLabel(d)} | ${brl(total)} | ${brl(total / d)}/dia |`);
      }
      if (tabela.length === 0) continue;
      corpo.push(
        `## ${u.parking_type_name}`,
        "",
        "| Período | Total | Por dia |",
        "| --- | --- | --- |",
        ...tabela,
        "",
      );
    }
    if (corpo.length === 0) continue;

    const primeira = tipos[0];
    const urlPagina = `${SITE_URL}${caminho}`;
    const opcoesDaFicha = (lista) =>
      lista.flatMap((u) =>
        diasIndice.map((d) => ({
          days: d,
          total: totalDe(u, d),
          onde: u.company_name,
          vaga: u.parking_type_name,
        })),
      );
    const porDiaDaFicha = menorPorDia(opcoesDaFicha(tipos));
    // A ficha é o menor preço por dia da praça? A conta é a mesma do resumo do destino, sobre
    // as vagas de carro de todos os parceiros, então a afirmação não depende de texto à mão.
    const porDiaDaPraca = menorPorDia(opcoesDaFicha(unidadesCarro(dest)));
    const lideraAPraca =
      porDiaDaFicha != null &&
      porDiaDaPraca != null &&
      Math.round(porDiaDaFicha.perDay * 100) <= Math.round(porDiaDaPraca.perDay * 100) &&
      unidadesCarro(dest).some((u) => !tipos.includes(u));
    const resumoDaFicha = porDiaDaFicha
      ? [
          `Menor preço por dia no ${primeira.company_name}: ${brl(porDiaDaFicha.perDay)} (${porDiaDaFicha.vaga})${
            porDiaDaFicha.days > 1
              ? `, em ${porDiaDaFicha.days} diárias por ${brl(porDiaDaFicha.total)}`
              : ""
          }.${
            lideraAPraca
              ? ` É o menor preço por dia perto de ${comCodigo(dest, nome)} entre os estacionamentos com reserva pela Movepark.`
              : ""
          }`,
          "",
        ]
      : [];
    const distancia =
      primeira.distance_m != null ? ` a ${fmtDistancia(primeira.distance_m)} do terminal` : "";
    const destino = path.join(DIST, caminho.replace(/^\/+/, ""));
    // O resto do gêmeo (resumo, comparativo, pontos, chegada e volta, perguntas, vizinhos,
    // origem dos dados) sai do HTML que o build acabou de renderizar, para dizer o mesmo que
    // a página. Sem o HTML, ou se a leitura falhar, o gêmeo sai só com a tabela, como antes:
    // artefato de IA nunca derruba o deploy.
    let daPagina = null;
    const htmlDaFicha = [`${destino}.html`, path.join(destino, "index.html")].find((f) =>
      fs.existsSync(f),
    );
    if (htmlDaFicha) {
      try {
        daPagina = fichaHtmlParaMd(fs.readFileSync(htmlDaFicha, "utf8"), SITE_URL);
        fichasComCorpo += 1;
      } catch (e) {
        console.warn(`[geo] gêmeo de ${caminho} sem o corpo da página: ${e?.message ?? e}`);
      }
    }
    const linhas = [
      "---",
      `title: "${primeira.company_name} perto de ${comCodigo(dest, nome)}: preço por diária | Movepark"`,
      `description: ${fm(
        metaDescricao({
          keyword: `${keywordDestino(dest)}: ${primeira.company_name}`,
          extra: fmtDistancia(primeira.distance_m)
            ? `a ${fmtDistancia(primeira.distance_m)} do terminal`
            : null,
          // O menor preço por dia entre TODOS os tipos de vaga da ficha. Antes saía o da
          // primeira vaga da lista (a coberta, por ordem alfabética), e a Pare Seguro aparecia
          // para os agentes como "a partir de R$ 38,90 a diária" quando a descoberta dela é o
          // menor preço por dia de Guarulhos (02/12/2026).
          price: ganchoPorDia(porDiaDaFicha),
          cta: primeira.checkout_mode === "hub" ? "reservar" : "comparar",
        }),
      )}`,
      `canonical: ${urlPagina}`,
      `updated: ${hoje}`,
      "---",
      "",
      `# ${primeira.company_name}: quanto custa perto de ${nome}`,
      "",
      // Com o HTML da ficha em mãos, a abertura é a da página. A frase antiga dizia "com
      // reserva online pela Movepark" também para a unidade de checkout externo, cuja reserva
      // fecha no site do estacionamento (ADR-009).
      ...(daPagina?.abertura.length
        ? daPagina.abertura
        : [
            primeira.checkout_mode === "hub"
              ? `O ${primeira.company_name} é um estacionamento perto de ${comCodigo(dest, nome)}${distancia}, com reserva online pela Movepark. Preços do motor de reservas, os mesmos do checkout.`
              : `O ${primeira.company_name} é um estacionamento perto de ${comCodigo(dest, nome)}${distancia}. A reserva é concluída no site do próprio estacionamento.`,
            "",
          ]),
      ...resumoDaFicha,
      "## Tabela de preços",
      "",
      `A coluna "Por dia" mostra a diária de cada faixa de duração:`,
      "",
      ...corpo.map((l) => (l.startsWith("## ") ? `#${l}` : l)),
      ...(daPagina ? corpoDaFichaEmMd(daPagina) : []),
      `Reservar ou ver a página completa (fotos, traslado, avaliações): ${urlPagina}`,
      `Comparar com os outros estacionamentos da região: ${SITE_URL}${cPrecos(dest)}`,
      `Todos os estacionamentos em ${nome}: ${SITE_URL}${cDestino(dest)}`,
      "",
    ];
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(`${destino}.md`, linhas.join("\n"));
    unidadesMd += 1;
  }
}

// ---------------------------------------------------------------------------
// estacionamentos/<destino>/<lote>.md: gêmeo do lote mapeado (ADR-010).
//
// Até 07/12/2026 dizia que "o preço se confirma na cotação com o próprio estacionamento",
// enquanto a página mostrava a tabela pesquisada com a data: a mesma consulta respondida com
// duas coisas. Agora título, abertura e perguntas do lote saem de `ficha-lote-mapeado.mjs`, o
// mesmo módulo da página, e a tabela usa as mesmas quatro durações.
// ---------------------------------------------------------------------------
/** O nome sem a razão social, como `nomeDeExibicaoDoLote` em loteMapeado.logic.ts. */
const nomeDoLote = (nome) =>
  nome
    .trim()
    .replace(/\s*\([^)]*\b(ltda|s\.?\/?a\.?|me|epp|eireli)\.?\s*\)\s*$/i, "")
    .trim() || nome.trim();
/** O lugar junto da marca, como `lugarDaMarca` em src/lib/seo.ts. */
const lugarDoDestino = (d) => {
  const lugar = rotuloPrimario(d);
  return lugar.replace(/^aeroporto\s+(de\s+|do\s+|da\s+)?/i, "").trim() || lugar;
};
const DURACOES_PESQUISADAS = [
  [1, "1 diária"],
  [7, "7 diárias"],
  [15, "15 diárias"],
  [30, "30 diárias"],
];
const destinosComReserva = new Set(
  destinosComPreco.filter((x) => unidadesCarro(x).length > 0).map((x) => x.slug),
);

/**
 * Quem reserva online no destino, com o preço em texto: o mesmo que `vizinhosDoLote` e
 * `textoDoPreco` (src/features/destinations/vizinhosDoLote.logic.ts) entregam à página, para a
 * pergunta "quais as alternativas com reserva online?" sair igual nos dois lugares.
 */
const alternativasDoDestino = (dest) => {
  const porFicha = new Map();
  for (const u of unidadesCarro(dest)) {
    if (!u.public_path) continue;
    const validos = (u.prices ?? [])
      .filter((p) => p.days > 0 && Number.isFinite(p.total) && p.total > 0)
      .sort((a, b) => a.days - b.days);
    const estadia = validos.find((p) => p.days === 7) ?? validos[0] ?? null;
    const porDia = estadia ? Math.round((estadia.total / estadia.days) * 100) / 100 : null;
    const atual = porFicha.get(u.public_path);
    if (!atual || (porDia != null && (atual.porDia == null || porDia < atual.porDia))) {
      porFicha.set(u.public_path, {
        nome: (u.location_public_name ?? "").split(" - ")[0].trim() || u.company_name.trim(),
        porDia: porDia ?? atual?.porDia ?? null,
        dias: estadia?.days ?? atual?.dias ?? null,
        total: estadia?.total ?? atual?.total ?? null,
        distancia: u.distance_m ?? Infinity,
      });
    }
  }
  return [...porFicha.values()]
    .sort(
      (a, b) =>
        (a.porDia ?? Infinity) - (b.porDia ?? Infinity) ||
        a.distancia - b.distancia ||
        a.nome.localeCompare(b.nome, "pt-BR"),
    )
    .map((v) => ({
      nome: v.nome,
      preco:
        v.porDia == null
          ? null
          : v.dias === 1
            ? `${brl(v.total)} a diária`
            : `${brl(v.porDia)} por dia em ${v.dias} diárias`,
    }));
};
const alternativasPorDestino = new Map(
  destinosComPreco.map((x) => [x.slug, alternativasDoDestino(x)]),
);

/** O preço pesquisado do lote no formato de `ficha-lote-mapeado.mjs`, ou nulo. */
const precoDoLote = (m) => {
  const linhas = DURACOES_PESQUISADAS.map(([days, label], i) => {
    const total = m.researched[i];
    return total != null && total > 0 ? { days, label, total, perDay: total / days } : null;
  }).filter(Boolean);
  // A RPC já devolve nulo quando a pesquisa passou da validade (90 dias).
  return m.researched_at && linhas.length > 0 ? { linhas, researchedAt: m.researched_at } : null;
};
const unidadesPorDestino = new Map(destinosComPreco.map((x) => [x.slug, x.units ?? []]));

let lotesMd = 0;
for (const d of destinations) {
  const cards = prospectsPorDestino.get(d.slug) ?? [];
  if (cards.length === 0) continue;
  // Todos os lotes do destino, para a posição de preço e a coluna do estacionamento oficial.
  const lotesDoDestino = cards.map((c) => ({
    id: c.id,
    nome: nomeDoLote(c.shortName),
    nomeBruto: c.shortName,
    caminho: `${cDestino(d)}/${c.slug}`,
    distanciaKm: c.distance_km,
    preco: precoDoLote(c),
  }));
  const referencia = d.short_name ?? d.name;
  const lugar = lugarDoDestino(d);
  for (const m of cards) {
    // `pubSlug`, não `d.slug`: o slug do banco e o da URL divergem em alguns destinos
    // (`aeroporto-de-viracopos` contra `aeroporto-viracopos`), e o gêmeo escrito no slug do
    // banco ficava num caminho que ninguém pede, caindo no llms.txt igual ao da unidade.
    const urlFicha = `${SITE_URL}${cDestino(d)}/${m.slug}`;
    const nome = nomeDoLote(m.shortName);
    const distanciaTexto =
      m.distance_km != null ? fmtDistancia(Math.round(m.distance_km * 1000)) : null;
    const preco = precoDoLote(m);
    const temAvaliacoes = m.google_rating != null && m.google_rating_count > 0;
    const perguntas = perguntasDoLoteMapeado({
      nome,
      endereco: m.address,
      distanciaTexto,
      referencia,
      preco,
      temReservaNoDestino: destinosComReserva.has(d.slug),
      alternativas: alternativasPorDestino.get(d.slug) ?? [],
    });
    const resumo = [
      m.address && `- Endereço: ${m.address}`,
      distanciaTexto && `- Distância: ${distanciaTexto} do ${referencia}, em linha reta`,
      temAvaliacoes &&
        `- Nota no Google: ${m.google_rating.toFixed(1).replace(".", ",")} de 5, em ${m.google_rating_count.toLocaleString("pt-BR")} avaliações`,
      "- Reserva: direto com o estacionamento. Ainda não vende pela Movepark.",
      "- Traslado, horário e vaga coberta: não informados. A Movepark ainda não conferiu com o estacionamento.",
    ].filter(Boolean);
    const tabela = preco
      ? [
          "| Diárias | Total | Por diária |",
          "| --- | --- | --- |",
          ...preco.linhas.map((l) => `| ${l.label} | ${brl(l.total)} | ${brl(l.perDay)} |`),
          "",
          `Preço pesquisado por nós em ${preco.researchedAt.slice(0, 10).split("-").reverse().join("/")}, no canal do próprio estacionamento. Não é reserva pela Movepark.`,
        ]
      : ["Preço: não informado. Este estacionamento ainda não publica tarifas na Movepark."];
    const linhas = [
      "---",
      `title: ${fm(tituloDoLoteMapeado({ marca: nome, lugar, temPreco: preco != null, temAvaliacoes }))}`,
      // A mesma description da página (`buildMetaDescription` em estacionamento-mapeado.tsx):
      // nome com a palavra-chave, o destino, a distância e o preço pesquisado com a data.
      `description: ${fm(
        metaDescricao({
          keyword: `${/^estacionamentos?\b/i.test(nome) ? nome : `Estacionamento ${nome}`}, ${referencia}`,
          extra: distanciaTexto ? `a ${distanciaTexto} do terminal, em ${d.city}` : d.city,
          price: preco
            ? (() => {
                const l = preco.linhas[0];
                const data = preco.researchedAt.slice(0, 10).split("-").reverse().join("/");
                const periodo = l.days === 1 ? "a diária" : `em ${l.days} diárias`;
                // As duas primeiras variações levam a nota do Google, como
                // `ganchoDoPrecoPesquisado` na página.
                const nota = temAvaliacoes ? m.google_rating.toFixed(1).replace(".", ",") : null;
                return [
                  ...(nota
                    ? [
                        `Nota ${nota} no Google (${m.google_rating_count.toLocaleString("pt-BR")} avaliações). Preço pesquisado em ${data}: ${brl(l.total)} ${periodo}.`,
                        `Nota ${nota} no Google. ${brl(l.total)} ${periodo}, pesquisado em ${data}.`,
                      ]
                    : []),
                  `Preço no site do estacionamento, conferido em ${data}: ${brl(l.total)} ${periodo}.`,
                  `${brl(l.total)} ${periodo} no site do estacionamento (${data}).`,
                ];
              })()
            : temAvaliacoes
              ? `Nota ${m.google_rating.toFixed(1).replace(".", ",")} no Google, em ${m.google_rating_count.toLocaleString("pt-BR")} avaliações.`
              : null,
          cta: "consultar",
        }),
      )}`,
      `canonical: ${urlFicha}`,
      `updated: ${hoje}`,
      "---",
      "",
      `# ${h1DoLoteMapeado({ marca: nome, lugar, temPreco: preco != null, temAvaliacoes })}`,
      "",
      aberturaDoLoteMapeado({ nome, distanciaTexto, referencia, preco }),
      "",
      // O selo e o link da página (estacionamento-mapeado.tsx): o comparador de preços DESTE
      // aeroporto onde há parceiro, a página do destino onde ainda não há.
      destinosComReserva.has(d.slug)
        ? `Sem reserva online em parceria com a Movepark. Comparar estacionamentos parceiros em ${d.short_name ?? d.name}: ${SITE_URL}${cPrecos(d)}`
        : `Sem reserva online em parceria com a Movepark. Comparar estacionamentos em ${d.short_name ?? d.name}: ${SITE_URL}${cDestino(d)}`,
      "",
      `## ${nome} em resumo`,
      "",
      ...resumo,
      "",
      "### Quanto custa?",
      "",
      ...tabela,
      "",
      // Os mesmos blocos de comparação da página, na mesma ordem (18/12/2026).
      ...blocosDoLoteEmMarkdown({
        nome,
        referencia,
        siteUrl: SITE_URL,
        caminhoDaTabela: cPrecos(d),
        lote: {
          ...lotesDoDestino.find((l) => l.id === m.id),
          latitude: m.latitude,
          longitude: m.longitude,
          placeId: m.google_place_id,
          google: {
            rating: m.google_rating,
            count: m.google_rating_count,
            lidoEm: m.google_fetched_at,
          },
        },
        lotes: lotesDoDestino,
        unidades: unidadesPorDestino.get(d.slug) ?? [],
      }),
      `## Perguntas sobre ${sujeitoDoLote(nome)}`,
      "",
      ...perguntas.flatMap((p) => [`### ${p.question}`, "", p.answer, ""]),
      `Ficha completa: ${urlFicha}`,
      `Estacionamentos com reserva online e preço na hora em ${referencia}: ${SITE_URL}${cDestino(d)}`,
      "",
    ];
    const dir = path.join(DIST, "estacionamentos", pubSlug(d));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${m.slug}.md`), linhas.join("\n"));
    lotesMd += 1;
  }
}

// ---------------------------------------------------------------------------
// blog/<slug>.md: o gêmeo Markdown de cada post publicado.
//
// Passou a ser GERADO em 31/08/2026. Antes eram arquivos versionados em
// `public/blog/`, escritos uma vez pelo import do WordPress, e o resultado foi drift:
// o post de Confins teve o arquivo corrigido à mão e o `body_md` não, então o gêmeo
// dizia uma coisa e a página (que renderiza do banco) dizia outra. Pior, o teste de
// contrato lia o ARQUIVO, então ficou verde enquanto a página citava o host antigo.
//
// Gerando do banco, gêmeo e página não conseguem divergir, e os 35 links absolutos para
// `/destinos/<slug legado>` que moravam nesses arquivos deixam de existir por construção:
// o cabeçalho é montado aqui, com `public_slug`.
// ---------------------------------------------------------------------------
{
  const destinoPorId = new Map(destinations.map((d) => [d.id, d]));
  /*
    Data da tabela de preço por destino, do mesmo índice que alimenta /precos. O gêmeo é o que
    a IA lê, e frescor é o critério de desempate quando duas fontes publicam o mesmo número:
    sem o carimbo aqui, o dado datado ficava só no HTML.
  */
  const precoEmPorDestino = new Map(
    destinosComPreco.map((d) => [
      d.slug,
      (d.units ?? [])
        .map((u) => u.price_updated_at)
        .filter(Boolean)
        .sort()
        .at(-1) ?? null,
    ]),
  );
  fs.mkdirSync(path.join(DIST, "blog"), { recursive: true });

  for (const p of posts) {
    const dest = p.destination_id ? destinoPorId.get(p.destination_id) : null;
    // A `meta_description` vem primeiro: é a frase revisada, na estrutura do site
    // (palavra-chave, menor preço, CTA), e é a mesma que a SERP mostra. O `ai_summary` e o
    // `excerpt` continuam como plano B para post que ainda não tem a frase escrita.
    const resumo = (p.meta_description ?? p.ai_summary ?? p.excerpt ?? "").trim();
    const linhas = [`# ${p.title}`, ""];
    if (resumo) linhas.push(`> ${resumo}`, "");
    linhas.push(`- Publicado em: ${String(p.published_at).slice(0, 10)}`);
    linhas.push(`- URL: ${SITE_URL}/blog/${p.slug}/`);
    // Só no post que publica preço: num guia sem tabela, a data dataria o que a página não diz.
    const precoEm = dest ? precoEmPorDestino.get(dest.slug) : null;
    if (precoEm && /R\$\s?\d/.test(p.body_md ?? "")) {
      linhas.push(`- Preços conferidos no motor de reservas em: ${String(precoEm).slice(0, 10)}`);
    }
    // Só quando o destino tem página no ar: Portugal tem parceiro e `is_published = false`,
    // e apontar para lá seria anunciar endereço que o build não gera.
    if (dest) linhas.push(`- Estacionamentos deste aeroporto: ${SITE_URL}${cDestino(dest)}`);
    linhas.push("", "---", (p.body_md ?? "").trim(), "");
    fs.writeFileSync(path.join(DIST, "blog", `${p.slug}.md`), linhas.join("\n"));
  }

  // O corpus que a IA lê não pode citar o host que aposentamos. A checagem mora aqui, e
  // não num teste de arquivo, porque a fonte agora é o banco: um `body_md` com o host
  // antigo reprova o build em vez de sair publicado em silêncio.
  const comHostAntigo = posts
    .filter((p) => /hub\.movepark\.co|movepark\.com\.br/.test(p.body_md ?? ""))
    .map((p) => p.slug);
  if (comHostAntigo.length > 0) {
    console.error(
      `geo-artifacts: ${comHostAntigo.length} post com host antigo no body_md: ` +
        comHostAntigo.join(", ") +
        ". Corrija no banco: o gêmeo Markdown e a página saem os dois daí.",
    );
    process.exit(1);
  }

  console.log(`geo-artifacts: ${posts.length} gêmeos Markdown de post gerados do banco`);
}

// ---------------------------------------------------------------------------
// blog/feed.xml — RSS 2.0 dos posts publicados. Descoberta de conteúdo por
// agregador e por agente, com o mesmo contrato de URL do blog (com barra).
// ---------------------------------------------------------------------------
{
  const esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const items = posts.slice(0, 50).map((p) => {
    const link = `${SITE_URL}/blog/${p.slug}/`;
    const descricao = p.ai_summary ? `\n      <description>${esc(p.ai_summary)}</description>` : "";
    return `    <item>\n      <title>${esc(p.title)}</title>\n      <link>${link}</link>\n      <guid isPermaLink="true">${link}</guid>\n      <pubDate>${new Date(p.published_at).toUTCString()}</pubDate>${descricao}\n    </item>`;
  });
  const rss = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">`,
    `  <channel>`,
    `    <title>Blog da Movepark</title>`,
    `    <link>${SITE_URL}/blog/</link>`,
    `    <atom:link href="${SITE_URL}/blog/feed.xml" rel="self" type="application/rss+xml" />`,
    `    <description>Guias de estacionamento de aeroporto: preços, comparativos e como reservar com antecedência.</description>`,
    `    <language>pt-BR</language>`,
    `    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>`,
    ...items,
    `  </channel>`,
    `</rss>`,
    ``,
  ];
  fs.mkdirSync(path.join(DIST, "blog"), { recursive: true });
  fs.writeFileSync(path.join(DIST, "blog", "feed.xml"), rss.join("\n"));
}

// ---------------------------------------------------------------------------
// llms.txt: refresh da data e o BLOCO POR AEROPORTO.
//
// Antes daqui saía só uma linha por aeroporto com a menor diária, e apontando
// para `/precos/<slug>`, que virou redirecionamento depois da migração de URL.
// A auditoria de 08/09/2026 mediu o custo: o nosso llms.txt tinha 5,9 KB e 9
// seções contra 16 KB e 16 seções do comparador concorrente, que quebra por
// aeroporto com operadoras e FAQ de cada praça. Um agente que lê o nosso saía
// sem saber quem opera onde.
//
// Agora cada aeroporto com parceiro precificado ganha uma subseção com as
// unidades (preço por duração, distância medida e o que a diária inclui), os
// lotes mapeados e as perguntas do destino com a URL de cada uma. Tudo sai do
// mesmo dado da página, então não existe versão do llms.txt divergindo do site.
// ---------------------------------------------------------------------------
{
  const alvo = path.join(DIST, "llms.txt");
  if (fs.existsSync(alvo)) {
    const secoes = [];
    for (const dest of destinosComPreco) {
      const meta = destinations.find((d) => d.slug === dest.slug);
      if (!meta) continue;
      const nome = nomeCurto(dest)
        .replace(/\s*\([^)]*\)\s*$/, "")
        .trim();
      const unidades = unidadesCarro(dest);
      if (unidades.length === 0) continue;
      const base = `${SITE_URL}/estacionamentos/${pubSlug(meta)}`;

      const bloco = [
        `### ${comCodigo(dest, nome)}${meta.city ? `, ${meta.city}` : ""}${meta.state ? ` (${meta.state})` : ""}`,
        "",
      ];
      // A frase de abertura da praça segue a mesma estrutura das páginas: palavra-chave,
      // menor preço real e CTA. Sem ela o agente tinha que somar a tabela inteira para
      // responder "quanto custa no mínimo".
      const resumoDaPraca = resumoPorDuracao(dest, diasIndice);
      bloco.push(
        metaDescricao({
          keyword: `${keywordDestino(dest)}: quanto custa`,
          extra: `${unidades.length} ${unidades.length === 1 ? "vaga de parceiro" : "vagas de parceiro"}`,
          price: ganchoDoResumo(resumoDaPraca),
          cta: "comparar",
        }),
        "",
      );
      // A resposta de "qual o menor preço" vem antes da lista: o menor por dia e o mais barato
      // de cada duração, com quem pratica. Sem isso o agente lia a frase de abertura ("a partir
      // de R$ X a diária") como o menor preço da praça, e em GRU o menor é o pacote de 30
      // diárias da Pare Seguro, R$ 6,66 por dia (02/12/2026).
      {
        const frase = linhaMenorPorDia(resumoDaPraca, `em ${nome}`);
        if (frase) bloco.push(frase);
        for (const r of resumoDaPraca) {
          const porDia = r.dias > 1 ? `, ${brl(r.total / r.dias)} por diária` : "";
          bloco.push(
            `- Mais barato em ${durLabel(r.dias)}: ${brl(r.total)} no ${r.u.company_name} (${r.u.parking_type_name}${porDia})`,
          );
        }
        bloco.push("");
      }
      bloco.push(`Página: ${base}`, `Tabela de preços: ${base}/precos`, "");
      bloco.push("Com reserva online pela Movepark, da mais barata para a mais cara em 7 diárias:");
      // Ordena pelo total de 7 diárias (a compra mais comum, mesma referência da tabela da
      // página); quem não cota 7 vai para o fim. Antes a ordem era a do banco, e a vaga mais
      // cara de Guarulhos abria a lista.
      const ordenadas = [...unidades].sort((a, b) => {
        const ta = totalDe(a, 7);
        const tb = totalDe(b, 7);
        if (ta == null && tb == null) return 0;
        if (ta == null) return 1;
        if (tb == null) return -1;
        return ta - tb;
      });
      for (const u of ordenadas) bloco.push(linhaUnidade(u));

      const mapeados = (prospectsPorDestino.get(dest.slug) ?? []).filter(
        (p) => p.distance_km != null,
      );
      if (mapeados.length > 0) {
        bloco.push("", "Mapeados, sem reserva online em parceria com a Movepark:");
        for (const p of mapeados.slice(0, 10)) {
          bloco.push(
            `  - ${p.name}, a ${fmtDistancia(Math.round(p.distance_km * 1000))} do terminal: ${base}/${p.slug}`,
          );
        }
      }

      const perguntas = (porDestino.get(dest.slug) ?? []).filter((q) => q.slug);
      if (perguntas.length > 0) {
        bloco.push("", "Perguntas respondidas nesta praça:");
        for (const q of perguntas) bloco.push(`  - ${q.question} ${urlPergunta(q)}`);
      }
      bloco.push("");
      secoes.push(bloco.join("\n"));
    }

    // O menor preço por dia da rede inteira, com praça e parceiro: é a frase que responde
    // "qual o estacionamento de aeroporto mais barato" sem o agente comparar as seções.
    const porDiaDoSite = menorPorDia(
      destinosComPreco.flatMap((dest) =>
        resumoPorDuracao(dest, diasIndice).map((r) => ({
          days: r.dias,
          total: r.total,
          onde: r.u.company_name,
          vaga: `${r.u.parking_type_name}, em ${nomeCurto(dest).replace(/\s*\([^)]*\)\s*$/, "")}`,
        })),
      ),
    );
    const abertura = [
      menorDiariaDoSite == null
        ? "Sem diária cotada no momento deste retrato."
        : `Menor diária do site em ${hojeBR}: ${brl(menorDiariaDoSite)}. Compare e reserve em ${SITE_URL}/precos`,
      porDiaDoSite && porDiaDoSite.days > 1 ? fraseMenorPorDia(porDiaDoSite, "do site") : null,
    ]
      .filter(Boolean)
      .join("\n\n");
    const bloco = [`## Aeroportos e operadoras (em ${hojeBR})`, "", abertura, "", ...secoes].join(
      "\n",
    );
    let conteudo = fs
      .readFileSync(alvo, "utf8")
      .replace(/^Última atualização:.*$/m, `Última atualização: ${hoje}`);
    // Remove a versão antiga do bloco (uma linha por aeroporto) quando existir,
    // para o arquivo não acumular as duas gerações.
    conteudo = conteudo.replace(/## Menor diária por aeroporto[\s\S]*?(?=^## )/m, "");
    conteudo = conteudo.replace(/## Aeroportos e operadoras[\s\S]*?(?=^## )/m, "");
    conteudo = conteudo.replace(/^## Como funciona$/m, `${bloco}\n## Como funciona`);

    // --- Blog: os guias enumerados, por aeroporto --------------------------
    //
    // A seção era um ponteiro: prometia "todos os posts publicados" e entregava o link da
    // paginação. Quem lê só o llms.txt (32 KB contra 311 KB do llms-full.txt, e é o que o
    // crawler de IA costuma abrir) não descobria que existem 87 guias. Agora cada um sai
    // aqui, com a mesma frase que a SERP mostra, agrupado pela praça que ele responde.
    const linhaPost = (p) => {
      const resumo = resumoCurto(p.meta_description ?? p.ai_summary ?? p.excerpt ?? "", 200);
      return [`- ${p.title}: ${SITE_URL}/blog/${p.slug}/`, ...(resumo ? [`  ${resumo}`] : [])];
    };
    const gruposBlog = agruparGuiasPorDestino(posts, destinations).map(({ titulo, posts: itens }) =>
      [
        `### ${titulo}: ${itens.length} ${itens.length === 1 ? "guia" : "guias"}`,
        "",
        ...itens.flatMap(linhaPost),
        "",
      ].join("\n"),
    );

    const enumerados = gruposBlog.reduce((n, g) => n + (g.match(/^- /gm) ?? []).length, 0);
    if (enumerados !== posts.length) {
      console.error(
        `geo-artifacts: o llms.txt enumerou ${enumerados} de ${posts.length} posts publicados. ` +
          "O arquivo que a IA lê como índice do corpus não pode sair com post faltando.",
      );
      process.exit(1);
    }

    const secaoBlog = /^## Blog$[\s\S]*?(?=^## )/m;
    if (!secaoBlog.test(conteudo)) {
      console.error(
        "geo-artifacts: não achei a seção `## Blog` no llms.txt para pendurar a lista de guias. " +
          "Se a seção mudou de nome, atualize a âncora aqui em vez de publicar o índice sem os posts.",
      );
      process.exit(1);
    }
    conteudo = conteudo.replace(secaoBlog, (trecho) => {
      // Tira a safra anterior para o arquivo não acumular duas gerações quando o gerador
      // roda duas vezes sobre o mesmo dist.
      const manual = trecho.replace(/\nTodos os guias publicados, por aeroporto:[\s\S]*$/, "\n");
      return `${manual.trimEnd()}\n\nTodos os guias publicados, por aeroporto:\n\n${gruposBlog.join("\n")}\n`;
    });

    fs.writeFileSync(alvo, conteudo);
  }
}

// ---------------------------------------------------------------------------
// <idioma>/<segmento>/<destino>/<lote>.md: gêmeo da ficha de unidade em idioma (Q-024).
//
// A página em idioma é texto escrito a partir do dado, então o gêmeo é ela mesma, lida do
// HTML que o build acabou de gerar. A varredura é pela ÁRVORE do dist, e não por uma lista
// de rotas refeita aqui: o que tiver `[data-ficha-idioma]` ganha gêmeo, e o segmento
// traduzido da URL não precisa ser repetido neste arquivo. Sem gêmeo, `Accept:
// text/markdown` nessas URLs caía no HTML. Falha em uma página não derruba o deploy.
// ---------------------------------------------------------------------------
const fichasEmIdioma = [];
for (const idioma of ["en", "es"]) {
  const raiz = path.join(DIST, idioma);
  if (!fs.existsSync(raiz)) continue;
  const pastas = (dir) =>
    fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => path.join(dir, e.name));
  for (const segmento of pastas(raiz)) {
    for (const destino of pastas(segmento)) {
      for (const e of fs.readdirSync(destino, { withFileTypes: true })) {
        const html = e.isDirectory()
          ? path.join(destino, e.name, "index.html")
          : e.name.endsWith(".html")
            ? path.join(destino, e.name)
            : null;
        if (!html || !fs.existsSync(html)) continue;
        try {
          const ficha = fichaIdiomaHtmlParaMd(fs.readFileSync(html, "utf8"), SITE_URL, hoje);
          if (!ficha) continue;
          const base = e.isDirectory()
            ? path.join(destino, e.name)
            : path.join(destino, e.name.replace(/\.html$/, ""));
          fs.writeFileSync(`${base}.md`, ficha.md);
          fichasEmIdioma.push(ficha);
        } catch (erro) {
          console.warn(`[geo] gêmeo de ${html} não saiu: ${erro?.message ?? erro}`);
        }
      }
    }
  }
}

// O índice dessas páginas no llms.txt, para o agente que lê em inglês achar a ficha sem
// passar pela portuguesa. Idempotente: tira a safra anterior antes de escrever.
{
  const alvo = path.join(DIST, "llms.txt");
  if (fs.existsSync(alvo) && fichasEmIdioma.length > 0) {
    const TITULO = "## Parking lot pages in English";
    const semAnterior = fs
      .readFileSync(alvo, "utf8")
      .replace(new RegExp(`\\n${TITULO}[\\s\\S]*?(?=\\n## |$)`), "\n")
      .trimEnd();
    const itens = fichasEmIdioma
      .filter((f) => f.idioma === "en" && f.canonica)
      .sort((a, b) => a.h1.localeCompare(b.h1))
      .map((f) => `- [${f.h1}](${f.canonica})`);
    if (itens.length > 0) {
      fs.writeFileSync(
        alvo,
        [
          semAnterior,
          "",
          TITULO,
          "",
          "Prices, distance, shuttle and how to book, written in English from the same data as the Portuguese pages. Each URL also answers in Markdown (`Accept: text/markdown`).",
          "",
          ...itens,
          "",
        ].join("\n"),
      );
    }
  }
}

console.log(
  `geo-artifacts: ${paginas} páginas de FAQ, ${destinosComPreco.length} de preços, ` +
    `${unidadesMd} de unidade (${fichasComCorpo} com o corpo da página) e ${lotesMd} de lote mapeado em Markdown, ` +
    `${fichasEmIdioma.length} de unidade em idioma, ` +
    `faq.md, precos.md, llms-full.txt, blog/feed.xml e llms.txt (data, bloco por aeroporto e ${posts.length} guias) atualizados`,
);
