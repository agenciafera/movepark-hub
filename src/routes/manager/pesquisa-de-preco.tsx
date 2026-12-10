import * as React from "react";
import { toast } from "sonner";
import { ArrowCounterClockwise, ArrowSquareOut, Check, Warning, X } from "@phosphor-icons/react";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListSearch } from "@/components/shared/ListSearch";
import { Pager } from "@/components/shared/Pager";
import { usePagedList } from "@/hooks/usePagedList";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useDecidePriceResearch,
  usePriceResearchCoverage,
  usePriceResearchPending,
  usePriceResearchRecent,
  useRevertPriceResearch,
} from "@/features/price-research/api";
import { formatBRL, formatDate } from "@/lib/format";
import type {
  PriceResearchRecentRow,
  PriceResearchRow,
  PriceResearchSourceType,
} from "@/types/domain";

/**
 * Pesquisa de preço de lote mapeado (ADR-009 / ADR-010).
 *
 * Desde 10/12/2026 o robô publica sozinho o que passa na validação. A tela tem três partes:
 * o que ficou para revisão (com o motivo), o que foi publicado nos últimos 30 dias (com
 * "Desfazer") e a cobertura por praça.
 *
 * A revisão segue comparativa e mostra a prova: de um lado o que está publicado hoje, do
 * outro o que o robô achou, e embaixo o trecho literal da página que sustenta os números.
 * Quem aplica está aprovando aquele trecho, e não um número solto.
 *
 * Spec: docs/specs/pesquisa-de-preco-concorrente.md
 */

const DURACOES = [
  { key: "daily", label: "Diária" },
  { key: "weekly", label: "7 diárias" },
  { key: "biweekly", label: "15 diárias" },
  { key: "monthly", label: "30 diárias" },
] as const;

const ORIGEM: Record<PriceResearchSourceType, string> = {
  own_site: "Site do estacionamento",
  aggregated_index: "Índice de terceiro",
  official_table: "Tabela oficial",
};

/** O motivo de falha, em português de quem opera. As chaves são as de `failure_kind`. */
const MOTIVO_DE_FALHA: Record<string, string> = {
  no_site: "Sem site",
  social_only: "Só rede social",
  invalid_site_url: "Site errado no Google",
  spa_no_text: "Página sem texto",
  no_price_page: "Site sem tabela de preço",
  institutional_site: "Site institucional",
  quote_only: "Preço só por cotação",
  foreign_currency: "Outra moeda",
  invalid_place_id: "Lugar inválido no Google",
  fetch_blocked: "Site recusou o acesso",
  fetch_error: "Site fora do ar",
  out_of_scope: "Fora do Brasil",
  manual_reread: "Releitura manual",
};

function valorProposto(row: PriceResearchRow, key: (typeof DURACOES)[number]["key"]) {
  return row[`${key}_brl` as const] as number | null;
}
function valorAtual(row: PriceResearchRow, key: (typeof DURACOES)[number]["key"]) {
  return row[`atual_${key}_brl` as const] as number | null;
}

