import { Plus, Trash } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SITE_URL } from "@/lib/site";
import {
  type BotaoDoModelo,
  exemplosAtualizados,
  type ModeloDeWhatsApp,
  previaDoModelo,
  problemasDoModelo,
  variaveisDoModelo,
} from "./whatsappTemplates.logic";

const TIPOS: Array<{ valor: BotaoDoModelo["tipo"]; rotulo: string }> = [
  { valor: "resposta", rotulo: "Resposta rápida" },
  { valor: "url", rotulo: "Link" },
  { valor: "telefone", rotulo: "Ligar" },
];

/**
 * Formulário do rascunho de template do WhatsApp, com a prévia ao lado. Variável sempre com nome
 * igual a uma marcação da campanha, como {{nome}} e {{estacionamento}}, para o passo do fluxo sair
 * mapeado. Spec: docs/specs/whatsapp-meta-templates.md, fase 1.
 */
export function EditorDeTemplateWhatsApp({
  value,
  onChange,
  nomeFixo = false,
}: {
  value: ModeloDeWhatsApp;
  onChange: (m: ModeloDeWhatsApp) => void;
  nomeFixo?: boolean;
}) {
  const mudar = (patch: Partial<ModeloDeWhatsApp>) => {
    const m = { ...value, ...patch };
    onChange({ ...m, exemplos: exemplosAtualizados(m) });
  };
  const botao = (i: number, patch: Partial<BotaoDoModelo>) =>
    mudar({ botoes: value.botoes.map((b, k) => (k === i ? { ...b, ...patch } : b)) });
  const variaveis = variaveisDoModelo(value);
  const problemas = problemasDoModelo(value);

  return (
    <div className="grid gap-6 tablet:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 tablet:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tpl-nome">Nome</Label>
            <Input
              id="tpl-nome"
              value={value.nome}
              disabled={nomeFixo}
              onChange={(e) => mudar({ nome: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })}
              placeholder="movepark_abandono_v1"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="tpl-categoria">Categoria</Label>
            <Select value={value.categoria} onValueChange={(v) => mudar({ categoria: v as ModeloDeWhatsApp["categoria"] })}>
              <SelectTrigger id="tpl-categoria">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="marketing">Marketing (oferta, cupom, convite)</SelectItem>
                <SelectItem value="utilidade">Utilidade (aviso sobre a reserva)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tpl-cabecalho">Cabeçalho (opcional)</Label>
          <Input
            id="tpl-cabecalho"
            value={value.cabecalho ?? ""}
            onChange={(e) => mudar({ cabecalho: e.target.value || null })}
            placeholder="Oi {{nome}}"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tpl-corpo">Mensagem</Label>
          <Textarea
            id="tpl-corpo"
            rows={6}
            value={value.corpo}
            onChange={(e) => mudar({ corpo: e.target.value })}
            placeholder="Sua reserva na {{estacionamento}} ficou pela metade. Para terminar: {{link_estacionamento}}"
          />
          <p className="text-caption-sm text-muted">
            Marcações: {"{{nome}}"}, {"{{estacionamento}}"}, {"{{unidade}}"} e {"{{link_estacionamento}}"}. Use *negrito* do
            WhatsApp se quiser.
          </p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="tpl-rodape">Rodapé (opcional)</Label>
          <Input
            id="tpl-rodape"
            value={value.rodape ?? ""}
            onChange={(e) => mudar({ rodape: e.target.value || null })}
          />
        </div>

        {variaveis.length > 0 && (
          <div className="flex flex-col gap-2">
            <Label>Exemplo de cada variável (a Meta pede para aprovar)</Label>
            {variaveis.map((v) => (
              <div key={v} className="grid grid-cols-[180px_1fr] items-center gap-2">
                <span className="text-body-sm text-muted">{`{{${v}}}`}</span>
                <Input
                  aria-label={`Exemplo de ${v}`}
                  value={value.exemplos[v] ?? ""}
                  onChange={(e) => mudar({ exemplos: { ...value.exemplos, [v]: e.target.value } })}
                />
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <Label>Botões</Label>
            <Button
              variant="ghost"
              size="sm"
              disabled={value.botoes.length >= 10}
              onClick={() => mudar({ botoes: [...value.botoes, { tipo: "resposta", texto: "" }] })}
            >
              <Plus className="mr-1 size-4" />
              Botão
            </Button>
          </div>
          {value.botoes.map((b, i) => (
            <div key={i} className="grid gap-2 rounded-md border border-hairline p-2 tablet:grid-cols-[150px_1fr_auto]">
              <Select value={b.tipo} onValueChange={(v) => botao(i, { tipo: v as BotaoDoModelo["tipo"] })}>
                <SelectTrigger aria-label={`Tipo do botão ${i + 1}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS.map((t) => (
                    <SelectItem key={t.valor} value={t.valor}>
                      {t.rotulo}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input aria-label={`Texto do botão ${i + 1}`} value={b.texto} onChange={(e) => botao(i, { texto: e.target.value })} />
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remover o botão ${i + 1}`}
                onClick={() => mudar({ botoes: value.botoes.filter((_, k) => k !== i) })}
              >
                <Trash className="size-4" />
              </Button>
              {b.tipo === "url" && (
                <Input
                  className="tablet:col-span-3"
                  aria-label={`Link do botão ${i + 1}`}
                  value={b.url ?? ""}
                  onChange={(e) => botao(i, { url: e.target.value })}
                  placeholder={`${SITE_URL}/...`}
                />
              )}
              {b.tipo === "url" && /\{\{\s*1\s*\}\}$/.test(b.url ?? "") && (
                <Input
                  className="tablet:col-span-3"
                  aria-label={`Exemplo do fim do link do botão ${i + 1}`}
                  value={b.exemplo ?? ""}
                  onChange={(e) => botao(i, { exemplo: e.target.value })}
                  placeholder="Exemplo do que entra no lugar de {{1}}"
                />
              )}
              {b.tipo === "telefone" && (
                <Input
                  className="tablet:col-span-3"
                  aria-label={`Telefone do botão ${i + 1}`}
                  value={b.telefone ?? ""}
                  onChange={(e) => botao(i, { telefone: e.target.value })}
                  placeholder="+5511999999999"
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <Label>Como chega</Label>
        <p className="whitespace-pre-wrap rounded-lg bg-surface-soft p-3 text-body-sm text-ink" data-testid="previa-template">
          {previaDoModelo(value) || "A prévia aparece aqui."}
        </p>
        {problemas.length > 0 && (
          <ul className="flex flex-col gap-1 text-caption-sm text-error" data-testid="problemas-template">
            {problemas.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        <p className="text-caption-sm text-muted">
          Oferta, cupom e convite para comprar são marketing. A Meta reclassifica o que for pedido na categoria errada, e o
          custo segue a categoria dela.
        </p>
      </div>
    </div>
  );
}
