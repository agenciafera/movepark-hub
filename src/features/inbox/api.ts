import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { PriceBreakdownLike } from "@/features/bookings/bookingMoney.logic";
import type { FareBenefitKey } from "@/lib/fares";

/**
 * Caixa de entrada das conversas da Mia.
 *
 * ## Por que passa por uma Edge
 *
 * As conversas moram no Postgres do BeastBots, que é **outro projeto Supabase**. O
 * cliente daqui não alcança aquele banco, e o `/inbox` de lá exige o
 * `MASTRA_ADMIN_TOKEN`, que não pode viver num bundle servido ao navegador. A Edge
 * `mia-inbox` confere o papel e guarda o segredo.
 *
 * ## Sem tempo real, e é por isso
 *
 * O `useLeadsRealtime` que existe no projeto escuta o Postgres do Hub. Estas conversas
 * estão noutro projeto, fora do alcance do canal. Então é polling, com intervalo curto
 * na conversa aberta e mais folgado na lista.
 */

export type OrigemDaConversa = "whatsapp" | "webchat";

export type ConversaDaLista = {
  id: string;
  telefone: string;
  origem: OrigemDaConversa;
  titulo: string | null;
  ultima_em: string | null;
  ultimo_papel: string | null;
  ultimo_texto: string | null;
  total: number;
  lida_ate: string | null;
  assumida_por: string | null;
  assumida_em: string | null;
  /** Superflex com reserva ativa (suporte prioritário, Q-028). Derivado pelo servidor. */
  prioridade?: { tier: string; reserva: string; sla_minutos: number } | null;
  /** Código do chamado aberto pelo cliente na reserva (CH-XXXXXX), até a equipe devolver ao agente. */
  chamado?: string | null;
  chamado_em?: string | null;
  /** A reserva do chamado (MP-XXXXXX), quando ele nasceu da reserva ou a Mia anotou. */
  chamado_reserva?: string | null;
  /** O cliente pediu atendimento à Mia e ela passou a conversa (07/12/2026). */
  humano_pedido_em?: string | null;
  humano_motivo?: string | null;
};

/**
 * Uma reserva ligada à conversa (07/12/2026), do Hub ou do site white-label do parceiro.
 *
 * `tipo: "site"` só se vê e se abre: o dinheiro e as ações dela vivem no site do parceiro. O
 * `code` da reserva do site é o número do pedido, que se repete entre empresas; quem a
 * identifica é o `id`. Os `por_*` dizem por que ela apareceu na conversa.
 */
export type ReservaDaConversa = {
  tipo: "hub" | "site";
  id: string;
  code: string;
  status: string;
  check_in_at: string;
  check_out_at: string;
  fare_tier: string | null;
  location_name: string | null;
  company_name: string | null;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  open_tickets: number;
  por_telefone: boolean;
  por_email: boolean;
  por_vinculo: boolean;
  /** O que ajuda o atendente a decidir: dinheiro, plano, benefícios, carro e pátio. Ausente em backend antigo. */
  detalhes?: DetalhesDaReserva | null;
};

/** Item gravado pelo espelho do site do parceiro. */
export type ItemDoSite = {
  product_name?: string | null;
  product_slug?: string | null;
  quantity: number;
  unit_price: number;
  is_spot?: boolean;
};

/**
 * Montado pela `inbox_booking_rows`. Valores em reais. Hub: `price_breakdown` e pagamentos (a
 * compra e o que foi pago depois, como troca de data e upgrade). Site: itens, total e pago.
 */
export type DetalhesDaReserva = {
  total?: number | null;
  pago?: number | null;
  estornado?: number | null;
  /** Hub: "pix" ou "card". Site: o nome do meio de pagamento como o site grava. */
  forma?: string | null;
  parcelas?: number | null;
  cobrado_na_compra?: number | null;
  price_breakdown?: PriceBreakdownLike | null;
  itens?: ItemDoSite[] | null;
  beneficios?: Partial<Record<FareBenefitKey, boolean>> | null;
  cancelar_ate?: string | null;
  placa?: string | null;
  veiculo?: string | null;
  passageiros?: number | null;
  pcd?: boolean | null;
  voo?: string | null;
  entrou_em?: string | null;
  saiu_em?: string | null;
  protecao_usada?: number | null;
  /** Só no site: "compareceu", "no_show" ou "pendente". */
  presenca?: string | null;
};

