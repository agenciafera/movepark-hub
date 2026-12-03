import { describe, expect, it } from "vitest";
import { estaAberto, lerEstado } from "./menuSanfona";

describe("lerEstado", () => {
  it("lê o que foi gravado", () => {
    expect(lerEstado('{"secao:Financeiro":false}')).toEqual({ "secao:Financeiro": false });
  });

  it("valor estragado volta o menu ao padrão", () => {
    expect(lerEstado(null)).toEqual({});
    expect(lerEstado("{quebrado")).toEqual({});
    expect(lerEstado("[1,2]")).toEqual({});
    expect(lerEstado('{"a":"sim","b":true}')).toEqual({ b: true });
  });
});

describe("estaAberto", () => {
  it("escolha gravada vence o padrão", () => {
    expect(estaAberto({ x: false }, "x", true)).toBe(false);
    expect(estaAberto({}, "x", true)).toBe(true);
  });
});
