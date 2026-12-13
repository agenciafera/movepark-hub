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
import { MY_PHOTO_ACCEPT, myPhotoError } from "./myPhoto.logic";
import { ProspectAvatar } from "./ProspectAvatar";
import { initials } from "./prospectKanban.logic";

/**
 * Botão "Minha foto" no cabeçalho da Prospecção: a pessoa escolhe a própria foto, que passa a
 * aparecer nos cards dos leads dela e no ranking. Também dá para tirar a foto e voltar às
 * iniciais. Sem sessão, não aparece.
 */
export function ProspectMyPhoto({ userId, name }: { userId: string | null; name: string }) {
  const { data: photo } = useMyPhoto(userId);
  const save = useSetMyPhoto();
  const [open, setOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const input = React.useRef<HTMLInputElement>(null);

  if (!userId) return null;
  const uid = userId;

  async function apply(file: File | null) {
    setError(null);
    try {
      await save.mutateAsync({ userId: uid, file });
      toast.success(file ? "Foto atualizada" : "Foto removida");
      setOpen(false);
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
    <>
      <Button
        size="sm"
        variant="outline"
        className="gap-1.5 pl-1.5"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        data-testid="prospect-my-photo"
      >
        <ProspectAvatar name={name} photo={photo ?? null} id="me" size="xs" />
        Minha foto
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Minha foto</DialogTitle>
            <DialogDescription>Aparece nos cards dos seus leads e no ranking.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-3 py-2">
            <span
              data-testid="prospect-my-photo-preview"
              className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-ink text-title-sm font-semibold text-canvas"
            >
              {photo ? (
                <img
                  src={photo}
                  alt="Sua foto atual"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                initials(name)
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
            data-testid="prospect-my-photo-input"
          />
          <DialogFooter className="sm:justify-between gap-2">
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
    </>
  );
}
