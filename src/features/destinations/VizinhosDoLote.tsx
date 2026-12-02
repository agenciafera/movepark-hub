import { Link } from "react-router-dom";
import { formatDistance } from "@/lib/format";
import { textoDoPreco, type Vizinho, type VizinhosDoLote } from "./vizinhosDoLote.logic";

function Linha({ v, sufixoDistancia }: { v: Vizinho; sufixoDistancia: string | null }) {
  const detalhe = v.preco
    ? textoDoPreco(v.preco)
    : v.distanciaM != null
      ? `${formatDistance(v.distanciaM / 1000)}${sufixoDistancia ? ` ${sufixoDistancia}` : ""}`
      : null;
  return (
    <li className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3">
      <Link
        to={v.caminho}
        className="text-body-md font-medium text-ink underline-offset-2 hover:text-mp-primary hover:underline"
      >
        {v.nome}
      </Link>
      {detalhe && (
        <span className="text-pretty text-body-sm tabular-nums text-muted">{detalhe}</span>
      )}
    </li>
  );
}

/**
 * As outras unidades do aeroporto, em dois grupos (ADR-010): quem reserva online, com o preço
 * do motor, e o lote mapeado, com o preço pesquisado e a data. A lógica e o motivo estão em
 * vizinhosDoLote.logic.ts.
 */
export function VizinhosDoLoteBlock({
  vizinhos,
  heading,
  sufixoDistancia,
  className,
}: {
  vizinhos: VizinhosDoLote | null | undefined;
  heading: string;
  /** "do terminal" em aeroporto e rodoviária (`proximityAnchorLabel`). */
  sufixoDistancia: string | null;
  className?: string;
}) {
  if (!vizinhos) return null;
  const { comReserva, semReserva } = vizinhos;
  if (comReserva.length === 0 && semReserva.length === 0) return null;
  return (
    <section className={className} aria-labelledby="vizinhos-titulo">
      <h2 id="vizinhos-titulo" className="mb-4 text-balance text-display-md text-ink">
        {heading}
      </h2>
      {comReserva.length > 0 && (
        <div>
          <h3 className="text-balance text-body-md font-semibold text-ink">Com reserva online</h3>
          <ul className="mt-2 divide-y divide-hairline border-y border-hairline">
            {comReserva.map((v) => (
              <Linha key={v.caminho} v={v} sufixoDistancia={sufixoDistancia} />
            ))}
          </ul>
        </div>
      )}
      {semReserva.length > 0 && (
        <div className={comReserva.length > 0 ? "mt-6" : undefined}>
          <h3 className="text-balance text-body-md font-semibold text-ink">
            Sem reserva online, preço pesquisado por nós
          </h3>
          <ul className="mt-2 divide-y divide-hairline border-y border-hairline">
            {semReserva.map((v) => (
              <Linha key={v.caminho} v={v} sufixoDistancia={sufixoDistancia} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