export default function ManagerPesquisaDePreco() {
  const fila = usePriceResearchPending();
  const recentes = usePriceResearchRecent();
  const cobertura = usePriceResearchCoverage();
  const decidir = useDecidePriceResearch();
  const desfazer = useRevertPriceResearch();
  const [emCurso, setEmCurso] = React.useState<string | null>(null);

  async function decide(row: PriceResearchRow, action: "apply" | "reject") {
    setEmCurso(row.id);
    try {
      await decidir.mutateAsync({ id: row.id, action });
      toast.success(action === "apply" ? "Preço aplicado na ficha" : "Proposta recusada");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao decidir");
    } finally {
      setEmCurso(null);
    }
  }

  async function desfaz(row: PriceResearchRecentRow) {
    setEmCurso(row.id);
    try {
      await desfazer.mutateAsync({ id: row.id });
      toast.success("Preço anterior restaurado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao desfazer");
    } finally {
      setEmCurso(null);
    }
  }

  const publicadas = recentes.data ?? [];
  const pracas = cobertura.data ?? [];
  const linhas = React.useMemo(() => fila.data ?? [], [fila.data]);
  // A fila junta a pesquisa de todos os lotes: busca por lote ou destino e 25 por vez.
  const pagina = usePagedList(linhas, { texto: (r) => `${r.prospect_name} ${r.destination_name ?? ""}` });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Pesquisa de preço"
        description="O robô pesquisa o preço dos lotes mapeados todo dia e publica o que passa na validação. Aqui fica o que precisa de revisão, o que foi publicado e a cobertura por praça."
      />

      <h2 className="text-title-md text-ink">Para revisar</h2>
      {fila.isLoading ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : linhas.length === 0 ? (
        <EmptyState
          title="Nada para revisar agora"
          description="O que o robô achou passou na validação e já está nas fichas."
        />
      ) : (
        <>
        <ListSearch
          value={pagina.busca}
          onChange={pagina.setBusca}
          placeholder="Buscar por lote ou destino"
          label="Buscar na fila de pesquisa de preço"
        />
        {pagina.total === 0 && <EmptyState title="Nada encontrado" description="Nenhum lote da fila bate com a busca." />}
        <div className={pagina.total === 0 ? "hidden" : "rounded-xl border border-line bg-surface"}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Lote</TableHead>
                <TableHead>Hoje na página</TableHead>
                <TableHead>O que o robô achou</TableHead>
                <TableHead>Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagina.rows.map((row) => {
                const ocupado = emCurso === row.id;

                return (
                  <TableRow key={row.id}>
                    <TableCell className="align-top">
                      <div className="font-medium text-ink">{row.prospect_name}</div>
                      <div className="text-caption text-muted">{row.destination_name}</div>
                      {row.source_url && (
                        <a
                          /*
                            A regra de nunca linkar concorrente vale na página pública, onde o
                            link entrega o clique. Aqui é o contrário: quem decide precisa abrir
                            a fonte e conferir antes de aprovar.
                          */
                          href={row.source_url}
                          target="_blank"
                          rel="noreferrer nofollow"
                          className="mt-1 inline-flex items-center gap-1 text-caption text-muted underline hover:text-ink"
                        >
                          Ver a página lida
                          <ArrowSquareOut className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </TableCell>

                    <TableCell className="align-top">
                      {row.atual_researched_at ? (
                        <>
                          <div className="flex flex-wrap gap-x-3 text-body-sm text-ink">
                            {DURACOES.map((d) => {
                              const v = valorAtual(row, d.key);
                              return v === null ? null : (
                                <span key={d.key}>
                                  {d.label}: {formatBRL(v)}
                                </span>
                              );
                            })}
                          </div>
                          <div className="text-caption text-muted">
                            pesquisado em {formatDate(row.atual_researched_at)}
                          </div>
                        </>
                      ) : (
                        <span className="text-body-sm text-muted-soft">Sem preço publicado</span>
                      )}
                    </TableCell>

                    <TableCell className="align-top">
                      <>
                          {row.review_reason && (
                            <div className="mb-2 flex items-start gap-1.5 text-body-sm text-error">
                              <Warning className="mt-0.5 h-4 w-4 shrink-0" />
                              <span>{row.review_reason}</span>
                            </div>
                          )}
                          <div className="flex flex-wrap gap-x-3 text-body-sm text-ink">
                            {DURACOES.map((d) => {
                              const v = valorProposto(row, d.key);
                              return v === null ? null : (
                                <span key={d.key}>
                                  {d.label}: {formatBRL(v)}
                                </span>
                              );
                            })}
                          </div>
                          {row.fetched_at && (
                            <div className="text-caption text-muted">
                              lido em {formatDate(row.fetched_at)}
                            </div>
                          )}
                          {row.evidence && (
                            <blockquote className="mt-2 border-l-2 border-line pl-2 text-caption text-muted">
                              {row.evidence}
                            </blockquote>
                          )}
                          {row.source_type && row.source_type !== "own_site" && (
                            <Badge tone="neutral" className="mt-2">
                              {ORIGEM[row.source_type]}
                            </Badge>
                          )}
                      </>
                    </TableCell>

                    <TableCell className="align-top">
                      <div className="flex gap-2">
                        <Button
                            size="sm"
                            disabled={ocupado}
                            onClick={() => decide(row, "apply")}
                            aria-label={`Aplicar preço de ${row.prospect_name}`}
                          >
                            <Check className="h-4 w-4" /> Aplicar
                          </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={ocupado}
                          onClick={() => decide(row, "reject")}
                          aria-label={`Recusar proposta de ${row.prospect_name}`}
                        >
                          <X className="h-4 w-4" /> Recusar
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        <Pager page={pagina.page} pageSize={pagina.pageSize} total={pagina.total} onPage={pagina.setPage} />
        </>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-title-md text-ink">Publicadas nos últimos 30 dias</h2>
        {publicadas.length === 0 ? (
          <p className="text-body-sm text-muted">Nenhum preço entrou nas fichas neste período.</p>
        ) : (
          <div className="rounded-xl border border-line bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lote</TableHead>
                  <TableHead>Preço publicado</TableHead>
                  <TableHead>Antes</TableHead>
                  <TableHead>Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {publicadas.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="align-top">
                      <div className="font-medium text-ink">{row.prospect_name}</div>
                      <div className="text-caption text-muted">{row.destination_name}</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        <Badge tone="neutral">
                          {row.published_by === "auto" ? "Publicado pelo robô" : "Aplicado por alguém"}
                        </Badge>
                        {row.source_type && row.source_type !== "own_site" && (
                          <Badge tone="neutral">{ORIGEM[row.source_type]}</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="align-top">
                      <div className="flex flex-wrap gap-x-3 text-body-sm text-ink">
                        {DURACOES.map((d) => {
                          const v = row[`${d.key}_brl` as const] as number | null;
                          return v === null ? null : (
                            <span key={d.key}>
                              {d.label}: {formatBRL(v)}
                            </span>
                          );
                        })}
                      </div>
                      {row.decided_at && (
                        <div className="text-caption text-muted">em {formatDate(row.decided_at)}</div>
                      )}
                      {row.evidence && (
                        <blockquote className="mt-2 border-l-2 border-line pl-2 text-caption text-muted">
                          {row.evidence}
                        </blockquote>
                      )}
                      {row.source_url && (
                        <a
                          href={row.source_url}
                          target="_blank"
                          rel="noreferrer nofollow"
                          className="mt-1 inline-flex items-center gap-1 text-caption text-muted underline hover:text-ink"
                        >
                          Ver a página lida
                          <ArrowSquareOut className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </TableCell>
                    <TableCell className="align-top text-body-sm">
                      {row.anterior_researched_at ? (
                        <>
                          <div className="text-ink">
                            {row.anterior_daily_brl !== null && (
                              <span>Diária: {formatBRL(row.anterior_daily_brl)} </span>
                            )}
                            {row.anterior_weekly_brl !== null && (
                              <span>7 diárias: {formatBRL(row.anterior_weekly_brl)}</span>
                            )}
                          </div>
                          <div className="text-caption text-muted">
                            pesquisado em {formatDate(row.anterior_researched_at)}
                          </div>
                        </>
                      ) : (
                        <span className="text-muted-soft">Sem preço</span>
                      )}
                    </TableCell>
                    <TableCell className="align-top">
                      {row.pode_desfazer && (
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={emCurso === row.id}
                          onClick={() => desfaz(row)}
                          aria-label={`Desfazer preço de ${row.prospect_name}`}
                        >
                          <ArrowCounterClockwise className="h-4 w-4" /> Desfazer
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-title-md text-ink">Cobertura por praça</h2>
        {pracas.length === 0 ? (
          <p className="text-body-sm text-muted">Nenhuma praça com lote mapeado publicado.</p>
        ) : (
          <div className="rounded-xl border border-line bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Praça</TableHead>
                  <TableHead>Fichas</TableHead>
                  <TableHead>Com preço</TableHead>
                  <TableHead>Sem preço</TableHead>
                  <TableHead>Vencidas</TableHead>
                  <TableHead>Último sucesso</TableHead>
                  <TableHead>Falha mais comum</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pracas.map((p) => (
                  <TableRow key={`${p.destination_code}-${p.destination_name}`}>
                    <TableCell>
                      <div className="font-medium text-ink">{p.destination_name}</div>
                      {p.country && p.country !== "BR" && (
                        <div className="text-caption text-muted">Fora do Brasil, não pesquisada</div>
                      )}
                    </TableCell>
                    <TableCell>{p.fichas}</TableCell>
                    <TableCell>{p.com_preco}</TableCell>
                    <TableCell>
                      {p.sem_preco}
                      {p.nunca_tentadas > 0 && (
                        <span className="text-caption text-muted"> ({p.nunca_tentadas} sem tentativa)</span>
                      )}
                    </TableCell>
                    <TableCell>{p.vencidas}</TableCell>
                    <TableCell>{p.ultimo_sucesso ? formatDate(p.ultimo_sucesso) : "Nunca"}</TableCell>
                    <TableCell>
                      {p.falha_mais_comum
                        ? (MOTIVO_DE_FALHA[p.falha_mais_comum] ?? p.falha_mais_comum)
                        : ""}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </div>
  );
}
