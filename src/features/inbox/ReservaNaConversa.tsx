import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowSquareOut } from "@phosphor-icons/react";
import { toast } from "sonner";
import { useAuth } from "@/auth/context";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useBookingByCode,
  useBookingGatewayTrail,
  useCancelBookingStaff,
} from "@/features/bookings/api";
import { useVoucherPdf } from "@/features/bookings/customerApi";
import { canDownloadVoucher } from "@/features/bookings/voucher.logic";
import { StaffChangeDatesDialog } from "@/features/bookings/StaffChangeDatesDialog";
import { StaffFareUpgradeDialog } from "@/features/bookings/StaffFareUpgradeDialog";
import { FlightProtectionDialog } from "@/features/bookings/FlightProtectionDialog";
import { RefundPaymentDialog } from "@/features/bookings/RefundPaymentDialog";
import { canRefundPayment, isLastLiveBookingPayment } from "@/features/bookings/refundPayment.logic";
import { upgradeTargets } from "@/features/bookings/staffChange.logic";
import { formatDateTime } from "@/lib/format";
import type { BookingStatus } from "@/types/domain";
import type { ReservaDaConversa } from "./api";
import { acoesDaReserva, reservaEmFoco } from "./reservaNaConversa.logic";

/**
 * A reserva ao lado da conversa (07/12/2026).
 *
 * Quem atende um chamado precisava sair da conversa, achar a reserva em Reservas, agir lá e
 * voltar. Aqui ficam as ações que um chamado costuma pedir, com os MESMOS diálogos e as
 * mesmas Edges da tela da reserva: nada de caminho paralelo, e o servidor continua sendo
 * quem decide (escopo, status, prazo de estorno). A tela só oferece o que faz sentido.
 */
export function ReservaNaConversa({
  reservas,
  codigoDoChamado,
}: {
  reservas: ReservaDaConversa[];
  codigoDoChamado: string | null;
}) {
  const [escolhida, setEscolhida] = React.useState<string | null>(null);
  const codigo = escolhida ?? reservaEmFoco(reservas, codigoDoChamado);

  if (!codigo) {
    return (
      <p className="text-body-sm text-muted">
        Nenhuma reserva com este telefone. Se o cliente passar o número da reserva, abra por
        Reservas.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {reservas.length > 1 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Reservas deste telefone">
          {reservas.map((r) => (
            <button
              key={r.code}
              type="button"
              onClick={() => setEscolhida(r.code)}
              aria-pressed={r.code === codigo}
              className={`rounded-full border px-2.5 py-0.5 font-mono text-caption ${
                r.code === codigo
                  ? "border-ink bg-ink text-white"
                  : "border-hairline text-ink hover:bg-surface-soft"
              }`}
            >
              {r.code}
              {r.open_tickets > 0 ? " · chamado" : ""}
            </button>
          ))}
        </div>
      )}
      <AcoesDaReserva key={codigo} code={codigo} />
    </div>
  );
}

