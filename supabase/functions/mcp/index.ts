// Edge Function: /mcp  — Servidor MCP (Model Context Protocol) do Movepark (E0.7 Fase 2).
// Streamable HTTP / JSON-RPC 2.0, stateless. Três superfícies pelo path:
//   /mcp  ou /mcp/public   → CONSUMIDOR anon: descoberta (buscar, simular preço, FAQ, catálogo).
//   /mcp/partner           → PARCEIRO (Authorization: Bearer mp_…): tools tenant-scoped
//                            sobre a API v1 (escopos da chave), reusa RPCs api_* + api_key_verify.
//   /mcp/customer          → CONSUMIDOR autenticado: descoberta + login por OTP (request/verify)
//                            em nome do usuário final. Auth opcional (as tools de login são pré-login;
//                            whoami lê o JWT). Transacionais entram em F2. Ver agent-booking.md.
//   /mcp/manager           → MOVEPARK (Authorization: Bearer mp_… de chave SEM empresa): escrita
//                            do blog. Superfície interna: sem card público, e recusa até o
//                            tools/list sem chave de plataforma. Ver docs/specs/blog.md.
// Servido externamente em https://mcp.movepark.co (proxy Cloudflare Worker — src/api-worker.ts).
// Ver docs/specs/mcp.md. server-card: /.well-known/mcp/server-card.json (+ partner/customer).

// @ts-expect-error - Deno remote import
// Versão fixa: em 15/10/2026 o `@2` resolvia para 2.118.0, cujo build `denonext` do auth-js
// o esm.sh ainda não servia (404), e o deploy desta Edge falhava no empacotamento.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.117.0";
import {
  initializeResult,
  isJsonRpcRequest,
  isNotification,
  JSONRPC,
  type JsonRpcId,
  type JsonRpcRequest,
  rpcError,
  rpcResult,
  safeToolError,
  toolTextContent,
} from "./protocol.ts";
import { findTool, isToolCallable, listTools, missingRequired, type Endpoint } from "./tools.ts";
import { callOperator, type OperatorCtx } from "./operator.ts";
import { callMarketingAssist, type MarketingAssistCtx } from "./marketing-assist.ts";
import { callTeam, type TeamCtx } from "./team.ts";
import { keyPrefix, sha256Hex } from "./auth.ts";
import {
  resolverPerfil,
  superficieDoPath,
  type AssistenteEquipeVerificado,
  type AssistenteMarketingVerificado,
  type AssistenteVerificado,
  type ChaveVerificada,
  type Resolucao,
  type Verificacao,
  type VerificacaoAssistente,
  type VerificacaoAssistenteEquipe,
  type VerificacaoAssistenteMarketing,
} from "./resolver.ts";
import { generateAndStoreVoucher } from "../_shared/voucher/pdf.ts";
import { deleteBlogPost, publishBlogPost, upsertBlogPost } from "../_shared/blog-write.ts";
import { callRead, READ_TOOL_NAMES } from "../_shared/assistant-tools.ts";
import { hasValidCheckDigits } from "../_shared/payments/documents.ts";
import { isValidPhoneBr } from "../_shared/payments/contact.ts";
import {
  buildCreateBookingBody,
  buildQuoteBookingArgs,
  CUSTOMER_TXN_NAMES,
  erroDeSessao,
  normalizeAssertedPhone,
  otpGateDecision,
  buildDateChangeBody,
  otpLimiterKey,
  otpSendErrorMessage,
  otpRequestParams,
  temSessao,
  otpVerifyParams,
  verifyLoginOtp,
  UNIDADE_DA_RESERVA,
  confirmacaoDaReserva,
  reservaSoParaLeitura,
} from "./customer.logic.ts";
import { siteUrl } from "../_shared/site.ts";
import { formatosDoTelefone } from "../_shared/booking-actor.ts";
import { callMarketing } from "../_shared/marketing/handlers.ts";
import { alertarDisparoLigado } from "../_shared/marketing/alerta.ts";
import { beastBotsDoAmbiente, retomarConversa } from "../_shared/inbox-retomada.ts";
import { parseResendInput, resendBookingConfirmation, resolveResendTarget } from "../_shared/booking-resend.ts";
import { parseWlVoucherInput, resolveWlVoucherTarget, sendWlVoucherEmail } from "../_shared/wl-voucher-email.ts";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-api-key, content-type, mcp-session-id, mcp-protocol-version",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

function env(k: string): string {
  // @ts-expect-error - Deno env
  return Deno.env.get(k)!;
}

interface PartnerCtx {
  api_key_id: string;
  // Nulo na chave da Movepark: ela não pertence a empresa nenhuma.
  company_id: string | null;
  scopes: string[];
}

/**
 * O dispatcher, separado do `Deno.serve` para poder ser medido.
 *
 * Ele estava inline e não tinha um único teste: a trava de tipo de chave, o
 * formato do 401 e o gate de escopo dependiam de ninguém errar ao ler o arquivo.
 * As dependências entram por parâmetro para o teste rodar sem rede e sem banco.
 */
/**
 * O que o dispatcher precisa do mundo. Injetado para o teste rodar sem rede.
 */
