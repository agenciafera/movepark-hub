import type { ButtonProps } from "@/components/ui/button";
import { useAuth } from "@/auth/context";
import { useResendBookingConfirmation } from "./api";
import { VoucherEmailDialogButton } from "./VoucherEmailDialogButton";
import { canEmailVoucher, emailVoucherFeedback } from "./voucher.logic";

/**
 * "Enviar voucher por e-mail" (15/12/2026): manda de novo ao cliente o e-mail de confirmação, que
 * leva o voucher em PDF em anexo. Só a equipe Movepark vê (hub_admin, e não quando está entrando
 * como parceiro); o servidor confere o papel de novo na Edge `resend-booking-confirmation`. Como é
 * e-mail para o cliente, pede confirmação mostrando para onde vai. Serve à ficha do Manager e à
 * página da reserva do cliente.
 */
export function SendVoucherEmailButton({
  code,
  status,
  email,
  size,
  variant,
  className,
}: {
  code: string;
  status: string;
  /** Contato do pedido (snapshot da reserva), quando a tela já o tem. O servidor resolve o destino de qualquer jeito. */
  email?: string | null;
  size?: ButtonProps["size"];
  variant?: ButtonProps["variant"];
  className?: string;
}) {
  const { effectiveRole } = useAuth();
  const resend = useResendBookingConfirmation();

  if (effectiveRole !== "hub_admin" || !canEmailVoucher(status)) return null;

  return (
    <VoucherEmailDialogButton
      description={`O cliente recebe de novo o e-mail de confirmação da reserva ${code}, com o voucher em PDF em anexo.`}
      email={email}
      pending={resend.isPending}
      onSend={async () => emailVoucherFeedback(await resend.mutateAsync(code))}
      size={size}
      variant={variant}
      className={className}
    />
  );
}
