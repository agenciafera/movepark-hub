/**
 * Lógica pura da checagem de status do sitemap (`scripts/check-sitemap-status.mjs`).
 *
 * Duas regras, uma para cada lado do sitemap:
 *
 * 1. **URL que está no sitemap responde 200 direto.** Sitemap não lista redirect nem 404.
 * 2. **URL que JÁ esteve no sitemap e saiu dele não pode virar 404.** Tem que ir em 301/308
 *    para uma página que abre, ou responder 410 (removida de propósito).
 *
 * A segunda regra é a que importa, e é a que nenhuma varredura do sitemap enxerga sozinha:
 * quando um post é despublicado, ele some do sitemap no mesmo build, e a URL morta deixa de
 * ser checada justamente quando quebra. Foi o caso do `guia-completo-estacionamento-aeroporto-
 * confins`: despublicado em 14/10/2026 sem 301, o Google pegou 404 no rastreio de 07/11, o 301
 * só veio em 10/11, e o guia foi de 32 cliques a zero (Conteúdo 117). Para enxergar isso, a
 * checagem guarda uma memória de todo caminho que já passou pelo sitemap.
 */

/** Caminho (sem host) de uma URL, para a memória valer em qualquer origem. */
export function caminho(url) {
  const u = new URL(url);
  return u.pathname + u.search;
}

/**
 * Caminhos que estavam na memória e não estão mais no sitemap. São os candidatos a 404 que a
 * varredura do sitemap não vê.
 */
export function sumidas({ memoria, atuais }) {
  const noSitemap = new Set(atuais);
  return [...new Set(memoria)].filter((c) => !noSitemap.has(c)).sort();
}

/**
 * A memória da próxima rodada: tudo que já esteve no sitemap, para sempre. Uma URL que saiu
 * segue checada a cada rodada, porque um 301 pode sumir num deploy depois (um mapa do worker
 * editado, um slug republicado e despublicado de novo). Para tirar uma URL da memória de
 * propósito, ela responde 410.
 */
export function proximaMemoria({ memoria, atuais, gone }) {
  const fora = new Set(gone);
  return [...new Set([...memoria, ...atuais])].filter((c) => !fora.has(c)).sort();
}

const REDIRECT_PERMANENTE = new Set([301, 308]);
const REDIRECT_TEMPORARIO = new Set([302, 303, 307]);

function descreve(r) {
  if (r.status === 0) return `não respondeu (${r.erro ?? "erro de rede"})`;
  return r.location ? `${r.status} para ${r.location}` : String(r.status);
}

/**
 * Classifica as respostas.
 *
 * `noSitemap` e `foraDoSitemap` são `Map<caminho, resposta>`, onde resposta é
 * `{ status, location?, erro?, destino? }` e `destino` é o status final de quem segue o
 * redirect (só existe para as URLs que saíram e responderam redirect).
 *
 * Devolve `{ problemas, gone }`: os problemas com severidade (`erro` reprova o run, `aviso`
 * só aparece no relatório) e os caminhos que responderam 410, para saírem da memória.
 */
export function classifica({ noSitemap, foraDoSitemap }) {
  const problemas = [];
  const gone = [];

  for (const [url, r] of noSitemap) {
    if (r.status === 200) continue;
    problemas.push({
      severidade: "erro",
      tipo: "sitemap-nao-200",
      url,
      detalhe: `está no sitemap e respondeu ${descreve(r)}`,
    });
  }

  for (const [url, r] of foraDoSitemap) {
    if (r.status === 410) {
      gone.push(url);
      continue;
    }
    if (REDIRECT_PERMANENTE.has(r.status)) {
      if (r.destino === 200) continue;
      problemas.push({
        severidade: "erro",
        tipo: "saiu-redirect-quebrado",
        url,
        detalhe: `saiu do sitemap e vai em ${r.status} para ${r.location}, que termina em ${r.destino ?? "erro de rede"}`,
      });
      continue;
    }
    if (REDIRECT_TEMPORARIO.has(r.status)) {
      problemas.push({
        severidade: "aviso",
        tipo: "saiu-redirect-temporario",
        url,
        detalhe: `saiu do sitemap e vai em ${r.status} (temporário, não passa a autoridade) para ${r.location}`,
      });
      continue;
    }
    if (r.status === 200) {
      problemas.push({
        severidade: "aviso",
        tipo: "saiu-mas-abre",
        url,
        detalhe:
          "saiu do sitemap e segue abrindo com 200 (se ainda vale indexar, volte com ela ao sitemap)",
      });
      continue;
    }
    problemas.push({
      severidade: "erro",
      tipo: "saiu-sem-redirect",
      url,
      detalhe: `já esteve no sitemap e agora responde ${descreve(r)}. Precisa de 301 para a página que herda a intenção, ou 410 se a remoção é de propósito`,
    });
  }

  return { problemas, gone };
}

const ORDEM = { erro: 0, aviso: 1 };

export function relatorioMarkdown({
  problemas,
  base,
  totalSitemap,
  totalSumidas,
  data,
  commit,
  limite = 100,
}) {
  const conta = (s) => problemas.filter((p) => p.severidade === s).length;
  const linhas = [
    `# Status das URLs do sitemap: ${base}`,
    "",
    `${data}${commit ? ` · build \`${commit.slice(0, 8)}\`` : ""} · ${totalSitemap} URLs no sitemap · ${totalSumidas} que já saíram dele · ${conta("erro")} erros · ${conta("aviso")} avisos`,
    "",
  ];
  if (problemas.length === 0) return [...linhas, "Tudo certo."].join("\n") + "\n";

  const porTipo = new Map();
  for (const p of problemas) porTipo.set(p.tipo, [...(porTipo.get(p.tipo) ?? []), p]);
  const tipos = [...porTipo.entries()].sort(
    ([, a], [, b]) => ORDEM[a[0].severidade] - ORDEM[b[0].severidade] || b.length - a.length,
  );
  for (const [tipo, lista] of tipos) {
    linhas.push(`## ${lista[0].severidade}: ${tipo} (${lista.length})`, "");
    for (const p of lista.slice(0, limite)) linhas.push(`- ${base}${p.url}: ${p.detalhe}`);
    if (lista.length > limite) linhas.push(`- e mais ${lista.length - limite} (lista no JSON)`);
    linhas.push("");
  }
  return linhas.join("\n");
}
