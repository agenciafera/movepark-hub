// Edge Function: /mia-inbox
// Caixa de entrada das conversas da Mia, para o Manager.
//
// POST /functions/v1/mia-inbox
// Authorization: Bearer <JWT hub_admin>
// { acao: "listar" | "abrir" | "marcar" | "assumir" | "devolver" | "responder" | "anexo" | "transcrever"
//         | "sugerir" | "buscar-cliente" | "vincular" | "desvincular" | "retomar", ... }
//
// Desde 07/12/2026 (chamados na caixa de Conversas, docs/specs/chamado-de-atendimento.md):
// - "listar" leva o recorte (`filtro`: chamados, nao-lidas, assumidas) ao banco do beast-bots;
// - "abrir" volta com as reservas do telefone (`reservas`), para a tela mostrar as ações delas;
// - "devolver" encerra no Hub o chamado daquela conversa (`support_ticket`);
// - "sugerir" lê a conversa e pede ao Gemini três rascunhos de resposta. Nada é enviado.
// - "abrir" também liga à conversa o e-mail e as reservas que o cliente escreveu
//   (`inbox_thread_link`, origem "auto") e devolve `reservas` do Hub E do site, mais `vinculos`.
// - "buscar-cliente" { consulta } busca no Hub e no site por telefone, e-mail, código ou nome;
//   "vincular" { threadId, tipo: reserva|email|telefone, valor } e "desvincular"
//   { threadId, vinculoId } guardam o elo, com o uid de quem fez. Os três não vão ao beast-bots.
// - "abrir" devolve `janela` (a de 24 horas do WhatsApp, contada da última fala do cliente).
// - "retomar" { threadId, nome } manda o modelo aprovado `movepark_retomar_atendimento` quando a
//   janela fechou, e grava a fala na conversa. Regra em _shared/inbox-retomada.ts, a mesma da tool
//   `inbox_resume_conversation` do MCP do Manager.
// - "anotar" { threadId, texto } grava uma nota interna (`inbox_note`, no Hub) com o nome de quem
//   escreveu, e "apagar-nota" { threadId, notaId } apaga a própria nota. "abrir" devolve `notas`.
//   A nota não passa pelo beast-bots: nem o cliente nem a Mia a leem (08/12/2026).
// - "responder" aceita `anexo` { nome, mime, dados (base64) } (16/12/2026): imagem JPG ou PNG até
//   5 MB, documento até 10 MB. O texto vira a legenda e deixa de ser obrigatório. Quem sobe o
//   arquivo na Meta e grava na conversa é o beast-bots; aqui só se confere o formato e que ele
//   confirmou o envio (`anexo: true`), porque uma versão antiga de lá mandaria só o texto.
// - Troca de atendente vira nota sozinha (16/12/2026): "responder" e "assumir" chamam
//   `inbox_attend`, que grava "<nome> assumiu o atendimento" quando quem atende é outra pessoa
//   (ou a primeira). "devolver" zera o registro, e "abrir" semeia sem nota a conversa que já
//   estava assumida no beast-bots. O atendente sai do JWT, como o `assumidaPor`.
//
// ## Por que existe
//
// As conversas moram no Postgres do BeastBots, que é OUTRO projeto Supabase. O front do
// Manager não alcança aquele banco, e o `/inbox` de lá exige o `MASTRA_ADMIN_TOKEN`, que
// dá acesso total aos dois agentes e não pode viver num bundle servido ao navegador.
// Então o navegador fala aqui, e aqui confere o papel.
//
// ## O que o navegador NÃO manda
//
// Quem assumiu a conversa. Esse campo sai do JWT, sempre. Aceitá-lo do corpo deixaria um
// admin assumir em nome de outro, e o registro de quem estava atendendo é justamente o
// que dá sentido a "assumida por".

