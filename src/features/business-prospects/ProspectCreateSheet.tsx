import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useSaveBusinessProspect } from "./api";
import { ProspectForm } from "./ProspectForm";
import {
  saveErrorMessage,
  toFormValues,
  toSavePayload,
  type ProspectFormValues,
} from "./prospectForm.logic";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/** Cadastro manual de lead, para o que chega fora da planilha de importação. */
export function ProspectCreateSheet({ open, onOpenChange }: Props) {
  const save = useSaveBusinessProspect();

  async function handleCreate(values: ProspectFormValues) {
    try {
      await save.mutateAsync(toSavePayload(values));
      toast.success("Lead criado");
      onOpenChange(false);
    } catch (err) {
      toast.error(saveErrorMessage(err));
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full max-w-2xl overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Novo lead</SheetTitle>
        </SheetHeader>
        {/* Montado só aberto: cada abertura começa com o formulário vazio. */}
        {open && (
          <div className="px-6 pb-8 pt-2">
            <ProspectForm
              defaultValues={toFormValues(null)}
              submitLabel="Criar lead"
              saving={save.isPending}
              onSubmit={handleCreate}
              onCancel={() => onOpenChange(false)}
            />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
