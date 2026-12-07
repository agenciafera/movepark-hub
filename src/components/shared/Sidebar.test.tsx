import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import { mockAuth, mockSession, renderWithProviders } from "@/test/utils";
import { Sidebar } from "./Sidebar";
import { limparCacheSanfona } from "./menuSanfona";

// A preferência da sanfona mora no localStorage: cada caso começa do padrão.
beforeEach(() => {
  localStorage.clear();
  limparCacheSanfona();
});

const SUPABASE_URL = "http://localhost:54321";

function mockCompanyName(name: string) {
  server.use(
    http.get(`${SUPABASE_URL}/rest/v1/company`, () => HttpResponse.json([{ id: "c1", name }])),
  );
}

describe("Sidebar: subtítulo sob a marca", () => {
  // Regressão: o hub_admin "vê" todas as empresas, então effectiveCompanyIds[0] é só a
  // primeira da lista. A sidebar do manager mostrava esse nome (ex.: "Virapark") como se o
  // admin fosse dela. Sem impersonar, tem que ficar o brandTitle.
  it("manager sem impersonar mostra o brandTitle, não a primeira empresa da lista", async () => {
    mockCompanyName("Virapark");
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({ effectiveCompanyIds: ["c1"], impersonatedCompanyId: null }),
      route: "/manager",
    });
    expect(await screen.findByText("Backoffice")).toBeInTheDocument();
    expect(screen.queryByText("Virapark")).not.toBeInTheDocument();
  });

  it("manager impersonando mostra o nome da empresa", async () => {
    mockCompanyName("Virapark");
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({ effectiveCompanyIds: ["c1"], impersonatedCompanyId: "c1" }),
      route: "/manager",
    });
    expect(await screen.findByText("Virapark")).toBeInTheDocument();
  });

  it("operator mostra a empresa em escopo", async () => {
    mockCompanyName("Abbapark");
    renderWithProviders(<Sidebar variant="operator" brandTitle="Operação" />, {
      auth: mockAuth({ effectiveCompanyIds: ["c1"], impersonatedCompanyId: null }),
      route: "/operator",
    });
    expect(await screen.findByText("Abbapark")).toBeInTheDocument();
  });
});

/**
 * A área de marketing ocupa uma linha só do menu ("Automação"), com as quatro telas dentro.
 * O que precisa ficar de pé: a gaveta abre, fecha, e nasce aberta quando a pessoa já está
 * numa das telas de dentro.
 */
describe("Sidebar: item com subitens", () => {
  it("mostra o pai e esconde os subitens quando está fora da área", async () => {
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager",
    });
    expect(await screen.findByRole("button", { name: "Automação" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByRole("link", { name: "Campanhas" })).not.toBeInTheDocument();
  });

  it("abre e fecha no clique", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager",
    });
    const pai = await screen.findByRole("button", { name: "Automação" });

    await user.click(pai);
    expect(await screen.findByRole("link", { name: "Campanhas" })).toBeInTheDocument();
    expect(pai).toHaveAttribute("aria-expanded", "true");

    await user.click(pai);
    expect(screen.queryByRole("link", { name: "Campanhas" })).not.toBeInTheDocument();
  });

  it("nasce aberta quando a rota atual é uma das telas de dentro", async () => {
    // Sem isso o menu esconderia justamente a tela em que a pessoa está.
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager/marketing/segmentos",
    });
    expect(await screen.findByRole("button", { name: "Automação" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByRole("link", { name: "Segmentos" })).toBeInTheDocument();
  });

  it("o subitem de índice não acende junto com os irmãos", async () => {
    // "Perfis e funil" aponta para /manager/marketing, que é prefixo de /marketing/leads.
    // Sem `end`, os dois acenderiam ao mesmo tempo.
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager/marketing/leads",
    });
    const leads = await screen.findByRole("link", { name: "Leads" });
    const perfis = screen.getByRole("link", { name: "Perfis e funil" });
    expect(leads).toHaveAttribute("aria-current", "page");
    expect(perfis).not.toHaveAttribute("aria-current");
  });

  it("o pai não é link: clicar nele não tira a pessoa da página", async () => {
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager",
    });
    const pai = await screen.findByRole("button", { name: "Automação" });
    expect(pai.tagName).toBe("BUTTON");
    expect(pai).not.toHaveAttribute("href");
  });
});

/**
 * Parceiro membro de mais de uma empresa (13/10/2026). O bloco de contexto vira seletor; com uma
 * empresa só ele fica parado, porque não há o que trocar.
 */
