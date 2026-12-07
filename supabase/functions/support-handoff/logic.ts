// Lógica pura da Edge support-handoff (07/12/2026). Testável com `deno test`.

export type PedidoDeAtendimento = {
  telefone: string;
  nome: string;
  motivo: string;
  /** Código do Hub (MP-XXXXXX) ou número do pedido do site (AAMMDD-NNNN). */
  reserva: string | null;
  /** E-mail que o cliente disse ter usado na compra. Não é verificado: só liga a conversa. */
  email: string | null;
  threadId: string;
};

/** Valida o corpo que o beast-bots manda. O erro vem pronto para a resposta 400. */
export function lerPedido(corpo: unknown): { ok: true; pedido: PedidoDeAtendimento } | { ok: false; error: string } {
  const b = (corpo ?? {}) as Record<string, unknown>;
  const telefone = typeof b.telefone === "string" ? b.telefone.replace(/\D/g, "") : "";
  const threadId = typeof b.threadId === "string" ? b.threadId.trim() : "";
  const motivo = typeof b.motivo === "string" ? b.motivo.replace(/\s+/g, " ").trim().slice(0, 500) : "";
  if (telefone.length < 10) return { ok: false, error: "Telefone inválido." };
  if (!threadId) return { ok: false, error: "Faltou a conversa." };
  if (!motivo) return { ok: false, error: "Faltou o motivo." };
  const nome = typeof b.nome === "string" ? b.nome.trim().slice(0, 120) : "";
  const r = typeof b.reserva === "string" ? b.reserva.trim().toUpperCase() : "";
  const reserva = /^MP-?[A-Z0-9]{6}$/.test(r) ? `MP-${r.slice(-6)}` : /^\d{6}-\d{3,5}$/.test(r) ? r : null;
  const e = typeof b.email === "string" ? b.email.trim().toLowerCase() : "";
  const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.length <= 200 ? e : null;
  return {
    ok: true,
    pedido: { telefone, nome: nome === "cliente" ? "" : nome, motivo, reserva, email, threadId },
  };
}
