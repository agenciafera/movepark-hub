import { describe, expect, it } from "vitest";
import {
  dataDaCotacao,
  linhaDasSeguradas,
  linhaDoGasto,
  linhasDaPropostaDeExecucao,
  lerSimulacao,
  reais,
  reaisUnitario,
} from "./simulacao.logic";

describe("simulação na tela", () => {
  it("valor abaixo de um centavo não aparece como zero", () => {
    expect(reais(0.000559)).toBe("menos de R$ 0,01");
    expect(reais(0)).toBe("R$ 0,00");
    expect(reais(12.3)).toBe("R$ 12,30");
  });

  it("preço unitário mostra as casas que importam", () => {
    expect(reaisUnitario(0.000559)).toBe("R$ 0,00056");
    expect(reaisUnitario(0.34945)).toBe("R$ 0,34945");
  });

  it("data da cotação sem passar por Date", () => {
    expect(dataDaCotacao("2026-12-02")).toBe("02/12/2026");
  });

  it("motivos de quem fica de fora viram uma linha", () => {
    expect(linhaDasSeguradas({ "sem consentimento de e-mail": 2, "contato na lista de supressão": 1 })).toBe(
      "2 sem consentimento de e-mail, 1 contato na lista de supressão",
    );
    expect(linhaDasSeguradas({})).toBe("-");
  });

  it("reconhece a saída de simulação, recusa o resto e completa o que faltar", () => {
    expect(lerSimulacao({ ok: false })).toBeNull();
    expect(lerSimulacao(null)).toBeNull();
    const s = lerSimulacao({ campanha: {}, escopo: {}, publico: {}, custo: {}, bloqueios: [] });
    expect(s?.custo.nesta_execucao.total_brl).toBe(0);
    expect(s?.gasto.custo_brl).toBe(0);
    expect(s?.escopo.unidades).toEqual([]);
    expect(s?.pessoas).toEqual([]);
  });

  it("gasto da operação incompleto não vira linha (regressão: o painel de disparo quebrava)", () => {
    expect(linhaDoGasto({})).toBeNull();
    expect(linhaDoGasto(null)).toBeNull();
    expect(
      linhaDoGasto({
        mes: { mensagens: 3, custo_brl: 0.0017 },
        total: { mensagens: 3, campanhas: 1, custo_brl: 0.0017, media_por_campanha_brl: 0.0017, media_por_mensagem_brl: 0.00056 },
      }),
    ).toBe(
      "Gasto no mês: menos de R$ 0,01 em 3 mensagens. Desde o começo: menos de R$ 0,01 em 3 mensagens, média de menos de R$ 0,01 por campanha e menos de R$ 0,01 por mensagem.",
    );
  });

  it("cartão de execução mostra estacionamento, público, custo e o que bloqueia", () => {
    const linhas = linhasDaPropostaDeExecucao({
      campanha: "Abandono Pare Seguro",
      empresa: "Pare Seguro",
      unidades: ["Pare Seguro GRU"],
      publico: 5,
      teto_por_execucao: 50,
      email: 4,
      whatsapp: 0,
      custo_resumo: "menos de R$ 0,01 nesta execução (4 e-mails e 0 WhatsApp).",
      disparo_ligado: false,
      problemas: [],
    });
    expect(linhas).toEqual([
      "Abandono Pare Seguro",
      "Estacionamento: Pare Seguro (Pare Seguro GRU).",
      "5 pessoas entram nesta execução, teto de 50 por execução.",
      "Saem 4 e-mails e 0 WhatsApp.",
      "Custo previsto: menos de R$ 0,01 nesta execução (4 e-mails e 0 WhatsApp).",
      "Disparo real desligado: as mensagens ficam seguradas e ninguém recebe nada.",
    ]);
  });
});
