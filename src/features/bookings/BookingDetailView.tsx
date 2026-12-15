import * as React from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/auth/context";
import type { BookingStatus } from "@/types/domain";
import {
  useBookingByCode,
  useBookingHistory,
  useCancelBookingStaff,
  useReconcileBookingFees,
  useUpdateBookingStatus,
} from "./api";
import { buildHubTimeline } from "./bookingHistory.logic";
import { PlateChangeForm, type PlateChangeValues } from "@/features/vehicles/PlateChangeForm";
import { FlightCheckoutDialog } from "./FlightCheckoutDialog";
import { awaitingRealCheckout, flightNotice, type OperatorExtension } from "./flightCheckout.logic";
import { usePayoutReleaseDays } from "@/features/payouts/api";
import { useChangeBookingVehicle, useVoucherPdf } from "./customerApi";
import { canDownloadVoucher } from "./voucher.logic";
import { SendVoucherEmailButton } from "./SendVoucherEmailButton";
import { BookingMoneyCard } from "./BookingMoneyCard";
import { ExtraDaysCard } from "./ExtraDaysCard";
import { dailyRate, dailyRateLabel } from "./unifiedBookingRow.logic";
import { useSeesMoney } from "@/auth/useSeesMoney";
import { useSeesBookingAmounts } from "@/auth/useSeesBookingAmounts";
import { BookingFeesDialog } from "./BookingFeesDialog";
import type { FeeBookingLike } from "./bookingFees.logic";
import { BookingStateBanner } from "./BookingStateBanner";
import { bookingStateSummary } from "./bookingState.logic";
import { GatewayTrail } from "./GatewayTrail";
import { BookingCommissionCard } from "@/features/commission/BookingCommissionCard";
import { SupportTicketsCard } from "@/features/support/SupportTicketsCard";
import { FlightProtectionDialog } from "./FlightProtectionDialog";
import { StaffChangeDatesDialog } from "./StaffChangeDatesDialog";
import { StaffFareUpgradeDialog } from "./StaffFareUpgradeDialog";
import { upgradeTargets } from "./staffChange.logic";
import { bookingCustomerName } from "./bookings.logic";
import {
  buildMoneyBreakdown,
  mainPayment,
  bookingParkingAmount,
  partnerMoneyView,
  type MoneyPaymentLike,
  type PriceBreakdownLike,
} from "./bookingMoney.logic";
import { lastPayment, paymentBadge, paymentState, refundWindow } from "./payment.logic";
import { paymentMethodLabel } from "./bookingList.logic";
import { formatBRL, formatDate, formatDateTime } from "@/lib/format";
import { documentMask } from "@/lib/masks";
import { parkingTitle } from "@/lib/parkingName";

const PLANO: Record<string, string> = { basica: "Básica", flex: "Flex", superflex: "Superflex" };

/** O que a operação pode fazer em cada status (o servidor é quem manda; aqui é só o que oferecer). */
const OPERACAO: Record<BookingStatus, BookingStatus[]> = {
  pending: ["confirmed"],
  confirmed: ["checked_in", "no_show"],
  checked_in: ["completed"],
  completed: [],
  cancelled: [],
  expired: [],
  no_show: [],
};

/** Reserva em que a saída ainda importa para o balcão: confirmada, no pátio ou concluída. */
const DIAS_A_MAIS_STATUS = new Set<BookingStatus>(["confirmed", "checked_in", "completed"]);

function Campo({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="text-caption text-muted">{label}</div>
      <div className="text-body-sm text-ink">{value}</div>
    </div>
  );
}

/**
 * A tela da reserva (18/09/2026), a mesma para Manager e Operator. Substitui o popup do Manager
 * e a ficha lateral do Operator: os dois status (o da reserva e o do dinheiro), os valores
 * destrinchados, a linha do tempo e as ações. O que muda por audiência: o Manager vê a coluna da
 * Movepark e o rastro do gateway; o Operator vê a parte dele e as ações de operação (confirmar,
 * check-in, check-out, não compareceu, trocar placa).
 */
