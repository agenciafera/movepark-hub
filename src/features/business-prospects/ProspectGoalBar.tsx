import * as React from "react";
import { toast } from "sonner";
import { GearSix, Smiley, SmileySad, Target } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  useProspectGoal,
  useProspectGoalConfig,
  useSetProspectGoal,
  type ProspectGoalPeriod,
  type ProspectGoalRow,
} from "./api";
import { personLabel } from "./prospectKanban.logic";
import {
  GOAL_PERIOD_OPTIONS,
  goalHint,
  goalProgress,
  goalSummary,
  parseGoalTarget,
} from "./prospectGoal.logic";

function GoalRow({ row, isMe }: { row: ProspectGoalRow; isMe: boolean }) {
  const { met, pct } = goalProgress(row.done, row.target);
  const name = isMe ? "Você" : personLabel(row.full_name, row.email);
  const Face = met ? Smiley : SmileySad;

  return (
    <div
      data-testid={`prospect-goal-${row.user_id}`}
      data-met={met}
      className={cn(
        "flex items-center gap-3 rounded-md border p-3",
        met ? "border-hairline bg-canvas" : "border-error/40 bg-error/5",
      )}
    >
      <Face
        size={30}
        weight="fill"
        className={cn("shrink-0", met ? "text-success" : "text-error")}
        aria-label={met ? "Meta batida" : "Meta não batida"}
        role="img"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-body-sm font-medium text-ink">{name}</span>
          <span className="shrink-0 text-body-sm tabular-nums text-ink">
            {row.done} de {row.target}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={`Meta de contatos de ${name}`}
          aria-valuemin={0}
          aria-valuemax={row.target}
          aria-valuenow={Math.min(row.done, row.target)}
          className="h-2 overflow-hidden rounded-full bg-surface-soft"
        >
          <div
            className={cn("h-full rounded-full", met ? "bg-success" : "bg-error")}
            style={{ width: `${Math.max(pct, row.done > 0 ? 4 : 0)}%` }}
          />
        </div>
        <span className={cn("text-caption-sm", met ? "text-muted" : "text-error")}>
          {goalHint(row)}
        </span>
      </div>
    </div>
  );
}

function GoalDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data: config } = useProspectGoalConfig(open);
  const save = useSetProspectGoal();
  const [period, setPeriod] = React.useState<ProspectGoalPeriod>("week");
  const [target, setTarget] = React.useState("5");

  // Preenche com a meta salva quando o diálogo abre, sem atropelar o que está sendo digitado.
  const savedPeriod = config?.period;
  const savedTarget = config?.target;
  React.useEffect(() => {
    if (open && savedPeriod && savedTarget) {
      setPeriod(savedPeriod);
      setTarget(String(savedTarget));
    }
  }, [open, savedPeriod, savedTarget]);

  const parsed = parseGoalTarget(target);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (parsed === null) return;
    try {
      await save.mutateAsync({ period, target: parsed });
      toast.success(`Meta ajustada: ${goalSummary(parsed, period)}`);
      onOpenChange(false);
    } catch {
      toast.error("Não foi possível ajustar a meta");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>Meta de contatos</DialogTitle>
            <DialogDescription>
              Vale para cada vendedor. Conta um contato por lead por dia: o botão do WhatsApp no
              painel do lead ou o registro de contato feito por fora.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="prospect-goal-target">Contatos</Label>
              <Input
                id="prospect-goal-target"
                inputMode="numeric"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                aria-invalid={parsed === null}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label id="prospect-goal-period-label">Período</Label>
              <Select value={period} onValueChange={(v) => setPeriod(v as ProspectGoalPeriod)}>
                <SelectTrigger aria-labelledby="prospect-goal-period-label">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GOAL_PERIOD_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {parsed === null && (
            <p className="text-caption-sm text-error">Digite um número de 1 a 1000.</p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={parsed === null || save.isPending}>
              Salvar meta
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Meta de contatos no topo do quadro. O vendedor vê a própria barra; o admin vê a de todo mundo
 * que prospecta e ajusta a meta. Enquanto a meta do período não foi batida, a barra fica
 * vermelha com carinha triste; batida, verde e sorrindo. Se a leitura falhar, some em silêncio:
 * a meta não pode derrubar o quadro.
 */
export function ProspectGoalBar({ isAdmin, userId }: { isAdmin: boolean; userId: string | null }) {
  const { data, isError } = useProspectGoal();
  const [editing, setEditing] = React.useState(false);

  if (isError || !data) return null;
  if (data.length === 0 && !isAdmin) return null;

  const first = data[0];
  const missed = data.filter((r) => !goalProgress(r.done, r.target).met).length;

  return (
    <section
      data-testid="prospect-goal"
      aria-label="Meta de contatos"
      className="flex flex-col gap-3 rounded-lg border border-hairline bg-surface-soft/60 p-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target size={20} className="text-ink" />
          <span className="text-body-sm font-semibold text-ink">Meta de contatos</span>
          {first && (
            <span className="text-body-sm text-muted">
              {goalSummary(first.target, first.period)} pelo WhatsApp
            </span>
          )}
          {isAdmin && data.length > 1 && missed > 0 && (
            <span className="rounded-full bg-error px-2 py-0.5 text-caption-sm font-medium text-canvas">
              {missed} abaixo da meta
            </span>
          )}
        </div>
        {isAdmin && (
          <Button
            size="sm"
            variant="ghost"
            className="gap-1.5"
            onClick={() => setEditing(true)}
            data-testid="prospect-goal-edit"
          >
            <GearSix className="h-4 w-4" />
            Ajustar meta
          </Button>
        )}
      </div>

      {data.length === 0 ? (
        <p className="text-caption-sm text-muted">
          Ninguém com meta ainda. A meta vale para os vendedores e para quem responde por algum lead
          aberto.
        </p>
      ) : (
        <div className="grid gap-2 tablet:grid-cols-2 desktop:grid-cols-3">
          {data.map((r) => (
            <GoalRow key={r.user_id} row={r} isMe={r.user_id === userId} />
          ))}
        </div>
      )}

      {isAdmin && <GoalDialog open={editing} onOpenChange={setEditing} />}
    </section>
  );
}
