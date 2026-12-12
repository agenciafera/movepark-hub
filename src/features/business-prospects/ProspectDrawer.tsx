import * as React from "react";
import { toast } from "sonner";
import { Copy, Link as LinkIcon, ChatCircle, PencilSimple } from "@phosphor-icons/react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useBusinessProspectDetail,
  useAddProspectNote,
  useMoveProspect,
  useAddProspectContact,
  useProspectTeam,
  useSaveBusinessProspect,
} from "./api";
import { ProspectContact } from "./ProspectContact";
import { ProspectReminders } from "./ProspectReminders";
import { isoDatesToBR, personLabel } from "./prospectKanban.logic";
import { ProspectForm } from "./ProspectForm";
import {
  saveErrorMessage,
  toFormValues,
  toSavePayload,
  type ProspectFormValues,
} from "./prospectForm.logic";
import { PROSPECT_STAGES, prospectStatusLabel, prospectStatusTone } from "./prospectStatusLabels";
import { celebrateWin, isWin, primeAudio } from "./prospectCelebration.logic";
import type { ProspectListItem } from "./api";
import type { ProspectStatus } from "@/types/domain";

/** Valor do Select para "sem responsável" (o Radix não aceita item com valor vazio). */
const SEM_RESPONSAVEL = "_";

type Props = {
  prospect: ProspectListItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function Field({
  label,
  value,
  link,
}: {
  label: string;
  value?: string | number | null;
  link?: boolean;
}) {
  if (!value) return null;

  const displayValue = typeof value === "string" ? value : String(value);

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-caption text-muted-steel">{label}</span>
      {link && displayValue.startsWith("http") ? (
        <a
          href={displayValue}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 break-all text-body-sm leading-relaxed text-mp-indigo hover:underline"
        >
          <LinkIcon className="h-3.5 w-3.5" />
          {displayValue}
        </a>
      ) : (
        <span className="break-words text-body-sm leading-relaxed text-ink">{displayValue}</span>
      )}
    </div>
  );
}

function BoolField({ label, value }: { label: string; value?: boolean | null }) {
  if (value === null || value === undefined) return null;

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-caption text-muted-steel">{label}</span>
      <span className="text-body-sm leading-relaxed text-ink">{value ? "Sim" : "Não"}</span>
    </div>
  );
}

