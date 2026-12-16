import * as React from "react";
import {
  Copy,
  ImageSquare,
  CaretDown,
  ChatCircleDots,
  MagnifyingGlass,
  Envelope,
  EnvelopeOpen,
  HandPalm,
  Robot,
  PaperPlaneTilt,
  WhatsappLogo,
  Globe,
  CircleNotch,
  Sparkle,
  CheckCircle,
  UserCircle,
} from "@phosphor-icons/react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { CarregandoConversa } from "@/features/inbox/CarregandoConversa";
import { conversaEmImagem } from "@/features/inbox/conversaEmImagem";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ClienteDaConversa, SituacaoNaReserva } from "@/features/inbox/ClienteDaConversa";
import { reservaEmFoco } from "@/features/inbox/reservaNaConversa.logic";
import { reservaDaVez } from "@/features/inbox/situacaoDaReserva.logic";
import { AnexoEscolhido, BotaoDeAnexar, aceitarAnexo } from "@/features/inbox/AnexoParaEnviar";
import { lerAnexo } from "@/features/inbox/anexoParaEnviar.logic";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Bubble } from "@/features/assistant/ChatBubble";
import { Anexo } from "@/features/inbox/Anexo";
import { RetomarConversa } from "@/features/inbox/RetomarConversa";
import { precisaRetomar, primeiroNomeDoCliente } from "@/features/inbox/retomada.logic";
import {
  useAssumirConversa,
  useConversa,
  useConversas,
  useDevolverConversa,
  useMarcarConversa,
  useResponderConversa,
  useSugerirRespostas,
  type ConversaDaLista,
} from "@/features/inbox/api";
import {
  filtrar,
  juntarPaginas,
  naoLida,
  quando,
  quandoCompleto,
  previa,
  rotuloDoTelefone,
  conversaEmTexto,
  textoDaFala,
  type FiltroDaCaixa,
  ordenarPorPrioridade,
  slaEstourado,
  minutosEsperando,
  temChamado,
  linhaDoTempo,
} from "@/features/inbox/inbox.logic";
import { FormularioDeNota, NotaNaConversa } from "@/features/inbox/NotaInterna";
import { CopilotoDaConversa } from "@/features/team-assistant/CopilotoDaConversa";
import { useAuth } from "@/auth/context";

