import { describe, expect, it } from "vitest";
import {
  alternarUnidade,
  empresas,
  escolherEmpresa,
  estadoDoEstacionamento,
  type OpcaoDeUnidade,
} from "./estacionamento.logic";

const OPCOES: OpcaoDeUnidade[] = [
  { id: "ps-gru", name: "Pare Seguro GRU", companyName: "Pare Seguro" },
  { id: "ab-cwb", name: "Abbapark Afonso Pena", companyName: "Abbapark" },
  { id: "ab-poa", name: "Abbapark Salgado Filho", companyName: "Abbapark" },
];

describe("estacionamento da campanha", () => {
  it("lista as empresas em ordem", () => {
    expect(empresas(OPCOES)).toEqual(["Abbapark", "Pare Seguro"]);
  });

  it("escolher a empresa marca todas as unidades dela", () => {
    expect(escolherEmpresa("Abbapark", OPCOES)).toEqual(["ab-cwb", "ab-poa"]);
  });

  it("diz se a seleção está vazia, numa empresa ou misturada", () => {
    expect(estadoDoEstacionamento([], OPCOES)).toEqual({ tipo: "vazio" });
    expect(estadoDoEstacionamento(["ab-cwb"], OPCOES)).toEqual({ tipo: "uma", empresa: "Abbapark" });
    expect(estadoDoEstacionamento(["ab-cwb", "ps-gru"], OPCOES)).toEqual({
      tipo: "mista",
      empresas: ["Abbapark", "Pare Seguro"],
    });
    expect(estadoDoEstacionamento(["sumiu"], OPCOES)).toEqual({ tipo: "vazio" });
  });

  it("marcar unidade de outra empresa troca a empresa em vez de misturar", () => {
    expect(alternarUnidade(["ab-cwb"], "ps-gru", OPCOES)).toEqual(["ps-gru"]);
    expect(alternarUnidade(["ab-cwb"], "ab-poa", OPCOES)).toEqual(["ab-cwb", "ab-poa"]);
    expect(alternarUnidade(["ab-cwb", "ab-poa"], "ab-poa", OPCOES)).toEqual(["ab-cwb"]);
  });
});
