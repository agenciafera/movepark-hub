import { describe, expect, it } from "vitest";
import { linhasDoCartao } from "@/features/marketing-assistant/conversa.logic";
import {
  exemplosAtualizados,
  linhaDoEvento,
  MODELO_VAZIO,
  previaDoModelo,
  problemasDoModelo,
  variaveisDoModelo,
} from "./whatsappTemplates.logic";

const ABANDONO = {
  ...MODELO_VAZIO,
  nome: "movepark_abandono_v1",
  categoria: "utilidade" as const,
  cabecalho: "Oi {{nome}}",
  corpo: "Sua reserva na {{estacionamento}} ficou pela metade. Para terminar: {{link_estacionamento}}\n\nQualquer dúvida, responda aqui.",
  exemplos: { nome: "Ana", estacionamento: "Pare Seguro", link_estacionamento: "https://movepark.co/x" },
};

describe("template do WhatsApp feito no Hub", () => {
  it("modelo bom não tem problema e a prévia troca cada variável pelo exemplo", () => {
    expect(problemasDoModelo(ABANDONO)).toEqual([]);
    expect(previaDoModelo(ABANDONO)).toBe(
      "Oi Ana\n\nSua reserva na Pare Seguro ficou pela metade. Para terminar: https://movepark.co/x\n\nQualquer dúvida, responda aqui.\n\nEquipe Movepark\n\n[Parar de receber]",
    );
  });

  it("as marcações conhecidas ganham exemplo sozinhas e a variável que saiu perde o dela", () => {
    const m = { ...MODELO_VAZIO, corpo: "Olá {{nome}}, sua vaga na {{unidade}} espera.", exemplos: { antiga: "x" } };
    expect(variaveisDoModelo(m)).toEqual(["nome", "unidade"]);
    expect(exemplosAtualizados(m)).toEqual({ nome: "Ana", unidade: "Aeroporto de Guarulhos" });
  });

  it("acusa o que a Meta recusaria, com a mesma mensagem do servidor", () => {
    const p = problemasDoModelo({ ...MODELO_VAZIO, nome: "Abandono", corpo: "{{1}} começou", exemplos: {} });
    expect(p).toContain("O nome usa só letras minúsculas, números e _, como movepark_abandono_v2.");
    expect(p).toContain("Use variável com nome, como {{nome}}, no lugar de {{1}}.");
    expect(p).toContain("O corpo não pode começar nem terminar com variável.");
  });

  it("a história diz a mudança em português", () => {
    expect(linhaDoEvento({ kind: "status", de: "PENDING", para: "APPROVED", motivo: null })).toBe(
      "Status mudou: em análise para aprovado",
    );
    expect(linhaDoEvento({ kind: "categoria", de: "UTILITY", para: "MARKETING", motivo: "classificação da Meta na criação" })).toBe(
      "Categoria mudou: utilidade para marketing (classificação da Meta na criação)",
    );
  });
});

describe("cartão de apagar template no assistente", () => {
  it("template usado por campanha não oferece Confirmar", () => {
    const c = linhasDoCartao("marketing_delete_whatsapp_template", {
      template: "cart_tracking2",
      status: "aprovado",
      categoria: "utilidade",
      rascunho: false,
      problemas: ["Usado por Abandono Pare Seguro. Troque o template nessas campanhas antes de apagar."],
    });
    expect(c.titulo).toBe("Apagar o template cart_tracking2");
    expect(c.podeConfirmar).toBe(false);
    expect(c.linhas).toContain("Sai da conta da Meta, que não deixa reusar o nome por 30 dias.");
  });

  it("rascunho sai só do Hub e pode confirmar", () => {
    const c = linhasDoCartao("marketing_delete_whatsapp_template", { template: "x", rascunho: true, problemas: [] });
    expect(c.linhas).toEqual(["É um rascunho: sai só do Hub."]);
    expect(c.podeConfirmar).toBe(true);
  });
});
