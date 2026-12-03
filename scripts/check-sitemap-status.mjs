#!/usr/bin/env node
/**
 * Confere o status de toda URL do sitemap NO AR e de toda URL que já passou por ele.
 *
 * - URL do sitemap (índice e filhos) responde 200 direto;
 * - URL que já esteve no sitemap e saiu responde 301/308 para uma página que abre, ou 410.
 *   404 nela é erro.
 *
 * A segunda regra é o motivo do script (Conteúdo 117): post despublicado sai do sitemap no
 * mesmo build, então quem varre só o sitemap nunca vê a URL que acabou de morrer. A memória de
 * caminhos fica num JSON (`--memoria`), que o workflow guarda entre rodadas no cache do Actions.
 * Ver a lógica e a história em `scripts/sitemap-status.logic.mjs`.
 *
 * Roda depois de cada deploy da `main` e uma vez por dia (o conteúdo publica sem commit):
 * `.github/workflows/sitemap-status.yml`. É mais leve que a auditoria semanal
 * (`scripts/auditoria-site.mjs`), que baixa e analisa o HTML de cada página: aqui é só HEAD.
 *
 * Uso:
 *   bun run seo:sitemap-status                                  # https://movepark.co
 *   node scripts/check-sitemap-status.mjs http://localhost:4173  # contra o preview
 *   node scripts/check-sitemap-status.mjs --memoria memoria.json --saida rel.md --json rel.json
 *
 * Sai com código 1 quando há erro. Aviso não reprova.
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";

import { DEFAULT_SITE_URL } from "../src/lib/site-host.mjs";
import { locsDoSitemap } from "./auditoria-site.logic.mjs";
import {
  caminho,
  classifica,
  proximaMemoria,
  relatorioMarkdown,
  sumidas,
} from "./sitemap-status.logic.mjs";

const args = process.argv.slice(2);
const opcao = (nome) => {
  const i = args.indexOf(nome);
  return i >= 0 ? args[i + 1] : undefined;
};
const BASE = (args.find((a) => /^https?:\/\//.test(a)) ?? DEFAULT_SITE_URL).replace(/\/+$/, "");
const MEMORIA = opcao("--memoria");
const SAIDA_MD = opcao("--saida");
const SAIDA_JSON = opcao("--json");
const CONCORRENCIA = Number(opcao("--concorrencia") ?? 8);

const HEADERS = { "User-Agent": "MoveparkSitemapStatus/1.0 (+https://movepark.co)" };
const TIMEOUT_MS = 30_000;

/** Busca com timeout e mais duas tentativas em falha de rede ou 5xx, para não acusar soluço. */
async function busca(url, init = {}) {
  for (let tentativa = 1; ; tentativa++) {
    try {
      const r = await fetch(url, {
        headers: HEADERS,
        signal: AbortSignal.timeout(TIMEOUT_MS),
        ...init,
      });
      if (r.status >= 500 && tentativa < 3) {
        await r.body?.cancel();
        await new Promise((ok) => setTimeout(ok, 1000 * tentativa));
        continue;
      }
      return r;
    } catch (e) {
      if (tentativa >= 3) throw e;
      await new Promise((ok) => setTimeout(ok, 1000 * tentativa));
    }
  }
}

/** HEAD, que é barato; servidor que não aceita HEAD (405/501) é perguntado de novo por GET. */
async function status(url, redirect) {
  let r = await busca(url, { method: "HEAD", redirect });
  if (r.status === 405 || r.status === 501) r = await busca(url, { redirect });
  await r.body?.cancel();
  return r;
}

async function emLotes(itens, n, fn) {
  const fila = [...itens];
  const trabalhadores = Array.from({ length: Math.min(n, fila.length) }, async () => {
    while (fila.length) await fn(fila.shift());
  });
  await Promise.all(trabalhadores);
}

async function urlsDoSitemap() {
  // `?v=` fura o cache da borda: logo depois do deploy, o sitemap velho ainda pode estar nela.
  const fura = `?v=${Date.now()}`;
  const r = await busca(`${BASE}/sitemap.xml${fura}`);
  if (r.status !== 200) throw new Error(`${BASE}/sitemap.xml respondeu ${r.status}`);
  const indice = locsDoSitemap(await r.text());
  const filhos = indice.filter((u) => u.endsWith(".xml"));
  const urls = indice.filter((u) => !u.endsWith(".xml"));
  for (const s of filhos) {
    const f = await busca(BASE + new URL(s).pathname + fura);
    if (f.status !== 200) throw new Error(`${s} respondeu ${f.status}`);
    urls.push(...locsDoSitemap(await f.text()));
  }
  return [...new Set(urls.map(caminho))].sort();
}

async function versaoNoAr() {
  try {
    const r = await busca(`${BASE}/version.json?v=${Date.now()}`);
    return r.ok ? ((await r.json()).commit ?? null) : null;
  } catch {
    return null;
  }
}

const inicio = Date.now();
const commit = await versaoNoAr();
const atuais = await urlsDoSitemap();
if (atuais.length === 0) throw new Error("o sitemap veio vazio; algo está muito errado");

const memoria =
  MEMORIA && existsSync(MEMORIA) ? (JSON.parse(readFileSync(MEMORIA, "utf8")).caminhos ?? []) : [];
const fora = sumidas({ memoria, atuais });
console.error(
  `${atuais.length} URLs no sitemap de ${BASE} (build ${commit ?? "?"}); ` +
    `${memoria.length} na memória, ${fora.length} saíram do sitemap`,
);

const noSitemap = new Map();
await emLotes(atuais, CONCORRENCIA, async (c) => {
  try {
    const r = await status(BASE + c, "manual");
    noSitemap.set(c, { status: r.status, location: r.headers.get("location") });
  } catch (e) {
    noSitemap.set(c, { status: 0, erro: e.cause?.code ?? e.name });
  }
});

const foraDoSitemap = new Map();
await emLotes(fora, CONCORRENCIA, async (c) => {
  try {
    const r = await status(BASE + c, "manual");
    const resp = { status: r.status, location: r.headers.get("location") };
    if (resp.location && r.status >= 300 && r.status < 400) {
      try {
        resp.destino = (await status(new URL(resp.location, BASE + c).href, "follow")).status;
      } catch {
        resp.destino = 0;
      }
    }
    foraDoSitemap.set(c, resp);
  } catch (e) {
    foraDoSitemap.set(c, { status: 0, erro: e.cause?.code ?? e.name });
  }
});

const { problemas, gone } = classifica({ noSitemap, foraDoSitemap });
const data = new Date().toISOString().slice(0, 10);
const md = relatorioMarkdown({
  problemas,
  base: BASE,
  totalSitemap: atuais.length,
  totalSumidas: fora.length,
  data,
  commit,
});

console.log(md);
if (SAIDA_MD) writeFileSync(SAIDA_MD, md);
if (SAIDA_JSON)
  writeFileSync(SAIDA_JSON, JSON.stringify({ base: BASE, data, commit, problemas }, null, 2));
if (MEMORIA) {
  const caminhos = proximaMemoria({ memoria, atuais, gone });
  writeFileSync(MEMORIA, JSON.stringify({ atualizada_em: data, caminhos }, null, 2) + "\n");
}

const erros = problemas.filter((p) => p.severidade === "erro").length;
console.error(`Concluída em ${Math.round((Date.now() - inicio) / 1000)}s, ${erros} erro(s).`);
process.exit(erros === 0 ? 0 : 1);
