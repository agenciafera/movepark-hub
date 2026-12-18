import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { VizinhosDoLoteBlock } from "./VizinhosDoLote";
import { textoDoPreco } from "./vizinhosDoLote.logic";

const vizinhos = {
  comReserva: [
    {
      nome: "Aeropark",
      caminho: "/estacionamentos/aeroporto-guarulhos/aeropark",
      preco: { dias: 7, total: 132.3, porDia: 18.9, conferidoEm: null },
      distanciaM: 1900,
    },
  ],
  semReserva: [
    {
      nome: "Airport Park",
      caminho: "/estacionamentos/aeroporto-guarulhos/airport-park",
      preco: { dias: 1, total: 59.9, porDia: 59.9, conferidoEm: "2026-11-26" },
      distanciaM: 2900,
    },
    { nome: "BR Parking Express", caminho: "/x/br", preco: null, distanciaM: 9200 },
  ],
};

function desenhar(v: Parameters<typeof VizinhosDoLoteBlock>[0]["vizinhos"]) {
  return render(
    <MemoryRouter>
      <VizinhosDoLoteBlock
        vizinhos={v}
        heading="Outros estacionamentos perto do Aeroporto Guarulhos"
        sufixoDistancia="do terminal"
      />
    </MemoryRouter>,
  );
}

describe("VizinhosDoLoteBlock", () => {
  it("separa quem reserva online do lote mapeado e linka cada ficha", () => {
    desenhar(vizinhos);
    expect(screen.getByRole("heading", { name: "Com reserva online" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Sem reserva online em parceria com a Movepark, preço pesquisado por nós" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Aeropark" })).toHaveAttribute(
      "href",
      "/estacionamentos/aeroporto-guarulhos/aeropark",
    );
    expect(screen.getAllByRole("link")).toHaveLength(3);
  });

  // ADR-010: preço de terceiro sai com a data; sem preço, a linha mostra só a distância.
  it("lote mapeado leva a data do preço, e sem preço mostra a distância", () => {
    desenhar(vizinhos);
    expect(screen.getByText(/R\$\s59,90 a diária, conferido em 26\/11\/2026/)).toBeInTheDocument();
    expect(screen.getByText("9,2 km do terminal")).toBeInTheDocument();
  });

  // Quem compara vizinhos precisa de distância e preço na mesma linha (18/12/2026): antes a
  // distância só aparecia em quem não tinha preço.
  it("linha com preço também diz a distância", () => {
    desenhar(vizinhos);
    expect(
      screen.getByText(/^1,9 km do terminal · R\$\s18,90 por dia em 7 diárias$/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/^2,9 km do terminal · R\$\s59,90 a diária, conferido em 26\/11\/2026$/),
    ).toBeInTheDocument();
  });

  it("parceiro mostra o preço do motor sem data", () => {
    expect(textoDoPreco(vizinhos.comReserva[0].preco)).toMatch(/^R\$\s18,90 por dia em 7 diárias$/);
  });

  it("sem vizinhos, o bloco não existe", () => {
    const { container } = desenhar({ comReserva: [], semReserva: [] });
    expect(container).toBeEmptyDOMElement();
    const nulo = desenhar(null);
    expect(nulo.container).toBeEmptyDOMElement();
  });
});
