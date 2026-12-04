import { EmptyState } from "@/components/shared/EmptyState";
import { Panel, PanelStat } from "@/components/shared/Panel";
import { Skeleton } from "@/components/ui/skeleton";
import { useCampaignResults } from "@/features/marketing/api";
import { aberturaPorCanal, deDe, textoDaConversao } from "@/features/marketing/resultado.logic";
import { plural, reais } from "@/features/marketing/simulacao.logic";

/**
 * Aba Resultado da campanha: o que aconteceu com as mensagens e as reservas pagas pelo último
 * toque. Spec: docs/specs/marketing-resultado-da-campanha.md § 8.
 */
export function ResultadoDaCampanha({ campaignId }: { campaignId: string }) {
  const consulta = useCampaignResults(campaignId);

  if (consulta.isLoading) return <Skeleton className="h-64 w-full" />;
  const r = consulta.data;
  const e = r?.engajamento;
  if (!r || !e || e.enviadas + e.falharam + e.pendentes === 0) {
    return (
      <EmptyState
        title="Nada enviado ainda"
        description="O resultado aparece aqui depois do primeiro envio."
      />
    );
  }
  const res = r.resultado;
  const porCanal = aberturaPorCanal(r);

  return (
    <div className="flex flex-col gap-4">
      <Panel className="flex flex-col gap-4">
        <h3 className="font-semibold text-body text-ink">Envio</h3>
        <div className="grid gap-3 tablet:grid-cols-3">
          <PanelStat
            rotulo="Pessoas alcançadas"
            valor={e.alcancadas.toLocaleString("pt-BR")}
            destaque
          />
          <PanelStat rotulo="Entregues" valor={deDe(e.entregues, e.enviadas)} />
          <PanelStat rotulo="Abertas" valor={deDe(e.abertas, e.enviadas)} />
          <PanelStat
            rotulo={`Clicaram (${plural(e.cliques, "clique", "cliques")} no total)`}
            valor={deDe(e.clicaram, e.enviadas)}
          />
          <PanelStat rotulo="Falharam" valor={e.falharam.toLocaleString("pt-BR")} />
          <PanelStat rotulo="Ainda na campanha" valor={e.pendentes.toLocaleString("pt-BR")} />
        </div>
        <p className="text-caption-sm text-muted">
          Taxas sobre as mensagens enviadas.
          {porCanal ? ` Abertura por canal: ${porCanal}.` : ""} No WhatsApp, aberta é a mensagem
          lida. No e-mail é estimativa: alguns aplicativos baixam a imagem sem a pessoa abrir.
        </p>
      </Panel>

      <Panel className="flex flex-col gap-4">
        <h3 className="font-semibold text-body text-ink">Resultado em {r.janela_dias} dias</h3>
        <div className="grid gap-3 tablet:grid-cols-3">
          <PanelStat
            rotulo="Reservas pagas"
            valor={res.reservas_atribuidas.toLocaleString("pt-BR")}
            destaque
          />
          <PanelStat rotulo="Receita" valor={reais(res.receita_atribuida)} />
          <PanelStat rotulo="Conversão" valor={textoDaConversao(r)} />
          <PanelStat
            rotulo="Clicaram e reservaram"
            valor={res.clicaram_e_reservaram.toLocaleString("pt-BR")}
          />
          <PanelStat rotulo="Receita com clique ou cupom" valor={reais(res.receita_com_sinal)} />
          <PanelStat rotulo="Custo do envio" valor={reais(res.custo_brl)} />
          <PanelStat rotulo="Saldo" valor={reais(res.saldo_brl)} destaque />
        </div>
        <p className="text-caption-sm text-muted">
          Conta a reserva paga na mesma empresa até {r.janela_dias} dias depois da mensagem, só
          quando esta foi a última campanha que falou com a pessoa. A conversão olha só quem já
          passou dos {r.janela_dias} dias. O saldo é a receita com clique ou cupom menos o custo do
          envio
          {res.desconto_cupom_brl > 0
            ? ` e o desconto do cupom (${reais(res.desconto_cupom_brl)})`
            : ""}
          . Não há grupo de controle: parte dessas reservas aconteceria sem a mensagem.
        </p>
      </Panel>
    </div>
  );
}
