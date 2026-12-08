import * as React from "react";
import { ArrowCounterClockwise, PaperPlaneTilt } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Bubble } from "@/features/assistant/ChatBubble";
import {
  novoId,
  useConfirmarAcaoDoCopiloto,
  useDescartarAcaoDoCopiloto,
  useEnviarAoCopiloto,
  useHistoricoDoCopiloto,
  useNovaConversaDoCopiloto,
} from "./api";
import {
  acaoDaConversa,
  type CartaoDeAcao,
  type Fala,
  juntarCartoes,
  podeConfirmar,
  rotuloDaAcao,
  rotuloDoEfeito,
  rotuloDoStatus,
  SUGESTOES,
} from "./teamAssistant.logic";

/**
 * O copiloto da equipe, na aba ao lado do cliente na tela de Conversas.
 *
 * Conversa sobre a conversa aberta: resume, consulta reserva, cota troca, escreve a resposta e
 * anota. Responder o cliente, devolver para a Mia e mexer na reserva chegam como cartão, e só
 * acontecem no "Confirmar". Ver docs/specs/copiloto-da-equipe.md.
 *
 * A conversa com o copiloto é por pessoa e por conversa de cliente: trocar de conversa na lista
 * troca de conversa aqui (o componente é montado com `key` = thread).
 */
export function CopilotoDaConversa({ threadId }: { threadId: string }) {
  const [falas, setFalas] = React.useState<Fala[]>([]);
  const [cartoes, setCartoes] = React.useState<Record<string, CartaoDeAcao>>({});
  const [entrada, setEntrada] = React.useState("");
  const [erro, setErro] = React.useState<string | null>(null);
  const fim = React.useRef<HTMLDivElement>(null);

  const historico = useHistoricoDoCopiloto(threadId);
  const enviar = useEnviarAoCopiloto();
  const novaConversa = useNovaConversaDoCopiloto();
  const confirmar = useConfirmarAcaoDoCopiloto();
  const descartar = useDescartarAcaoDoCopiloto();

  const carregadoEm = historico.dataUpdatedAt;
  React.useEffect(() => {
    if (historico.data) {
      setFalas(historico.data.falas);
      setCartoes(juntarCartoes({}, historico.data.cartoes) as Record<string, CartaoDeAcao>);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carregadoEm]);

  React.useEffect(() => {
    fim.current?.scrollIntoView?.({ block: "end" });
  }, [falas, enviar.isPending]);

  async function perguntar(texto: string) {
    const mensagem = texto.trim();
    if (!mensagem || enviar.isPending) return;
    setErro(null);
    setEntrada("");
    setFalas((f) => [...f, { id: novoId(), role: "user", text: mensagem, actionIds: [] }]);
    try {
      const r = await enviar.mutateAsync({ threadId, mensagem });
      setCartoes((c) => juntarCartoes(c, r.actions) as Record<string, CartaoDeAcao>);
      setFalas((f) => [
        ...f,
        { id: novoId(), role: "assistant", text: r.reply, actionIds: r.actions.map((a) => a.id) },
      ]);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não consegui falar com o copiloto agora.");
    }
  }

  function copiar(texto: string) {
    void navigator.clipboard?.writeText(texto).then(
      () => toast.success("Texto copiado."),
      () => toast.error("Não consegui copiar. Selecione o texto e copie à mão."),
    );
  }

  async function onConfirmar(c: CartaoDeAcao) {
    setCartoes((m) => ({ ...m, [c.id]: { ...c, status: "executing" } }));
    try {
      const r = await confirmar.mutateAsync(c.id);
      setCartoes((m) => ({
        ...m,
        [c.id]: { ...c, status: r.status, result: { resumo: r.resumo, ...(r.pix ? { pix: r.pix } : {}) } },
      }));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Não consegui fazer a ação.";
      setCartoes((m) => ({ ...m, [c.id]: { ...c, status: "failed", result: { resumo: msg }, error: msg } }));
    }
  }

  function onDescartar(c: CartaoDeAcao) {
    setCartoes((m) => ({ ...m, [c.id]: { ...c, status: "dismissed" } }));
    descartar.mutate(c.id);
  }

  const agora = new Date();
  const vazia = falas.length === 0 && !historico.isLoading;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2" data-testid="copiloto">
      <div className="flex items-center justify-between">
        <p className="text-caption text-muted">Só a equipe vê esta conversa.</p>
        <button
          type="button"
          onClick={() =>
            novaConversa.mutate(threadId, {
              onSuccess: () => {
                setFalas([]);
                setCartoes({});
                setErro(null);
              },
              onError: (e) => setErro(e instanceof Error ? e.message : "Não consegui começar outra conversa."),
            })
          }
          disabled={novaConversa.isPending || enviar.isPending || falas.length === 0}
          aria-label="Nova conversa com o copiloto"
          title="Começa uma conversa nova"
          className="rounded-sm p-1 text-muted hover:text-ink disabled:opacity-40"
        >
          <ArrowCounterClockwise size={18} />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
        {vazia ? (
          <div className="space-y-2">
            <p className="text-body-sm text-body">
              Pergunte o que precisar sobre esta conversa ou a reserva do cliente. Mensagem ao cliente e
              mudança na reserva só saem quando você confirma.
            </p>
            {SUGESTOES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => perguntar(s)}
                className="block w-full rounded-md border border-neutral-200 px-3 py-2 text-left text-body-sm text-ink hover:border-mp-primary"
              >
                {s}
              </button>
            ))}
          </div>
        ) : null}

        {historico.isLoading ? <p className="text-body-sm text-muted">Carregando a conversa…</p> : null}
        {historico.error ? (
          <p className="rounded-sm bg-red-50 px-3 py-2 text-body-sm text-red-700">
            {historico.error instanceof Error ? historico.error.message : "Não consegui carregar a conversa."}
          </p>
        ) : null}

        {falas.map((f) =>
          f.role === "system" ? (
            <p key={f.id} className="text-center text-caption text-muted">
              {f.text}
            </p>
          ) : (
            <React.Fragment key={f.id}>
              <Bubble role={f.role === "user" ? "user" : "model"} text={f.text} onCopiar={f.role === "assistant" ? copiar : undefined} />
              {f.actionIds.map((id) =>
                cartoes[id] ? (
                  <CartaoDoCopiloto
                    key={id}
                    cartao={cartoes[id]}
                    agora={agora}
                    onConfirmar={onConfirmar}
                    onDescartar={onDescartar}
                    onCopiar={copiar}
                  />
                ) : null,
              )}
            </React.Fragment>
          ),
        )}

        {enviar.isPending ? <p className="text-body-sm text-muted">O copiloto está consultando…</p> : null}
        {erro ? <p className="rounded-sm bg-red-50 px-3 py-2 text-body-sm text-red-700">{erro}</p> : null}
        <div ref={fim} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void perguntar(entrada);
        }}
        className="flex items-center gap-2 border-t border-neutral-200 pt-2"
      >
        <input
          value={entrada}
          onChange={(e) => setEntrada(e.target.value)}
          placeholder="Pergunte ao copiloto"
          aria-label="Mensagem para o copiloto"
          maxLength={2000}
          className="h-10 min-w-0 flex-1 rounded-sm border border-neutral-200 px-3 text-body-sm outline-none focus:border-mp-primary"
        />
        <Button type="submit" size="icon" disabled={!entrada.trim() || enviar.isPending} aria-label="Enviar ao copiloto">
          <PaperPlaneTilt size={18} />
        </Button>
      </form>
    </div>
  );
}

