// Graph API da Meta para os templates do WhatsApp da conta da Movepark (WABA).
//
// O envio de mensagem mora em whatsapp.ts; aqui fica a gestão: listar os templates com status,
// categoria e qualidade. Usa o mesmo token e a mesma versão das Edges (WHATSAPP_OFFICIAL_*). O token
// não lista as WABAs da empresa, por isso o ID da conta vem de app_setting.whatsapp_waba_id.
// Spec: docs/specs/whatsapp-meta-templates.md § 6.

import type { WhatsAppConfig } from "./whatsapp.ts";

/** Um componente do template como a Meta devolve (HEADER, BODY, FOOTER, BUTTONS). */
export type ComponenteMeta = {
  type: string;
  format?: string;
  text?: string;
  example?: Record<string, unknown>;
  buttons?: Array<{ type: string; text?: string; url?: string; phone_number?: string; example?: unknown }>;
};

export type TemplateDaMeta = {
  id: string;
  name: string;
  language: string;
  status: string;
  category: string;
  previous_category?: string | null;
  sub_category?: string | null;
  parameter_format?: string | null;
  quality_score?: { score?: string } | null;
  rejected_reason?: string | null;
  components: ComponenteMeta[];
};

const CAMPOS =
  "id,name,language,status,category,previous_category,sub_category,parameter_format,quality_score,rejected_reason,components";

export class MetaError extends Error {
  constructor(public status: number, public codigo: number | null, message: string) {
    super(message);
  }
}

/** Erro da Graph API em português, com o código da Meta para quem precisar procurar. */
export function erroDaMeta(status: number, corpo: unknown): MetaError {
  const e = ((corpo ?? {}) as { error?: { message?: string; code?: number; error_user_msg?: string } }).error ?? {};
  const detalhe = e.error_user_msg || e.message || `HTTP ${status}`;
  return new MetaError(status, typeof e.code === "number" ? e.code : null, `A Meta recusou: ${detalhe}`);
}

/** Todos os templates da conta, seguindo a paginação. */
export async function listarTemplatesDaMeta(
  cfg: WhatsAppConfig,
  wabaId: string,
  fetcher: typeof fetch = fetch,
): Promise<TemplateDaMeta[]> {
  const out: TemplateDaMeta[] = [];
  let url: string | null =
    `https://graph.facebook.com/${cfg.apiVersion}/${wabaId}/message_templates?fields=${CAMPOS}&limit=100`;
  for (let pagina = 0; url && pagina < 20; pagina++) {
    const res: Response = await fetcher(url, { headers: { Authorization: `Bearer ${cfg.accessToken}` } });
    const corpo = await res.json().catch(() => null);
    if (!res.ok) throw erroDaMeta(res.status, corpo);
    const c = (corpo ?? {}) as { data?: TemplateDaMeta[]; paging?: { next?: string } };
    out.push(...(c.data ?? []));
    url = c.paging?.next ?? null;
  }
  return out;
}
