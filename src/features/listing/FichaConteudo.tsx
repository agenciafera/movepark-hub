import { Link } from "react-router-dom";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { formatBRL } from "@/lib/format";
import {
  textoDaPosicao,
  type ComparativoDoDestino,
  type FaixaDePreco,
  type OrigemDoDado,
  type PontosDaFicha,
} from "@/features/listing/fichaConteudo.logic";

/**
 * Os blocos de conteúdo próprio da ficha de unidade. Só desenham: cada texto e cada número
 * chega pronto de fichaConteudo.logic.ts, calculado no loader para sair no HTML do build.
 * O modelo e o motivo de cada bloco estão em docs/specs/ficha-unidade-modelo.md.
 */

const H2 = "text-balance text-display-sm text-ink";
const H3 = "text-balance text-title-sm text-ink";

/** "Quanto sai por dia" e as faixas da tabela, logo abaixo da tabela do resumo. */
export function PrecoPorDiaBlock({
  frase,
  faixas,
  fonte,
}: {
  frase: string | null;
  faixas: FaixaDePreco[];
  fonte: string;
}) {
  if (!frase && faixas.length === 0) return null;
  return (
    <section className="space-y-5" id="preco-por-dia" aria-labelledby="preco-por-dia-titulo">
      {frase && (
        <div className="space-y-2">
          <h3 id="preco-por-dia-titulo" className={H3}>
            Quanto sai por dia?
          </h3>
          <p className="max-w-[68ch] text-pretty text-body-md text-body">{frase}</p>
        </div>
      )}
      {faixas.length > 1 && (
        <div className="space-y-2">
          <h3 className={H3}>Faixas e condições da tabela</h3>
          <dl className="grid grid-cols-1 gap-x-8 gap-y-3 tablet:grid-cols-2">
            {faixas.map((f) => (
              <div key={f.rotulo} className="space-y-0.5">
                <dt className="text-caption-sm text-muted">{f.rotulo}</dt>
                <dd className="text-pretty text-body-md tabular-nums text-ink">{f.texto}</dd>
              </div>
            ))}
          </dl>
          <p className="max-w-[68ch] text-pretty text-caption-sm text-muted">
            O desconto depende do tamanho da estadia. Escolha as datas para ver o valor exato.
          </p>
        </div>
      )}
      <p
        className="max-w-[68ch] text-pretty text-caption-sm text-muted"
        data-testid="fonte-do-preco"
      >
        {fonte}
      </p>
    </section>
  );
}

