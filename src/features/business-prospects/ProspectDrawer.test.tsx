import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/test/utils";
import type { BusinessProspect } from "@/types/domain";
import type { ProspectListItem } from "./api";

// Dados inventados: o repo é público.
const LEAD = {
  id: "lead-1",
  nome_fantasia: "Park Teste",
  razao_social: "Park Teste Ltda",
  cnpj: "11.222.333/0001-81",
  aeroporto: "GRU",
  destination_id: null,
  endereco: "Rua A, 1",
  endereco_no_cnpj: null,
  endereco_cnpj_bate: true,
  whatsapp_comercial: "(11) 90000-0000",
  tel_cnpj: null,
  tel_cnpj_difere_do_site: null,
  email: "contato@exemplo.com",
  socio_admin: "Fulano",
  linkedin_socio: null,
  outras_empresas_socio: null,
  candidato_contato_direto_decisor: null,
  site: null,
  nota_google: null,
  mensagem_sugerida: "Linha 1\nLinha 2",
  ja_mapeado_antes: false,
  fontes: "Google",
  observacoes: "obs antiga",
  status: "primeiro_contato",
  status_changed_at: "2026-12-10T00:00:00Z",
  responsible_id: "seller-1",
  prospect_location_id: null,
  situacao_cadastral: "ATIVA",
  data_abertura: "2020-01-02",
  converted_company_id: null,
  converted_at: null,
  created_at: "2026-12-10T00:00:00Z",
  created_by: null,
  updated_at: "2026-12-10T00:00:00Z",
} satisfies BusinessProspect;

const ITEM: ProspectListItem = {
  ...LEAD,
  destination_name: null,
  note_count: 0,
  responsible_name: "Vendedora Teste",
  responsible_avatar_url: null,
  open_reminder_count: 0,
  next_reminder_at: null,
};

