// Edge Function: /pagarme-webhook
// Recebe os webhooks do Pagar.me (E0.1.2/.4) e reflete o status no payment + booking.
// Autenticação: Basic auth configurado no painel do Pagar.me (secret PAGARME_WEBHOOK_BASIC_AUTH,
// formato "user:pass"), comparado em tempo constante e EXIGIDO em produção (chave não `sk_test_`).
// Idempotência por id do evento (tabela payment_webhook_event).
// verify_jwt = false (o Pagar.me não envia JWT do Supabase).
// No `pago`: confirma a reserva, pré-gera o voucher e manda o `purchase` ao GA4 (service role, pós-resposta).
//
// POST /functions/v1/pagarme-webhook
// Authorization: Basic <base64(user:pass)>
// { id, type: "order.paid" | "charge.paid" | "charge.refunded" | ..., data: { ...order/charge } }

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getGateway } from "../_shared/payments/index.ts";
import { mapRecipientStatus } from "../_shared/payments/pagarme.ts";
import { chargebackAbsorbedByMaster, executeRefund, partnerRecipientMissing, persistPartnerBalance } from "../_shared/payments/refund.ts";
import { loadGatewaySettings } from "../_shared/payments/settings.ts";
import { nextTransferRowStatus } from "../_shared/payments/transfer.ts";
import { withdrawalPatch } from "../_shared/payments/withdrawal.ts";
import { buildTransferResult } from "../_shared/payments/pagarme.ts";
import {
  issueKycLinkAndNotify,
  PROVIDER_STATUS_AWAITING_KYC,
} from "../_shared/kyc-link.ts";
import { generateAndStoreVoucher } from "../_shared/voucher/pdf.ts";
import { notifyBookingConfirmed, sendBookingConfirmationEmail } from "../_shared/booking-confirmation.ts";
import { sendPurchase } from "../_shared/ga4.ts";
import { ensureAccessCode } from "../_shared/integrations/dispatch.ts";
import { countOtherLiveBookingPayments, refundShouldCancelBooking } from "../_shared/refund.ts";
import {
  cardEventAction,
  decidePaymentStatus,
  isProductionKey,
  type MatchedPayment,
  orphanNeedsAlert,
  parseCardEvent,
  parseRecipientEvent,
  parseTransferEvent,
  parseWebhookEvent,
  refundedAmountFromPartial,
  resolvePayment,
  transferStatusToWithdrawalStatus,
  verifyBasicAuth,
  webhookIntentFromType,
} from "./logic.ts";
import { siteUrl } from "../_shared/site.ts";
import { logGatewayEvent } from "../_shared/payments/trail.ts";
import { alertIfDuplicatePayment } from "../_shared/payments/duplicate.ts";
import { chargebackDebtCents } from "../_shared/payments/commission.ts";
import { normalizeBrand } from "../_shared/payments/card-brand.ts";
import { notifyDatesChanged } from "../_shared/payments/date-change.ts";
import { alertOrphanCharge, attachUnconfirmedPayment } from "./orphan.ts";


/** Em produção o webhook exige Basic auth; em staging (chave `sk_test_`) é opcional. */
function isProduction(): boolean {
  return isProductionKey(Deno.env.get("PAGARME_SECRET_KEY"));
}