export interface Deps {
  /** Consulta `api_key_verify`. */
  verificar: Verificacao;
  /** Consulta `operator_assist_resolve` (token `mpo_` da superfície /operator). */
  verificarAssistente?: VerificacaoAssistente;
  /** Consulta `marketing_assist_resolve` (token `mpm_` da superfície /marketing). */
  verificarAssistenteMarketing?: VerificacaoAssistenteMarketing;
  /** Consulta `team_assist_resolve` (token `mpt_` da superfície /team). */
  verificarAssistenteEquipe?: VerificacaoAssistenteEquipe;
  /** Executa a tool já autorizada. */
  chamarTool: (ctx: {
    endpoint: Endpoint;
    nome: string;
    args: Record<string, unknown>;
    partner: PartnerCtx | null;
    /** Só na superfície /operator: o operador, a empresa e os escopos efetivos. */
    operador?: OperatorCtx | null;
    /** Só na superfície /marketing: o admin, a conversa e o rótulo da auditoria. */
    marketing?: MarketingAssistCtx | null;
    /** Só na superfície /team: o admin, a conversa de cliente e as reservas dela. */
    equipe?: TeamCtx | null;
    authorization: string | null;
    ip: string | null;
    /** Chave `mp_` aceita no `X-API-Key` do consumidor (o agente), para auditoria. */
    apiKeyId: string | null;
  }) => Promise<unknown>;
  /** Grava a linha de auditoria. Não pode lançar nem bloquear a resposta. */
  auditar: (linha: ApiLogRow) => void;
  /** Relógio, para o teste medir latência sem esperar. */
  agora: () => number;
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const started = deps.agora();
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });

  const url = new URL(req.url);
  // `includes` casava caminho parcial ("/partnerX", "/x/manager/y") e não
  // distinguia sufixo desconhecido de raiz. `superficieDoPath` é exata, entende
  // os dois caminhos até aqui (worker e URL crua do Supabase) e devolve null no
  // que não é superfície.
  const superficie = superficieDoPath(url.pathname);

  // Probe por GET: descoberta para humano e para cliente que ainda não sabe qual
  // credencial usar. Ele responde o mapa, e não o perfil, porque não há
  // credencial garantida aqui e o perfil não deve vazar sem ela.
  if (req.method === "GET") {
    return json({
      service: "movepark-mcp",
      superficie: superficie ?? "desconhecida",
      transport: "streamable-http",
      // Uma URL só resolve pelo que você manda. As outras continuam valendo, e
      // servem para declarar a intenção em vez de deduzi-la.
      perfil_por_credencial: {
        "sem credencial": "consumidor anônimo",
        "Authorization: Bearer <jwt do usuário>": "consumidor autenticado",
        "Authorization: Bearer mp_… (chave de parceiro)": "parceiro",
      },
      superficies: ["/", "/public", "/partner", "/customer"],
    });
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return json(rpcError(null, JSONRPC.PARSE_ERROR, "JSON inválido."), 400);
  }
  if (!isJsonRpcRequest(payload)) {
    return json(rpcError(null, JSONRPC.INVALID_REQUEST, "Requisição JSON-RPC inválida."), 400);
  }
  const reqMsg = payload as JsonRpcRequest;
  const id: JsonRpcId = reqMsg.id ?? null;

  /*
    Resolução de credencial, num lugar só.

    O que estava aqui eram três blocos de condicional sem teste nenhum, e cada um
    decidia um pedaço da autorização. Agora a decisão mora em `resolver.ts`, que é
    função pura com o lookup injetado, medida por uma matriz de credencial boa,
    ruim, do tipo errado, no header errado e em par. Ver `resolver.test.ts`.

    O que NÃO mudou de propósito: `initialize` e `ping` seguem respondendo sem
    credencial. É isso que impede o endpoint de virar serviço gratuito de triagem
    de chave vazada, porque a resposta é a mesma com chave boa, ruim ou ausente.
  */
  const precisaAuth = reqMsg.method === "tools/list" || reqMsg.method === "tools/call";

  if (superficie === null) {
    return json(rpcError(id, JSONRPC.INVALID_REQUEST, "Superfície desconhecida."), 404);
  }

  const resolucao = await resolverPerfil({
    path: url.pathname,
    authorization: req.headers.get("Authorization"),
    xApiKey: req.headers.get("x-api-key"),
    verificar: deps.verificar,
    verificarAssistente: deps.verificarAssistente,
    verificarAssistenteMarketing: deps.verificarAssistenteMarketing,
    verificarAssistenteEquipe: deps.verificarAssistenteEquipe,
  });

  /*
    O perfil efetivo vem da RESOLUÇÃO, e não do path.

    Na raiz eles diferem: lá a credencial escolhe, e é isso que faz a URL única
    funcionar. Num path declarado eles coincidem por construção, porque a
    resolução recusa credencial que não casa com a superfície pedida.

    Quando a credencial foi recusada e o método não exigia autenticação
    (`initialize`, `ping`), cai na superfície declarada só para se apresentar
    pelo nome certo. Nenhuma tool é listada nem executada nesse caminho.
  */
  const endpoint: Endpoint =
    resolucao.status === 200
      ? resolucao.perfil
      : superficie === "raiz"
        ? "public"
        : superficie;

  // A recusa também é auditada. Ela retorna cedo, e por isso passa pelo mesmo
  // `auditar` de propósito: sem isso, falha de autenticação não deixaria rastro
  // nenhum, que era exatamente o buraco desta fase.
  const recusar = (mensagem: string, status: 400 | 401): Response => {
    const r = json(rpcError(id, JSONRPC.INVALID_REQUEST, mensagem), status);
    auditar(req, reqMsg, endpoint, resolucao, null, status, started, deps);
    return r;
  };

  if (resolucao.status === 400) {
    return recusar(
      "Mande a chave de API em um header só: Authorization para o sujeito, X-API-Key para o agente.",
      400,
    );
  }
  if (precisaAuth && resolucao.status === 401) {
    // Resposta idêntica para ausente, inválida, revogada e expirada. O motivo
    // fica em `resolucao.motivo`, para o log.
    return recusar("Chave de API inválida ou ausente (Authorization: Bearer mp_…).", 401);
  }

  const partner: PartnerCtx | null =
    resolucao.status === 200 && (endpoint === "partner" || endpoint === "manager")
      ? { api_key_id: resolucao.apiKeyId!, company_id: resolucao.companyId, scopes: resolucao.escopos }
      : null;
  const operador: OperatorCtx | null =
    resolucao.status === 200 && endpoint === "operator" && resolucao.companyId && resolucao.actingUserId
      ? {
          api_key_id: resolucao.apiKeyId,
          company_id: resolucao.companyId,
          profile_id: resolucao.actingUserId,
          papel: resolucao.papel,
          scopes: resolucao.escopos,
        }
      : null;
  const marketing: MarketingAssistCtx | null =
    resolucao.status === 200 && endpoint === "marketing" && resolucao.actingUserId && resolucao.conversaId
      ? {
          profile_id: resolucao.actingUserId,
          conversa_id: resolucao.conversaId,
          label: resolucao.actingLabel ?? "hub_admin (assistente)",
        }
      : null;
  const equipe: TeamCtx | null =
    resolucao.status === 200 && endpoint === "team" && resolucao.actingUserId && resolucao.conversaId
      ? {
          api_key_id: resolucao.apiKeyId,
          profile_id: resolucao.actingUserId,
          thread_id: resolucao.conversaId,
          label: resolucao.actingLabel ?? "Equipe",
          booking_codes: resolucao.bookingCodes,
        }
      : null;
  const callerScopes: string[] =
    endpoint === "customer" || endpoint === "marketing" || endpoint === "team"
      ? resolucao.escopos
      : endpoint === "operator"
        ? (operador?.scopes ?? [])
        : [];

  // Notificações (sem id) não recebem resposta.
  if (isNotification(reqMsg) && reqMsg.method.startsWith("notifications/")) {
    return new Response(null, { status: 202, headers: CORS });
  }

  let resp: Response;
  try {
    switch (reqMsg.method) {
      case "initialize": {
        const cp = (reqMsg.params as { protocolVersion?: string } | undefined)?.protocolVersion;
        const name =
          endpoint === "partner"
            ? "movepark-partner"
            : endpoint === "customer"
              ? "movepark-customer"
              : endpoint === "manager"
                ? "movepark-manager"
                : endpoint === "operator"
                  ? "movepark-operator"
                  : endpoint === "marketing"
                    ? "movepark-marketing"
                    : endpoint === "team"
                      ? "movepark-team"
                      : "movepark";
        // O perfil só sai com credencial aceita. Anônimo não recebe nada que
        // ajude a triar uma chave.
        resp = json(
          rpcResult(id, initializeResult(name, cp, resolucao.status === 200 && resolucao.apiKeyId ? endpoint : null)),
        );
        break;
      }
      case "ping":
        resp = json(rpcResult(id, {}));
        break;
      case "tools/list":
        resp = json(rpcResult(id, { tools: listTools(endpoint, partner?.scopes ?? callerScopes) }));
        break;
      case "tools/call": {
        const p = (reqMsg.params ?? {}) as { name?: string; arguments?: Record<string, unknown> };
        const toolName = p.name ?? "";
        const args = p.arguments ?? {};
        // Gate de escopo (isToolCallable): out-of-scope no parceiro = inexistente (não revela).
        if (!isToolCallable(endpoint, toolName, partner?.scopes ?? callerScopes)) {
          resp = json(rpcError(id, JSONRPC.INVALID_PARAMS, `Tool indisponível: ${toolName}`));
          break;
        }
        const miss = missingRequired(findTool(endpoint, toolName)!, args);
        if (miss) {
          resp = json(rpcError(id, JSONRPC.INVALID_PARAMS, `Parâmetro obrigatório ausente: ${miss}`));
          break;
        }
        const data = await deps.chamarTool({
          endpoint,
          nome: toolName,
          args,
          partner,
          operador,
          marketing,
          equipe,
          authorization: req.headers.get("Authorization"),
          ip: clientIp(req),
          apiKeyId: resolucao.status === 200 ? resolucao.apiKeyId : null,
        });
        resp = json(rpcResult(id, toolTextContent(data)));
        break;
      }
      default:
        resp = json(rpcError(id, JSONRPC.METHOD_NOT_FOUND, `Método não suportado: ${reqMsg.method}`));
    }
  } catch (e) {
    // erro de execução de tool → result.isError (convenção MCP), não erro de protocolo.
    // safeToolError evita vazar a mensagem crua do Postgres (nome de constraint/coluna/schema).
    const msg = safeToolError(e);
    resp =
      reqMsg.method === "tools/call"
        ? json(rpcResult(id, toolTextContent({ error: msg }, true)))
        : json(rpcError(id, JSONRPC.INTERNAL_ERROR, msg));
  }

  auditar(req, reqMsg, endpoint, resolucao, partner, resp.status, started, deps);
  return resp;
}