export function ProspectDrawer({ prospect, open, onOpenChange }: Props) {
  const { data, isLoading } = useBusinessProspectDetail(prospect?.id ?? null);
  const addNote = useAddProspectNote();
  const save = useSaveBusinessProspect();
  const move = useMoveProspect();
  const addContact = useAddProspectContact();
  const { data: team } = useProspectTeam();
  const [noteContent, setNoteContent] = React.useState("");
  const [editing, setEditing] = React.useState(false);

  // Trocar de lead ou fechar o painel descarta a edição em andamento.
  React.useEffect(() => {
    if (!open) setEditing(false);
  }, [open]);
  React.useEffect(() => {
    setEditing(false);
  }, [prospect?.id]);

  async function handleSave(values: ProspectFormValues) {
    if (!prospect) return;
    try {
      await save.mutateAsync(toSavePayload(values, prospect.id));
      toast.success("Lead atualizado");
      setEditing(false);
    } catch (err) {
      toast.error(saveErrorMessage(err));
    }
  }

  // Meta de contatos: o botão do WhatsApp conta sozinho; o registro à mão cobre o contato feito
  // por fora. Vale um por lead por dia, então o repetido só avisa quando foi à mão.
  function registerContact(channel: "whatsapp" | "manual") {
    if (!prospect) return;
    addContact.mutate(
      { prospectId: prospect.id, channel },
      {
        onSuccess: (counted) => {
          if (counted) toast.success("Contato contou para a sua meta");
          else if (channel === "manual")
            toast.info("O contato de hoje com este lead já contou para a meta");
        },
        onError: () => {
          if (channel === "manual") toast.error("Não foi possível registrar o contato");
        },
      },
    );
  }

  async function handleMove(status: ProspectStatus) {
    if (!prospect) return;
    const won = isWin(data?.prospect.status ?? prospect.status, status);
    // O áudio só destrava no gesto (escolher a etapa); a buzina toca quando o banco confirma.
    if (won) primeAudio();
    try {
      await move.mutateAsync({ id: prospect.id, status });
      toast.success(`Lead movido para ${prospectStatusLabel[status]}`);
      if (won) {
        const resp = data?.prospect.responsible;
        celebrateWin(
          data?.prospect.nome_fantasia ?? prospect.nome_fantasia,
          resp ? personLabel(resp.full_name, resp.email) : prospect.responsible_name,
        );
      }
    } catch {
      toast.error("Não foi possível mudar a etapa");
    }
  }

  // Trocar o responsável regrava o lead inteiro a partir do que já está salvo, porque a RPC de
  // salvar apaga campo que não vem no payload.
  async function handleResponsible(value: string) {
    if (!prospect || !data) return;
    const values = {
      ...toFormValues(data.prospect),
      responsible_id: value === SEM_RESPONSAVEL ? "" : value,
    };
    try {
      await save.mutateAsync(toSavePayload(values, prospect.id));
      toast.success("Responsável atualizado");
    } catch (err) {
      toast.error(saveErrorMessage(err));
    }
  }

  async function handleAddNote() {
    if (!prospect || !noteContent.trim()) return;

    try {
      await addNote.mutateAsync({ prospectId: prospect.id, content: noteContent });
      setNoteContent("");
      toast.success("Apontamento adicionado");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao adicionar apontamento");
    }
  }

  async function handleCopyMessage() {
    if (!data?.prospect.mensagem_sugerida) return;
    await navigator.clipboard.writeText(data.prospect.mensagem_sugerida);
    toast.success("Mensagem copiada");
  }

  if (!prospect) return null;

  // Depois de salvar, a linha da lista que abriu o painel fica velha: o cabeçalho lê o detalhe.
  const current = data?.prospect ?? prospect;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {/* Mais largo que o padrão (480px) no desktop: é tela de leitura, e em 480px os campos lado a
          lado cortavam "Sem responsável", a data do lembrete e a razão social. */}
      <SheetContent className="overflow-y-auto desktop:w-[640px]">
        <SheetHeader>
          <div className="flex flex-wrap items-start justify-between gap-3 pr-10">
            <SheetTitle className="flex min-w-0 flex-wrap items-center gap-2 text-balance leading-snug">
              {current.nome_fantasia}
              <Badge tone={prospectStatusTone[current.status]}>
                {prospectStatusLabel[current.status]}
              </Badge>
              {current.converted_company_id && <Badge tone="confirmed">Convertido</Badge>}
            </SheetTitle>
            {data && !editing && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setEditing(true)}
                className="gap-1.5"
              >
                <PencilSimple className="h-4 w-4" />
                Editar
              </Button>
            )}
          </div>
        </SheetHeader>

        {isLoading ? (
          <div className="flex flex-col gap-4 px-6 pb-8 pt-2">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : !data ? (
          <div className="px-6 pb-8 pt-2">
            <p className="text-body-sm text-muted">Lead não encontrado</p>
          </div>
        ) : editing ? (
          <div className="px-6 pb-8 pt-2">
            <ProspectForm
              defaultValues={toFormValues(data.prospect)}
              submitLabel="Salvar alterações"
              saving={save.isPending}
              onSubmit={handleSave}
              onCancel={() => setEditing(false)}
            />
          </div>
        ) : (
          <div className="flex flex-col gap-5 px-6 pb-8 pt-2">
            <ProspectContact
              whatsapp={data.prospect.whatsapp_comercial}
              email={data.prospect.email}
              message={data.prospect.mensagem_sugerida}
              onWhatsappClick={() => registerContact("whatsapp")}
              onManualContact={() => registerContact("manual")}
              contactPending={addContact.isPending}
            />

            {/* Negociação: etapa e responsável mudam aqui mesmo, sem abrir o formulário. No
                celular é o único jeito de mover o lead, porque lá o kanban não arrasta. */}
            <div className="rounded-md border border-hairline p-5">
              <h3 className="mb-4 text-title-sm text-ink">Negociação</h3>
              <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span id="prospect-stage-label" className="text-caption text-muted-steel">
                    Etapa
                  </span>
                  <Select
                    value={data.prospect.status}
                    onValueChange={(v) => handleMove(v as ProspectStatus)}
                    disabled={move.isPending}
                  >
                    <SelectTrigger aria-labelledby="prospect-stage-label">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PROSPECT_STAGES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {prospectStatusLabel[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span id="prospect-owner-label" className="text-caption text-muted-steel">
                    Responsável
                  </span>
                  <Select
                    value={data.prospect.responsible_id ?? SEM_RESPONSAVEL}
                    onValueChange={handleResponsible}
                    disabled={save.isPending}
                  >
                    <SelectTrigger aria-labelledby="prospect-owner-label">
                      <SelectValue
                        placeholder={personLabel(
                          data.prospect.responsible?.full_name,
                          data.prospect.responsible?.email,
                        )}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={SEM_RESPONSAVEL}>Sem responsável</SelectItem>
                      {(team ?? []).map((m) => (
                        <SelectItem key={m.user_id} value={m.user_id}>
                          {personLabel(m.full_name, m.email)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <ProspectReminders prospectId={prospect.id} reminders={data.reminders ?? []} />

            {/* Dados da empresa */}
            <div className="rounded-md border border-hairline p-5">
              <h3 className="mb-4 text-title-sm text-ink">Empresa</h3>
              <div className="grid grid-cols-1 gap-x-6 gap-y-5 desktop:grid-cols-2">
                <Field label="Nome fantasia" value={data.prospect.nome_fantasia} />
                <Field label="Razão social" value={data.prospect.razao_social} />
                <Field label="CNPJ" value={data.prospect.cnpj} />
                <Field
                  label="Situação cadastral"
                  value={isoDatesToBR(data.prospect.situacao_cadastral)}
                />
                <Field label="Data de abertura" value={isoDatesToBR(data.prospect.data_abertura)} />
                <Field label="Aeroporto" value={data.prospect.aeroporto} />
              </div>
            </div>

            {/* Localização */}
            <div className="rounded-md border border-hairline p-5">
              <h3 className="mb-4 text-title-sm text-ink">Localização</h3>
              <div className="grid grid-cols-1 gap-x-6 gap-y-5 desktop:grid-cols-2">
                <div className="desktop:col-span-2">
                  <Field label="Endereço" value={data.prospect.endereco} />
                </div>
                <Field label="Endereço no CNPJ" value={data.prospect.endereco_no_cnpj} />
                <BoolField
                  label="Endereço bate com CNPJ"
                  value={data.prospect.endereco_cnpj_bate}
                />
              </div>
            </div>

            {/* Outros contatos: WhatsApp e e-mail ficam no topo, em Falar com o lead. */}
            <div className="rounded-md border border-hairline p-5">
              <h3 className="mb-4 text-title-sm text-ink">Outros contatos</h3>
              <div className="grid grid-cols-1 gap-x-6 gap-y-5 desktop:grid-cols-2">
                <Field label="Telefone do CNPJ" value={data.prospect.tel_cnpj} />
                <BoolField
                  label="Tel. CNPJ difere do site"
                  value={data.prospect.tel_cnpj_difere_do_site}
                />
                <Field label="Site" value={data.prospect.site} link />
                <Field label="Nota Google" value={data.prospect.nota_google} />
              </div>
            </div>

            {/* Sócio / decisor */}
            {(data.prospect.socio_admin ||
              data.prospect.linkedin_socio ||
              data.prospect.outras_empresas_socio) && (
              <div className="rounded-md border border-hairline p-5">
                <h3 className="mb-4 text-title-sm text-ink">Sócio / Decisor</h3>
                <div className="grid grid-cols-1 gap-x-6 gap-y-5 desktop:grid-cols-2">
                  <Field label="Sócio administrador" value={data.prospect.socio_admin} />
                  <Field label="LinkedIn" value={data.prospect.linkedin_socio} link />
                  <div className="desktop:col-span-2">
                    <Field
                      label="Outras empresas do sócio"
                      value={data.prospect.outras_empresas_socio}
                    />
                  </div>
                  <BoolField
                    label="Candidato a contato direto"
                    value={data.prospect.candidato_contato_direto_decisor}
                  />
                  <BoolField label="Já mapeado antes" value={data.prospect.ja_mapeado_antes} />
                </div>
              </div>
            )}

            {/* Mensagem sugerida */}
            {data.prospect.mensagem_sugerida && (
              <div className="rounded-md border border-hairline p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-title-sm text-ink">Mensagem sugerida</h3>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleCopyMessage}
                    className="h-7 gap-1.5"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copiar
                  </Button>
                </div>
                <p className="whitespace-pre-wrap text-body-sm leading-relaxed text-ink">
                  {data.prospect.mensagem_sugerida}
                </p>
              </div>
            )}

            {/* Fontes */}
            {data.prospect.fontes && (
              <div className="rounded-md border border-hairline p-5">
                <h3 className="mb-3 text-title-sm text-ink">Fontes</h3>
                <p className="whitespace-pre-wrap text-body-sm leading-relaxed text-ink">
                  {data.prospect.fontes}
                </p>
              </div>
            )}

            {/* Observações */}
            {data.prospect.observacoes && (
              <div className="rounded-md border border-hairline p-5">
                <h3 className="mb-3 text-title-sm text-ink">Observações</h3>
                <p className="whitespace-pre-wrap text-body-sm leading-relaxed text-ink">
                  {data.prospect.observacoes}
                </p>
              </div>
            )}

            {/* Apontamentos */}
            <div className="rounded-md border border-hairline p-5">
              <div className="mb-4 flex items-center gap-2">
                <ChatCircle className="h-5 w-5 text-muted-steel" />
                <h3 className="text-title-sm text-ink">Apontamentos</h3>
                <span className="text-body-sm text-muted">({data.notes.length})</span>
              </div>

              {data.notes.length > 0 && (
                <div className="mb-4 flex flex-col gap-3">
                  {data.notes.map((note) => (
                    <div key={note.id} className="rounded-sm bg-surface-pale p-3">
                      <div className="mb-2 flex items-baseline justify-between gap-2">
                        <span className="text-caption font-medium text-ink">
                          {note.author.full_name || note.author.email}
                        </span>
                        <span className="text-caption text-muted-steel">
                          {new Date(note.created_at).toLocaleDateString("pt-BR", {
                            day: "2-digit",
                            month: "2-digit",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap text-body-sm leading-relaxed text-ink">
                        {note.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-2">
                <Textarea
                  placeholder="Adicionar apontamento (contato feito, objeção, próximo passo...)"
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  rows={3}
                  className="resize-none"
                />
                <Button
                  size="sm"
                  onClick={handleAddNote}
                  disabled={!noteContent.trim() || addNote.isPending}
                  className="self-end"
                >
                  Adicionar apontamento
                </Button>
              </div>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
