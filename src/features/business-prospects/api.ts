import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { publicAssetDir, uploadPublicAsset } from "@/lib/storage";
import type { Json } from "@/types/database";
import type { ProspectStatus, BusinessProspect, BusinessProspectNote } from "@/types/domain";

// ── Query keys ───────────────────────────────────────────────────────────
export const businessProspectsKeys = {
  all: ["business-prospects"] as const,
  list: (filters?: ProspectFilters) => [...businessProspectsKeys.all, "list", filters] as const,
  detail: (id: string) => [...businessProspectsKeys.all, "detail", id] as const,
  team: () => [...businessProspectsKeys.all, "team"] as const,
  goal: () => [...businessProspectsKeys.all, "goal"] as const,
  goalConfig: () => [...businessProspectsKeys.all, "goal-config"] as const,
  ranking: (period: ProspectRankingPeriod) =>
    [...businessProspectsKeys.all, "ranking", period] as const,
  myPhoto: (userId: string) => [...businessProspectsKeys.all, "my-photo", userId] as const,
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
  /** Quando o lead entrou na etapa atual. */
  status_changed_at: string;
  responsible_id: string | null;
  responsible_name: string | null;
  converted_company_id: string | null;
  converted_at: string | null;
  created_at: string;
  updated_at: string;
  note_count: number;
  open_reminder_count: number;
  /** Lembrete aberto mais próximo (pode estar no passado, aí está atrasado). */
  next_reminder_at: string | null;
  /** Sócio-administrador (QSA público), mostrado no card: é com ele que o vendedor fala. */
  socio_admin: string | null;
  /** Foto do perfil do responsável, para o avatar do card. Sem foto, o card mostra as iniciais. */
  responsible_avatar_url: string | null;
}

export interface ProspectPerson {
  id: string;
  full_name: string | null;
  email: string | null;
}

export interface ProspectReminder {
  id: string;
  due_at: string;
  content: string;
  done_at: string | null;
  created_at: string;
  author: ProspectPerson;
}

/** Quem pode ser responsável: vendedores e equipe com acesso de admin. */
export interface ProspectTeamMember {
  user_id: string;
  full_name: string | null;
  email: string;
  is_admin: boolean;
  is_seller: boolean;
}

export interface ProspectDetail {
  prospect: BusinessProspect & {
    destination?: any;
    company?: any;
    prospect_location?: any;
    responsible?: ProspectPerson | null;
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
  reminders: ProspectReminder[];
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
  responsible_id?: string | null;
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

/**
 * Move o lead para outra etapa do kanban. A troca aparece na hora (otimista) e volta se o banco
 * recusar; o apontamento "Etapa: X → Y" nasce no banco.
 */
export function useMoveProspect() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ProspectStatus }) => {
      const { error } = await supabase.rpc("manager_business_prospect_move", {
        p_prospect_id: id,
        p_status: status,
      });
      if (error) throw error;
    },
    onMutate: async ({ id, status }) => {
      await qc.cancelQueries({ queryKey: businessProspectsKeys.all });
      const snapshot = qc.getQueriesData<ProspectListItem[]>({
        queryKey: [...businessProspectsKeys.all, "list"],
      });
      const now = new Date().toISOString();
      for (const [key, list] of snapshot) {
        if (!list) continue;
        qc.setQueryData<ProspectListItem[]>(
          key,
          list.map((p) => (p.id === id ? { ...p, status, status_changed_at: now } : p)),
        );
      }
      return { snapshot };
    },
    onError: (_err, _vars, ctx) => {
      for (const [key, list] of ctx?.snapshot ?? []) qc.setQueryData(key, list);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: businessProspectsKeys.all });
    },
  });
}

/** Equipe da prospecção, para o filtro e o campo de responsável. */
export function useProspectTeam() {
  return useQuery({
    queryKey: businessProspectsKeys.team(),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("manager_prospect_team");
      if (error) throw error;
      return (data ?? []) as ProspectTeamMember[];
    },
    staleTime: 5 * 60_000,
  });
}

/** Cria lembrete no lead. */
export function useAddProspectReminder() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (v: { prospectId: string; dueAt: string; content: string }) => {
      const { data, error } = await supabase.rpc("manager_business_prospect_reminder_add", {
        p_prospect_id: v.prospectId,
        p_due_at: v.dueAt,
        p_content: v.content,
      });
      if (error) throw error;
      return data as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: businessProspectsKeys.all }),
  });
}

/** Conclui ou reabre um lembrete. */
export function useSetProspectReminderDone() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (v: { reminderId: string; done: boolean }) => {
      const { error } = await supabase.rpc("manager_business_prospect_reminder_set_done", {
        p_reminder_id: v.reminderId,
        p_done: v.done,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: businessProspectsKeys.all }),
  });
}

/** Apaga um lembrete. */
export function useDeleteProspectReminder() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (reminderId: string) => {
      const { error } = await supabase.rpc("manager_business_prospect_reminder_delete", {
        p_reminder_id: reminderId,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: businessProspectsKeys.all }),
  });
}

