import * as React from "react";
import {
  CalendarPlus,
  ChatText,
  Clock,
  CheckCircle,
  WhatsappLogo,
  XCircle,
  type Icon,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import type { ProspectStatus } from "@/types/domain";
import type { ProspectListItem } from "./api";
import { airportColor } from "./prospectAirportColors";
import { extractEmails, extractPhones } from "./prospectContact.logic";
import {
  airportKey,
  canMoveTo,
  daysInStage,
  groupByStage,
  initials,
  reminderDue,
  type DueTone,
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

/** Selo de data cheio na cor do prazo, e o "quanto falta" ao lado no mesmo tom. */
const DUE_STYLE: Record<DueTone, { pill: string; text: string }> = {
  late: { pill: "bg-error text-canvas", text: "text-error" },
  soon: { pill: "bg-warning text-canvas", text: "text-warning" },
  later: { pill: "bg-muted text-canvas", text: "text-ink" },
};

type CardProps = {
  p: ProspectListItem;
  now: Date;
  canMove: boolean;
  onSelect: (p: ProspectListItem) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
};

/**
 * Card no modelo de quadro de processos (12/12/2026): faixa de etiquetas no topo (o aeroporto,
 * na cor dele), nome em destaque, linhas de dado em texto corrido (sócio, WhatsApp, e-mail,
 * destino), selo de data do próximo lembrete com quanto falta, métricas curtas com ícone
 * colorido e o avatar do responsável no canto. O texto completo de cada métrica fica no `title`
 * e para leitor de tela.
 */
function ProspectCard({ p, now, canMove, onSelect, onDragStart, onDragEnd }: CardProps) {
  const due = reminderDue(p.next_reminder_at, now);
  // WhatsApp e e-mail são o que o comercial procura no card: o primeiro de cada.
  const phone = extractPhones(p.whatsapp_comercial)[0];
  const mail = extractEmails(p.email)[0];
  const color = airportColor(p.aeroporto);
  const days = daysInStage(p.status_changed_at, now);
  const created = fmtCreated(p.created_at);
  const destino = p.destination_name?.trim();

  return (
    <div
      data-testid={`prospect-card-${p.id}`}
      draggable={canMove}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      role="button"
      tabIndex={0}
      onClick={() => onSelect(p)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(p);
        }
      }}
      // shrink-0: na tela cheia a lista é uma coluna flex com altura fixa e rolagem; sem isso o
      // navegador espreme os cards até sobrar só a faixa do topo (overflow-hidden zera o mínimo).
      className={cn(
        "flex shrink-0 flex-col overflow-hidden rounded-lg bg-canvas text-left shadow-tier transition hover:-translate-y-px hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink",
        canMove ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
      )}
    >
      <div className="flex min-h-8 items-center justify-between gap-2 bg-surface-soft/60 px-4 py-1.5">
        <span
          data-testid={`prospect-label-${p.id}`}
          className="flex items-center gap-1.5 text-caption font-semibold"
          style={{ color: color.fg }}
          title={`Aeroporto ${airportKey(p.aeroporto)}`}
        >
          <span
            aria-hidden
            data-testid={`prospect-label-dot-${p.id}`}
            className="h-2.5 w-2.5 shrink-0 rounded-sm"
            style={{ backgroundColor: color.dot }}
          />
          {airportKey(p.aeroporto)}
        </span>
        {due?.tone === "late" && (
          <span className="rounded-sm bg-warning px-2 py-0.5 text-badge text-canvas">Atrasado</span>
        )}
      </div>

      <div className="flex flex-col gap-3 px-4 pb-4 pt-3">
        <span className="line-clamp-2 font-semibold leading-snug text-body text-ink">
          {p.nome_fantasia}
        </span>

        <div className="flex flex-col gap-0.5 text-body-sm leading-relaxed text-body">
          {p.socio_admin && (
            <span
              data-testid={`prospect-socio-${p.id}`}
              className="truncate"
              title="Sócio-administrador"
            >
              {p.socio_admin}
            </span>
          )}
          {(phone || mail) && (
            <div data-testid={`prospect-contact-${p.id}`} className="flex flex-col gap-0.5">
              {phone && (
                <span className="flex items-center gap-1.5 font-medium text-ink">
                  <WhatsappLogo size={15} weight="fill" className="shrink-0 text-success" />
                  {phone.display}
                </span>
              )}
              {mail && <span className="truncate">{mail}</span>}
            </div>
          )}
          {destino && <span className="truncate text-muted">{destino}</span>}
        </div>

        {due && p.next_reminder_at && (
          <div
            data-testid={`prospect-reminder-${p.id}`}
            className="flex items-center gap-2.5 text-body-sm font-semibold"
          >
            <span className="sr-only">Próximo lembrete:</span>
            <span className={cn("rounded-sm px-2 py-0.5 tabular-nums", DUE_STYLE[due.tone].pill)}>
              {fmtDay(p.next_reminder_at)}
            </span>
            <span className={DUE_STYLE[due.tone].text}>{due.relative}</span>
          </div>
        )}

        <div className="flex items-end justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted">
            <span
              data-testid={`prospect-stage-age-${p.id}`}
              className="flex items-center gap-1"
              title={stageAge(days)}
            >
              <Clock size={15} className="shrink-0 text-warning" />
              <span className="sr-only">{stageAge(days)}</span>
              <span aria-hidden>{days}d</span>
            </span>
            <span
              data-testid={`prospect-created-${p.id}`}
              className="flex items-center gap-1"
              title={`Cadastrado em ${created}`}
            >
              <CalendarPlus size={15} className="shrink-0 text-success" />
              <span className="sr-only">Cadastrado em </span>
              {created}
            </span>
            {p.note_count > 0 && (
              <span className="flex items-center gap-1" title={`${p.note_count} apontamentos`}>
                <ChatText size={15} className="shrink-0 text-mp-indigo" />
                {p.note_count}
              </span>
            )}
          </div>
          <Avatar name={p.responsible_name} photo={p.responsible_avatar_url} id={p.id} />
        </div>
      </div>
    </div>
  );
}

