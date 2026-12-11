import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { Json } from "@/types/database";
import type { ProspectStatus, BusinessProspect, BusinessProspectNote } from "@/types/domain";

// ── Query keys ───────────────────────────────────────────────────────────
export const businessProspectsKeys = {
  all: ["business-prospects"] as const,
  list: (filters?: ProspectFilters) => [...businessProspectsKeys.all, "list", filters] as const,
  detail: (id: string) => [...businessProspectsKeys.all, "detail", id] as const,
};

// ── Types ────────────────────────────────────────────────────────────────
export interface ProspectFilters {
  aeroporto?: string | null;
  status?: ProspectStatus | null;
  destination_id?: string | null;
}

export interface ProspectListItem {
  id: string;
  nome_fantasia: string;
  razao_social: string | null;
  cnpj: string;
  aeroporto: string;
  destination_id: string | null;
  destination_name: string | null;
  whatsapp_comercial: string | null;
  email: string | null;
  status: ProspectStatus;
  converted_company_id: string | null;
  converted_at: string | null;
  created_at: string;
  updated_at: string;
  note_count: number;
}

export interface ProspectDetail {
  prospect: BusinessProspect & {
    destination?: any;
    company?: any;
    prospect_location?: any;
  };
  notes: Array<
    BusinessProspectNote & {
      author: {
        id: string;
        full_name: string | null;
        email: string;
      };
    }
  >;
}

export interface SaveProspectData {
  id?: string;
  nome_fantasia: string;
  razao_social?: string | null;
  cnpj: string;
  aeroporto: string;
  destination_id?: string | null;
  endereco?: string | null;
  endereco_no_cnpj?: string | null;
  endereco_cnpj_bate?: boolean | null;
  whatsapp_comercial?: string | null;
  tel_cnpj?: string | null;
  tel_cnpj_difere_do_site?: boolean | null;
  email?: string | null;
  socio_admin?: string | null;
  linkedin_socio?: string | null;
  outras_empresas_socio?: string | null;
  candidato_contato_direto_decisor?: boolean | null;
  site?: string | null;
  nota_google?: string | null;
  mensagem_sugerida?: string | null;
  ja_mapeado_antes?: boolean | null;
  fontes?: string | null;
  observacoes?: string | null;
  status?: ProspectStatus;
  prospect_location_id?: string | null;
  situacao_cadastral?: string | null;
  data_abertura?: string | null;
}

// ── Hooks ────────────────────────────────────────────────────────────────

/**
 * Lista leads de prospecção com filtros opcionais
 */
export function useBusinessProspects(filters?: ProspectFilters) {
  return useQuery({
    queryKey: businessProspectsKeys.list(filters),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("manager_business_prospects", {
        p_aeroporto: filters?.aeroporto ?? undefined,
        p_status: filters?.status ?? undefined,
        p_destination_id: filters?.destination_id ?? undefined,
      });

      if (error) throw error;
      return data as ProspectListItem[];
    },
  });
}

/**
 * Busca detalhes completos de um lead (com notas e relacionamentos)
 */
export function useBusinessProspectDetail(prospectId: string | null) {
  return useQuery({
    queryKey: businessProspectsKeys.detail(prospectId!),
    queryFn: async () => {
      if (!prospectId) return null;

      const { data, error } = await supabase.rpc("manager_business_prospect_detail", {
        p_prospect_id: prospectId,
      });

      if (error) throw error;
      return data as unknown as ProspectDetail;
    },
    enabled: !!prospectId,
  });
}

/**
 * Salva (cria ou atualiza) um lead
 */
export function useSaveBusinessProspect() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (data: SaveProspectData) => {
      const { data: prospectId, error } = await supabase.rpc("manager_business_prospect_save", {
        // O gerador tipa p_id como string (o parâmetro não tem default), mas a RPC lê null como "criar novo".
        p_id: (data.id ?? null) as string,
        p_data: data as unknown as Json,
      });

      if (error) throw error;
      if (!prospectId) throw new Error("Falha ao salvar prospect");
      return prospectId as string;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: businessProspectsKeys.all });
    },
  });
}

/**
 * Adiciona um apontamento ao lead
 */
export function useAddProspectNote() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ prospectId, content }: { prospectId: string; content: string }) => {
      const { data: noteId, error } = await supabase.rpc("manager_business_prospect_add_note", {
        p_prospect_id: prospectId,
        p_content: content,
      });

      if (error) throw error;
      return noteId as string;
    },
    onSuccess: (_, variables) => {
      qc.invalidateQueries({ queryKey: businessProspectsKeys.detail(variables.prospectId) });
      qc.invalidateQueries({ queryKey: businessProspectsKeys.list() });
    },
  });
}

/**
 * Importa leads do CSV (via RPC)
 */
export function useImportProspectsCSV() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (leads: any[]) => {
      const { data, error } = await supabase.rpc("manager_business_prospect_import_csv", {
        p_leads: leads,
      });

      if (error) throw error;
      return data as { created: number; updated: number; skipped: number };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: businessProspectsKeys.all });
    },
  });
}
