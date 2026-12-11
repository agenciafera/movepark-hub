import * as React from "react";
import {
  BellRinging,
  CalendarBlank,
  ChatText,
  Clock,
  CheckCircle,
  EnvelopeSimple,
  IdentificationCard,
  UserCircle,
  WhatsappLogo,
  XCircle,
  type Icon,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import type { ProspectStatus } from "@/types/domain";
import type { ProspectListItem } from "./api";
import { AirportTag } from "./ProspectAirport";
import { airportColor } from "./prospectAirportColors";
import { extractEmails, extractPhones } from "./prospectContact.logic";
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
  /** Em tela cheia a coluna ocupa a altura da janela e rola por dentro. */
  fullscreen?: boolean;
  now?: Date;
};

const REMINDER_TEXT: Record<ReminderState, string> = {
  atrasado: "Lembrete atrasado",
  hoje: "Lembrete hoje",
  futuro: "Lembrete",
};

/**
 * As duas colunas de desfecho: Fechado em verde e Perdido em vermelho, no cabeçalho e numa borda
 * no topo da coluna. Os tons são os dos badges de status do design system.
 */
const OUTCOME: Partial<
  Record<
    ProspectStatus,
    { kind: "won" | "lost"; Icon: Icon; column: string; title: string; count: string }
  >
> = {
  ganho: {
    kind: "won",
    Icon: CheckCircle,
    column: "border-t-4 border-t-success",
    title: "text-success",
    count: "bg-badge-confirmed-bg text-badge-confirmed-fg",
  },
  perdido: {
    kind: "lost",
    Icon: XCircle,
    column: "border-t-4 border-t-error",
    title: "text-error",
    count: "bg-badge-cancelled-bg text-badge-cancelled-fg",
  },
};

function fmtDay(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/** Data de cadastro do lead no card, com ano: lead antigo e lead novo não se confundem. */
function fmtCreated(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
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
export function ProspectKanban({
  prospects,
  onSelect,
  onMove,
  canMove,
  fullscreen = false,
  now = new Date(),
}: Props) {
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
    <div
      className={cn("flex gap-4 overflow-x-auto pb-3", fullscreen && "h-full items-stretch")}
      data-testid="prospect-kanban"
      data-fullscreen={fullscreen || undefined}
    >
      {columns.map((col) => {
        const isTarget = dragging != null && canMoveTo(dragging.status, col.status);
        const isOver = over === col.status && isTarget;
        const outcome = OUTCOME[col.status];
        return (
          <div
            key={col.status}
            data-testid={`prospect-col-${col.status}`}
            data-outcome={outcome?.kind}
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
              "flex w-80 shrink-0 flex-col rounded-lg border border-transparent bg-surface-soft transition-colors",
              fullscreen && "max-h-full min-h-0",
              outcome?.column,
              isOver && "border-mp-indigo bg-surface-pale",
              isTarget && !isOver && "border-dashed border-hairline",
            )}
          >
            <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-4">
              <span
                className={cn(
                  "flex min-w-0 items-center gap-1.5 text-button-sm",
                  outcome ? outcome.title : "text-ink",
                )}
              >
                {outcome && <outcome.Icon size={18} weight="fill" className="shrink-0" />}
                <span className="truncate">{col.label}</span>
              </span>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-0.5 text-caption font-medium",
                  outcome ? outcome.count : "bg-canvas text-muted",
                )}
              >
                {col.prospects.length}
              </span>
            </div>

            <div
              className={cn(
                "flex flex-col gap-3 px-3 pb-3",
                fullscreen ? "min-h-0 flex-1 overflow-y-auto" : "min-h-[24rem]",
              )}
            >
              {col.prospects.length === 0 ? (
                <p className="rounded-md border border-dashed border-hairline px-2 py-8 text-center text-caption text-muted">
                  Nenhum lead
                </p>
              ) : (
                col.prospects.map((p) => {
                  const rem = reminderState(p.next_reminder_at, now);
                  // WhatsApp e e-mail são o que o comercial procura no card: o primeiro de cada.
                  const phone = extractPhones(p.whatsapp_comercial)[0];
                  const mail = extractEmails(p.email)[0];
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
                      // Faixa lateral na cor do aeroporto: separa as praças no olho.
                      style={{ borderLeftWidth: 4, borderLeftColor: airportColor(p.aeroporto).dot }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelect(p);
                        }
                      }}
                      className={cn(
                        "flex flex-col gap-3 rounded-lg border border-hairline bg-canvas p-4 text-left shadow-tier transition hover:-translate-y-px hover:border-ink/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink",
                        canMove ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
                      )}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="line-clamp-2 font-semibold leading-normal text-body text-ink">
                          {p.nome_fantasia}
                        </span>
                        <AirportTag code={p.aeroporto} />
                      </div>

                      {(phone || mail) && (
                        <div
                          data-testid={`prospect-contact-${p.id}`}
                          className="flex flex-col gap-1.5 text-body-sm leading-relaxed text-ink"
                        >
                          {phone && (
                            <span className="flex items-center gap-1.5 font-medium">
                              <WhatsappLogo
                                size={16}
                                weight="fill"
                                className="shrink-0 text-success"
                              />
                              {phone.display}
                            </span>
                          )}
                          {mail && (
                            <span className="flex min-w-0 items-center gap-1.5">
                              <EnvelopeSimple size={16} className="shrink-0 text-muted" />
                              <span className="truncate">{mail}</span>
                            </span>
                          )}
                        </div>
                      )}

                      {(p.socio_admin || (rem && p.next_reminder_at)) && (
                        <div className="flex flex-col items-start gap-2.5">
                          {p.socio_admin && (
                            <span
                              data-testid={`prospect-socio-${p.id}`}
                              className="flex w-full min-w-0 items-center gap-1.5 text-body-sm leading-relaxed text-body"
                            >
                              <IdentificationCard size={16} className="shrink-0 text-muted" />
                              <span className="truncate">Sócio: {p.socio_admin}</span>
                            </span>
                          )}

                          {rem && p.next_reminder_at && (
                            <span
                              data-testid={`prospect-reminder-${p.id}`}
                              className={cn(
                                "flex items-center gap-1 rounded-full px-2.5 py-1 text-caption font-medium",
                                rem === "atrasado" &&
                                  "bg-badge-cancelled-bg text-badge-cancelled-fg",
                                rem === "hoje" && "bg-badge-active-bg text-badge-active-fg",
                                rem === "futuro" && "bg-surface-soft text-muted",
                              )}
                            >
                              <BellRinging size={14} />
                              {REMINDER_TEXT[rem]} · {fmtDay(p.next_reminder_at)}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex flex-col gap-2 border-t border-hairline pt-3 text-caption leading-relaxed text-muted">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <UserCircle size={16} className="shrink-0" />
                            <span className={cn("truncate", p.responsible_name && "text-ink")}>
                              {p.responsible_name ?? "Sem responsável"}
                            </span>
                          </span>
                          {p.note_count > 0 && (
                            <span
                              className="flex shrink-0 items-center gap-1"
                              title={`${p.note_count} apontamentos`}
                            >
                              <ChatText size={16} />
                              {p.note_count}
                            </span>
                          )}
                        </div>
                        <span className="flex items-center gap-1.5">
                          <Clock size={16} className="shrink-0" />
                          {stageAge(daysInStage(p.status_changed_at, now))}
                        </span>
                        <span
                          data-testid={`prospect-created-${p.id}`}
                          className="flex items-center gap-1.5"
                        >
                          <CalendarBlank size={16} className="shrink-0" />
                          Cadastrado em {fmtCreated(p.created_at)}
                        </span>
                      </div>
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
