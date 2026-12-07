import * as React from "react";
import { ArrowSquareOut, CaretRight, MapPin } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { formatDistance } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useLocationTerminals, type TerminalDistance } from "./api";
import { fraseDoTransfer, hrefDoTrajeto } from "./terminalDistances.logic";

/** O que o diálogo de cada terminal precisa saber da unidade. Tudo opcional: sem dado, sem frase. */
export type ContextoDaUnidade = {
  latitude?: number | null;
  longitude?: number | null;
  /** Nome do aeroporto, para o trajeto do Google chegar no terminal certo. */
  destinoNome?: string | null;
  shuttleToTerminalMinutes?: number | null;
  shuttleFrequencyMinutes?: number | null;
};

/**
 * Apresentação pura, o que facilita o teste. Renderiza nada quando não há terminais.
 *
 * Cada chip é um botão que abre a explicação do terminal: a distância em linha reta, a van
 * quando a unidade informa, e o trajeto no Google Maps. Os chips eram tocados sem resposta
 * (Clarity, nov/2026).
 */
export function TerminalDistancesView({
  terminals,
  unidade = {},
}: {
  terminals: TerminalDistance[];
  unidade?: ContextoDaUnidade;
}) {
  const [aberto, setAberto] = React.useState<TerminalDistance | null>(null);
  if (terminals.length === 0) return null;

  const transfer = fraseDoTransfer(
    unidade.shuttleToTerminalMinutes ?? null,
    unidade.shuttleFrequencyMinutes ?? null,
  );
  const trajeto = aberto
    ? hrefDoTrajeto({
        latitude: unidade.latitude ?? null,
        longitude: unidade.longitude ?? null,
        terminal: aberto.point_name,
        destino: unidade.destinoNome ?? null,
      })
    : null;

  return (
    <div className="space-y-3">
      <h3 className="text-title-sm text-ink">Distância aos terminais</h3>
      <ul className="flex flex-wrap gap-2">
        {terminals.map((t) => (
          <li key={t.point_name}>
            <button
              type="button"
              onClick={() => setAberto(t)}
              aria-haspopup="dialog"
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-md border px-3 py-1.5 text-left text-body-sm transition-colors hover:bg-surface-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink",
                t.is_nearest
                  ? "border-mp-primary/40 bg-mp-pale text-ink hover:bg-mp-pale"
                  : "border-hairline text-muted",
              )}
            >
              <MapPin
                className={cn("h-3.5 w-3.5", t.is_nearest ? "text-mp-primary" : "text-muted-soft")}
              />
              <span className="font-medium text-ink">{t.point_name}</span>
              <span>· {formatDistance(t.distance_km)}</span>
              {t.is_nearest && (
                <span className="ml-0.5 rounded-sm bg-mp-primary/10 px-2 py-0.5 text-caption font-bold text-mp-primary">
                  mais perto
                </span>
              )}
              <CaretRight className="h-3.5 w-3.5 text-muted-soft" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <p className="text-caption text-muted">
        Distância em linha reta. Não representa o tempo de transfer, que pode variar.
      </p>

      <Dialog open={aberto != null} onOpenChange={(v) => !v && setAberto(null)}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-md tablet:w-full">
          {aberto && (
            <>
              <DialogHeader>
                <DialogTitle className="text-title-md">
                  {aberto.point_name} a {formatDistance(aberto.distance_km)}
                </DialogTitle>
                <DialogDescription>
                  Distância em linha reta entre o estacionamento e o terminal. O trajeto de
                  carro ou de van é maior.
                </DialogDescription>
              </DialogHeader>
              {transfer && <p className="text-pretty text-body-md text-body">{transfer}</p>}
              {trajeto && (
                <Button variant="secondary" size="sm" asChild className="w-fit">
                  <a href={trajeto} target="_blank" rel="noreferrer">
                    <ArrowSquareOut className="h-4 w-4" />
                    Ver trajeto no Google Maps
                  </a>
                </Button>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Container: lê a proximidade por terminal da unidade (PRD-09 · DAT-05). */
export function TerminalDistances({
  locationId,
  unidade,
}: {
  locationId: string;
  unidade?: ContextoDaUnidade;
}) {
  const { data } = useLocationTerminals(locationId);
  return <TerminalDistancesView terminals={data ?? []} unidade={unidade} />;
}
