import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/auth/context";
import type { Database } from "@/types/database";
import type { Company } from "@/types/domain";

/**
 * Colunas de `company` que um usuário logado lê pelo PostgREST: as mesmas da vitrine.
 *
 * A policy `catalog_read_company` entrega a LINHA de toda empresa ativa a qualquer cliente logado, e
 * privilégio de coluna não enxerga linha. Por isso as colunas internas (domínio e config do
 * white-label, contrato, meta, repasse, parcelamento, webhook WPS) saíram do PostgREST em
 * 08/12/2026 (migration 20261211450000, depois da varredura de 07/12) e chegam por
 * `company_private_fields`, que devolve só a empresa do próprio usuário (todas, para o hub_admin),
 * juntadas em `withPrivate`. As quatro mais sensíveis (segredo do WPS, IP do aceite, tenant do WL e
 * comissão) seguem em `manager_company_restricted`, só hub_admin. `select("*")` não funciona.
 * Coluna nova em `company`: decida na migration se o anon lê (vitrine) ou se ela vai para a RPC.
 */
export const COMPANY_COLUMNS =
  "id, name, slug, legal_name, tax_id, status, created_at, updated_at, deleted_at, " +
  "onboarding_status, logo_url, logo_dark_url";

/** Campos internos da empresa, devolvidos por `company_private_fields`. */
export type CompanyPrivateFields = Pick<
  Company,
  | "id"
  | "wl_domain"
  | "wl_sync_enabled"
  | "wl_public_domain"
  | "hub_relationship"
  | "wps_webhook_url"
  | "wps_webhook_enabled"
  | "contract_accepted_at"
  | "contract_version"
  | "contract_sha256"
  | "contract_accepted_by"
  | "monthly_revenue_goal_cents"
  | "gateway_split_enabled"
  | "payout_release_days"
  | "payout_auto_day"
  | "payout_auto_enabled"
  | "installments_max"
  | "installments_interest_free"
  | "anticipation_fee_payer"
>;

/** Empresa como o Manager a vê: com os campos restritos e só a PRESENÇA do segredo do WPS. */
export type ManagedCompany = Company & { has_wps_webhook_secret?: boolean };

type RestrictedRow = {
  id: string;
  take_rate_bps: number;
  wl_tenant_key: string | null;
  has_wps_webhook_secret: boolean;
  contract_accepted_ip: string | null;
};

// As RPCs não estão em `database.ts` (o gen types vem apagando tipos que existem; ver
// src/features/wl-health/api.ts). O cast fica aqui só.
function callRpc(fn: string, args: Record<string, unknown>) {
  const call = supabase.rpc.bind(supabase) as unknown as (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string } | null }>;
  return call(fn, args);
}

async function fetchRestricted(ids: string[]): Promise<Map<string, RestrictedRow>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await callRpc("manager_company_restricted", { p_company_ids: ids });
  if (error) throw new Error(error.message);
  return new Map(((data ?? []) as RestrictedRow[]).map((r) => [r.id, r]));
}

/**
 * Campos internos das empresas pedidas. Volta só o que o usuário pode ver: a empresa dele, ou
 * todas para o hub_admin. Empresa de outro simplesmente não aparece no mapa.
 */
export async function fetchCompanyPrivate(ids: string[]): Promise<Map<string, CompanyPrivateFields>> {
  const unicos = [...new Set(ids.filter(Boolean))];
  if (unicos.length === 0) return new Map();
  const { data, error } = await callRpc("company_private_fields", { p_company_ids: unicos });
  if (error) throw new Error(error.message);
  return new Map(((data ?? []) as CompanyPrivateFields[]).map((r) => [r.id, r]));
}

/** Junta os campos internos às linhas que o usuário pode ver. */
export async function withPrivate<T extends { id: string }>(rows: T[]): Promise<(T & Partial<CompanyPrivateFields>)[]> {
  const extra = await fetchCompanyPrivate(rows.map((r) => r.id));
  return rows.map((r) => {
    const x = extra.get(r.id);
    return x ? { ...r, ...x } : r;
  });
}

/** Campos internos + (hub_admin) os restritos. É o que as telas de empresa esperam. */
async function hydrate(rows: Company[], isAdmin: boolean): Promise<ManagedCompany[]> {
  const comPrivados = (await withPrivate(rows)) as ManagedCompany[];
  return isAdmin ? ((await withRestricted(comPrivados)) as ManagedCompany[]) : comPrivados;
}

/** Junta os campos restritos (só hub_admin). O segredo do WPS nunca vem: só se ele existe. */
export async function withRestricted<T extends { id: string }>(rows: T[]): Promise<(T & Partial<RestrictedRow>)[]> {
  const extra = await fetchRestricted(rows.map((r) => r.id));
  return rows.map((r) => {
    const x = extra.get(r.id);
    return x
      ? {
          ...r,
          take_rate_bps: x.take_rate_bps,
          wl_tenant_key: x.wl_tenant_key,
          has_wps_webhook_secret: x.has_wps_webhook_secret,
          contract_accepted_ip: x.contract_accepted_ip,
        }
      : r;
  });
}

