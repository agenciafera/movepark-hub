import * as React from "react";
import { Copy, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Panel } from "@/components/shared/Panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EditorDeEmail } from "@/features/marketing/EditorDeEmail";
import {
  type EmailDoNo,
  type ModeloDeEmail,
  useDeleteEmailModel,
  useEmailModels,
  useSaveEmailModel,
} from "@/features/marketing/api";
import { formatDateTime } from "@/lib/format";

type Rascunho = { id?: string; name: string; description: string; email: EmailDoNo };

const VAZIO: Rascunho = { name: "", description: "", email: { subject: "", preheader: null, blocks: [] } };

function rascunhoDe(m: ModeloDeEmail, copia = false): Rascunho {
  return {
    id: copia ? undefined : m.id,
    name: copia ? `${m.name} (cópia)` : m.name,
    description: m.description ?? "",
    email: { subject: m.subject, preheader: m.preheader, blocks: m.blocks },
  };
}

/**
 * Modelos de e-mail de campanha. Usar um modelo numa campanha copia os blocos: editar aqui não muda
 * campanha que já usa. Spec: docs/specs/email-de-campanha-em-blocos.md § 5 e § 6.2.
 */
export default function ManagerMarketingModelos() {
  const modelos = useEmailModels();
  const salvar = useSaveEmailModel();
  const apagar = useDeleteEmailModel();
  const [aberto, setAberto] = React.useState<Rascunho | null>(null);

  async function gravar() {
    if (!aberto) return;
    if (!aberto.name.trim()) {
      toast.error("Dê um nome ao modelo.");
      return;
    }
    try {
      await salvar.mutateAsync({
        id: aberto.id,
        name: aberto.name.trim(),
        description: aberto.description.trim() || null,
        subject: aberto.email.subject,
        preheader: aberto.email.preheader,
        blocks: aberto.email.blocks,
      });
      toast.success("Modelo salvo.");
      setAberto(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para salvar o modelo.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Modelos de e-mail"
        description="Comece uma campanha de um modelo e adapte. Editar um modelo não muda campanha que já usa."
        actions={
          <Button size="sm" onClick={() => setAberto(VAZIO)}>
            <Plus className="mr-2 size-4" />
            Novo modelo
          </Button>
        }
      />

      {modelos.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (modelos.data ?? []).length === 0 ? (
        <EmptyState title="Nenhum modelo ainda" description="Crie o primeiro e use nas campanhas." />
      ) : (
        <Panel className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Modelo</TableHead>
                  <TableHead>Assunto</TableHead>
                  <TableHead>Atualizado</TableHead>
                  <TableHead className="w-[140px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {(modelos.data ?? []).map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>
                      <span className="block font-medium text-ink">{m.name}</span>
                      {m.description && <span className="text-caption-sm text-muted">{m.description}</span>}
                    </TableCell>
                    <TableCell className="max-w-[280px] truncate text-muted">{m.subject}</TableCell>
                    <TableCell className="text-muted">{formatDateTime(m.updated_at)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" aria-label={`Editar ${m.name}`} onClick={() => setAberto(rascunhoDe(m))}>
                          <PencilSimple className="size-4" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label={`Duplicar ${m.name}`} onClick={() => setAberto(rascunhoDe(m, true))}>
                          <Copy className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Apagar ${m.name}`}
                          onClick={() => {
                            if (!confirm(`Apagar o modelo "${m.name}"?`)) return;
                            apagar.mutate(m.id, {
                              onSuccess: () => toast.success("Modelo apagado."),
                              onError: (e) => toast.error(e instanceof Error ? e.message : "Não deu para apagar."),
                            });
                          }}
                        >
                          <Trash className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Panel>
      )}

      <Dialog open={aberto !== null} onOpenChange={(v) => !v && setAberto(null)}>
        <DialogContent className="max-w-[1200px]">
          <DialogHeader>
            <DialogTitle>{aberto?.id ? "Editar modelo" : "Novo modelo"}</DialogTitle>
          </DialogHeader>
          {aberto && (
            <div className="flex flex-col gap-4">
              <div className="grid gap-3 tablet:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="modelo-nome">Nome</Label>
                  <Input
                    id="modelo-nome"
                    value={aberto.name}
                    onChange={(e) => setAberto({ ...aberto, name: e.target.value })}
                    placeholder="Abandono"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="modelo-desc">Quando usar</Label>
                  <Input
                    id="modelo-desc"
                    value={aberto.description}
                    onChange={(e) => setAberto({ ...aberto, description: e.target.value })}
                    placeholder="Para quem começou a reservar e não pagou"
                  />
                </div>
              </div>
              <EditorDeEmail value={aberto.email} onChange={(email) => setAberto({ ...aberto, email })} />
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAberto(null)}>
              Cancelar
            </Button>
            <Button disabled={salvar.isPending} onClick={gravar}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
