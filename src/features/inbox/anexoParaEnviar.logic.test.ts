import { describe, expect, it } from "vitest";
import {
  MAX_BYTES_DOCUMENTO,
  MAX_BYTES_IMAGEM,
  lerAnexo,
  nomeDoAnexo,
  problemaDoAnexo,
  tamanhoLegivel,
} from "./anexoParaEnviar.logic";

describe("anexo da resposta da equipe", () => {
  it("aceita imagem e documento dentro do limite", () => {
    expect(problemaDoAnexo({ type: "image/png", size: 300_000 })).toBeNull();
    expect(problemaDoAnexo({ type: "application/pdf", size: MAX_BYTES_DOCUMENTO })).toBeNull();
  });

  it("recusa tipo fora da lista, inclusive webp, que no WhatsApp é figurinha", () => {
    expect(problemaDoAnexo({ type: "image/webp", size: 10 })).toMatch(/não é aceito/);
    expect(problemaDoAnexo({ type: "video/mp4", size: 10 })).toMatch(/não é aceito/);
    expect(problemaDoAnexo({ type: "", size: 10 })).toMatch(/não é aceito/);
  });

  it("recusa vazio e acima do teto de cada tipo", () => {
    expect(problemaDoAnexo({ type: "image/jpeg", size: 0 })).toBe("O arquivo está vazio.");
    expect(problemaDoAnexo({ type: "image/jpeg", size: MAX_BYTES_IMAGEM + 1 })).toMatch(/5 MB/);
    expect(problemaDoAnexo({ type: "application/pdf", size: MAX_BYTES_DOCUMENTO + 1 })).toMatch(
      /10 MB/,
    );
    // 6 MB passa como documento, não como imagem.
    expect(problemaDoAnexo({ type: "application/pdf", size: 6 * 1024 * 1024 })).toBeNull();
  });

  it("tamanho em KB e MB", () => {
    expect(tamanhoLegivel(340 * 1024)).toBe("340 KB");
    expect(tamanhoLegivel(2.4 * 1024 * 1024)).toBe("2,4 MB");
    expect(tamanhoLegivel(10)).toBe("1 KB");
  });

  it("print colado sem nome ganha um", () => {
    expect(nomeDoAnexo({ name: "", type: "image/png" })).toBe("imagem.png");
    expect(nomeDoAnexo({ name: " voucher.pdf ", type: "application/pdf" })).toBe("voucher.pdf");
  });

  it("lê o arquivo em base64 sem o prefixo data:", async () => {
    const f = new File(["hello"], "nota.txt", { type: "text/plain" });
    await expect(lerAnexo(f)).resolves.toEqual({
      nome: "nota.txt",
      mime: "text/plain",
      dados: "aGVsbG8=",
    });
  });
});
