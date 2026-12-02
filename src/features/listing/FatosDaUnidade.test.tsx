import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { FatosDaUnidadeBlock } from "./FatosDaUnidade";

describe("FatosDaUnidadeBlock", () => {
  it("abre com o título da marca, os fatos e a tabela de preço", () => {
    render(
      <FatosDaUnidadeBlock
        marca="Aeropark"
        fatos={[{ chave: "transfer", rotulo: "Transfer", valor: "Van até o terminal em 10 min" }]}
        tabela={{
          tipos: [
            { codigo: "uncovered", nome: "Vaga Descoberta" },
            { codigo: "covered", nome: "Vaga Coberta" },
          ],
          linhas: [
            {
              dias: 1,
              celulas: [
                { codigo: "uncovered", total: null, porDia: null, minimo: 3 },
                { codigo: "covered", total: 49.9, porDia: 49.9, minimo: null },
              ],
            },
            {
              dias: 7,
              celulas: [
                { codigo: "uncovered", total: 132.3, porDia: 18.9, minimo: null },
                { codigo: "covered", total: 174.3, porDia: 24.9, minimo: null },
              ],
            },
          ],
          conferidoEm: "2026-12-01T10:00:00Z",
        }}
      />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Aeropark em resumo" })).toBeTruthy();
    expect(screen.getByText("Van até o terminal em 10 min")).toBeTruthy();

    const tabela = screen.getByRole("table");
    const semana = within(tabela).getByRole("row", { name: /7 diárias/ });
    expect(semana.textContent).toMatch(/R\$\s132,30/);
    expect(semana.textContent).toMatch(/R\$\s18,90\/dia/);
    expect(within(tabela).getByText("Mínimo de 3 diárias")).toBeTruthy();
    expect(screen.getByText(/tabela atualizada em 01\/12\/2026/)).toBeTruthy();
  });

  it("sem tabela mostra só os fatos", () => {
    render(
      <FatosDaUnidadeBlock
        marca="Aeropark"
        fatos={[
          { chave: "reserva", rotulo: "Reserva", valor: "Feita e administrada por Aeropark" },
        ]}
        tabela={null}
      />,
    );
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("Feita e administrada por Aeropark")).toBeTruthy();
  });

  it("sem fato e sem tabela não desenha nada", () => {
    const { container } = render(<FatosDaUnidadeBlock marca="Aeropark" fatos={[]} tabela={null} />);
    expect(container.innerHTML).toBe("");
  });
});
