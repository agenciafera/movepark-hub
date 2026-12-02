import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { SimulacaoDaCampanha } from "./SimulacaoDaCampanha";
import type { Simulacao } from "./simulacao.logic";

function simulacao(over: Partial<Simulacao> = {}): Simulacao {
  return {
    campanha: { id: "c", nome: "Abandono", status: "draft", modo: "continua", segmento: "Abandonou" },
    escopo: { empresa: "Pare Seguro", unidades: ["Pare Seguro GRU"], problema: null },
    pode_executar: true,
    bloqueios: [],
    avisos: ["A chave geral está desligada: executar agora grava as mensagens como seguradas e ninguém recebe."],
    publico: {
      novos_no_segmento: 3,
      entram_nesta_execucao: 3,
      ja_na_campanha: 0,
      com_passo_vencido: 0,
      processados_nesta_execucao: 3,
      teto_por_execucao: 50,
      teto_da_campanha: 200,
      amostra_parcial: false,
    },
    por_unidade: [{ unidade: "Pare Seguro GRU", pessoas: 3 }],
    envios: [
      {
        node_id: "e1",
        canal: "email",
        titulo: "{{nome}}, sua vaga ficou para trás",
        nesta_execucao: 2,
        ate_o_fim: 2,
        seguradas: { "sem consentimento de e-mail": 1 },
      },
    ],
    mensagens: { nesta_execucao: { email: 2, whatsapp: 0 }, ate_o_fim: { email: 2, whatsapp: 0 } },
    custo: {
      nesta_execucao: { email_brl: 0.001118, whatsapp_brl: 0, total_brl: 0.001118 },
      ate_o_fim: { email_brl: 0.001118, whatsapp_brl: 0, total_brl: 0.001118 },
      por_mensagem: { email_brl: 0.000559, whatsapp_brl: 0.34945 },
      resumo: "menos de R$ 0,01 nesta execução (2 e-mails e 0 WhatsApp).",
      base: { dolar_brl: 5.5912, cotacao_em: "2026-12-02" },
    },
    gasto: { mensagens: 0, email: 0, whatsapp: 0, custo_brl: 0, media_por_mensagem_brl: null },
    disparo: {
      chave_ligada: false,
      teto_diario: 200,
      enviadas_hoje: 0,
      restante_hoje: 200,
      destinatario_de_ensaio: null,
      enderecos_de_teste: ["kallef@orbitaldev.com.br"],
    },
    exemplo: null,
    pessoas: [{ nome: "Maria S.", email: "ma***@ex.com", unidade: "Pare Seguro GRU", nesta_execucao: "E-mail: Maria, sua vaga ficou para trás" }],
    ...over,
  };
}

describe("SimulacaoDaCampanha", () => {
  it("mostra estacionamento, quem fica de fora, custo e as pessoas", () => {
    render(<SimulacaoDaCampanha simulacao={simulacao()} />);
    expect(screen.getByText("Pode executar")).toBeTruthy();
    expect(screen.getByText("Pare Seguro")).toBeTruthy();
    expect(screen.getByText("1 sem consentimento de e-mail")).toBeTruthy();
    expect(screen.getByText("3 de 50")).toBeTruthy();
    expect(screen.getByText("ma***@ex.com")).toBeTruthy();
    expect(screen.getByText(/R\$ 0,00056/)).toBeTruthy();
  });

  it("campanha sem estacionamento aparece como bloqueada, com o motivo", () => {
    render(
      <SimulacaoDaCampanha
        simulacao={simulacao({
          pode_executar: false,
          escopo: { empresa: null, unidades: [], problema: "A campanha não tem estacionamento." },
          bloqueios: ["A campanha não tem estacionamento."],
        })}
      />,
    );
    expect(screen.getByText("Não executa assim")).toBeTruthy();
    expect(screen.getByText("A campanha não tem estacionamento.")).toBeTruthy();
  });
});
