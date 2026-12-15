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

/**
 * Botão "Enviar voucher por e-mail" com a confirmação que mostra o destino. É só a casca: quem
 * usa decide se o botão aparece e o que o envio faz (reserva do Hub em `SendVoucherEmailButton`,
 * reserva do site white-label em `SendWlVoucherEmailButton`).
 */
export function VoucherEmailDialogButton({
  description,
  email,
  pending,
  onSend,
  size = "sm",
  variant = "secondary",
  className,
}: {
  /** O que o cliente vai receber, em uma frase. */
  description: string;
  /** Destino, quando a tela já sabe. O servidor resolve de qualquer jeito. */
  email?: string | null;
  pending: boolean;
  /** Faz o envio e devolve o que dizer. Erro lançado vira toast de erro e mantém o diálogo aberto. */
  onSend: () => Promise<{ ok: boolean; message: string }>;
  size?: ButtonProps["size"];
  variant?: ButtonProps["variant"];
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const destino = (email ?? "").trim();

  async function enviar() {
    try {
      const feedback = await onSend();
      if (feedback.ok) toast.success(feedback.message);
      else toast.error(feedback.message);
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível enviar o voucher.");
    }
  }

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
      <Dialog open={open} onOpenChange={(v) => !pending && setOpen(v)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Enviar voucher por e-mail</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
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
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Voltar
            </Button>
            <Button onClick={enviar} disabled={pending} data-testid="enviar-voucher-confirmar">
              {pending ? "Enviando…" : "Enviar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
