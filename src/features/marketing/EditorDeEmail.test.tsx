import { describe, expect, it, vi } from "vitest";
import * as React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { edge, tabela } from "@/test/msw/supabase";
import { SITE_URL } from "@/lib/site";
import { EditorDeEmail } from "./EditorDeEmail";

function comQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{ui}</QueryClientProvider>;
}

describe("EditorDeEmail", () => {
  it("adiciona um bloco pelo botão do tipo", () => {
    tabela("marketing_email_model", "get", { json: [] });
    edge("marketing-run", { json: { subject: "Oi", html: "<p>x</p>", problemas: [], fotos: [] } });
    const onChange = vi.fn();
    render(comQuery(<EditorDeEmail value={{ subject: "Oi", preheader: null, blocks: [] }} onChange={onChange} />));
    fireEvent.click(screen.getByRole("button", { name: "Botão" }));
    expect(onChange).toHaveBeenCalledWith({
      subject: "Oi",
      preheader: null,
      blocks: [{ type: "botao", rotulo: "", link: SITE_URL, estilo: "cheio" }],
    });
  });

  it("mostra o problema do bloco antes de salvar", () => {
    tabela("marketing_email_model", "get", { json: [] });
    edge("marketing-run", { json: { subject: "Oi", html: "<p>x</p>", problemas: [], fotos: [] } });
    render(
      comQuery(
        <EditorDeEmail value={{ subject: "Oi", preheader: null, blocks: [{ type: "texto", texto: "" }] }} onChange={() => {}} />,
      ),
    );
    expect(screen.getByText("Bloco 1 (texto): está vazio.")).toBeTruthy();
  });

  it("sobe e desce o bloco sem perder nenhum", () => {
    tabela("marketing_email_model", "get", { json: [] });
    edge("marketing-run", { json: { subject: "Oi", html: "<p>x</p>", problemas: [], fotos: [] } });
    const onChange = vi.fn();
    render(
      comQuery(
        <EditorDeEmail
          value={{ subject: "Oi", preheader: null, blocks: [{ type: "titulo", texto: "A" }, { type: "divisor" }] }}
          onChange={onChange}
        />,
      ),
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Descer" })[0]);
    expect(onChange).toHaveBeenCalledWith({
      subject: "Oi",
      preheader: null,
      blocks: [{ type: "divisor" }, { type: "titulo", texto: "A" }],
    });
  });
});
