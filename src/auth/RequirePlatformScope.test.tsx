import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { Route, Routes } from "react-router-dom";
import { RequirePlatformScope } from "./RequirePlatformScope";
import { mockAuth, mockSession, renderWithProviders } from "@/test/utils";

function Harness() {
  return (
    <Routes>
      <Route element={<RequirePlatformScope scope="prospects:read" />}>
        <Route path="/manager/vendas" element={<div>VENDAS</div>} />
      </Route>
      <Route path="/login" element={<div>LOGIN</div>} />
      <Route path="/" element={<div>HOME</div>} />
    </Routes>
  );
}

describe("RequirePlatformScope", () => {
  it("vendedor com o escopo entra", () => {
    renderWithProviders(<Harness />, {
      auth: mockAuth({
        session: mockSession("customer"),
        effectiveRole: "customer",
        hasPlatformScope: (s) => s === "prospects:read",
      }),
      route: "/manager/vendas",
    });
    expect(screen.getByText("VENDAS")).toBeInTheDocument();
  });

  it("cliente sem o escopo volta para a home", () => {
    renderWithProviders(<Harness />, {
      auth: mockAuth({
        session: mockSession("customer"),
        effectiveRole: "customer",
        hasPlatformScope: () => false,
      }),
      route: "/manager/vendas",
    });
    expect(screen.getByText("HOME")).toBeInTheDocument();
  });

  it("sem sessão vai para o login com o destino guardado", () => {
    renderWithProviders(<Harness />, {
      auth: mockAuth({ session: null, effectiveRole: null }),
      route: "/manager/vendas",
    });
    expect(screen.getByText("LOGIN")).toBeInTheDocument();
  });

  it("mostra carregando enquanto a sessão não chega", () => {
    renderWithProviders(<Harness />, {
      auth: mockAuth({ isLoading: true }),
      route: "/manager/vendas",
    });
    expect(screen.getByText("Carregando…")).toBeInTheDocument();
  });
});
