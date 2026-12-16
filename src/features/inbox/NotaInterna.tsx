import * as React from "react";
import { NotePencil, Trash, UserSwitch } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAnotarConversa, useApagarNota, type NotaDaConversa } from "@/features/inbox/api";
import { quandoCompleto } from "@/features/inbox/inbox.logic";
import { userInitials } from "@/lib/initials";

/**
 * Nota interna na conversa (08/12/2026, no modelo do Chatwoot).
 *
 * A equipe anota o que aconteceu e o que foi decidido, em forma de mensagem, no meio da conversa.
 * A nota mora no Hub e nunca vai ao cliente nem à Mia. Na tela ela fica no centro e em amarelo,
 * para não ser lida como fala de ninguém. Escrever nota não exige assumir a conversa: anotar não
 * atropela a Mia.
 */
export function NotaNaConversa({
  nota,
  threadId,
  minha,
}: {
  nota: NotaDaConversa;
  threadId: string;
  minha: boolean;
}) {
  const apagar = useApagarNota();
  // Troca de atendente (16/12/2026): gravada pelo servidor. É um cartão com a foto de quem
  // assumiu, para a equipe bater o olho e saber com quem a conversa está. Ninguém apaga.
  if (nota.tipo === "assumiu") {
    const nome = nota.atendente?.nome || nota.autor;
    const detalhes = [
      nota.atendente?.anterior ? `Antes com ${nota.atendente.anterior}` : null,
      nota.atendente?.email ?? null,
    ].filter(Boolean);
    return (
      <div className="mx-auto flex w-fit max-w-[85%] items-center gap-3 rounded-lg border border-hairline bg-surface-soft px-3 py-2">
        <Avatar className="h-10 w-10">
          {nota.atendente?.foto ? <AvatarImage src={nota.atendente.foto} alt="" /> : null}
          <AvatarFallback className="bg-primary/10 font-medium text-primary">
            {userInitials(nome, nota.atendente?.email)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="text-body-sm text-ink">
            <span className="font-medium">{nome}</span> assumiu o atendimento
          </p>
          <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted">
            <UserSwitch size={12} className="shrink-0" />
            {detalhes.map((d) => (
              <span key={d}>{d} ·</span>
            ))}
            {quandoCompleto(nota.em) ? (
              <time dateTime={nota.em}>{quandoCompleto(nota.em)}</time>
            ) : null}
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto w-full max-w-[85%] rounded-md border border-warning/40 bg-badge-pending-bg px-3 py-2">
      <div className="flex items-center gap-1.5 text-[11px] text-muted">
        <NotePencil size={14} className="text-warning" />
        <span>Nota interna · {nota.autor}</span>
        {quandoCompleto(nota.em) ? (
          <time dateTime={nota.em}>· {quandoCompleto(nota.em)}</time>
        ) : null}
        {minha ? (
          <button
            type="button"
            className="ml-auto inline-flex items-center gap-1 hover:text-ink disabled:opacity-50"
            disabled={apagar.isPending}
            onClick={() => {
              if (!window.confirm("Apagar esta nota?")) return;
              apagar.mutate(
                { threadId, notaId: nota.id },
                {
                  onError: (e) =>
                    toast.error(e instanceof Error ? e.message : "Não consegui apagar a nota."),
                },
              );
            }}
          >
            <Trash size={12} />
            Apagar
          </button>
        ) : null}
      </div>
      <p className="mt-1 whitespace-pre-wrap text-body-sm text-ink">{nota.texto}</p>
    </div>
  );
}

/** A caixa de escrever nota. Enter salva; Shift+Enter quebra a linha. */
export function FormularioDeNota({ threadId }: { threadId: string }) {
  const anotar = useAnotarConversa();
  const [texto, setTexto] = React.useState("");
  // Rascunho de uma conversa não vale para a outra.
  React.useEffect(() => setTexto(""), [threadId]);

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (!t || anotar.isPending) return;
    anotar.mutate(
      { threadId, texto: t },
      {
        onSuccess: () => setTexto(""),
        onError: (err) =>
          toast.error(err instanceof Error ? err.message : "Não consegui salvar a nota."),
      },
    );
  }

  return (
    <form onSubmit={salvar} className="flex items-end gap-2">
      <Textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            salvar(e as unknown as React.FormEvent);
          }
        }}
        placeholder="Anote para a equipe. O cliente não vê."
        aria-label="Nota interna"
        maxLength={4000}
        disabled={anotar.isPending}
        rows={2}
        className="min-h-[44px] resize-none border-warning/40 bg-badge-pending-bg"
      />
      <Button type="submit" size="sm" disabled={!texto.trim() || anotar.isPending}>
        <NotePencil size={16} />
        {anotar.isPending ? "Salvando…" : "Salvar nota"}
      </Button>
    </form>
  );
}
