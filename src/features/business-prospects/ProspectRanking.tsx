import * as React from "react";
import { Trophy } from "@phosphor-icons/react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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

/**
 * Cada métrica tem a cor da legenda em três lugares: o trilho no tom bem claro, o preenchimento no
 * tom cheio e o número. Assim dá para saber qual barra é qual mesmo com tudo zerado.
 */
const BAR_TONES = {
  contacted: { track: "bg-mp-indigo/15", fill: "bg-mp-indigo", text: "text-mp-indigo" },
  sold: { track: "bg-success/15", fill: "bg-success", text: "text-success" },
} as const;

function Bar({
  pct,
  kind,
  value,
  label,
}: {
  pct: number;
  kind: keyof typeof BAR_TONES;
  value: number;
  label: string;
}) {
  const tone = BAR_TONES[kind];
  return (
    <div className="flex items-center gap-2" title={label} data-testid={`rank-bar-${kind}`}>
      <div className={cn("h-2 flex-1 overflow-hidden rounded-full", tone.track)} aria-hidden>
        <div className={cn("h-full rounded-full", tone.fill)} style={{ width: `${pct}%` }} />
      </div>
      <span
        className={cn(
          "w-6 shrink-0 text-right text-caption-sm font-semibold tabular-nums",
          tone.text,
        )}
        aria-hidden
      >
        {value}
      </span>
      <span className="sr-only">{label}</span>
    </div>
  );
}

/**
 * Gaveta lateral com o ranking dos vendedores: foto, leads contatados e leads vendidos no período
 * (semana, mês ou desde o início). Começa fechada e abre pelo botão "Ranking" do cabeçalho do
 * quadro ou pela aba na borda direita da tela. Quem vendeu mais fica em cima; empate em vendas
 * desempata por contatos. As barras são proporcionais ao maior valor da lista. Todo o time vê o
 * ranking inteiro.
 */
export function ProspectRanking({
  userId,
  open,
  onOpenChange,
}: {
  userId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [period, setPeriod] = React.useState<ProspectRankingPeriod>("month");
  const { data, isLoading, isError } = useProspectRanking(period, open);
  const rows = rankRows(data ?? []);
  const maxContacted = Math.max(0, ...rows.map((r) => r.contacted));
  const maxSold = Math.max(0, ...rows.map((r) => r.sold));

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        data-testid="prospect-ranking"
        className="w-full overflow-y-auto tablet:w-[400px] desktop:w-[400px]"
      >
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <Trophy size={22} weight="fill" className="text-warning" />
            Ranking de vendas
          </SheetTitle>
          <SheetDescription>Leads contatados e vendidos por pessoa.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-4 px-6 pb-6">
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
                  period === p.value
                    ? "bg-canvas text-ink shadow-tier"
                    : "text-muted hover:text-ink",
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
                    className={cn(
                      "flex items-center gap-2.5 rounded-md p-2",
                      me && "bg-surface-soft",
                    )}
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
                        kind="contacted"
                        value={r.contacted}
                        label={countLabel(r.contacted, "contatado", "contatados")}
                      />
                      <Bar
                        pct={barWidth(r.sold, maxSold)}
                        kind="sold"
                        value={r.sold}
                        label={countLabel(r.sold, "vendido", "vendidos")}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