/** O elo guardado entre a conversa e um cadastro: reserva, e-mail ou outro telefone. */
export type VinculoDaConversa = {
  id: string;
  kind: "reserva" | "email" | "telefone";
  /** E-mail, telefone (10 dígitos) ou, para reserva, o código do Hub ou o id da reserva do site. */
  value: string;
  /** Código para exibir quando o vínculo é de reserva. */
  code: string | null;
  /** Quem ligou: a equipe, a Mia ao passar a conversa, ou sozinho pelo que o cliente escreveu. */
  source: "equipe" | "mia" | "auto";
  created_at: string;
};

export type JanelaDoWhatsApp = {
  aberta: boolean;
  ultimaDoCliente: string | null;
  fechaEm: string | null;
};

/** Um cliente achado na busca geral, agrupado por e-mail (ou telefone). */
export type ClienteAchado = {
  nome: string | null;
  email: string | null;
  telefone: string | null;
  total: number;
  reservas: ReservaDaConversa[];
};

/** A ficha de um anexo. Os bytes vêm depois, por `useAnexo`. */
export type AnexoDaFala = {
  parte: number;
  mime: string;
  tipo: "imagem" | "audio" | "video" | "figurinha" | "arquivo";
  nome: string;
  bytes: number;
  /**
   * Só em áudio: o que o cliente falou, ou `null` enquanto ninguém transcreveu.
   *
   * O BeastBots transcreve na chegada e grava na mensagem, então em geral o texto já vem
   * com a conversa. Ausente (`undefined`) é backend anterior a 16/10/2026.
   */
  transcricao?: string | null;
};

/**
 * Arquivo ou imagem que a equipe manda junto com a resposta (16/12/2026). `dados` é o base64
 * puro. O texto da resposta vira a legenda.
 */
export type AnexoParaEnviar = { nome: string; mime: string; dados: string };

export type FalaDaConversa = {
  id: string;
  papel: "cliente" | "agente";
  /** Quem escreveu: "Mia", o nome de quem assumiu, ou vazio na fala do cliente. */
  autor: string;
  texto: string;
  em: string;
  anexos: AnexoDaFala[];
};

/**
 * Nota interna da equipe na conversa (08/12/2026). Mora no Hub (`inbox_note`), nunca vai ao
 * cliente nem à Mia. A tela intercala com as falas pela hora.
 */
export type NotaDaConversa = {
  id: string;
  texto: string;
  /** O nome de quem escreveu, gravado na hora, ou o nome da chave de API de um agente. */
  autor: string;
  /** O uid de quem escreveu; vazio quando foi um agente de IA. Só o autor apaga. */
  autor_id: string | null;
  em: string;
  /**
   * "assumiu" é a nota que o servidor grava sozinho quando outra pessoa passa a atender
   * (16/12/2026). Ausente em backend antigo, e aí vale como "manual".
   */
  tipo?: "manual" | "assumiu";
  /** Só na nota de "assumiu": quem passou a atender e de quem a conversa veio. */
  atendente?: {
    /** O uid de quem assumiu; vazio quando foi um agente de IA. */
    id: string | null;
    nome: string;
    foto: string | null;
    email: string | null;
    /** O nome de quem atendia antes, ou vazio no primeiro atendimento. */
    anterior: string | null;
  } | null;
};

export type ConversaAberta = {
  threadId: string;
  telefone: string;
  lidaAte: string | null;
  assumidaPor: string | null;
  chamado?: string | null;
  chamadoReserva?: string | null;
  humanoPedidoEm?: string | null;
  humanoMotivo?: string | null;
  falas: FalaDaConversa[];
  /** As reservas do telefone e dos vínculos, do Hub e do site. */
  reservas?: ReservaDaConversa[];
  vinculos?: VinculoDaConversa[];
  /** Notas internas da equipe. Ausente em backend antigo. */
  notas?: NotaDaConversa[];
  /**
   * A janela de 24 horas do WhatsApp, contada da última fala do cliente (07/12/2026). Fechada, só
   * sai modelo aprovado: a tela troca a caixa de texto pelo "Retomar conversa". Ausente em backend
   * antigo.
   */
  janela?: JanelaDoWhatsApp | null;
};

