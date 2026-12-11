import { z } from "zod";
import { isValidCnpj } from "@/lib/documents";
import { cnpjMask } from "@/lib/masks";
import type { BusinessProspect, ProspectStatus } from "@/types/domain";
import type { SaveProspectData } from "./api";
import { PROSPECT_STAGES } from "./prospectStatusLabels";

/**
 * Formulário de lead da prospecção (criar e editar).
 *
 * A RPC `manager_business_prospect_save` grava `p_data->>'campo'` direto na maioria das colunas,
 * então campo omitido no update vira null. Por isso o payload sai sempre completo: todo campo de
 * texto e todo booleano vão, vazio vira null. Só `destination_id`, `data_abertura` e
 * `prospect_location_id` usam coalesce na RPC e não se apagam por aqui. O `responsible_id` só
 * muda quando a chave vem no payload, e o formulário sempre a manda.
 */

/** Booleano de três estados: os dados importados têm "não informado" de verdade. */
export type TriState = "" | "sim" | "nao";

/** As etapas do formulário são as mesmas colunas do kanban. */
export const PROSPECT_STATUSES: ProspectStatus[] = PROSPECT_STAGES;

const texto = z.string();

export const prospectFormSchema = z.object({
  nome_fantasia: z.string().trim().min(1, "Informe o nome fantasia"),
  razao_social: texto,
  cnpj: z
    .string()
    .trim()
    .min(1, "Informe o CNPJ")
    .refine((v) => isValidCnpj(v), "CNPJ inválido"),
  aeroporto: z.string().trim().min(1, "Informe o aeroporto"),
  destination_id: texto,
  status: z.enum([
    "novo",
    "primeiro_contato",
    "reuniao",
    "proposta_enviada",
    "em_negociacao",
    "ganho",
    "perdido",
  ]),
  /** Vendedor responsável; vazio é "sem responsável". */
  responsible_id: texto,
  situacao_cadastral: texto,
  data_abertura: texto,
  endereco: texto,
  endereco_no_cnpj: texto,
  endereco_cnpj_bate: z.enum(["", "sim", "nao"]),
  whatsapp_comercial: texto,
  tel_cnpj: texto,
  tel_cnpj_difere_do_site: z.enum(["", "sim", "nao"]),
  email: texto,
  site: texto,
  nota_google: texto,
  socio_admin: texto,
  linkedin_socio: texto,
  outras_empresas_socio: texto,
  candidato_contato_direto_decisor: z.enum(["", "sim", "nao"]),
  ja_mapeado_antes: z.enum(["", "sim", "nao"]),
  mensagem_sugerida: texto,
  fontes: texto,
  observacoes: texto,
});

export type ProspectFormValues = z.infer<typeof prospectFormSchema>;

const TEXT_FIELDS = [
  "razao_social",
  "situacao_cadastral",
  "endereco",
  "endereco_no_cnpj",
  "whatsapp_comercial",
  "tel_cnpj",
  "email",
  "site",
  "nota_google",
  "socio_admin",
  "linkedin_socio",
  "outras_empresas_socio",
  "mensagem_sugerida",
  "fontes",
  "observacoes",
] as const;

const BOOL_FIELDS = [
  "endereco_cnpj_bate",
  "tel_cnpj_difere_do_site",
  "candidato_contato_direto_decisor",
  "ja_mapeado_antes",
] as const;

function toTri(v: boolean | null | undefined): TriState {
  if (v === true) return "sim";
  if (v === false) return "nao";
  return "";
}

function fromTri(v: TriState): boolean | null {
  if (v === "sim") return true;
  if (v === "nao") return false;
  return null;
}

/** Valores iniciais do formulário: vazio para criar, o registro atual para editar. */
export function toFormValues(prospect?: BusinessProspect | null): ProspectFormValues {
  const p = prospect ?? null;
  const values = {
    nome_fantasia: p?.nome_fantasia ?? "",
    cnpj: p?.cnpj ?? "",
    aeroporto: p?.aeroporto ?? "",
    destination_id: p?.destination_id ?? "",
    status: p?.status ?? "novo",
    responsible_id: p?.responsible_id ?? "",
    data_abertura: p?.data_abertura ?? "",
  } as ProspectFormValues;
  for (const k of TEXT_FIELDS) values[k] = p?.[k] ?? "";
  for (const k of BOOL_FIELDS) values[k] = toTri(p?.[k]);
  return values;
}

/** Texto aparado, e vazio vira null (a coluna fica sem valor em vez de guardar ""). */
function nullable(v: string): string | null {
  const t = v.trim();
  return t === "" ? null : t;
}

/** Payload completo para a RPC. CNPJ sai sempre formatado, que é como a importação grava. */
export function toSavePayload(values: ProspectFormValues, id?: string | null): SaveProspectData {
  const payload: Record<string, unknown> = {
    nome_fantasia: values.nome_fantasia.trim(),
    cnpj: cnpjMask(values.cnpj),
    aeroporto: values.aeroporto.trim().toUpperCase(),
    status: values.status,
    // Vai sempre: a RPC só mexe no responsável quando a chave vem, e aqui ela pode limpar.
    responsible_id: nullable(values.responsible_id),
    destination_id: nullable(values.destination_id),
    data_abertura: nullable(values.data_abertura),
  };
  for (const k of TEXT_FIELDS) payload[k] = nullable(values[k]);
  for (const k of BOOL_FIELDS) payload[k] = fromTri(values[k]);
  if (id) payload.id = id;
  return payload as unknown as SaveProspectData;
}

/** Erro do banco em linguagem de quem usa o painel. */
export function saveErrorMessage(err: unknown): string {
  const e = err as { code?: string; message?: string } | null;
  if (e?.code === "23505") return "Já existe um lead com esse CNPJ";
  if (e?.code === "PERM1") return "Você não tem permissão para editar leads";
  if (e?.code === "22023" && e.message?.includes("Responsável"))
    return "Esse responsável não tem acesso à prospecção";
  return e?.message || "Não foi possível salvar o lead";
}
