import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarBlank, CaretRight } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSearchResults } from "@/features/search/useSearchResults";
import { formatBRL, formatDistance } from "@/lib/format";
import {
  filtrosDasAlternativas,
  selecionarAlternativas,
  urlDaBuscaDoDestino,
} from "./saidaDoEsgotado.logic";

type Props = {
  /** A frase do aviso ("Esgotado pro seu período."). */
  message: string;
  /** Unidade da ficha, para não se oferecer como alternativa a si mesma. */
  selfLocationId: string;
  destination: {
    code: string | null;
    public_slug: string | null;
    short_name: string | null;
    name: string;
  } | null;
  from: Date | null;
  to: Date | null;
  /** Query string da ficha: origem, cupom e veículo seguem para a busca e para a alternativa. */
  search: string;
  /** Abre o calendário do card. */
  onVerOutrasDatas: () => void;
  /**
   * Quem chegou pela origem do parceiro não ganha saída para outro estacionamento
   * (`useFichaSemNavegacao`): fica só o "Ver outras datas", e a busca nem é chamada.
   */
  semNavegacao?: boolean;
};

/**
 * O aviso de esgotado com saída: outras datas na mesma unidade e outros estacionamentos do
 * mesmo destino com vaga no mesmo período.
 *
 * As alternativas vêm de UMA chamada à busca do destino, ligada só neste estado. Se ela
 * demora, falha ou volta vazia, o link para a busca continua lá. Só a frase fica na região
 * `role="status"`: anunciar a lista inteira a cada troca de data seria ruído no leitor de tela.
 */
export function SaidaDoEsgotado({
  message,
  selfLocationId,
  destination,
  from,
  to,
  search,
  onVerOutrasDatas,
  semNavegacao = false,
}: Props) {
  const destCode = semNavegacao ? null : (destination?.code ?? null);
  const busca = useSearchResults(filtrosDasAlternativas({ esgotado: true, destCode, from, to }));
  const alternativas = selecionarAlternativas(busca.data?.results, {
    selfLocationId,
    destCode,
    search,
    from,
    to,
  });
  const urlDaBusca =
    !semNavegacao && destination
      ? urlDaBuscaDoDestino({
          destCode,
          destPublicSlug: destination.public_slug,
          search,
          from,
          to,
        })
      : null;
  const rotuloDoDestino = destination?.short_name ?? destination?.name ?? "";
  const carregando = !!destCode && busca.isLoading;
  // O card é montado duas vezes na ficha (celular e desktop): o id não pode repetir.
  const tituloId = React.useId();

  return (
    <div
      data-testid="saida-do-esgotado"
      className="mt-4 rounded-md border border-error bg-badge-cancelled-bg p-3"
    >
      <p role="status" className="text-body-sm font-semibold text-error">
        {message}
      </p>

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onVerOutrasDatas}
        className="mt-3 h-11 w-full gap-2 bg-canvas"
      >
        <CalendarBlank className="h-4 w-4" aria-hidden />
        Ver outras datas
      </Button>

      {carregando && (
        <div className="mt-3 space-y-2" aria-hidden data-testid="alternativas-carregando">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      )}

      {alternativas.length > 0 && (
        <section className="mt-3" aria-labelledby={tituloId}>
          <p id={tituloId} className="text-body-sm font-semibold text-ink">
            Com vaga no seu período
          </p>
          <ul className="mt-2 space-y-2">
            {alternativas.map((a) => (
              <li key={a.locationId}>
                <Link
                  to={a.href}
                  className="flex min-h-14 items-center justify-between gap-3 rounded-md border border-hairline bg-canvas px-3 py-2 transition-colors hover:border-mp-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                >
                  <span className="min-w-0">
                    <span className="line-clamp-1 text-body-sm font-semibold text-ink">
                      {a.nome}
                    </span>
                    <span className="block text-caption text-muted">
                      {a.vaga}
                      {a.distanceKm != null ? ` · ${formatDistance(a.distanceKm)}` : ""}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-right">
                    <span>
                      <span className="block text-body-sm font-semibold tabular-nums text-ink">
                        {formatBRL(a.total)}
                      </span>
                      <span className="block text-caption text-muted">
                        {a.days} {a.days === 1 ? "diária" : "diárias"}
                      </span>
                    </span>
                    <CaretRight className="h-4 w-4 text-muted" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {urlDaBusca && (
        <Link
          to={urlDaBusca}
          data-cta="esgotado-ver-disponiveis"
          className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-body-sm font-medium text-mp-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
        >
          <span className="text-pretty">Ver estacionamentos disponíveis em {rotuloDoDestino}</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
        </Link>
      )}
    </div>
  );
}
