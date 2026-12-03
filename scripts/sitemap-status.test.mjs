import { describe, expect, it } from "vitest";

import {
  caminho,
  classifica,
  proximaMemoria,
  relatorioMarkdown,
  sumidas,
} from "./sitemap-status.logic.mjs";

const GUIA = "/blog/guia-completo-estacionamento-aeroporto-confins/";
const PRACA = "/estacionamentos/aeroporto-confins";

describe("caminho", () => {
  it("tira o host para a memória valer contra produção e preview", () => {
    expect(caminho(`https://movepark.co${GUIA}`)).toBe(GUIA);
    expect(caminho("http://localhost:4173/faq?x=1")).toBe("/faq?x=1");
  });
});

describe("sumidas", () => {
  it("devolve o que estava na memória e saiu do sitemap", () => {
    expect(
      sumidas({ memoria: [GUIA, PRACA, "/sobre"], atuais: [PRACA, "/sobre", "/novo"] }),
    ).toEqual([GUIA]);
  });

  it("sem memória (primeira rodada) não há sumida", () => {
    expect(sumidas({ memoria: [], atuais: [PRACA] })).toEqual([]);
  });
});

describe("proximaMemoria", () => {
  it("guarda tudo que já passou pelo sitemap, inclusive o que saiu", () => {
    expect(proximaMemoria({ memoria: [GUIA], atuais: [PRACA], gone: [] })).toEqual([GUIA, PRACA]);
  });

  it("410 é a forma de esquecer uma URL de propósito", () => {
    expect(proximaMemoria({ memoria: [GUIA, PRACA], atuais: [PRACA], gone: [GUIA] })).toEqual([
      PRACA,
    ]);
  });
});

describe("classifica", () => {
  const vazio = new Map();

  it("URL do sitemap que não responde 200 direto é erro, redirect incluído", () => {
    const { problemas } = classifica({
      noSitemap: new Map([
        [PRACA, { status: 200 }],
        ["/a", { status: 404 }],
        ["/b", { status: 301, location: "/b/" }],
        ["/c", { status: 0, erro: "ECONNRESET" }],
      ]),
      foraDoSitemap: vazio,
    });
    expect(problemas.map((p) => [p.url, p.tipo, p.severidade])).toEqual([
      ["/a", "sitemap-nao-200", "erro"],
      ["/b", "sitemap-nao-200", "erro"],
      ["/c", "sitemap-nao-200", "erro"],
    ]);
  });

  // Regressão do Conteúdo 117: o guia saiu do sitemap ao ser despublicado em 14/10/2026 e
  // respondeu 404 até 10/11. Nenhuma varredura do sitemap via isso.
  it("URL que saiu do sitemap e responde 404 é erro", () => {
    const { problemas } = classifica({
      noSitemap: vazio,
      foraDoSitemap: new Map([[GUIA, { status: 404 }]]),
    });
    expect(problemas).toHaveLength(1);
    expect(problemas[0]).toMatchObject({
      url: GUIA,
      tipo: "saiu-sem-redirect",
      severidade: "erro",
    });
  });

  it("301 ou 308 para uma página que abre é o esperado", () => {
    const { problemas } = classifica({
      noSitemap: vazio,
      foraDoSitemap: new Map([
        [GUIA, { status: 301, location: PRACA, destino: 200 }],
        ["/x", { status: 308, location: "/y", destino: 200 }],
      ]),
    });
    expect(problemas).toEqual([]);
  });

  it("301 que termina em 404 é erro", () => {
    const { problemas } = classifica({
      noSitemap: vazio,
      foraDoSitemap: new Map([[GUIA, { status: 301, location: "/morta", destino: 404 }]]),
    });
    expect(problemas[0]).toMatchObject({ tipo: "saiu-redirect-quebrado", severidade: "erro" });
  });

  it("410 não é problema e sai da memória", () => {
    const { problemas, gone } = classifica({
      noSitemap: vazio,
      foraDoSitemap: new Map([[GUIA, { status: 410 }]]),
    });
    expect(problemas).toEqual([]);
    expect(gone).toEqual([GUIA]);
  });

  it("redirect temporário e página que saiu mas abre são aviso, não reprovam", () => {
    const { problemas } = classifica({
      noSitemap: vazio,
      foraDoSitemap: new Map([
        ["/t", { status: 302, location: "/u", destino: 200 }],
        ["/v", { status: 200 }],
      ]),
    });
    expect(problemas.map((p) => [p.tipo, p.severidade])).toEqual([
      ["saiu-redirect-temporario", "aviso"],
      ["saiu-mas-abre", "aviso"],
    ]);
  });
});

describe("relatorioMarkdown", () => {
  it("lista erro antes de aviso, com a URL completa", () => {
    const md = relatorioMarkdown({
      problemas: [
        { severidade: "aviso", tipo: "saiu-mas-abre", url: "/v", detalhe: "d" },
        { severidade: "erro", tipo: "saiu-sem-redirect", url: GUIA, detalhe: "404" },
      ],
      base: "https://movepark.co",
      totalSitemap: 10,
      totalSumidas: 2,
      data: "2026-12-03",
      commit: "40eafe85c0c31ab4",
    });
    expect(md).toContain("build `40eafe85`");
    expect(md).toContain("1 erros · 1 avisos");
    expect(md.indexOf("saiu-sem-redirect")).toBeLessThan(md.indexOf("saiu-mas-abre"));
    expect(md).toContain(`- https://movepark.co${GUIA}: 404`);
  });

  it("sem problema diz que está tudo certo", () => {
    const md = relatorioMarkdown({
      problemas: [],
      base: "https://movepark.co",
      totalSitemap: 10,
      totalSumidas: 0,
      data: "2026-12-03",
    });
    expect(md).toContain("Tudo certo.");
  });
});
