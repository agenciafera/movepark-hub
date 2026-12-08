import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * O Tailwind do projeto troca os tamanhos de tela padrão (sm, md, lg, xl, 2xl) pelos próprios
 * (tablet, desktop, wide), e classe com tamanho que não existe é ignorada sem aviso. Foi assim
 * que a coluna do cliente ao lado da conversa (`xl:flex`) nunca apareceu em tela nenhuma, de
 * 07/12 a 08/12/2026.
 */
describe("tela de Conversas", () => {
  it("só usa tamanhos de tela que o projeto define", () => {
    const fonte = readFileSync(join(process.cwd(), "src/routes/manager/conversas.tsx"), "utf8");
    const inexistentes = [...fonte.matchAll(/(?:^|[\s"'`])((?:sm|md|lg|xl|2xl):[\w-[\]]+)/g)].map((m) => m[1]);
    expect(inexistentes).toEqual([]);
  });
});
