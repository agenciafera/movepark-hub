import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useSaveBusinessProspect, useAddProspectNote, useImportProspectsCSV } from "./api";
import { supabase } from "@/lib/supabase";
import type { ReactNode } from "react";

vi.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: vi.fn(),
  },
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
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
});