/**
 * Auditoria da tentativa, inclusive quando ela falha.
 *
 * Antes daqui só entrava parceiro ou Manager **autenticado**, então falha de
 * autenticação não deixava rastro nenhum: a pergunta "quantas credenciais
 * inválidas apareceram hoje" não tinha resposta, e um endpoint sem rate limit
 * podia ser varrido em silêncio.
 *
 * O que **não** entra: chamada anônima do consumidor. Ela não apresentou
 * credencial, é o caso de maior volume do servidor, e registrá-la trocaria uma
 * pergunta de segurança por um custo de escrita em toda leitura pública.
 */
function auditar(
  req: Request,
  reqMsg: JsonRpcRequest,
  endpoint: Endpoint,
  resolucao: Resolucao,
  partner: PartnerCtx | null,
  status: number,
  started: number,
  deps: Deps,
): void {
  const apresentouCredencial = resolucao.motivo !== "anonimo";
  if (!apresentouCredencial) return;

  const toolName =
    reqMsg.method === "tools/call"
      ? ((reqMsg.params as { name?: string } | undefined)?.name ?? null)
      : null;
  const tool = toolName ? findTool(endpoint, toolName) : null;

  // "Agente agindo por fulano": nas duas superfícies de assistente, a chave é do beast-bots e a
  // pessoa é quem está logado no Hub.
  const comAgente = (endpoint === "operator" || endpoint === "marketing" || endpoint === "team") && resolucao.status === 200;
  deps.auditar({
    api_key_id: comAgente ? resolucao.apiKeyId : (partner?.api_key_id ?? null),
    company_id: comAgente ? resolucao.companyId : (partner?.company_id ?? null),
    acting_user_id: comAgente ? resolucao.actingUserId : null,
    surface: "mcp",
    method: reqMsg.method,
    // O motivo entra no `path` quando a credencial foi recusada: é onde a
    // consulta de auditoria procura, e ele distingue revogada de expirada sem
    // que a resposta ao cliente distinga.
    path: partner || resolucao.status === 200 ? (toolName ?? reqMsg.method) : resolucao.motivo,
    scope: tool?.scope ?? null,
    status,
    request_id: req.headers.get("x-request-id") ?? "",
    ip: clientIp(req),
    latency_ms: deps.agora() - started,
  });
}

// ── Auditoria (Fase 1.1) ─────────────────────────────────────────────────────
interface ApiLogRow {
  // Nulo quando a credencial foi recusada: não há chave a que atribuir.
  api_key_id: string | null;
  // Nulo na chave da Movepark: a escrita do blog não pertence a empresa nenhuma.
  company_id: string | null;
  /** Só no /operator: o operador em nome de quem o agente agiu. */
  acting_user_id?: string | null;
  surface: "rest" | "mcp";
  method: string;
  path: string;
  scope: string | null;
  status: number;
  request_id: string;
  ip: string | null;
  latency_ms: number;
}

function clientIp(req: Request): string | null {
  return (
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    null
  );
}

// deno-lint-ignore no-explicit-any
async function logRequest(admin: any, row: ApiLogRow): Promise<void> {
  try {
    await admin.from("api_request_log").insert(row);
  } catch {
    // auditoria nunca derruba a request
  }
}

function background(p: Promise<unknown>): void {
  const safe = p.catch(() => {});
  try {
    // @ts-expect-error - EdgeRuntime é global no Supabase Edge
    if (typeof EdgeRuntime !== "undefined" && EdgeRuntime?.waitUntil) {
      // @ts-expect-error - idem
      EdgeRuntime.waitUntil(safe);
    }
  } catch {
    // fallback: fire-and-forget
  }
}

// ── Handlers consumidor (anon) ───────────────────────────────────────────────
function anonClient() {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    auth: { persistSession: false },
  });
}

// Cliente com o JWT do usuário no header: a RLS filtra sozinha (leituras/whoami do dono).
function userClient(authHeader: string) {
  return createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), {
    auth: { persistSession: false },
    global: { headers: { Authorization: authHeader } },
  });
}

// Handler único, compartilhado com a Edge `chat` (ver _shared/assistant-tools.ts).
function callPublic(name: string, a: Record<string, unknown>): Promise<unknown> {
  return callRead(anonClient(), name, a);
}

// ── Handlers consumidor autenticado (/customer) ──────────────────────────────
// Descoberta reusa callRead; login passwordless em nome do usuário via GoTrue (OTP).
async function callCustomer(
  authHeader: string | null,
  name: string,
  a: Record<string, unknown>,
  ip: string | null,
  apiKeyId: string | null,
): Promise<unknown> {
  if (READ_TOOL_NAMES.has(name)) {
    /*
      Leitura com a sessão, quando ela vem. A RLS de `location` mostra rascunho a
      quem é testador (`is_tester()`), e o agente que reserva em nome de um
      testador precisa enxergar a mesma unidade que vai cotar e reservar: antes,
      a leitura ia sempre anônima e o rascunho sumia, enquanto `quote_booking` e
      `create_booking` (que usam a sessão) o aceitavam.

      JWT vencido ou inválido não pode derrubar a descoberta, que funciona sem
      sessão nenhuma: nesse caso a leitura volta para o anônimo.
    */
    if (!temSessao(authHeader)) return callRead(anonClient(), name, a);
    try {
      return await callRead(userClient(authHeader!), name, a);
    } catch (e) {
      if (erroDeSessao(e)) return callRead(anonClient(), name, a);
      throw e;
    }
  }

  // Login (pré-sessão): não exige JWT.
  switch (name) {
    case "request_login_otp": {
      /*
        Freio antes de gastar.

        O GoTrue já segura 60 segundos entre disparos para o MESMO identificador
        (medido). O que ele não cobre é volume ENTRE identificadores: um chamador
        anônimo dispara para mil números diferentes, um cada, e com
        `shouldCreateUser: true` cria uma conta por número.

        O freio mora no banco, e não na borda, porque a borda é contornável: esta
        Edge é `verify_jwt = false`, o ref do projeto é público, e a Edge `chat`
        já chama a URL crua. O identificador vai em SHA-256: ele não precisa
        existir em claro numa segunda tabela para o freio funcionar.
      */
      const params = otpRequestParams(a.channel, a.identifier);
      const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
        auth: { persistSession: false },
      });
      // `otp_request_gate` (20261130110000): serializa pedidos do mesmo contato e, se já houve
      // um nos últimos 30 s, não chama o GoTrue de novo; fora isso aplica o freio de custo.
      const { data: gate, error: gateErr } = await admin.rpc("otp_request_gate", {
        p_identifier_hash: await sha256Hex(otpLimiterKey(a.channel, a.identifier)),
        p_ip: ip,
      });
      if (gateErr) console.error("[mcp] otp_request_gate falhou:", gateErr.message);
      const decisao = otpGateDecision(gate, a.channel);
      if (!decisao.send) return decisao.result;

      const sb = anonClient();
      // otpRequestParams valida o canal e monta o payload (phone+channel / email).
      const { error } = await sb.auth.signInWithOtp(params);
      if (error) throw new Error(otpSendErrorMessage(error));
      return { status: "sent", channel: a.channel };
    }
    case "verify_login_otp": {
      // Freio por identificador antes do GoTrue (ver verifyLoginOtp e a migration
      // 20261129220000_otp_verify_throttle.sql).
      const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
        auth: { persistSession: false },
      });
      const sb = anonClient();
      return verifyLoginOtp(a, {
        hash: sha256Hex,
        permitido: async (identifierHash) => {
          const { data, error } = await admin.rpc("otp_verify_allowed", {
            p_identifier_hash: identifierHash,
            p_ip: ip,
          });
          // Falha do freio fecha a porta: sem ele, a verificação volta a aceitar força bruta.
          if (error) throw new Error("Não foi possível validar o código agora. Tente de novo em instantes.");
          return data === true;
        },
        verificar: (params) => sb.auth.verifyOtp(params as Parameters<typeof sb.auth.verifyOtp>[0]),
      });
    }
    case "assert_verified_identity":
      // O gate de escopo (isToolCallable) já exigiu a chave com `identity:assert`.
      if (!apiKeyId) throw new Error("Chave de agente confiável obrigatória.");
      return assertVerifiedIdentity(apiKeyId, a.phone, ip);
    case "whoami": {
      if (!authHeader?.startsWith("Bearer ")) return { authenticated: false };
      const { data, error } = await userClient(authHeader).auth.getUser();
      if (error || !data.user) return { authenticated: false };
      return {
        authenticated: true,
        user_id: data.user.id,
        email: data.user.email ?? null,
        phone: data.user.phone ?? null,
      };
    }
  }

  /*
    Cotação sem conta (agent-booking.md §5.1). Sem sessão, mas com a chave de
    agente da Movepark, cota sem usuário: uma pergunta de preço não pode criar
    cliente no Hub, que é o que `assert_verified_identity` faz com telefone novo.
    Cupom fica de fora, porque o limite por cliente não tem contra quem medir.
  */
  if (name === "quote_booking" && !temSessao(authHeader) && apiKeyId) {
    if (a.coupon_code) throw new Error("Cotação com cupom exige login do cliente.");
    const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
      auth: { persistSession: false },
    });
    const { p_coupon_code: _cupom, ...args } = buildQuoteBookingArgs(a);
    const { data, error } = await admin.rpc("quote_booking_for_agent", { p_api_key_id: apiKeyId, ...args });
    if (error) throw new Error(error.message);
    return data;
  }

  // Transacionais: exigem sessão. Recusa cedo com mensagem amigável se faltar o JWT.
  if (CUSTOMER_TXN_NAMES.has(name)) {
    if (!authHeader?.startsWith("Bearer ")) {
      throw new Error("Faça login primeiro (request_login_otp e verify_login_otp).");
    }
    return callCustomerTxn(authHeader, name, a, apiKeyId);
  }

  throw new Error(`Tool desconhecida: ${name}`);
}