function AcoesDaReserva({ code }: { code: string }) {
  const { hasScope, effectiveRole } = useAuth();
  const [pixAberto, setPixAberto] = React.useState(false);
  const q = useBookingByCode(code, { poll: pixAberto });
  const booking = q.data ?? null;
  const trilha = useBookingGatewayTrail(booking?.id, effectiveRole === "hub_admin");
  const cancelar = useCancelBookingStaff();
  const voucher = useVoucherPdf();
  const [dialogo, setDialogo] = React.useState<
    null | "datas" | "upgrade" | "cancelar" | "estornar" | "voo"
  >(null);

  if (q.isLoading) return <Skeleton className="h-28 w-full" />;
  if (!booking) {
    return <p className="text-body-sm text-muted">Não consegui abrir a reserva {code}.</p>;
  }

  const empresa = booking.location?.company?.id;
  const fareTier = (booking as unknown as { fare_tier?: string | null }).fare_tier ?? null;
  const pagamentos = Array.isArray(trilha.data?.payments) ? trilha.data!.payments : [];
  const estornavel = pagamentos.find((p) => canRefundPayment(p)) ?? null;
  const acoes = acoesDaReserva({
    status: booking.status,
    checkInAt: booking.check_in_at,
    hubAdmin: effectiveRole === "hub_admin",
    podeAlterar: hasScope("bookings:write", empresa),
    podeCancelar: hasScope("bookings:cancel", empresa),
    temUpgrade: upgradeTargets(fareTier).length > 0,
    temEstornavel: !!estornavel,
    protecaoDeVoo:
      (booking as unknown as { fare_benefits?: { flight_delay_protection?: boolean } | null })
        .fare_benefits?.flight_delay_protection === true &&
      !(booking.fare_extensions?.length ?? 0),
    voucher: canDownloadVoucher(booking.status),
  });

  async function abrirVoucher() {
    try {
      const { url } = await voucher.mutateAsync(code);
      window.open(url, "_blank");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não consegui gerar o voucher.");
    }
  }

  function confirmarCancelamento() {
    cancelar.mutate(code, {
      onSuccess: (r) => {
        toast.success(
          r.refunded
            ? r.refund_pending
              ? "Reserva cancelada. Estorno em processamento."
              : "Reserva cancelada e valor estornado."
            : r.refund_manual
              ? "Reserva cancelada. O gateway recusou o estorno: a devolução foi para a fila manual."
              : "Reserva cancelada.",
        );
        setDialogo(null);
      },
      onError: (err) => toast.error(err instanceof Error ? err.message : "Não consegui cancelar."),
    });
  }

  return (
    <div className="flex flex-col gap-3" data-testid="reserva-na-conversa">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-body-sm text-ink">{booking.code}</span>
        <StatusBadge status={booking.status as BookingStatus} />
      </div>
      <p className="text-body-sm text-body">
        {[booking.location?.company?.name, booking.location?.name].filter(Boolean).join(" · ")}
        <br />
        <span className="text-muted">
          {formatDateTime(booking.check_in_at)} até {formatDateTime(booking.check_out_at)}
        </span>
      </p>

      <div className="flex flex-wrap gap-2">
        {acoes.alterarDatas && (
          <Button size="sm" variant="secondary" onClick={() => setDialogo("datas")}>
            Alterar datas
          </Button>
        )}
        {acoes.upgrade && (
          <Button size="sm" variant="secondary" onClick={() => setDialogo("upgrade")}>
            Fazer upgrade
          </Button>
        )}
        {acoes.protecaoDeVoo && (
          <Button size="sm" variant="secondary" onClick={() => setDialogo("voo")}>
            Proteção de voo
          </Button>
        )}
        {acoes.voucher && (
          <Button size="sm" variant="secondary" onClick={abrirVoucher} disabled={voucher.isPending}>
            {voucher.isPending ? "Gerando…" : "Voucher"}
          </Button>
        )}
        {acoes.estornar && (
          <Button size="sm" variant="secondary" onClick={() => setDialogo("estornar")}>
            Estornar
          </Button>
        )}
        {acoes.cancelar && (
          <Button size="sm" variant="danger" onClick={() => setDialogo("cancelar")}>
            Cancelar reserva
          </Button>
        )}
        <Button size="sm" variant="ghost" asChild>
          <Link to={`/manager/bookings/${booking.code}`} target="_blank" rel="noreferrer">
            Abrir reserva <ArrowSquareOut size={14} />
          </Link>
        </Button>
      </div>

      <StaffChangeDatesDialog
        booking={{
          code: booking.code,
          check_in_at: booking.check_in_at,
          check_out_at: booking.check_out_at,
          fare_tier: fareTier,
        }}
        canWaiveUpgrade={effectiveRole === "hub_admin"}
        open={dialogo === "datas"}
        onOpenChange={(o) => setDialogo(o ? "datas" : null)}
        onWaitingChange={setPixAberto}
      />
      <StaffFareUpgradeDialog
        bookingCode={booking.code}
        currentTier={fareTier}
        open={dialogo === "upgrade"}
        onOpenChange={(o) => setDialogo(o ? "upgrade" : null)}
        onWaitingChange={setPixAberto}
      />
      <FlightProtectionDialog
        bookingCode={booking.code}
        currentCheckOut={booking.check_out_at}
        flightNumber={(booking as unknown as { flight_number?: string | null }).flight_number ?? null}
        open={dialogo === "voo"}
        onOpenChange={(o) => setDialogo(o ? "voo" : null)}
      />
      {estornavel && (
        <RefundPaymentDialog
          payment={estornavel}
          lastLivePayment={isLastLiveBookingPayment(pagamentos, estornavel)}
          open={dialogo === "estornar"}
          onOpenChange={(o) => setDialogo(o ? "estornar" : null)}
        />
      )}
      <Dialog open={dialogo === "cancelar"} onOpenChange={(o) => setDialogo(o ? "cancelar" : null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Cancelar a reserva {booking.code}?</DialogTitle>
            <DialogDescription>
              Cancela a reserva e estorna o que o cliente pagou. Só vale antes da entrada.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDialogo(null)} disabled={cancelar.isPending}>
              Voltar
            </Button>
            <Button variant="danger" onClick={confirmarCancelamento} disabled={cancelar.isPending}>
              {cancelar.isPending ? "Cancelando…" : "Confirmar cancelamento"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