describe("Sidebar: parceiro com mais de uma empresa", () => {
  function mockCompanies() {
    server.use(
      http.get(`${SUPABASE_URL}/rest/v1/company`, ({ request }) => {
        const url = new URL(request.url);
        // useCompany pede uma (id=eq.), o seletor pede as dele (id=in.).
        if (url.searchParams.get("id")?.startsWith("eq.c1")) {
          return HttpResponse.json([{ id: "c1", name: "Abbapark" }]);
        }
        return HttpResponse.json([
          { id: "c1", name: "Abbapark" },
          { id: "c2", name: "Nationpark" },
        ]);
      }),
    );
  }

  const sessao = (companyIds: string[]) =>
    mockSession("company_operator", {
      companyIds,
      companyRoles: { c1: "owner", c2: "operator" },
    });

  it("lista as empresas com o papel em cada uma e troca para a escolhida", async () => {
    mockCompanies();
    const switchCompany = vi.fn();
    renderWithProviders(<Sidebar variant="operator" brandTitle="Operação" />, {
      auth: mockAuth({
        session: sessao(["c1", "c2"]),
        effectiveCompanyIds: ["c1"],
        scopedCompanyId: "c1",
        switchCompany,
      }),
      route: "/operator",
    });

    await userEvent.click(await screen.findByRole("button", { name: "Trocar de empresa" }));
    expect(await screen.findByText("Suas empresas")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Nationpark/ })).toHaveTextContent("Operação");
    expect(screen.getByRole("button", { name: /Abbapark.*Dono/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await userEvent.click(screen.getByRole("button", { name: /Nationpark/ }));
    expect(switchCompany).toHaveBeenCalledWith("c2");
  });

  it("com o menu recolhido, o ícone do prédio abre a mesma lista", async () => {
    // Antes o seletor sumia no menu só-ícone e trocar de empresa exigia expandir o menu.
    localStorage.setItem("mp:menu-sanfona:operator", JSON.stringify({ "menu:compacto": true }));
    mockCompanies();
    renderWithProviders(<Sidebar variant="operator" brandTitle="Operação" />, {
      auth: mockAuth({
        session: sessao(["c1", "c2"]),
        effectiveCompanyIds: ["c1"],
        scopedCompanyId: "c1",
      }),
      route: "/operator",
    });

    const gatilho = await screen.findByRole("button", { name: "Trocar de empresa" });
    expect(gatilho).not.toHaveClass("hidden");
    await userEvent.click(gatilho);
    expect(await screen.findByText("Suas empresas")).toBeInTheDocument();
  });

  it("com uma empresa só, não oferece troca", async () => {
    mockCompanies();
    renderWithProviders(<Sidebar variant="operator" brandTitle="Operação" />, {
      auth: mockAuth({ session: sessao(["c1"]), effectiveCompanyIds: ["c1"] }),
      route: "/operator",
    });
    expect(await screen.findByText("Abbapark")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Trocar de empresa" })).not.toBeInTheDocument();
  });

  it("hub_admin vinculado a empresas não ganha o seletor do parceiro", async () => {
    mockCompanies();
    renderWithProviders(<Sidebar variant="operator" brandTitle="Operação" />, {
      auth: mockAuth({
        session: mockSession("hub_admin", { companyIds: ["c1", "c2"] }),
        effectiveCompanyIds: ["c1"],
        impersonatedCompanyId: "c1",
      }),
      route: "/operator",
    });
    expect(await screen.findByText("Abbapark")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Trocar de empresa" })).not.toBeInTheDocument();
  });
});

/**
 * Seções do menu como sanfona (03/12/2026): o título abre e fecha, a escolha fica gravada no
 * navegador e volta quando a página recarrega.
 */
describe("Sidebar: seções em sanfona", () => {
  const CHAVE = "mp:menu-sanfona:manager";

  it("nasce aberta e fecha no clique do título, gravando a escolha", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager",
    });
    const titulo = await screen.findByRole("button", { name: "Financeiro" });
    expect(titulo).toHaveAttribute("aria-expanded", "true");

    await user.click(titulo);
    expect(titulo).toHaveAttribute("aria-expanded", "false");
    const itens = document.getElementById(titulo.getAttribute("aria-controls")!);
    expect(itens).toHaveClass("desktop:hidden");
    expect(JSON.parse(localStorage.getItem(CHAVE)!)).toMatchObject({ "secao:Financeiro": false });

    await user.click(titulo);
    expect(titulo).toHaveAttribute("aria-expanded", "true");
    expect(JSON.parse(localStorage.getItem(CHAVE)!)).toMatchObject({ "secao:Financeiro": true });
  });

  it("respeita a preferência gravada ao abrir a página", async () => {
    localStorage.setItem(CHAVE, JSON.stringify({ "secao:Financeiro": false }));
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager",
    });
    expect(await screen.findByRole("button", { name: "Financeiro" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("reabre a seção fechada quando a pessoa entra numa tela dela", async () => {
    // Sem isso o menu esconderia justamente onde a pessoa está.
    localStorage.setItem(CHAVE, JSON.stringify({ "secao:Financeiro": false }));
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager/finance/payouts",
    });
    const titulo = await screen.findByRole("button", { name: "Financeiro" });
    await vi.waitFor(() => expect(titulo).toHaveAttribute("aria-expanded", "true"));
  });

  it("dá para fechar a seção da tela em que a pessoa está", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager/finance/payouts",
    });
    const titulo = await screen.findByRole("button", { name: "Financeiro" });
    await user.click(titulo);
    expect(titulo).toHaveAttribute("aria-expanded", "false");
  });

  it("a gaveta de subitens também guarda a escolha", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager",
    });
    await user.click(await screen.findByRole("button", { name: "Automação" }));
    expect(JSON.parse(localStorage.getItem(CHAVE)!)).toMatchObject({
      "grupo:/manager/marketing": true,
    });
  });
});

