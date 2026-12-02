import * as React from "react";
import {
  ArrowDown,
  ArrowUp,
  DesktopTower,
  DeviceMobile,
  FloppyDisk,
  Trash,
  UploadSimple,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SITE_URL } from "@/lib/site";
import { cn } from "@/lib/utils";
import {
  type EmailDoNo,
  useEmailModels,
  useEmailPreview,
  useSaveEmailModel,
  useUploadMarketingImage,
} from "./api";
import {
  atualizarBloco,
  type Bloco,
  hostsDaTela,
  moverBloco,
  novoBloco,
  removerBloco,
  TIPOS_DE_BLOCO,
  validarBlocos,
} from "./emailBlocos.logic";

type Props = {
  value: EmailDoNo;
  onChange: (v: EmailDoNo) => void;
  /** Com campanha, a prévia usa um cliente real do estacionamento dela e o logo do parceiro. */
  campaignId?: string;
  locationIds?: string[];
  /** Mostra "Salvar como modelo" (na campanha). Na página de modelos quem salva é a página. */
  aoSalvarComoModelo?: boolean;
};

function useAdiado<T>(valor: T, ms: number): T {
  const [adiado, setAdiado] = React.useState(valor);
  React.useEffect(() => {
    const t = setTimeout(() => setAdiado(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return adiado;
}

const ROTULO_DO_TIPO = Object.fromEntries(TIPOS_DE_BLOCO.map((t) => [t.type, t.rotulo])) as Record<
  Bloco["type"],
  string
>;

/**
 * Editor do e-mail de campanha em blocos, com a prévia ao lado. A prévia vem do servidor (Edge
 * marketing-run, ação "previa"), montada pelo mesmo código do envio: o que aparece aqui é o que o
 * cliente recebe. Spec: docs/specs/email-de-campanha-em-blocos.md § 6.
 */
export function EditorDeEmail({
  value,
  onChange,
  campaignId,
  locationIds,
  aoSalvarComoModelo = false,
}: Props) {
  const modelos = useEmailModels();
  const salvarModelo = useSaveEmailModel();
  const upload = useUploadMarketingImage();
  const adiado = useAdiado(value, 500);
  const previa = useEmailPreview({ campaignId, locationIds, email: adiado });
  const [tela, setTela] = React.useState<"computador" | "celular">("computador");

  const blocos = value.blocks;
  const setBlocos = (b: Bloco[]) => onChange({ ...value, blocks: b });
  const problemas = validarBlocos(blocos, hostsDaTela());
  const fotos = previa.data?.fotos ?? [];

  function usarModelo(id: string) {
    const m = modelos.data?.find((x) => x.id === id);
    if (!m) return;
    if (blocos.length > 0 && !confirm("Trocar o e-mail atual pelo modelo?")) return;
    onChange({ subject: m.subject, preheader: m.preheader, blocks: m.blocks });
  }

  async function salvarComoModelo() {
    const nome = prompt("Nome do modelo");
    if (!nome?.trim()) return;
    try {
      await salvarModelo.mutateAsync({
        name: nome.trim(),
        subject: value.subject,
        preheader: value.preheader,
        blocks: blocos,
      });
      toast.success("Modelo salvo.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para salvar o modelo.");
    }
  }

  async function subirImagem(i: number, file: File | undefined) {
    if (!file) return;
    try {
      const url = await upload.mutateAsync(file);
      setBlocos(atualizarBloco(blocos, i, { url }));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para enviar a imagem.");
    }
  }

  return (
    <div className="grid gap-5 desktop:grid-cols-[minmax(320px,440px)_1fr]">
      <div className="flex max-h-[78vh] flex-col gap-4 overflow-y-auto pr-1">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email-assunto">Assunto</Label>
          <Input
            id="email-assunto"
            value={value.subject}
            onChange={(e) => onChange({ ...value, subject: e.target.value })}
            placeholder="{{nome}}, sua vaga ficou para trás"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email-pre">Pré-texto</Label>
          <Input
            id="email-pre"
            value={value.preheader ?? ""}
            onChange={(e) => onChange({ ...value, preheader: e.target.value || null })}
            placeholder="A reserva expirou antes do pagamento. Ainda dá tempo."
          />
          <p className="text-caption-sm text-muted">Aparece ao lado do assunto na caixa de entrada.</p>
        </div>

        {(modelos.data ?? []).length > 0 && (
          <div className="flex flex-col gap-1.5">
            <Label>Começar de um modelo</Label>
            <Select value="" onValueChange={usarModelo}>
              <SelectTrigger>
                <SelectValue placeholder="Escolha um modelo" />
              </SelectTrigger>
              <SelectContent>
                {(modelos.data ?? []).map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="flex flex-col gap-3">
          {blocos.map((b, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-md border border-hairline bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-body-sm font-medium text-ink">
                  {i + 1}. {ROTULO_DO_TIPO[b.type] ?? b.type}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Subir"
                    disabled={i === 0}
                    onClick={() => setBlocos(moverBloco(blocos, i, i - 1))}
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Descer"
                    disabled={i === blocos.length - 1}
                    onClick={() => setBlocos(moverBloco(blocos, i, i + 1))}
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Remover"
                    onClick={() => setBlocos(removerBloco(blocos, i))}
                  >
                    <Trash className="size-4" />
                  </Button>
                </div>
              </div>
              <CamposDoBloco
                bloco={b}
                fotos={fotos}
                enviando={upload.isPending}
                onPatch={(patch) => setBlocos(atualizarBloco(blocos, i, patch))}
                onArquivo={(f) => subirImagem(i, f)}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Adicionar bloco</Label>
          <div className="flex flex-wrap gap-2">
            {TIPOS_DE_BLOCO.map((t) => (
              <Button
                key={t.type}
                variant="outline"
                size="sm"
                onClick={() => setBlocos([...blocos, novoBloco(t.type)])}
              >
                {t.rotulo}
              </Button>
            ))}
          </div>
        </div>

        {problemas.length > 0 && (
          <ul className="flex flex-col gap-1 rounded-md border border-amber-200 bg-amber-50 p-3 text-caption-sm text-amber-800">
            {problemas.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}

        {aoSalvarComoModelo && (
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            disabled={salvarModelo.isPending || blocos.length === 0}
            onClick={salvarComoModelo}
          >
            <FloppyDisk className="mr-2 size-4" />
            Salvar como modelo
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-caption-sm text-muted">
            {campaignId
              ? "A prévia usa os dados de um cliente deste estacionamento."
              : "A prévia usa uma cliente de exemplo."}
          </p>
          <div className="flex gap-1">
            <Button
              variant={tela === "computador" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setTela("computador")}
            >
              <DesktopTower className="mr-1 size-4" />
              Computador
            </Button>
            <Button
              variant={tela === "celular" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setTela("celular")}
            >
              <DeviceMobile className="mr-1 size-4" />
              Celular
            </Button>
          </div>
        </div>
        {previa.data?.subject ? (
          <p className="text-body-sm">
            <span className="text-muted">Assunto: </span>
            <span className="font-semibold text-ink">{previa.data.subject}</span>
          </p>
        ) : null}
        <div className="flex justify-center rounded-md border border-hairline bg-surface-soft p-3">
          <iframe
            title="Prévia do e-mail"
            sandbox=""
            srcDoc={previa.data?.html ?? ""}
            className={cn(
              "h-[70vh] rounded border border-hairline bg-white transition-[width]",
              tela === "computador" ? "w-full max-w-[680px]" : "w-[375px]",
            )}
          />
        </div>
        {previa.isError && (
          <p className="text-caption-sm text-error">
            {previa.error instanceof Error ? previa.error.message : "Não deu para montar a prévia."}
          </p>
        )}
      </div>
    </div>
  );
}

function CamposDoBloco({
  bloco,
  fotos,
  enviando,
  onPatch,
  onArquivo,
}: {
  bloco: Bloco;
  fotos: string[];
  enviando: boolean;
  onPatch: (patch: Record<string, unknown>) => void;
  onArquivo: (f: File | undefined) => void;
}) {
  switch (bloco.type) {
    case "titulo":
      return (
        <Input
          aria-label="Título"
          value={bloco.texto}
          onChange={(e) => onPatch({ texto: e.target.value })}
          placeholder="Sua vaga ainda está aqui"
        />
      );
    case "texto":
      return (
        <>
          <Textarea
            aria-label="Texto"
            rows={4}
            value={bloco.texto}
            onChange={(e) => onPatch({ texto: e.target.value })}
            placeholder="Oi {{nome}}, ..."
          />
          <p className="text-caption-sm text-muted">
            **negrito**, *itálico* e [link](https://...). Marcações: {"{{nome}}"}, {"{{reservas}}"},{" "}
            {"{{carro}}"}.
          </p>
        </>
      );
    case "botao":
      return (
        <div className="grid gap-2">
          <Input
            aria-label="Texto do botão"
            value={bloco.rotulo}
            onChange={(e) => onPatch({ rotulo: e.target.value })}
            placeholder="Garantir minha vaga"
          />
          <Input
            aria-label="Link do botão"
            value={bloco.link}
            onChange={(e) => onPatch({ link: e.target.value })}
            placeholder={`${SITE_URL}/...`}
          />
          <Select value={bloco.estilo ?? "cheio"} onValueChange={(v) => onPatch({ estilo: v })}>
            <SelectTrigger aria-label="Estilo do botão">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cheio">Cheio</SelectItem>
              <SelectItem value="contorno">Contorno</SelectItem>
            </SelectContent>
          </Select>
        </div>
      );
    case "imagem":
      return (
        <div className="grid gap-2">
          {fotos.length > 0 && (
            <>
              <p className="text-caption-sm text-muted">Fotos do estacionamento</p>
              <div className="grid grid-cols-3 gap-2">
                {fotos.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => onPatch({ url: f })}
                    className={cn(
                      "overflow-hidden rounded border",
                      bloco.url === f ? "border-mp-primary ring-2 ring-mp-primary" : "border-hairline",
                    )}
                  >
                    <img src={f} alt="" className="aspect-video w-full object-cover" />
                  </button>
                ))}
              </div>
            </>
          )}
          <label className="flex cursor-pointer items-center gap-2 text-body-sm text-mp-primary">
            <UploadSimple className="size-4" />
            {enviando ? "Enviando…" : "Enviar imagem (JPG ou PNG, até 2 MB)"}
            <input
              type="file"
              accept="image/jpeg,image/png"
              className="hidden"
              onChange={(e) => onArquivo(e.target.files?.[0])}
            />
          </label>
          {bloco.url && <p className="truncate text-caption-sm text-muted">{bloco.url}</p>}
          <Input
            aria-label="Descrição da imagem"
            value={bloco.alt}
            onChange={(e) => onPatch({ alt: e.target.value })}
            placeholder="Descrição da imagem"
          />
          <Input
            aria-label="Link da imagem"
            value={bloco.link ?? ""}
            onChange={(e) => onPatch({ link: e.target.value || undefined })}
            placeholder="Link ao clicar (opcional)"
          />
        </div>
      );
    case "cupom":
      return (
        <div className="grid gap-2">
          <Input
            aria-label="Código do cupom"
            value={bloco.codigo}
            onChange={(e) => onPatch({ codigo: e.target.value.toUpperCase() })}
            placeholder="VOLTA10"
          />
          <Input
            aria-label="Descrição do cupom"
            value={bloco.descricao ?? ""}
            onChange={(e) => onPatch({ descricao: e.target.value || undefined })}
            placeholder="10% na próxima reserva"
          />
        </div>
      );
    case "estacionamento":
      return (
        <p className="text-caption-sm text-muted">
          Foto, nome e aeroporto do estacionamento da campanha, com o botão para a página dele.
        </p>
      );
    case "divisor":
      return null;
  }
}
