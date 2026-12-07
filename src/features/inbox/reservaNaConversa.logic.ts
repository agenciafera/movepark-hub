import type { ClienteAchado, ReservaDaConversa, VinculoDaConversa } from "./api";

/**
 * Qual reserva do Hub a conversa destaca: a do chamado; senão a que tem chamado aberto; senão
 * nenhuma. A lista já vem da entrada mais nova para a mais velha.
 */
export function reservaEmFoco(reservas: ReservaDaConversa[], codigoDoChamado: string | null): string | null {
  const doChamado = codigoDoChamado?.trim().toUpperCase();
  if (doChamado) return doChamado;
  return reservas.find((r) => r.tipo === "hub" && r.open_tickets > 0)?.code ?? null;
}

/** A do chamado primeiro, o resto na ordem que veio. */
export function ordenarReservas(reservas: ReservaDaConversa[], foco: string | null): ReservaDaConversa[] {
  if (!foco) return reservas;
  return [...reservas].sort((a, b) => Number(b.code === foco) - Number(a.code === foco));
}

/** Onde a reserva abre no Manager. A do site é pelo id: o número do pedido se repete. */
export function linkDaReserva(r: Pick<ReservaDaConversa, "tipo" | "id" | "code">): string {
  return r.tipo === "site" ? `/manager/bookings/site/${r.id}` : `/manager/bookings/${r.code}`;
}

/** Por que a reserva está na conversa, em poucas palavras. */
export function origemDaReserva(r: Pick<ReservaDaConversa, "por_telefone" | "por_email" | "por_vinculo">): string {
  if (r.por_vinculo) return "vinculada";
  if (r.por_telefone) return "mesmo telefone";
  if (r.por_email) return "pelo e-mail";
  return "";
}

export const ORIGEM_DO_VINCULO: Record<VinculoDaConversa["source"], string> = {
  auto: "o cliente escreveu",
  mia: "informado à Mia",
  equipe: "vinculado pela equipe",
};

/** O que o vínculo mostra: o e-mail, o telefone formatado ou o código da reserva. */
export function rotuloDoVinculo(v: VinculoDaConversa): string {
  if (v.kind === "email") return v.value;
  if (v.kind === "telefone") return formatarTelefone(v.value);
  return `Reserva ${v.code ?? v.value}`;
}

export function formatarTelefone(t: string | null | undefined): string {
  const d = (t ?? "").replace(/\D/g, "").slice(-11);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t ?? "";
}

/** Nome, e-mail e telefone do cliente, da reserva mais recente que tiver cada um. */
export function fichaDoCliente(reservas: ReservaDaConversa[]) {
  const primeiro = (k: "customer_name" | "customer_email" | "customer_phone") =>
    reservas.find((r) => r[k]?.trim())?.[k]?.trim() ?? null;
  return { nome: primeiro("customer_name"), email: primeiro("customer_email"), telefone: primeiro("customer_phone") };
}

/** Ligar um cliente achado na busca: pelo e-mail, que pega todas as reservas dele; sem e-mail, pelo telefone. */
export function vinculoDoCliente(c: ClienteAchado): { tipo: "email" | "telefone"; valor: string } | null {
  if (c.email?.trim()) return { tipo: "email", valor: c.email.trim().toLowerCase() };
  if ((c.telefone ?? "").replace(/\D/g, "").length >= 10) return { tipo: "telefone", valor: c.telefone! };
  return null;
}

/** Ligar uma reserva só: a do Hub pelo código, a do site pelo id. */
export function vinculoDaReserva(r: Pick<ReservaDaConversa, "tipo" | "id" | "code">) {
  return { tipo: "reserva" as const, valor: r.tipo === "site" ? r.id : r.code };
}

export type EntradaDasAcoes = {
  status: string;
  checkInAt: string;
  hubAdmin: boolean;
  podeAlterar: boolean;
  podeCancelar: boolean;
  temUpgrade: boolean;
  temEstornavel: boolean;
  protecaoDeVoo: boolean;
  voucher: boolean;
  agora?: Date;
};

/**
 * As ações que a conversa oferece, pelas mesmas regras da tela da reserva
 * (`BookingDetailView`). O servidor revalida tudo; isto só evita oferecer o que vai ser recusado.
 */
export function acoesDaReserva(e: EntradaDasAcoes) {
  const antesDaEntrada = new Date(e.checkInAt).getTime() > (e.agora ?? new Date()).getTime();
  const alteravel = e.podeAlterar && e.status === "confirmed" && antesDaEntrada;
  return {
    alterarDatas: alteravel,
    upgrade: alteravel && e.temUpgrade,
    cancelar: e.podeCancelar && (e.status === "pending" || e.status === "confirmed"),
    // Estorno sem cancelar é só da equipe Movepark (Edge refund-payment), como na reserva.
    estornar: e.hubAdmin && e.temEstornavel,
    protecaoDeVoo: e.protecaoDeVoo && (e.status === "confirmed" || e.status === "checked_in"),
    voucher: e.voucher,
  };
}