/*
  Identidade afirmada por chamador confiável (agent-booking.md §4).

  O GoTrue não cria sessão de telefone sem OTP. Então a sessão nasce pelo próprio
  OTP, sem que ele saia do servidor: abre uma afirmação pendente, pede o código,
  o Send SMS Hook (`send-whatsapp-otp`) acha a afirmação, guarda o código e não
  manda a mensagem, e aqui o código é lido uma vez e trocado por sessão. O hook
  roda dentro do `signInWithOtp`, então tudo cabe numa requisição.

  O GoTrue recusa um segundo código para o mesmo número em ~60 s. Quem afirma
  deve guardar a sessão e renovar pelo refresh_token, não afirmar de novo.
*/
async function assertVerifiedIdentity(
  apiKeyId: string,
  phoneArg: unknown,
  ip: string | null,
): Promise<unknown> {
  const phone = normalizeAssertedPhone(phoneArg);
  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
  const rpc = async <T>(fn: string, args: Record<string, unknown>): Promise<T> => {
    const { data, error } = await admin.rpc(fn, args);
    if (error) throw new Error(error.message);
    return data as T;
  };

  const inicio = Date.now();
  const id = await rpc<string | null>("identity_assertion_begin", {
    p_api_key_id: apiKeyId,
    p_phone_hash: await sha256Hex(phone),
    p_ip: ip,
  });
  if (!id) throw new Error("Muitas tentativas para este telefone. Espere alguns minutos e tente de novo.");

  const falhar = async (motivo: string, mensagem: string): Promise<never> => {
    await rpc("identity_assertion_finish", { p_id: id, p_ok: false, p_error: motivo }).catch(() => {});
    throw new Error(mensagem);
  };

  const sb = anonClient();
  const pedido = await sb.auth.signInWithOtp(otpRequestParams("whatsapp", phone));
  if (pedido.error) {
    // O caso comum é o freio de 60 s do GoTrue: houve um código para este número há pouco.
    await falhar(pedido.error.message, `Não foi possível entrar agora: ${pedido.error.message}`);
  }

  const codigo = await rpc<string | null>("identity_assertion_take", { p_id: id });
  if (!codigo) await falhar("otp_not_captured", "Não foi possível entrar agora. Tente de novo em um minuto.");

  const { data, error } = await sb.auth.verifyOtp(otpVerifyParams("whatsapp", phone, codigo));
  const s = data?.session;
  if (error || !s || !data.user) {
    await falhar(error?.message ?? "no_session", "Não foi possível entrar agora. Tente de novo em um minuto.");
  }

  // Conta nova: nasceu durante esta afirmação.
  const newAccount = Date.parse(data.user!.created_at) >= inicio - 5_000;
  await rpc("identity_assertion_finish", {
    p_id: id,
    p_ok: true,
    p_profile_id: data.user!.id,
    p_new_account: newAccount,
  });
  return {
    access_token: s!.access_token,
    refresh_token: s!.refresh_token,
    expires_at: s!.expires_at,
    token_type: s!.token_type,
    user: { id: data.user!.id, new_account: newAccount },
  };
}

