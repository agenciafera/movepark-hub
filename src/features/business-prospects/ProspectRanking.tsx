import * as React from "react";
import { Trophy, X } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useProspectRanking, type ProspectRankingPeriod } from "./api";
import { ProspectAvatar } from "./ProspectAvatar";
import { personLabel } from "./prospectKanban.logic";
import { RANKING_PERIODS, barWidth, countLabel, rankRows } from "./prospectRanking.logic";

const PLACE_STYLE: Record<number, string> = {
  1: "bg-warning text-canvas",
  2: "bg-ink/70 text-canvas",
  3: "bg-badge-pending-bg text-badge-pending-fg",
};

function Bar({
  pct,
  tone,
  value,
  label,
}: {
  pct: number;
  tone: string;
  value: number;
  label: string;
}) {
  return (
    <div className="flex items-center gap-2" title={label}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-soft" aria-hidden>
        <div className={cn("h-full rounded-full", tone)} style={{ width: `${pct}%` }} />
      </div>
      <span
        className="w-6 shrink-0 text-right text-caption-sm font-medium tabular-nums text-ink"
        aria-hidden
      >
        {value}
      </span>
      <span className="sr-only">{label}</span>
    </div>
  );
}

/**
 * Barra lateral com o ranking dos vendedores: foto, leads contatados e leads vendidos no período
 * (semana, mês ou desde o início). Quem vendeu mais fica em cima; empate em vendas desempata por
 * contatos. As barras são proporcionais ao maior valor da lista. Todo o time vê o ranking inteiro.
 */
export function ProspectRanking({
  userId,
  onClose,
  className,
}: {
  userId: string | null;
  onClose: () => void;
  className?: string;
}) {
  const [period, setPeriod] = React.useState<ProspectRankingPeriod>("month");
  const { data, isLoading, isError } = useProspectRanking(period);
  const rows = rankRows(data ?? []);
  const maxContacted = Math.max(0, ...rows.map((r) => r.contacted));
  const maxSold = Math.max(0, ...rows.map((r) => r.sold));

  return (
    <aside
      data-testid="prospect-ranking"
      aria-label="Ranking de vendedores"
      className={cn(
        "w-72 shrink-0 flex-col gap-3 self-start rounded-lg border border-hairline bg-canvas p-3",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy size={20} weight="fill" className="text-warning" />
          <h2 className="text-body-sm font-semibold text-ink">Ranking de vendas</h2>
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="h-7 w-7"
          aria-label="Fechar ranking"
          onClick={onClose}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div
        role="group"
        aria-label="Período do ranking"
        className="flex rounded-md bg-surface-soft p-0.5"
      >
        {RANKING_PERIODS.map((p) => (
          <button
            key={p.value}
            type="button"
            aria-pressed={period === p.value}
            onClick={() => setPeriod(p.value)}
            className={cn(
              "flex-1 rounded px-2 py-1 text-caption-sm font-medium transition-colors",
              period === p.value ? "bg-canvas text-ink shadow-tier" : "text-muted hover:text-ink",
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-4 text-caption-sm text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-mp-indigo" aria-hidden />
          Contatados
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-success" aria-hidden />
          Vendidos
        </span>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-md bg-surface-soft" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-caption-sm text-muted">Não foi possível carregar o ranking.</p>
      ) : rows.length === 0 ? (
        <p className="text-caption-sm text-muted">Ninguém no ranking ainda.</p>
      ) : (
        <ol className="flex flex-col gap-1">
          {rows.map((r) => {
            const name = personLabel(r.full_name, r.email);
            const me = r.user_id === userId;
            return (
              <li
                key={r.user_id}
                data-testid={`prospect-rank-${r.user_id}`}
                className={cn("flex items-center gap-2.5 rounded-md p-2", me && "bg-surface-soft")}
              >
                <span
                  aria-label={r.place ? `${r.place}º lugar` : "Sem colocação"}
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-caption-sm font-semibold tabular-nums",
                    PLACE_STYLE[r.place] ?? "text-muted",
                  )}
                >
                  {r.place || "-"}
                </span>
                <ProspectAvatar
                  name={name}
                  photo={r.avatar_url}
                  id={`rank-${r.user_id}`}
                  size="md"
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-body-sm font-medium text-ink">
                    {name}
                    {me && <span className="font-normal text-muted"> (você)</span>}
                  </span>
                  <Bar
                    pct={barWidth(r.contacted, maxContacted)}
                    tone="bg-mp-indigo"
                    value={r.contacted}
                    label={countLabel(r.contacted, "contatado", "contatados")}
                  />
                  <Bar
                    pct={barWidth(r.sold, maxSold)}
                    tone="bg-success"
                    value={r.sold}
                    label={countLabel(r.sold, "vendido", "vendidos")}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </aside>
  );
}
