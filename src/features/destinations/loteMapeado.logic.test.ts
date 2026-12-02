import { describe, expect, it } from "vitest";
import {
  nomeDeExibicaoDoLote,
  ancoraParaODestino,
  comecaComEstacionamento,
  nomeDoLoteParaTitulo,
  tituloLoteMapeado,
} from "./loteMapeado.logic";

describe("nomeDoLoteParaTitulo", () => {
  // O caso que foi ao ar: "Estacionamento Estacionamento Bambuzal, em Salvador | Movepark".
  it("não repete a palavra quando o nome já começa com ela", () => {
    expect(nomeDoLoteParaTitulo("Estacionamento Bambuzal")).toBe("Estacionamento Bambuzal");
  });

  it("também pega o nome digitado em minúsculas", () => {
    expect(nomeDoLoteParaTitulo("estacionamento do aeroporto")).toBe("estacionamento do aeroporto");
  });

  it("pega o plural, que duplicaria igual", () => {
    expect(nomeDoLoteParaTitulo("Estacionamentos Reunidos")).toBe("Estacionamentos Reunidos");
  });

  // A palavra no meio não serve: a keyword pesa na primeira palavra do título.
  it("prefixa quando a palavra aparece no meio do nome", () => {
    expect(nomeDoLoteParaTitulo("Park Estacionamento Fácil")).toBe(
      "Estacionamento Park Estacionamento Fácil",
    );
  });

  it("prefixa o nome que não tem a palavra", () => {
    expect(nomeDoLoteParaTitulo("Talentos Park")).toBe("Estacionamento Talentos Park");
  });

  it("não casa palavra que só começa igual", () => {
    expect(comecaComEstacionamento("Estacionamentopolis")).toBe(false);
    expect(nomeDoLoteParaTitulo("Estacionamentopolis")).toBe("Estacionamento Estacionamentopolis");
  });

  it("ignora espaço sobrando nas pontas", () => {
    expect(nomeDoLoteParaTitulo("  Talentos Park  ")).toBe("Estacionamento Talentos Park");
    expect(nomeDoLoteParaTitulo("  Estacionamento Bambuzal ")).toBe("Estacionamento Bambuzal");
  });
});

describe("tituloLoteMapeado", () => {
  it("monta o título inteiro sem duplicar", () => {
    expect(tituloLoteMapeado("Estacionamento Bambuzal", "Salvador")).toBe(
      "Estacionamento Bambuzal, em Salvador | Movepark",
    );
  });

  it("monta o título inteiro com o prefixo quando ele falta", () => {
    expect(tituloLoteMapeado("Talentos Park", "Recife")).toBe(
      "Estacionamento Talentos Park, em Recife | Movepark",
    );
  });
});

describe("ancoraParaODestino (Conteúdo 64)", () => {
  it("dá ao Ponce Park a âncora com o termo de cabeça de Guarulhos", () => {
    expect(ancoraParaODestino("aeroporto-guarulhos", "ponce-park")).toBe(
      "estacionamento no aeroporto de Guarulhos",
    );
  });

  // O mesmo slug em outro destino é outro lote, sem a autoridade da URL antiga.
  it("casa pelo par destino e lote, não só pelo slug do lote", () => {
    expect(ancoraParaODestino("aeroporto-viracopos", "ponce-park")).toBeNull();
  });

  it("deixa de fora os lotes sem link externo, inclusive os de Guarulhos", () => {
    expect(ancoraParaODestino("aeroporto-guarulhos", "bandeira-park")).toBeNull();
    expect(ancoraParaODestino("aeroporto-viracopos", "bandeira-park")).toBeNull();
  });
});

describe("nomeDeExibicaoDoLote", () => {
  // Regressão de 02/12/2026: o H1 e o título do Airport Park traziam a razão social.
  it("tira a razão social entre parênteses", () => {
    expect(nomeDeExibicaoDoLote("Airport Park (Supera Park Estacionamento Ltda)")).toBe(
      "Airport Park",
    );
    expect(nomeDeExibicaoDoLote("Ponce Park (Ponce Park Garagem Ltda)")).toBe("Ponce Park");
    expect(nomeDeExibicaoDoLote("Park Bom (Park Bom Serviços S.A.)")).toBe("Park Bom");
  });

  it("mantém o parêntese que diz quem opera ou qual unidade é", () => {
    for (const nome of [
      "Estacionamento Oficial de Guarulhos (GRU Airport)",
      "Estacionamento Oficial de Salvador (INDIGO)",
      "MultiPark (unidade Congonhas)",
      "Aero Park (Park Way)",
      "Estacionamento Recife (grupo Recife Rent a Car)",
    ]) {
      expect(nomeDeExibicaoDoLote(nome)).toBe(nome);
    }
  });

  it("o título também sai sem a razão social", () => {
    expect(tituloLoteMapeado("Airport Park (Supera Park Estacionamento Ltda)", "Guarulhos")).toBe(
      "Estacionamento Airport Park, em Guarulhos | Movepark",
    );
  });
});
