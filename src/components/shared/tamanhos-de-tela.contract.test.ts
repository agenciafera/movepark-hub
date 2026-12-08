import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import config from "../../../tailwind.config";

/**
 * O Tailwind do projeto troca os tamanhos de tela padrão (sm, md, lg, xl, 2xl) pelos próprios, e
 * classe com tamanho que não existe é ignorada sem aviso. Foi assim que, até 08/12/2026, a coluna
 * do cliente nas Conversas (`xl:flex`) e o indicador de leitura do blog (`min-[1280px]:block`)
 * nunca apareceram, e seis telas tinham ajuste de layout (`sm:`) que não valia.
 *
 * `min-[…]` e `max-[…]` também não funcionam aqui: o Tailwind recusa essa sintaxe quando a lista
 * de telas tem uma regra por objeto, e a nossa tem (`desktop-tall`).
 */
const telas = Object.keys((config.theme?.screens ?? {}) as Record<string, unknown>);
const PADRAO_DO_TAILWIND = ["sm", "md", "lg", "xl", "2xl"].filter((t) => !telas.includes(t));

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivos(caminho);
    return /\.tsx?$/.test(nome) && !/\.test\.tsx?$/.test(nome) ? [caminho] : [];
  });
}

describe("tamanhos de tela", () => {
  it("a configuração define os tamanhos do projeto", () => {
    expect(telas).toEqual(expect.arrayContaining(["tablet", "desktop", "wide"]));
  });

  it("nenhuma classe usa tamanho de tela que o projeto não define", () => {
    const raiz = join(process.cwd(), "src");
    const padrao = new RegExp(
      `(?:^|[\\s"'\`])((?:${PADRAO_DO_TAILWIND.join("|")}|min-\\[[^\\]]+\\]|max-\\[[^\\]]+\\]):[\\w\\-[\\]/.]+)`,
      "g",
    );
    const achados = arquivos(raiz).flatMap((f) =>
      [...readFileSync(f, "utf8").matchAll(padrao)].map((m) => `${relative(raiz, f)}: ${m[1]}`),
    );
    expect(achados).toEqual([]);
  });
});
