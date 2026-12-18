import * as React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { formatBRL, formatDate, formatDistance } from "@/lib/format";
import { textoDoPreco, type Vizinho } from "./vizinhosDoLote.logic";
import { caminhoComDatas, type LadoALado } from "./fichaDoLote.logic";

/**
 * Os blocos próprios da ficha do lote mapeado (ADR-010). Só desenham: cada número chega pronto
 * de fichaDoLote.logic.ts e de vizinhosDoLote.logic.ts, calculado no loader para sair no HTML
 * do build. O motivo de cada bloco está em docs/specs/lote-mapeado-vitrine.md.
 */

/** Quantos parceiros viram cartão no topo. Os outros seguem na lista de alternativas. */
export const PARCEIROS_NO_TOPO = 3;

/**
 * O aviso de que o lote não vende pela Movepark e, colado nele, quem vende.
 *
 * Até 18/12/2026 o primeiro caminho para um parceiro vinha depois de cinco comentários do
 * Google, como link de texto. O link leva à ficha do parceiro, onde a reserva existe: esta
 * página segue sem botão de reserva do próprio lote.
 */
export function ParceirosComReserva({
  parceiros,
  referencia,
  temPreco,
  sufixoDistancia,
  onClique,
  queryDeDatas,
  className,
}: {
  /** Datas que a pessoa trouxe na URL: seguem para a ficha do parceiro. */
  queryDeDatas?: string | null;
  parceiros: Vizinho[];
  /** Como a frase chama o destino: "Viracopos (VCP)". */
  referencia: string;
  /** A página mostra preço pesquisado do lote, e o aviso diz de onde ele vem. */
  temPreco: boolean;
  sufixoDistancia: string | null;
  onClique?: (v: Vizinho, posicao: number) => void;
  className?: string;
}) {
  if (parceiros.length === 0) return null;
  return (
    <aside id="reserva-online" aria-labelledby="reserva-online-titulo" className={className}>
      <div className="rounded-lg border border-hairline bg-surface-soft p-5">
        <h2 id="reserva-online-titulo" className="text-balance text-title-sm text-ink">
          Com reserva online perto do {referencia}
        </h2>
        <p className="mt-2 text-pretty text-body-sm text-body">
          Este estacionamento não vende reserva pela Movepark.
          {temPreco ? " Os preços dele nesta página foram pesquisados por nós." : ""} Nestes você
          reserva online e o preço fecha na hora.
        </p>
        <ul className="mt-4 space-y-3">
          {parceiros.map((v, i) => (
            <li
              key={v.caminho}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md border border-hairline bg-canvas p-4"
            >
              <div className="min-w-0">
                <p className="text-body-md font-semibold text-ink">{v.nome}</p>
                {v.preco && (
                  <p className="text-pretty text-body-sm tabular-nums text-body">
                    {textoDoPreco(v.preco)}
                  </p>
                )}
                {v.distanciaM != null && (
                  <p className="text-caption-sm text-muted">
                    {formatDistance(v.distanciaM / 1000)}
                    {sufixoDistancia ? ` ${sufixoDistancia}` : ""}
                  </p>
                )}
              </div>
              <Button asChild size="sm">
                <Link
                  to={caminhoComDatas(v.caminho, queryDeDatas)}
                  aria-label={`Ver preço e reservar: ${v.nome}`}
                  onClick={() => onClique?.(v, i + 1)}
                >
                  Ver preço e reservar
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

// Rótulo curto porque o cabeçalho da coluna é estreito no celular; a frase completa sai na
// legenda embaixo da tabela. Igual à `LEGENDA_DA_COLUNA` de ficha-lote-mapeado.mjs.
const SUBTITULO: Record<LadoALado["colunas"][number]["tipo"], string> = {
  lote: "sem reserva pela Movepark",
  parceiro: "reserva online",
  oficial: "sem reserva pela Movepark",
};

/**
 * O lote ao lado de quem reserva online e do estacionamento oficial, por estadia.
 * Preço pesquisado leva a data no cabeçalho da coluna; o do parceiro é o de hoje.
 */
export function LadoALadoBlock({
  titulo,
  tabela,
  fraseDoOficial,
  blocoRef,
  className,
}: {
  titulo: string;
  tabela: LadoALado | null | undefined;
  fraseDoOficial: string | null;
  blocoRef?: React.Ref<HTMLElement>;
  className?: string;
}) {
  if (!tabela) return null;
  return (
    <section
      ref={blocoRef}
      id="lado-a-lado"
      aria-labelledby="lado-a-lado-titulo"
      className={className}
    >
      <h2 id="lado-a-lado-titulo" className="mb-4 text-balance text-display-md text-ink">
        {titulo}
      </h2>
      <div className="overflow-x-auto rounded-md border border-hairline">
        <table className="w-full border-collapse text-body-sm tabular-nums">
          <caption className="sr-only">Total da estadia em cada estacionamento</caption>
          <thead>
            <tr className="border-b border-hairline bg-surface-soft align-bottom">
              <th
                scope="col"
                className="px-3 py-3 text-left text-caption-sm font-medium text-muted tablet:px-4"
              >
                Diárias
              </th>
              {tabela.colunas.map((c) => (
                <th
                  key={c.caminho ?? "lote"}
                  scope="col"
                  className="px-3 py-3 text-right text-caption-sm font-medium text-muted tablet:px-4"
                >
                  {c.caminho ? (
                    <Link
                      to={c.caminho}
                      className="font-semibold text-ink underline-offset-2 hover:text-mp-primary hover:underline"
                    >
                      {c.nome}
                    </Link>
                  ) : (
                    <span className="font-semibold text-ink">{c.nome}</span>
                  )}
                  <span className="block font-normal">
                    {SUBTITULO[c.tipo]}
                    {c.conferidoEm ? `, pesquisado em ${formatDate(c.conferidoEm)}` : ""}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {tabela.dias.map((d, i) => (
              <tr key={d} className="border-b border-hairline-soft last:border-b-0">
                <th
                  scope="row"
                  className="whitespace-nowrap px-3 py-3 text-left font-normal text-ink tablet:px-4"
                >
                  {d === 1 ? "1 diária" : `${d} diárias`}
                </th>
                {tabela.colunas.map((c) => (
                  <td
                    key={c.caminho ?? "lote"}
                    className="whitespace-nowrap px-3 py-3 text-right text-ink tablet:px-4"
                  >
                    {c.totais[i] != null ? formatBRL(c.totais[i]!) : "não informado"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {fraseDoOficial && (
        <p className="mt-3 max-w-[68ch] text-pretty text-body-md text-body">{fraseDoOficial}</p>
      )}
      <p className="mt-3 max-w-[68ch] text-pretty text-caption-sm text-muted">
        Total da estadia, na vaga de carro mais barata de cada um. Onde há reserva online, o preço é
        o de hoje e fecha na hora. Onde diz "sem reserva pela Movepark", o estacionamento não tem
        reserva online em parceria com a Movepark. Preço pesquisado é o da tabela do estacionamento
        na data indicada e pode ter mudado.
      </p>
    </section>
  );
}

/**
 * Barra fixa do celular: leva de volta ao bloco de quem reserva online, que fica no topo.
 * Publica a própria altura em `--sticky-bar-space`, como a `ListingStickyBar`, para a bolha do
 * WhatsApp subir junto.
 */
export function BarraDeReservaOnline({ onClique }: { onClique?: () => void }) {
  const barraRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const barra = barraRef.current;
    if (!barra || typeof ResizeObserver === "undefined") return;
    const publicar = () =>
      document.documentElement.style.setProperty("--sticky-bar-space", `${barra.offsetHeight}px`);
    const observer = new ResizeObserver(publicar);
    observer.observe(barra);
    return () => {
      observer.disconnect();
      document.documentElement.style.setProperty("--sticky-bar-space", "0px");
    };
  }, []);

  return (
    <div
      ref={barraRef}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-canvas/95 px-4 pb-[max(0.75rem,var(--safe-bottom))] pt-3 backdrop-blur-sm desktop:hidden"
    >
      <Button asChild className="w-full">
        <a href="#reserva-online" onClick={onClique}>
          Ver opções com reserva online
        </a>
      </Button>
    </div>
  );
}
