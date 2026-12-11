import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  businessProspectsKeys,
  useAddProspectNote,
  useAddProspectReminder,
  useImportProspectsCSV,
  useInviteProspectSeller,
  useMoveProspect,
  useRevokeProspectSeller,
  useSaveBusinessProspect,
  type ProspectListItem,
} from "./api";
import { supabase } from "@/lib/supabase";

vi.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: vi.fn(),
    auth: {
      getSession: vi.fn(async () => ({ data: { session: { access_token: "jwt-admin" } } })),
    },
  },
}));

function createWrapper(
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  }),
) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe("Business Prospects mutations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("useSaveBusinessProspect", () => {
    it("chama manager_business_prospect_save com p_id e p_data", async () => {
      const mockId = "test-id-123";
      vi.mocked(supabase.rpc).mockResolvedValueOnce({
        data: mockId,
        error: null,
      } as any);

      const { result } = renderHook(() => useSaveBusinessProspect(), {
        wrapper: createWrapper(),
      });

      result.current.mutate({
        id: null,
        nome_fantasia: "Test Lead",
        cnpj: "12.345.678/0001-90",
        aeroporto: "GRU",
      } as any);

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(supabase.rpc).toHaveBeenCalledWith("manager_business_prospect_save", {
        p_id: null,
        p_data: expect.objectContaining({
          nome_fantasia: "Test Lead",
          cnpj: "12.345.678/0001-90",
        }),
      });
      expect(result.current.data).toBe(mockId);
    });
  });

  describe("useAddProspectNote", () => {
    it("chama manager_business_prospect_add_note com p_prospect_id e p_content", async () => {
      const mockNoteId = "note-id-456";
      vi.mocked(supabase.rpc).mockResolvedValueOnce({
        data: mockNoteId,
        error: null,
      } as any);

      const { result } = renderHook(() => useAddProspectNote(), {
        wrapper: createWrapper(),
      });

      result.current.mutate({
        prospectId: "prospect-123",
        content: "Contato feito por telefone",
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(supabase.rpc).toHaveBeenCalledWith("manager_business_prospect_add_note", {
        p_prospect_id: "prospect-123",
        p_content: "Contato feito por telefone",
      });
      expect(result.current.data).toBe(mockNoteId);
    });
  });

  describe("useImportProspectsCSV", () => {
    it("chama manager_business_prospect_import_csv com p_leads e retorna contadores", async () => {
      const mockResult = { created: 5, updated: 2, skipped: 0 };
      vi.mocked(supabase.rpc).mockResolvedValueOnce({
        data: mockResult,
        error: null,
      } as any);

      const { result } = renderHook(() => useImportProspectsCSV(), {
        wrapper: createWrapper(),
      });

      const leads = [
        { cnpj: "11.111.111/0001-11", nome_fantasia: "Lead 1", aeroporto: "GRU" },
        { cnpj: "22.222.222/0001-22", nome_fantasia: "Lead 2", aeroporto: "GRU" },
      ];

      result.current.mutate(leads);

      await waitFor(() => expect(result.current.isSuccess).toBe(true));

      expect(supabase.rpc).toHaveBeenCalledWith("manager_business_prospect_import_csv", {
        p_leads: leads,
      });
      expect(result.current.data).toEqual(mockResult);
    });
  });

  describe("useMoveProspect", () => {
    const LIST_KEY = businessProspectsKeys.list({});
    const lead = { id: "p1", status: "novo", status_changed_at: "2026-12-01T00:00:00Z" };

    function seeded() {
      const qc = new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      });
      qc.setQueryData(LIST_KEY, [lead] as unknown as ProspectListItem[]);
      return qc;
    }

    it("chama manager_business_prospect_move e já mostra o card na etapa nova", async () => {
      let resolve!: (v: unknown) => void;
      vi.mocked(supabase.rpc).mockReturnValueOnce(
        new Promise((r) => (resolve = r)) as unknown as ReturnType<typeof supabase.rpc>,
      );
      const qc = seeded();
      const { result } = renderHook(() => useMoveProspect(), { wrapper: createWrapper(qc) });

      result.current.mutate({ id: "p1", status: "reuniao" });

      // Otimista: muda antes de o banco responder.
      await waitFor(() =>
        expect(qc.getQueryData<ProspectListItem[]>(LIST_KEY)?.[0].status).toBe("reuniao"),
      );
      expect(supabase.rpc).toHaveBeenCalledWith("manager_business_prospect_move", {
        p_prospect_id: "p1",
        p_status: "reuniao",
      });

      resolve({ data: null, error: null });
      await waitFor(() => expect(result.current.isSuccess).toBe(true));
    });

    it("volta o card para a etapa de antes quando o banco recusa", async () => {
      vi.mocked(supabase.rpc).mockResolvedValueOnce({
        data: null,
        error: { code: "PERM1", message: "Acesso negado" },
      } as any);
      const qc = seeded();
      const { result } = renderHook(() => useMoveProspect(), { wrapper: createWrapper(qc) });

      result.current.mutate({ id: "p1", status: "ganho" });

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(qc.getQueryData<ProspectListItem[]>(LIST_KEY)?.[0].status).toBe("novo");
    });
  });

  describe("useAddProspectReminder", () => {
    it("chama manager_business_prospect_reminder_add com data e texto", async () => {
      vi.mocked(supabase.rpc).mockResolvedValueOnce({ data: "rem-1", error: null } as any);
      const { result } = renderHook(() => useAddProspectReminder(), { wrapper: createWrapper() });

      result.current.mutate({
        prospectId: "p1",
        dueAt: "2026-12-12T12:00:00.000Z",
        content: "Ligar para o sócio",
      });

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(supabase.rpc).toHaveBeenCalledWith("manager_business_prospect_reminder_add", {
        p_prospect_id: "p1",
        p_due_at: "2026-12-12T12:00:00.000Z",
        p_content: "Ligar para o sócio",
      });
    });
  });

  describe("useInviteProspectSeller", () => {
    function respond(status: number, body: unknown) {
      return vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
    }

    it("chama a Edge invite-prospect-seller com o JWT e o e-mail", async () => {
      const fetchSpy = respond(200, { ok: true, user_id: "u9", new_account: true, sent: true });
      const { result } = renderHook(() => useInviteProspectSeller(), { wrapper: createWrapper() });

      result.current.mutate("vendedor@exemplo.com");

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(url).toMatch(/\/functions\/v1\/invite-prospect-seller$/);
      expect((init.headers as Record<string, string>).Authorization).toBe("Bearer jwt-admin");
      expect(JSON.parse(String(init.body))).toEqual({ email: "vendedor@exemplo.com" });
      expect(result.current.data).toEqual({ newAccount: true, sent: true, warning: null });
      fetchSpy.mockRestore();
    });

    it("acesso dado mas e-mail que não saiu (502) volta como aviso, não como erro", async () => {
      const fetchSpy = respond(502, {
        error: "O acesso foi dado, mas o e-mail não saiu: timeout",
        user_id: "u9",
        sent: false,
      });
      const { result } = renderHook(() => useInviteProspectSeller(), { wrapper: createWrapper() });

      result.current.mutate("vendedor@exemplo.com");

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(result.current.data?.sent).toBe(false);
      expect(result.current.data?.warning).toContain("e-mail não saiu");
      fetchSpy.mockRestore();
    });

    it("erro da Edge chega à tela com a mensagem dela", async () => {
      const fetchSpy = respond(403, { error: "Só a equipe Movepark dá acesso de vendedor." });
      const { result } = renderHook(() => useInviteProspectSeller(), { wrapper: createWrapper() });

      result.current.mutate("vendedor@exemplo.com");

      await waitFor(() => expect(result.current.isError).toBe(true));
      expect(result.current.error?.message).toBe("Só a equipe Movepark dá acesso de vendedor.");
      fetchSpy.mockRestore();
    });
  });

  describe("useRevokeProspectSeller", () => {
    it("chama manager_prospect_seller_revoke com o id da pessoa", async () => {
      vi.mocked(supabase.rpc).mockResolvedValueOnce({ data: null, error: null } as any);
      const { result } = renderHook(() => useRevokeProspectSeller(), { wrapper: createWrapper() });

      result.current.mutate("user-9");

      await waitFor(() => expect(result.current.isSuccess).toBe(true));
      expect(supabase.rpc).toHaveBeenCalledWith("manager_prospect_seller_revoke", {
        p_user_id: "user-9",
      });
    });
  });
});