// Transacionais do consumidor: reservar em nome do usuário logado. Escrita/leitura direta sob a
// RLS do dono (o mesmo caminho do checkout web); create/cancel repassam o JWT às Edges.
async function callCustomerTxn(
  authHeader: string,
  name: string,
  a: Record<string, unknown>,
  apiKeyId: string | null = null,
): Promise<unknown> {
  const sb = userClient(authHeader);
  /*
    Quem é o dono, resolvido de verdade.

    Antes daqui o único gate era `authHeader.startsWith("Bearer ")`, que é
    presença, não validação: JWT expirado passava, e a chave `service_role` no
    header do sujeito passava com a RLS desligada. `getUser()` resolve os dois de
    uma vez, e ainda devolve o `profile_id` que falta abaixo.

    Por que o filtro por dono, se a RLS existe: a policy `booking_select` é
    `TO public` e permite `is_hub_admin() OR profile_id = auth.uid() OR
    location_id IN (unidades da empresa)`. Ela foi escrita para o painel do
    operador, onde a tela limita o que se pede. Aqui não há tela: o JWT de
    qualquer membro de uma empresa parceira, sem escopo nenhum, lia CPF, telefone
    e e-mail de qualquer reserva daquela empresa passando o código, e reescrevia
    esses campos. Quem estreita é o handler; a policy fica como está, porque o
    painel depende dela. Ver docs/specs/mcp.md.
  */
  const { data: sessao, error: erroSessao } = await sb.auth.getUser();
  if (erroSessao || !sessao?.user) {
    throw new Error("Faça login primeiro (request_login_otp e verify_login_otp).");
  }
  const dono = sessao.user.id;

  const unwrap = <T>(r: { data: T; error: { message: string } | null }): T => {
    if (r.error) throw new Error(r.error.message);
    return r.data;
  };
  // Repassa o JWT do usuário a uma Edge de consumidor (mesmo padrão do chat).
  // `interno` manda a prova de que a chamada é do MCP (cabeçalho x-movepark-agent): sem ela, a
  // create-booking descarta a origem de agente, que o navegador poderia forjar (07/12/2026).
  const invokeEdge = async (fn: string, body: Record<string, unknown>, interno = false) => {
    const res = await fetch(`${env("SUPABASE_URL")}/functions/v1/${fn}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: env("SUPABASE_ANON_KEY"),
        Authorization: authHeader,
        ...(interno ? { "x-movepark-agent": env("SUPABASE_SERVICE_ROLE_KEY") } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((data as { error?: string }).error ?? `Falha (${res.status})`);
    return data;
  };

  /*
    O último aviso de cada reserva (P12 da Mia). Os avisos do Hub saem pelo mesmo
    número de WhatsApp do agente: quando o cliente responde a um template, o
    agente precisa saber qual. A RPC filtra pelo dono (`auth.uid()`), porque a
    RLS de `notification_log` é só do hub_admin.
  */
  const comUltimoAviso = async <T extends { code: string }>(lista: T[]) => {
    if (lista.length === 0) return lista;
    const avisos = unwrap(
      await sb.rpc("my_booking_notifications", { p_booking_codes: lista.map((b) => b.code) }),
    ) as Array<{ booking_code: string; event: string; channel: string; status: string; sent_at: string }> | null;
    const porCodigo = new Map((avisos ?? []).map((n) => [n.booking_code, n]));
    return lista.map((b) => {
      const n = porCodigo.get(b.code);
      return {
        ...b,
        last_notification: n ? { event: n.event, channel: n.channel, status: n.status, sent_at: n.sent_at } : null,
      };
    });
  };

  switch (name) {
    case "create_booking":
      // Dedup do consumidor é derivada no servidor (create_booking_atomic): não mandamos chave.
      // `apiKeyId` só existe com chave de agente da Movepark aceita: é ela que libera o `channel`.
      return invokeEdge("create-booking", buildCreateBookingBody(a, apiKeyId !== null), true);

    case "cancel_booking":
      return invokeEdge("cancel-booking", { booking_code: a.booking_code, reason: a.reason ?? null });

    // Troca de datas de reserva paga: a mesma Edge da tela "Minhas reservas", com o JWT do dono.
    // O gate da Tarifa, a conta e a trava `expected_delta_cents` são todos dela.
    case "preview_date_change":
    case "apply_date_change":
      return invokeEdge("change-booking-dates-paid", buildDateChangeBody(name, a));

    case "create_checkout_link":
      return invokeEdge("create-checkout-handoff", {
        booking_code: a.booking_code,
        refresh_token: a.refresh_token,
      });

    case "set_booking_customer": {
      // Só os campos informados (undefined não sobrescreve). tax_id/phone são exigidos no pagamento.
      //
      // Validação na porta de entrada (achado §16-2 / roteiro G4): o formulário do site valida CPF e
      // DDD, mas quem escreve por aqui (agente, chatbot) não passa pelo formulário. Sem checar,
      // gravávamos o dado ruim, o assistente respondia "pronto, gravado" e o usuário só descobria no
      // pagamento. A mensagem de erro diz o que fazer, para o agente corrigir na mesma conversa.
      if (a.tax_id !== undefined && !hasValidCheckDigits(a.tax_id as string)) {
        throw new Error(
          "CPF ou CNPJ inválido. Confirme os números e envie de novo (11 dígitos no CPF, 14 no CNPJ).",
        );
      }
      if (a.phone !== undefined && !isValidPhoneBr(a.phone as string)) {
        throw new Error("Telefone inválido. Informe o número com DDD (11 dígitos no celular).");
      }
      const patch: Record<string, unknown> = {};
      if (a.tax_id !== undefined) patch.customer_tax_id = a.tax_id;
      if (a.phone !== undefined) patch.customer_phone = a.phone;
      if (a.email !== undefined) patch.customer_email = a.email;
      if (a.first_name !== undefined) patch.customer_first_name = a.first_name;
      if (a.last_name !== undefined) patch.customer_last_name = a.last_name;
      if (Object.keys(patch).length === 0) return { updated: false };
      const rows = unwrap(
        await sb
          .from("booking")
          .update(patch)
          .eq("code", a.booking_code as string)
          .eq("profile_id", dono)
          .select("code")
          .maybeSingle(),
      ) as { code?: string } | null;
      if (!rows?.code) throw new Error("Reserva não encontrada.");
      return { updated: true, booking_code: rows.code };
    }

    case "add_vehicle": {
      // is_default único por perfil: zera os outros antes, se for marcar como padrão.
      if (a.set_default) {
        await sb.from("vehicle").update({ is_default: false }).eq("profile_id", dono);
      }
      const veh = unwrap(
        await sb
          .from("vehicle")
          .insert({
            profile_id: dono,
            license_plate: a.license_plate,
            model: a.model ?? null,
            color: a.color ?? null,
            is_default: a.set_default ?? false,
          })
          .select("id, license_plate, model, color, is_default")
          .single(),
      );
      return veh;
    }

    case "set_booking_vehicle": {
      const rows = unwrap(
        await sb
          .from("booking")
          .update({ vehicle_id: a.vehicle_id })
          .eq("code", a.booking_code as string)
          .eq("profile_id", dono)
          .select("code, vehicle_id")
          .maybeSingle(),
      ) as { code?: string } | null;
      if (!rows?.code) throw new Error("Reserva não encontrada.");
      return { updated: true, booking_code: rows.code };
    }

    case "quote_booking":
      return unwrap(await sb.rpc("quote_booking", buildQuoteBookingArgs(a)));

    case "list_my_bookings": {
      const limite = Number(a.limit ?? 10);
      const lista = unwrap(
        await sb
          .from("booking")
          .select(`code, status, check_in_at, check_out_at, total_amount, currency, ${UNIDADE_DA_RESERVA}`)
          .eq("profile_id", dono)
          .is("deleted_at", null)
          .order("check_in_at", { ascending: false })
          .limit(limite),
      ) as Array<{ code: string; check_in_at: string }>;
      // Mais as reservas de outra conta com o telefone verificado desta no contato (08/12/2026).
      const peloTelefone = await reservasPeloTelefone(sessao.user, `code, status, check_in_at, check_out_at, total_amount, currency, ${UNIDADE_DA_RESERVA}`, null, limite);
      const vistos = new Set(lista.map((b) => b.code));
      const todas = [...lista, ...(peloTelefone as typeof lista).filter((b) => !vistos.has(b.code))]
        .sort((x, y) => (x.check_in_at < y.check_in_at ? 1 : -1))
        .slice(0, limite);
      return comUltimoAviso(todas);
    }

    case "get_booking": {
      const b = unwrap(
        await sb
          .from("booking")
          .select(
            `code, status, check_in_at, check_out_at, total_amount, currency, expires_at, customer_tax_id, customer_phone, customer_email, vehicle_id, fare_tier, fare_cancel_until, fare_benefits, ${UNIDADE_DA_RESERVA}`,
          )
          .eq("code", a.booking_code as string)
          .eq("profile_id", dono)
          .maybeSingle(),
      ) as { code: string } | null;
      if (b) return (await comUltimoAviso([b]))[0];
      // Comprada logada por e-mail ou Google, com o WhatsApp desta conta (verificado) no contato.
      const [doTelefone] = await reservasPeloTelefone(
        sessao.user,
        `code, status, check_in_at, check_out_at, total_amount, currency, expires_at, customer_tax_id, customer_phone, customer_email, vehicle_id, fare_tier, fare_cancel_until, fare_benefits, ${UNIDADE_DA_RESERVA}`,
        a.booking_code as string,
        1,
      );
      if (doTelefone) return doTelefone;
      // Outra conta e outro telefone: o cliente confirma com o e-mail da compra ou a placa.
      if (!a.confirmation) return null;
      const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
        auth: { persistSession: false },
      });
      const { data: alvo, error: erroAlvo } = await admin
        .from("booking")
        .select(
          `code, status, check_in_at, check_out_at, total_amount, currency, expires_at, customer_email, fare_tier, fare_cancel_until, fare_benefits, vehicle:vehicle_id(license_plate), ${UNIDADE_DA_RESERVA}`,
        )
        .eq("code", a.booking_code as string)
        .maybeSingle();
      if (erroAlvo) throw new Error(erroAlvo.message);
      if (!alvo) return null;
      const r = alvo as Record<string, unknown> & { customer_email?: string | null; vehicle?: { license_plate?: string | null } | null };
      const por = confirmacaoDaReserva(a.confirmation, { customer_email: r.customer_email, placa: r.vehicle?.license_plate });
      return por ? reservaSoParaLeitura(r, por) : null;
    }

    case "get_booking_status": {
      const b = unwrap(
        await sb
          .from("booking")
          .select("code, status, expires_at, payment:payment(status, method, created_at)")
          .eq("code", a.booking_code as string)
          .eq("profile_id", dono)
          .maybeSingle(),
      ) as
        | { code?: string; status?: string; expires_at?: string; payment?: Array<{ status?: string; method?: string }> }
        | null;
      if (!b?.code) throw new Error("Reserva não encontrada.");
      // Pega o pagamento mais recente (a reserva pode ter tentativas).
      const pay = Array.isArray(b.payment) ? b.payment[b.payment.length - 1] ?? null : b.payment ?? null;
      return {
        booking_code: b.code,
        status: b.status,
        expires_at: b.expires_at,
        payment_status: (pay as { status?: string } | null)?.status ?? null,
        payment_method: (pay as { method?: string } | null)?.method ?? null,
      };
    }

    default:
      throw new Error(`Tool desconhecida: ${name}`);
  }
}

// ── Handlers parceiro (service_role + RPCs api_*, tenant-scoped) ──────────────
// deno-lint-ignore no-explicit-any
/**
 * Tools do Manager: a mesma regra da rota interna da API v1, em
 * `_shared/blog-write.ts`. Quem autenticou já foi conferido na entrada (chave sem
 * empresa) e o escopo `blog:write` já passou pelo `isToolCallable`.
 */
/** Quem está agindo pelo MCP: a chave de plataforma, pelo nome que ela tem no Manager. */
// deno-lint-ignore no-explicit-any
async function atorDaChave(admin: any, apiKeyId: string | null) {
  let nome = "chave sem nome";
  if (apiKeyId) {
    const { data } = await admin.from("api_key").select("name").eq("id", apiKeyId).maybeSingle();
    if (data?.name) nome = String(data.name);
  }
  return { kind: "api_key" as const, id: apiKeyId, label: `${nome} (MCP)` };
}

/**
 * Pesquisa de preço de lote mapeado, pelas mesmas RPCs da tela /manager/pesquisa-de-preco.
 *
 * Aplicar e desfazer mudam um preço publicado no site. A IA propõe e a pessoa confirma
 * (ADR-012): sem `confirm: true` a chamada devolve o que faria e não grava nada.
 */
async function callPriceResearch(
  // deno-lint-ignore no-explicit-any
  admin: any,
  name: string,
  a: Record<string, unknown>,
  ator: string,
): Promise<unknown> {
  const pendentes = async () => {
    const { data, error } = await admin.rpc("manager_price_research_pending");
    if (error) throw new Error(error.message);
    return (data ?? []) as Record<string, unknown>[];
  };
  const recentes = async (dias: number) => {
    const { data, error } = await admin.rpc("manager_price_research_recent", { p_days: dias });
    if (error) throw new Error(error.message);
    return (data ?? []) as Record<string, unknown>[];
  };
  const nota = `${typeof a.note === "string" && a.note.trim() ? `${a.note.trim()} ` : ""}(por ${ator})`;

  if (name === "price_research_list_pending") return { propostas: await pendentes() };
  if (name === "price_research_list_recent") {
    const dias = Math.min(90, Math.max(1, Math.round(Number(a.days) || 30)));
    return { publicacoes: await recentes(dias) };
  }
  if (name === "price_research_coverage") {
    const { data, error } = await admin.rpc("manager_price_research_coverage");
    if (error) throw new Error(error.message);
    return { pracas: data ?? [] };
  }
  if (name === "price_research_decide") {
    const id = String(a.id ?? "");
    const action = a.action === "apply" ? "apply" : a.action === "reject" ? "reject" : null;
    if (!action) throw new Error("action precisa ser apply ou reject.");
    if (action === "apply" && a.confirm !== true) {
      const proposta = (await pendentes()).find((p) => p.id === id);
      if (!proposta) throw new Error("Proposta não encontrada na fila de revisão.");
      return {
        confirmacao_necessaria: true,
        aviso:
          "Aplicar publica este preço na página do destino. Mostre a proposta à pessoa e chame de novo com confirm=true se ela confirmar.",
        proposta,
      };
    }
    const { error } = await admin.rpc("manager_price_research_decide", {
      p_id: id,
      p_action: action,
      p_note: nota,
    });
    if (error) throw new Error(error.message);
    return { ok: true, id, resultado: action === "apply" ? "aplicada" : "recusada" };
  }
  if (name === "price_research_revert") {
    const id = String(a.id ?? "");
    if (a.confirm !== true) {
      const publicacao = (await recentes(90)).find((p) => p.id === id);
      if (!publicacao) throw new Error("Publicação não encontrada nos últimos 90 dias.");
      if (publicacao.pode_desfazer !== true) {
        throw new Error("Só a publicação mais recente da ficha, com valor anterior guardado, pode ser desfeita.");
      }
      return {
        confirmacao_necessaria: true,
        aviso:
          "Desfazer devolve à página o preço, a data e a fonte anteriores. Mostre à pessoa e chame de novo com confirm=true se ela confirmar.",
        publicacao,
      };
    }
    const { error } = await admin.rpc("manager_price_research_revert", { p_id: id, p_note: nota });
    if (error) throw new Error(error.message);
    return { ok: true, id, resultado: "desfeita" };
  }
  throw new Error(`Tool desconhecida: ${name}`);
}

async function callManager(
  // deno-lint-ignore no-explicit-any
  admin: any,
  name: string,
  a: Record<string, unknown>,
  apiKeyId: string | null,
): Promise<unknown> {
  // Automação de marketing: registro e handlers em _shared/marketing (marketing-mcp.md).
  if (name.startsWith("marketing_")) {
    return callMarketing(admin, await atorDaChave(admin, apiKeyId), name, a, {
      alertarDisparoLigado: (info) => alertarDisparoLigado(admin, info),
    });
  }
  if (name === "inbox_resume_conversation") {
    const beast = beastBotsDoAmbiente((k: string) => env(k) ?? "");
    if (!beast) throw new Error("Caixa de entrada não configurada.");
    const ator = await atorDaChave(admin, apiKeyId);
    const r = await retomarConversa(
      { admin, beast },
      { threadId: String(a.thread_id ?? ""), nome: a.nome, ator: { id: `api_key:${ator.id ?? "?"}`, nome: ator.label } },
    );
    if (!r.ok) throw new Error(r.error);
    return { enviado: true, texto: r.texto, registrada_na_conversa: r.registrada };
  }
  if (name === "inbox_list_notes") {
    const { data, error } = await admin.rpc("inbox_notes", { p_thread: String(a.thread_id ?? "") });
    if (error) throw error;
    return { notas: data ?? [] };
  }
  if (name === "inbox_add_note") {
    const ator = await atorDaChave(admin, apiKeyId);
    const { data, error } = await admin.rpc("inbox_note_add", {
      p_thread: String(a.thread_id ?? ""),
      p_body: String(a.texto ?? ""),
      p_actor: null,
      p_actor_label: ator.label,
    });
    if (error) throw new Error(error.message);
    return { nota: data };
  }
  // Reenvio da confirmação com o voucher em anexo: a mesma regra do botão da ficha da reserva.
  // E-mail ao cliente é disparo (ADR-012): sem `confirm: true` devolve só para quem iria.
  if (name === "resend_booking_confirmation") {
    const parsed = parseResendInput(a);
    if (!parsed.ok) throw new Error(parsed.error);
    if (a.confirm !== true) {
      const alvo = await resolveResendTarget(admin, parsed.input.code, undefined, parsed.input.email);
      if (!alvo.ok) throw new Error(alvo.error);
      return {
        confirmacao_necessaria: true,
        aviso:
          "Isto manda ao cliente o e-mail de confirmação com o voucher em anexo. Mostre o destinatário à pessoa e chame de novo com confirm=true se ela confirmar.",
        code: alvo.code,
        to: alvo.to,
        destino_informado: alvo.informed,
        status: alvo.status,
        previous_sent_at: alvo.previous_sent_at,
      };
    }
    const r = await resendBookingConfirmation(
      admin,
      parsed.input.code,
      (await atorDaChave(admin, apiKeyId)).label,
      undefined,
      parsed.input.email,
    );
    if (!r.ok) throw new Error(r.error);
    return r;
  }
  // Voucher de reserva do site white-label: a mesma regra do botão da ficha da reserva do site.
  if (name === "send_wl_booking_voucher") {
    const parsed = parseWlVoucherInput(a);
    if (!parsed.ok) throw new Error(parsed.error);
    if (a.confirm !== true) {
      const alvo = await resolveWlVoucherTarget(admin, parsed.id, parsed.email);
      if (!alvo.ok) throw new Error(alvo.error);
      return {
        confirmacao_necessaria: true,
        aviso:
          "Isto manda ao cliente o voucher da reserva do site, por e-mail. Mostre o destinatário à pessoa e chame de novo com confirm=true se ela confirmar.",
        order_number: alvo.order_number,
        company_name: alvo.company_name,
        to: alvo.to,
        destino_informado: alvo.informed,
      };
    }
    const ator = await atorDaChave(admin, apiKeyId);
    const r = await sendWlVoucherEmail(admin, parsed.id, { profileId: null, label: ator.label }, parsed.email);
    if (!r.ok) throw new Error(r.error);
    return r;
  }
  if (name.startsWith("price_research_")) {
    return callPriceResearch(admin, name, a, (await atorDaChave(admin, apiKeyId)).label);
  }
  // Leitura: sai antes do bloco de escrita do blog, que assume `ok`/`message`.
  if (name === "get_acquisition_channels") {
    const ids = Array.isArray(a.location_ids) ? a.location_ids.map(String).filter(Boolean) : [];
    const source = a.source === "hub" || a.source === "wl" ? a.source : "all";
    const { data, error } = await admin.rpc("marketing_channel_summary", {
      p_from: String(a.from ?? ""),
      p_to: String(a.to ?? ""),
      ...(a.compare_from && a.compare_to
        ? { p_compare_from: String(a.compare_from), p_compare_to: String(a.compare_to) }
        : {}),
      ...(ids.length ? { p_location_ids: ids } : {}),
      p_source: source,
    });
    if (error) throw error;
    return data ?? {};
  }
  if (name === "get_wl_mapping") {
    const { data, error } = await admin.rpc("wl_agent_mapping", { p_include_hub: a.include_hub === true });
    if (error) throw error;
    return { unidades: data ?? [] };
  }

  const r =
    name === "upsert_blog_post"
      ? await upsertBlogPost(admin, a)
      : name === "publish_blog_post"
        ? await publishBlogPost(admin, String(a.slug), a.is_published)
        : await deleteBlogPost(admin, String(a.slug));
  // Erro previsível vira exceção aqui porque o `catch` do dispatch já traduz para
  // `isError` do MCP, que é como o cliente espera receber falha de tool.
  if (!r.ok) throw new Error(r.message);
  return r.data;
}

async function callPartner(admin: any, ctx: PartnerCtx, name: string, a: Record<string, unknown>): Promise<unknown> {
  // Só o perfil `partner` chega aqui, e ele exige chave COM empresa: a resolução
  // recusa antes a chave da Movepark nesta superfície.
  const c = ctx.company_id!;
  const call = async (fn: string, args: Record<string, unknown>) => {
    const { data, error } = await admin.rpc(fn, args);
    if (error) throw error;
    return data;
  };
  switch (name) {
    case "list_locations":
      return call("api_list_locations", { p_company_id: c, p_limit: a.limit ?? 20, p_offset: a.offset ?? 0 });
    case "get_location":
      return call("api_get_location", { p_company_id: c, p_location_id: a.location_id });
    case "list_parking_types":
      return call("api_list_parking_types", { p_company_id: c, p_location_id: a.location_id });
    case "get_availability":
      await call("api_assert_lpt_company", { p_company_id: c, p_lpt_id: a.location_parking_type_id });
      return call("availability_batch", {
        p_lpt_ids: [a.location_parking_type_id],
        p_check_in_at: a.from,
        p_check_out_at: a.to,
      }).then((rows: unknown) => (Array.isArray(rows) ? rows[0] ?? null : rows));
    case "simulate_price":
      return call("api_simulate_price", {
        p_company_id: c,
        p_location_parking_type_id: a.location_parking_type_id,
        p_days: Number(a.days ?? 1),
      });
    case "list_bookings":
      return call("api_list_bookings", {
        p_company_id: c,
        p_status: a.status ?? null,
        p_from: a.from ?? null,
        p_to: a.to ?? null,
        p_limit: a.limit ?? 20,
        p_offset: a.offset ?? 0,
      });
    case "get_booking":
      return call("api_get_booking", { p_company_id: c, p_booking_id: a.booking_id });
    case "create_booking":
      return call("api_create_booking", {
        p_company_id: c,
        p_api_key_id: ctx.api_key_id,
        p_location_parking_type_id: a.location_parking_type_id,
        p_check_in_at: a.check_in_at,
        p_check_out_at: a.check_out_at,
        p_customer_name: a.customer_name ?? null,
        p_customer_email: a.customer_email ?? null,
        p_customer_phone: a.customer_phone ?? null,
        p_passenger_count: a.passenger_count ?? null,
        p_has_pcd: a.has_pcd ?? false,
        p_add_on_ids: a.add_on_service_ids ?? null,
        p_coupon_code: a.coupon_code ?? null,
        p_idempotency_key: a.idempotency_key ?? null,
        p_origin: "mcp",
      });
    case "cancel_booking":
      return call("api_cancel_booking", { p_company_id: c, p_booking_id: a.booking_id, p_reason: a.reason ?? null });
    case "check_in_booking":
      return call("api_checkin_booking", { p_company_id: c, p_booking_id: a.booking_id });
    case "check_out_booking":
      return call("api_checkout_booking", { p_company_id: c, p_booking_id: a.booking_id });
    case "change_booking_dates":
      return call("api_change_booking_dates", {
        p_company_id: c,
        p_booking_id: a.booking_id,
        p_check_in: a.check_in_at,
        p_check_out: a.check_out_at,
      });
    case "change_booking_vehicle": {
      const res = await call("api_change_booking_vehicle", {
        p_company_id: c,
        p_booking_id: a.booking_id,
        p_vehicle_id: a.vehicle_id ?? null,
        p_license_plate: a.license_plate ?? null,
      });
      // O voucher mostra a placa: regenera em background se a reserva já está confirmada.
      if ((res as { status?: string })?.status === "confirmed") {
        background(
          generateAndStoreVoucher(admin, (res as { booking_id: string }).booking_id, siteUrl()),
        );
      }
      return res;
    }
    case "wps_event":
      return call("api_wps_event", {
        p_company_id: c,
        p_external_event_id: a.event_id,
        p_type: a.type,
        p_location_ref: a.location_ref ?? null,
        p_plate: a.plate ?? null,
        p_booking_code: a.booking_code ?? null,
        p_occurred_at: a.occurred_at ?? new Date().toISOString(),
      });
    // Promoções — cupons
    case "list_coupons":
      return call("api_list_coupons", { p_company_id: c });
    case "upsert_coupon":
      return call("api_upsert_coupon", {
        p_company_id: c, p_id: a.id ?? null, p_code: a.code, p_description: a.description ?? null,
        p_discount_type: a.discount_type ?? "percent", p_discount_value: a.discount_value ?? 0,
        p_valid_from: a.valid_from ?? null, p_valid_until: a.valid_until ?? null, p_max_uses: a.max_uses ?? null,
        p_is_active: a.is_active ?? true, p_sort_order: a.sort_order ?? 0, p_per_user_limit: a.per_user_limit ?? null,
        p_min_amount: a.min_amount ?? null, p_min_days: a.min_days ?? null, p_parking_type_ids: a.parking_type_ids ?? null,
      });
    case "set_coupon_active":
      return call("api_set_coupon_active", { p_company_id: c, p_coupon_id: a.id, p_is_active: a.is_active });
    case "delete_coupon":
      return call("api_delete_coupon", { p_company_id: c, p_coupon_id: a.id });
    // Promoções — descontos
    case "list_discounts":
      return call("api_list_discounts", { p_company_id: c });
    case "upsert_discount":
      return call("api_upsert_discount", {
        p_company_id: c, p_id: a.id ?? null, p_location_id: a.location_id ?? null, p_name: a.name,
        p_description: a.description ?? null, p_discount_type: a.discount_type ?? "percent",
        p_discount_value: a.discount_value ?? 0, p_valid_from: a.valid_from ?? null, p_valid_until: a.valid_until ?? null,
        p_min_days: a.min_days ?? null, p_min_amount: a.min_amount ?? null, p_advance_days: a.advance_days ?? null,
        p_allow_coupon_stack: a.allow_coupon_stack ?? true, p_priority: a.priority ?? 0,
        p_is_active: a.is_active ?? true, p_sort_order: a.sort_order ?? 0, p_parking_type_ids: a.parking_type_ids ?? null,
      });
    case "set_discount_active":
      return call("api_set_discount_active", { p_company_id: c, p_discount_rule_id: a.id, p_is_active: a.is_active });
    case "delete_discount":
      return call("api_delete_discount", { p_company_id: c, p_discount_rule_id: a.id });
    // Serviços adicionais
    case "list_addons":
      return call("api_list_addons", { p_company_id: c });
    case "upsert_addon":
      return call("api_upsert_addon", {
        p_company_id: c, p_id: a.id ?? null, p_code: a.code ?? null, p_name: a.name,
        p_description: a.description ?? null, p_base_price: a.base_price ?? 0,
        p_is_active: a.is_active ?? true, p_sort_order: a.sort_order ?? 0,
      });
    case "set_location_addon":
      return call("api_set_location_addon", {
        p_company_id: c, p_add_on_service_id: a.id, p_location_id: a.location_id,
        p_is_active: a.is_active ?? false, p_price_override: a.price_override ?? null,
      });
    case "delete_addon":
      return call("api_delete_addon", { p_company_id: c, p_add_on_service_id: a.id });
    // Avaliações
    case "list_reviews":
      return call("api_list_reviews", { p_company_id: c, p_limit: Number(a.limit ?? 50) });
    case "respond_review":
      return call("api_respond_review", { p_company_id: c, p_review_id: a.id, p_response: a.response ?? null });
    // Ocupação
    case "get_occupancy":
      return call("api_location_occupancy", { p_company_id: c, p_location_id: a.location_id, p_from: a.from, p_to: a.to });
    // Escritas
    case "update_location":
      return call("api_update_location", {
        p_company_id: c, p_location_id: a.location_id, p_name: a.name ?? null, p_address: a.address ?? null,
        p_phone: a.phone ?? null, p_email: a.email ?? null, p_reservation_policy: a.reservation_policy ?? null,
        p_has_notice: a.has_notice ?? null, p_notice: a.notice ?? null,
      });
    case "update_parking_type":
      return call("api_update_parking_type", {
        p_company_id: c, p_location_parking_type_id: a.location_parking_type_id, p_is_active: a.is_active ?? null,
        p_capacity: a.capacity ?? null, p_near_capacity_threshold: a.near_capacity_threshold ?? null,
        p_near_capacity_message: a.near_capacity_message ?? null, p_has_minimum_stay: a.has_minimum_stay ?? null,
        p_minimum_stay_value: a.minimum_stay_value ?? null, p_minimum_stay_unit: a.minimum_stay_unit ?? null,
        p_has_minimum_date: a.has_minimum_date ?? null, p_minimum_date: a.minimum_date ?? null,
      });
    // Precificação (E1.4.1) e bloqueio de datas (E1.4.2)
    case "update_pricing_rule":
      return call("api_set_pricing", {
        p_company_id: c, p_location_parking_type_id: a.location_parking_type_id,
        p_base_price: a.base_price ?? null, p_rule: a.rule ?? {}, p_tiers: a.tiers ?? [],
      });
    case "set_date_blocked":
      return call("api_set_date_blocked", {
        p_company_id: c, p_location_parking_type_id: a.location_parking_type_id,
        p_date: a.date, p_blocked: a.blocked,
      });
    default:
      throw new Error(`Tool desconhecida: ${name}`);
  }
}

// ── Produção ────────────────────────────────────────────────────────────────

function depsDeProducao(): Deps {
  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
  return {
    verificar: async (chave) => {
      const { data } = await admin.rpc("api_key_verify", {
        p_key_prefix: keyPrefix(chave),
        p_key_hash: await sha256Hex(chave),
      });
      return (data ?? { ok: false }) as ChaveVerificada;
    },
    verificarAssistente: async (token) => {
      const { data } = await admin.rpc("operator_assist_resolve", { p_token_hash: await sha256Hex(token) });
      return (data ?? { ok: false }) as AssistenteVerificado;
    },
    verificarAssistenteMarketing: async (token) => {
      const { data } = await admin.rpc("marketing_assist_resolve", { p_token_hash: await sha256Hex(token) });
      return (data ?? { ok: false }) as AssistenteMarketingVerificado;
    },
    verificarAssistenteEquipe: async (token) => {
      const { data } = await admin.rpc("team_assist_resolve", { p_token_hash: await sha256Hex(token) });
      return (data ?? { ok: false }) as AssistenteEquipeVerificado;
    },
    chamarTool: ({ endpoint, nome, args, partner, operador, marketing, equipe, authorization, ip, apiKeyId }) =>
      endpoint === "team"
        ? callTeam(admin, equipe!, nome, args, { now: () => new Date() })
        : endpoint === "marketing"
        ? callMarketingAssist(admin, marketing!, nome, args, {
            alertarDisparoLigado: (info) => alertarDisparoLigado(admin, info),
          })
        : endpoint === "operator"
        ? callOperator(admin, operador!, nome, args, {
            callPartner: (n, a) =>
              callPartner(admin, { api_key_id: operador!.api_key_id ?? "", company_id: operador!.company_id, scopes: operador!.scopes }, n, a),
            geminiKey: env("GEMINI_API_KEY") ?? "",
            now: () => new Date(),
          })
        : endpoint === "manager"
        ? callManager(admin, nome, args, apiKeyId)
        : endpoint === "partner"
          ? callPartner(admin, partner!, nome, args)
          : endpoint === "customer"
            ? callCustomer(authorization, nome, args, ip, apiKeyId)
            : callPublic(nome, args),
    // Auditoria nunca derruba a request: erro aqui morre no catch de `logRequest`.
    auditar: (linha) => background(logRequest(admin, linha)),
    agora: () => Date.now(),
  };
}

// @ts-expect-error - Deno global
Deno.serve((req: Request) => handle(req, depsDeProducao()));

/**
 * Reservas de OUTRA conta cujo contato é o telefone verificado de quem chama (08/12/2026).
 *
 * Quem compra logado por e-mail ou Google digita o WhatsApp no checkout, e ele fica só no snapshot
 * da reserva (ADR-006). A conta do telefone, verificada por OTP, prova a posse desse número, então
 * ela enxerga aquela reserva, sem juntar as contas. As Edges de cancelar e trocar datas aplicam a
 * mesma regra em `resolveBookingActor`. A leitura é pelo client de serviço porque a RLS só mostra
 * `profile_id = auth.uid()`, e o filtro aqui é estrito: só o telefone verificado da sessão.
 */
async function reservasPeloTelefone(
  user: { phone?: string | null; phone_confirmed_at?: string | null },
  colunas: string,
  codigo: string | null,
  limite: number,
): Promise<Record<string, unknown>[]> {
  if (!user.phone || !user.phone_confirmed_at) return [];
  const formatos = formatosDoTelefone(user.phone);
  if (formatos.length === 0) return [];
  const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false },
  });
  // Com código, a apagada também sai, igual à busca pelo dono: cancelar grava `deleted_at`, e
  // em 09/12/2026 a cliente da MP-DF7F49 perguntou do estorno e a Mia não achou a reserva.
  let q = admin.from("booking").select(colunas).in("customer_phone", formatos);
  q = codigo ? q.eq("code", codigo) : q.is("deleted_at", null);
  const { data, error } = await q.order("check_in_at", { ascending: false }).limit(limite);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Record<string, unknown>[];
}
