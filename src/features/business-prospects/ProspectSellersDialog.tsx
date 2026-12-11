import * as React from "react";
import { toast } from "sonner";
import { EnvelopeSimple, Trash } from "@phosphor-icons/react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useInviteProspectSeller, useProspectTeam, useRevokeProspectSeller } from "./api";
import { personLabel } from "./prospectKanban.logic";
import { SALES_PATH, sellerInviteErrorMessage, sellerInviteSuccessMessage } from "./sellers.logic";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Quem tem acesso de vendedor. O convite chega por e-mail com o link de entrada (a conta nasce no
 * convite se faltar); depois o vendedor entra pelo login normal e só vê a prospecção, em
 * `/manager/vendas`: nada de reservas, financeiro ou repasses. Só o admin abre esta janela.
 */
export function ProspectSellersDialog({ open, onOpenChange }: Props) {
  const { data: team, isLoading } = useProspectTeam();
  const invite = useInviteProspectSeller();
  const revoke = useRevokeProspectSeller();
  const [email, setEmail] = React.useState("");
  const emailId = React.useId();

  const sellers = (team ?? []).filter((m) => m.is_seller);

  async function sendInvite(value: string): Promise<boolean> {
    try {
      const r = await invite.mutateAsync(value);
      if (r.warning) toast.warning(r.warning);
      else toast.success(sellerInviteSuccessMessage(value, r.newAccount));
      return true;
    } catch (err) {
      toast.error(sellerInviteErrorMessage(err));
      return false;
    }
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!value) return;
    if (await sendInvite(value)) setEmail("");
  }

  async function handleRevoke(userId: string, name: string) {
    try {
      await revoke.mutateAsync(userId);
      toast.success(`${name} não é mais vendedor`);
    } catch {
      toast.error("Não foi possível tirar o acesso");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg grid-cols-[minmax(0,1fr)]">
        <DialogHeader>
          <DialogTitle>Vendedores</DialogTitle>
          <DialogDescription>
            O vendedor vê e move todos os leads, cria lembretes e registra apontamentos. Ele entra
            pelo login normal e cai direto em {SALES_PATH}, sem acesso ao resto do painel.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleInvite} className="flex flex-col gap-2">
          <label htmlFor={emailId} className="text-caption text-muted-steel">
            E-mail do vendedor
          </label>
          <div className="flex gap-2">
            <Input
              id={emailId}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@empresa.com"
              autoComplete="off"
              className="min-w-0 flex-1"
            />
            <Button type="submit" className="shrink-0" disabled={!email.trim() || invite.isPending}>
              {invite.isPending ? "Enviando..." : "Convidar"}
            </Button>
          </div>
          <p className="text-caption text-muted">
            A pessoa recebe um e-mail com o link para entrar. Se ainda não tem conta na Movepark, a
            conta é criada no convite.
          </p>
        </form>

        <div className="flex flex-col gap-2">
          <h3 className="text-button-sm text-ink">Com acesso</h3>
          {isLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : sellers.length === 0 ? (
            <p className="text-body-sm text-muted">Nenhum vendedor ainda.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-hairline rounded-sm border border-hairline">
              {sellers.map((m) => {
                const name = personLabel(m.full_name, m.email);
                return (
                  // Nome em cima, ações embaixo: lado a lado, nome longo mais os dois botões
                  // passavam da largura da janela e ela ganhava rolagem lateral.
                  <li key={m.user_id} className="flex min-w-0 flex-col gap-2 p-3">
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate text-body-sm font-medium text-ink">{name}</span>
                      <span className="truncate text-caption text-muted">{m.email}</span>
                    </div>
                    <div className="-ml-2 flex flex-wrap items-center gap-1">
                      {m.email && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="gap-1.5 text-muted"
                          onClick={() => sendInvite(m.email)}
                          disabled={invite.isPending}
                        >
                          <EnvelopeSimple className="h-4 w-4" />
                          Reenviar convite
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="gap-1.5 text-muted"
                        onClick={() => handleRevoke(m.user_id, name)}
                        disabled={revoke.isPending}
                      >
                        <Trash className="h-4 w-4" />
                        Tirar acesso
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
