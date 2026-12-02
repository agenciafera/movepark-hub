import * as React from "react";
import { CheckCircle, Warning, XCircle } from "@phosphor-icons/react";
import { PanelStat } from "@/components/shared/Panel";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PreviaDaMensagem } from "@/features/marketing-assistant/partes/PreviaDaMensagem";
import {
  linhaDaBase,
  linhaDasSeguradas,
  plural,
  reais,
  type Simulacao,
} from "./simulacao.logic";

type Props = {
  simulacao: Simulacao;
  /** No chat do assistente: menos linhas de pessoas e sem o rodapé da base. */
  compacto?: boolean;
  /** Espaço para o envio de teste, que só a tela da campanha oferece. */
  acoes?: React.ReactNode;
};

/**
 * Teste de mesa da campanha (docs/specs/marketing-automation.md § 7.6). Mostra primeiro se pode
 * executar e o estacionamento, porque é o que decide; depois público, mensagens e custo; por fim o
 * exemplo e a lista de quem recebe. Nada aqui grava ou envia.
 */
export function SimulacaoDaCampanha({ simulacao: s, compacto = false, acoes }: Props) {
  const pessoas = compacto ? s.pessoas.slice(0, 5) : s.pessoas;
  const nesta = s.mensagens.nesta_execucao;

  return (
    <div className="flex flex-col gap-4" data-testid="simulacao-campanha">
      <div
        className={
          "flex items-start gap-2 rounded-md border px-3 py-2 " +
          (s.pode_executar ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50")
        }
      >
        {s.pode_executar ? (
          <CheckCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-emerald-600" />
        ) : (
          <XCircle size={18} weight="fill" className="mt-0.5 shrink-0 text-rose-600" />
        )}
        <div className="flex flex-col gap-1 text-body-sm">
          <p className={s.pode_executar ? "font-medium text-emerald-800" : "font-medium text-rose-800"}>
            {s.pode_executar ? "Pode executar" : "Não executa assim"}
          </p>
          <p className="text-ink">
            {s.escopo.empresa ? (
              <>
                Estacionamento: <span className="font-medium">{s.escopo.empresa}</span>
                {s.escopo.unidades.length > 0 ? ` (${s.escopo.unidades.join(", ")})` : null}
              </>
            ) : (
              "Sem estacionamento definido."
            )}
          </p>
          {s.bloqueios.map((b) => (
            <p key={b} className="text-rose-800">
              {b}
            </p>
          ))}
        </div>
      </div>

      {s.avisos.length > 0 && (
        <ul className="flex flex-col gap-1">
          {s.avisos.map((a) => (
            <li key={a} className="flex items-start gap-2 text-body-sm text-body">
              <Warning size={16} className="mt-0.5 shrink-0 text-amber-600" />
              {a}
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-3 tablet:grid-cols-4">
        <PanelStat
          rotulo="Entram nesta execução"
          valor={`${s.publico.entram_nesta_execucao} de ${s.publico.teto_por_execucao}`}
          destaque
        />
        <PanelStat rotulo="Mensagens que saem" valor={`${nesta.email + nesta.whatsapp}`} />
        <PanelStat rotulo="Custo previsto" valor={reais(s.custo.nesta_execucao.total_brl)} />
        <PanelStat rotulo="Gasto até agora" valor={reais(s.gasto.custo_brl)} />
      </div>

      <p className="text-body-sm text-muted">
        {s.custo.resumo}
        {s.publico.ja_na_campanha > 0
          ? ` Já ${s.publico.ja_na_campanha === 1 ? "está" : "estão"} na campanha ${plural(s.publico.ja_na_campanha, "pessoa", "pessoas")}, ${s.publico.com_passo_vencido} com passo vencido agora.`
          : ""}
        {s.gasto.mensagens > 0
          ? ` Até aqui foram ${plural(s.gasto.mensagens, "mensagem", "mensagens")}, média de ${reais(s.gasto.media_por_mensagem_brl ?? 0)} cada.`
          : ""}
      </p>

      {s.envios.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-hairline">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mensagem</TableHead>
                <TableHead>Canal</TableHead>
                <TableHead className="text-right">Nesta execução</TableHead>
                <TableHead className="text-right">Até o fim</TableHead>
                <TableHead>Ficam de fora</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {s.envios.map((l) => (
                <TableRow key={l.node_id}>
                  <TableCell className="max-w-[260px] truncate">{l.titulo}</TableCell>
                  <TableCell className="text-muted">{l.canal === "email" ? "E-mail" : "WhatsApp"}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.nesta_execucao}</TableCell>
                  <TableCell className="text-right tabular-nums">{l.ate_o_fim}</TableCell>
                  <TableCell className="text-muted">{linhaDasSeguradas(l.seguradas)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {s.por_unidade.length > 1 && (
        <p className="text-body-sm text-muted">
          Por unidade: {s.por_unidade.map((u) => `${u.unidade} (${u.pessoas})`).join(", ")}.
        </p>
      )}

      {s.exemplo && (
        <div className="flex flex-col gap-1.5">
          <p className="text-caption-sm text-muted">
            Exemplo com os dados de {s.exemplo.pessoa}
            {s.exemplo.unidade ? `, cliente de ${s.exemplo.unidade}` : ""}
          </p>
          <PreviaDaMensagem saida={s.exemplo} />
        </div>
      )}

      {acoes}

      {pessoas.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-hairline">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pessoa</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Unidade</TableHead>
                <TableHead>Nesta execução</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pessoas.map((p, i) => (
                <TableRow key={`${p.nome}-${i}`}>
                  <TableCell>{p.nome}</TableCell>
                  <TableCell className="text-muted">{p.email ?? "-"}</TableCell>
                  <TableCell className="text-muted">{p.unidade ?? "-"}</TableCell>
                  <TableCell className="max-w-[320px] truncate">{p.nesta_execucao}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {compacto && s.pessoas.length > pessoas.length && (
            <p className="px-3 py-2 text-caption-sm text-muted">
              Mais {s.pessoas.length - pessoas.length} na tela da campanha.
            </p>
          )}
        </div>
      )}

      {!compacto && <p className="text-caption-sm text-muted">Base de custo: {linhaDaBase(s)}</p>}
    </div>
  );
}