/** Salva o PNG quando o navegador não sabe copiar imagem. */
function baixarImagem(png: Blob, telefone: string) {
  const url = URL.createObjectURL(png);
  const a = document.createElement("a");
  a.href = url;
  a.download = `conversa-${telefone.replace(/\D/g, "") || "movepark"}.png`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Caixa de entrada das conversas da Mia.
 *
 * Lista à esquerda, conversa à direita, como todo mundo espera de um painel de
 * atendimento. O Studio do Mastra mostra as mesmas conversas, mas por id cru e sem
 * busca: serve para depurar, não para acompanhar cliente.
 *
 * As conversas vivem no Postgres do BeastBots, outro projeto Supabase, então tudo passa
 * pela Edge `mia-inbox`. Ver `features/inbox/api.ts`.
 */
export default function ManagerConversas() {
  const [busca, setBusca] = React.useState("");

  /**
   * O termo só vai ao servidor quando a pessoa para de digitar.
   *
   * Sem isso, "voucher" dispara sete consultas, uma por letra, e as respostas voltam
   * fora de ordem: a lista pisca com o resultado de "vouch" depois do de "voucher".
   */
  const [termo, setTermo] = React.useState("");
  React.useEffect(() => {
    const t = setTimeout(() => setTermo(busca.trim()), 350);
    return () => clearTimeout(t);
  }, [busca]);
  const [filtro, setFiltro] = React.useState<FiltroDaCaixa>("todas");

  /**
   * A conversa aberta mora na URL (`?c=<thread>`), desde 07/12/2026.
   *
   * O "Ir para a conversa" do chamado, na reserva e no Telegram, caía na lista geral: a tela
   * não tinha como receber qual conversa abrir. Com a URL, o link abre direto, o voltar do
   * navegador funciona e dá para mandar o endereço para um colega.
   */
  const [params, setParams] = useSearchParams();
  const aberta = params.get("c");
  const setAberta = React.useCallback(
    (id: string | null) =>
      setParams(
        (atual) => {
          const p = new URLSearchParams(atual);
          if (id) p.set("c", id);
          else p.delete("c");
          return p;
        },
        { replace: false },
      ),
    [setParams],
  );

  // O recorte vai ao servidor: "Chamados" precisa achar o chamado da página dois também.
  const lista = useConversas(true, termo, filtro === "todas" ? "" : filtro);
  /**
   * Feedback da busca: enquanto a pessoa digita (antes do atraso de 350 ms) ou enquanto o
   * servidor responde, a lista avisa que está buscando e esmaece a anterior. Sem isso, a busca
   * parecia não ter funcionado nos segundos em que a resposta ainda vinha.
   */
  const digitando = busca.trim() !== termo;
  const buscando =
    digitando || (lista.isFetching && !lista.isFetchingNextPage && lista.isPlaceholderData);
  const conversa = useConversa(aberta);
  const marcar = useMarcarConversa();
  const assumir = useAssumirConversa();
  const devolver = useDevolverConversa();
  const responder = useResponderConversa();
  const sugerir = useSugerirRespostas();
  const [sugestoes, setSugestoes] = React.useState<string[]>([]);
  // Em tela estreita o painel do cliente não cabe ao lado: abre num popup.
  const [clienteAberto, setClienteAberto] = React.useState(false);
  // Aba do painel lateral: o cliente ou o copiloto da equipe.
  const [abaLateral, setAbaLateral] = React.useState<"cliente" | "copiloto">("cliente");
  const [resposta, setResposta] = React.useState("");
  // A caixa de baixo escreve para o cliente ou anota para a equipe (nota interna, 08/12/2026).
  const [modo, setModo] = React.useState<"responder" | "nota">("responder");
  const { session } = useAuth();
  // Sugestão de uma conversa não vale para a outra.
  React.useEffect(() => setSugestoes([]), [aberta]);
  const [gerandoImagem, setGerandoImagem] = React.useState(false);
  const fim = React.useRef<HTMLDivElement>(null);

  const assumida = !!conversa.data?.assumidaPor;

  /**
   * Rola para a última mensagem ao abrir e a cada fala nova.
   *
   * Sem isto a conversa abre no começo, e quem está atendendo precisa rolar até o fim
   * para ver o que acabou de chegar. Vi isso na tela antes de qualquer teste pegar.
   */
  React.useEffect(() => {
    fim.current?.scrollIntoView({ block: "end" });
  }, [conversa.data?.falas, conversa.data?.notas, aberta]);

  // Arquivo ou imagem que vai junto com a resposta (16/12/2026). O texto vira a legenda.
  const [anexo, setAnexo] = React.useState<File | null>(null);
  const [lendoAnexo, setLendoAnexo] = React.useState(false);
  // Anexo de uma conversa não vale para a outra.
  React.useEffect(() => setAnexo(null), [aberta]);
  const enviando = responder.isPending || lendoAnexo;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const texto = resposta.trim();
    if ((!texto && !anexo) || !aberta || enviando) return;
    let arquivo;
    if (anexo) {
      setLendoAnexo(true);
      try {
        arquivo = await lerAnexo(anexo);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Não consegui ler o arquivo.");
        return;
      } finally {
        setLendoAnexo(false);
      }
    }
    responder.mutate(
      { threadId: aberta, texto, ...(arquivo ? { anexo: arquivo } : {}) },
      {
        onSuccess: () => {
          setResposta("");
          setSugestoes([]);
          setAnexo(null);
        },
        onError: (err) => toast.error(err instanceof Error ? err.message : "Não consegui enviar."),
      },
    );
  }

  /**
   * A busca acontece no servidor; aqui sobra só o recorte por estado (não lidas,
   * assumidas), que é sobre o que já está na tela.
   */
  const carregadas = React.useMemo(() => juntarPaginas(lista.data?.pages), [lista.data]);

  /**
   * O telefone do cabeçalho sai da LISTA enquanto a conversa carrega.
   *
   * Lendo só a conversa aberta, o cabeçalho dizia "sem número" durante a espera, e um
   * cabeçalho que se corrige sozinho depois de dois segundos faz duvidar de tudo o que
   * está na tela. A lista já sabe o número: foi ela que ofereceu a conversa.
   */
  const linhaAberta = React.useMemo(
    () => carregadas.find((c) => c.id === aberta) ?? null,
    [carregadas, aberta],
  );
  const telefoneDaConversa = conversa.data?.telefone || linhaAberta?.telefone || "";
  const chamadoAberto =
    !!conversa.data?.chamado ||
    !!conversa.data?.humanoPedidoEm ||
    (!!linhaAberta && temChamado(linhaAberta));
  /**
   * O botão de atendimento não muda de ação debaixo do cursor (08/12/2026).
   *
   * Lendo só a conversa aberta, ele dizia "Assumir" enquanto ela carregava e virava "Encerrar
   * chamado" quando ela chegava. Um clique nesse meio encerrou um chamado de verdade. Agora o
   * rótulo sai da lista durante a espera (como o telefone) e o botão só aceita clique com a
   * conversa carregada, que é quando a ação é a que está escrita.
   */
  const assumidaNoBotao = conversa.data ? assumida : !!linhaAberta?.assumida_por;
  const botaoPronto = !!conversa.data && !conversa.isLoading;
  const codigoDoChamado = conversa.data?.chamado ?? linhaAberta?.chamado ?? null;
  const reservaDoChamado = conversa.data?.chamadoReserva ?? linhaAberta?.chamado_reserva ?? null;
  const motivoDoPedido = conversa.data?.humanoMotivo ?? linhaAberta?.humano_motivo ?? null;
  // Janela de 24 horas do WhatsApp fechada: a caixa de texto dá lugar ao modelo de retomada.
  const janelaFechada = precisaRetomar({
    janela: conversa.data?.janela,
    origem: linhaAberta?.origem,
    telefone: telefoneDaConversa,
  });

  // A reserva que importa agora (a do chamado, ou a que está acontecendo) e onde o carro está.
  const reservasDaConversa = conversa.data?.reservas ?? [];
  const daVez = reservaDaVez(
    reservasDaConversa,
    reservaEmFoco(reservasDaConversa, reservaDoChamado),
  );

  const painelDoCliente = !aberta ? null : conversa.isLoading ? (
    <Skeleton className="h-32 w-full" />
  ) : (
    <ClienteDaConversa
      key={aberta}
      threadId={aberta}
      reservas={conversa.data?.reservas ?? []}
      vinculos={conversa.data?.vinculos ?? []}
      codigoDoChamado={reservaDoChamado}
    />
  );

  function pedirSugestoes() {
    if (!aberta) return;
    sugerir.mutate(
      { threadId: aberta },
      {
        onSuccess: (r) => setSugestoes(r.sugestoes),
        onError: (e) =>
          toast.error(e instanceof Error ? e.message : "Não consegui gerar sugestões."),
      },
    );
  }

  // Suporte prioritário (Superflex): quem espera resposta e tem prioridade sobe para o topo.
  const visiveis = React.useMemo(
    () => ordenarPorPrioridade(filtrar(carregadas, filtro, "")),
    [carregadas, filtro],
  );
  const totalNaoLidas = React.useMemo(() => carregadas.filter(naoLida).length, [carregadas]);

  /**
   * Rolagem infinita: uma âncora no fim da lista pede a próxima página ao aparecer.
   *
   * `IntersectionObserver` em vez de escutar `scroll`: ele não roda em toda rolagem e
   * não precisa medir altura, que é onde esse tipo de código costuma errar.
   */
  const ancora = React.useRef<HTMLLIElement>(null);
  React.useEffect(() => {
    const alvo = ancora.current;
    if (!alvo || !lista.hasNextPage) return;
    const obs = new IntersectionObserver((entradas) => {
      if (entradas[0]?.isIntersecting && !lista.isFetchingNextPage) lista.fetchNextPage();
    });
    obs.observe(alvo);
    return () => obs.disconnect();
  }, [lista.hasNextPage, lista.isFetchingNextPage, lista]);

  /**
   * Abrir uma conversa marca como lida.
   *
   * É o que a pessoa espera, e evita o passo manual que ninguém faz. Marcar de volta
   * como não lida continua existindo, no botão do cabeçalho.
   */
  function abrir(c: ConversaDaLista) {
    setAberta(c.id);
    if (naoLida(c)) marcar.mutate({ threadId: c.id, lida: true });
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col gap-4">
      <PageHeader
        title="Conversas"
        description="O que os clientes falam com a Mia no WhatsApp, em tempo quase real."
        actions={
          totalNaoLidas > 0 ? (
            <span className="rounded-full bg-mp-primary px-3 py-1 text-body-sm text-white">
              {totalNaoLidas} não {totalNaoLidas === 1 ? "lida" : "lidas"}
            </span>
          ) : null
        }
      />

      <div className="flex min-h-0 flex-1 gap-4">
        {/* Coluna da lista */}
        <aside className="flex w-[340px] shrink-0 flex-col gap-3 rounded-lg border border-neutral-200 bg-white p-3">
          <div className="relative">
            {buscando ? (
              <CircleNotch
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 animate-spin text-muted"
                aria-hidden
              />
            ) : (
              <MagnifyingGlass
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
            )}
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por telefone ou por qualquer palavra"
              aria-label="Buscar conversa"
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ["todas", "Todas"],
                ["chamados", "Chamados"],
                ["nao-lidas", "Não lidas"],
                ["assumidas", "Assumidas"],
              ] as const
            ).map(([valor, rotulo]) => (
              <Button
                key={valor}
                type="button"
                size="sm"
                aria-pressed={filtro === valor}
                variant={filtro === valor ? "primary" : "secondary"}
                onClick={() => setFiltro(valor)}
              >
                {rotulo}
              </Button>
            ))}
          </div>

          {buscando || (lista.isFetching && lista.isPlaceholderData) ? (
            <p className="text-body-sm text-muted" aria-live="polite">
              {termo || busca.trim() ? "Buscando em todas as conversas…" : "Atualizando a lista…"}
            </p>
          ) : null}

          <div
            className={`min-h-0 flex-1 overflow-y-auto transition-opacity ${buscando ? "opacity-50" : ""}`}
            aria-busy={buscando}
          >
            {lista.isError && !lista.data ? (
              <EmptyState
                icon={<ChatCircleDots size={28} />}
                title="Não consegui carregar as conversas"
                description={
                  lista.error instanceof Error ? lista.error.message : "Tente de novo em instantes."
                }
              />
            ) : lista.isLoading ? (
              <div className="space-y-2" aria-busy="true">
                <p className="text-body-sm text-muted">Carregando as conversas…</p>
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : visiveis.length === 0 ? (
              <EmptyState
                icon={<ChatCircleDots size={28} />}
                title={
                  filtro === "chamados" && !termo
                    ? "Nenhum chamado aberto"
                    : termo || filtro !== "todas"
                      ? "Nada com esse recorte"
                      : "Nenhuma conversa ainda"
                }
                description={
                  termo || filtro !== "todas"
                    ? "Tente outro termo ou limpe o filtro."
                    : "Quando alguém escrever para a Mia no WhatsApp, a conversa aparece aqui."
                }
              />
            ) : (
              <ul className="flex flex-col">
                {visiveis.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => abrir(c)}
                      aria-label={`Conversa com ${rotuloDoTelefone(c.telefone)}`}
                      aria-current={aberta === c.id}
                      className={`w-full rounded-sm px-3 py-2 text-left transition-colors hover:bg-neutral-50 ${
                        aberta === c.id ? "bg-neutral-100" : ""
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`flex items-center gap-1.5 text-body-md ${naoLida(c) ? "font-semibold text-ink" : "text-body"}`}
                        >
                          {/*
                            De onde a conversa veio. A tabela não tem coluna de canal: a
                            origem sai do formato do id, no servidor.
                          */}
                          {c.origem === "webchat" ? (
                            <Globe size={14} className="shrink-0 text-muted" aria-label="Webchat" />
                          ) : (
                            <WhatsappLogo
                              size={14}
                              weight="fill"
                              className="shrink-0 text-emerald-600"
                              aria-label="WhatsApp"
                            />
                          )}
                          {rotuloDoTelefone(c.telefone)}
                        </span>
                        <span className="shrink-0 text-body-sm text-muted">
                          {quando(c.ultima_em)}
                        </span>
                      </div>
                      <p className="line-clamp-1 text-body-sm text-muted">
                        {previa(c.ultimo_texto) || "sem mensagem"}
                      </p>
                      <span className="flex items-center gap-2 text-body-sm">
                        <span className="text-muted">
                          {c.origem === "webchat" ? "Webchat" : "WhatsApp"}
                        </span>
                        {c.chamado ? (
                          <span
                            className="rounded-full bg-badge-pending-bg px-2 py-0.5 text-caption font-semibold text-badge-pending-fg"
                            title="Aberto pelo cliente na reserva: uma pessoa responde, o agente está mudo"
                          >
                            Chamado {c.chamado}
                          </span>
                        ) : c.humano_pedido_em ? (
                          <span
                            className="rounded-full bg-badge-pending-bg px-2 py-0.5 text-caption font-semibold text-badge-pending-fg"
                            title={
                              c.humano_motivo
                                ? `Pediu atendimento: ${c.humano_motivo}`
                                : "Pediu atendimento à Mia"
                            }
                          >
                            Pediu atendimento
                          </span>
                        ) : c.assumida_por ? (
                          <span className="text-mp-indigo">Assumida pela equipe</span>
                        ) : null}
                        {c.prioridade ? (
                          <span
                            className={`rounded-full px-2 py-0.5 text-caption font-semibold ${slaEstourado(c) ? "bg-badge-cancelled-bg text-badge-cancelled-fg" : "bg-badge-active-bg text-badge-active-fg"}`}
                            title={`Reserva ${c.prioridade.reserva}: resposta em até ${c.prioridade.sla_minutos} min`}
                          >
                            Superflex · SLA {c.prioridade.sla_minutos} min
                            {slaEstourado(c) ? ` · esperando há ${minutosEsperando(c)} min` : ""}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                ))}
                <li ref={ancora} className="py-2 text-center text-body-sm text-muted">
                  {lista.isFetchingNextPage
                    ? "Carregando mais…"
                    : lista.hasNextPage
                      ? " "
                      : "Fim da lista."}
                </li>
              </ul>
            )}
          </div>
        </aside>

        {/* Coluna da conversa */}
        <section className="flex min-w-0 flex-1 flex-col rounded-lg border border-neutral-200 bg-white">
          {!aberta ? (
            <div className="flex flex-1 items-center justify-center">
              <EmptyState
                icon={<ChatCircleDots size={28} />}
                title="Escolha uma conversa"
                description="A lista ao lado mostra quem falou com a Mia."
              />
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 px-4 py-3">
                <div className="min-w-0">
                  <p className="whitespace-nowrap text-title-md text-ink">
                    {rotuloDoTelefone(telefoneDaConversa)}
                  </p>
                  <p className="text-body-sm text-muted">
                    {chamadoAberto
                      ? `${codigoDoChamado ? `Chamado ${codigoDoChamado}` : "Pediu atendimento"}: a Mia está em silêncio`
                      : conversa.data?.assumidaPor
                        ? "Assumida pela equipe: a Mia está em silêncio"
                        : "A Mia está respondendo"}
                  </p>
                  {motivoDoPedido ? (
                    <p className="text-body-sm text-body">Motivo: {motivoDoPedido}</p>
                  ) : null}
                  {daVez ? (
                    <div className="mt-1">
                      <SituacaoNaReserva r={daVez.reserva} comReserva />
                    </div>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="wide:hidden"
                    onClick={() => setClienteAberto(true)}
                  >
                    <UserCircle size={16} />
                    Cliente
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={assumidaNoBotao ? "primary" : "secondary"}
                    disabled={!botaoPronto || assumir.isPending || devolver.isPending}
                    onClick={() => {
                      const acao = assumida ? devolver : assumir;
                      acao.mutate(
                        { threadId: aberta },
                        {
                          onSuccess: () =>
                            toast.success(
                              assumida
                                ? chamadoAberto
                                  ? "Chamado encerrado. A Mia volta a responder."
                                  : "Devolvida. A Mia volta a responder."
                                : "Assumida. A Mia não responde mais nesta conversa.",
                            ),
                          onError: (e) =>
                            toast.error(e instanceof Error ? e.message : "Não consegui mudar."),
                        },
                      );
                    }}
                  >
                    {assumidaNoBotao ? (
                      chamadoAberto ? (
                        <CheckCircle size={16} />
                      ) : (
                        <Robot size={16} />
                      )
                    ) : (
                      <HandPalm size={16} />
                    )}
                    {/* Encerrar o chamado É devolver à Mia: uma ação só, que também fecha o
                      chamado no Hub (Edge mia-inbox). A reserva não tem mais esse botão. */}
                    {assumidaNoBotao
                      ? chamadoAberto
                        ? "Encerrar chamado"
                        : "Devolver"
                      : "Assumir"}
                  </Button>
                  {/*
                  Um botao so', com os dois formatos dentro.

                  Dois botoes lado a lado obrigavam a ler os dois para escolher, e a
                  acao e' uma: levar a conversa embora. O formato e' detalhe da acao,
                  entao ele mora no menu.
                */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" size="sm" variant="secondary" disabled={!conversa.data}>
                        <Copy size={16} />
                        {gerandoImagem ? "Gerando…" : "Copiar conversa"}
                        <CaretDown size={14} />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onSelect={() => {
                          const texto = conversaEmTexto(
                            conversa.data?.falas ?? [],
                            telefoneDaConversa,
                          );
                          navigator.clipboard
                            ?.writeText(texto)
                            .then(() => toast.success("Conversa copiada. Já dá para colar."))
                            .catch(() => toast.error("Não consegui copiar. Tente de novo."));
                        }}
                      >
                        <Copy size={16} />
                        Copiar em texto
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={async () => {
                          setGerandoImagem(true);
                          try {
                            const png = await conversaEmImagem(
                              conversa.data?.falas ?? [],
                              telefoneDaConversa,
                              // O id da conversa vai junto: sem ele os anexos nao tem
                              // como ser buscados, e a foto vira so' a palavra "imagem".
                              aberta ?? "",
                            );
                            /*
                            `ClipboardItem` e' o unico jeito de por' imagem na area de
                            transferencia, e nem todo navegador tem. Sem ele a imagem
                            ja' existe: vale mais baixar do que dizer "nao deu".
                          */
                            if (typeof ClipboardItem === "function" && navigator.clipboard?.write) {
                              await navigator.clipboard.write([
                                new ClipboardItem({ "image/png": png }),
                              ]);
                              toast.success("Imagem copiada. Já dá para colar.");
                            } else {
                              baixarImagem(png, telefoneDaConversa);
                              toast.success("Imagem baixada: este navegador não copia imagem.");
                            }
                          } catch (e) {
                            toast.error(
                              e instanceof Error ? e.message : "Não consegui gerar a imagem.",
                            );
                          } finally {
                            setGerandoImagem(false);
                          }
                        }}
                      >
                        <ImageSquare size={16} />
                        Copiar em imagem
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={marcar.isPending}
                    onClick={() =>
                      marcar.mutate(
                        { threadId: aberta, lida: false },
                        {
                          onSuccess: () => toast.success("Marcada como não lida."),
                          onError: (e) =>
                            toast.error(e instanceof Error ? e.message : "Não consegui marcar."),
                        },
                      )
                    }
                  >
                    {marcar.isPending ? <Envelope size={16} /> : <EnvelopeOpen size={16} />}
                    Não lida
                  </Button>
                </div>
              </header>

              <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {conversa.isLoading ? (
                  <CarregandoConversa />
                ) : (conversa.data?.falas ?? []).length === 0 &&
                  (conversa.data?.notas ?? []).length === 0 ? (
                  <EmptyState title="Conversa sem mensagens" />
                ) : (
                  linhaDoTempo(conversa.data?.falas ?? [], conversa.data?.notas ?? []).map(
                    (item, i) =>
                      item.tipo === "nota" ? (
                        <NotaNaConversa
                          key={`nota-${item.nota.id}`}
                          nota={item.nota}
                          threadId={aberta}
                          minha={!!session?.userId && item.nota.autor_id === session.userId}
                        />
                      ) : (
                        (() => {
                          const f = item.fala;
                          return (
                            <div
                              key={f.id || i}
                              /*
                        `items-*` NAO entra aqui: a `Bubble` ja se alinha sozinha, com
                        um `flex justify-end` de largura cheia por dentro. Encolhendo o
                        pai, o `max-w-[80%]` dela passava a ser 80% de quase nada, e a
                        bolha vazava para fora do container. Alinhamento fica so' nos
                        anexos, que nao tem essa mecanica.
                      */
                              className="flex flex-col gap-1"
                            >
                              {/*
                        Quem escreveu, e nao so' de que lado veio.

                        Os dois baloes da esquerda sao a Mia e a equipe, e sem nome eles
                        se confundem: quem abre a conversa amanha nao sabe se aquela
                        frase foi o robo ou um colega. A fala do cliente nao leva
                        assinatura, porque o nome dele ja esta' no topo da tela.
                      */}
                              {f.autor ? (
                                // A assinatura acompanha o balao: a' esquerda ela ficaria orfa,
                                // longe da fala que assina.
                                <span className="self-end text-[11px] text-muted">{f.autor}</span>
                              ) : null}
                              {f.texto ? (
                                <Bubble
                                  /*
                        O CLIENTE fica a' esquerda, em cinza; quem atende fica a'
                        direita, em roxo. E' o arranjo do WhatsApp Web, e a caixa de
                        entrada e' lida por quem atende: inverter isso faz a pessoa ler
                        a propria equipe como se fosse o cliente.

                        A `Bubble` chama de "user" o lado direito, porque nasceu na
                        bolinha de teste, onde quem escreve e' voce. Aqui quem escreve
                        e' a Mia ou a equipe, entao o papel do balao e' o oposto do
                        papel na conversa.
                      */
                                  role={f.papel === "cliente" ? "model" : "user"}
                                  // O markdown segue quem FALA, nao o lado: a Mia responde em
                                  // markdown mesmo estando a' direita.
                                  markdown={f.papel === "agente"}
                                  text={textoDaFala(f.texto)}
                                />
                              ) : null}
                              {/*
                        `?? []` porque um formato inesperado do servidor NAO pode
                        derrubar a tela. Aconteceu: um deploy do backend ficou para tras,
                        a fala veio sem `anexos`, e a pagina inteira virou "Algo deu
                        errado" em vez de mostrar a conversa que ela ja tinha.
                      */}
                              {(f.anexos ?? []).length > 0 ? (
                                <div
                                  className={`flex flex-col gap-1 ${f.papel === "cliente" ? "items-start" : "items-end"}`}
                                >
                                  {(f.anexos ?? []).map((a) => (
                                    <Anexo
                                      key={a.parte}
                                      threadId={aberta}
                                      messageId={f.id}
                                      anexo={a}
                                      em={f.em}
                                    />
                                  ))}
                                </div>
                              ) : null}
                              {/* Data e hora embaixo do balão, do lado de quem falou. */}
                              {quandoCompleto(f.em) ? (
                                <time
                                  dateTime={f.em}
                                  className={`text-[11px] text-muted ${f.papel === "cliente" ? "self-start" : "self-end"}`}
                                >
                                  {quandoCompleto(f.em)}
                                </time>
                              ) : null}
                            </div>
                          );
                        })()
                      ),
                  )
                )}
                <div ref={fim} />
              </div>

              {/*
                A caixa de resposta só aparece com a conversa assumida.
                Responder sem assumir deixaria a Mia e a pessoa falando por cima uma da
                outra, cada uma sem saber da outra.
              */}
              {aberta ? (
                <div
                  className="flex gap-1 border-t border-neutral-200 px-3 pt-2"
                  role="tablist"
                  aria-label="O que escrever"
                >
                  {(
                    [
                      ["responder", "Responder"],
                      ["nota", "Nota interna"],
                    ] as const
                  ).map(([v, rotulo]) => (
                    <button
                      key={v}
                      type="button"
                      role="tab"
                      aria-selected={modo === v}
                      onClick={() => setModo(v)}
                      className={`rounded-md px-2.5 py-1 text-body-sm ${
                        modo === v
                          ? "bg-surface-soft font-medium text-ink"
                          : "text-muted hover:text-ink"
                      }`}
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>
              ) : null}
              {aberta && modo === "nota" ? (
                <div className="p-3">
                  <FormularioDeNota threadId={aberta} />
                </div>
              ) : assumida && janelaFechada && aberta && conversa.data?.janela ? (
                <RetomarConversa
                  threadId={aberta}
                  janela={conversa.data.janela}
                  nomeSugerido={primeiroNomeDoCliente(conversa.data.reservas)}
                />
              ) : assumida ? (
                <form onSubmit={enviar} className="flex flex-col gap-2 p-3">
                  {/*
                    Rascunhos por IA (07/12/2026): tocar num deles põe o texto na caixa, para
                    editar antes de mandar. Nada sai sem o Enviar.
                  */}
                  {sugestoes.length > 0 ? (
                    <div className="flex flex-col gap-1.5" aria-label="Respostas sugeridas">
                      {sugestoes.map((sg, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setResposta(sg)}
                          className="rounded-md border border-hairline bg-surface-soft px-3 py-2 text-left text-body-sm text-ink hover:border-ink"
                        >
                          {sg}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  {anexo ? (
                    <AnexoEscolhido arquivo={anexo} onRemover={() => setAnexo(null)} />
                  ) : null}
                  <div className="flex items-end gap-2">
                    <BotaoDeAnexar onEscolher={setAnexo} disabled={enviando} />
                    <Textarea
                      value={resposta}
                      onChange={(e) => setResposta(e.target.value)}
                      onPaste={(e) => {
                        // Print colado vira anexo, como no WhatsApp Web. Texto colado segue normal.
                        const colado = Array.from(e.clipboardData?.files ?? [])[0];
                        if (!colado) return;
                        e.preventDefault();
                        const aceito = aceitarAnexo(colado);
                        if (aceito) setAnexo(aceito);
                      }}
                      onKeyDown={(e) => {
                        // Enter envia; Shift+Enter quebra a linha, como no WhatsApp Web.
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          enviar(e as unknown as React.FormEvent);
                        }
                      }}
                      placeholder={anexo ? "Legenda (opcional)" : "Escreva para o cliente…"}
                      aria-label="Resposta para o cliente"
                      disabled={enviando}
                      rows={2}
                      className="min-h-[44px] resize-none"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={pedirSugestoes}
                      disabled={sugerir.isPending}
                      title="A IA lê a conversa e propõe três respostas. Nada é enviado sem você."
                    >
                      {sugerir.isPending ? (
                        <CircleNotch size={16} className="animate-spin" />
                      ) : (
                        <Sparkle size={16} />
                      )}
                      {sugerir.isPending ? "Pensando…" : "Sugerir resposta"}
                    </Button>
                    <Button
                      type="submit"
                      size="icon"
                      aria-label="Enviar"
                      disabled={(!resposta.trim() && !anexo) || enviando}
                    >
                      {enviando && anexo ? (
                        <CircleNotch size={18} className="animate-spin" />
                      ) : (
                        <PaperPlaneTilt size={18} />
                      )}
                    </Button>
                  </div>
                </form>
              ) : (
                <p className="px-4 py-3 text-body-sm text-muted">
                  Assuma a conversa para escrever ao cliente. Enquanto isso, a Mia responde.
                </p>
              )}
            </>
          )}
        </section>

        {/*
          O cliente ao lado da conversa (07/12/2026): quem é, as reservas dele (do Hub e do site),
          os vínculos guardados e a busca para ligar outro cadastro.
        */}
        {aberta ? (
          <aside className="hidden w-[320px] shrink-0 flex-col gap-3 overflow-y-auto rounded-lg border border-neutral-200 bg-white p-4 wide:flex">
            <AbasDoPainel aba={abaLateral} onAba={setAbaLateral} />
            {abaLateral === "cliente" ? (
              painelDoCliente
            ) : (
              <CopilotoDaConversa key={aberta} threadId={aberta} />
            )}
          </aside>
        ) : null}
        <Dialog open={clienteAberto && !!aberta} onOpenChange={setClienteAberto}>
          <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="sr-only">Cliente e copiloto</DialogTitle>
              <AbasDoPainel aba={abaLateral} onAba={setAbaLateral} />
            </DialogHeader>
            {abaLateral === "cliente" ? (
              painelDoCliente
            ) : aberta ? (
              <div className="flex h-[60vh] flex-col">
                <CopilotoDaConversa key={aberta} threadId={aberta} />
              </div>
            ) : null}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

/** As duas abas do painel ao lado da conversa: quem é o cliente e o copiloto da equipe. */
function AbasDoPainel({
  aba,
  onAba,
}: {
  aba: "cliente" | "copiloto";
  onAba: (a: "cliente" | "copiloto") => void;
}) {
  const item = (valor: "cliente" | "copiloto", rotulo: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={aba === valor}
      onClick={() => onAba(valor)}
      className={
        "flex-1 rounded-sm px-3 py-1.5 text-body-sm font-medium transition-colors " +
        (aba === valor ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink")
      }
    >
      {rotulo}
    </button>
  );
  return (
    <div
      role="tablist"
      aria-label="Painel da conversa"
      className="flex gap-1 rounded-md bg-neutral-100 p-1"
    >
      {item("cliente", "Cliente")}
      {item("copiloto", "Copiloto")}
    </div>
  );
}
