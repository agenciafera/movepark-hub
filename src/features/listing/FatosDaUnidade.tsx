import { formatBRL, formatDate } from "@/lib/format";
import {
  textoPorDia,
  type FatoDaUnidade,
  type TabelaDePreco,
} from "@/features/listing/fatosDaUnidade.logic";

/**
 * "<marca> em resumo": fatos e tabela de preço da unidade, no topo do corpo da ficha. Tudo
 * chega pronto do loader, para sair no HTML do build. Ver fatosDaUnidade.logic.ts.
 */
export function FatosDaUnidadeBlock({
  marca,
  fatos,
  tabela,
}: {
  marca: string;
  fatos: FatoDaUnidade[];
  tabela: TabelaDePreco | null;
}) {
  if (fatos.length === 0 && !tabela) return null;
  return (
    <section className="space-y-6" id="resumo" aria-labelledby="resumo-titulo">
      <h2 id="resumo-titulo" className="text-balance text-display-sm text-ink">
        {marca} em resumo
      </h2>

      {fatos.length > 0 && (
        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 tablet:grid-cols-2">
          {fatos.map((f) => (
            <div key={f.chave} className="space-y-0.5" data-fato={f.chave}>
              <dt className="text-caption-sm text-muted">{f.rotulo}</dt>
              <dd className="text-pretty text-body-md text-ink">
                {f.valor}
                {/* Distância e transfer eram tocados sem resposta (Clarity, nov/2026): quem
                    toca quer o mapa e a van. O atalho leva ao bloco "Como chegar". */}
                {(f.chave === "terminais" || f.chave === "transfer") && (
                  <>
                    {" "}
                    <a
                      href="#como-chegar"
                      className="whitespace-nowrap text-body-sm font-medium text-mp-indigo underline-offset-2 hover:underline"
                    >
                      Ver como chegar
                    </a>
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {tabela && tabela.linhas.length > 0 && (
        // `data-md-ignore`: o gêmeo Markdown já traz esta tabela direto do índice de preço,
        // com a coluna "Por dia" (scripts/ficha-html-para-md.mjs).
        <div className="space-y-3" data-md-ignore="">
          <h3 className="text-balance text-title-sm text-ink">Quanto custa?</h3>
          {/* Rolagem horizontal só se faltar largura: com valet, o total de 30 diárias passa
              de R$ 1.000 e quatro colunas de número não cabem em 375px. */}
          <div className="overflow-x-auto rounded-md border border-hairline">
            <table className="w-full border-collapse text-body-sm tabular-nums">
              <caption className="sr-only">
                Preço total da estadia em {marca}, por tipo de vaga
              </caption>
              <thead>
                <tr className="border-b border-hairline bg-surface-soft">
                  <th
                    scope="col"
                    className="px-1.5 py-3 text-left text-caption-sm font-medium text-muted tablet:px-4"
                  >
                    Diárias
                  </th>
                  {tabela.tipos.map((t) => (
                    <th
                      key={t.codigo}
                      scope="col"
                      className="px-1.5 py-3 text-right text-caption-sm font-medium text-muted tablet:px-4"
                    >
                      {t.nome}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tabela.linhas.map((l) => (
                  <tr key={l.dias} className="border-b border-hairline-soft last:border-b-0">
                    <th
                      scope="row"
                      className="whitespace-nowrap px-1.5 py-3 text-left font-normal text-ink tablet:px-4"
                    >
                      {l.dias}
                      {/* No celular a coluna leva só o número, para as três colunas de preço
                          caberem em 375px; o leitor de tela e o crawler leem a duração inteira. */}
                      <span className="sr-only tablet:not-sr-only">
                        {" "}
                        {l.dias === 1 ? "diária" : "diárias"}
                      </span>
                    </th>
                    {l.celulas.map((c) => (
                      <td key={c.codigo} className="px-1.5 py-3 text-right align-top tablet:px-4">
                        {c.total != null ? (
                          <>
                            <span className="block whitespace-nowrap text-ink">
                              {formatBRL(c.total)}
                            </span>
                            {l.dias > 1 && (
                              <span className="block whitespace-nowrap text-caption-sm text-muted">
                                {textoPorDia(c)}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="inline-block text-balance text-caption-sm text-muted">
                            {c.minimo != null ? `Mínimo de ${c.minimo} diárias` : "Indisponível"}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-pretty text-caption-sm text-muted">
            {tabela.conferidoEm
              ? `Total da estadia, pela tabela atualizada em ${formatDate(tabela.conferidoEm)}.`
              : "Total da estadia."}{" "}
            Escolha as datas para ver o valor da sua reserva.
          </p>
        </div>
      )}
    </section>
  );
}
