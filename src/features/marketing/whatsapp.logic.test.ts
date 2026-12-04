import { describe, expect, it } from "vitest";
import type { TemplateDoWhatsApp } from "./api";
import { resumoDoTeste } from "./simulacao.logic";
import {
  comValor,
  estadoDaMensagem,
  linhaDaEntrega,
  previaDoPasso,
  rotuloDaVariavel,
  valoresIniciais,
  variaveisVazias,
} from "./whatsapp.logic";

// O template de abandono aprovado na conta da Meta em 03/12/2026, como o catálogo devolve.
const CART: TemplateDoWhatsApp = {
  nome: "cart_tracking2",
  idioma: "pt_BR",
  status: "APPROVED",
  status_rotulo: "aprovado",
  categoria: "utilidade",
  categoria_pedida: null,
  categoria_anterior: null,
  reclassificado: false,
  qualidade: null,
  motivo_da_recusa: null,
  variaveis: [
    { onde: "header", chave: "1", exemplo: "Pedro Araujo" },
    { onde: "body", chave: "1", exemplo: "Meta Park" },
    { onde: "body", chave: "2", exemplo: "https://movepark.co/cart/tracking" },
  ],
  exemplo: "",
  texto: {
    cabecalho: "Ei {{1}}, tudo certo?",
    corpo: "Você começou uma reserva na *{{1}}*: {{2}}",
    rodape: "Equipe Movepark",
    botoes: [],
  },
  custo_por_mensagem_brl: 0.03802,
  origem: "meta",
  sincronizado_em: null,
};

describe("passo de WhatsApp", () => {
  it("ao escolher o template de abandono, nome, estacionamento e link já saem preenchidos", () => {
    expect(valoresIniciais(CART)).toEqual({
      template: "cart_tracking2",
      language: "pt_BR",
      header_params: ["{{nome}}"],
      params: ["{{estacionamento}}", "{{link_estacionamento}}"],
      button_params: {},
    });
  });

  it("mudar uma variável do corpo troca só ela", () => {
    const d = valoresIniciais(CART);
    expect(comValor(d, CART.variaveis[2], 1, "{{unidade}}")).toEqual({
      params: ["{{estacionamento}}", "{{unidade}}"],
    });
  });

  it("variável de botão vai no índice do botão", () => {
    expect(comValor({}, { onde: "button", chave: "1", botao: 1, exemplo: null }, 0, "cupom")).toEqual({
      button_params: { "1": ["cupom"] },
    });
  });

  it("a prévia põe cada valor no lugar e marca o que falta", () => {
    const d = { ...valoresIniciais(CART), params: ["{{estacionamento}}"] };
    expect(previaDoPasso(CART, d)).toBe(
      "Ei {{nome}}, tudo certo?\n\nVocê começou uma reserva na *{{estacionamento}}*: [Corpo {{2}}]\n\nEquipe Movepark",
    );
    expect(variaveisVazias(CART, d)).toEqual(["Corpo {{2}}"]);
    expect(rotuloDaVariavel({ onde: "button", chave: "1", botao: 0, exemplo: null })).toBe("Botão 1 {{1}}");
  });
});

describe("resumo do envio de teste", () => {
  it("conta e-mail e WhatsApp", () => {
    expect(
      resumoDoTeste({
        para: "kallef@orbitaldev.com.br",
        contato_de_exemplo: null,
        unidade: null,
        enviados: [{ node_id: "e", assunto: "Oi" }],
        falhas: [],
        whatsapp: { para: "final 7182", enviados: [{ node_id: "w", template: "t", texto: "x" }], falhas: [] },
        whatsapp_sem_teste: [],
      }),
    ).toEqual({ ok: true, texto: "Teste enviado: 1 e-mail para kallef@orbitaldev.com.br e 1 WhatsApp para o final 7182." });
  });

  it("mostra a falha do WhatsApp", () => {
    const r = resumoDoTeste({
      para: "",
      contato_de_exemplo: null,
      unidade: null,
      enviados: [],
      falhas: [],
      whatsapp: { para: "final 7182", enviados: [], falhas: [{ node_id: "w", erro: "meta 400" }] },
      whatsapp_sem_teste: [],
    });
    expect(r).toEqual({ ok: false, texto: "Falhou: meta 400" });
  });
});

describe("entrega do WhatsApp na campanha", () => {
  it("o aviso da Meta diz se chegou e se foi lida", () => {
    expect(estadoDaMensagem({ channel: "whatsapp", status: "sent", delivered_at: "x", read_at: "y" })).toBe("Lida");
    expect(estadoDaMensagem({ channel: "whatsapp", status: "sent", delivered_at: "x", read_at: null })).toBe("Entregue");
    expect(estadoDaMensagem({ channel: "whatsapp", status: "sent" })).toBe("Enviada");
    expect(estadoDaMensagem({ channel: "whatsapp", status: "failed", delivered_at: null })).toBe("Falhou");
    expect(estadoDaMensagem({ channel: "email", status: "suppressed" })).toBe("Bloqueada");
  });

  it("no e-mail, a SES diz se chegou ou voltou e o pixel diz se foi aberto", () => {
    expect(estadoDaMensagem({ channel: "email", status: "sent", delivered_at: "x", opened_at: "y" })).toBe("Aberto");
    expect(estadoDaMensagem({ channel: "email", status: "sent", delivered_at: "x" })).toBe("Entregue");
    expect(estadoDaMensagem({ channel: "email", status: "sent", provider_status: "bounced" })).toBe("Devolvido");
    expect(estadoDaMensagem({ channel: "email", status: "sent", provider_status: "complaint", opened_at: "y" })).toBe(
      "Marcado como spam",
    );
    expect(estadoDaMensagem({ channel: "email", status: "sent" })).toBe("Enviada");
  });

  it("resume quantos chegaram e quantos leram, e some sem WhatsApp", () => {
    expect(linhaDaEntrega({ whatsapp: 10, whatsapp_entregues: 8, whatsapp_lidas: 5 })).toBe("8 de 10 chegaram, 5 lidas");
    expect(linhaDaEntrega({ whatsapp: 1, whatsapp_entregues: 1, whatsapp_lidas: 1 })).toBe("1 de 1 chegou, 1 lida");
    expect(linhaDaEntrega({ whatsapp: 0 })).toBeNull();
  });
});
