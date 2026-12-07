import type { ReservaDaConversa } from "./api";

/**
 * Qual reserva a conversa mostra primeiro: a do chamado; senão a que tem chamado aberto;
 * senão a mais recente. A lista já vem da mais nova para a mais velha.
 */
export function reservaEmFoco(reservas: ReservaDaConversa[], codigoDoChamado: string | null): string | null {
  const doChamado = codigoDoChamado?.trim().toUpperCase();
  if (doChamado) return doChamado;
  return (reservas.find((r) => r.open_tickets > 0) ?? reservas[0])?.code ?? null;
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
