import * as React from "react";
import { useParams } from "react-router-dom";
import { ClipboardText, FloppyDisk, PaperPlaneTilt, X } from "@phosphor-icons/react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Panel, PanelStat } from "@/components/shared/Panel";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListSearch } from "@/components/shared/ListSearch";
import { Pager } from "@/components/shared/Pager";
import { useDebounced } from "@/hooks/useDebounced";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CampaignCanvasEditor } from "@/features/marketing/CampaignCanvasEditor";
import { EscolhaDoEstacionamento } from "@/features/marketing/EscolhaDoEstacionamento";
import { ResultadoDaCampanha } from "@/features/marketing/ResultadoDaCampanha";
import { cliquesDaMensagem } from "@/features/marketing/resultado.logic";
import { SimulacaoDaCampanha } from "@/features/marketing/SimulacaoDaCampanha";
import {
  useCampaign,
  useCampaignCost,
  CAMPAIGN_MESSAGES_PAGE_SIZE,
  useCampaignMessages,
  useDispatchConfig,
  useRunCampaign,
  useSaveCampaign,
  useSegmentPreview,
  useSegments,
  useSendCampaignTest,
  useSimulateCampaign,
} from "@/features/marketing/api";
import { lerSimulacao, plural, reais, resumoDoTeste, type Simulacao } from "@/features/marketing/simulacao.logic";
import {
  type CampaignCanvas,
  emptyCanvas,
  validateCanvas,
} from "@/features/marketing/canvas.logic";
import type { SegmentGroup } from "@/features/marketing/segmentBuilder.logic";
import { EMPTY_DEFINITION } from "@/features/marketing/segmentBuilder.logic";
import { useFullscreen } from "@/components/shared/useFullscreen";
import { formatDateTime } from "@/lib/format";
import { estadoDaMensagem, linhaDaEntrega } from "@/features/marketing/whatsapp.logic";


/**
 * Editor de uma campanha: fluxo, público e histórico de mensagens.
 *
 * O botão de disparar só libera com o fluxo válido. Campanha é irreversível, então o erro tem que
 * aparecer antes, não no relatório do dia seguinte.
 */