// @ts-expect-error - Deno remote import
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  ESQUEMA_DA_SUGESTAO,
  MODELO_DE_SUGESTAO,
  lerSugestoes,
  montarPrompt,
  type FalaParaSugestao,
  type ReservaParaSugestao,
} from "./sugestoes.ts";
import { pistasDoCliente, tipoDeVinculo } from "./cliente.ts";
import { beastBotsDoAmbiente, janelaDoWhatsApp, retomarConversa } from "../_shared/inbox-retomada.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

// @ts-expect-error - Deno global
const env = (k: string) => Deno.env.get(k) ?? "";

/** O agente cujas conversas a caixa de entrada mostra. Só a Mia, por decisão. */
const AGENT_ID = "movepark-hub";

/**
 * As ações que a Edge repassa, numa lista fechada.
 *
 * Lista, e não "repassa o que vier": o `/inbox` do BeastBots é chamado com o token de
 * admin, então tudo que passar por aqui roda com poder total. Ação nova entra aqui de
 * propósito, não por acidente.
 */
const ACOES = [
  "listar",
  "abrir",
  "marcar",
  "assumir",
  "devolver",
  "responder",
  "anexo",
  // A transcrição de um áudio que chegou sem ela (16/10/2026). Ver caixa-de-entrada-conversas.md.
  "transcrever",
  // Rascunhos de resposta por IA (07/12/2026): lê a conversa como "abrir" e não envia nada.
  "sugerir",
  // Cliente da conversa (07/12/2026): busca geral e vínculo, só no Hub (não vão ao beast-bots).
  "buscar-cliente",
  "vincular",
  "desvincular",
  // Modelo aprovado fora da janela de 24 horas (07/12/2026). Ver _shared/inbox-retomada.ts.
  "retomar",
  // Nota interna (08/12/2026): anotação da equipe na conversa, só no Hub. Nunca vai ao cliente.
  "anotar",
  "apagar-nota",
] as const;

/** Ações resolvidas só no banco do Hub, sem passar pelo beast-bots. */
const ACOES_DO_HUB = ["buscar-cliente", "vincular", "desvincular", "anotar", "apagar-nota"] as const;

/** O recorte da lista que atravessa até o banco do beast-bots. */
const FILTROS = ["chamados", "nao-lidas", "assumidas"] as const;
export type AcaoDaCaixa = (typeof ACOES)[number];

/** O que o Hub sabe do telefone: reserva ativa com suporte prioritário (Superflex, Q-028). */
export type PrioridadeDaConversa = { tier: string; reserva: string; sla_minutos: number };

/**
 * Anexa a prioridade a cada conversa da lista, pelo telefone (dígitos). A prioridade é derivada
 * da reserva ativa, nunca gravada na conversa: quando a reserva termina, o selo some sozinho.
 */
export function anexarPrioridade(
  lista: unknown,
  mapa: Record<string, PrioridadeDaConversa> | null | undefined,
): unknown {
  if (!lista || typeof lista !== "object" || !Array.isArray((lista as { conversas?: unknown }).conversas)) return lista;
  const conversas = (lista as { conversas: Record<string, unknown>[] }).conversas.map((c) => {
    const digits = typeof c.telefone === "string" ? c.telefone.replace(/\D/g, "") : "";
    const p = digits && mapa ? mapa[digits] ?? null : null;
    return { ...c, prioridade: p };
  });
  return { ...(lista as object), conversas };
}

export function acaoValida(v: unknown): v is AcaoDaCaixa {
  return typeof v === "string" && (ACOES as readonly string[]).includes(v);
}

/**
 * O corpo que vai ao BeastBots, montado campo a campo.
 *
 * Nunca é o corpo do navegador repassado inteiro: `assumidaPor` sai do JWT, e um campo
 * a mais vindo do cliente não entra por não estar aqui.
 */
