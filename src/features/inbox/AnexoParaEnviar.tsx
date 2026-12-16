import * as React from "react";
import { FileText, Paperclip, X } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  TIPOS_ACEITOS,
  ehImagem,
  nomeDoAnexo,
  problemaDoAnexo,
  tamanhoLegivel,
} from "./anexoParaEnviar.logic";

/**
 * Confere o arquivo escolhido (ou colado) e avisa na hora se não serve. Devolve o arquivo
 * aceito ou null.
 */
export function aceitarAnexo(f: File | null | undefined): File | null {
  if (!f) return null;
  const problema = problemaDoAnexo(f);
  if (problema) {
    toast.error(problema);
    return null;
  }
  return f;
}

/** O clipe que abre o seletor de arquivo (16/12/2026). */
export function BotaoDeAnexar({
  onEscolher,
  disabled,
}: {
  onEscolher: (f: File) => void;
  disabled?: boolean;
}) {
  const entrada = React.useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={entrada}
        type="file"
        accept={TIPOS_ACEITOS}
        className="hidden"
        data-testid="anexo-da-resposta"
        onChange={(e) => {
          const f = aceitarAnexo(e.target.files?.[0]);
          // Limpa para escolher o mesmo arquivo de novo depois de remover.
          e.target.value = "";
          if (f) onEscolher(f);
        }}
      />
      <Button
        type="button"
        size="icon"
        variant="secondary"
        aria-label="Anexar arquivo ou imagem"
        title="Anexar imagem (JPG, PNG até 5 MB) ou arquivo (PDF, Word, Excel até 10 MB)"
        disabled={disabled}
        onClick={() => entrada.current?.click()}
      >
        <Paperclip size={18} />
      </Button>
    </>
  );
}

/** O arquivo escolhido, antes de enviar: miniatura ou ícone, nome, tamanho e remover. */
export function AnexoEscolhido({ arquivo, onRemover }: { arquivo: File; onRemover: () => void }) {
  const [miniatura, setMiniatura] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!ehImagem(arquivo.type)) return setMiniatura(null);
    const url = URL.createObjectURL(arquivo);
    setMiniatura(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);

  return (
    <div className="flex items-center gap-2.5 rounded-md border border-hairline bg-surface-soft p-2">
      {miniatura ? (
        <img src={miniatura} alt="" className="h-12 w-12 shrink-0 rounded object-cover" />
      ) : (
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded bg-surface-strong text-muted">
          <FileText size={22} />
        </span>
      )}
      <span className="min-w-0 flex-1 text-caption">
        <span className="block truncate text-ink">{nomeDoAnexo(arquivo)}</span>
        <span className="text-muted">
          {tamanhoLegivel(arquivo.size)} · o texto abaixo vai como legenda
        </span>
      </span>
      <button
        type="button"
        aria-label="Remover anexo"
        title="Remover anexo"
        className="shrink-0 rounded p-1 text-muted hover:text-ink"
        onClick={onRemover}
      >
        <X size={16} />
      </button>
    </div>
  );
}