/**
 * Avatar do responsável: a foto do perfil quando há, senão as iniciais. Se a foto não carregar
 * (link do Google vencido, arquivo apagado), cai para as iniciais em vez de mostrar imagem
 * quebrada. Sem responsável, um círculo tracejado.
 */
function Avatar({ name, photo, id }: { name: string | null; photo: string | null; id: string }) {
  const label = name ?? "Sem responsável";
  const [broken, setBroken] = React.useState(false);
  const showPhoto = !!name && !!photo && !broken;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-testid={`prospect-avatar-${id}`}
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full text-caption font-semibold",
        name ? "bg-ink text-canvas" : "border border-dashed border-hairline text-muted",
      )}
    >
      {showPhoto ? (
        <img
          src={photo}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setBroken(true)}
        />
      ) : name ? (
        initials(name)
      ) : (
        "?"
      )}
    </span>
  );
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
              "flex shrink-0 flex-col rounded-lg border border-transparent bg-surface-soft transition-colors",
              // Na tela cheia as colunas dividem a largura (com piso de 16rem), para as cinco
              // caberem lado a lado; fora dela, largura fixa e rolagem lateral.
              fullscreen ? "max-h-full min-h-0 min-w-64 flex-1 basis-0" : "w-80",
              outcome?.column,
              isOver && "border-mp-indigo bg-surface-pale",
              isTarget && !isOver && "border-dashed border-hairline",
            )}
          >
            <div className="flex items-center justify-between gap-2 px-4 pb-3 pt-4">
              <span
                className={cn(
                  "flex min-w-0 items-center gap-1.5 text-title-sm",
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
                col.prospects.map((p) => (
                  <ProspectCard
                    key={p.id}
                    p={p}
                    now={now}
                    canMove={canMove}
                    onSelect={onSelect}
                    onDragStart={() => setDragging(p)}
                    onDragEnd={() => {
                      setDragging(null);
                      setOver(null);
                    }}
                  />
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
