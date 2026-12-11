import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/utils";
import { ProspectSellersDialog } from "./ProspectSellersDialog";

describe("ProspectSellersDialog", () => {
  /*
    Regressão de 11/12/2026: a janela é um grid, e a coluna do grid crescia até caber o e-mail
    inteiro do vendedor (mesmo truncado), empurrando o botão Convidar e a lista para fora da
    janela no celular. A coluna tem que ser presa à largura da janela.
  */
  it("a coluna da janela não cresce além da largura dela", () => {
    renderWithProviders(<ProspectSellersDialog open onOpenChange={() => {}} />);
    expect(screen.getByRole("dialog").className).toContain("grid-cols-[minmax(0,1fr)]");
    expect(screen.getByRole("button", { name: "Convidar" })).toBeTruthy();
  });
});
