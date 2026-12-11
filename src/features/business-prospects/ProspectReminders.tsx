import * as React from "react";
import { toast } from "sonner";
import { BellRinging, Trash } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  useAddProspectReminder,
  useDeleteProspectReminder,
  useSetProspectReminderDone,
  type ProspectReminder,
} from "./api";
import { reminderState } from "./prospectKanban.logic";
import { defaultReminderInput, reminderInputToIso } from "./prospectReminders.logic";

type Props = {
  prospectId: string;
  reminders: ProspectReminder[];
  now?: Date;
};

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Lembretes do lead: avisados só na tela, pelo selo do card e pelo filtro do kanban. */
export function ProspectReminders({ prospectId, reminders, now = new Date() }: Props) {
  const add = useAddProspectReminder();
  const setDone = useSetProspectReminderDone();
  const remove = useDeleteProspectReminder();
  const [when, setWhen] = React.useState(() => defaultReminderInput(now));
  const [content, setContent] = React.useState("");
  const dateId = React.useId();
  const textId = React.useId();

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const dueAt = reminderInputToIso(when);
    if (!dueAt || !content.trim()) return;
    try {
      await add.mutateAsync({ prospectId, dueAt, content: content.trim() });
      setContent("");
      setWhen(defaultReminderInput(new Date()));
      toast.success("Lembrete criado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível criar o lembrete");
    }
  }

  async function toggle(r: ProspectReminder) {
    try {
      await setDone.mutateAsync({ reminderId: r.id, done: !r.done_at });
    } catch {
      toast.error("Não foi possível atualizar o lembrete");
    }
  }

  async function handleDelete(r: ProspectReminder) {
    try {
      await remove.mutateAsync(r.id);
      toast.success("Lembrete apagado");
    } catch {
      toast.error("Não foi possível apagar o lembrete");
    }
  }

  const open = reminders.filter((r) => !r.done_at);

  return (
    <div className="rounded-md border border-hairline p-5" data-testid="prospect-reminders">
      <div className="mb-4 flex items-center gap-2">
        <BellRinging className="h-5 w-5 text-muted-steel" />
        <h3 className="text-title-sm text-ink">Lembretes</h3>
        <span className="text-body-sm text-muted">({open.length} em aberto)</span>
      </div>

      {reminders.length > 0 && (
        <ul className="mb-4 flex flex-col gap-2">
          {reminders.map((r) => {
            const st = r.done_at ? null : reminderState(r.due_at, now);
            return (
              <li
                key={r.id}
                className="flex items-start gap-3 rounded-sm bg-surface-pale p-3"
                data-testid={`reminder-${r.id}`}
              >
                <Checkbox
                  checked={!!r.done_at}
                  onCheckedChange={() => toggle(r)}
                  aria-label={r.done_at ? "Reabrir lembrete" : "Concluir lembrete"}
                  className="mt-0.5"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span
                    className={cn(
                      "whitespace-pre-wrap text-body-sm leading-relaxed",
                      r.done_at ? "text-muted line-through" : "text-ink",
                    )}
                  >
                    {r.content}
                  </span>
                  <span
                    className={cn(
                      "text-caption",
                      st === "atrasado" ? "font-medium text-error" : "text-muted-steel",
                    )}
                  >
                    {st === "atrasado" ? "Atrasado · " : st === "hoje" ? "Hoje · " : ""}
                    {fmtDateTime(r.due_at)}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 w-7 p-0 text-muted"
                  onClick={() => handleDelete(r)}
                  aria-label="Apagar lembrete"
                >
                  <Trash className="h-4 w-4" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={handleAdd} className="flex flex-col gap-3">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={dateId} className="text-caption text-muted-steel">
              Quando
            </label>
            <Input
              id={dateId}
              type="datetime-local"
              value={when}
              onChange={(e) => setWhen(e.target.value)}
              required
              className="tablet:max-w-64"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={textId} className="text-caption text-muted-steel">
              O que fazer
            </label>
            <Input
              id={textId}
              placeholder="Ligar para o sócio, mandar a proposta..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={500}
            />
          </div>
        </div>
        <Button
          type="submit"
          size="sm"
          className="self-end"
          disabled={!content.trim() || !reminderInputToIso(when) || add.isPending}
        >
          Criar lembrete
        </Button>
      </form>
    </div>
  );
}
