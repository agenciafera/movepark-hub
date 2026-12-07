// Lógica pura da Edge support-handoff (07/12/2026). Testável com `deno test`.

export type PedidoDeAtendimento = {
  telefone: string;
  nome: string;
  motivo: string;
  reserva: string | null;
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
  return {
    ok: true,
    pedido: { telefone, nome: nome === "cliente" ? "" : nome, motivo, reserva: /^MP-[A-Z0-9]{4,12}$/.test(r) ? r : null, threadId },
  };
}
