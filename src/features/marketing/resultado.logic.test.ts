import { describe, expect, it } from "vitest";
import {
  aberturaPorCanal,
  cliquesDaMensagem,
  dataCurta,
  deDe,
  lerResultado,
  taxa,
  textoDaConversao,
} from "./resultado.logic";

const BRUTO = {
  janela_dias: 7,
  janela_aberta_ate: "2026-12-11T00:20:41Z",
  engajamento: {
    alcancadas: 28,
    enviadas: 30,
    entregues: 27,
    abertas: 12,
    clicaram: 5,
    cliques: 9,
    devolvidas: 1,
    falharam: 2,
    puladas: 0,
    fora: 3,
    pendentes: 4,
    por_canal: {
      email: { enviadas: 10, abertas: 6 },
      whatsapp: { enviadas: 20, abertas: 6 },
    },
  },
  resultado: {
    reservas_atribuidas: 2,
    receita_atribuida: "430.50",
    pessoas_com_janela_fechada: 0,
    pessoas_que_reservaram: 0,
    conversao: null,
    clicaram_e_reservaram: 1,
    reservas_com_sinal: 1,
    receita_com_sinal: "210.00",
    custo_brl: "4.32",
    desconto_cupom_brl: 0,
    saldo_brl: "205.68",
  },
};

describe("resultado da campanha", () => {
  it("lê o jsonb da função, com número que chega como texto", () => {
    const r = lerResultado(BRUTO)!;
    expect(r.resultado.receita_atribuida).toBe(430.5);
    expect(r.resultado.saldo_brl).toBe(205.68);
    expect(r.resultado.conversao).toBeNull();
    expect(r.engajamento.por_canal.email?.abertas).toBe(6);
    expect(lerResultado(null)).toBeNull();
  });

  it("taxa e parte de total", () => {
    expect(taxa(12, 30)).toBe("40%");
    expect(taxa(1, 0)).toBeNull();
    expect(deDe(27, 30)).toBe("27 de 30 (90%)");
    expect(deDe(0, 0)).toBe("0");
  });

  it("conversão espera a janela fechar e diz quando sai", () => {
    const r = lerResultado(BRUTO)!;
    expect(textoDaConversao(r)).toBe(`Sai em ${dataCurta("2026-12-11T00:20:41Z")}`);
    expect(dataCurta("2026-12-11T00:20:41Z")).toBe("10/12");
    const fechada = lerResultado({
      ...BRUTO,
      resultado: { ...BRUTO.resultado, pessoas_com_janela_fechada: 20, pessoas_que_reservaram: 3 },
    })!;
    expect(textoDaConversao(fechada)).toBe("3 de 20 (15%)");
  });

  it("a data da conversão é a da primeira pessoa a passar da janela, não a do último envio", () => {
    const r = lerResultado({ ...BRUTO, conversao_sai_em: "2026-12-09T20:12:17Z" })!;
    expect(textoDaConversao(r)).toBe("Sai em 09/12");
  });

  it("abertura separa e-mail (estimativa) de WhatsApp (lida) quando a campanha usa os dois", () => {
    expect(aberturaPorCanal(lerResultado(BRUTO)!)).toBe(
      "e-mail 60% (estimativa), WhatsApp 30% lidas",
    );
    const soWhats = lerResultado({
      ...BRUTO,
      engajamento: { ...BRUTO.engajamento, por_canal: { whatsapp: { enviadas: 20, abertas: 6 } } },
    })!;
    expect(aberturaPorCanal(soWhats)).toBeNull();
  });

  it("soma os cliques dos links da mensagem", () => {
    expect(cliquesDaMensagem({ marketing_link: [{ click_count: 2 }, { click_count: 1 }] })).toBe(3);
    expect(cliquesDaMensagem({ marketing_link: null })).toBe(0);
  });
});
