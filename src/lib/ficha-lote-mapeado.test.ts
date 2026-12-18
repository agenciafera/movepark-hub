import { describe, expect, it } from "vitest";
import {
  aberturaDoLoteMapeado,
  h1DoLoteMapeado,
  perguntasDoLoteMapeado,
  sujeitoDoLote,
  tituloDoLoteMapeado,
} from "@/lib/ficha-lote-mapeado.mjs";

const precoBandeira = {
  researchedAt: "2026-11-27T00:00:00Z",
  linhas: [
    { days: 1, label: "1 diária", total: 24.99, perDay: 24.99 },
    { days: 7, label: "7 diárias", total: 125.93, perDay: 17.99 },
  ],
};

describe("tituloDoLoteMapeado (consulta de marca, 07/12/2026)", () => {
  it("abre com a marca e o aeroporto, como a xpark e a ficha do parceiro", () => {
    expect(
      tituloDoLoteMapeado({
        marca: "Bandeira Park",
        lugar: "Viracopos",
        temPreco: true,
        temAvaliacoes: true,
      }),
      // Com o "| Movepark" passaria de 62 caracteres: cai a marca do site, não a resposta.
    ).toBe("Bandeira Park Viracopos: preço, endereço e avaliações");
  });

  it("só promete o que a página tem: sem preço nem nota, fica o endereço", () => {
    expect(
      tituloDoLoteMapeado({
        marca: "Talentos Park",
        lugar: "Recife",
        temPreco: false,
        temAvaliacoes: false,
      }),
    ).toBe("Talentos Park Recife: endereço | Movepark");
  });

  it("não repete o lugar quando a marca já o carrega", () => {
    expect(
      tituloDoLoteMapeado({
        marca: "MultiPark Viracopos",
        lugar: "Viracopos",
        temPreco: true,
        temAvaliacoes: false,
      }),
    ).toBe("MultiPark Viracopos: preço e endereço | Movepark");
  });

  it("encurta até caber no corte do Google", () => {
    const t = tituloDoLoteMapeado({
      marca: "Estacionamento Oficial de Viracopos (Estapar)",
      lugar: "Viracopos",
      temPreco: true,
      temAvaliacoes: true,
    });
    expect(t.length).toBeLessThanOrEqual(62);
    expect(t.startsWith("Estacionamento Oficial de Viracopos (Estapar)")).toBe(true);
  });
});

describe("h1DoLoteMapeado (18/12/2026)", () => {
  it("leva o aeroporto junto da marca, sem a assinatura do site", () => {
    expect(
      h1DoLoteMapeado({
        marca: "Bandeira Park",
        lugar: "Viracopos",
        temPreco: true,
        temAvaliacoes: true,
      }),
    ).toBe("Bandeira Park Viracopos: preço, endereço e avaliações");
  });

  it("só nomeia o que a página tem e não repete o lugar", () => {
    expect(
      h1DoLoteMapeado({
        marca: "MultiPark Viracopos",
        lugar: "Viracopos",
        temPreco: false,
        temAvaliacoes: false,
      }),
    ).toBe("MultiPark Viracopos: endereço");
  });
});

describe("sujeitoDoLote", () => {
  it("usa o substantivo para não depender do gênero da marca", () => {
    expect(sujeitoDoLote("Pare Seguro")).toBe("o estacionamento Pare Seguro");
    expect(sujeitoDoLote("Pare Seguro", "a")).toBe("ao estacionamento Pare Seguro");
  });

  it("não duplica a palavra quando o nome já abre com ela", () => {
    expect(sujeitoDoLote("Estacionamento Bambuzal", "de")).toBe("do Estacionamento Bambuzal");
  });
});

