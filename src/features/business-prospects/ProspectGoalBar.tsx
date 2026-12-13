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
  useProspectGoalConfig,
  useProspectTeamGoal,
  useSetProspectGoal,
  type ProspectGoalPeriod,
} from "./api";
import {
  GOAL_PERIOD_OPTIONS,
  goalSummary,
  parseGoalTarget,
  periodElapsed,
  teamCountLabel,
  teamPace,
  teamPaceLabel,
} from "./prospectGoal.logic";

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
              Meta por pessoa. A meta da equipe no quadro é ela vezes quem tem meta. Conta um
              contato por lead por dia: o botão do WhatsApp no painel do lead ou o registro de
              contato feito por fora.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="prospect-goal-target">Contatos por pessoa</Label>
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
 * Meta da equipe no topo do quadro, em uma linha: a soma dos contatos do time contra a soma das
 * metas (meta por pessoa x quem tem meta), com o percentual atingido e um traço marcando onde a
 * barra deveria estar hoje. A barra inteira é a meta, no tom claro da cor; por cima dela vem o
 * realizado, no tom cheio da mesma cor. Verde e sorrindo quando o time está no ritmo ou bateu; vermelha e
 * triste quando está abaixo do ritmo. O desempenho de cada um fica no ranking. Só o admin ajusta a
 * meta. Se a leitura falhar, some em silêncio: a meta não pode derrubar o quadro.
 */
export function ProspectGoalBar({ isAdmin, now }: { isAdmin: boolean; now?: Date }) {
  const { data, isError } = useProspectTeamGoal();
  const [editing, setEditing] = React.useState(false);

  if (isError || data === undefined) return null;
  const empty = !data || data.people === 0;
  if (empty && !isAdmin) return null;

  const edit = isAdmin && (
    <>
      <Button
        size="sm"
        variant="ghost"
        className="h-7 shrink-0 gap-1.5 px-2"
        onClick={() => setEditing(true)}
        data-testid="prospect-goal-edit"
      >
        <GearSix className="h-4 w-4" />
        Ajustar meta
      </Button>
      <GoalDialog open={editing} onOpenChange={setEditing} />
    </>
  );

  if (empty) {
    return (
      <section
        data-testid="prospect-goal"
        aria-label="Meta da equipe"
        className="flex items-center gap-3 rounded-lg border border-hairline bg-surface-soft/60 px-3 py-1.5"
      >
        <Target size={20} className="shrink-0 text-muted" />
        <span className="flex-1 text-caption-sm text-muted">
          Ninguém com meta ainda. A meta vale para os vendedores e para quem responde por lead
          aberto.
        </span>
        {edit}
      </section>
    );
  }

  const elapsed = periodElapsed(data.period_start, data.period_end, now ?? new Date());
  const pace = teamPace(data.done, data.team_target, elapsed);
  const good = pace.met || pace.onTrack;
  const Face = good ? Smiley : SmileySad;
  const tone = good ? "text-success" : "text-error";

  return (
    <section
      data-testid="prospect-goal"
      data-on-track={good}
      aria-label="Meta da equipe"
      title={`Meta de ${goalSummary(data.target_per_person, data.period)} por pessoa, ${data.people} ${
        data.people === 1 ? "pessoa" : "pessoas"
      }`}
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-1.5",
        good ? "border-hairline bg-surface-soft/60" : "border-error/40 bg-error/5",
      )}
    >
      <Face
        size={22}
        weight="fill"
        role="img"
        aria-label={good ? "Equipe no ritmo da meta" : "Equipe abaixo do ritmo da meta"}
        className={cn("shrink-0", tone)}
      />
      <span className="text-body-sm font-semibold text-ink">Meta da equipe</span>
      <span className="text-body-sm tabular-nums text-muted">
        {teamCountLabel(data.done, data.team_target, data.period)}
      </span>
      <div
        role="progressbar"
        aria-label="Percentual da meta da equipe"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, pace.pct)}
        data-testid="prospect-goal-track"
        className={cn(
          "relative h-3 min-w-32 flex-1 rounded-full",
          good ? "bg-success/20" : "bg-error/15",
        )}
      >
        <div
          data-testid="prospect-goal-fill"
          className={cn("h-full rounded-full", good ? "bg-success" : "bg-error")}
          style={{ width: `${Math.min(100, pace.pct)}%`, minWidth: pace.pct > 0 ? 12 : 0 }}
        />
        {!pace.met && (
          <span
            data-testid="prospect-goal-pace"
            title="Onde a equipe deveria estar hoje"
            className="absolute -top-1 h-5 w-0.5 -translate-x-1/2 rounded-full bg-ink/50"
            style={{ left: `${pace.expectedPct}%` }}
          />
        )}
      </div>
      <span className={cn("w-11 text-right text-body-sm font-semibold tabular-nums", tone)}>
        {pace.pct}%
      </span>
      <span className={cn("text-caption-sm", tone)}>
        {teamPaceLabel(pace, data.period, data.period_end)}
      </span>
      {edit}
    </section>
  );
}
