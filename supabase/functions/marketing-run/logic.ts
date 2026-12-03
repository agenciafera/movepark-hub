// Leitura do pedido da Edge marketing-run, separada para ter teste sem subir Supabase.
// O motor em si mora em _shared/marketing/run.ts.

export type Acao = "executar" | "simular" | "testar" | "previa" | "upload" | "whatsapp_templates" | AcaoDeTemplate;

/** A gestão de templates do WhatsApp pela tela (docs/specs/whatsapp-meta-templates.md, fase 1). */
export type AcaoDeTemplate =
  | "whatsapp_template"
  | "whatsapp_salvar"
  | "whatsapp_enviar"
  | "whatsapp_duplicar"
  | "whatsapp_apagar"
  | "whatsapp_saude";

const ACOES_DE_TEMPLATE: AcaoDeTemplate[] = [
  "whatsapp_template",
  "whatsapp_salvar",
  "whatsapp_enviar",
  "whatsapp_duplicar",
  "whatsapp_apagar",
  "whatsapp_saude",
];

export type EmailDaPrevia = { subject: string; preheader: string | null; blocks: unknown };

export type Pedido =
  | {
    ok: true;
    acao: "executar" | "simular" | "testar";
    campaignId: string;
    limit: number;
    para: string | null;
    telefone: string | null;
    canal: "email" | "whatsapp" | "todos";
  }
  | { ok: true; acao: "whatsapp_templates"; sincronizar: boolean; status: string | null }
  | {
    ok: true;
    acao: AcaoDeTemplate;
    nome: string;
    idioma: string | null;
    novoNome: string | null;
    id: string | null;
    modelo: unknown;
  }
  | { ok: true; acao: "previa"; campaignId: string | null; locationIds: string[] | null; email: EmailDaPrevia }
  | { ok: true; acao: "upload"; tipo: "image/jpeg" | "image/png" }
  | { ok: false; erro: string };

/**
 * `acao` escolhe o que a tela pede: executar (o padrão, para o botão antigo continuar igual),
 * simular (teste de mesa, não grava nada), testar (manda os e-mails para um endereço interno),
 * previa (monta um e-mail em blocos, com ou sem campanha) ou upload (URL assinada para uma imagem
 * JPG ou PNG no bucket marketing-media).
 */
export function lerPedido(body: unknown): Pedido {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const acao = b.acao === undefined ? "executar" : b.acao;
  if (ACOES_DE_TEMPLATE.includes(acao as AcaoDeTemplate)) {
    const nome = typeof b.nome === "string" ? b.nome.trim() : "";
    if (acao !== "whatsapp_saude" && acao !== "whatsapp_salvar" && !nome) return { ok: false, erro: "nome do template obrigatório" };
    return {
      ok: true,
      acao: acao as AcaoDeTemplate,
      nome,
      idioma: typeof b.idioma === "string" && b.idioma.trim() ? b.idioma.trim() : null,
      novoNome: typeof b.novo_nome === "string" && b.novo_nome.trim() ? b.novo_nome.trim() : null,
      id: typeof b.id === "string" && b.id.trim() ? b.id.trim() : null,
      modelo: b.modelo ?? null,
    };
  }
  if (acao === "whatsapp_templates") {
    return {
      ok: true,
      acao,
      sincronizar: b.sincronizar === true,
      status: typeof b.status === "string" && b.status.trim() ? b.status.trim() : null,
    };
  }
  if (acao === "upload") {
    return b.tipo === "image/jpeg" || b.tipo === "image/png"
      ? { ok: true, acao, tipo: b.tipo }
      : { ok: false, erro: "a imagem precisa ser JPG ou PNG" };
  }
  if (acao === "previa") {
    const e = (b.email && typeof b.email === "object" ? b.email : {}) as Record<string, unknown>;
    return {
      ok: true,
      acao,
      campaignId: typeof b.campaignId === "string" && b.campaignId.trim() ? b.campaignId.trim() : null,
      locationIds: Array.isArray(b.locationIds) ? b.locationIds.map(String) : null,
      email: {
        subject: String(e.subject ?? ""),
        preheader: typeof e.preheader === "string" ? e.preheader : null,
        blocks: e.blocks,
      },
    };
  }
  const campaignId = String(b.campaignId ?? "").trim();
  if (!campaignId) return { ok: false, erro: "campaignId obrigatório" };
  if (acao !== "executar" && acao !== "simular" && acao !== "testar") {
    return { ok: false, erro: "acao inválida: use executar, simular, testar, previa, upload ou whatsapp_templates" };
  }
  const limit = typeof b.limit === "number" ? b.limit : 100;
  const para = typeof b.para === "string" && b.para.trim() ? b.para.trim() : null;
  const telefone = typeof b.telefone === "string" && b.telefone.trim() ? b.telefone.trim() : null;
  const canal = b.canal === "email" || b.canal === "whatsapp" ? b.canal : "todos";
  return { ok: true, acao, campaignId, limit, para, telefone, canal };
}

/**
 * A rotina de campanhas (pg_cron, a cada 15 minutos das 8h às 21h) roda o que está em andamento e o
 * que foi agendado e já chegou na hora. Rascunho, pausada, concluída e arquivada ficam de fora.
 */
export function deveRodarNaRotina(
  c: { status: string; scheduled_at: string | null },
  agora: Date = new Date(),
): boolean {
  if (c.status === "running") return true;
  return c.status === "scheduled" && !!c.scheduled_at && Date.parse(c.scheduled_at) <= agora.getTime();
}
