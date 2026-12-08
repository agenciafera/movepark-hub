import * as React from "react";
import { ArrowsClockwise, Copy, PaperPlaneTilt, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Panel } from "@/components/shared/Panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EditorDeTemplateWhatsApp } from "@/features/marketing/EditorDeTemplateWhatsApp";
import {
  type TemplateDoWhatsApp,
  useDeleteWhatsAppTemplate,
  useDuplicateWhatsAppTemplate,
  useSaveWhatsAppTemplate,
  useSubmitWhatsAppTemplate,
  useSyncWhatsAppTemplates,
  useWhatsAppHealth,
  useWhatsAppTemplate,
  useWhatsAppTemplates,
} from "@/features/marketing/api";
import { reais } from "@/features/marketing/simulacao.logic";
import {
  linhaDoEvento,
  MODELO_VAZIO,
  type ModeloDeWhatsApp,
  problemasDoModelo,
} from "@/features/marketing/whatsappTemplates.logic";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

type Ref = { nome: string; idioma: string };
type Edicao = { id?: string; modelo: ModeloDeWhatsApp };

const COR_DO_STATUS: Record<string, string> = {
  APPROVED: "text-success",
  PENDING: "text-warning",
  RASCUNHO: "text-muted",
  REJECTED: "text-error",
  PAUSED: "text-error",
  DISABLED: "text-error",
};

/**
 * Templates do WhatsApp da conta da Meta: catálogo sincronizado, saúde do número, rascunho,
 * envio para aprovação, duplicar e apagar. Tudo o que esta tela faz, o assistente faz pelas
 * ferramentas (ADR-012). Spec: docs/specs/whatsapp-meta-templates.md.
 */
