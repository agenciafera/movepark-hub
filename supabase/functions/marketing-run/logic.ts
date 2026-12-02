// Leitura do pedido da Edge marketing-run, separada para ter teste sem subir Supabase.
// O motor em si mora em _shared/marketing/run.ts.

export type Pedido = { ok: true; campaignId: string; limit: number } | { ok: false; erro: string };

export function lerPedido(body: unknown): Pedido {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const campaignId = String(b.campaignId ?? "").trim();
  if (!campaignId) return { ok: false, erro: "campaignId obrigatório" };
  const limit = typeof b.limit === "number" ? b.limit : 100;
  return { ok: true, campaignId, limit };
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
