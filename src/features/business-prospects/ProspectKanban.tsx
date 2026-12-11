import * as React from "react";
import { BellRinging, ChatText, IdentificationCard, UserCircle } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import type { ProspectStatus } from "@/types/domain";
import type { ProspectListItem } from "./api";
import {
  canMoveTo,
  daysInStage,
  groupByStage,
  reminderState,
  type ReminderState,
} from "./prospectKanban.logic";

type Props = {
  prospects: ProspectListItem[];
  onSelect: (p: ProspectListItem) => void;
  onMove: (p: ProspectListItem, target: ProspectStatus) => void;
  /** Sem permissão de escrita o card não arrasta. */
  canMove: boolean;
  now?: Date;
};

const REMINDER_TEXT: Record<ReminderState, string> = {
  atrasado: "Lembrete atrasado",
  hoje: "Lembrete hoje",
  futuro: "Lembrete",
};

function fmtDay(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function stageAge(days: number): string {
  if (days === 0) return "Nesta etapa desde hoje";
  if (days === 1) return "Há 1 dia nesta etapa";
  return `Há ${days} dias nesta etapa`;
}

/**
 * Kanban da prospecção com arrastar e soltar nativo. O movimento é livre entre etapas. No celular
 * o arrastar não existe, então a etapa também se troca pelo painel do lead.
 */
export function ProspectKanban({ prospects, onSelect, onMove, canMove, now = new Date() }: Props) {
  const columns = groupByStage(prospects);
  const [dragging, setDragging] = React.useState<ProspectListItem | null>(null);
  const [over, setOver] = React.useState<ProspectStatus | null>(null);

  function handleDrop(target: ProspectStatus) {
    const p = dragging;
    setDragging(null);
    setOver(null);
    if (p && canMoveTo(p.status, target)) onMove(p, target);
  }

  return (
    <div className="flex gap-4 overflow-x-auto pb-2" data-testid="prospect-kanban">
      {columns.map((col) => {
        const isTarget = dragging != null && canMoveTo(dragging.status, col.status);
        const isOver = over === col.status && isTarget;
        return (
          <div
            key={col.status}
            data-testid={`prospect-col-${col.status}`}
            onDragOver={(e) => {
              if (!isTarget) return;
              e.preventDefault();
              setOver(col.status);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setOver((s) => (s === col.status ? null : s));
              }
            }}
            onDrop={() => handleDrop(col.status)}
            className={cn(
              "flex w-72 shrink-0 flex-col rounded-md border border-transparent bg-surface-soft transition-colors",
              isOver && "border-mp-indigo bg-surface-pale",
              isTarget && !isOver && "border-dashed border-hairline",
            )}
          >
            <div className="flex items-center justify-between gap-2 px-3 pb-2 pt-3">
              <span className="truncate text-button-sm text-ink">{col.label}</span>
              <span className="shrink-0 rounded-sm bg-canvas px-2 py-0.5 text-caption text-muted">
                {col.prospects.length}
              </span>
            </div>

            <div className="flex min-h-[24rem] flex-col gap-2 px-2 pb-2">
              {col.prospects.length === 0 ? (
                <p className="px-2 py-6 text-center text-caption text-muted">Nenhum lead</p>
              ) : (
                col.prospects.map((p) => {
                  const rem = reminderState(p.next_reminder_at, now);
                  return (
                    <div
                      key={p.id}
                      data-testid={`prospect-card-${p.id}`}
                      draggable={canMove}
                      onDragStart={() => setDragging(p)}
                      onDragEnd={() => {
                        setDragging(null);
                        setOver(null);
                      }}
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelect(p)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelect(p);
                        }
                      }}
                      className={cn(
                        "flex flex-col gap-1 rounded-md border border-hairline bg-canvas p-3 text-left shadow-tier transition-colors hover:border-ink/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink",
                        canMove ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-body-sm font-medium text-ink">{p.nome_fantasia}</span>
                        <span className="shrink-0 rounded-sm bg-surface-soft px-1.5 py-0.5 text-caption text-muted">
                          {p.aeroporto}
                        </span>
                      </div>

                      {p.socio_admin && (
                        <span
                          data-testid={`prospect-socio-${p.id}`}
                          className="flex min-w-0 items-center gap-1 text-caption text-ink"
                        >
                          <IdentificationCard size={14} className="shrink-0 text-muted" />
                          <span className="truncate">Sócio: {p.socio_admin}</span>
                        </span>
                      )}

                      {rem && p.next_reminder_at && (
                        <span
                          data-testid={`prospect-reminder-${p.id}`}
                          className={cn(
                            "flex items-center gap-1 text-caption",
                            rem === "atrasado" && "font-medium text-error",
                            rem === "hoje" && "font-medium text-ink",
                            rem === "futuro" && "text-muted",
                          )}
                        >
                          <BellRinging size={14} />
                          {REMINDER_TEXT[rem]} · {fmtDay(p.next_reminder_at)}
                        </span>
                      )}

                      <div className="mt-1 flex items-center justify-between gap-2 text-caption text-muted">
                        <span className="flex min-w-0 items-center gap-1">
                          <UserCircle size={14} className="shrink-0" />
                          <span className="truncate">
                            {p.responsible_name ?? "Sem responsável"}
                          </span>
                        </span>
                        {p.note_count > 0 && (
                          <span className="flex shrink-0 items-center gap-1">
                            <ChatText size={14} />
                            {p.note_count}
                          </span>
                        )}
                      </div>
                      <span className="text-caption text-muted">
                        {stageAge(daysInStage(p.status_changed_at, now))}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
