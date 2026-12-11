import { cn } from "@/lib/utils";
import { airportColor } from "./prospectAirportColors";
import { airportKey } from "./prospectKanban.logic";

/** Etiqueta do aeroporto na cor dele: card do kanban e lista. */
export function AirportTag({ code, className }: { code: string; className?: string }) {
  const c = airportColor(code);
  return (
    <span
      data-testid="airport-tag"
      className={cn("shrink-0 rounded-sm px-1.5 py-0.5 text-caption font-medium", className)}
      style={{ backgroundColor: c.bg, color: c.fg }}
    >
      {airportKey(code)}
    </span>
  );
}

type FilterProps = {
  airports: { code: string; count: number }[];
  selected: string[];
  onToggle: (code: string) => void;
  onAll: () => void;
};

/**
 * Um botão por aeroporto, na cor dele, com a quantidade de leads. Vários podem ficar ligados ao
 * mesmo tempo; nenhum ligado é "Todos".
 */
export function AirportFilter({ airports, selected, onToggle, onAll }: FilterProps) {
  const none = selected.length === 0;
  return (
    <div
      role="group"
      aria-label="Filtrar por aeroporto"
      className="flex flex-wrap items-center gap-2"
    >
      <span className="text-caption text-muted">Aeroportos</span>
      <button
        type="button"
        aria-pressed={none}
        onClick={onAll}
        className={cn(
          "rounded-full border px-3 py-1 text-caption font-medium transition-colors",
          none
            ? "border-ink bg-ink text-on-primary"
            : "border-hairline bg-canvas text-ink hover:border-ink/40",
        )}
      >
        Todos
      </button>
      {airports.map(({ code, count }) => {
        const c = airportColor(code);
        const on = selected.includes(code);
        return (
          <button
            key={code}
            type="button"
            aria-pressed={on}
            data-testid={`airport-filter-${code}`}
            onClick={() => onToggle(code)}
            className="flex items-center gap-1.5 rounded-full border px-3 py-1 text-caption font-medium transition-colors"
            style={
              on
                ? { backgroundColor: c.bg, borderColor: c.fg, color: c.fg }
                : { borderColor: "hsl(var(--hairline))", color: "hsl(var(--ink))" }
            }
          >
            <span
              aria-hidden
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: c.dot }}
            />
            {code}
            <span className="opacity-70">{count}</span>
          </button>
        );
      })}
    </div>
  );
}