export const inboxKeys = {
  all: ["inbox"] as const,
  lista: (busca: string, filtro = "") => [...inboxKeys.all, "lista", busca, filtro] as const,
  conversa: (id: string) => [...inboxKeys.all, "conversa", id] as const,
  anexo: (msg: string, parte: number) => [...inboxKeys.all, "anexo", msg, parte] as const,
  transcricao: (msg: string, parte: number) =>
    [...inboxKeys.all, "transcricao", msg, parte] as const,
  cliente: (consulta: string) => [...inboxKeys.all, "cliente", consulta] as const,
};

/** A mensagem de erro da Edge é mais útil que "FunctionsHttpError". */
async function lerErro(error: unknown): Promise<string | undefined> {
  const contexto = (error as { context?: { json?: () => Promise<unknown> } })?.context;
  try {
    const corpo = (await contexto?.json?.()) as { error?: string } | undefined;
    return corpo?.error;
  } catch {
    return error instanceof Error ? error.message : undefined;
  }
}

async function chamar<T>(body: Record<string, unknown>, seDerErrado: string): Promise<T> {
  const { data, error } = await supabase.functions.invoke("mia-inbox", { body });
  if (error) throw new Error((await lerErro(error)) ?? seDerErrado);
  return data as T;
}

/**
 * A lista de conversas, paginada por cursor e buscada no servidor.
 *
 * ## Por que rolagem infinita, e não tudo de uma vez
 *
 * A primeira versão trazia tudo e filtrava no navegador. Funcionava com cem conversas e
 * não funcionaria com mil: cada abertura da tela baixaria a lista inteira, e o polling
 * repetiria isso a cada quinze segundos.
 *
 * ## Por que o cursor é um horário, e não um número de página
 *
 * A ordem muda a cada mensagem que chega. Com `offset`, uma conversa que sobe para o
 * topo enquanto alguém rola faz a página seguinte repetir uma linha e pular outra. O
 * cursor é o horário da última conversa vista, então a página seguinte começa
 * exatamente onde a anterior parou.
 *
 * O `ligado` existe porque a sidebar usa isto para o contador de não lidas, e ela é
 * renderizada também no painel do operador, onde a caixa de entrada não existe.
 */
export function useConversas(ligado = true, busca = "", filtro = "") {
  return useInfiniteQuery({
    enabled: ligado,
    queryKey: inboxKeys.lista(busca, filtro),
    initialPageParam: "",
    /**
     * O recorte (chamados, não lidas, assumidas) vai ao servidor desde 07/12/2026. Filtrar só a
     * página carregada escondia o chamado que estava na página dois.
     */
    queryFn: ({ pageParam }) =>
      chamar<{ conversas: ConversaDaLista[]; proximoCursor: string | null }>(
        { acao: "listar", limite: 30, busca, cursor: pageParam, ...(filtro ? { filtro } : {}) },
        "Não consegui carregar as conversas.",
      ),
    /**
     * Ao trocar a busca ou o recorte, a lista anterior fica na tela (esmaecida) até a nova
     * chegar. Sem isso a coluna virava um bloco cinza a cada letra, e parecia travada.
     */
    placeholderData: keepPreviousData,
    getNextPageParam: (ultima) => ultima.proximoCursor ?? undefined,
    /**
     * O polling vale só para a PRIMEIRA página.
     *
     * `refetchInterval` numa infinite query recarrega todas as páginas já abertas, e a
     * cada quinze segundos isso seria a lista inteira de novo, que é justamente o que a
     * paginação existe para evitar. `maxPages: 1` no refetch não existe na API, então o
     * intervalo fica curto o bastante para a conversa nova aparecer e a rolagem funciona
     * por demanda.
     */
    refetchInterval: 15_000,
    staleTime: 5_000,
  });
}

