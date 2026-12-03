// Eventos da Meta repassados pelo beast-bots (fase 2): avisos de entrega das mensagens, mudanças
// dos templates e da qualidade do número. A Edge whatsapp-events recebe o corpo cru do webhook da
// Meta e chama estas funções. Spec: docs/specs/whatsapp-meta-templates.md § 4 (fase 2).

// deno-lint-ignore no-explicit-any
type Db = any;

export type EventoDeTemplate = {
  campo: "status" | "categoria" | "qualidade";
  metaId: string | null;
  nome: string;
  idioma: string | null;
  para: string;
  de: string | null;
  motivo: string | null;
};

export type EventoDoNumero = { evento: string; numero: string | null; limite: string | null };

export type MudancaDeTemplate = {
  template: string;
  idioma: string | null;
  campo: "status" | "categoria" | "qualidade";
  de: string | null;
  para: string;
  motivo?: string | null;
};

const texto = (v: unknown) => (v === undefined || v === null || v === "" ? null : String(v));

/** Separa o corpo do webhook da Meta em avisos de entrega, eventos de template e do número. */
export function lerEventosDaMeta(corpo: unknown): {
  statuses: Array<Record<string, unknown>>;
  templates: EventoDeTemplate[];
  numero: EventoDoNumero[];
} {
  const out = { statuses: [] as Array<Record<string, unknown>>, templates: [] as EventoDeTemplate[], numero: [] as EventoDoNumero[] };
  const entradas = (corpo as { entry?: unknown } | null)?.entry;
  if (!Array.isArray(entradas)) return out;
  for (const e of entradas) {
    const mudancas = (e as { changes?: unknown })?.changes;
    if (!Array.isArray(mudancas)) continue;
    for (const m of mudancas) {
      const campo = String((m as { field?: unknown })?.field ?? "");
      const v = ((m as { value?: unknown })?.value ?? {}) as Record<string, unknown>;
      if (campo === "messages" && Array.isArray(v.statuses)) {
        out.statuses.push(...(v.statuses as Array<Record<string, unknown>>));
      } else if (campo === "message_template_status_update") {
        out.templates.push({
          campo: "status",
          metaId: texto(v.message_template_id),
          nome: String(v.message_template_name ?? ""),
          idioma: texto(v.message_template_language),
          // Reativado depois de pausa volta a ser aprovado (a Meta manda REINSTATED).
          para: String(v.event ?? "").toUpperCase() === "REINSTATED" ? "APPROVED" : String(v.event ?? "").toUpperCase(),
          de: null,
          motivo: v.reason && v.reason !== "NONE" ? String(v.reason) : null,
        });
      } else if (campo === "template_category_update") {
        out.templates.push({
          campo: "categoria",
          metaId: texto(v.message_template_id),
          nome: String(v.message_template_name ?? ""),
          idioma: texto(v.message_template_language),
          para: String(v.new_category ?? v.correct_category ?? "").toUpperCase(),
          de: texto(v.previous_category),
          motivo: null,
        });
      } else if (campo === "message_template_quality_update") {
        out.templates.push({
          campo: "qualidade",
          metaId: texto(v.message_template_id),
          nome: String(v.message_template_name ?? ""),
          idioma: texto(v.message_template_language),
          para: String(v.new_quality_score ?? "").toUpperCase(),
          de: texto(v.previous_quality_score),
          motivo: null,
        });
      } else if (campo === "phone_number_quality_update") {
        out.numero.push({
          evento: String(v.event ?? "").toUpperCase(),
          numero: texto(v.display_phone_number),
          limite: texto(v.current_limit),
        });
      }
    }
  }
  out.templates = out.templates.filter((t) => t.nome && t.para);
  return out;
}

const COLUNA = { status: "status", categoria: "category", qualidade: "quality_score" } as const;

/**
 * Aplica os eventos de template no catálogo e na história. Devolve só o que mudou de verdade:
 * a sincronização a cada 15 minutos pode ter chegado antes, e aí o evento não muda nada nem avisa.
 * Template que ainda não está no catálogo fica para a próxima sincronização.
 */
export async function aplicarEventosDeTemplate(admin: Db, eventos: EventoDeTemplate[]): Promise<MudancaDeTemplate[]> {
  const out: MudancaDeTemplate[] = [];
  for (const ev of eventos) {
    let q = admin.from("whatsapp_template")
      .select("id, name, language, status, category, quality_score")
      .is("deleted_at", null);
    q = ev.metaId ? q.eq("meta_id", ev.metaId) : q.eq("name", ev.nome);
    const { data, error } = await q;
    if (error) throw error;
    const linhas = (data ?? []) as Array<Record<string, unknown>>;
    const linha = linhas.find((l) => !ev.idioma || l.language === ev.idioma) ?? linhas[0];
    if (!linha) continue;
    const coluna = COLUNA[ev.campo];
    const antes = (linha[coluna] as string | null) ?? null;
    if (antes === ev.para) continue;

    const patch: Record<string, unknown> = { [coluna]: ev.para, last_synced_at: new Date().toISOString() };
    if (ev.campo === "categoria") patch.previous_category = antes ?? ev.de;
    if (ev.campo === "status") patch.rejected_reason = ev.para === "REJECTED" ? ev.motivo : null;
    const { error: e2 } = await admin.from("whatsapp_template").update(patch).eq("id", linha.id);
    if (e2) throw e2;
    const { error: e3 } = await admin.from("whatsapp_template_event").insert({
      template_id: linha.id,
      kind: ev.campo,
      de: antes ?? ev.de,
      para: ev.para,
      motivo: ev.motivo,
      via: "webhook",
      actor_label: "Meta",
    });
    if (e3) console.warn("[whatsapp] histórico do evento falhou:", e3.message);
    out.push({ template: String(linha.name), idioma: String(linha.language), campo: ev.campo, de: antes ?? ev.de, para: ev.para, motivo: ev.motivo });
  }
  return out;
}

/**
 * O que vale avisar a equipe: aprovado, recusado, pausado ou desativado; toda reclassificação de
 * categoria (muda o custo); qualidade que caiu para amarela ou vermelha.
 */
export function mudancasQueAvisam(m: MudancaDeTemplate[]): MudancaDeTemplate[] {
  return m.filter((x) =>
    (x.campo === "status" && ["APPROVED", "REJECTED", "PAUSED", "DISABLED"].includes(x.para)) ||
    x.campo === "categoria" ||
    (x.campo === "qualidade" && ["YELLOW", "RED"].includes(x.para))
  );
}

/** Eventos do número que avisam: sinalizado pela Meta ou com limite rebaixado. */
export function eventosDoNumeroQueAvisam(e: EventoDoNumero[]): EventoDoNumero[] {
  return e.filter((x) => ["FLAGGED", "DOWNGRADE"].includes(x.evento));
}
