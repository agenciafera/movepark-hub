import { buildMoneyBreakdown } from "@/features/bookings/bookingMoney.logic";
import { attendanceLabel, wlPaymentMethodLabel } from "@/features/wl-bookings/wlBooking.logic";
import { FARE_BENEFIT_LABELS, FARE_TIER_LABEL, type FareTier } from "@/lib/fares";
import { formatDateTime } from "@/lib/format";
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

export type ResumoDaReserva = {
  /** Plano do Hub (Básica, Flex, Superflex). A reserva do site não tem plano. */
  plano: string | null;
  /** O que foi vendido, linha a linha, com desconto e juros. */
  linhas: { rotulo: string; valor: number }[];
  total: number | null;
  pago: number | null;
  /** Só quando houve estorno. */
  estornado: number | null;
  forma: string | null;
  /** O prazo do cancelamento grátis, enquanto a reserva ainda pode ser cancelada. */
  cancelamento: { texto: string; tom: "ok" | "aviso" } | null;
  beneficios: { rotulo: string; tem: boolean }[];
  fatos: { rotulo: string; valor: string }[];
};

const ATIVA = ["pending", "confirmed"];
const SITE_SEM_PAGAMENTO = ["pending", "expired"];

function formaDoPagamento(r: ReservaDaConversa): string | null {
  const d = r.detalhes;
  if (!d?.forma) return null;
  if (r.tipo === "site") return wlPaymentMethodLabel(d.forma);
  if (d.forma === "pix") return "PIX";
  if (d.forma === "card") return d.parcelas && d.parcelas > 1 ? `Cartão em ${d.parcelas}x` : "Cartão à vista";
  return d.forma;
}

/**
 * Tudo que ajuda o atendente a decidir, numa reserva da conversa: quanto custou e quanto foi pago,
 * o plano e o que ele dá, até quando cancela grátis, o carro e se já entrou no pátio. As linhas
 * de dinheiro do Hub saem da mesma conta da tela da reserva (`buildMoneyBreakdown`).
 */
export function resumoDaReserva(r: ReservaDaConversa, agora = new Date()): ResumoDaReserva {
  const d = r.detalhes ?? {};
  const total = d.total ?? null;
  // O site grava o total em paid_total_cents mesmo sem pagamento (16/12/2026: 351 de 353 pendentes
  // e todos os expirados). Pedido do site não pago não tem valor pago.
  const pago = r.tipo === "site" && SITE_SEM_PAGAMENTO.includes(r.status) ? null : (d.pago ?? null);
  const linhas: ResumoDaReserva["linhas"] = [];

  if (r.tipo === "hub" && total != null) {
    for (const l of buildMoneyBreakdown(d.price_breakdown ?? null, total, null).customer.lines) {
      linhas.push({ rotulo: l.label, valor: l.cents / 100 });
    }
    const juros = Math.round(((d.cobrado_na_compra ?? 0) - total) * 100) / 100;
    if (juros > 0) linhas.push({ rotulo: "Juros do parcelamento", valor: juros });
  }
  if (r.tipo === "site") {
    let soma = 0;
    for (const it of d.itens ?? []) {
      const valor = it.unit_price * it.quantity;
      soma += valor;
      const nome = it.product_name ?? it.product_slug ?? "Item";
      linhas.push({ rotulo: it.quantity > 1 ? `${nome} × ${it.quantity}` : nome, valor });
    }
    const diferenca = Math.round(((pago ?? total ?? soma) - soma) * 100) / 100;
    if (linhas.length && diferenca !== 0) {
      linhas.push({ rotulo: diferenca < 0 ? "Desconto no site" : "Acréscimo no site", valor: diferenca });
    }
  }

  let cancelamento: ResumoDaReserva["cancelamento"] = null;
  if (r.tipo === "hub" && ATIVA.includes(r.status)) {
    if (d.cancelar_ate) {
      cancelamento =
        new Date(d.cancelar_ate).getTime() > agora.getTime()
          ? { texto: `Cancela grátis até ${formatDateTime(d.cancelar_ate)}`, tom: "ok" }
          : { texto: `O cancelamento grátis acabou em ${formatDateTime(d.cancelar_ate)}`, tom: "aviso" };
    } else if (d.beneficios) {
      cancelamento = { texto: "O plano não tem cancelamento grátis", tom: "aviso" };
    }
  }

  const beneficios =
    r.tipo === "hub" && d.beneficios
      ? FARE_BENEFIT_LABELS.filter((b) => b.key !== "email_confirmation").map((b) => ({
          rotulo: b.label,
          tem: d.beneficios?.[b.key] === true,
        }))
      : [];

  const fatos: ResumoDaReserva["fatos"] = [];
  const fato = (rotulo: string, valor: string | null | undefined) => {
    if (valor) fatos.push({ rotulo, valor });
  };
  fato("Placa", d.placa);
  fato("Veículo", d.veiculo);
  fato("Passageiros", d.passageiros ? String(d.passageiros) : null);
  fato("PCD", d.pcd ? "Sim" : null);
  fato("Voo", d.voo);
  if (r.tipo === "hub") {
    fato("Entrada", d.entrou_em ? formatDateTime(d.entrou_em) : ATIVA.includes(r.status) ? "Ainda não entrou" : null);
    fato("Saída", d.saiu_em ? formatDateTime(d.saiu_em) : null);
    fato("Proteção de voo", d.protecao_usada ? `Usada ${d.protecao_usada === 1 ? "1 vez" : `${d.protecao_usada} vezes`}` : null);
  } else {
    fato("Presença", d.presenca ? attendanceLabel(d.presenca) : null);
  }

  return {
    plano: r.tipo === "hub" && r.fare_tier ? (FARE_TIER_LABEL[r.fare_tier as FareTier] ?? r.fare_tier) : null,
    linhas,
    total,
    pago,
    estornado: d.estornado && d.estornado > 0 ? d.estornado : null,
    forma: formaDoPagamento(r),
    cancelamento,
    beneficios,
    fatos,
  };
}