export function useConversa(threadId: string | null) {
  return useQuery({
    queryKey: inboxKeys.conversa(threadId ?? ""),
    enabled: !!threadId,
    queryFn: () =>
      chamar<ConversaAberta>({ acao: "abrir", threadId }, "Não consegui abrir esta conversa."),
    /**
     * Mais curto que a lista: aqui alguém está lendo agora, e numa conversa assumida
     * está esperando o cliente responder. Oito segundos era tempo demais para quem
     * atende de verdade.
     */
    refetchInterval: 4_000,
  });
}

/**
 * Marcar como lida (ou não lida, com `lidaAte: null`).
 *
 * Invalida a lista **e** a conversa: o badge do menu e o destaque da linha saem da
 * lista, e o estado de leitura aparece nas duas telas.
 */
export function useMarcarConversa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ threadId, lida }: { threadId: string; lida: boolean }) =>
      chamar<{ ok: boolean }>(
        { acao: "marcar", threadId, lidaAte: lida ? new Date().toISOString() : null },
        "Não consegui marcar esta conversa.",
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: inboxKeys.all }),
  });
}

export function useAssumirConversa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ threadId }: { threadId: string }) =>
      chamar<{ ok: boolean }>({ acao: "assumir", threadId }, "Não consegui assumir a conversa."),
    onSuccess: () => qc.invalidateQueries({ queryKey: inboxKeys.all }),
  });
}

export function useDevolverConversa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ threadId }: { threadId: string }) =>
      chamar<{ ok: boolean }>({ acao: "devolver", threadId }, "Não consegui devolver a conversa."),
    onSuccess: () => qc.invalidateQueries({ queryKey: inboxKeys.all }),
  });
}

export function useResponderConversa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      threadId,
      texto,
      anexo,
    }: {
      threadId: string;
      texto: string;
      anexo?: AnexoParaEnviar;
    }) =>
      chamar<{ ok: boolean }>(
        { acao: "responder", threadId, texto, ...(anexo ? { anexo } : {}) },
        "Não consegui enviar.",
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: inboxKeys.all }),
  });
}

/**
 * Os bytes de um anexo, buscados só quando a tela vai mostrá-lo.
 *
 * O adapter guarda a mídia inline, em base64, dentro da mensagem: medido no banco, média
 * de 319 KB por anexo e uma conversa somando 2,8 MB. Trazer isso na abertura faria a
 * tela esperar megabytes antes da primeira linha. Assim a conversa abre em 5 KB e cada
 * anexo chega sozinho.
 *
 * `staleTime: Infinity` porque anexo não muda: uma vez carregado, fica.
 */
/**
 * Os bytes de um anexo, sem passar pelo React.
 *
 * A imagem da conversa é desenhada fora de qualquer componente, e lá não há hook. É a
 * mesma chamada do `useAnexo`, exposta para quem precisa dos bytes e não do estado.
 */
export function buscarAnexo(threadId: string, messageId: string, parte: number) {
  return chamar<{ dados: string; nome: string }>(
    { acao: "anexo", threadId, messageId, parte },
    "Não consegui carregar o anexo.",
  );
}

export function useAnexo(
  threadId: string | null,
  messageId: string,
  parte: number,
  ligado: boolean,
) {
  return useQuery({
    queryKey: inboxKeys.anexo(messageId, parte),
    enabled: ligado && !!threadId && !!messageId,
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    queryFn: () => buscarAnexo(threadId!, messageId, parte),
  });
}

/**
 * A transcrição de um áudio que chegou sem ela.
 *
 * A chegada transcreve sozinha, mas pode falhar (Gemini fora, turno cortado pelo prazo do
 * Cloudflare). Nesse caso a tela pede aqui, o BeastBots transcreve e grava na mensagem, e
 * a próxima abertura da conversa já traz o texto. Transcrição já gravada volta sem chamar
 * o modelo, então pedir duas vezes não custa duas transcrições.
 */
