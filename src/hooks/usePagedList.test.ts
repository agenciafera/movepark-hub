import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { usePagedList } from "./usePagedList";

const itens = Array.from({ length: 60 }, (_, i) => ({ nome: `Lote ${i + 1}` }));

describe("usePagedList", () => {
  it("mostra uma página por vez e anda com setPage", () => {
    const { result } = renderHook(() => usePagedList(itens, { pageSize: 25 }));
    expect(result.current.rows).toHaveLength(25);
    expect(result.current.total).toBe(60);
    act(() => result.current.setPage(2));
    expect(result.current.rows.map((r) => r.nome)).toEqual(itens.slice(50).map((r) => r.nome));
  });

  it("buscar filtra a lista inteira e volta para a primeira página", () => {
    const { result } = renderHook(() => usePagedList(itens, { pageSize: 25, texto: (r) => r.nome }));
    act(() => result.current.setPage(2));
    act(() => result.current.setBusca("lote 5"));
    // Cada termo vale sozinho: todo lote com um 5 no número (5, 15, 25, 35, 45 e 50 a 59).
    expect(result.current.total).toBe(15);
    expect(result.current.page).toBe(0);
    expect(result.current.totalSemBusca).toBe(60);
  });

  it("filtro de fora (resetKey) volta para a primeira página", () => {
    const { result, rerender } = renderHook(({ k }) => usePagedList(itens, { pageSize: 25, resetKey: k }), {
      initialProps: { k: "a" },
    });
    act(() => result.current.setPage(1));
    expect(result.current.page).toBe(1);
    rerender({ k: "b" });
    expect(result.current.page).toBe(0);
  });

  it("lista que encolheu não deixa a tela numa página que não existe mais", () => {
    const { result, rerender } = renderHook(({ lista }) => usePagedList(lista, { pageSize: 25 }), {
      initialProps: { lista: itens },
    });
    act(() => result.current.setPage(2));
    rerender({ lista: itens.slice(0, 30) });
    expect(result.current.page).toBe(1);
    expect(result.current.rows).toHaveLength(5);
  });
});