describe("perguntasDoLoteMapeado", () => {
  const base = {
    nome: "Bandeira Park",
    endereco: "R. Antônio Luchiari, 1100 - Distrito Industrial, Campinas - SP",
    distanciaTexto: "2,9 km",
    referencia: "Viracopos (VCP)",
    temReservaNoDestino: true,
  };

  it("responde preço, endereço e reserva com o nome do lote", () => {
    const ps = perguntasDoLoteMapeado({ ...base, preco: precoBandeira });
    expect(ps.map((p) => p.question)).toEqual([
      "Quanto custa o estacionamento Bandeira Park?",
      "Onde fica o estacionamento Bandeira Park?",
      "O estacionamento Bandeira Park tem traslado até o Viracopos (VCP)?",
      "Dá para reservar o estacionamento Bandeira Park pela Movepark?",
    ]);
    expect(ps[0].answer).toMatch(/27\/11\/2026/);
    expect(ps[0].answer).toMatch(/1 diária por R\$\s?24,99 e 7 diárias por R\$\s?125,93/);
    expect(ps[0].answer).toMatch(/não pela Movepark/);
    expect(ps[1].answer).toBe(
      "Na R. Antônio Luchiari, 1100 - Distrito Industrial, Campinas - SP, a 2,9 km em linha reta do Viracopos (VCP).",
    );
  });

  it("sem preço, diz que o lote não publica tarifa e não inventa número", () => {
    const ps = perguntasDoLoteMapeado({ ...base, preco: null });
    expect(ps[0].answer).not.toMatch(/R\$/);
    expect(ps[0].answer).toMatch(/não publica tarifa/);
  });

  it("sem endereço, a pergunta de endereço não existe", () => {
    const ps = perguntasDoLoteMapeado({ ...base, endereco: null, preco: null });
    expect(ps.map((p) => p.chave)).toEqual(["preco", "traslado", "reserva"]);
  });

  // ClickUp 17tn9eadx4u (18/12/2026). A resposta de traslado não afirma nem nega: ninguém
  // conferiu, e ADR-010 não deixa a página inventar o que o lote oferece.
  it("a pergunta de traslado diz que a Movepark não conferiu", () => {
    const p = perguntasDoLoteMapeado({ ...base, preco: null }).find((x) => x.chave === "traslado")!;
    expect(p.answer).toMatch(/não conferiu/);
    expect(p.answer).not.toMatch(/gratuito|a cada|24 horas/);
  });

  it("lista as alternativas com reserva online, com o preço de cada uma", () => {
    const ps = perguntasDoLoteMapeado({
      ...base,
      preco: null,
      alternativas: [
        { nome: "Virapark", preco: "R$ 29,90 por dia em 7 diárias" },
        { nome: "Garageinn", preco: null },
      ],
    });
    const p = ps.at(-1)!;
    expect(p.chave).toBe("alternativas");
    expect(p.question).toBe(
      "Quais as alternativas ao estacionamento Bandeira Park com reserva online?",
    );
    expect(p.answer).toBe(
      "Perto do Viracopos (VCP), vendem reserva online pela Movepark: Virapark (R$ 29,90 por dia em 7 diárias) e Garageinn. O preço é o de hoje na tabela de cada um, e o total da estadia fecha na hora da reserva.",
    );
    const uma = perguntasDoLoteMapeado({
      ...base,
      preco: null,
      alternativas: [{ nome: "Virapark", preco: null }],
    }).at(-1)!;
    expect(uma.answer).toMatch(
      /^Perto do Viracopos \(VCP\), quem vende reserva online pela Movepark é Virapark\./,
    );
  });

  it("sem parceiro no destino, a pergunta de alternativas não existe", () => {
    const ps = perguntasDoLoteMapeado({ ...base, preco: null, temReservaNoDestino: false });
    expect(ps.some((p) => p.chave === "alternativas")).toBe(false);
  });

  // Em 21 dos 26 destinos não há unidade vendável: mandar a pessoa para "os parceiros perto do
  // aeroporto" seria promessa sem oferta (ADR-009).
  it("só aponta para os parceiros quando o destino tem reserva online", () => {
    const com = perguntasDoLoteMapeado({ ...base, preco: null });
    const sem = perguntasDoLoteMapeado({ ...base, preco: null, temReservaNoDestino: false });
    expect(com.at(-1)!.answer).toMatch(/parceiros perto do Viracopos/);
    expect(sem.at(-1)!.answer).not.toMatch(/parceiros/);
    expect(sem[0].answer).not.toMatch(/reserva online/);
  });

  it("nenhum texto usa travessão", () => {
    const textos = perguntasDoLoteMapeado({ ...base, preco: precoBandeira }).flatMap((p) => [
      p.question,
      p.answer,
    ]);
    textos.push(
      aberturaDoLoteMapeado({ ...base, preco: precoBandeira }),
      aberturaDoLoteMapeado({ ...base, preco: null }),
    );
    for (const t of textos) expect(t).not.toMatch(/[\u2014\u2013]/);
  });
});

describe("aberturaDoLoteMapeado", () => {
  it("diz onde fica e de quem é a reserva, com a data da tabela", () => {
    expect(
      aberturaDoLoteMapeado({
        nome: "Bandeira Park",
        distanciaTexto: "2,9 km",
        referencia: "Viracopos (VCP)",
        preco: precoBandeira,
      }),
    ).toBe(
      "O estacionamento Bandeira Park fica a 2,9 km em linha reta do Viracopos (VCP). Ele não vende reserva pela Movepark: os preços abaixo são da tabela do próprio estacionamento, conferida por nós em 27/11/2026.",
    );
  });
});