export default function ManagerMarketingCampaign() {
  const { id = "" } = useParams();
  const campanha = useCampaign(id);
  const segmentos = useSegments();
  const salvar = useSaveCampaign();
  const executar = useRunCampaign();
  const config = useDispatchConfig();
  // Histórico paginado no servidor, com busca pelo destinatário.
  const [buscaMsg, setBuscaMsg] = React.useState("");
  const buscaMsgServidor = useDebounced(buscaMsg.trim(), 300);
  const [paginaMsg, setPaginaMsg] = React.useState(0);
  React.useEffect(() => setPaginaMsg(0), [buscaMsgServidor, id]);
  const mensagens = useCampaignMessages(id, { page: paginaMsg, search: buscaMsgServidor });
  const linhasMsg = mensagens.data?.rows ?? [];
  const totalMsg = mensagens.data?.total ?? 0;
  const gasto = useCampaignCost(id);
  const simular = useSimulateCampaign();
  const testar = useSendCampaignTest();

  const [canvas, setCanvas] = React.useState<CampaignCanvas | null>(null);
  // Tela cheia do editor: o fluxo cresce em nós e o canvas de 600px vira o gargalo.
  // Esc e a trava de rolagem do body moram no hook, compartilhado com o kanban de leads.
  const { fullscreen, alternar, sair } = useFullscreen();
  const [segmentId, setSegmentId] = React.useState<string>("");
  const [sendCap, setSendCap] = React.useState<number>(100);
  const [locationIds, setLocationIds] = React.useState<string[]>([]);
  // Teste de mesa mais recente. Some quando algo muda, para ninguém confirmar olhando número velho.
  const [simulacao, setSimulacao] = React.useState<Simulacao | null>(null);
  const [paraTeste, setParaTeste] = React.useState<string>("");
  // Campanha que já mandou abre no Resultado; a que ainda não mandou, no Fluxo.
  const [aba, setAba] = React.useState<string | null>(null);
  const [telefoneTeste, setTelefoneTeste] = React.useState<string>("");

  // Carrega o estado local uma vez, quando a campanha chega. Sincronizar a cada render sobrescreveria
  // o que a pessoa está editando a cada refetch em background.
  React.useEffect(() => {
    if (campanha.data && canvas === null) {
      setCanvas((campanha.data.canvas as unknown as CampaignCanvas) ?? emptyCanvas());
      setSegmentId(campanha.data.segment_id ?? "");
      setSendCap(campanha.data.send_cap ?? 100);
      setLocationIds(campanha.data.location_ids ?? []);
    }
  }, [campanha.data, canvas]);

  const segmentoEscolhido = segmentos.data?.find((s) => s.id === segmentId);
  // A contagem do segmento já vem recortada pelo estacionamento da campanha.
  const previa = useSegmentPreview(
    (segmentoEscolhido?.definition as unknown as SegmentGroup) ?? EMPTY_DEFINITION,
    locationIds.length > 0 ? locationIds : undefined,
    Boolean(segmentoEscolhido),
  );

  if (campanha.isLoading || canvas === null) {
    return <Skeleton className="h-96 w-full" />;
  }
  if (!campanha.data) {
    return <EmptyState title="Campanha não encontrada" />;
  }

  const problemas = validateCanvas(canvas);
  const podeDisparar = problemas.length === 0 && Boolean(segmentId) && locationIds.length > 0;
  const testes = config.data?.testAddresses ?? [];
  const destinoDoTeste = paraTeste || testes[0] || "";
  const telefonesDeTeste = config.data?.testPhones ?? [];
  const telefoneDoTeste = telefoneTeste || telefonesDeTeste[0] || "";
  const temEmail = canvas.nodes.some((n) => n.type === "email");
  const temWhats = canvas.nodes.some((n) => n.type === "whatsapp");
  const podeTestar = (temEmail && testes.length > 0) || (temWhats && telefonesDeTeste.length > 0);

  function gravar(extra?: { status?: "draft" | "paused" }) {
    setSimulacao(null);
    return salvar.mutateAsync({
      id,
      name: campanha.data!.name,
      segmentId: segmentId || null,
      locationIds,
      canvas: canvas!,
      sendCap,
      ...(extra?.status ? { status: extra.status } : {}),
    });
  }

  async function rodarSimulacao() {
    try {
      await gravar();
      const r = lerSimulacao(await simular.mutateAsync(id));
      if (!r) throw new Error("A simulação voltou incompleta. Tente de novo.");
      setSimulacao(r);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para simular.");
    }
  }

  async function mandarTeste() {
    try {
      const canal = temEmail && testes.length > 0
        ? (temWhats && telefonesDeTeste.length > 0 ? "todos" : "email")
        : "whatsapp";
      const r = await testar.mutateAsync({
        campaignId: id,
        para: canal === "whatsapp" ? null : destinoDoTeste,
        telefone: canal === "email" ? null : telefoneDoTeste,
        canal,
      });
      const resumo = resumoDoTeste(r);
      if (resumo.ok) toast.success(resumo.texto);
      else toast.error(resumo.texto);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para enviar o teste.");
    }
  }

  function avisoDeExecucao(): string {
    const chave = config.data?.enabled
      ? "O disparo está LIGADO: isto envia para clientes reais."
      : "O disparo está desligado. A campanha monta a próxima mensagem de cada pessoa e grava como segurada, sem enviar. Ninguém sai do lugar no fluxo.";
    const teste = simulacao
      ? ` Pela simulação: ${plural(simulacao.publico.entram_nesta_execucao, "pessoa entra", "pessoas entram")}` +
        `${simulacao.escopo.empresa ? `, clientes de ${simulacao.escopo.empresa}` : ""}, custo previsto de ${reais(simulacao.custo.nesta_execucao.total_brl)}.`
      : " Você ainda não simulou esta campanha.";
    return `${chave}${teste} Continuar?`;
  }

  if (fullscreen) {
    // Sai do shell do Manager: em tela cheia a sidebar e o cabeçalho da página são justamente
    // o espaço que o fluxo precisa.
    return (
      <div className="fixed inset-0 z-50 flex flex-col gap-2 bg-canvas p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h1 className="font-semibold text-body text-ink">{campanha.data.name}</h1>
            <span className="text-caption-sm text-muted">fluxo em tela cheia</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={salvar.isPending}
              onClick={() =>
                gravar()
                  .then(() => toast.success("Campanha salva."))
                  .catch((e) => toast.error(e instanceof Error ? e.message : "Falhou."))
              }
            >
              <FloppyDisk className="mr-2 size-4" />
              Salvar
            </Button>
            <Button variant="ghost" size="sm" onClick={sair}>
              Sair da tela cheia
            </Button>
          </div>
        </div>
        <CampaignCanvasEditor
          value={canvas}
          onChange={setCanvas}
          fullscreen
          onToggleFullscreen={sair}
          campaignId={id}
          locationIds={locationIds}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={campanha.data.name}
        back={{ to: "/manager/marketing/campanhas", label: "Campanhas" }}
        description="Monte o fluxo, escolha o público e confira antes de disparar."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={salvar.isPending}
              onClick={() =>
                gravar()
                  .then(() => toast.success("Campanha salva."))
                  .catch((e) => toast.error(e instanceof Error ? e.message : "Falhou."))
              }
            >
              <FloppyDisk className="mr-2 size-4" />
              Salvar
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={simular.isPending || salvar.isPending}
              onClick={rodarSimulacao}
            >
              <ClipboardText className="mr-2 size-4" />
              {simular.isPending ? "Simulando…" : "Simular"}
            </Button>
            <Button
              size="sm"
              disabled={!podeDisparar || executar.isPending || salvar.isPending}
              onClick={async () => {
                if (!confirm(avisoDeExecucao())) return;
                try {
                  await gravar();
                  const r = await executar.mutateAsync(id);
                  toast.success(
                    `${r.enrolled} matriculados. ${r.sent} enviadas, ${r.skipped} seguradas, ${r.suppressed} bloqueadas, ${r.failed} com falha.`,
                  );
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Não deu para executar.");
                }
              }}
            >
              <PaperPlaneTilt className="mr-2 size-4" />
              {config.data?.enabled ? "Disparar" : "Executar em ensaio"}
            </Button>
          </div>
        }
      />

      {!config.data?.enabled && (
        <p className="rounded-md border border-hairline bg-surface-soft px-3 py-2 text-body-sm text-muted">
          O disparo real está desligado. O ensaio monta a próxima mensagem de cada pessoa e grava
          como segurada, com o texto final, para você conferir. Ninguém avança no fluxo: quando o
          disparo for ligado, é essa mesma mensagem que sai.
        </p>
      )}

      {simulacao && (
        <Panel className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-body font-semibold text-ink">Teste de mesa</h2>
            <Button variant="ghost" size="sm" onClick={() => setSimulacao(null)} aria-label="Fechar o teste de mesa">
              <X className="size-4" />
            </Button>
          </div>
          <SimulacaoDaCampanha
            simulacao={simulacao}
            acoes={
              podeTestar ? (
                <div className="flex flex-wrap items-end gap-2 rounded-md bg-surface-soft p-3">
                  {temEmail && testes.length > 0 && (
                    <div className="flex min-w-[240px] flex-col gap-1.5">
                      <Label>Enviar os e-mails desta campanha para</Label>
                      <Select value={destinoDoTeste} onValueChange={setParaTeste}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {testes.map((t) => (
                            <SelectItem key={t} value={t}>
                              {t}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  {temWhats && telefonesDeTeste.length > 0 && (
                    <div className="flex min-w-[200px] flex-col gap-1.5">
                      <Label>WhatsApp de teste para</Label>
                      <Select value={telefoneDoTeste} onValueChange={setTelefoneTeste}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {telefonesDeTeste.map((t) => (
                            <SelectItem key={t} value={t}>
                              final {t.slice(-4)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={testar.isPending || Boolean(simulacao.escopo.problema)}
                    onClick={mandarTeste}
                  >
                    <PaperPlaneTilt className="mr-2 size-4" />
                    {testar.isPending ? "Enviando…" : "Enviar teste"}
                  </Button>
                  <p className="basis-full text-caption-sm text-muted">
                    Sai com os dados do exemplo acima ([Teste] no assunto do e-mail). Ninguém entra na
                    campanha e não conta no teto do dia. O WhatsApp de teste custa como uma mensagem real.
                  </p>
                </div>
              ) : null
            }
          />
        </Panel>
      )}

      <Tabs
        value={aba ?? ((gasto.data?.mensagens ?? 0) > 0 ? "resultado" : "fluxo")}
        onValueChange={setAba}
      >
        <TabsList>
          <TabsTrigger value="resultado">Resultado</TabsTrigger>
          <TabsTrigger value="fluxo">Fluxo</TabsTrigger>
          <TabsTrigger value="publico">Público</TabsTrigger>
          <TabsTrigger value="mensagens">Mensagens</TabsTrigger>
        </TabsList>

        <TabsContent value="resultado" className="mt-4">
          <ResultadoDaCampanha campaignId={id} />
        </TabsContent>

        <TabsContent value="fluxo" className="mt-4">
          <CampaignCanvasEditor
            value={canvas}
            onChange={setCanvas}
            fullscreen={fullscreen}
            onToggleFullscreen={alternar}
            campaignId={id}
            locationIds={locationIds}
          />
        </TabsContent>

        <TabsContent value="publico" className="mt-4">
          <Panel className="flex flex-col gap-5">
            <div className="grid gap-3 tablet:grid-cols-3">
              <EscolhaDoEstacionamento
                value={locationIds}
                onChange={(ids) => {
                  setLocationIds(ids);
                  setSimulacao(null);
                }}
              />
              <div className="flex flex-col gap-1.5">
                <Label>Segmento</Label>
                <Select value={segmentId} onValueChange={setSegmentId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Escolha o público" />
                  </SelectTrigger>
                  <SelectContent>
                    {(segmentos.data ?? []).map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cap-camp">Teto de pessoas nesta campanha</Label>
                <Input
                  id="cap-camp"
                  type="number"
                  min={1}
                  value={sendCap}
                  onChange={(e) => setSendCap(Number(e.target.value) || 1)}
                />
                <p className="text-caption-sm text-muted">
                  Soma de todas as execuções. Cada execução também respeita o teto de{" "}
                  {config.data?.runCap ?? 50} pessoas.
                </p>
              </div>
            </div>

            {segmentoEscolhido && (
              <div className="grid gap-3 tablet:grid-cols-3">
                <PanelStat rotulo="No segmento" valor={previa.data?.total ?? 0} destaque />
                <PanelStat
                  rotulo="Alcançáveis por e-mail"
                  valor={previa.data?.reachable_email ?? 0}
                />
                <PanelStat
                  rotulo="Alcançáveis por WhatsApp"
                  valor={previa.data?.reachable_whatsapp ?? 0}
                />
              </div>
            )}

            {problemas.length > 0 && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
                <p className="text-body-sm font-medium text-amber-800">
                  O fluxo ainda não está pronto para disparar
                </p>
                <ul className="mt-1 flex flex-col gap-1 text-caption-sm text-amber-800">
                  {problemas.map((p, i) => (
                    <li key={i}>{p.message}</li>
                  ))}
                </ul>
              </div>
            )}
            {(!segmentId || locationIds.length === 0) && (
              <p className="text-body-sm text-muted">
                Escolha o estacionamento e o segmento para liberar o disparo.
              </p>
            )}
          </Panel>
        </TabsContent>

        <TabsContent value="mensagens" className="mt-4 flex flex-col gap-4">
          {(gasto.data?.mensagens ?? 0) > 0 && (
            <div className="grid gap-3 tablet:grid-cols-3">
              <PanelStat rotulo="Gasto até agora" valor={reais(gasto.data?.custo_brl ?? 0)} destaque />
              <PanelStat
                rotulo="Mensagens enviadas"
                valor={`${gasto.data?.email ?? 0} e-mails, ${gasto.data?.whatsapp ?? 0} WhatsApp`}
              />
              <PanelStat
                rotulo="Média por mensagem"
                valor={reais(gasto.data?.media_por_mensagem_brl ?? 0)}
              />
              {linhaDaEntrega(gasto.data) && (
                <PanelStat rotulo="WhatsApp na Meta" valor={linhaDaEntrega(gasto.data)!} />
              )}
            </div>
          )}
          {mensagens.isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : totalMsg === 0 && buscaMsgServidor === "" ? (
            <EmptyState
              title="Nada enviado ainda"
              description="Execute a campanha para ver aqui cada mensagem e o que aconteceu com ela."
            />
          ) : (
            <>
            <ListSearch
              value={buscaMsg}
              onChange={setBuscaMsg}
              placeholder="Buscar por e-mail ou telefone"
              label="Buscar nas mensagens da campanha"
            />
            {totalMsg === 0 && (
              <EmptyState title="Nada encontrado" description="Nenhuma mensagem desta campanha foi para esse destinatário." />
            )}
            <Panel className={totalMsg === 0 ? "hidden" : "p-0"}>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Canal</TableHead>
                      <TableHead>Para</TableHead>
                      <TableHead>Assunto</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className="text-right">Cliques</TableHead>
                      <TableHead>Motivo</TableHead>
                      <TableHead>Quando</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {linhasMsg.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell className="text-muted">
                          {m.channel === "email" ? "E-mail" : "WhatsApp"}
                        </TableCell>
                        <TableCell>{m.to_address || "-"}</TableCell>
                        <TableCell className="max-w-[280px] truncate">{m.subject || "-"}</TableCell>
                        <TableCell>{estadoDaMensagem(m)}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {m.status === "sent" ? cliquesDaMensagem(m) : "-"}
                        </TableCell>
                        <TableCell className="max-w-[260px] truncate text-muted">
                          {m.error || "-"}
                        </TableCell>
                        <TableCell className="text-muted">
                          {formatDateTime(m.sent_at ?? m.created_at)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Panel>
            <Pager page={paginaMsg} pageSize={CAMPAIGN_MESSAGES_PAGE_SIZE} total={totalMsg} onPage={setPaginaMsg} />
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