type CompanyInsert = Database["public"]["Tables"]["company"]["Insert"];
type CompanyUpdate = Database["public"]["Tables"]["company"]["Update"];

export const companiesKeys = {
  all: ["companies"] as const,
  list: () => [...companiesKeys.all, "list"] as const,
  detail: (id: string) => [...companiesKeys.all, "detail", id] as const,
};

/** `enabled` existe pro seletor da sidebar só buscar a lista quando o menu abre. */
export function useCompanies(enabled = true) {
  const isAdmin = useAuth().session?.role === "hub_admin";
  return useQuery({
    enabled,
    queryKey: [...companiesKeys.list(), isAdmin ? "admin" : "member"] as const,
    queryFn: async (): Promise<ManagedCompany[]> => {
      const { data, error } = await supabase
        .from("company")
        .select(COMPANY_COLUMNS)
        .is("deleted_at", null)
        .order("name");
      if (error) throw error;
      return hydrate((data ?? []) as unknown as Company[], isAdmin);
    },
  });
}

/**
 * As empresas do próprio usuário, pelo id, para o seletor do painel do parceiro (13/10/2026).
 * `useCompanies` não serve aqui: para quem não é hub_admin ele traz toda empresa ativa que a
 * vitrine libera, e não só as dele.
 */
export function useMyCompanies(ids: string[], enabled = true) {
  return useQuery({
    queryKey: [...companiesKeys.all, "mine", ids] as const,
    enabled: enabled && ids.length > 0,
    queryFn: async (): Promise<Pick<Company, "id" | "name">[]> => {
      const { data, error } = await supabase
        .from("company")
        .select("id, name")
        .in("id", ids)
        .is("deleted_at", null)
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });
}

export function useCompany(id: string | undefined) {
  const isAdmin = useAuth().session?.role === "hub_admin";
  return useQuery({
    queryKey: id ? [...companiesKeys.detail(id), isAdmin ? "admin" : "member"] : ["companies", "detail", "none"],
    queryFn: async (): Promise<ManagedCompany | null> => {
      if (!id) return null;
      const { data, error } = await supabase.from("company").select(COMPANY_COLUMNS).eq("id", id).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return (await hydrate([data as unknown as Company], isAdmin))[0];
    },
    enabled: !!id,
  });
}

export function useCreateCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CompanyInsert) => {
      const { data, error } = await supabase.from("company").insert(payload).select(COMPANY_COLUMNS).single();
      if (error) throw error;
      return (await withPrivate([data as unknown as Company]))[0] as Company;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: companiesKeys.all }),
  });
}

export function useUpdateCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: CompanyUpdate }) => {
      const { data, error } = await supabase
        .from("company")
        .update(patch)
        .eq("id", id)
        .select(COMPANY_COLUMNS)
        .single();
      if (error) throw error;
      return (await withPrivate([data as unknown as Company]))[0] as Company;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: companiesKeys.all }),
  });
}

/**
 * Define o parcelamento padrão do estacionamento (09/11/2026): máximo de parcelas e até quantas sem
 * juros, para toda venda dele que não casa com uma regra de repasse. Os dois nulos = política da
 * plataforma. Via RPC `set_company_installments` (só hub_admin, valida o par como o banco).
 */
export function useSetCompanyInstallments() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      companyId,
      max,
      interestFree,
    }: {
      companyId: string;
      max: number | null;
      interestFree: number | null;
    }) => {
      const { data, error } = await supabase.rpc("set_company_installments", {
        p_company_id: companyId,
        // A RPC aceita nulo nos dois para "herdar"; o tipo gerado não sabe disso.
        p_installments_max: max as number,
        p_installments_interest_free: interestFree as number,
      });
      if (error) throw error;
      return data as unknown as { id: string; installments_max: number | null; installments_interest_free: number | null };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: companiesKeys.all }),
  });
}

/**
 * Define a comissão da Movepark (take_rate) de uma empresa — server-authoritative.
 * Via RPC `set_company_take_rate` (gate hub_admin, valida 0..10000 bps). Ver ADR-005.
 */
export function useSetCompanyTakeRate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ companyId, takeRateBps }: { companyId: string; takeRateBps: number }) => {
      const { data, error } = await supabase.rpc("set_company_take_rate", {
        p_company_id: companyId,
        p_take_rate_bps: takeRateBps,
      });
      if (error) throw error;
      // Desde 20261129130000 a RPC devolve só o que gravou (antes, a linha inteira com o segredo do WPS).
      return data as unknown as { id: string; take_rate_bps: number };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: companiesKeys.all });
      // O faturamento calcula a comissão com a take_rate real; invalida pra refletir.
      qc.invalidateQueries({ queryKey: ["finance"] });
    },
  });
}