/** Posição e mediana de preço por duração, e a distância contra a mediana da região. */
export function ComparativoBlock({
  titulo,
  comparativo,
  fraseDaDistancia,
  caminhoDaTabela,
  rotuloDaTabela,
}: {
  titulo: string;
  comparativo: ComparativoDoDestino | null | undefined;
  fraseDaDistancia: string | null;
  /** Tabela de preços do destino. Nulo para quem chegou pela origem do parceiro. */
  caminhoDaTabela: string | null;
  rotuloDaTabela: string;
}) {
  if (!comparativo) return null;
  const { preco } = comparativo;
  if (preco.length === 0 && !fraseDaDistancia) return null;
  return (
    <section className="space-y-5" id="comparativo" aria-labelledby="comparativo-titulo">
      <h2 id="comparativo-titulo" className={H2}>
        {titulo}
      </h2>
      {preco.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-hairline">
          <table className="w-full border-collapse text-body-sm tabular-nums">
            <caption className="sr-only">Posição de preço por duração</caption>
            <thead>
              <tr className="border-b border-hairline bg-surface-soft">
                {["Diárias", "Nesta unidade", "Posição", "Mediana da região"].map((c, i) => (
                  <th
                    key={c}
                    scope="col"
                    className={`px-1.5 py-3 text-caption-sm font-medium text-muted tablet:px-4 ${i === 0 || i === 2 ? "text-left" : "text-right"}`}
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {preco.map((l) => (
                <tr key={l.dias} className="border-b border-hairline-soft last:border-b-0">
                  <th
                    scope="row"
                    className="whitespace-nowrap px-1.5 py-3 text-left font-normal text-ink tablet:px-4"
                  >
                    {l.dias} {l.dias === 1 ? "diária" : "diárias"}
                  </th>
                  <td className="whitespace-nowrap px-1.5 py-3 text-right text-ink tablet:px-4">
                    {formatBRL(l.total)}
                  </td>
                  <td className="px-1.5 py-3 text-left text-body tablet:px-4">
                    {textoDaPosicao(l)}
                  </td>
                  <td className="whitespace-nowrap px-1.5 py-3 text-right text-ink tablet:px-4">
                    {formatBRL(l.mediana)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {fraseDaDistancia && (
        <div className="space-y-2">
          <h3 className={H3}>Distância comparada</h3>
          <p className="max-w-[68ch] text-pretty text-body-md text-body">{fraseDaDistancia}</p>
        </div>
      )}
      {preco.length > 0 && (
        <p className="max-w-[68ch] text-pretty text-caption-sm text-muted">
          {comparativo.temPesquisado
            ? "A conta usa a vaga de carro mais barata de cada estacionamento, coberta ou não, e junta os que têm reserva online com os que tiveram o preço pesquisado por nós, cada um com a sua data."
            : "A conta usa a vaga de carro mais barata de cada estacionamento com reserva online neste destino, coberta ou não."}{" "}
          {caminhoDaTabela && (
            <Link
              to={caminhoDaTabela}
              className="font-medium text-mp-indigo underline-offset-2 hover:underline"
            >
              {rotuloDaTabela}
            </Link>
          )}
        </p>
      )}
    </section>
  );
}

/** Pontos fortes e pontos de atenção, lado a lado. Sem item, a coluna não existe. */
export function PontosBlock({ pontos }: { pontos: PontosDaFicha }) {
  if (pontos.fortes.length === 0 && pontos.atencao.length === 0) return null;
  return (
    <section className="space-y-5" id="pontos" aria-labelledby="pontos-titulo">
      <h2 id="pontos-titulo" className={H2}>
        Pontos fortes e pontos de atenção
      </h2>
      <div className="grid grid-cols-1 gap-8 tablet:grid-cols-2">
        {pontos.fortes.length > 0 && (
          <div className="space-y-3">
            <h3 className={H3}>Pontos fortes</h3>
            <ul className="space-y-2">
              {pontos.fortes.map((p) => (
                <li key={p} className="flex gap-2 text-body-md text-body">
                  <CheckCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-badge-confirmed-fg"
                    aria-hidden
                  />
                  <span className="text-pretty">{p}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {pontos.atencao.length > 0 && (
          <div className="space-y-3">
            <h3 className={H3}>Pontos de atenção</h3>
            <ul className="space-y-2">
              {pontos.atencao.map((p) => (
                <li key={p} className="flex gap-2 text-body-md text-body">
                  <WarningCircle className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden />
                  <span className="text-pretty">{p}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

export type PostDoDestino = { slug: string; title: string; excerpt: string | null };

/** Página do destino, tabela de preços e guias do blog, no corpo da ficha. */
export function LinksDoDestinoBlock({
  titulo,
  caminhoDoDestino,
  rotuloDoDestino,
  caminhoDaTabela,
  rotuloDaTabela,
  posts,
}: {
  titulo: string;
  caminhoDoDestino: string;
  rotuloDoDestino: string;
  caminhoDaTabela: string | null;
  rotuloDaTabela: string;
  posts: PostDoDestino[];
}) {
  const link =
    "text-body-md font-medium text-ink underline-offset-2 hover:text-mp-primary hover:underline";
  return (
    <section className="space-y-4" id="guias" aria-labelledby="guias-titulo">
      <h2 id="guias-titulo" className={H2}>
        {titulo}
      </h2>
      <ul className="divide-y divide-hairline border-y border-hairline">
        <li className="py-3">
          <Link to={caminhoDoDestino} className={link}>
            {rotuloDoDestino}
          </Link>
        </li>
        {caminhoDaTabela && (
          <li className="py-3">
            <Link to={caminhoDaTabela} className={link}>
              {rotuloDaTabela}
            </Link>
          </li>
        )}
        {posts.map((p) => (
          <li key={p.slug} className="py-3">
            <Link to={`/blog/${p.slug}/`} className={link}>
              {p.title}
            </Link>
            {p.excerpt && (
              // O resumo do post vem do banco com marcação de negrito ("**R$ 5,00**"), que
              // aqui sairia como asterisco na tela.
              <p className="mt-1 text-pretty text-body-sm text-muted">
                {p.excerpt.replace(/\*\*|__/g, "")}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** De onde vem cada número da página e de quando ele é. */
export function SobreOsDadosBlock({ itens }: { itens: OrigemDoDado[] }) {
  if (itens.length === 0) return null;
  return (
    <section className="space-y-4" id="sobre-os-dados" aria-labelledby="sobre-os-dados-titulo">
      <h2 id="sobre-os-dados-titulo" className={H2}>
        Sobre os dados desta página
      </h2>
      <dl className="space-y-3">
        {itens.map((i) => (
          <div key={i.rotulo} className="space-y-0.5">
            <dt className="text-caption-sm text-muted">{i.rotulo}</dt>
            <dd className="max-w-[68ch] text-pretty text-body-sm text-body">{i.texto}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