const INVITE_SELLER_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/invite-prospect-seller`;

export type SellerInviteResult = {
  /** A conta nasceu no convite (o e-mail ainda não tinha conta). */
  newAccount: boolean;
  sent: boolean;
  /** Preenchido quando o acesso foi dado mas o e-mail não saiu. */
  warning: string | null;
};

/**
 * Convida um vendedor (só admin): a Edge `invite-prospect-seller` cria a conta se faltar, dá os
 * escopos prospects:read/write e manda o e-mail com o link de entrada. Serve também para reenviar
 * o convite a quem já é vendedor. `fetch` direto, e não `functions.invoke`, para a tela receber a
 * mensagem de erro da Edge em vez do "non-2xx" genérico.
 */
export function useInviteProspectSeller() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (email: string): Promise<SellerInviteResult> => {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error("Sessão expirada. Entre de novo.");
      const res = await fetch(INVITE_SELLER_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        new_account?: boolean;
        sent?: boolean;
        user_id?: string;
      };
      // 502 com user_id: o acesso foi dado, só o e-mail falhou. Não é erro de convite.
      if (res.status === 502 && json.user_id) {
        return { newAccount: false, sent: false, warning: json.error ?? "O e-mail não saiu." };
      }
      if (!res.ok) throw new Error(json.error ?? `Falha ao convidar (${res.status})`);
      return { newAccount: json.new_account === true, sent: json.sent === true, warning: null };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: businessProspectsKeys.team() }),
  });
}

/** Tira o acesso de vendedor (só admin). Os leads dele ficam sem responsável. */
export function useRevokeProspectSeller() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.rpc("manager_prospect_seller_revoke", {
        p_user_id: userId,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: businessProspectsKeys.all }),
  });
}

// ── Meta de contatos ─────────────────────────────────────────────────────

export type ProspectGoalPeriod = "day" | "week" | "month";
export type ProspectContactChannel = "whatsapp" | "manual";

/** Meta da equipe no período corrente: soma dos contatos contra a soma das metas. */
export interface ProspectTeamGoal {
  period: ProspectGoalPeriod;
  target_per_person: number;
  people: number;
  team_target: number;
  done: number;
  /** Primeiro dia do período (aaaa-mm-dd). */
  period_start: string;
  /** Dia seguinte ao último do período (exclusivo). */
  period_end: string;
}

export function useProspectTeamGoal() {
  return useQuery({
    queryKey: businessProspectsKeys.goal(),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("manager_prospect_team_goal");
      if (error) throw error;
      return ((data ?? [])[0] ?? null) as ProspectTeamGoal | null;
    },
    staleTime: 60_000,
  });
}

export function useProspectGoalConfig(enabled = true) {
  return useQuery({
    queryKey: businessProspectsKeys.goalConfig(),
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("manager_prospect_goal_config");
      if (error) throw error;
      const row = (data ?? [])[0] as { period: ProspectGoalPeriod; target: number } | undefined;
      return row ?? { period: "week" as const, target: 5 };
    },
  });
}

/** Ajusta a meta (só hub_admin; o banco recusa os demais). */
export function useSetProspectGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { period: ProspectGoalPeriod; target: number }) => {
      const { error } = await supabase.rpc("manager_prospect_goal_set", {
        p_period: v.period,
        p_target: v.target,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: businessProspectsKeys.goal() });
      qc.invalidateQueries({ queryKey: businessProspectsKeys.goalConfig() });
    },
  });
}

/**
 * Registra um contato com o lead para a meta. Devolve true quando contou e false quando o
 * contato de hoje com esse lead já tinha contado (vale um por lead por dia).
 */
export function useAddProspectContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { prospectId: string; channel: ProspectContactChannel }) => {
      const { data, error } = await supabase.rpc("manager_business_prospect_contact_add", {
        p_prospect_id: v.prospectId,
        p_channel: v.channel,
      });
      if (error) throw error;
      return Boolean(data);
    },
    onSuccess: (_counted, v) => {
      qc.invalidateQueries({ queryKey: businessProspectsKeys.goal() });
      qc.invalidateQueries({ queryKey: businessProspectsKeys.detail(v.prospectId) });
      qc.invalidateQueries({ queryKey: businessProspectsKeys.list() });
    },
  });
}

// ── Ranking de vendedores ────────────────────────────────────────────────

export type ProspectRankingPeriod = "week" | "month" | "all";

/** Uma pessoa no ranking: leads distintos contatados e leads vendidos no período. */
export interface ProspectRankingRow {
  user_id: string;
  full_name: string | null;
  email: string;
  avatar_url: string | null;
  contacted: number;
  sold: number;
}

/** Ranking do time, já ordenado pelo banco (vendas, depois contatos, depois nome). */
export function useProspectRanking(period: ProspectRankingPeriod, enabled = true) {
  return useQuery({
    queryKey: businessProspectsKeys.ranking(period),
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("manager_prospect_ranking", { p_period: period });
      if (error) throw error;
      return (data ?? []) as ProspectRankingRow[];
    },
    staleTime: 60_000,
  });
}

// ── Minha foto ───────────────────────────────────────────────────────────
// A foto do perfil aparece no card dos leads da pessoa e no ranking. Sobe pela Edge `upload-asset`
// na pasta `avatars/<user_id>` (só a própria pessoa grava nela) e grava em `profiles.avatar_url`,
// coluna que cada um edita na própria linha (RLS `id = auth.uid()`).

export function useMyPhoto(userId: string | null) {
  return useQuery({
    queryKey: businessProspectsKeys.myPhoto(userId ?? ""),
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("avatar_url")
        .eq("id", userId as string)
        .maybeSingle();
      if (error) throw error;
      return data?.avatar_url?.trim() || null;
    },
  });
}

/** Troca a foto (file) ou tira (null). Atualiza cards e ranking na sequência. */
export function useSetMyPhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, file }: { userId: string; file: File | null }) => {
      const url = file
        ? await uploadPublicAsset(publicAssetDir.avatar(userId), "foto", file)
        : null;
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: url })
        .eq("id", userId);
      if (error) throw error;
      return url;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: businessProspectsKeys.all }),
  });
}
