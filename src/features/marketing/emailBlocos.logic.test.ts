import { describe, expect, it } from "vitest";
import {
  atualizarBloco,
  moverBloco,
  novoBloco,
  removerBloco,
  textoDoHtmlAntigo,
  validarBlocos,
} from "./emailBlocos.logic";

// Mesmos casos de supabase/functions/_shared/marketing/email-blocos.test.ts (validação).
const H = ["movepark.co", "abc.supabase.co"];

describe("blocos do e-mail na tela", () => {
  it("valida igual ao servidor", () => {
    expect(
      validarBlocos([
        { type: "botao", rotulo: "Ir", link: "http://movepark.co" },
        { type: "imagem", url: "https://outro.com/a.jpg", alt: "x" },
        { type: "texto", texto: "  " },
        { type: "video" },
      ], H),
    ).toEqual([
      "Bloco 1 (botão): o link precisa começar com https://.",
      "Bloco 2 (imagem): só imagem do movepark.co ou enviada pela tela.",
      "Bloco 3 (texto): está vazio.",
      "Bloco 4: tipo desconhecido.",
    ]);
    expect(validarBlocos([], H)).toEqual(["O e-mail não tem nenhum bloco."]);
    expect(validarBlocos("x", H)).toEqual(["Os blocos do e-mail vieram num formato inválido."]);
    expect(
      validarBlocos([{ type: "imagem", url: "https://abc.supabase.co/storage/v1/object/public/marketing-media/a.jpg", alt: "Pátio" }], H),
    ).toEqual([]);
  });

  it("move, remove e atualiza sem mutar", () => {
    const b = [novoBloco("titulo"), novoBloco("texto"), novoBloco("divisor")];
    expect(moverBloco(b, 0, 2).map((x) => x.type)).toEqual(["texto", "divisor", "titulo"]);
    expect(moverBloco(b, 0, -1)).toBe(b);
    expect(removerBloco(b, 1).map((x) => x.type)).toEqual(["titulo", "divisor"]);
    expect(atualizarBloco(b, 0, { texto: "Oi" })[0]).toEqual({ type: "titulo", texto: "Oi" });
    expect(b[0]).toEqual({ type: "titulo", texto: "" });
  });
});

describe("e-mail no formato antigo", () => {
  it("vira texto com parágrafos ao abrir no editor de blocos", () => {
    expect(
      textoDoHtmlAntigo('<p>Oi {{nome}},</p><p>A reserva expirou.<br>Ainda dá tempo.</p><p><a href="https://movepark.co">Garantir</a></p>'),
    ).toBe("Oi {{nome}},\n\nA reserva expirou.\nAinda dá tempo.\n\nGarantir");
  });
});