function CartaoDoCopiloto({
  cartao,
  agora,
  onConfirmar,
  onDescartar,
  onCopiar,
}: {
  cartao: CartaoDeAcao;
  agora: Date;
  onConfirmar: (c: CartaoDeAcao) => void;
  onDescartar: (c: CartaoDeAcao) => void;
  onCopiar: (texto: string) => void;
}) {
  const status = rotuloDoStatus(cartao, agora);
  const ativo = podeConfirmar(cartao, agora);
  const pix = cartao.result?.pix?.copia_e_cola;
  const daConversa = acaoDaConversa(cartao.kind);
  return (
    <div className="space-y-2 rounded-xl border border-neutral-200 bg-white p-3" data-testid="cartao-copiloto">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-body-sm font-semibold text-ink">{rotuloDaAcao(cartao.kind)}</p>
        {cartao.booking_code ? <p className="text-caption text-muted">{cartao.booking_code}</p> : null}
      </div>
      <p className="text-body-sm text-body">{cartao.summary}</p>
      {cartao.texto ? (
        <p className="whitespace-pre-wrap rounded-md bg-neutral-50 px-3 py-2 text-body-sm text-ink" data-testid="texto-da-resposta">
          {cartao.texto}
        </p>
      ) : null}
      {daConversa ? null : <p className="text-body-sm font-medium text-ink">{rotuloDoEfeito(cartao.effect_cents)}</p>}
      {ativo ? (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => onConfirmar(cartao)}>
            {cartao.kind === "reply" ? "Enviar ao cliente" : "Confirmar"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => onDescartar(cartao)}>
            Descartar
          </Button>
        </div>
      ) : status ? (
        <p className={"text-body-sm " + (cartao.status === "failed" ? "text-red-700" : "text-muted")}>{status}</p>
      ) : null}
      {pix ? (
        <button type="button" onClick={() => onCopiar(pix)} className="text-caption font-medium text-mp-primary hover:underline">
          Copiar o PIX para mandar ao cliente
        </button>
      ) : null}
    </div>
  );
}
