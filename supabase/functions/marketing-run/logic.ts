// Leitura do pedido da Edge marketing-run, separada para ter teste sem subir Supabase.
// O motor em si mora em _shared/marketing/run.ts.

export type Acao = "executar" | "simular" | "testar";

export type Pedido =
  | { ok: true; acao: Acao; campaignId: string; limit: number; para: string | null }
  | { ok: false; erro: string };

/**
 * `acao` escolhe o que a tela pede: executar (o padrão, para o botão antigo continuar igual),
 * simular (teste de mesa, não grava nada) ou testar (manda os e-mails para um endereço interno).
 */
export function lerPedido(body: unknown): Pedido {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const campaignId = String(b.campaignId ?? "").trim();
  if (!campaignId) return { ok: false, erro: "campaignId obrigatório" };
  const acao = b.acao === undefined ? "executar" : b.acao;
  if (acao !== "executar" && acao !== "simular" && acao !== "testar") {
    return { ok: false, erro: "acao inválida: use executar, simular ou testar" };
  }
  const limit = typeof b.limit === "number" ? b.limit : 100;
  const para = typeof b.para === "string" && b.para.trim() ? b.para.trim() : null;
  return { ok: true, acao, campaignId, limit, para };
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
