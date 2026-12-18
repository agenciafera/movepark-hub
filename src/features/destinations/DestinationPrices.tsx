import * as React from "react";
import { Link } from "react-router-dom";

import { useLocale, useTextos } from "@/lib/LocaleContext";
import { nomeDaVaga } from "@/lib/i18nVaga";

import { RatingBadge } from "@/features/reviews/RatingStars";
import { formatBRL, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  listingPath,
  sortRowsByPeriod,
} from "@/features/price-index/priceIndex.logic";

import type {
  DestinoPrices,
  MarketSuperlatives,
  PesquisadoRow,
  ProximityRow,
} from "./destinoPrices.logic";
import { DESTINO_DURATIONS, pesquisadoSummary } from "./destinoPrices.logic";
import { caminhoPrecos } from "@/lib/urls";
import { menorPorDia } from "@/lib/menor-por-dia.mjs";

/**
 * A tabela de preços da página de destino e a lista de proximidade.
 *
 * Os dois blocos saem no HTML do build, com os números do motor. Antes disso a
 * página respondia "quanto custa" só em prosa dentro de um accordion de FAQ, e a
 * consulta de preço é justamente a de maior intenção comercial do destino.
 *
 * O layout difere do de /precos/<slug> de propósito (lá a tabela é o produto da
 * página, aqui é uma seção dela). Os NÚMEROS vêm do mesmo `buildMatrix`, então as
 * duas páginas não conseguem divergir.
 */

type Props = {
  /** Matriz do motor. Nula em destino sem unidade vendável, que é a maioria. */
  prices: DestinoPrices | null;
  /** Data em que o build consultou o motor. Nula junto com `prices`. */
  generatedAt: string | null;
  /**
   * Lote mapeado com preço PESQUISADO por nós (ADR-009/ADR-010): entra na mesma tabela,
   * num grupo próprio, sem link de reserva e com a data da pesquisa ao lado. É o que faz
   * a tabela existir nos 21 destinos que ainda não têm parceiro.
   */
  pesquisados: PesquisadoRow[];
  /** Slug do destino, para o link da tabela completa. */
  destinationSlug: string;
  /**
   * Como a página chama o destino ("Viracopos (VCP)"). Com ele, e com lote pesquisado na
   * tabela, o link da tabela completa passa a dizer para onde leva: o comparador de preços
   * dos parceiros daquele aeroporto.
   */
  destinationLabel?: string;
  heading: string;
};

/** O período que abre a seção. 7 diárias é a compra mais comum. */
const PERIODO_PADRAO = 7;

