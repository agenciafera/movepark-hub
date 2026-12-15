import * as React from "react";
import { toast } from "sonner";
import { Camera } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMyPhoto, useSetMyPhoto } from "./api";
import { MY_PHOTO_ACCEPT, initialsOf, myPhotoError } from "./myPhoto.logic";

/**
 * Diálogo "Minha foto", aberto pelo menu do avatar no topo do painel: mostra a foto atual (ou as
 * iniciais), deixa escolher outra ou tirar a foto e voltar às iniciais.
 */
export function MyPhotoDialog({
  open,
  onOpenChange,
  userId,
  name,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  name: string;
}) {
  const { data: photo } = useMyPhoto(userId);
  const save = useSetMyPhoto();
  const [error, setError] = React.useState<string | null>(null);
  const input = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) setError(null);
  }, [open]);

  async function apply(file: File | null) {
    setError(null);
    try {
      await save.mutateAsync({ userId, file });
      toast.success(file ? "Foto atualizada" : "Foto removida");
      onOpenChange(false);
    } catch (e) {
      setError((e as Error)?.message || "Não foi possível salvar a foto.");
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const problem = myPhotoError(file);
    if (problem) {
      setError(problem);
      return;
    }
    void apply(file);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Minha foto</DialogTitle>
          <DialogDescription>Aparece no seu avatar, nos seus leads e no ranking.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3 py-2">
          <span
            data-testid="my-photo-preview"
            className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-mp-navy text-title-sm font-semibold text-white"
          >
            {photo ? (
              <img
                src={photo}
                alt="Sua foto atual"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              initialsOf(name)
            )}
          </span>
          <p className="text-caption-sm text-muted">JPG, PNG ou WebP, até 5 MB.</p>
          {error && (
            <p role="alert" className="text-center text-caption-sm text-error">
              {error}
            </p>
          )}
        </div>
        <input
          ref={input}
          type="file"
          accept={MY_PHOTO_ACCEPT}
          className="hidden"
          onChange={onPick}
          data-testid="my-photo-input"
        />
        <DialogFooter className="tablet:justify-between gap-2">
          {photo ? (
            <Button
              type="button"
              variant="ghost"
              disabled={save.isPending}
              onClick={() => void apply(null)}
            >
              Tirar foto
            </Button>
          ) : (
            <span />
          )}
          <Button
            type="button"
            disabled={save.isPending}
            onClick={() => input.current?.click()}
            className="gap-1.5"
          >
            <Camera className="h-4 w-4" />
            {save.isPending ? "Enviando..." : photo ? "Trocar foto" : "Escolher foto"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
