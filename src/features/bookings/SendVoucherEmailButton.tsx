import * as React from "react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/auth/context";
import { useResendBookingConfirmation } from "./api";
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
  size = "sm",
  variant = "secondary",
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
  const [open, setOpen] = React.useState(false);

  if (effectiveRole !== "hub_admin" || !canEmailVoucher(status)) return null;

  async function enviar() {
    try {
      const feedback = emailVoucherFeedback(await resend.mutateAsync(code));
      if (feedback.ok) toast.success(feedback.message);
      else toast.error(feedback.message);
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível enviar o voucher.");
    }
  }

  const destino = (email ?? "").trim();

  return (
    <>
      <Button
        size={size}
        variant={variant}
        className={className}
        onClick={() => setOpen(true)}
        data-testid="enviar-voucher-email"
      >
        Enviar voucher por e-mail
      </Button>
      <Dialog open={open} onOpenChange={(v) => !resend.isPending && setOpen(v)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Enviar voucher por e-mail</DialogTitle>
            <DialogDescription>
              O cliente recebe de novo o e-mail de confirmação da reserva {code}, com o voucher em
              PDF em anexo.
            </DialogDescription>
          </DialogHeader>
          <p className="text-pretty text-body-sm text-ink" data-testid="enviar-voucher-destino">
            {destino ? (
              <>
                Vai para <strong>{destino}</strong>.
              </>
            ) : (
              "Vai para o e-mail de contato da reserva."
            )}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={resend.isPending}>
              Voltar
            </Button>
            <Button onClick={enviar} disabled={resend.isPending} data-testid="enviar-voucher-confirmar">
              {resend.isPending ? "Enviando…" : "Enviar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
