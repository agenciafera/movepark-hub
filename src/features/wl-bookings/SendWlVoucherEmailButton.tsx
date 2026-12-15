import { useAuth } from "@/auth/context";
import { VoucherEmailDialogButton } from "@/features/bookings/VoucherEmailDialogButton";
import { useSendWlVoucherEmail } from "./api";
import type { WlBookingActionEntry } from "@/types/domain";
import { canEmailWlVoucher, lastInformedVoucherEmail, wlVoucherEmailFeedback } from "./wlBooking.logic";

/**
 * "Enviar voucher por e-mail" na reserva do site white-label (15/12/2026): manda ao cliente o
 * voucher que o site do parceiro emitiu, pela Edge `wl-voucher-email`. Só a equipe Movepark vê
 * (hub_admin, inclusive quando está na visão de um parceiro), e só em reserva confirmada no site que
 * tenha voucher. Quem envia escolhe entre o e-mail da reserva e outro e-mail; sem e-mail na
 * reserva, o diálogo só pede o destino. O servidor confere tudo de novo.
 */
export function SendWlVoucherEmailButton({
  booking,
}: {
  booking: {
    id: string;
    wl_order_number: string;
    site_status: string;
    voucher_url?: string | null;
    customer_email?: string | null;
    actions?: WlBookingActionEntry[];
  };
}) {
  const { session } = useAuth();
  const send = useSendWlVoucherEmail();

  // Papel REAL, e não o efetivo: o admin na visão de um parceiro continua podendo enviar.
  if (session?.role !== "hub_admin" || !canEmailWlVoucher(booking)) return null;

  return (
    <VoucherEmailDialogButton
      description={`Manda o voucher da reserva ${booking.wl_order_number}, o mesmo PDF que o site emitiu.`}
      email={booking.customer_email}
      askEmail
      suggestedEmail={lastInformedVoucherEmail(booking.actions)}
      pending={send.isPending}
      onSend={async (email) =>
        wlVoucherEmailFeedback(await send.mutateAsync({ wlBookingId: booking.id, email }))
      }
    />
  );
}