/** Agenda uma tarefa pós-resposta (não bloqueia o 2xx); cai pra await se indisponível. */
async function runAfterResponse(task: Promise<unknown>): Promise<void> {
  // @ts-ignore - EdgeRuntime existe no runtime do Supabase
  const waitUntil = typeof EdgeRuntime !== "undefined" ? EdgeRuntime?.waitUntil : undefined;
  if (typeof waitUntil === "function") waitUntil(task);
  else await task;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// Marca o evento como processado com sucesso. Idempotência resiliente: numa reentrega, só o que
// COMPLETOU é pulado; um evento cujo processamento não chegou ao fim (crash/timeout) é reprocessado.
// deno-lint-ignore no-explicit-any
async function markProcessed(admin: any, eventId: string): Promise<void> {
  await admin
    .from("payment_webhook_event")
    .update({ processed_at: new Date().toISOString() })
    .eq("id", eventId);
}

// Upgrade de plano aplicado entra no histórico da reserva (26/11/2026). Antes não entrava, e a
// equipe não via quando a reserva tinha virado Flex. Best-effort: não derruba o webhook.
// deno-lint-ignore no-explicit-any
async function logFareUpgrade(admin: any, bookingId: string, tier: string, up: { delta?: number }): Promise<void> {
  const { error } = await admin.rpc("log_booking_modification", {
    p_booking_id: bookingId,
    p_type: "fare_upgrade",
    p_actor_role: "system",
    p_changes: { to: { fare_tier: tier } },
    p_amount_delta_cents: up.delta == null ? null : Math.round(Number(up.delta) * 100),
    p_reason: null,
  });
  if (error) console.error("[pagarme-webhook] log do upgrade falhou:", error.message);
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // Auth básica: exigida em produção (fail-closed), opcional em staging.
  if (
    !verifyBasicAuth(
      req.headers.get("Authorization"),
      Deno.env.get("PAGARME_WEBHOOK_BASIC_AUTH"),
      isProduction(),
    )
  ) {
    return json({ error: "Não autorizado" }, 401);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }

  const ev = parseWebhookEvent(body);
  if (!ev.eventId) return json({ error: "Evento sem id" }, 400);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  // Idempotência resiliente: registra o evento. Se já existe (23505) E já foi processado com
  // sucesso (`processed_at`), ignora; se a tentativa anterior NÃO completou (crash/timeout →
  // processed_at nulo), reprocessa — todas as ações abaixo são idempotentes.
  const { error: dupErr } = await admin
    .from("payment_webhook_event")
    .insert({ id: ev.eventId, provider: "pagarme", type: ev.type });
  if (dupErr) {
    if (dupErr.code === "23505") {
      const { data: prev } = await admin
        .from("payment_webhook_event")
        .select("processed_at")
        .eq("id", ev.eventId)
        .maybeSingle();
      if (prev?.processed_at) return json({ ok: true, duplicate: true });
      // tentativa anterior não completou → segue e reprocessa
    } else {
      return json({ error: dupErr.message }, 500);
    }
  }

  // Evento de recebedor (status/KYC mudou no gateway): reflete em payout_recipient (E2.8
  // manutenção). Mantém o status "self-healing" sem depender do botão Sincronizar.
  if (ev.type.startsWith("recipient.")) {
    const rc = parseRecipientEvent(body);
    if (!rc.recipientId) {
      await markProcessed(admin, ev.eventId);
      return json({ ok: true, matched: false });
    }
    const { data: rec } = await admin
      .from("payout_recipient")
      .select("id, company_id, provider, external_recipient_id, kyc_url, kyc_url_expires_at")
      .eq("provider", "pagarme")
      .eq("external_recipient_id", rc.recipientId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!rec) {
      console.warn("[pagarme-webhook] recipient sem recebedor casado:", rc.recipientId);
      await markProcessed(admin, ev.eventId);
      return json({ ok: true, matched: false });
    }
    const status = mapRecipientStatus(rc.rawStatus);

    // Aprovado ou recusado: o link vigente perdeu a função. Limpar evita o banner mostrar
    // contador zerado para quem já passou.
    const terminal = status === "active" || status === "refused";
    await admin
      .from("payout_recipient")
      .update({
        status,
        last_provider_status: rc.rawStatus,
        ...(terminal ? { kyc_url: null, kyc_url_expires_at: null } : {}),
      })
      .eq("id", rec.id);

    await runAfterResponse(
      (async () => {
        await admin.from("payout_recipient_event").insert({
          payout_recipient_id: rec.id,
          kind: "webhook",
          http_status: null,
          request: null,
          response: body as Record<string, unknown>,
        });
        // O gateway acabou de pedir a prova de vida. É AQUI que o link passa a existir: no
        // create o recebedor ainda está em `registration` e não há link nenhum para emitir.
        // Sem isto o parceiro nunca é avisado e só descobre a pendência se voltar ao painel.
        if (rc.rawStatus?.toLowerCase() === PROVIDER_STATUS_AWAITING_KYC) {
          try {
            await issueKycLinkAndNotify(admin, rec);
          } catch (e) {
            console.error("[pagarme-webhook] falha ao emitir link de KYC", rec.id, e);
          }
        }
      })(),
    );
    await markProcessed(admin, ev.eventId);
    return json({ ok: true, status });
  }

  // Evento de cartão salvo (card.*). Sem isso o `card.deleted` passava batido: o cartão morre no
  // gateway e o `payment_method` fica no nosso banco, então o cliente escolhe no checkout um cartão
  // que a cobrança vai recusar. `card.created` não interessa (o cartão salvo nasce em
  // `create-card-charge`, com o id lido da resposta da própria cobrança).
  if (ev.type.startsWith("card.")) {
    const card = parseCardEvent(body);
    const action = cardEventAction(ev.type);
    if (!card.cardId || action === "ignore") {
      await markProcessed(admin, ev.eventId);
      return json({ ok: true, card: action });
    }

    const patch =
      action === "delete"
        ? { deleted_at: new Date().toISOString() }
        : {
            // Só sobrescreve o que veio no payload: campo ausente não apaga o que já temos.
            ...(card.brand ? { brand: normalizeBrand(card.brand) } : {}),
            ...(card.last4 ? { last4: card.last4 } : {}),
            ...(card.holderName ? { holder_name: card.holderName } : {}),
            ...(card.expMonth ? { expiry_month: card.expMonth } : {}),
            ...(card.expYear ? { expiry_year: card.expYear } : {}),
          };
    const { error: cardErr } = await admin
      .from("payment_method")
      .update(patch)
      .eq("provider", "pagarme")
      .eq("provider_token", card.cardId)
      .is("deleted_at", null);
    if (cardErr) {
      console.error("[pagarme-webhook] card.* falhou:", action, cardErr.message);
      return json({ ok: false, error: "card_write_failed" }, 500);
    }
    await markProcessed(admin, ev.eventId);
    return json({ ok: true, card: action });
  }

  // Evento de transferência (saque do recebedor → banco do parceiro): registra em
  // payout_withdrawal (E0.3.3). Idempotente por (provider, external_transfer_id).
  if (ev.type.startsWith("transfer.")) {
    const tr = parseTransferEvent(body);
    if (!tr.transferId || !tr.recipientId) {
      await markProcessed(admin, ev.eventId);
      return json({ ok: true, matched: false });
    }

    const wStatus = transferStatusToWithdrawalStatus(tr.rawStatus ?? ev.type.split(".")[1]);

    // REPASSE primeiro. `POST /transfers` faz saque e repasse, e os dois chegam como `transfer.*`.
    // Olhar o saque antes faria todo repasse nosso virar linha falsa de saque na tela do parceiro,
    // inflando o "já transferido" com dinheiro que ele ainda não tirou. Casa pelo id do gateway e,
    // se o evento chegar antes de a Edge gravá-lo, pelo `metadata.payout_transfer_id`.
    const repasseCols = "id, status, external_transfer_id";
    let repasse: { id: string; status: string; external_transfer_id: string | null } | null = null;
    {
      const { data } = await admin
        .from("payout_transfer")
        .select(repasseCols)
        .eq("provider", "pagarme")
        .eq("external_transfer_id", tr.transferId)
        .is("deleted_at", null)
        .maybeSingle();
      repasse = data ?? null;
    }
    if (!repasse && tr.payoutTransferId) {
      const { data } = await admin
        .from("payout_transfer")
        .select(repasseCols)
        .eq("id", tr.payoutTransferId)
        .is("deleted_at", null)
        .maybeSingle();
      repasse = data ?? null;
    }
    if (repasse) {
      // Mesma regra da Edge e da conciliação: terminal não muda, `created` não rebaixa processing.
      const next = nextTransferRowStatus(repasse.status, tr.rawStatus ?? ev.type.split(".")[1]);
      const patch: Record<string, unknown> = { raw: body };
      if (!repasse.external_transfer_id) patch.external_transfer_id = tr.transferId;
      if (next) {
        patch.status = next;
        if (next === "paid") patch.paid_at = new Date().toISOString();
        if (next === "failed" || next === "canceled") patch.failed_reason = `gateway: ${tr.rawStatus ?? ev.type}`;
      }
      const { error: trErr } = await admin
        .from("payout_transfer")
        .update(patch)
        .eq("id", repasse.id);
      if (trErr) return json({ error: trErr.message }, 500);
      await markProcessed(admin, ev.eventId);
      return json({ ok: true, payout_transfer: next ?? repasse.status });
    }

    const { data: rec } = await admin
      .from("payout_recipient")
      .select("company_id")
      .eq("provider", "pagarme")
      .eq("external_recipient_id", tr.recipientId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!rec) {
      console.warn("[pagarme-webhook] transfer sem recebedor casado:", tr.recipientId);
      await markProcessed(admin, ev.eventId);
      return json({ ok: true, matched: false });
    }

    let feeCents = tr.feeCents;
    if (feeCents == null) {
      const { data: feeSetting } = await admin
        .from("app_setting")
        .select("value")
        .eq("key", "payout_withdrawal_fee_cents")
        .maybeSingle();
      feeCents = Number(feeSetting?.value ?? 0) || 0;
    }

    const nowIso = new Date().toISOString();
    // E0.3.10: previsão de queda, data em que caiu e motivo de falha vêm do próprio evento.
    const datas = withdrawalPatch({
      result: buildTransferResult(200, (body as { data?: unknown })?.data ?? {}),
      nowIso,
    }) ?? {};
    const row: Record<string, unknown> = {
      ...datas,
      company_id: rec.company_id,
      provider: "pagarme",
      external_transfer_id: tr.transferId,
      external_recipient_id: tr.recipientId,
      amount_cents: tr.amountCents ?? 0,
      fee_cents: feeCents,
      status: wStatus,
      raw: body,
    };
    if (wStatus === "created") row.requested_at = nowIso;
    if (wStatus === "paid" && !row.paid_at) row.paid_at = nowIso;

    const { error: wErr } = await admin
      .from("payout_withdrawal")
      .upsert(row, { onConflict: "provider,external_transfer_id" });
    if (wErr) return json({ error: wErr.message }, 500);
    await markProcessed(admin, ev.eventId);
    return json({ ok: true, withdrawal: wStatus });
  }

  // Localiza o payment SÓ por identificador único da cobrança (ordem, depois charge). Nunca pelo
  // "mais recente do booking": uma reserva pode ter várias cobranças e o chute aplicaria no errado.
  // Ver resolvePayment e 86ajnet8w.
  const paymentCols =
    "id, booking_id, kind, fare_target_tier, date_change_check_in_at, date_change_check_out_at, date_change_quote, amount, method, status, paid_at, refund_keeps_booking";
  const findBy = async (col: string, val: string) => {
    const { data } = await admin
      .from("payment")
      .select(paymentCols)
      .eq("provider", "pagarme")
      .eq(col, val)
      .maybeSingle();
    return (data as MatchedPayment | null) ?? null;
  };
  // Sem match por id: pode ser a cobrança de uma tentativa que ficou sem resposta do gateway (5xx em
  // 25/11/2026, MP-F00991). A Edge de cobrança deixou o pagamento sem ids; ela entra nele aqui.
  const payment = (await resolvePayment(ev, {
    byOrderId: (orderId) => findBy("provider_payment_id", orderId),
    byChargeId: (chargeId) => findBy("provider_charge_id", chargeId),
  })) ?? (await attachUnconfirmedPayment(admin, ev, paymentCols));
  if (!payment) {
    // Ack mesmo sem casar (evita reentrega infinita). Cobrança PAGA sem pagamento no Hub é dinheiro
    // de cliente sem reserva: até 26/11/2026 ficava só nesta linha de log e ninguém via.
    console.warn("[pagarme-webhook] payment não encontrado:", ev.orderId, ev.chargeId);
    if (orphanNeedsAlert(webhookIntentFromType(ev.type))) await alertOrphanCharge(admin, ev);
    await markProcessed(admin, ev.eventId);
    return json({ ok: true, matched: false });
  }

  // Rastro do gateway (E0.3.9): todo webhook que casou com um pagamento fica visível no Manager.
  await logGatewayEvent(admin, {
    paymentId: payment.id,
    bookingId: payment.booking_id ?? null,
    kind: `webhook:${ev.type}`,
    httpStatus: null,
    request: null,
    response: body,
  });

  // Decide a ação pelo TIPO do evento (não pelo data.status — PIX manda `charge.refunded` com
  // data.status "paid", o refund fica em last_transaction). Sem intent reconhecida, cai no
  // mapeamento genérico por status.
  const intent = webhookIntentFromType(ev.type);

  // Estorno PARCIAL (troca de datas mais barata, estorno avulso, painel da Pagar.me): registra o
  // total devolvido no payment, NÃO cancela nem muda o status pago. O valor é o `canceled_amount`
  // da cobrança, nunca o `amount` (ver `refundedAmountFromPartial`).
  if (intent === "partial_refund") {
    const rawData = ((body as Record<string, unknown>).data ?? {}) as Record<string, unknown>;
    const { data: pay } = await admin
      .from("payment")
      .select("refunded_at, refunded_amount")
      .eq("id", payment.id)
      .maybeSingle();
    const estornado = refundedAmountFromPartial(rawData, pay?.refunded_amount);
    await admin
      .from("payment")
      .update({
        refunded_at: pay?.refunded_at ?? new Date().toISOString(),
        ...(estornado == null ? {} : { refunded_amount: estornado }),
      })
      .eq("id", payment.id);
    await markProcessed(admin, ev.eventId);
    return json({ ok: true, partial_refund: true });
  }

  // A decisão de status (inclusive a guarda contra rebaixamento) vive em `decidePaymentStatus`,
  // pura e testável em `logic.ts`.
  const decision = decidePaymentStatus({
    intent,
    currentStatus: payment.status,
    paidAt: payment.paid_at,
    rawStatus: ev.rawStatus,
    eventType: ev.type,
  });
  if (decision.action === "noop") {
    await markProcessed(admin, ev.eventId);
    return json({ ok: true, noop: true, reason: decision.reason });
  }
  const status = decision.chargeStatus;
  const paymentStatus = decision.paymentStatus;

  // Escrita ATÔMICA e monotônica via RPC (trava de linha + regra de precedência): nunca rebaixa um
  // pagamento já terminal. A guarda em memória (decidePaymentStatus) reduz a janela mas não fecha a
  // corrida entre charge.pending e charge.paid, que é de concorrência. paid_at é preservado dentro
  // da RPC (coalesce). Ver 86ajmwb4u.
  // Diferença de datas que não vai ser paga (cartão recusado depois da análise, PIX vencido no
  // gateway): solta a vaga nova AGORA, antes de gravar o status, porque a liberação só age em cobrança
  // pendente e o cron só olha pendente. Sem isto o cartão recusado deixava a vaga presa (17/11/2026).
  if (payment.kind === "date_change" && payment.status === "pending" && (paymentStatus === "failed" || paymentStatus === "cancelled")) {
    const { error: holdErr } = await admin.rpc("expire_paid_date_change_hold", { p_payment_id: payment.id });
    if (holdErr) console.error("[pagarme-webhook] expire_paid_date_change_hold falhou:", holdErr.message);
  }

  const { data: applyRows, error: applyErr } = await admin.rpc("apply_payment_webhook_status", {
    p_payment_id: payment.id,
    p_new_status: paymentStatus,
    p_set_paid_at: status === "paid",
  });
  if (applyErr) {
    console.error("[pagarme-webhook] apply_payment_webhook_status falhou:", applyErr.message);
    return json({ ok: false, error: "status_write_failed" }, 500);
  }
  const applyRow = Array.isArray(applyRows) ? applyRows[0] : applyRows;
  if (!applyRow?.applied) {
    // Transição rebaixaria um pagamento terminal (evento fora de ordem): não escreve nem dispara os
    // efeitos abaixo. Ack pra não reentregar.
    await markProcessed(admin, ev.eventId);
    return json({ ok: true, noop: true, reason: "status_not_downgraded", effective: applyRow?.effective_status ?? null });
  }

  // Upgrade de Tarifa pago (E2.8-d): promove a Tarifa da reserva, sem confirmar/voucher.
  if (status === "paid" && payment.kind === "fare_upgrade" && payment.fare_target_tier) {
    const { data: up, error: upErr } = await admin.rpc("apply_fare_upgrade", {
      p_booking_id: payment.booking_id,
      p_target_tier: payment.fare_target_tier,
    });
    if (upErr) console.error("[pagarme-webhook] apply_fare_upgrade falhou:", upErr.message);
    else if ((up as { upgraded?: boolean } | null)?.upgraded) {
      await logFareUpgrade(admin, payment.booking_id, payment.fare_target_tier, up as { delta?: number });
    }
    await markProcessed(admin, ev.eventId);
    return json({ ok: true, status: paymentStatus, fare_upgrade: true });
  }

  // Delta de troca de datas pago (E2.8-h): aplica as novas datas (a vaga já foi segurada no hold).
  if (
    status === "paid" &&
    payment.kind === "date_change" &&
    payment.date_change_check_in_at &&
    payment.date_change_check_out_at
  ) {
    // Grava a cotação que o cliente PAGOU (17/11/2026), não um re-preço na hora do webhook: se a
    // tabela mudou entre o QR e o pagamento, vale o que ele viu. Cobrança antiga, sem cotação
    // gravada, re-cota como antes.
    const quoteGravada = (payment.date_change_quote ?? null) as { actor_role?: string } | null;
    const { error: dcErr } = await admin.rpc("apply_paid_date_change", {
      p_booking_id: payment.booking_id,
      p_check_in: payment.date_change_check_in_at,
      p_check_out: payment.date_change_check_out_at,
      p_actor_id: null,
      p_acquire: false,
      // Quem pediu a troca (26/11/2026): a equipe aparece como equipe no histórico.
      p_actor_role: quoteGravada?.actor_role === "staff" ? "staff" : null,
      p_quote: payment.date_change_quote ?? null,
    });
    if (dcErr) console.error("[pagarme-webhook] apply_paid_date_change falhou:", dcErr.message);
    // Troca de reserva Básica pela equipe (26/11/2026): o mesmo PIX pagou o upgrade para o Flex. Vem
    // DEPOIS das datas, porque `apply_paid_date_change` grava o total da cotação (sem o plano) e
    // `apply_fare_upgrade` soma o plano a esse total e refaz a janela de cancelamento pela entrada nova.
    if (!dcErr && payment.fare_target_tier) {
      const { data: up, error: upErr } = await admin.rpc("apply_fare_upgrade", {
        p_booking_id: payment.booking_id,
        p_target_tier: payment.fare_target_tier,
      });
      if (upErr) console.error("[pagarme-webhook] apply_fare_upgrade (troca de datas) falhou:", upErr.message);
      else if ((up as { upgraded?: boolean } | null)?.upgraded) {
        await logFareUpgrade(admin, payment.booking_id, payment.fare_target_tier, up as { delta?: number });
      }
    }
    if (!dcErr) {
      // Aviso das novas datas, com a diferença paga. Best-effort.
      await notifyDatesChanged(admin, payment.booking_id, {
        chargedCents: Math.round(Number(payment.amount ?? 0) * 100),
        method: payment.method === "card" ? "card" : "pix",
      });
    }
    await markProcessed(admin, ev.eventId);
    return json({ ok: true, status: paymentStatus, date_change: true });
  }

  // Pagamento aprovado → confirma a reserva OU estorna se a vaga sumiu (caso 4c, ADR-005). A RPC
  // confirm_or_refund_booking concentra a decisão (reconfirma se há vaga; senão sinaliza estorno) e
  // é idempotente: se já confirmada (ex.: confirmação inline do cartão) retorna 'noop'.
  if (status === "paid") {
    const { data: cr } = await admin.rpc("confirm_or_refund_booking", {
      p_booking_id: payment.booking_id,
      p_payment_id: payment.id,
    });
    const outcome = (cr as { outcome?: string; charge_id?: string } | null)?.outcome;

    // Cobrança em dobro (MP-07DAE9): se a reserva já tinha outro pagamento aprovado, deixa rastro
    // e avisa a equipe. Não estorna sozinho.
    if ((payment.kind ?? "booking") === "booking") {
      await runAfterResponse(alertIfDuplicatePayment(admin, payment.booking_id, payment.id));
    }

    if (outcome === "needs_refund") {
      // Pago sem vaga (confirmação tardia após expirar): estorna automático — nunca captura sem
      // entregar. O evento `charge.refunded` posterior fecha o ciclo no payment.
      const chargeId = (cr as { charge_id?: string }).charge_id;
      await runAfterResponse(
        (async () => {
          try {
            if (chargeId) {
              // E0.3.5: estorno 100% master quando a cobrança foi com split; a perna do parceiro
              // vira dívida no razão.
              const [{ data: row }, settings] = await Promise.all([
                admin
                  .from("payment")
                  .select("amount, split, split_sent_to_gateway, debt_recovered_cents, gateway_fee_cents")
                  .eq("id", payment!.id)
                  .maybeSingle(),
                loadGatewaySettings(admin),
              ]);
              const pagamento = row ?? { split: null, split_sent_to_gateway: null };
              const exec = await executeRefund({
                gateway: getGateway("pagarme"),
                chargeId,
                payment: pagamento,
                moveparkRecipientId: settings.moveparkRecipientId,
                totalCents: Math.round(Number(row?.amount ?? 0) * 100),
                hybridEnabled: settings.refundHybridEnabled,
                partnerRecipientMissing: await partnerRecipientMissing(admin, pagamento),
              });
              await persistPartnerBalance(admin, exec);
              await logGatewayEvent(admin, {
                paymentId: payment!.id,
                bookingId: payment!.booking_id ?? null,
                kind: "refund",
                httpStatus: exec.result.httpStatus,
                request: { amount_cents: Math.round(Number(row?.amount ?? 0) * 100), split: exec.splitSent ?? null, mode: exec.mode, reason: exec.reason },
                response: exec.result.raw,
                note: "pago sem vaga (webhook)",
              });
              if (exec.outcome !== "ok") {
                console.error("[pagarme-webhook] estorno pago-sem-vaga recusado:", exec.result.httpStatus, JSON.stringify(exec.result.raw));
              } else {
                await admin
                  .from("payment")
                  .update({
                    refunded_at: new Date().toISOString(),
                    refund_absorbed_by_master: exec.absorbedByMaster,
                    refund_split: exec.splitSent ?? null,
                    refund_partner_cents: exec.partnerCents,
                    refund_partner_balance_cents: exec.partnerBalanceCents,
...(exec.gatewayFeeCents == null ? {} : { gateway_fee_cents: exec.gatewayFeeCents }),
                  })
                  .eq("id", payment!.id);
              }
            }
          } catch (e) {
            console.error("[pagarme-webhook] falha ao estornar pago-sem-vaga:", payment!.booking_id, e);
          }
        })(),
      );
    } else {
      // confirmed / reconfirmed / noop (já confirmada) → gera voucher + notifica. generateAndStoreVoucher
      // é o gerador ÚNICO do voucher (idempotente por reserva), mesmo quando o cartão confirmou inline.
      // Unidade com integração de cancela (Cloudpark): o código do provedor vem antes, para o voucher
      // e o e-mail já saírem com o QR que abre a cancela (docs/specs/integracoes.md § 5.6).
      const site = siteUrl();
      const accessCodeReady = ensureAccessCode(admin, payment.booking_id);
      await runAfterResponse(
        accessCodeReady.then(() =>
          generateAndStoreVoucher(admin, payment!.booking_id, site).catch((e) =>
            console.error("[pagarme-webhook] falha ao gerar voucher:", payment!.booking_id, e),
          )
        ),
      );

      // Notificação de confirmação por WhatsApp (Tarifa Flex+) — best-effort, pós-resposta.
      await runAfterResponse(
        notifyBookingConfirmed(admin, payment.booking_id).catch((e) =>
          console.error("[pagarme-webhook] falha ao notificar confirmação:", payment!.booking_id, e),
        ),
      );

      // E-mail de confirmação para o cliente — guarda de exatamente-uma-vez no helper, best-effort.
      // Espera a tentativa do código da cancela; se ela não resolveu, o helper retém o e-mail.
      await runAfterResponse(
        accessCodeReady.then(() =>
          sendBookingConfirmationEmail(admin, payment!.booking_id).catch((e) =>
            console.error("[pagarme-webhook] falha ao enviar e-mail de confirmação:", payment!.booking_id, e),
          )
        ),
      );

      // `purchase` do GA4 pelo servidor (Measurement Protocol): cobre quem gerou o PIX, fechou a
      // aba e pagou depois. Mesmo `transaction_id` do navegador, o GA4 deduplica. Best-effort,
      // guarda de exatamente-uma-vez em `booking.ga_purchase_sent_at` (analytics-ecommerce.md §3).
      await runAfterResponse(
        sendPurchase(admin, payment.booking_id).catch((e) =>
          console.error("[pagarme-webhook] falha ao enviar purchase ao GA4:", payment!.booking_id, e),
        ),
      );
    }
  }

  // Estorno TOTAL confirmado pelo gateway (E0.3.2): reflete no payment e — se a reserva ainda não
  // começou (confirmada/pendente) — CANCELA + libera a vaga. Reserva em andamento/concluída
  // (checked_in/completed/no_show) só recebe o estorno no payment (não cancela o histórico).
  if (status === "refunded") {
    const { data: pay } = await admin
      .from("payment")
      .select("amount, refunded_at, refunded_amount, refund_reason, split, split_sent_to_gateway")
      .eq("id", payment.id)
      .maybeSingle();
    const chargeback = intent === "chargeback";
    if (chargeback) {
      // Grave por natureza: dinheiro saiu sem ninguém da Movepark pedir, e a Pagar.me não deixa
      // contestar por API. O razão absorve (devido cai, repasse feito vira `overpaid`); a
      // conversa com o parceiro e com o cliente é de gente.
      console.error(
        `[pagarme-webhook] CHARGEBACK: payment=${payment.id} booking=${payment.booking_id} valor=${pay?.amount}`,
      );
    }
    // Chargeback pela regra de comissão da venda (E0.3.12): a reserva guarda quem arca. `each`
    // (ou reserva antiga) deixa nulo e o razão calcula a perna do parceiro; `movepark` grava 0;
    // `partner` grava o valor cobrado inteiro. O gateway debita o master nos três casos.
    let chargebackDebt: number | null = null;
    if (chargeback && pay && chargebackAbsorbedByMaster(pay)) {
      const { data: bkRule } = await admin
        .from("booking")
        .select("commission_chargeback_bearer, commission_channel")
        .eq("id", payment.booking_id)
        .maybeSingle();
      chargebackDebt = chargebackDebtCents(
        bkRule?.commission_chargeback_bearer,
        Math.round(Number(pay.amount ?? 0) * 100),
        true,
      );
      await logGatewayEvent(admin, {
        paymentId: payment.id,
        bookingId: payment.booking_id,
        kind: "chargeback",
        httpStatus: null,
        note:
          `quem arca pela regra "${bkRule?.commission_channel ?? "hub"}": ${bkRule?.commission_chargeback_bearer ?? "each"}. ` +
          (chargebackDebt == null
            ? "Dívida do parceiro = a perna dele."
            : chargebackDebt === 0
              ? "A Movepark absorve, parceiro sem dívida."
              : `Dívida do parceiro = valor cobrado inteiro (${chargebackDebt} centavos).`),
      });
    }
    await admin
      .from("payment")
      .update({
        refunded_at: pay?.refunded_at ?? new Date().toISOString(),
        refunded_amount: pay?.refunded_amount ?? pay?.amount ?? null,
        ...(chargeback && !pay?.refund_reason ? { refund_reason: "chargeback (contestação no banco)" } : {}),
        // E0.3.5: com `liable` na Movepark, o gateway debitou o master e a perna do parceiro vira
        // dívida no razão. Só o chargeback grava isto aqui; o estorno pedido por nós grava na hora.
        ...(chargeback && pay && chargebackAbsorbedByMaster(pay)
          ? { refund_absorbed_by_master: true, chargeback_debt_cents: chargebackDebt }
          : {}),
      })
      .eq("id", payment.id);

    // O gateway confirmou o estorno: se havia devolução pendente na fila manual para este
    // pagamento (estorno recusado antes, feito depois pelo painel ou por nova tentativa), fecha a
    // linha. Sem isso a fila pedia para devolver de novo um dinheiro já devolvido (MP-6CFA4B).
    if (!chargeback) {
      await admin
        .from("payout_refund_manual")
        .update({ status: "paid", paid_at: new Date().toISOString(), note: "estornado pelo gateway (webhook charge.refunded)" })
        .eq("payment_id", payment.id)
        .eq("status", "pending");
    }

    // Cancela a reserva se ainda confirmada/pendente (regra única em refundShouldCancelBooking).
    // A RPC é idempotente e libera a vaga uma vez; erro é logado, nunca 500 (evita retry infinito).
    // Estorno de adicional ou da cópia de uma cobrança em dobro não cancela: a reserva segue paga.
    const { data: bk } = await admin
      .from("booking")
      .select("status")
      .eq("id", payment.booking_id)
      .maybeSingle();
    const otherLive = await countOtherLiveBookingPayments(admin, payment.booking_id, payment.id);
    if (bk && refundShouldCancelBooking(bk.status, { refundedKind: payment.kind, otherLiveBookingPayments: otherLive, keepBooking: payment.refund_keeps_booking })) {
      const { error: cancelErr } = await admin.rpc("cancel_booking_with_release", {
        p_booking_id: payment.booking_id,
        p_reason: "estorno total confirmado pelo gateway",
      });
      if (cancelErr) {
        console.error("[pagarme-webhook] cancelamento pós-estorno falhou:", cancelErr.message);
      }
    }
  }

  // Cancelamento confirmado pelo gateway (expiração do PIX, cancelamento no painel): cancela o
  // booking + libera capacidade. RPC idempotente (noop se já cancelado). Erro é logado e a
  // reconciliação (cron) cobre o straggler — não devolvemos 500 (a RPC recusa reserva terminal
  // por design, o que causaria retry infinito).
  // Mesma regra do estorno: o PIX aberto que o checkout anula depois que o cartão aprovou chega
  // aqui como `canceled`, e cancelar a reserva por ele derrubaria uma reserva paga.
  if (status === "canceled") {
    const { data: bk } = await admin
      .from("booking")
      .select("status")
      .eq("id", payment.booking_id)
      .maybeSingle();
    const otherLive = await countOtherLiveBookingPayments(admin, payment.booking_id, payment.id);
    if (bk && refundShouldCancelBooking(bk.status, { refundedKind: payment.kind, otherLiveBookingPayments: otherLive, keepBooking: payment.refund_keeps_booking })) {
      const { error: rpcErr } = await admin.rpc("cancel_booking_with_release", {
        p_booking_id: payment.booking_id,
        p_reason: "cancelamento confirmado pelo gateway",
      });
      if (rpcErr) console.error("[pagarme-webhook] cancel_booking_with_release falhou:", rpcErr.message);
    }
  }

  await markProcessed(admin, ev.eventId);
  return json({ ok: true, status: paymentStatus });
});
