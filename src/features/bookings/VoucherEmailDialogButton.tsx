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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Mesmo crivo do servidor para o destino digitado (`_shared/wl-voucher-email.ts`). */
const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/;

/**
 * Botão "Enviar voucher por e-mail" com a confirmação que mostra o destino. É só a casca: quem
 * usa decide se o botão aparece e o que o envio faz (reserva do Hub em `SendVoucherEmailButton`,
 * reserva do site white-label em `SendWlVoucherEmailButton`).
 */
export function VoucherEmailDialogButton({
  description,
  email,
  askEmail = false,
  suggestedEmail,
  pending,
  onSend,
  size = "sm",
  variant = "secondary",
  className,
}: {
  /** O que o cliente vai receber, em uma frase. */
  description: string;
  /** E-mail de contato da reserva, quando a tela já sabe. O servidor resolve de qualquer jeito. */
  email?: string | null;
  /**
   * A tela sabe que a reserva NÃO tem e-mail (reserva do site: o site não exige e-mail na compra).
   * O diálogo então só pede o destino, sem oferecer "e-mail da reserva".
   */
  askEmail?: boolean;
  /** Preenche o campo "outro e-mail" (o último destino digitado nesta reserva, por exemplo). */
  suggestedEmail?: string | null;
  pending: boolean;
  /** Faz o envio e devolve o que dizer. Erro lançado vira toast de erro e mantém o diálogo aberto. */
  onSend: (typedEmail?: string) => Promise<{ ok: boolean; message: string }>;
  size?: ButtonProps["size"];
  variant?: ButtonProps["variant"];
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const [typed, setTyped] = React.useState(suggestedEmail ?? "");
  const [outro, setOutro] = React.useState(false);
  const destino = (email ?? "").trim();
  // Sem e-mail na reserva só existe o destino digitado; com e-mail, quem envia escolhe.
  const soDigitado = askEmail && !destino;
  const usaDigitado = soDigitado || outro;
  const digitado = typed.trim().toLowerCase();
  const podeEnviar = !usaDigitado || EMAIL.test(digitado);

  async function enviar() {
    if (!podeEnviar) return;
    try {
      const feedback = await onSend(usaDigitado ? digitado : undefined);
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
          {soDigitado ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="voucher-email-destino">E-mail para o envio</Label>
              <Input
                id="voucher-email-destino"
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder="cliente@exemplo.com"
                aria-label="E-mail para o envio"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void enviar();
                }}
                data-testid="enviar-voucher-email-input"
              />
              <p className="text-pretty text-caption text-muted">
                Esta reserva não tem e-mail de contato. Confira o endereço com o cliente antes de
                enviar.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Para onde enviar">
              <label className="flex cursor-pointer items-start gap-2 text-body-sm text-ink">
                <input
                  type="radio"
                  name="voucher-email-destino"
                  className="mt-1"
                  checked={!outro}
                  onChange={() => setOutro(false)}
                  data-testid="enviar-voucher-opcao-reserva"
                />
                <span className="text-pretty" data-testid="enviar-voucher-destino">
                  {destino ? (
                    <>
                      E-mail da reserva: <strong className="break-all">{destino}</strong>
                    </>
                  ) : (
                    "E-mail de contato da reserva"
                  )}
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2 text-body-sm text-ink">
                <input
                  type="radio"
                  name="voucher-email-destino"
                  className="mt-1"
                  checked={outro}
                  onChange={() => setOutro(true)}
                  data-testid="enviar-voucher-opcao-outro"
                />
                <span>Outro e-mail</span>
              </label>
              {outro && (
                <div className="flex flex-col gap-1.5 pl-6">
                  <Input
                    id="voucher-email-destino"
                    type="email"
                    inputMode="email"
                    autoComplete="off"
                    placeholder="cliente@exemplo.com"
                    aria-label="E-mail para o envio"
                    value={typed}
                    onChange={(e) => setTyped(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void enviar();
                    }}
                    data-testid="enviar-voucher-email-input"
                  />
                  <p className="text-pretty text-caption text-muted">
                    Confira o endereço com o cliente antes de enviar. O e-mail da reserva não muda.
                  </p>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Voltar
            </Button>
            <Button onClick={enviar} disabled={pending || !podeEnviar} data-testid="enviar-voucher-confirmar">
              {pending ? "Enviando…" : "Enviar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