const mutateAsync = vi.fn();
const addReminder = vi.hoisted(() => vi.fn());
// O registro de contato responde como o banco: true quando contou para a meta.
const addContact = vi.hoisted(() =>
  vi.fn((_v: unknown, opts?: { onSuccess?: (counted: boolean) => void }) =>
    opts?.onSuccess?.(addContactCounts.value),
  ),
);
const addContactCounts = vi.hoisted(() => ({ value: true }));
vi.mock("./api", () => ({
  useBusinessProspectDetail: () => ({
    data: { prospect: LEAD, notes: [], reminders: [] },
    isLoading: false,
  }),
  useAddProspectNote: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useSaveBusinessProspect: () => ({ mutateAsync, isPending: false }),
  useMoveProspect: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAddProspectContact: () => ({ mutate: addContact, isPending: false }),
  useProspectTeam: () => ({
    data: [
      {
        user_id: "seller-1",
        full_name: "Vendedora Teste",
        email: "vendedora@exemplo.com",
        is_admin: false,
        is_seller: true,
      },
    ],
  }),
  useAddProspectReminder: () => ({ mutateAsync: addReminder, isPending: false }),
  useSetProspectReminderDone: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteProspectReminder: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/features/destinations/api", () => ({
  useAdminDestinations: () => ({ data: [] }),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { ProspectDrawer } from "./ProspectDrawer";
import { ProspectCreateSheet } from "./ProspectCreateSheet";

function input(label: string) {
  return screen.getByLabelText(label) as HTMLInputElement;
}

describe("ProspectDrawer: edição", () => {
  beforeEach(() => {
    mutateAsync.mockReset().mockResolvedValue("lead-1");
    toast.success.mockClear();
    toast.error.mockClear();
  });

  it("abre o formulário preenchido e salva o registro inteiro, não só o campo mexido", async () => {
    renderWithProviders(<ProspectDrawer prospect={ITEM} open onOpenChange={() => {}} />);

    fireEvent.click(screen.getByRole("button", { name: /editar/i }));
    expect(input("Nome fantasia").value).toBe("Park Teste");
    expect(input("CNPJ").value).toBe("11.222.333/0001-81");
    expect((screen.getByLabelText("Mensagem sugerida") as HTMLTextAreaElement).value).toBe(
      "Linha 1\nLinha 2",
    );

    fireEvent.change(screen.getByLabelText("Observações"), { target: { value: "ligou hoje" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "lead-1",
        observacoes: "ligou hoje",
        // Campos intocados continuam no payload: a RPC apagaria o que faltasse.
        razao_social: "Park Teste Ltda",
        email: "contato@exemplo.com",
        socio_admin: "Fulano",
        mensagem_sugerida: "Linha 1\nLinha 2",
        endereco_cnpj_bate: true,
        ja_mapeado_antes: false,
        candidato_contato_direto_decisor: null,
        status: "primeiro_contato",
        responsible_id: "seller-1",
      }),
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Lead atualizado"));
    // Volta para a leitura depois de salvar.
    expect(screen.getByRole("button", { name: /editar/i })).toBeTruthy();
  });

  it("CNPJ com dígito errado não chega ao banco", async () => {
    renderWithProviders(<ProspectDrawer prospect={ITEM} open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /editar/i }));
    fireEvent.change(input("CNPJ"), { target: { value: "11222333000182" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(await screen.findByText("CNPJ inválido")).toBeTruthy();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it("CNPJ repetido vira mensagem legível", async () => {
    mutateAsync.mockRejectedValueOnce({ code: "23505", message: "duplicate key value" });
    renderWithProviders(<ProspectDrawer prospect={ITEM} open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /editar/i }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Já existe um lead com esse CNPJ"),
    );
    // Continua editando, para corrigir sem perder o que digitou.
    expect(screen.getByRole("button", { name: "Salvar alterações" })).toBeTruthy();
  });

  it("Cancelar volta para a leitura sem salvar", () => {
    renderWithProviders(<ProspectDrawer prospect={ITEM} open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /editar/i }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(mutateAsync).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /editar/i })).toBeTruthy();
  });
});

describe("ProspectCreateSheet", () => {
  beforeEach(() => {
    mutateAsync.mockReset().mockResolvedValue("novo-id");
    toast.success.mockClear();
  });

  it("cria lead sem id, com CNPJ formatado e status novo, e fecha", async () => {
    const onOpenChange = vi.fn();
    renderWithProviders(<ProspectCreateSheet open onOpenChange={onOpenChange} />);

    fireEvent.change(input("Nome fantasia"), { target: { value: "Park Novo" } });
    fireEvent.change(input("CNPJ"), { target: { value: "11444777000161" } });
    expect(input("CNPJ").value).toBe("11.444.777/0001-61");
    fireEvent.change(input("Aeroporto (sigla)"), { target: { value: "vcp" } });
    fireEvent.click(screen.getByRole("button", { name: "Criar lead" }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    const payload = mutateAsync.mock.calls[0][0];
    expect(payload).not.toHaveProperty("id");
    expect(payload).toMatchObject({
      nome_fantasia: "Park Novo",
      cnpj: "11.444.777/0001-61",
      aeroporto: "VCP",
      status: "novo",
      razao_social: null,
    });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(toast.success).toHaveBeenCalledWith("Lead criado");
  });

  it("não envia sem os obrigatórios", async () => {
    renderWithProviders(<ProspectCreateSheet open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Criar lead" }));
    expect(await screen.findByText("Informe o nome fantasia")).toBeTruthy();
    expect(screen.getByText("Informe o CNPJ")).toBeTruthy();
    expect(screen.getByText("Informe o aeroporto")).toBeTruthy();
    expect(mutateAsync).not.toHaveBeenCalled();
  });
});

describe("ProspectDrawer: negociação e lembretes", () => {
  beforeEach(() => {
    addReminder.mockReset().mockResolvedValue("rem-1");
    toast.success.mockClear();
    toast.error.mockClear();
  });

  it("mostra a etapa e o responsável no topo, sem abrir o formulário", () => {
    renderWithProviders(<ProspectDrawer prospect={ITEM} open onOpenChange={() => {}} />);
    expect(screen.getByRole("heading", { name: "Negociação" })).toBeTruthy();
    expect(screen.getByLabelText("Etapa").textContent).toContain("Primeiro contato");
    expect(screen.getByLabelText("Responsável").textContent).toContain("Vendedora Teste");
  });

  it("cria lembrete com a data em instante e o texto aparado", async () => {
    renderWithProviders(<ProspectDrawer prospect={ITEM} open onOpenChange={() => {}} />);
    fireEvent.change(screen.getByLabelText("Quando"), { target: { value: "2030-01-15T09:30" } });
    fireEvent.change(screen.getByLabelText("O que fazer"), {
      target: { value: "  Ligar para o sócio  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar lembrete" }));

    await waitFor(() => expect(addReminder).toHaveBeenCalledTimes(1));
    expect(addReminder).toHaveBeenCalledWith({
      prospectId: "lead-1",
      dueAt: new Date(2030, 0, 15, 9, 30).toISOString(),
      content: "Ligar para o sócio",
    });
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Lembrete criado"));
  });

  it("não cria lembrete sem texto", () => {
    renderWithProviders(<ProspectDrawer prospect={ITEM} open onOpenChange={() => {}} />);
    const btn = screen.getByRole("button", { name: "Criar lembrete" }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it("WhatsApp e e-mail ficam no topo: o WhatsApp abre com a mensagem sugerida digitada", () => {
    renderWithProviders(<ProspectDrawer prospect={ITEM} open onOpenChange={() => {}} />);
    const wa = screen.getByTestId("prospect-whatsapp-button");
    expect(wa.getAttribute("href")).toBe("https://wa.me/5511900000000?text=Linha%201%0ALinha%202");
    expect(wa.getAttribute("target")).toBe("_blank");
    expect(screen.getByTestId("prospect-email-button").getAttribute("href")).toBe(
      "mailto:contato@exemplo.com",
    );
    // O bloco de contato vem antes da negociação.
    const contato = screen.getByTestId("prospect-contact");
    const negociacao = screen.getByText("Negociação");
    expect(
      contato.compareDocumentPosition(negociacao) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("chamar no WhatsApp conta para a meta de contatos", () => {
    addContact.mockClear();
    addContactCounts.value = true;
    renderWithProviders(<ProspectDrawer prospect={ITEM} open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByTestId("prospect-whatsapp-button"));
    expect(addContact).toHaveBeenCalledWith(
      { prospectId: "lead-1", channel: "whatsapp" },
      expect.anything(),
    );
    expect(toast.success).toHaveBeenCalledWith("Contato contou para a sua meta");
  });

  it("contato feito por fora é registrado à mão, e o repetido do dia só avisa", () => {
    addContact.mockClear();
    toast.info.mockClear();
    addContactCounts.value = false;
    renderWithProviders(<ProspectDrawer prospect={ITEM} open onOpenChange={() => {}} />);
    fireEvent.click(screen.getByTestId("prospect-contact-manual"));
    expect(addContact).toHaveBeenCalledWith(
      { prospectId: "lead-1", channel: "manual" },
      expect.anything(),
    );
    expect(toast.info).toHaveBeenCalledWith(
      "O contato de hoje com este lead já contou para a meta",
    );
  });

  it("data do banco aparece no formato brasileiro", () => {
    renderWithProviders(<ProspectDrawer prospect={ITEM} open onOpenChange={() => {}} />);
    expect(screen.getByText("02/01/2020")).toBeTruthy();
  });
});
