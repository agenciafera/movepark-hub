import { beforeEach, describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { screen } from "@testing-library/react";
import { mockAuth, mockSession, renderWithProviders } from "@/test/utils";
import { server } from "@/test/msw/server";
import { CascaDoConsumidor, ConsumerAppShell } from "./ConsumerAppShell";

describe("ConsumerAppShell", () => {
  // A Topbar dispara fetch de destinos; resolve com [] pra não deixar
  // requisição pendente até o teardown.
  beforeEach(() => {
    server.use(
      http.get("*/rest/v1/destination", () => HttpResponse.json([])),
      http.get("*/rest/v1/destination_point", () => HttpResponse.json([])),
    );
  });

  /**
   * A barra fixa embaixo saiu: no mobile ocupava 64px de tela em toda página e
   * repartia a navegação entre ela e o header, o que a avaliação de uso apontou
   * como confuso. Junto com ela sai a reserva de espaço, senão sobra um vão no
   * fim de toda página.
   */
  it.each([
    ["/search", "com sessão", mockSession("customer")],
    ["/search", "sem sessão", null],
    ["/p/ferapark/unidade-aeroporto/uncovered", "na página do estacionamento", null],
  ])("não tem barra fixa embaixo em %s (%s)", (route, _caso, session) => {
    renderWithProviders(<ConsumerAppShell />, { route, auth: mockAuth({ session }) });

    expect(document.querySelector("nav.grid-cols-4")).toBeNull();
    expect(document.querySelector("main")?.className).not.toContain("--bottom-nav-space");
  });

  /**
   * O canto inferior direito comporta uma bolinha só. O assistente do site está
   * desligado por build (`assistenteDoSiteLigado`) enquanto quem responde é a
   * equipe no WhatsApp, então o que sobe ali é a bolinha de WhatsApp. Se as duas
   * aparecerem juntas, uma cobre a outra.
   */
  it("mostra a bolinha de WhatsApp e não a do assistente", () => {
    renderWithProviders(<ConsumerAppShell />, { route: "/", auth: mockAuth() });

    expect(screen.getByRole("link", { name: /WhatsApp/i })).toBeInTheDocument();
    expect(screen.queryByLabelText("Abrir assistente")).toBeNull();
  });

  /** A navegação do mobile passou a ser só a aba lateral, logado ou não. */
  it.each([
    ["com sessão", mockSession("customer")],
    ["sem sessão", null],
  ])("a aba lateral do mobile aparece %s", (_caso, session) => {
    renderWithProviders(<ConsumerAppShell />, {
      route: "/search",
      auth: mockAuth({ session }),
    });

    expect(screen.getByRole("button", { name: "Abrir menu" })).toBeInTheDocument();
  });

  /**
   * Na ficha de estacionamento a casca não desenha cabeçalho nem rodapé: quem decide é a
   * própria ficha (unidade parceira sai sem os dois, lote mapeado chama `CascaDoConsumidor`).
   * Pedido da Pare Seguro, 17/11/2026.
   */
  it("não desenha cabeçalho nem rodapé na ficha de estacionamento", () => {
    renderWithProviders(<ConsumerAppShell />, {
      route: "/estacionamentos/aeroporto-guarulhos/pare-seguro",
      auth: mockAuth(),
    });

    expect(screen.queryByRole("button", { name: "Abrir menu" })).toBeNull();
    expect(document.querySelector("footer")).toBeNull();
    // O suporte continua: a bolinha do WhatsApp não é saída para concorrente.
    expect(screen.getByRole("link", { name: /WhatsApp/i })).toBeInTheDocument();
  });

  it("mantém cabeçalho e rodapé na página do destino", () => {
    renderWithProviders(<ConsumerAppShell />, {
      route: "/estacionamentos/aeroporto-guarulhos",
      auth: mockAuth(),
    });

    expect(screen.getByRole("button", { name: "Abrir menu" })).toBeInTheDocument();
    expect(document.querySelector("footer")).not.toBeNull();
  });

  /**
   * A chegada pelo parceiro (16/12/2026) acaba quando o cliente passa a navegar pelo site: a
   * próxima ficha que ele abrir, até a do mesmo parceiro, mostra a navegação.
   */
  it("esquece a chegada pelo parceiro fora da ficha", () => {
    sessionStorage.setItem("mp_chegada", JSON.stringify({ utm_source: "pareseguro", referrer: null }));
    renderWithProviders(<ConsumerAppShell />, { route: "/search", auth: mockAuth() });
    expect(sessionStorage.getItem("mp_chegada")).toBeNull();
  });

  it("guarda a chegada pelo parceiro dentro da ficha", () => {
    sessionStorage.setItem("mp_chegada", JSON.stringify({ utm_source: "pareseguro", referrer: null }));
    renderWithProviders(<ConsumerAppShell />, {
      route: "/estacionamentos/aeroporto-guarulhos/pare-seguro",
      auth: mockAuth(),
    });
    expect(sessionStorage.getItem("mp_chegada")).not.toBeNull();
    sessionStorage.clear();
  });

  it("a casca sem navegação tira cabeçalho e rodapé e mantém o conteúdo", () => {
    renderWithProviders(
      <CascaDoConsumidor semNavegacao>
        <p>conteúdo da ficha</p>
      </CascaDoConsumidor>,
      { auth: mockAuth() },
    );
    expect(screen.getByText("conteúdo da ficha")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Abrir menu" })).toBeNull();
    expect(document.querySelector("footer")).toBeNull();
  });
});
