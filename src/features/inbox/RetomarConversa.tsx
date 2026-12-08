import * as React from "react";
import { ArrowCounterClockwise, CircleNotch } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useRetomarConversa, type JanelaDoWhatsApp } from "@/features/inbox/api";
import { BOTOES_DA_RETOMADA, previaDaRetomada } from "@/features/inbox/retomada.logic";
import { quandoCompleto } from "@/features/inbox/inbox.logic";

/**
 * Fora da janela de 24 horas o WhatsApp recusa texto livre. No lugar da caixa de resposta, a
 * tela mostra o modelo aprovado que chama o cliente de volta (07/12/2026). O nome vem da
 * reserva e dá para corrigir antes de mandar.
 */
export function RetomarConversa({
  threadId,
  janela,
  nomeSugerido,
}: {
  threadId: string;
  janela: JanelaDoWhatsApp;
  nomeSugerido: string;
}) {
  const retomar = useRetomarConversa();
  const [nome, setNome] = React.useState(nomeSugerido);
  // Outra conversa, outro cliente: o nome digitado não vale para ela.
  React.useEffect(() => setNome(nomeSugerido), [threadId, nomeSugerido]);

  function mandar(e: React.FormEvent) {
    e.preventDefault();
    if (!nome.trim() || retomar.isPending) return;
    retomar.mutate(
      { threadId, nome: nome.trim() },
      {
        onSuccess: () => toast.success("Mensagem enviada. Quando o cliente tocar num botão, a conversa abre de novo."),
        onError: (err) => toast.error(err instanceof Error ? err.message : "Não consegui mandar a mensagem."),
      },
    );
  }

  return (
    <form onSubmit={mandar} className="flex flex-col gap-2 border-t border-neutral-200 p-3" aria-label="Retomar conversa">
      <p className="text-body-sm text-ink">
        {janela.ultimaDoCliente
          ? `O cliente escreveu pela última vez em ${quandoCompleto(janela.ultimaDoCliente)}. Passadas 24 horas, o WhatsApp só aceita mensagem com modelo aprovado.`
          : "O cliente ainda não escreveu nesta conversa. Pelo WhatsApp, a primeira mensagem tem que ser um modelo aprovado."}
      </p>
      <div className="rounded-md border border-hairline bg-surface-soft px-3 py-2 text-body-sm text-ink">
        <p className="text-pretty">{previaDaRetomada(nome)}</p>
        <p className="mt-2 flex flex-wrap gap-1.5">
          {BOTOES_DA_RETOMADA.map((b) => (
            <span key={b} className="rounded-full border border-hairline bg-white px-2.5 py-0.5 text-caption text-muted">
              {b}
            </span>
          ))}
        </p>
      </div>
      <div className="flex items-end gap-2">
        <label className="flex flex-1 flex-col gap-1 text-caption text-muted">
          Nome do cliente
          <Input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Primeiro nome"
            maxLength={60}
            disabled={retomar.isPending}
          />
        </label>
        <Button type="submit" size="sm" disabled={!nome.trim() || retomar.isPending}>
          {retomar.isPending ? (
            <CircleNotch size={16} className="animate-spin" />
          ) : (
            <ArrowCounterClockwise size={16} />
          )}
          {retomar.isPending ? "Enviando…" : "Retomar conversa"}
        </Button>
      </div>
    </form>
  );
}
