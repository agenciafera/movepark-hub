// Lógica pura de reconcile-gateway-fees (testável sem rede): a janela da varredura.

import { partnerReleaseAt, totalGatewayFeeCents } from "../_shared/payments/fees.ts";
import type { GatewayPayable } from "../_shared/payments/types.ts";

/** Cada item do lote é uma chamada ao gateway, e `/payables` tem rate limit. */
export const BATCH_LIMIT = 25;

/** O recebível não nasce junto com o `charge.paid`; consultar antes disso volta vazio. */
const ATRASO_MINUTOS = 10;

/**
 * Cobrança que nunca gerou recebível (caso raro, mas existe) seria reconsultada para sempre, já
 * que o filtro é `gateway_fee_cents is null`. O fundo da janela encerra a tentativa.
 */
const FUNDO_DIAS = 90;

/** Janela de `paid_at` que a varredura considera. */
export function feeWindowIso(nowMs: number): { since: string; until: string } {
  return {
    since: new Date(nowMs - FUNDO_DIAS * 24 * 60 * 60_000).toISOString(),
    until: new Date(nowMs - ATRASO_MINUTOS * 60_000).toISOString(),
  };
}

/**
 * Recuo entre tentativas. O filtro original ignorava `gateway_fee_synced_at`, e as mesmas cobranças
 * sem recebível eram reconsultadas a cada volta do cron (30 min), enquanto as demais nunca entravam
 * no lote (varredura de 15/09/2026: 190 execuções, uns 4.750 GET /payables inúteis).
 */
const RECUO_HORAS = 6;

/** Só entra no lote quem nunca foi tentado ou foi tentado antes deste instante. */
export function feeRetryCutoffIso(nowMs: number): string {
  return new Date(nowMs - RECUO_HORAS * 60 * 60_000).toISOString();
}

// ── Releitura depois da antecipação (E0.3.14) ───────────────────────────────

/** A antecipação de 30 dias acontece um dia útil antes da 1ª parcela (~D+29); 31 dias dá folga. */
export function rereadCutoffIso(nowMs: number): string {
  return new Date(nowMs - 31 * 24 * 60 * 60_000).toISOString();
}

/**
 * Crédito que a releitura lança (regra de 13/11/2026): toda taxa de antecipação da Movepark que
 * caiu no estacionamento e a compensação enviada no split não cobriu.
 */
export function anticipationShortfallCents(a: {
  payer: "movepark" | "partner";
  partnerFeeCents: number;
  compCents: number | null;
}): number {
  if (a.payer !== "movepark") return 0;
  return Math.max(0, Math.floor(a.partnerFeeCents) - Math.max(0, Math.floor(a.compCents ?? 0)));
}

/**
 * A releitura só fecha (grava a taxa real e `anticipation_reread_at`) com resposta boa e com
 * recebível. Erro da Pagar.me ou lista vazia ficam no rastro e a próxima volta do cron tenta de
 * novo: fechar com zero escondia a antecipação e o crédito do parceiro (MP-573C3E, 19/11/2026).
 */
export function rereadUsable(result: { httpStatus: number | null | undefined; payables: unknown[] }): boolean {
  const status = result.httpStatus ?? 0;
  return status >= 200 && status < 400 && result.payables.length > 0;
}

/**
 * O que a releitura grava na cobrança. Inclui `partner_release_at` (11/12/2026): a antecipação traz
 * todas as parcelas do parceiro para ~D+29, e sem regravar a data a conta do parceiro seguia presa
 * à última parcela original. No repasse de 10/12/2026 isso segurou R$ 1.296,20 da Pare Seguro (sete
 * vendas em 2x e 3x já antecipadas em 07/12) até janeiro e fevereiro, e o mesmo nas outras três
 * empresas com antecipação ligada. Sem recebível do parceiro, a data fica como está.
 */
export function rereadUpdate(a: {
  payables: GatewayPayable[];
  partnerRecipientId: string | null | undefined;
  anticipation: { partnerCents: number; moveparkCents: number };
  creditBeforeCents: number | null;
  shortfallCents: number;
  nowIso: string;
}): Record<string, unknown> {
  const fee = totalGatewayFeeCents(a.payables);
  const release = partnerReleaseAt(a.payables, a.partnerRecipientId);
  return {
    ...(fee == null ? {} : { gateway_fee_cents: fee }),
    ...(release == null ? {} : { partner_release_at: release }),
    anticipation_fee_partner_cents: a.anticipation.partnerCents,
    anticipation_fee_movepark_cents: a.anticipation.moveparkCents,
    // Soma à parte que não coube no split na cobrança; a trava de reread_at impede somar duas vezes.
    anticipation_credit_cents: (a.creditBeforeCents ?? 0) + a.shortfallCents,
    anticipation_reread_at: a.nowIso,
  };
}
