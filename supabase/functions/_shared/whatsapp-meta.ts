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

async function chamar(
  cfg: WhatsAppConfig,
  caminho: string,
  init: { method: "GET" | "POST" | "DELETE"; corpo?: unknown },
  fetcher: typeof fetch,
): Promise<Record<string, unknown>> {
  const res = await fetcher(`https://graph.facebook.com/${cfg.apiVersion}/${caminho}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${cfg.accessToken}`,
      ...(init.corpo ? { "Content-Type": "application/json" } : {}),
    },
    ...(init.corpo ? { body: JSON.stringify(init.corpo) } : {}),
  });
  const corpo = await res.json().catch(() => null);
  if (!res.ok) throw erroDaMeta(res.status, corpo);
  return (corpo ?? {}) as Record<string, unknown>;
}

/** O que a Meta devolve ao criar: o id, o status (em geral PENDING) e a categoria que ela deu. */
export type TemplateCriado = { id: string; status: string; category: string };

/**
 * Cria o template na conta e manda para aprovação. A Meta pode trocar a categoria já na criação
 * (pedido de utilidade com cara de oferta volta como marketing): a resposta diz qual ficou.
 */
export async function criarTemplateNaMeta(
  cfg: WhatsAppConfig,
  wabaId: string,
  corpo: { name: string; language: string; category: string; parameter_format?: string; components: unknown[] },
  fetcher: typeof fetch = fetch,
): Promise<TemplateCriado> {
  const r = await chamar(cfg, `${wabaId}/message_templates`, { method: "POST", corpo }, fetcher);
  return { id: String(r.id ?? ""), status: String(r.status ?? "PENDING"), category: String(r.category ?? corpo.category) };
}

/** Apaga UM idioma do template (pelo id). A Meta não deixa reusar o nome por 30 dias. */
export async function apagarTemplateNaMeta(
  cfg: WhatsAppConfig,
  wabaId: string,
  nome: string,
  metaId: string,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const q = new URLSearchParams({ name: nome, hsm_id: metaId });
  await chamar(cfg, `${wabaId}/message_templates?${q}`, { method: "DELETE" }, fetcher);
}

export type SaudeDoNumero = {
  numero: string | null;
  nome_verificado: string | null;
  nome_aprovado: string | null;
  qualidade: string | null;
  vazao: string | null;
};

/** A saúde do número: qualidade (verde, amarela, vermelha), nome aprovado e vazão. */
export async function saudeDoNumero(cfg: WhatsAppConfig, fetcher: typeof fetch = fetch): Promise<SaudeDoNumero> {
  const r = await chamar(
    cfg,
    `${cfg.phoneNumberId}?fields=display_phone_number,verified_name,name_status,quality_rating,throughput`,
    { method: "GET" },
    fetcher,
  );
  return {
    numero: (r.display_phone_number as string) ?? null,
    nome_verificado: (r.verified_name as string) ?? null,
    nome_aprovado: (r.name_status as string) ?? null,
    qualidade: (r.quality_rating as string) ?? null,
    vazao: ((r.throughput as { level?: string } | undefined)?.level) ?? null,
  };
}