export function DestinationPriceTable({
  prices,
  generatedAt,
  pesquisados,
  destinationSlug,
  destinationLabel,
  heading,
}: Props) {
  const T = useTextos();
  const locale = useLocale();
  const matrix = prices?.matrix ?? null;
  const summary = prices?.summary ?? null;
  const longStay = prices?.longStay ?? null;
  const lastUpdated = prices?.lastUpdated ?? null;
  const dias = matrix?.days ?? DESTINO_DURATIONS;
  const [periodo, setPeriodo] = React.useState(
    dias.includes(PERIODO_PADRAO) ? PERIODO_PADRAO : (dias[0] ?? PERIODO_PADRAO),
  );
  const grupoId = React.useId();

  const linhasParceiro = matrix?.rows ?? [];
  if (linhasParceiro.length === 0 && pesquisados.length === 0) return null;
  const temMinStay = linhasParceiro.some((r) => r.cells.some((c) => c.minStayDays != null));
  const temBalcao = linhasParceiro.some((r) => r.cells.some((c) => c.oldTotal != null));
  const linhas = sortRowsByPeriod(linhasParceiro, periodo);
  const soPesquisa = linhasParceiro.length === 0;
  // A resposta curta da pesquisa só aparece quando não há parceiro. Com parceiro, a
  // resposta curta é a nossa oferta, e duas respostas para "quanto custa" na mesma tela
  // seriam duas verdades.
  const respostaPesquisa = soPesquisa ? pesquisadoSummary(pesquisados, dias) : null;
  const porDia = summary
    ? menorPorDia(
        summary.byDuration.map((d) => ({
          days: d.days,
          total: d.from,
          onde: d.unitLabel,
          vaga: nomeDaVaga(locale, d.parkingTypeCode, d.parkingTypeName),
        })),
      )
    : null;

  return (
    <>
      <div className="flex max-w-[68ch] flex-col gap-2">
        <h2 className="text-balance text-display-2xl text-ink">{heading}</h2>
        <p className="text-pretty text-body-md text-body">
          {soPesquisa
            ? T.escolhaDuracao(true)
            : T.escolhaDuracao(false)}
        </p>
        {/* A data no topo, e não só no rodapé miúdo. Em 26/11/2026 os comparadores da mesma
            SERP mostravam "conferido em 17/11" e "atualizado hoje" acima da tabela, e a data é
            o primeiro critério que buscador e IA usam para escolher a fonte de um preço. O
            preço do parceiro é o do motor no build, então a data é a do build. */}
        {generatedAt && !soPesquisa && (
          <p className="text-body-sm font-medium text-ink">
            {T.conferidoEm} <time dateTime={generatedAt}>{formatDate(generatedAt)}</time>.
          </p>
        )}
      </div>

      {/* Resposta rápida: o menor preço por duração, extraível por buscador e IA
          sem depender de ler a tabela inteira. */}
      {respostaPesquisa && (
        <div className="mt-6 rounded-lg bg-canvas p-5 tablet:p-6">
          <p className="text-body-md text-body">
            <strong className="font-semibold text-ink">{T.diariaMaisBarata}</strong>{" "}
            {formatBRL(respostaPesquisa.total)} no {respostaPesquisa.label}, preço pesquisado em{" "}
            <time dateTime={respostaPesquisa.researchedAt}>
              {formatDate(respostaPesquisa.researchedAt)}
            </time>
            . Confirme no local antes de ir.
          </p>
        </div>
      )}

      {summary != null && summary.byDuration.length > 0 && (
        <div className="mt-6 rounded-lg bg-canvas p-5 tablet:p-6">
          {/* O menor preço por dia abre a resposta: é o número que responde "qual o menor
              preço" (em GRU, o pacote de 30 diárias da Pare Seguro). Na duração de 1 diária
              ele já é a primeira linha da lista, então não se repete. */}
          {porDia && porDia.days > 1 && (
            <p className="mb-3 text-body-md text-body">
              <strong className="font-semibold text-ink">{T.menorPorDiaRotulo}</strong>{" "}
              {T.menorPorDia({
                valor: formatBRL(porDia.perDay),
                onde: porDia.onde,
                vaga: porDia.vaga,
                dias: porDia.days,
                total: formatBRL(porDia.total),
              })}
            </p>
          )}
          <ul className="space-y-2">
            {summary.byDuration.map((s) => (
              <li key={s.days} className="text-body-md text-body">
                {T.aPartirDe({
                  duracao: T.duracao(s.days),
                  valor: formatBRL(s.from),
                  onde: s.unitLabel,
                  vaga: nomeDaVaga(locale, s.parkingTypeCode, s.parkingTypeName),
                  porDia: s.days > 1 ? formatBRL(s.fromPerDay) : undefined,
                })}
              </li>
            ))}
          </ul>
          {longStay && (
            <p className="mt-3 text-body-md text-body">
              {T.quedaPorPermanencia({
                onde: longStay.unitLabel,
                de: formatBRL(longStay.perDayFrom),
                para: formatBRL(longStay.perDayTo),
                pct: longStay.dropPct,
                deDias: longStay.fromDays,
                paraDias: longStay.toDays,
              })}
            </p>
          )}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex flex-col gap-1.5">
          <span id={grupoId} className="text-caption font-semibold text-ink">
            {T.mostrarPrecoDe}
          </span>
          <div role="group" aria-labelledby={grupoId} className="flex flex-wrap gap-2">
            {dias.map((d) => {
              const on = d === periodo;
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPeriodo(d)}
                  className={cn(
                    "rounded-full border px-4 py-2.5 text-button-sm transition",
                    on
                      ? "border-mp-navy bg-mp-navy text-white"
                      : "border-hairline bg-canvas text-body hover:border-mp-navy",
                  )}
                >
                  {T.duracao(d)}
                </button>
              );
            })}
          </div>
        </div>
        <span className="text-caption-sm text-muted">
          {T.totalDoPeriodo(soPesquisa)}
        </span>
      </div>

      {/* Tabela no desktop, cartão empilhado no mobile: o mesmo desenho que a página já
          usava, porque três colunas de número em 375px cortam justamente o preço.

          O período inativo continua no DOM, escondido: a página é pré-renderizada num
          período só, e desmontar os outros tiraria a maior parte dos preços do HTML que
          buscador e crawler de IA leem. A classe de display é condicional (`hidden` ou
          `block tablet:table-cell`), e não o atributo `hidden`, porque o atributo perde
          para qualquer `tablet:table-cell` que venha de media query. */}
      <div className="mt-4 rounded-md tablet:border tablet:border-hairline tablet:bg-canvas">
        <table className="block w-full border-collapse tablet:table">
          <caption className="sr-only">
            {soPesquisa
              ? T.legendaTabela(true)
              : T.legendaTabela(false)}
          </caption>
          <thead className="hidden tablet:table-header-group">
            <tr className="border-b border-hairline">
              <th
                scope="col"
                className="px-5 py-3 text-left text-caption-sm font-medium text-muted"
              >
                {T.colunaEstacionamento}
              </th>
              {dias.map((d) => (
                <React.Fragment key={d}>
                  <th
                    scope="col"
                    className={cn(
                      "px-5 py-3 text-right text-caption-sm font-medium text-muted",
                      d !== periodo && "hidden",
                    )}
                  >
                    {T.totalDuracao(d)}
                  </th>
                  <th
                    scope="col"
                    className={cn(
                      "px-5 py-3 text-right text-caption-sm font-medium text-muted",
                      d !== periodo && "hidden",
                    )}
                  >
                    {T.porDiariaColuna}
                  </th>
                </React.Fragment>
              ))}
            </tr>
          </thead>
          <tbody className="block space-y-3 tablet:table-row-group tablet:space-y-0">
            {linhas.map((row) => {
              const melhor = row.cells.find((c) => c.days === periodo)?.isCheapest ?? false;
              return (
                <tr
                  key={row.key}
                  className={cn(
                    "grid grid-cols-2 gap-x-4 gap-y-3 rounded-md border border-hairline bg-canvas p-4",
                    "tablet:table-row tablet:border-0 tablet:border-b tablet:border-hairline-soft tablet:p-0 tablet:last:border-b-0",
                    melhor && "bg-mp-pale",
                  )}
                >
                  <th
                    scope="row"
                    className="col-span-2 text-left align-top font-normal tablet:table-cell tablet:px-5 tablet:py-4"
                  >
                    <span className="flex flex-wrap items-center gap-2">
                      <Link
                        to={listingPath(row.unit)}
                        className="text-title-md text-ink underline-offset-2 hover:text-mp-primary hover:underline"
                      >
                        {row.label}
                      </Link>
                      {melhor && (
                        <span className="rounded-full bg-mp-teal px-2 py-0.5 text-badge uppercase tracking-[0.4px] text-mp-navy">
                          {T.melhorPreco}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-caption-sm text-muted">
                      {nomeDaVaga(locale, row.unit.parking_type_code, row.unit.parking_type_name)}
                    </span>
                  </th>

                  {row.cells.map((cell) => {
                    const ativo = cell.days === periodo;
                    return (
                      <React.Fragment key={cell.days}>
                        <td
                          className={cn(
                            ativo
                              ? "block align-top tablet:table-cell tablet:px-5 tablet:py-4 tablet:text-right"
                              : "hidden",
                          )}
                        >
                          <span className="block text-caption-sm text-muted tablet:hidden">
                            {T.totalDuracao(cell.days)}
                          </span>
                          {cell.total != null ? (
                            <>
                              <span className="block text-display-sm tabular-nums text-ink">
                                {formatBRL(cell.total)}
                              </span>
                              {cell.oldTotal != null && (
                                <span className="block text-caption-sm tabular-nums text-muted-soft line-through">
                                  {formatBRL(cell.oldTotal)}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="block text-caption-sm text-muted">
                              {cell.minStayDays != null
                                ? T.entradaMinima(cell.minStayDays)
                                : T.verNaPagina}
                            </span>
                          )}
                        </td>
                        <td
                          className={cn(
                            ativo
                              ? "block text-right align-top tablet:table-cell tablet:px-5 tablet:py-4"
                              : "hidden",
                          )}
                        >
                          <span className="block text-caption-sm text-muted tablet:hidden">
                            {T.porDiariaColuna}
                          </span>
                          {cell.total != null ? (
                            <>
                              <span className="block text-title-md tabular-nums text-ink">
                                {formatBRL(cell.perDay ?? cell.total)}
                                {cell.days > 1 && <span className="sr-only"> {T.porDiaria}</span>}
                              </span>
                              {cell.economyPct != null && (
                                <span className="block text-caption-sm font-medium text-success">
                                  {cell.economyPct}% menor online
                                </span>
                              )}
                            </>
                          ) : null}
                        </td>
                      </React.Fragment>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>

          {/* Grupo próprio, nunca misturado com o parceiro. A separação é a mesma da lista
              de distância e pelo mesmo motivo: uma linha leva a uma reserva e a outra não,
              e uma tabela que embaralha as duas promete reserva onde não existe (ADR-009).
              O nome do lote é link para a ficha mapeada, que também não vende nada. */}
          {pesquisados.length > 0 && (
            <tbody className="block space-y-3 tablet:table-row-group tablet:space-y-0">
              <tr className="hidden tablet:table-row">
                <th
                  scope="colgroup"
                  colSpan={1 + dias.length * 2}
                  className="border-t border-hairline px-5 pb-2 pt-5 text-left text-caption-sm font-medium text-muted"
                >
                  {T.semReservaPesquisado}
                </th>
              </tr>
              {pesquisados.map((row) => {
                return (
                  <tr
                    key={row.key}
                    className={cn(
                      "grid grid-cols-2 gap-x-4 gap-y-3 rounded-md border border-hairline bg-canvas p-4",
                      "tablet:table-row tablet:border-0 tablet:border-b tablet:border-hairline-soft tablet:p-0 tablet:last:border-b-0",
                    )}
                  >
                    <th
                      scope="row"
                      className="col-span-2 text-left align-top font-normal tablet:table-cell tablet:px-5 tablet:py-4"
                    >
                      <span className="flex flex-wrap items-center gap-2">
                        {row.path ? (
                          <Link
                            to={row.path}
                            className="text-title-md text-ink underline-offset-2 hover:text-mp-primary hover:underline"
                          >
                            {row.label}
                          </Link>
                        ) : (
                          <span className="text-title-md text-ink">{row.label}</span>
                        )}
                        <span
                          title={T.semReservaOnlineCompleto}
                          className="rounded-full border border-hairline px-2 py-0.5 text-badge uppercase tracking-[0.4px] text-muted"
                        >
                          {T.semReservaOnline}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-caption-sm text-muted">
                        preço pesquisado em{" "}
                        <time dateTime={row.researchedAt}>{formatDate(row.researchedAt)}</time>
                      </span>
                    </th>

                    {dias.map((d, idx) => {
                      const ativo = d === periodo;
                      const valor = row.totals[idx] ?? null;
                      return (
                        <React.Fragment key={d}>
                          <td
                            className={cn(
                              ativo
                                ? "block align-top tablet:table-cell tablet:px-5 tablet:py-4 tablet:text-right"
                                : "hidden",
                            )}
                          >
                            <span className="block text-caption-sm text-muted tablet:hidden">
                              {T.totalDuracao(d)}
                            </span>
                            {valor != null ? (
                              <span className="block text-display-sm tabular-nums text-ink">
                                {formatBRL(valor)}
                              </span>
                            ) : (
                              <span className="block text-caption-sm text-muted">
                                {T.naoPesquisado}
                              </span>
                            )}
                          </td>
                          <td
                            className={cn(
                              ativo
                                ? "block text-right align-top tablet:table-cell tablet:px-5 tablet:py-4"
                                : "hidden",
                            )}
                          >
                            <span className="block text-caption-sm text-muted tablet:hidden">
                              {T.porDiariaColuna}
                            </span>
                            {valor != null && (
                              <span className="block text-title-md tabular-nums text-ink">
                                {formatBRL(valor / d)}
                                {d > 1 && <span className="sr-only"> {T.porDiaria}</span>}
                              </span>
                            )}
                          </td>
                        </React.Fragment>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          )}
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        {/* Procedência. O concorrente cita "site oficial da operadora" e erra a data em
            três lugares da mesma página; aqui a fonte é o próprio motor que calcula a
            reserva, e a data sai de um carimbo, não de um texto escrito à mão.

            A frase NÃO promete "o valor cobrado no checkout": em unidade com
            `checkout_mode = external` quem cobra é o parceiro, e prometer o checkout
            da Movepark ali seria promessa de transação sem capacidade (ADR-009). */}
        <p className="max-w-[64ch] text-pretty text-caption-sm text-muted">
          {temBalcao && <>{T.precoBalcao} </>}
          {temMinStay && (
            <>
              {T.notaEntradaMinima}{" "}
            </>
          )}
          {pesquisados.length > 0 && (
            <>
              {T.avisoPesquisado}{" "}
            </>
          )}
          {/* A data de conferência subiu para o topo da tabela; aqui fica a procedência da
              tabela do parceiro, que é outra data. */}
          {generatedAt && lastUpdated && (
            <>
              {T.tabelaParceiroDe} <time dateTime={lastUpdated}>{formatDate(lastUpdated)}</time>.
            </>
          )}
        </p>

        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {/* `/estacionamentos/<destino>/precos` só existe onde o motor tem unidade, porque
              é ele que gera a página. Em destino que só tem preço pesquisado o link levava
              a lugar nenhum, e foi a própria mudança de 30/08 que criou o caso. */}
          {!soPesquisa && (
            <Link
              to={caminhoPrecos(destinationSlug)}
              className="text-body-sm font-medium text-mp-primary underline-offset-2 hover:underline"
            >
              {pesquisados.length > 0 && destinationLabel
                ? T.compararParceiros(destinationLabel)
                : T.tabelaCompleta}
            </Link>
          )}
          <Link
            to="/metodologia"
            className="text-body-sm font-medium text-mp-indigo underline-offset-2 hover:underline"
          >
            {T.comoApuramos}
          </Link>
        </div>
      </div>
    </>
  );
}

/**
 * Todos os estacionamentos da região, ordenados por distância medida.
 *
 * É a ÚNICA lista de lotes mapeados da página desde o redesenho de 19/08/2026. Antes
 * eles apareciam duas vezes: em cards com endereço e nota, e de novo aqui só com o
 * nome e a distância. Quem lia a página via o mesmo lote duas vezes, com informação
 * diferente em cada aparição, e a segunda lista parecia um resumo quebrado da
 * primeira.
 *
 * O que a fusão preserva do card antigo, e por quê:
 *
 * - **O selo.** "Reserva online" no parceiro e "Sem reserva pela Movepark" no mapeado são
 *   TEXTO no HTML, não tooltip: é a frase que explica por que uma linha leva a uma
 *   página com preço e a outra não (E0.17-d). O rótulo é o curto porque a linha é
 *   estreita no celular; a frase completa ("Sem reserva online em parceria com a
 *   Movepark") vai no `title` e abre a ficha do lote (18/12/2026).
 * - **A nota do Google, quando fresca.** Avaliação de terceiro é fato do lugar, não
 *   promessa de transação, e cabe no ADR-009. Sai rotulada "no Google" para ninguém
 *   ler como nota de quem reservou pela Movepark. Nota Movepark é impossível no lote
 *   mapeado por desenho: `review.booking_id` é `NOT NULL`.
 * - **O único link é a página do lote no Hub**, nunca o site nem o motor de reserva
 *   do parceiro. No dia em que ele abre o Analytics e vê referral da Movepark, está
 *   recebendo de graça o que íamos cobrar.
 *
 * A distância é medida no Postgres com PostGIS (ADR-001) e nenhum número aqui é
 * declarado pelo estacionamento. Vale a seção porque é o dado que o comparador
 * concorrente digita à mão e erra: para a mesma unidade em Viracopos ele publica
 * 4,5 km e a nossa geodésica mede 1,3 km.
 */
export function DestinationProximity({
  rows,
  heading,
  lead,
  superlatives,
}: {
  rows: ProximityRow[];
  heading: string;
  lead?: string;
  /** Selos de "menor diária"/"melhor nota" do mercado inteiro (parceiro + mapeado). Sem
   *  isso os dois selos simplesmente não saem — não é obrigatório para a lista existir. */
  superlatives?: MarketSuperlatives;
}) {
  const T = useTextos();
  if (rows.length === 0) return null;
  return (
    <>
      <div className="flex max-w-[68ch] flex-col gap-2">
        <h2 className="text-balance text-display-2xl text-ink">{heading}</h2>
        <p className="text-pretty text-body-md text-body">
          {lead ?? T.distanciaIntro}
        </p>
      </div>

      <ul className="mt-6 border-t border-hairline">
        {rows.map((row) => {
          const isCheapest = superlatives?.cheapest?.key === row.key;
          const isBestRated = superlatives?.bestRated?.key === row.key;
          return (
            <li
              key={row.key}
              data-testid="proximity-row"
              data-kind={row.kind}
              className={cn(
                "relative grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-1 border-b border-hairline-soft py-4 transition focus-within:bg-surface-soft hover:bg-surface-soft desktop:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_auto]",
                // Destaque do parceiro: fundo tênue na linha inteira, não só o selo. É a
                // forma honesta de dar prioridade visual sem mexer na ordem por distância
                // (que continua sendo verdade sobre o mapa, não sobre quem vende mais).
                row.kind === "partner" && "bg-mp-pale/60",
              )}
            >
              <span className="flex flex-wrap items-center gap-2">
                {/* A linha inteira é clicável, e o alvo vem de um `::after` esticado, não de
                    um `<Link>` em volta de tudo: assim o texto âncora continua sendo só o
                    nome do lote. Link engolindo endereço, distância e selo vira âncora
                    poluída, que é o oposto do que esta lista existe para fazer. */}
                <Link
                  to={row.path}
                  className="text-title-md text-ink underline-offset-2 after:absolute after:inset-0 after:content-[''] hover:text-mp-primary hover:underline"
                >
                  {row.name}
                </Link>
                <span
                  title={
                    row.kind === "partner"
                      ? undefined
                      : "Sem reserva online em parceria com a Movepark"
                  }
                  className={cn(
                    "shrink-0 rounded-full border px-2.5 py-1 text-badge",
                    row.kind === "partner"
                      ? "border-mp-indigo bg-mp-indigo text-white"
                      : "border-hairline text-muted",
                  )}
                >
                  {row.kind === "partner"
                    ? "Parceiro Movepark · Reserva online"
                    : "Sem reserva pela Movepark"}
                </span>
                {isCheapest && (
                  <span className="shrink-0 rounded-full border border-mp-primary/30 px-2.5 py-1 text-badge text-mp-primary">
                    Menor diária da região
                  </span>
                )}
                {isBestRated && (
                  <span className="shrink-0 rounded-full border border-mp-primary/30 px-2.5 py-1 text-badge text-mp-primary">
                    Melhor avaliação da região
                  </span>
                )}
              </span>

              {/* No mobile o endereço desce para a segunda linha e a distância fica ao lado
                  do nome, que é a comparação que a pessoa faz rolando a lista. No desktop os
                  três voltam para a mesma linha. */}
              <span className="col-span-2 row-start-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-muted desktop:col-span-1 desktop:col-start-2 desktop:row-start-1">
                {row.address && <span className="text-pretty">{row.address}</span>}
                {row.rating && (
                  <RatingBadge
                    avg={row.rating.avg}
                    count={row.rating.count}
                    className="text-body-sm"
                    suffix="no Google"
                  />
                )}
                {row.dailyFrom != null && (
                  <span className="text-body-sm text-ink">
                    a partir de {formatBRL(row.dailyFrom)}/dia
                  </span>
                )}
                {row.menorDiaria != null && (
                  <span className="text-body-sm text-ink">
                    {formatBRL(row.menorDiaria.daily)}/dia na estadia de {row.menorDiaria.days}{" "}
                    dias
                  </span>
                )}
              </span>

              <span className="col-start-2 row-start-1 text-right text-body-md tabular-nums text-ink desktop:col-start-3">
                {row.distanceLabel ?? "sem distância medida"}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