export function BookingDetailView({
  code,
  audience,
}: {
  code: string | undefined;
  audience: "manager" | "operator";
}) {
  const { hasScope, effectiveRole } = useAuth();
  // Balcão (papel Operação, sem finance:read): o servidor não libera valor de reserva nem de
  // pagamento, então a reserva vem pela RPC do balcão e a tela não mostra dinheiro.
  const seesMoney = useSeesMoney();
  // Operação com valores (bookings:amounts, 03/12/2026): continua no balcão (sem total, pagamento
  // com valor ou comissão), mas a RPC devolve o snapshot reduzido às linhas de vaga, e a tela
  // mostra as diárias.
  const seesAmounts = useSeesBookingAmounts();
  const counter = audience === "operator" && !seesMoney;
  // Enquanto um PIX gerado pela equipe espera pagamento, a reserva é relida para a janela saber
  // quando ele entrou (26/11/2026).
  const [pixDatas, setPixDatas] = React.useState(false);
  const [pixUpgrade, setPixUpgrade] = React.useState(false);
  const [pixDias, setPixDias] = React.useState(false);
  const bookingQ = useBookingByCode(code, { counter, poll: pixDatas || pixUpgrade || pixDias });
  const booking = bookingQ.data ?? null;
  const cancelMutation = useCancelBookingStaff();
  const statusMutation = useUpdateBookingStatus({ counter });
  const changeVehicle = useChangeBookingVehicle();
  const voucherPdf = useVoucherPdf();
  const [confirming, setConfirming] = React.useState(false);
  const [trocandoPlaca, setTrocandoPlaca] = React.useState(false);
  const [flightOpen, setFlightOpen] = React.useState(false);
  const [flightCheckoutOpen, setFlightCheckoutOpen] = React.useState(false);
  const [feesOpen, setFeesOpen] = React.useState(false);
  const [datasOpen, setDatasOpen] = React.useState(false);
  const [upgradeOpen, setUpgradeOpen] = React.useState(false);
  const reconcileFees = useReconcileBookingFees();
  // Prazo de repasse só entra na conta de valores, que o balcão não vê.
  const releaseDaysQ = usePayoutReleaseDays(counter ? undefined : bookingQ.data?.location?.company?.id);
  const historyQ = useBookingHistory(bookingQ.data?.id);
  const releaseDays = releaseDaysQ.data ?? null;

  // Taxa do gateway sob demanda (22/09/2026): quando o Manager abre uma reserva paga cuja taxa
  // ainda não foi apurada, pede à Edge na hora, em vez de esperar até 30 min pelo cron. Uma vez
  // por reserva aberta; se o recebível ainda não existir, a próxima abertura tenta de novo.
  // Desde 24/11/2026 o Operator com finance:read também pede: o "Ver taxas" dele mostrava "a
  // confirmar" até a volta do cron (MP-89AC91).
  const pendingFeeId = React.useMemo(() => {
    const b = bookingQ.data;
    if (!b) return null;
    const podeApurar =
      audience === "manager"
        ? effectiveRole === "hub_admin"
        : !counter && hasScope("finance:read", b.location?.company?.id);
    if (!podeApurar) return null;
    const pago = (b.payments ?? []).find(
      (p) =>
        (p.status === "paid" || p.status === "refunded") &&
        (p as { gateway_fee_cents?: number | null }).gateway_fee_cents == null,
    );
    return pago ? b.id : null;
  }, [bookingQ.data, effectiveRole, audience, counter, hasScope]);
  const askedRef = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!pendingFeeId || askedRef.current === pendingFeeId) return;
    askedRef.current = pendingFeeId;
    reconcileFees.mutate(pendingFeeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingFeeId]);

  const base = audience === "manager" ? "/manager" : "/operator";
  const back = { to: `${base}/bookings`, label: "Voltar para Reservas" };

  if (bookingQ.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={`Reserva ${code ?? ""}`} back={back} />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (!booking) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Reserva não encontrada" back={back} />
        <EmptyState
          title="Não achamos essa reserva"
          description="Confira o código ou abra pela lista de Reservas."
        />
      </div>
    );
  }

  const pay = paymentState(booking.payments);
  const ext = (booking.fare_extensions?.[0] ?? null) as OperatorExtension | null;
  const aguardaSaidaReal = awaitingRealCheckout(ext);
  const dinheiro = paymentBadge(booking.payments, booking.status);
  const janela = pay.canRefund ? refundWindow(booking.payments) : null;
  const podeCancelarStatus = booking.status === "pending" || booking.status === "confirmed";
  // A tela espelha o escopo nas duas audiências (26/11/2026). Antes o Operator oferecia Cancelar a
  // todo mundo da empresa, e a Edge aceitava: o Financeiro cancelava com estorno.
  const canCancel = podeCancelarStatus && hasScope("bookings:cancel", booking.location?.company?.id);
  // Alterar a reserva pelo cliente: datas, plano e placa, com `bookings:write`.
  const podeAlterar = hasScope("bookings:write", booking.location?.company?.id);
  const antesDaEntrada = new Date(booking.check_in_at).getTime() > Date.now();
  const alteraReserva = podeAlterar && booking.status === "confirmed" && antesDaEntrada;
  // Depois da entrada, a equipe estende a saída pelo card Dias a mais (26/11/2026, parte 2). Sem saída
  // registrada: o sistema conclui sozinho uma hora depois da saída prevista, com o carro lá.
  const estendeSaida =
    podeAlterar &&
    !antesDaEntrada &&
    !(booking as unknown as { checked_out_at?: string | null }).checked_out_at;
  const refundHint = pay.canRefund
    ? counter
      ? "estorna o pagamento ao cliente"
      : `estorna ${formatBRL(booking.total_amount)} ao cliente`
    : pay.badge === "Estornado"
      ? "o valor já foi estornado"
      : null;
  const operacoes = audience === "operator" ? OPERACAO[booking.status] : [];
  const busy = statusMutation.isPending || cancelMutation.isPending;

  const pagamento = mainPayment(
    (booking.payments ?? []) as unknown as (MoneyPaymentLike & { created_at: string })[],
  );
  const estado = bookingStateSummary(
    booking as unknown as Parameters<typeof bookingStateSummary>[0],
    (booking.payments ?? []) as unknown as Parameters<typeof bookingStateSummary>[1],
    { dateTime: formatDateTime, brl: formatBRL },
    { hideMoney: counter },
  );
  // No balcão não há valor para somar: a reserva veio sem preço nem pagamento detalhado.
  const money = counter
    ? null
    : buildMoneyBreakdown(
        (booking as unknown as { price_breakdown?: PriceBreakdownLike | null }).price_breakdown ??
          null,
        Number(booking.total_amount),
        pagamento
          ? {
              ...pagamento,
              amount: Number(pagamento.amount),
              debt_recovered_cents: pagamento.debt_recovered_cents ?? 0,
              refund_partner_cents: pagamento.refund_partner_cents ?? 0,
              anticipation_payer: (booking as { commission_anticipation_payer?: string | null })
                .commission_anticipation_payer,
            }
          : null,
        releaseDays,
      );
  // Taxas da reserva (23/11/2026), só com pagamento pago. No Manager, o hub_admin (que lê o rastro);
  // no Operator (24/11/2026), quem tem finance:read na empresa, que lê os recebíveis por RPC. O
  // balcão não vê dinheiro e não tem o botão.
  const empresaId = booking.location?.company?.id ?? null;
  const podeVerTaxas =
    !!pagamento &&
    (pagamento.status === "paid" || pagamento.status === "refunded") &&
    (audience === "manager"
      ? effectiveRole === "hub_admin"
      : !counter && !!empresaId && hasScope("finance:read", empresaId));
  // Quantas diárias e quanto cada uma (26/11/2026), pelo snapshot de preço. O balcão não o recebe;
  // Operação com valores recebe só as linhas de vaga, que é o que a diária precisa.
  const snapshot =
    (booking as unknown as { price_breakdown?: PriceBreakdownLike | null }).price_breakdown ?? null;
  const mostraDiarias = !counter || seesAmounts;
  const diaria = mostraDiarias ? dailyRate(snapshot) : null;
  // A soma das diárias para quem só tem o snapshot: sem linhas de vaga não há o que somar.
  const somaDiarias = counter
    ? snapshot?.line_items?.length
      ? bookingParkingAmount(snapshot, 0)
      : null
    : null;
  const formaPagamento = paymentMethodLabel(booking.payments, "long");
  const ultimoPagamento = lastPayment(booking.payments);
  const fareTier = (booking as unknown as { fare_tier?: string | null }).fare_tier ?? null;
  const fareCancelUntil =
    (booking as unknown as { fare_cancel_until?: string | null }).fare_cancel_until ?? null;

  function transition(status: BookingStatus, label: string) {
    const patch: Parameters<typeof statusMutation.mutate>[0] = { bookingId: booking!.id, status };
    if (status === "checked_in")
      patch.timestamp = { field: "checked_in_at", value: new Date().toISOString() };
    if (status === "completed")
      patch.timestamp = { field: "checked_out_at", value: new Date().toISOString() };
    statusMutation.mutate(patch, {
      onSuccess: () => toast.success(`${label} com sucesso`),
      onError: (err) => toast.error(err instanceof Error ? err.message : "Falha ao atualizar"),
    });
  }

  // Troca de placa pela equipe com consulta, modelo, cor e motivo (fase 6); o motivo vai para o
  // histórico e o servidor recusa sem ele.
  async function savePlate(v: PlateChangeValues) {
    try {
      await changeVehicle.mutateAsync({
        bookingCode: booking!.code,
        licensePlate: v.plate,
        model: v.model,
        color: v.color,
        reason: v.reason,
      });
      toast.success("Placa atualizada.");
      setTrocandoPlaca(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao trocar placa");
    }
  }

  // O PDF sai na hora com os dados atuais (placa, datas): gerar de novo é o mesmo clique.
  async function openVoucher() {
    try {
      const { url } = await voucherPdf.mutateAsync(booking!.code);
      window.open(url, "_blank");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao gerar o voucher");
    }
  }

  function handleCancel() {
    cancelMutation.mutate(booking!.code, {
      onSuccess: (r) => {
        toast.success(
          r.refunded
            ? r.refund_pending
              ? "Reserva cancelada. Estorno em processamento."
              : "Reserva cancelada e valor estornado."
            : r.refund_manual
              ? "Reserva cancelada. O gateway recusou o estorno: a devolução está com a equipe da Movepark."
              : "Reserva cancelada.",
        );
        setConfirming(false);
      },
      onError: (err) => toast.error(err instanceof Error ? err.message : "Falha ao cancelar"),
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`Reserva ${booking.code}`}
        description={parkingTitle(booking.location?.company?.name, booking.location?.name)}
        back={back}
        actions={
          <div className="flex items-center gap-2">
            <StatusBadge status={booking.status} />
            {dinheiro && (
              <Badge tone={dinheiro.tone} data-testid="badge-pagamento">
                {dinheiro.label}
              </Badge>
            )}
            {canDownloadVoucher(booking.status) && (
              <Button
                size="sm"
                variant="secondary"
                onClick={openVoucher}
                disabled={voucherPdf.isPending}
                data-testid="gerar-voucher"
              >
                {voucherPdf.isPending ? "Gerando..." : "Gerar voucher"}
              </Button>
            )}
            {audience === "manager" && (
              <SendVoucherEmailButton
                code={booking.code}
                status={booking.status}
                email={booking.customer_email}
              />
            )}
          </div>
        }
      />

      <BookingStateBanner state={estado} />

      {dinheiro?.manualRefund && (
        <div
          role="alert"
          className="rounded-md border border-error/40 bg-error/5 p-3 text-body-sm text-error"
          data-testid="aviso-devolucao-pendente"
        >
          {audience === "manager" ? (
            <>
              O gateway recusou o estorno; o cliente ainda não recebeu.{" "}
              <Link to="/manager/finance/payouts" className="underline underline-offset-2">
                Tentar de novo ou marcar como devolvido
              </Link>
            </>
          ) : (
            "A devolução ao cliente está pendente com a equipe da Movepark. Você não precisa fazer nada."
          )}
        </div>
      )}

      <div className="grid gap-6 desktop:grid-cols-3">
        <Card className="desktop:col-span-2">
          <CardHeader>
            <CardTitle>Reserva</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4 tablet:grid-cols-3">
            <Campo label="Cliente" value={bookingCustomerName(booking) ?? "-"} />
            <Campo label="Telefone" value={booking.customer_phone ?? "-"} />
            <Campo label="E-mail" value={booking.customer_email ?? "-"} />
            <Campo
              label="CPF/CNPJ"
              value={
                booking.customer_tax_id
                  ? documentMask(booking.customer_tax_id)
                  : booking.profile?.tax_id
                    ? documentMask(booking.profile.tax_id)
                    : "-"
              }
            />
            <Campo
              label="Veículo"
              value={
                [booking.vehicle?.license_plate, booking.vehicle?.model, booking.vehicle?.color]
                  .filter(Boolean)
                  .join(" · ") || "-"
              }
            />
            <Campo
              label="Plano"
              value={
                fareTier
                  ? `${PLANO[fareTier] ?? fareTier}${fareCancelUntil ? ` · cancela grátis até ${formatDateTime(fareCancelUntil)}` : ""}`
                  : "-"
              }
            />
            <Campo label="Check-in" value={formatDateTime(booking.check_in_at)} />
            <Campo label="Check-out" value={formatDateTime(booking.check_out_at)} />
            {/* O estacionamento vê o valor das diárias (08/10/2026); o total com plano fica na nota de Valores. */}
            {/* O balcão (sem finance:read) não vê valor nenhum: o servidor nem o entrega. Operação
                com valores vê só as diárias, pelo snapshot reduzido. */}
            {!mostraDiarias ? null : audience === "operator" ? (
              <Campo
                label="Valor das diárias"
                value={
                  <>
                    {counter
                      ? somaDiarias === null
                        ? "-"
                        : formatBRL(somaDiarias)
                      : formatBRL(partnerMoneyView(money!).parkingCents / 100)}
                    {diaria && (
                      <span className="block text-caption text-muted">{dailyRateLabel(diaria)}</span>
                    )}
                  </>
                }
              />
            ) : (
              <>
                <Campo label="Valor total" value={formatBRL(booking.total_amount)} />
                {diaria && <Campo label="Diária" value={dailyRateLabel(diaria)} />}
              </>
            )}
            <Campo
              label="Forma de pagamento"
              value={
                formaPagamento ?? (
                  <span className="text-muted">Nenhuma, o cliente não chegou a pagar</span>
                )
              }
            />
            {booking.notes && <Campo label="Notas" value={booking.notes} />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Linha do tempo</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-1 text-body-sm" data-testid="linha-do-tempo">
              {/* Com quem fez (fase 6): o histórico da reserva entra aqui, como na do site. */}
              {buildHubTimeline(
                {
                  created_at: booking.created_at,
                  status: booking.status,
                  updated_at: booking.updated_at,
                  checked_in_at: booking.checked_in_at,
                  checked_out_at: booking.checked_out_at,
                  paid_at: ultimoPagamento?.paid_at ?? null,
                  payment_method: formaPagamento,
                  payment_failed_at:
                    ultimoPagamento?.status === "failed" ? ultimoPagamento.created_at : null,
                },
                historyQ.data ?? [],
                { dateTime: formatDateTime, brl: formatBRL },
              ).map((e, i) => (
                <li key={i} className={e.tone === "error" ? "text-error" : "text-muted"}>
                  {formatDateTime(e.at)}: {e.text}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>

      {money && (
        <BookingMoneyCard
          money={money}
          audience={audience}
          paymentState={estado.payment}
          bookingStatus={booking.status}
          onShowFees={podeVerTaxas ? () => setFeesOpen(true) : undefined}
        />
      )}
      {podeVerTaxas && feesOpen && pagamento && money && (
        <BookingFeesDialog
          open
          onOpenChange={setFeesOpen}
          audience={audience}
          companyId={empresaId}
          bookingId={booking.id}
          money={money}
          payment={{
            id: (pagamento as unknown as { id: string }).id,
            method: pagamento.method,
            amount: Number(pagamento.amount),
            installments: pagamento.installments,
            gateway_fee_cents: pagamento.gateway_fee_cents,
            anticipation_credit_cents: pagamento.anticipation_credit_cents ?? null,
            anticipation_comp_cents: pagamento.anticipation_comp_cents ?? null,
            anticipation_estimate_cents: pagamento.anticipation_estimate_cents ?? null,
          }}
          booking={booking as unknown as FeeBookingLike}
        />
      )}

      {/* De onde a venda veio e que comissão ela paga (E0.3.12). A comissão é dinheiro: o balcão não vê. */}
      {!counter && (
        <BookingCommissionCard
          booking={booking}
          companyId={booking.location?.company?.id}
          payments={booking.payments}
          audience={audience}
          canFix={effectiveRole === "hub_admin"}
        />
      )}

      {/* Proteção de voo acionada (25/09/2026): a portaria precisa saber até quando sai sem custo. */}
      {ext && aguardaSaidaReal && (
        <div
          className="rounded-md border border-warning/40 bg-badge-pending-bg p-4 text-body-sm text-ink"
          data-testid="flight-notice"
        >
          {flightNotice(ext, formatDateTime)}
        </div>
      )}
      {ext && (
        <FlightCheckoutDialog
          bookingId={booking.id}
          extension={ext}
          open={flightCheckoutOpen}
          onOpenChange={setFlightCheckoutOpen}
        />
      )}

      {/* Chamados do cliente (25/09/2026): só a Movepark atende; o estacionamento não vê. */}
      {audience === "manager" && (
        <SupportTicketsCard bookingId={booking.id} />
      )}

      {(operacoes.length > 0 ||
        (audience === "operator" &&
          ["pending", "confirmed", "checked_in"].includes(booking.status))) && (
        <Card>
          <CardHeader>
            <CardTitle>Operação</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {operacoes.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {operacoes.includes("confirmed") && (
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => transition("confirmed", "Reserva confirmada")}
                  >
                    Confirmar
                  </Button>
                )}
                {operacoes.includes("checked_in") && (
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() => transition("checked_in", "Check-in registrado")}
                  >
                    Check-in
                  </Button>
                )}
                {operacoes.includes("completed") && (
                  <Button
                    size="sm"
                    disabled={busy}
                    onClick={() =>
                      aguardaSaidaReal
                        ? setFlightCheckoutOpen(true)
                        : transition("completed", "Check-out registrado")
                    }
                  >
                    Check-out
                  </Button>
                )}
                {operacoes.includes("no_show") && (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => transition("no_show", "Reserva marcada como não comparecimento")}
                  >
                    Não compareceu
                  </Button>
                )}
              </div>
            )}
            {!podeAlterar ? null : trocandoPlaca ? (
              <PlateChangeForm
                onSubmit={savePlate}
                onCancel={() => setTrocandoPlaca(false)}
                pending={changeVehicle.isPending}
              />
            ) : (
              <div>
                <Button size="sm" variant="secondary" onClick={() => setTrocandoPlaca(true)}>
                  Trocar placa
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Alterar reserva (26/11/2026): o que o cliente faz na conta dele, a equipe faz por ele, até a
          entrada. A diferença e o upgrade vão por PIX, que o cliente paga ali ou pelo WhatsApp. */}
      {alteraReserva && (
        <Card data-testid="alterar-reserva">
          <CardHeader>
            <CardTitle>Alterar reserva</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-body-sm text-muted">
              Troque as datas ou suba o plano pelo cliente. Se tiver diferença a pagar, você gera o PIX
              aqui; se ficar mais barato, a diferença volta para ele.
              {fareTier === "basica" || !fareTier
                ? " No plano Básica, alterar datas inclui o upgrade para o Flex."
                : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setDatasOpen(true)}>
                Alterar datas
              </Button>
              {upgradeTargets(fareTier).length > 0 && (
                <Button size="sm" variant="secondary" onClick={() => setUpgradeOpen(true)}>
                  Fazer upgrade
                </Button>
              )}
            </div>
            <StaffChangeDatesDialog
              booking={{
                code: booking.code,
                check_in_at: booking.check_in_at,
                check_out_at: booking.check_out_at,
                fare_tier: fareTier,
              }}
              canWaiveUpgrade={audience === "manager" && effectiveRole === "hub_admin"}
              open={datasOpen}
              onOpenChange={setDatasOpen}
              onWaitingChange={setPixDatas}
            />
            <StaffFareUpgradeDialog
              bookingCode={booking.code}
              currentTier={fareTier}
              open={upgradeOpen}
              onOpenChange={setUpgradeOpen}
              onWaitingChange={setPixUpgrade}
            />
          </CardContent>
        </Card>
      )}

      {/* Dias a mais (26/11/2026): quanto cobrar de quem sai depois do combinado, pela tabela da
          compra. O balcão vê, porque é ele quem cobra. Com a proteção de voo acionada, o excedente
          segue a conta dela (diária congelada a partir da saída coberta), então o card sai. */}
      {!ext && DIAS_A_MAIS_STATUS.has(booking.status) && (
        <ExtraDaysCard
          bookingId={booking.id}
          extend={
            estendeSaida
              ? {
                  bookingCode: booking.code,
                  checkInAt: booking.check_in_at,
                  checkOutAt: booking.check_out_at,
                  onWaitingChange: setPixDias,
                }
              : null
          }
        />
      )}

      {/* Proteção de voo (Superflex): o staff aciona pelo cliente que ligou do aeroporto. */}
      {/* O card fica depois de concluída: os três números (crédito, excedente, cobrado) contam a história. */}
      {(ext ||
        ((booking as unknown as { fare_benefits?: { flight_delay_protection?: boolean } | null })
          .fare_benefits?.flight_delay_protection === true &&
          ["confirmed", "checked_in"].includes(booking.status))) && (
        <Card>
          <CardHeader>
            <CardTitle>Proteção de voo</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <p className="text-body-sm text-muted">
              Superflex: atraso ou cancelamento do voo, a saída é estendida em até 24h, uma vez, por
              conta da Movepark. O que passar disso o estacionamento cobra no balcão.
            </p>
            {ext && (
              <dl className="grid grid-cols-3 gap-3" data-testid="flight-money">
                <div>
                  <dt className="text-caption text-muted">Crédito ao parceiro (24h)</dt>
                  <dd className="text-body-sm text-ink">
                    {formatBRL((ext.partner_credit_cents ?? 0) / 100)}
                  </dd>
                </div>
                <div>
                  <dt className="text-caption text-muted">Excedente previsto</dt>
                  <dd className="text-body-sm text-ink">{formatBRL(ext.overage_cents / 100)}</dd>
                </div>
                <div>
                  <dt className="text-caption text-muted">Cobrado no balcão</dt>
                  <dd className="text-body-sm text-ink">
                    {ext.overage_charged_cents == null
                      ? "ainda não registrado"
                      : formatBRL(ext.overage_charged_cents / 100)}
                  </dd>
                </div>
              </dl>
            )}
            <div>
              {!ext && ["confirmed", "checked_in"].includes(booking.status) && (
                <Button size="sm" variant="secondary" onClick={() => setFlightOpen(true)}>
                  Acionar proteção de voo
                </Button>
              )}
            </div>
            <FlightProtectionDialog
              bookingCode={booking.code}
              currentCheckOut={booking.check_out_at}
              flightNumber={
                (booking as unknown as { flight_number?: string | null }).flight_number ?? null
              }
              open={flightOpen}
              onOpenChange={setFlightOpen}
            />
          </CardContent>
        </Card>
      )}

      {canCancel && (
        <Card>
          <CardHeader>
            <CardTitle>Cancelar</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {janela && (janela.expired || janela.daysLeft <= 7) && (
              <div
                className={`rounded-md border p-3 text-body-sm ${janela.expired ? "border-error/40 bg-error/5 text-error" : "border-warning/40 bg-warning/5 text-ink"}`}
                data-testid="aviso-janela-estorno"
              >
                {janela.expired
                  ? `O prazo de estorno pelo gateway venceu em ${formatDate(janela.deadline)} (${janela.method === "pix" ? "PIX: 90 dias" : "cartão: 180 dias"} depois do pagamento). Cancelar ainda funciona, mas a devolução ao cliente vai para a fila de reembolso manual, para pagar por fora.`
                  : `O prazo de estorno pelo gateway vence em ${formatDate(janela.deadline)} (${janela.daysLeft} dia${janela.daysLeft === 1 ? "" : "s"}). Depois disso a devolução vai para a fila manual.`}
              </div>
            )}
            {!confirming ? (
              <div>
                <Button variant="danger" size="sm" onClick={() => setConfirming(true)}>
                  Cancelar reserva
                </Button>
              </div>
            ) : (
              <div className="space-y-2 rounded-md border border-hairline bg-surface-soft p-3">
                <p className="text-body-sm text-ink">
                  Cancela a reserva{refundHint ? ` e ${refundHint}` : ""}. Só é possível antes do
                  check-in. Confirmar?
                </p>
                <div className="flex justify-end gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setConfirming(false)}
                    disabled={cancelMutation.isPending}
                  >
                    Voltar
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={handleCancel}
                    disabled={cancelMutation.isPending}
                  >
                    {cancelMutation.isPending ? "Cancelando…" : "Confirmar cancelamento"}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {audience === "manager" && effectiveRole === "hub_admin" && (
        <Card>
          <CardHeader>
            <CardTitle>Gateway (Pagar.me)</CardTitle>
          </CardHeader>
          <CardContent>
            <GatewayTrail bookingId={booking.id} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