export function useTranscricao(
  threadId: string | null,
  messageId: string,
  parte: number,
  ligado: boolean,
) {
  return useQuery({
    queryKey: inboxKeys.transcricao(messageId, parte),
    enabled: ligado && !!threadId && !!messageId,
    staleTime: Infinity,
    retry: 1,
    queryFn: () =>
      chamar<{ transcricao: string }>(
        { acao: "transcrever", threadId, messageId, parte },
        "Não consegui transcrever este áudio.",
      ),
  });
}

/**
 * Três rascunhos de resposta por IA (07/12/2026). A Edge lê a conversa e as reservas do
 * telefone e pede ao Gemini; nada é enviado ao cliente. A tela põe o escolhido na caixa de
 * texto, para a pessoa editar e mandar.
 */
export function useSugerirRespostas() {
  return useMutation({
    mutationFn: ({ threadId, instrucao }: { threadId: string; instrucao?: string }) =>
      chamar<{ sugestoes: string[] }>(
        { acao: "sugerir", threadId, ...(instrucao ? { instrucao } : {}) },
        "Não consegui gerar sugestões.",
      ),
  });
}

/**
 * Busca geral de cliente para ligar à conversa: telefone, e-mail, código da reserva (MP-XXXXXX),
 * número do pedido do site ou nome. Procura no Hub e no site do parceiro.
 */
export function useBuscarCliente(consulta: string) {
  const q = consulta.trim();
  return useQuery({
    queryKey: inboxKeys.cliente(q),
    enabled: q.length >= 3,
    queryFn: () =>
      chamar<{ clientes: ClienteAchado[] }>(
        { acao: "buscar-cliente", consulta: q },
        "Não consegui buscar agora.",
      ).then((r) => r.clientes ?? []),
    staleTime: 30_000,
  });
}

/** Liga a conversa a uma reserva, um e-mail ou um telefone. Fica guardado. */
export function useVincularCliente() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { threadId: string; tipo: VinculoDaConversa["kind"]; valor: string }) =>
      chamar<{ ok: true; id: string }>({ acao: "vincular", ...v }, "Não consegui vincular."),
    onSuccess: (_r, v) => qc.invalidateQueries({ queryKey: inboxKeys.conversa(v.threadId) }),
  });
}

/** Desfaz um vínculo. O automático não volta a ligar o que a equipe desfez. */
export function useDesvincularCliente() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { threadId: string; vinculoId: string }) =>
      chamar<{ ok: true }>({ acao: "desvincular", ...v }, "Não consegui desfazer o vínculo."),
    onSuccess: (_r, v) => qc.invalidateQueries({ queryKey: inboxKeys.conversa(v.threadId) }),
  });
}

/**
 * Fora da janela de 24 horas, manda ao cliente o modelo aprovado `movepark_retomar_atendimento`,
 * com dois botões de resposta rápida (07/12/2026). O toque em qualquer um reabre a janela. O
 * telefone sai da conversa, no servidor; daqui vai só o nome da saudação.
 */
export function useRetomarConversa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ threadId, nome }: { threadId: string; nome: string }) =>
      chamar<{ ok: true; texto: string; registrada: boolean }>(
        { acao: "retomar", threadId, nome },
        "Não consegui mandar a mensagem.",
      ),
    onSuccess: (_r, v) => qc.invalidateQueries({ queryKey: inboxKeys.conversa(v.threadId) }),
  });
}

/** Grava uma nota interna na conversa. Nada chega ao cliente. */
export function useAnotarConversa() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { threadId: string; texto: string }) =>
      chamar<{ ok: true; nota: NotaDaConversa }>(
        { acao: "anotar", ...v },
        "Não consegui salvar a nota.",
      ),
    onSuccess: (_r, v) => qc.invalidateQueries({ queryKey: inboxKeys.conversa(v.threadId) }),
  });
}

/** Apaga uma nota interna. O servidor só deixa o autor apagar a própria. */
export function useApagarNota() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { threadId: string; notaId: string }) =>
      chamar<{ ok: true }>({ acao: "apagar-nota", ...v }, "Não consegui apagar a nota."),
    onSuccess: (_r, v) => qc.invalidateQueries({ queryKey: inboxKeys.conversa(v.threadId) }),
  });
}