export function corpoParaOBeastBots(
  acao: AcaoDaCaixa,
  uid: string,
  nome: string,
  entrada: {
    threadId?: unknown;
    lidaAte?: unknown;
    limite?: unknown;
    busca?: unknown;
    cursor?: unknown;
    filtro?: unknown;
    texto?: unknown;
    anexo?: unknown;
    messageId?: unknown;
    parte?: unknown;
  },
): Record<string, unknown> {
  const base: Record<string, unknown> = { acao, agentId: AGENT_ID };

  if (acao === "listar") {
    if (typeof entrada.limite === "number") base.limite = entrada.limite;
    // Busca e cursor precisam ATRAVESSAR o portao. Este corpo e' montado campo a
    // campo de proposito (nada do cliente passa direto), e o preco disso e' que um
    // campo esquecido some em silencio: a lista continua respondendo 200, so' que
    // sempre com a primeira pagina inteira, sem filtro.
    if (typeof entrada.busca === "string") base.busca = entrada.busca.slice(0, 120);
    if (typeof entrada.cursor === "string") base.cursor = entrada.cursor;
    if (typeof entrada.filtro === "string" && (FILTROS as readonly string[]).includes(entrada.filtro)) {
      base.filtro = entrada.filtro;
    }
    return base;
  }

  // Sugerir é ler a conversa do mesmo jeito que abrir: o beast-bots não sabe de sugestão.
  if (acao === "sugerir") base.acao = "abrir";

  base.threadId = typeof entrada.threadId === "string" ? entrada.threadId : "";

  if (acao === "marcar") base.lidaAte = entrada.lidaAte === null ? null : entrada.lidaAte;
  if (acao === "assumir") base.assumidaPor = uid;
  if (acao === "responder") {
    base.texto = typeof entrada.texto === "string" ? entrada.texto : "";
    base.assumidaPor = uid;
    /*
      O NOME de quem escreveu, e não só o uid.

      A tela tem dois lados direitos: a Mia e a equipe. Sem nome eles se confundem, e
      quem abre a conversa amanhã não sabe se aquela frase foi o robô ou um colega. O
      nome vem do perfil, nunca do corpo: senão qualquer admin assina como outro.
    */
    base.assumidaPorNome = nome;
    const anexo = anexoDoCorpo(entrada.anexo);
    if (anexo) base.anexo = anexo;
  }
  // Os dois apontam um anexo de uma mensagem: o BeastBots confere se ela é desta conversa.
  if (acao === "anexo" || acao === "transcrever") {
    base.messageId = typeof entrada.messageId === "string" ? entrada.messageId : "";
    base.parte = Number(entrada.parte ?? -1);
  }
  return base;
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  const jwt = req.headers.get("Authorization")?.replace("Bearer ", "").trim();
  if (!jwt) return json({ error: "Faltou o token de sessão." }, 401);

  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });

  const { data: usuario, error: erroAuth } = await admin.auth.getUser(jwt);
  if (erroAuth || !usuario?.user) return json({ error: "Sessão inválida." }, 401);

  const { data: perfil } = await admin
    .from("profiles")
    .select("role, full_name, first_name")
    .eq("id", usuario.user.id)
    .maybeSingle();

  // Só o super admin. A caixa de entrada não tem noção de empresa: quem entra lê a
  // conversa de todo cliente, com telefone e reserva.
  if (perfil?.role !== "hub_admin") return json({ error: "Acesso restrito." }, 403);

  const base = env("MASTRA_BASE_URL").replace(/\/+$/, "");
  const token = env("MASTRA_ADMIN_TOKEN");
  if (!base || !token) {
    return json({ error: "Caixa de entrada não configurada: faltam MASTRA_BASE_URL ou MASTRA_ADMIN_TOKEN." }, 503);
  }

  let corpo: Record<string, unknown>;
  try {
    corpo = await req.json();
  } catch {
    return json({ error: "Corpo inválido." }, 400);
  }

  if (!acaoValida(corpo.acao)) {
    return json({ error: `Ação inválida. Vale ${ACOES.join(", ")}.` }, 400);
  }

  if ((ACOES_DO_HUB as readonly string[]).includes(corpo.acao)) {
    const nomeDoAutor = String(perfil?.full_name || perfil?.first_name || "").trim();
    return await acaoDoHub(admin, corpo, usuario.user.id, nomeDoAutor);
  }

  const nome = String(perfil?.full_name || perfil?.first_name || "").trim();

  if (corpo.acao === "retomar") {
    const beast = beastBotsDoAmbiente(env)!;
    const r = await retomarConversa(
      { admin, beast },
      {
        threadId: typeof corpo.threadId === "string" ? corpo.threadId : "",
        nome: corpo.nome,
        ator: { id: usuario.user.id, nome: nome || "Equipe" },
      },
    );
    console.log(`[mia-inbox] retomar uid=${usuario.user.id} email=${usuario.user.email ?? "?"} ok=${r.ok}`);
    return r.ok ? json(r, 200) : json({ error: r.error }, r.status);
  }

  const enviar = corpoParaOBeastBots(corpo.acao, usuario.user.id, nome, corpo);

  if (corpo.acao !== "listar" && !enviar.threadId) {
    return json({ error: "Faltou a conversa." }, 400);
  }
  if (corpo.acao === "responder" && corpo.anexo != null && !enviar.anexo) {
    return json({ error: "Não consegui ler o arquivo. Confira o tipo e o tamanho (até 10 MB)." }, 400);
  }
  if (corpo.acao === "responder" && !String(enviar.texto ?? "").trim() && !enviar.anexo) {
    return json({ error: "Escreva a mensagem antes de enviar." }, 400);
  }

  // Quem escreve para o cliente ou assume a conversa fica registrado. A caixa alcança
  // dado de cliente real, e "a empresa pode" não é o mesmo que "não precisa saber quem foi".
  if (
    corpo.acao === "assumir" ||
    corpo.acao === "devolver" ||
    corpo.acao === "responder"
  ) {
    console.log(
      `[mia-inbox] ${corpo.acao} uid=${usuario.user.id} email=${usuario.user.email ?? "?"} thread=${String(enviar.threadId)}`,
    );
  }

  let resposta: Response;
  try {
    resposta = await fetch(`${base}/inbox`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(enviar),
      signal: AbortSignal.timeout(45_000),
    });
  } catch (cause) {
    return json(
      { error: `A caixa de entrada não respondeu: ${cause instanceof Error ? cause.message : String(cause)}` },
      504,
    );
  }

  const texto = await resposta.text();
  if (!resposta.ok) {
    // O corpo do upstream pode carregar detalhe interno; devolvemos status e um recorte.
    return json({ error: `A caixa de entrada respondeu ${resposta.status}.`, detalhe: texto.slice(0, 300) }, 502);
  }

  // Suporte prioritário (23/09/2026): a lista volta com a prioridade de cada telefone. Falha no
  // Hub não derruba a caixa: a lista sai sem selo.
  if (corpo.acao === "listar") {
    try {
      const lista = JSON.parse(texto) as { conversas?: { telefone?: string }[] };
      const telefones = (lista.conversas ?? []).map((c) => c.telefone).filter((t): t is string => typeof t === "string" && !!t);
      let mapa: Record<string, PrioridadeDaConversa> | null = null;
      if (telefones.length > 0) {
        const { data } = await admin.rpc("booking_priority_for_phones", { p_phones: telefones });
        mapa = (data ?? null) as Record<string, PrioridadeDaConversa> | null;
      }
      return json(anexarPrioridade(lista, mapa), 200);
    } catch (e) {
      console.error("[mia-inbox] prioridade não anexada:", e);
    }
  }

  // A conversa aberta volta com as reservas do telefone: a tela mostra a reserva do chamado e as
  // ações dela ao lado do que o cliente escreveu. Falha no Hub não derruba a conversa.
  if (corpo.acao === "abrir" || corpo.acao === "sugerir") {
    let conversa: { telefone?: string; falas?: FalaParaSugestao[] } & Record<string, unknown>;
    try {
      conversa = JSON.parse(texto);
    } catch {
      return json({ error: "A caixa de entrada respondeu num formato inesperado." }, 502);
    }
    const threadId = String(enviar.threadId);
    // O que o cliente escreveu (e-mail, código da reserva) vira vínculo sozinho, só ao abrir.
    if (corpo.acao === "abrir") await vincularPistas(admin, threadId, conversa.telefone ?? null, conversa.falas ?? []);
    const { data: cliente, error } = await admin.rpc("inbox_thread_customer", {
      p_thread: threadId,
      p_phone: conversa.telefone ?? "",
    });
    if (error) console.error("[mia-inbox] cliente da conversa:", error.message);
    const reservas = ((cliente as { reservas?: unknown } | null)?.reservas ?? []) as ReservaParaSugestao[];
    const vinculos = (cliente as { vinculos?: unknown } | null)?.vinculos ?? [];
    if (corpo.acao === "abrir") {
      // Conversa assumida antes de existir o registro de atendente: entra sem nota, para a
      // próxima resposta da mesma pessoa não anunciar uma troca que não houve.
      if (typeof conversa.assumidaPor === "string" && conversa.assumidaPor) {
        const { error: erroSemente } = await admin.rpc("inbox_attend_seed", {
          p_thread: threadId,
          p_actor_key: conversa.assumidaPor,
        });
        if (erroSemente) console.error("[mia-inbox] atendente não semeado:", erroSemente.message);
      }
      // As notas internas da equipe, que a tela intercala com as falas pela hora.
      const { data: notas, error: erroNotas } = await admin.rpc("inbox_notes", { p_thread: threadId });
      if (erroNotas) console.error("[mia-inbox] notas da conversa:", erroNotas.message);
      return json({ ...conversa, reservas, vinculos, notas: notas ?? [], janela: janelaDoWhatsApp(conversa.falas) }, 200);
    }
    return await sugerir(conversa.falas ?? [], reservas, typeof corpo.instrucao === "string" ? corpo.instrucao : "");
  }

  // Devolver ao agente encerra o chamado no Hub também. Antes eram duas chaves (encerrar na
  // reserva e devolver aqui), e o chamado ficava aberto no Hub com a conversa já devolvida.
  if (corpo.acao === "devolver") {
    const { error } = await admin.rpc("support_ticket_close_by_thread", {
      p_thread: String(enviar.threadId),
      p_actor: usuario.user.id,
    });
    if (error) console.error("[mia-inbox] chamado não encerrado:", error.message);
    // A conversa voltou para a Mia: o próximo atendimento humano ganha nota de novo.
    const { error: erroAtendente } = await admin.rpc("inbox_attend_clear", { p_thread: String(enviar.threadId) });
    if (erroAtendente) console.error("[mia-inbox] atendente não zerado:", erroAtendente.message);
  }

  // Quem escreveu ao cliente ou assumiu passa a ser o atendente. Se for outra pessoa, o banco
  // grava a nota. A mensagem já saiu: falha aqui não pode virar erro, senão a pessoa manda de novo.
  if (corpo.acao === "responder" || corpo.acao === "assumir") {
    await registrarAtendente(admin, String(enviar.threadId), usuario.user.id, nome);
  }

  // O arquivo só conta como enviado se o beast-bots confirmar. Uma versão de lá anterior a
  // 16/12/2026 ignora o campo e manda só o texto, e a tela diria "enviado" sem o arquivo ter ido.
  if (corpo.acao === "responder" && enviar.anexo && !anexoConfirmado(texto)) {
    console.error(`[mia-inbox] anexo não confirmado thread=${String(enviar.threadId)}`);
    return json({ error: "O arquivo não foi enviado. Se havia texto, ele foi sem o arquivo." }, 502);
  }

  return new Response(texto, {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

/** Teto do base64 do anexo: 10 MB de arquivo viram cerca de 13,4 milhões de caracteres. */
const MAX_BASE64_DO_ANEXO = 14_000_000;

/**
 * O anexo que vai ao beast-bots, campo a campo. Tipo e tamanho exatos quem confere é ele
 * (a regra da Meta mora lá); aqui só não passa o que nem tem forma de arquivo.
 */
export function anexoDoCorpo(v: unknown): { nome: string; mime: string; dados: string } | null {
  if (!v || typeof v !== "object") return null;
  const a = v as { nome?: unknown; mime?: unknown; dados?: unknown };
  if (typeof a.mime !== "string" || typeof a.dados !== "string") return null;
  const mime = a.mime.trim().toLowerCase().slice(0, 120);
  if (!/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/.test(mime)) return null;
  if (!a.dados || a.dados.length > MAX_BASE64_DO_ANEXO) return null;
  return { nome: typeof a.nome === "string" ? a.nome.slice(0, 200) : "", mime, dados: a.dados };
}

/** O beast-bots responde `{ ok: true, anexo: true }` quando o arquivo saiu. */
export function anexoConfirmado(resposta: string): boolean {
  try {
    return (JSON.parse(resposta) as { anexo?: unknown } | null)?.anexo === true;
  } catch {
    return false;
  }
}

// deno-lint-ignore no-explicit-any
type Admin = any;

/**
 * Registra quem está atendendo a conversa. O banco decide se houve troca e grava a nota
 * "<nome> assumiu o atendimento" (`inbox_attend`). Nunca lança: a ação principal já aconteceu.
 */
export async function registrarAtendente(admin: Admin, threadId: string, chave: string, nome: string) {
  try {
    const { error } = await admin.rpc("inbox_attend", {
      p_thread: threadId,
      p_actor_key: chave,
      p_actor_label: nome || "Equipe",
    });
    if (error) console.error("[mia-inbox] atendente não registrado:", error.message);
  } catch (e) {
    console.error("[mia-inbox] atendente não registrado:", e instanceof Error ? e.message : e);
  }
}

/** Liga à conversa o e-mail e as reservas que o cliente escreveu. Falha não derruba a conversa. */
async function vincularPistas(admin: Admin, threadId: string, telefone: string | null, falas: FalaParaSugestao[]) {
  const { emails, reservas } = pistasDoCliente(falas);
  const pedidos = [
    ...emails.map((v) => ["email", v] as const),
    ...reservas.map((v) => ["reserva", v] as const),
  ];
  for (const [kind, value] of pedidos) {
    const { error } = await admin.rpc("inbox_thread_link_add", {
      p_thread: threadId,
      p_kind: kind,
      p_value: value,
      p_source: "auto",
      p_actor: null,
      p_phone: telefone,
    });
    if (error) console.error("[mia-inbox] pista não vinculada:", error.message);
  }
}

/** Busca geral e vínculo feito pela equipe. Tudo no Hub, com o uid de quem fez. */
async function acaoDoHub(admin: Admin, corpo: Record<string, unknown>, uid: string, nome = ""): Promise<Response> {
  if (corpo.acao === "buscar-cliente") {
    const consulta = typeof corpo.consulta === "string" ? corpo.consulta.trim().slice(0, 120) : "";
    if (consulta.length < 3) return json({ clientes: [] }, 200);
    const { data, error } = await admin.rpc("inbox_customer_search", { p_query: consulta });
    if (error) return json({ error: "Não consegui buscar agora." }, 500);
    return json({ clientes: data ?? [] }, 200);
  }

  const threadId = typeof corpo.threadId === "string" ? corpo.threadId : "";
  if (!threadId) return json({ error: "Faltou a conversa." }, 400);

  if (corpo.acao === "anotar") {
    const texto = textoDaNota(corpo.texto);
    if (!texto) return json({ error: "Escreva a nota antes de salvar (até 4000 caracteres)." }, 400);
    const { data, error } = await admin.rpc("inbox_note_add", {
      p_thread: threadId,
      p_body: texto,
      p_actor: uid,
      p_actor_label: nome || "Equipe",
    });
    if (error) return json({ error: "Não consegui salvar a nota." }, 500);
    console.log(`[mia-inbox] anotar uid=${uid} thread=${threadId}`);
    return json({ ok: true, nota: data }, 200);
  }

  if (corpo.acao === "apagar-nota") {
    const notaId = typeof corpo.notaId === "string" ? corpo.notaId : "";
    if (!notaId) return json({ error: "Faltou a nota." }, 400);
    const { data, error } = await admin.rpc("inbox_note_remove", { p_thread: threadId, p_id: notaId, p_actor: uid });
    if (error) return json({ error: "Não consegui apagar a nota." }, 500);
    if (!data) return json({ error: "Só quem escreveu a nota pode apagá-la." }, 403);
    console.log(`[mia-inbox] apagar-nota uid=${uid} thread=${threadId}`);
    return json({ ok: true }, 200);
  }

  if (corpo.acao === "vincular") {
    const tipo = tipoDeVinculo(corpo.tipo);
    const valor = typeof corpo.valor === "string" ? corpo.valor.trim().slice(0, 200) : "";
    if (!tipo || !valor) return json({ error: "Diga o que vincular." }, 400);
    const { data, error } = await admin.rpc("inbox_thread_link_add", {
      p_thread: threadId,
      p_kind: tipo,
      p_value: valor,
      p_source: "equipe",
      p_actor: uid,
      p_phone: null,
    });
    if (error) return json({ error: "Não consegui vincular." }, 500);
    if (!data) return json({ error: "Não achei esse cadastro para vincular." }, 404);
    console.log(`[mia-inbox] vincular uid=${uid} thread=${threadId} ${tipo}`);
    return json({ ok: true, id: data }, 200);
  }

  const vinculoId = typeof corpo.vinculoId === "string" ? corpo.vinculoId : "";
  if (!vinculoId) return json({ error: "Faltou o vínculo." }, 400);
  const { error } = await admin.rpc("inbox_thread_link_remove", { p_thread: threadId, p_id: vinculoId });
  if (error) return json({ error: "Não consegui desfazer o vínculo." }, 500);
  console.log(`[mia-inbox] desvincular uid=${uid} thread=${threadId}`);
  return json({ ok: true }, 200);
}

/** O texto da nota, aparado, ou null se vazio ou maior que 4000 caracteres. */
export function textoDaNota(v: unknown): string | null {
  const t = typeof v === "string" ? v.trim() : "";
  return t && t.length <= 4000 ? t : null;
}

/** Três rascunhos de resposta pelo Gemini. Não envia nada: a tela põe na caixa de texto. */
async function sugerir(falas: FalaParaSugestao[], reservas: ReservaParaSugestao[], instrucao: string): Promise<Response> {
  const chave = env("GEMINI_API_KEY");
  if (!chave) return json({ error: "Sugestão indisponível: falta GEMINI_API_KEY." }, 503);
  if (!falas.some((f) => f.papel === "cliente" && f.texto?.trim())) {
    return json({ error: "Ainda não há fala do cliente para responder." }, 422);
  }
  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODELO_DE_SUGESTAO}:generateContent?key=${chave}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: montarPrompt(falas, reservas, instrucao) }] }],
          generationConfig: {
            temperature: 0.6,
            responseMimeType: "application/json",
            responseSchema: ESQUEMA_DA_SUGESTAO,
            // Rascunho curto não precisa de raciocínio longo: responde em poucos segundos.
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
        signal: AbortSignal.timeout(25_000),
      },
    );
    if (!r.ok) {
      console.error("[mia-inbox] Gemini", r.status, (await r.text()).slice(0, 200));
      return json({ error: "Não consegui gerar sugestões agora." }, 502);
    }
    const corpo = (await r.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const bruto = corpo.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
    const sugestoes = lerSugestoes(JSON.parse(bruto));
    if (sugestoes.length === 0) return json({ error: "O modelo não devolveu sugestão. Tente de novo." }, 502);
    return json({ sugestoes }, 200);
  } catch (e) {
    console.error("[mia-inbox] sugestão falhou:", e instanceof Error ? e.message : e);
    return json({ error: "Não consegui gerar sugestões agora." }, 502);
  }
}

// @ts-expect-error - Deno global
if (import.meta.main) Deno.serve(handler);
