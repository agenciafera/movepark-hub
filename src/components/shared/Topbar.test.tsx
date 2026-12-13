import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import { mockAuth, mockSession, renderWithProviders } from "@/test/utils";
import { Topbar } from "./Topbar";

const myPhoto = vi.hoisted(() => ({ data: null as string | null }));
vi.mock("@/features/profile-photo/api", () => ({
  useMyPhoto: () => myPhoto,
  useSetMyPhoto: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

const SUPABASE_URL = "http://localhost:54321";

/**
 * No tablet e no celular a sidebar some ou vira só ícone, então a troca de empresa do parceiro
 * com mais de uma mora no menu do avatar (13/10/2026).
 */
describe("Topbar: troca de empresa no menu do avatar", () => {
  function mockCompanies() {
    server.use(
      http.get(`${SUPABASE_URL}/rest/v1/company`, () =>
        HttpResponse.json([
          { id: "c1", name: "Abbapark" },
          { id: "c2", name: "Nationpark" },
        ]),
      ),
    );
  }

  const abreMenu = async () => {
    // O avatar é o botão com as iniciais ("Teste" vira "T").
    await userEvent.click(screen.getByRole("button", { name: "T" }));
  };

  it("com mais de uma empresa, lista as empresas e troca para a escolhida", async () => {
    mockCompanies();
    const switchCompany = vi.fn();
    renderWithProviders(<Topbar onOpenSearch={() => {}} />, {
      auth: mockAuth({
        session: mockSession("company_operator", {
          companyIds: ["c1", "c2"],
          companyRoles: { c1: "owner", c2: "finance" },
        }),
        effectiveCompanyIds: ["c1"],
        switchCompany,
      }),
      route: "/operator",
    });

    await abreMenu();
    expect(await screen.findByText("Empresa")).toBeInTheDocument();
    const nation = await screen.findByRole("menuitem", { name: /Nationpark/ });
    expect(nation).toHaveTextContent("Financeiro");

    await userEvent.click(nation);
    expect(switchCompany).toHaveBeenCalledWith("c2");
  });

  it("com uma empresa só, o menu não fala de empresa", async () => {
    mockCompanies();
    renderWithProviders(<Topbar onOpenSearch={() => {}} />, {
      auth: mockAuth({
        session: mockSession("company_operator"),
        effectiveCompanyIds: ["company-1"],
      }),
      route: "/operator",
    });

    await abreMenu();
    expect(await screen.findByRole("menuitem", { name: /Sair/ })).toBeInTheDocument();
    expect(screen.queryByText("Empresa")).not.toBeInTheDocument();
  });
});

describe("Topbar: foto do perfil no menu do avatar", () => {
  it("sem foto, o avatar mostra as iniciais e o menu abre o diálogo Minha foto", async () => {
    myPhoto.data = null;
    renderWithProviders(<Topbar onOpenSearch={() => {}} />, {
      auth: mockAuth({ session: mockSession("hub_admin") }),
      route: "/manager",
    });
    await userEvent.click(screen.getByRole("button", { name: "T" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: /Minha foto/ }));
    expect(await screen.findByRole("dialog", { name: "Minha foto" })).toBeInTheDocument();
  });

  it("com foto, o avatar mostra a foto no lugar das iniciais", () => {
    myPhoto.data = "https://exemplo.com/eu.webp";
    renderWithProviders(<Topbar onOpenSearch={() => {}} />, {
      auth: mockAuth({ session: mockSession("hub_admin") }),
      route: "/manager",
    });
    const img = screen.getByRole("img", { name: "T" });
    expect(img.getAttribute("src")).toBe("https://exemplo.com/eu.webp");
    myPhoto.data = null;
  });
});
