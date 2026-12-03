import { ArrowsClockwise } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSyncWhatsAppTemplates, useWhatsAppTemplates } from "./api";
import { reais } from "./simulacao.logic";
import {
  comValor,
  type DadosDoPasso,
  MARCACOES_DO_WHATSAPP,
  ordens,
  previaDoPasso,
  rotuloDaVariavel,
  valoresIniciais,
  valorDaVariavel,
  variaveisVazias,
} from "./whatsapp.logic";

/**
 * O passo de WhatsApp do fluxo: escolhe um template aprovado do catálogo da Meta, mostra a
 * categoria e o custo, pede o valor de cada variável e mostra a mensagem como vai sair.
 * Spec: docs/specs/whatsapp-meta-templates.md § 4.
 */
export function PassoDeWhatsApp({
  data,
  onChange,
}: {
  data: DadosDoPasso;
  onChange: (patch: DadosDoPasso) => void;
}) {
  const templates = useWhatsAppTemplates();
  const sincronizar = useSyncWhatsAppTemplates();
  const lista = templates.data ?? [];
  const aprovados = lista.filter((t) => t.status === "APPROVED");
  const atual = lista.find((t) => t.nome === data.template && (!data.language || t.idioma === data.language)) ?? null;
  const opcoes = atual && atual.status !== "APPROVED" ? [atual, ...aprovados] : aprovados;
  const os = atual ? ordens(atual.variaveis) : [];
  const vazias = atual ? variaveisVazias(atual, data) : [];

  async function atualizarCatalogo() {
    try {
      const r = await sincronizar.mutateAsync();
      const s = r.sincronizacao;
      toast.success(
        `Catálogo atualizado: ${s.total} templates` +
          (s.mudaram.length > 0 ? `, ${s.mudaram.length} com mudança` : "") +
          (s.novos.length > 0 ? `, ${s.novos.length} novos` : "") +
          ".",
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não deu para ler a conta da Meta.");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="no-template">Template</Label>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-caption-sm"
            disabled={sincronizar.isPending}
            onClick={atualizarCatalogo}
          >
            <ArrowsClockwise className="mr-1 size-3.5" />
            {sincronizar.isPending ? "Lendo a Meta…" : "Atualizar da Meta"}
          </Button>
        </div>
        {templates.isLoading ? (
          <p className="text-caption-sm text-muted">Carregando os templates…</p>
        ) : opcoes.length === 0 ? (
          <p className="text-caption-sm text-muted">
            Nenhum template aprovado no catálogo. Atualize da Meta ou peça ao assistente para criar um.
          </p>
        ) : (
          <Select
            value={atual ? `${atual.nome}|${atual.idioma}` : ""}
            onValueChange={(v) => {
              const t = lista.find((x) => `${x.nome}|${x.idioma}` === v);
              if (t) onChange(valoresIniciais(t));
            }}
          >
            <SelectTrigger id="no-template">
              <SelectValue placeholder="Escolha um template aprovado" />
            </SelectTrigger>
            <SelectContent>
              {opcoes.map((t) => (
                <SelectItem key={`${t.nome}|${t.idioma}`} value={`${t.nome}|${t.idioma}`}>
                  {t.nome} · {t.categoria}
                  {t.status !== "APPROVED" ? ` · ${t.status_rotulo}` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {data.template && !atual && !templates.isLoading && (
          <p className="text-caption-sm text-error">
            O template {data.template} não está no catálogo. Atualize da Meta ou escolha outro.
          </p>
        )}
      </div>

      {atual && (
        <>
          <p className="text-caption-sm text-muted">
            Categoria {atual.categoria} na Meta, cerca de {reais(atual.custo_por_mensagem_brl)} por mensagem.
            {atual.reclassificado && atual.categoria_anterior
              ? ` A Meta mudou a categoria de ${atual.categoria_anterior} para ${atual.categoria}.`
              : ""}
          </p>
          {atual.status !== "APPROVED" && (
            <p className="text-caption-sm text-error">
              Este template está {atual.status_rotulo} na Meta. Só template aprovado sai.
            </p>
          )}

          {atual.variaveis.map((v, i) => (
            <div key={`${v.onde}-${v.botao ?? ""}-${v.chave}`} className="flex flex-col gap-1.5">
              <Label htmlFor={`no-var-${i}`}>{rotuloDaVariavel(v)}</Label>
              <Input
                id={`no-var-${i}`}
                value={valorDaVariavel(data, v, os[i])}
                onChange={(e) => onChange(comValor(data, v, os[i], e.target.value))}
                placeholder={v.exemplo ? `Exemplo: ${v.exemplo}` : "{{nome}}"}
              />
            </div>
          ))}
          {atual.variaveis.length > 0 && (
            <p className="text-caption-sm text-muted">
              Marcações: {MARCACOES_DO_WHATSAPP.map((m) => `${m.tag} (${m.descricao})`).join(", ")}.
            </p>
          )}
          {vazias.length > 0 && (
            <p className="text-caption-sm text-error">Falta valor em {vazias.join(", ")}.</p>
          )}

          <div className="flex flex-col gap-1.5">
            <Label>Como chega</Label>
            <p
              className="whitespace-pre-wrap rounded-lg bg-surface-soft p-3 text-body-sm text-ink"
              data-testid="previa-whatsapp"
            >
              {previaDoPasso(atual, data)}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