/** Menu inteiro só com ícones no desktop (03/12/2026), com a escolha guardada no navegador. */
describe("Sidebar: recolher só com ícones", () => {
  const CHAVE = "mp:menu-sanfona:manager";

  it("recolhe e expande pelo botão do topo, gravando a escolha", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager",
    });
    const aside = (await screen.findByRole("button", { name: "Recolher menu" })).closest("aside")!;
    expect(aside).toHaveAttribute("data-menu", "largo");
    expect(aside).toHaveClass("desktop:w-72");
    // Fica no topo, antes do menu: no rodapé exigia rolar o menu inteiro para achar.
    const botao = screen.getByRole("button", { name: "Recolher menu" });
    const nav = aside.querySelector("nav")!;
    expect(botao.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Recolher menu" }));
    expect(aside).toHaveAttribute("data-menu", "compacto");
    expect(aside).not.toHaveClass("desktop:w-72");
    // Rótulo do item some no desktop: só o ícone (com o nome no title) fica.
    expect(screen.getByText("Reservas")).not.toHaveClass("desktop:inline");
    expect(JSON.parse(localStorage.getItem(CHAVE)!)).toMatchObject({ "menu:compacto": true });

    await user.click(screen.getByRole("button", { name: "Expandir menu" }));
    expect(aside).toHaveAttribute("data-menu", "largo");
    expect(JSON.parse(localStorage.getItem(CHAVE)!)).toMatchObject({ "menu:compacto": false });
  });

  it("abre já recolhido quando essa foi a última escolha", async () => {
    localStorage.setItem(CHAVE, JSON.stringify({ "menu:compacto": true }));
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager",
    });
    expect(await screen.findByRole("button", { name: "Expandir menu" })).toBeInTheDocument();
  });

  it("recolhido, o seletor de conta do manager vira ícone e continua abrindo", async () => {
    localStorage.setItem(CHAVE, JSON.stringify({ "menu:compacto": true }));
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager",
    });
    const gatilho = await screen.findByRole("button", { name: "Trocar de conta" });
    expect(gatilho).not.toHaveClass("hidden");
    await userEvent.click(gatilho);
    expect(await screen.findByRole("textbox", { name: "Buscar empresa" })).toBeInTheDocument();
  });

  it("recolhido, as seções fechadas da sanfona voltam a mostrar os ícones", async () => {
    // Sem título à vista não haveria como reabrir a seção.
    localStorage.setItem(
      CHAVE,
      JSON.stringify({ "menu:compacto": true, "secao:Financeiro": false }),
    );
    renderWithProviders(<Sidebar variant="manager" brandTitle="Backoffice" />, {
      auth: mockAuth({}),
      route: "/manager",
    });
    const titulo = await screen.findByRole("button", { name: "Financeiro" });
    const itens = document.getElementById(titulo.getAttribute("aria-controls")!);
    expect(itens).not.toHaveClass("desktop:hidden");
  });
});