export default function ManagerMarketingWhatsapp() {
  const templates = useWhatsAppTemplates();
  const saude = useWhatsAppHealth();
  const sincronizar = useSyncWhatsAppTemplates();
  const salvar = useSaveWhatsAppTemplate();
  const enviar = useSubmitWhatsAppTemplate();
  const [aberto, setAberto] = React.useState<Ref | null>(null);
  const [edicao, setEdicao] = React.useState<Edicao | null>(null);

  async function atualizar() {
    try {
      const r = await sincronizar.mutateAsync();
      toast.success(`Catálogo atualizado: ${r.sincronizacao.total} templates na conta.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para ler a conta da Meta.");
    }
  }

  async function gravar(mandar: boolean) {
    if (!edicao) return;
    try {
      const r = await salvar.mutateAsync({ id: edicao.id ?? null, modelo: edicao.modelo });
      if (!mandar) {
        toast.success("Rascunho salvo.");
        setEdicao(null);
        return;
      }
      const e = await enviar.mutateAsync({ nome: r.nome, idioma: edicao.modelo.idioma });
      toast.success(`Enviado para a Meta: ${e.status_rotulo}. ${e.aviso}`);
      setEdicao(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para salvar o template.");
    }
  }

  const lista = templates.data ?? [];
  const problemas = edicao ? problemasDoModelo(edicao.modelo) : [];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Templates do WhatsApp"
        description="O que a Meta aprovou, o que está em análise e quanto cada mensagem custa. Campanha só manda template aprovado."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={sincronizar.isPending} onClick={atualizar}>
              <ArrowsClockwise className="mr-2 size-4" />
              {sincronizar.isPending ? "Lendo a Meta…" : "Atualizar da Meta"}
            </Button>
            <Button size="sm" onClick={() => setEdicao({ modelo: MODELO_VAZIO })}>
              <Plus className="mr-2 size-4" />
              Novo template
            </Button>
          </div>
        }
      />

      <Panel className="flex flex-wrap items-center gap-x-8 gap-y-2 text-body-sm" data-testid="saude-whatsapp">
        {saude.isLoading ? (
          <Skeleton className="h-5 w-64" />
        ) : saude.data ? (
          <>
            <span className="text-ink">
              {saude.data.nome_verificado ?? "Número"} {saude.data.numero ? `(${saude.data.numero})` : ""}
            </span>
            <span className="text-muted">
              Qualidade{" "}
              <strong className={cn(saude.data.qualidade === "GREEN" ? "text-success" : "text-error")}>
                {saude.data.qualidade_rotulo ?? "sem leitura"}
              </strong>
            </span>
            <span className="text-muted">
              {Object.entries(saude.data.templates_por_status ?? {})
                .map(([s, n]) => `${n} ${s}`)
                .join(", ")}
            </span>
          </>
        ) : (
          <span className="text-muted">Não deu para ler a saúde do número agora.</span>
        )}
      </Panel>

      {templates.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : lista.length === 0 ? (
        <EmptyState title="Nenhum template no catálogo" description="Atualize da Meta ou crie o primeiro." />
      ) : (
        <Panel className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Template</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead className="text-right">Por mensagem</TableHead>
                  <TableHead>Lido em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lista.map((t: TemplateDoWhatsApp) => (
                  <TableRow
                    key={`${t.nome}|${t.idioma}`}
                    className="cursor-pointer"
                    onClick={() => setAberto({ nome: t.nome, idioma: t.idioma })}
                  >
                    <TableCell>
                      <span className="block font-medium text-ink">{t.nome}</span>
                      <span className="text-caption-sm text-muted">
                        {t.idioma}
                        {t.origem === "hub" ? " · feito no Hub" : ""}
                      </span>
                    </TableCell>
                    <TableCell className={cn("font-medium", COR_DO_STATUS[t.status] ?? "text-muted")}>{t.status_rotulo}</TableCell>
                    <TableCell>
                      {t.categoria}
                      {t.reclassificado && t.categoria_anterior && (
                        <span className="block text-caption-sm text-warning">A Meta mudou de {t.categoria_anterior}</span>
                      )}
                      {t.categoria_pedida && t.categoria_pedida !== t.categoria && !t.reclassificado && (
                        <span className="block text-caption-sm text-warning">Pedido como {t.categoria_pedida}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">{reais(t.custo_por_mensagem_brl)}</TableCell>
                    <TableCell className="text-muted">{t.sincronizado_em ? formatDateTime(t.sincronizado_em) : "rascunho"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Panel>
      )}

      <DetalheDoTemplate
        ref_={aberto}
        onClose={() => setAberto(null)}
        onEditar={(id, modelo) => {
          setAberto(null);
          setEdicao({ id, modelo });
        }}
      />

      <Dialog open={edicao !== null} onOpenChange={(v) => !v && setEdicao(null)}>
        <DialogContent className="max-w-[1100px]">
          <DialogHeader>
            <DialogTitle>{edicao?.id ? "Editar rascunho" : "Novo template"}</DialogTitle>
          </DialogHeader>
          {edicao && (
            <EditorDeTemplateWhatsApp
              value={edicao.modelo}
              nomeFixo={Boolean(edicao.id)}
              onChange={(modelo) => setEdicao({ ...edicao, modelo })}
            />
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEdicao(null)}>
              Cancelar
            </Button>
            <Button variant="outline" disabled={salvar.isPending} onClick={() => gravar(false)}>
              Salvar rascunho
            </Button>
            <Button disabled={salvar.isPending || enviar.isPending || problemas.length > 0} onClick={() => gravar(true)}>
              <PaperPlaneTilt className="mr-2 size-4" />
              Salvar e enviar para a Meta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DetalheDoTemplate({
  ref_,
  onClose,
  onEditar,
}: {
  ref_: Ref | null;
  onClose: () => void;
  onEditar: (id: string, modelo: ModeloDeWhatsApp) => void;
}) {
  const detalhe = useWhatsAppTemplate(ref_);
  const enviar = useSubmitWhatsAppTemplate();
  const duplicar = useDuplicateWhatsAppTemplate();
  const apagar = useDeleteWhatsAppTemplate();
  const d = detalhe.data;

  async function agir(acao: () => Promise<string>) {
    try {
      toast.success(await acao());
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu certo.");
    }
  }

  return (
    <Sheet open={ref_ !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full overflow-y-auto tablet:max-w-lg">
        <SheetHeader>
          <SheetTitle>{ref_?.nome}</SheetTitle>
        </SheetHeader>
        {detalhe.isLoading || !d ? (
          <Skeleton className="mx-6 mt-2 h-64" />
        ) : (
          <div className="flex flex-col gap-5 px-6 pb-6 text-body-sm">
            <p className="text-muted">
              <span className={cn("font-medium", COR_DO_STATUS[d.status] ?? "text-ink")}>{d.status_rotulo}</span>
              {" · "}
              {d.categoria}, {reais(d.custo_por_mensagem_brl)} por mensagem
              {d.motivo_da_recusa ? ` · recusa: ${d.motivo_da_recusa}` : ""}
            </p>
            <p className="whitespace-pre-wrap rounded-lg bg-surface-soft p-3 text-ink" data-testid="previa-detalhe">
              {d.exemplo}
            </p>

            <div className="flex flex-wrap gap-2">
              {d.editavel && d.modelo && (
                <>
                  <Button size="sm" variant="outline" onClick={() => onEditar(d.id, d.modelo!)}>
                    <PencilSimple className="mr-2 size-4" />
                    Editar
                  </Button>
                  <Button
                    size="sm"
                    disabled={enviar.isPending}
                    onClick={() =>
                      agir(async () => {
                        const r = await enviar.mutateAsync({ nome: d.nome, idioma: d.idioma });
                        return `Enviado para a Meta: ${r.status_rotulo}. ${r.aviso}`;
                      })}
                  >
                    <PaperPlaneTilt className="mr-2 size-4" />
                    Enviar para a Meta
                  </Button>
                </>
              )}
              <Button
                size="sm"
                variant="outline"
                disabled={duplicar.isPending}
                onClick={() =>
                  agir(async () => {
                    const r = await duplicar.mutateAsync({ nome: d.nome, idioma: d.idioma });
                    return `Rascunho ${r.nome} criado.`;
                  })}
              >
                <Copy className="mr-2 size-4" />
                Duplicar
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={apagar.isPending}
                onClick={() => {
                  const aviso = d.editavel
                    ? `Apagar o rascunho ${d.nome}?`
                    : `Apagar ${d.nome} da conta da Meta? O nome fica travado por 30 dias.`;
                  if (!confirm(aviso)) return;
                  void agir(async () => (await apagar.mutateAsync({ nome: d.nome, idioma: d.idioma })).aviso);
                }}
              >
                <Trash className="mr-2 size-4" />
                Apagar
              </Button>
            </div>

            <div className="flex flex-col gap-1">
              <h3 className="font-medium text-ink">Campanhas que usam</h3>
              {d.campanhas.length === 0 ? (
                <p className="text-muted">Nenhuma.</p>
              ) : (
                d.campanhas.map((c) => (
                  <p key={c.id} className="text-ink">
                    {c.nome} <span className="text-muted">({c.status})</span>
                  </p>
                ))
              )}
            </div>

            <div className="flex flex-col gap-1">
              <h3 className="font-medium text-ink">História</h3>
              {d.historico.length === 0 ? (
                <p className="text-muted">Sem registro ainda. A história começa a contar desde 03/12/2026.</p>
              ) : (
                d.historico.map((e, i) => (
                  <p key={i} className="text-ink">
                    {linhaDoEvento(e)}{" "}
                    <span className="text-muted">
                      {formatDateTime(e.created_at)} · {e.actor_label ?? e.via}
                    </span>
                  </p>
                ))
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
