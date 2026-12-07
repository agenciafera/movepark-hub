import { describe, expect, it } from "vitest";
import { fraseDoTransfer, hrefDoTrajeto } from "./terminalDistances.logic";

describe("hrefDoTrajeto", () => {
  it("monta a rota do Google Maps da unidade até o terminal, com o aeroporto no destino", () => {
    const href = hrefDoTrajeto({
      latitude: -23.4356,
      longitude: -46.4731,
      terminal: "Terminal 2",
      destino: "Aeroporto Internacional de Guarulhos",
    });
    expect(href).toContain("https://www.google.com/maps/dir/?");
    expect(href).toContain("origin=-23.4356%2C-46.4731");
    expect(href).toContain("destination=Terminal+2%2C+Aeroporto+Internacional+de+Guarulhos");
    expect(href).toContain("travelmode=driving");
  });

  it("sem coordenadas da unidade não há trajeto (o Google partiria de outro lugar)", () => {
    expect(
      hrefDoTrajeto({ latitude: null, longitude: null, terminal: "Terminal 1", destino: "GRU" }),
    ).toBeNull();
  });
});

describe("fraseDoTransfer", () => {
  it("fala de tempo e frequência quando a unidade informa os dois", () => {
    expect(fraseDoTransfer(10, 15)).toBe(
      "A van do estacionamento leva cerca de 10 min até o terminal e sai a cada 15 min.",
    );
  });
  it("fala só do que a unidade informa", () => {
    expect(fraseDoTransfer(10, null)).toBe(
      "A van do estacionamento leva cerca de 10 min até o terminal.",
    );
    expect(fraseDoTransfer(null, 20)).toBe("A van do estacionamento sai a cada 20 min.");
  });
  it("nula sem transfer informado, para não inventar van", () => {
    expect(fraseDoTransfer(null, null)).toBeNull();
  });
});
