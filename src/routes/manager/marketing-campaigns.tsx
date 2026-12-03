import * as React from "react";
import { Link } from "react-router-dom";
import { Plus, Warning } from "@phosphor-icons/react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/shared/Panel";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useCampaigns,
  useCostOverview,
  useDispatchConfig,
  useSaveCampaign,
  useSaveDispatchConfig,
} from "@/features/marketing/api";
import { dataDaCotacao, linhaDoGasto } from "@/features/marketing/simulacao.logic";
import { emptyCanvas } from "@/features/marketing/canvas.logic";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<string, string> = {
  draft: "Rascunho",
  scheduled: "Agendada",
  running: "Rodando",
  paused: "Pausada",
  done: "Concluída",
  archived: "Arquivada",
};

/**
 * Campanhas: a lista, mais o painel de disparo.
 *
 * O painel de disparo fica aqui em cima, e não escondido em Configurações, porque ele é o que
 * separa "montei um fluxo" de "mandei e-mail para cliente de verdade". Quem abre esta tela precisa
 * ver, sem procurar, se o disparo está ligado.
 */
export default function ManagerMarketingCampaigns() {
  const campanhas = useCampaigns();
  const [criando, setCriando] = React.useState(false);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Campanhas"
        description="Fluxos de e-mail e WhatsApp montados na tela, disparados para um segmento."
        actions={
          <Button size="sm" onClick={() => setCriando(true)}>
            <Plus className="mr-2 size-4" />
            Nova campanha
          </Button>
        }
      />

      <PainelDeDisparo />

      {campanhas.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (campanhas.data ?? []).length === 0 ? (
        <EmptyState
          title="Nenhuma campanha ainda"
          description="Crie uma, monte o fluxo e confira o público antes de disparar."
          action={<Button onClick={() => setCriando(true)}>Criar campanha</Button>}
        />
      ) : (
        <Panel className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Campanha</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Enviadas</TableHead>
                  <TableHead className="text-right">Seguradas</TableHead>
                  <TableHead>Última execução</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(campanhas.data ?? []).map((c) => {
                  const stats = (c.stats ?? {}) as Record<string, number | string>;
                  return (
                    <TableRow key={c.id}>
                      <TableCell>
                        <Link
                          to={`/manager/marketing/campanhas/${c.id}`}
                          className="font-medium text-ink hover:underline"
                        >
                          {c.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <span className="rounded-full border border-hairline bg-surface-soft px-2 py-0.5 text-caption-sm text-muted">
                          {STATUS_LABEL[c.status] ?? c.status}
                        </span>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {Number(stats.sent ?? 0)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-muted">
                        {Number(stats.skipped ?? 0) + Number(stats.suppressed ?? 0)}
                      </TableCell>
                      <TableCell className="text-muted">
                        {stats.updated_at ? formatDateTime(String(stats.updated_at)) : "-"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </Panel>
      )}

      {criando && <DialogNovaCampanha onClose={() => setCriando(false)} />}
    </div>
  );
}

function PainelDeDisparo() {
  const config = useDispatchConfig();
  const salvar = useSaveDispatchConfig();
  const custos = useCostOverview();
  const [destinoTeste, setDestinoTeste] = React.useState<string | null>(null);

  const ligado = config.data?.enabled ?? false;
  const valorTeste = destinoTeste ?? config.data?.testRecipient ?? "";

  return (
    <Panel
      className={cn(
        "flex flex-col gap-4",
        ligado && "bg-rose-50/40 ring-1 ring-inset ring-rose-200",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2">
          {ligado && <Warning className="mt-0.5 size-5 shrink-0 text-rose-600" />}
          <div>
            <h3 className="font-medium text-body text-ink">Disparo real</h3>
            <p className="text-body-sm text-muted">
              {ligado
                ? "Ligado. As campanhas mandam e-mail e WhatsApp para clientes de verdade."
                : "Desligado. As campanhas montam a próxima mensagem de cada pessoa e gravam como segurada, sem enviar nada."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="disparo">{ligado ? "Ligado" : "Desligado"}</Label>
          <Switch
            id="disparo"
            checked={ligado}
            disabled={config.isLoading || salvar.isPending}
            onCheckedChange={(marcado) => {
              if (
                marcado &&
                !confirm("Ligar o disparo faz as campanhas enviarem para clientes reais. Confirma?")
              ) {
                return;
              }
              salvar.mutate(
                { enabled: marcado },
                {
                  onSuccess: () =>
                    toast.success(marcado ? "Disparo ligado." : "Disparo desligado."),
                  onError: (e) => toast.error(e instanceof Error ? e.message : "Falhou."),
                },
              );
            }}
          />
        </div>
      </div>

      <div className="grid gap-3 tablet:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="teste">Destinatário de ensaio</Label>
          <div className="flex gap-2">
            <Input
              id="teste"
              value={valorTeste}
              placeholder="voce@movepark.co"
              onChange={(e) => setDestinoTeste(e.target.value)}
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                salvar.mutate(
                  { testRecipient: valorTeste },
                  {
                    onSuccess: () => toast.success("Salvo."),
                    onError: (e) => toast.error(e instanceof Error ? e.message : "Falhou."),
                  },
                )
              }
            >
              Salvar
            </Button>
          </div>
          <p className="text-caption-sm text-muted">
            Com um endereço aqui, todo e-mail vai para ele em vez do cliente.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cap">Teto de envios por dia</Label>
          <Input
            id="cap"
            type="number"
            defaultValue={config.data?.dailyCap ?? 200}
            onBlur={(e) =>
              salvar.mutate(
                { dailyCap: Number(e.target.value) || 200 },
                { onError: (err) => toast.error(err instanceof Error ? err.message : "Falhou.") },
              )
            }
          />
          <p className="text-caption-sm text-muted">Vale para todas as campanhas somadas.</p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="remetente">Remetente</Label>
          <Input
            id="remetente"
            defaultValue={config.data?.emailFrom ?? ""}
            placeholder="Movepark <ola@movepark.co>"
            onBlur={(e) =>
              salvar.mutate(
                { emailFrom: e.target.value },
                { onError: (err) => toast.error(err instanceof Error ? err.message : "Falhou.") },
              )
            }
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="teto-execucao">Teto de pessoas por execução</Label>
          <Input
            id="teto-execucao"
            type="number"
            min={1}
            max={500}
            key={config.data?.runCap}
            defaultValue={config.data?.runCap ?? 50}
            onBlur={(e) => {
              const valor = Number(e.target.value) || 50;
              if (valor === config.data?.runCap) return;
              salvar.mutate(
                { runCap: valor },
                {
                  onSuccess: () => toast.success("Teto por execução salvo."),
                  onError: (err) => toast.error(err instanceof Error ? err.message : "Falhou."),
                },
              );
            }}
          />
          <p className="text-caption-sm text-muted">
            Execução que pegaria mais gente é recusada. O assistente não muda este número.
          </p>
        </div>

        <div className="flex flex-col gap-1.5 tablet:col-span-2">
          <Label>Quem recebe o envio de teste</Label>
          <p className="text-body-sm text-ink">
            {(config.data?.testAddresses ?? []).join(", ") || "Ninguém configurado"}
          </p>
          <p className="text-caption-sm text-muted">
            Lista fechada: o envio de teste da campanha só vai para estes endereços.
          </p>
        </div>

        <div className="flex flex-col gap-1.5 tablet:col-span-2">
          <Label htmlFor="telefones-teste">Telefones do WhatsApp de teste</Label>
          <Input
            id="telefones-teste"
            key={(config.data?.testPhones ?? []).join(",")}
            defaultValue={(config.data?.testPhones ?? []).join(", ")}
            placeholder="11999999999, 41988887777"
            onBlur={(e) => {
              const valor = e.target.value
                .split(/[,;\n]/)
                .map((t) => t.replace(/\D/g, ""))
                .filter(Boolean);
              if (valor.join(",") === (config.data?.testPhones ?? []).join(",")) return;
              salvar.mutate(
                { testPhones: valor },
                {
                  onSuccess: () => toast.success("Telefones de teste salvos."),
                  onError: (err) => toast.error(err instanceof Error ? err.message : "Falhou."),
                },
              );
            }}
          />
          <p className="text-caption-sm text-muted">
            Lista fechada, até 5 números com DDD: o WhatsApp de teste só vai para eles. O assistente não
            muda esta lista.
          </p>
        </div>
      </div>

      {linhaDoGasto(custos.data) && (
        <div className="flex flex-col gap-1 border-t border-hairline pt-4 text-body-sm">
          <p className="text-ink">{linhaDoGasto(custos.data)}</p>
          {custos.data?.base?.cotacao_em && (
            <p className="text-caption-sm text-muted">
              Custo estimado com e-mail a US$ {String(custos.data.base.email_usd_por_mil ?? 0.1).replace(".", ",")} por
              mil, WhatsApp de marketing a US$ {String(custos.data.base.whatsapp_marketing_usd ?? 0.0625).replace(".", ",")}{" "}
              e de utilidade a US$ {String(custos.data.base.whatsapp_utilidade_usd ?? 0.0068).replace(".", ",")}{" "}
              por mensagem entregue e dólar a R$ {String(custos.data.base.dolar_brl ?? "").replace(".", ",")} em{" "}
              {dataDaCotacao(custos.data.base.cotacao_em)}.
            </p>
          )}
        </div>
      )}
    </Panel>
  );
}

function DialogNovaCampanha({ onClose }: { onClose: () => void }) {
  const [nome, setNome] = React.useState("");
  const salvar = useSaveCampaign();

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova campanha</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="camp-nome">Nome</Label>
          <Input
            id="camp-nome"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Reativação de quem sumiu"
          />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={salvar.isPending}
            onClick={() => {
              if (!nome.trim()) {
                toast.error("Dê um nome à campanha.");
                return;
              }
              salvar.mutate(
                { name: nome.trim(), canvas: emptyCanvas() },
                {
                  onSuccess: () => {
                    toast.success("Campanha criada. Monte o fluxo.");
                    onClose();
                  },
                  onError: (e) => toast.error(e instanceof Error ? e.message : "Falhou."),
                },
              );
            }}
          >
            Criar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
