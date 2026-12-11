import * as React from "react";
import { toast } from "sonner";
import { Trash } from "@phosphor-icons/react";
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
import { useGrantProspectSeller, useProspectTeam, useRevokeProspectSeller } from "./api";
import { personLabel } from "./prospectKanban.logic";
import { SALES_PATH, loginAddress, sellerGrantErrorMessage } from "./sellers.logic";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Quem tem acesso de vendedor. O vendedor entra pelo login normal e só vê a prospecção, em
 * `/manager/vendas`; nada de reservas, financeiro ou repasses. Só o admin abre esta janela.
 */
export function ProspectSellersDialog({ open, onOpenChange }: Props) {
  const { data: team, isLoading } = useProspectTeam();
  const grant = useGrantProspectSeller();
  const revoke = useRevokeProspectSeller();
  const [email, setEmail] = React.useState("");
  const emailId = React.useId();

  const sellers = (team ?? []).filter((m) => m.is_seller);

  async function handleGrant(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!value) return;
    try {
      await grant.mutateAsync(value);
      setEmail("");
      toast.success("Acesso de vendedor liberado");
    } catch (err) {
      toast.error(sellerGrantErrorMessage(err));
    }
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Vendedores</DialogTitle>
          <DialogDescription>
            O vendedor vê e move todos os leads, cria lembretes e registra apontamentos. Ele entra
            pelo login normal e cai direto em {SALES_PATH}, sem acesso ao resto do painel.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleGrant} className="flex flex-col gap-2">
          <label htmlFor={emailId} className="text-caption text-muted-steel">
            E-mail da conta do vendedor
          </label>
          <div className="flex gap-2">
            <Input
              id={emailId}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@empresa.com"
              autoComplete="off"
            />
            <Button type="submit" disabled={!email.trim() || grant.isPending}>
              Dar acesso
            </Button>
          </div>
          <p className="text-caption text-muted">
            A conta precisa existir: peça para a pessoa entrar uma vez em {loginAddress()} antes.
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
                  <li key={m.user_id} className="flex items-center justify-between gap-2 p-3">
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate text-body-sm text-ink">{name}</span>
                      <span className="truncate text-caption text-muted">{m.email}</span>
                    </div>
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
