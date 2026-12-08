import { assertEquals } from "jsr:@std/assert";
import { resolverPerfil, superficieDoPath, type Verificacao } from "./resolver.ts";

/**
 * A matriz de resolução de credencial.
 *
 * Escrita antes do resolvedor, de propósito. O que ela substitui é um raciocínio
 * que não se sustentava: "o path protege". Enquanto a superfície vinha do path e
 * o registro de tools vinha da superfície, uma tool de Manager era inalcançável
 * para um parceiro **por construção**, e não por uma condicional estar certa. No
 * dia em que a credencial passar a escolher o perfil (fase 5), a condicional
 * vira a única barreira, e uma condicional só é confiável se for medida em todas
 * as entradas que ela aceita.
 *
 * Por isso a tabela cobre credencial má, credencial do tipo errado, credencial
 * no header errado, e as duas credenciais juntas. O caso que interessa não é a
 * chave boa: é a chave quase certa.
 *
 * Dimensões, sem produto cartesiano (seriam milhares de casos sem valor):
 *   1. superfície declarada no path
 *   2. o que vem em `Authorization` (o sujeito)
 *   3. o que vem em `X-API-Key` (o agente)
 */

// ── Dublê do banco ──────────────────────────────────────────────────────────
// O resolvedor recebe o lookup injetado, então a matriz roda sem rede.

const CHAVE_PARCEIRO = "mp_live_parceiro_abcdefghijk";
const CHAVE_PLATAFORMA = "mp_live_plataforma_abcdefgh";
const CHAVE_TESTE = "mp_test_parceiro_abcdefghijk";
const CHAVE_REVOGADA = "mp_live_revogada_abcdefghijk";
const CHAVE_EXPIRADA = "mp_live_expirada_abcdefghijk";
const CHAVE_INEXISTENTE = "mp_live_naoexiste_abcdefghi";

// JWTs: só a forma importa para o resolvedor, que não valida assinatura (quem
// valida é o GoTrue, no handler). O ponto aqui é ele NÃO confundir JWT com chave.
const JWT_USUARIO =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1LTEiLCJyb2xlIjoiYXV0aGVudGljYXRlZCJ9.assinatura";
const JWT_SERVICE_ROLE =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.assinatura";
const JWT_ANON =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiJ9.assinatura";

let consultasAoBanco: string[] = [];

const verificar: Verificacao = (chave) => {
  consultasAoBanco.push(chave);
  switch (chave) {
    case CHAVE_PARCEIRO:
      return Promise.resolve({
        ok: true, api_key_id: "k-parceiro", company_id: "empresa-1",
        scopes: ["bookings:read", "bookings:write"], environment: "live",
      });
    case CHAVE_TESTE:
      return Promise.resolve({
        ok: true, api_key_id: "k-teste", company_id: "empresa-1",
        scopes: ["bookings:read", "bookings:write"], environment: "test",
      });
    case CHAVE_PLATAFORMA:
      return Promise.resolve({
        ok: true, api_key_id: "k-plataforma", company_id: null,
        scopes: ["blog:write", "checkout:link"], environment: "live",
      });
    case CHAVE_REVOGADA:
      return Promise.resolve({ ok: false, reason: "revoked" });
    case CHAVE_EXPIRADA:
      return Promise.resolve({ ok: false, reason: "expired" });
    default:
      return Promise.resolve({ ok: false, reason: "invalid_key" });
  }
};

type Caso = {
  nome: string;
  path: string;
  authorization?: string | null;
  xApiKey?: string | null;
  esperado: { perfil: string; status: number; escopos?: string[]; agente?: string | null };
};

async function resolver(c: Caso) {
  consultasAoBanco = [];
  return await resolverPerfil({
    path: c.path,
    authorization: c.authorization ?? null,
    xApiKey: c.xApiKey ?? null,
    verificar,
  });
}

// ── 1. Sem credencial ───────────────────────────────────────────────────────

const SEM_CREDENCIAL: Caso[] = [
  { nome: "raiz sem nada", path: "/", esperado: { perfil: "public", status: 200 } },
  { nome: "/customer sem nada continua servindo (login é pré-sessão)", path: "/customer",
    esperado: { perfil: "customer", status: 200 } },
  { nome: "/partner sem nada recusa", path: "/partner", esperado: { perfil: "public", status: 401 } },
  { nome: "/manager sem nada recusa", path: "/manager", esperado: { perfil: "public", status: 401 } },
];

Deno.test("sem credencial: público serve, superfície autenticada recusa", async () => {
  for (const c of SEM_CREDENCIAL) {
    const r = await resolver(c);
    assertEquals({ perfil: r.perfil, status: r.status }, c.esperado, c.nome);
    assertEquals(consultasAoBanco, [], `${c.nome}: não deve consultar o banco sem credencial`);
  }
});

// ── 2. O que NÃO é credencial ───────────────────────────────────────────────
// A regra: só é chave o que começa com `mp_`. O resto, no lugar do sujeito, é
// JWT (validado adiante) ou lixo. Nada disso pode chegar ao `api_key_verify`:
// `keyPrefix` são 16 caracteres, e todo JWT HS256 do Supabase começa com a mesma
// constante, o que transformaria o verify num oráculo de prefixo válido.

const NAO_E_CHAVE = ["Bearer ", "Bearer null", "Bearer undefined", "Bearer", "", "Basic abc"];

Deno.test("string que não é chave nunca chega ao banco", async () => {
  for (const auth of NAO_E_CHAVE) {
    const r = await resolver({ nome: auth, path: "/", authorization: auth, esperado: null as never });
    assertEquals(consultasAoBanco, [], `"${auth}" não pode ser consultada como chave`);
    assertEquals(r.perfil, "public", `"${auth}" não credencia ninguém`);
  }
});

Deno.test("JWT no lugar do sujeito não vira consulta de chave", async () => {
  for (const jwt of [JWT_USUARIO, JWT_SERVICE_ROLE, JWT_ANON]) {
    await resolver({ nome: "jwt", path: "/customer", authorization: `Bearer ${jwt}`, esperado: null as never });
    assertEquals(consultasAoBanco, [], "JWT não é chave de API e não pode ir ao verify");
  }
});

// ── 3. Chave de parceiro ────────────────────────────────────────────────────

Deno.test("chave de parceiro credencia o parceiro, e só ele", async () => {
  const emPartner = await resolver({
    nome: "parceiro no /partner", path: "/partner",
    authorization: `Bearer ${CHAVE_PARCEIRO}`, esperado: null as never,
  });
  assertEquals(emPartner.perfil, "partner");
  assertEquals(emPartner.status, 200);
  assertEquals(emPartner.escopos, ["bookings:read", "bookings:write"]);
  assertEquals(emPartner.companyId, "empresa-1");

  // A trava que não pode sumir: chave COM empresa não abre a superfície da
  // Movepark. Ela existe porque o escopo sozinho é uma aposta, e já houve um bug
  // que deixava um parceiro se conceder escopo de plataforma.
  const emManager = await resolver({
    nome: "parceiro no /manager", path: "/manager",
    authorization: `Bearer ${CHAVE_PARCEIRO}`, esperado: null as never,
  });
  assertEquals(emManager.perfil, "public");
  assertEquals(emManager.status, 401);
});

Deno.test("chave de plataforma credencia o Manager, e só ele", async () => {
  const emManager = await resolver({
    nome: "plataforma no /manager", path: "/manager",
    authorization: `Bearer ${CHAVE_PLATAFORMA}`, esperado: null as never,
  });
  assertEquals(emManager.perfil, "manager");
  assertEquals(emManager.status, 200);
  assertEquals(emManager.companyId, null);

  // O outro lado da mesma trava: a chave da Movepark não vira parceiro, onde o
  // `company_id` é o escopo de dados. Sem empresa, não há tenant a escopar.
  const emPartner = await resolver({
    nome: "plataforma no /partner", path: "/partner",
    authorization: `Bearer ${CHAVE_PLATAFORMA}`, esperado: null as never,
  });
  assertEquals(emPartner.perfil, "public");
  assertEquals(emPartner.status, 401);
});

// ── 4. Chave que não serve ──────────────────────────────────────────────────
// Inválida, revogada e expirada respondem igual. O motivo fica no log, nunca na
// resposta: senão o endpoint vira serviço de triagem de chave vazada.

Deno.test("inválida, revogada e expirada são indistinguíveis para quem chama", async () => {
  const respostas = [];
  for (const chave of [CHAVE_INEXISTENTE, CHAVE_REVOGADA, CHAVE_EXPIRADA]) {
    const r = await resolver({
      nome: chave, path: "/partner", authorization: `Bearer ${chave}`, esperado: null as never,
    });
    respostas.push({ perfil: r.perfil, status: r.status, escopos: r.escopos });
  }
  assertEquals(respostas[0], respostas[1]);
  assertEquals(respostas[1], respostas[2]);
  assertEquals(respostas[0], { perfil: "public", status: 401, escopos: [] });
});

Deno.test("o motivo da recusa existe para o log, e difere entre os casos", async () => {
  const r1 = await resolver({ nome: "x", path: "/partner", authorization: `Bearer ${CHAVE_REVOGADA}`, esperado: null as never });
  const r2 = await resolver({ nome: "x", path: "/partner", authorization: `Bearer ${CHAVE_EXPIRADA}`, esperado: null as never });
  assertEquals(r1.motivo === r2.motivo, false, "o log precisa distinguir revogada de expirada");
});

// ── 5. Duas credenciais ao mesmo tempo ──────────────────────────────────────
// `Authorization` é sempre o sujeito. `X-API-Key` é sempre o agente. Antes daqui
// `extractApiKey` preferia o Authorization e descartava o X-API-Key em silêncio,
// que é como um cliente mandava as duas e recebia um 401 sem explicação.

Deno.test("chave no header do sujeito e do agente ao mesmo tempo é erro explícito", async () => {
  const r = await resolver({
    nome: "duas chaves", path: "/partner",
    authorization: `Bearer ${CHAVE_PARCEIRO}`, xApiKey: CHAVE_PLATAFORMA, esperado: null as never,
  });
  assertEquals(r.status, 400);
  assertEquals(r.perfil, "public");
});

Deno.test("JWT no sujeito e chave de agente é o par legítimo do /customer", async () => {
  const r = await resolver({
    nome: "usuário mais agente", path: "/customer",
    authorization: `Bearer ${JWT_USUARIO}`, xApiKey: CHAVE_PLATAFORMA, esperado: null as never,
  });
  assertEquals(r.perfil, "customer");
  assertEquals(r.status, 200);
  // Os escopos vêm do AGENTE, não do usuário: é o que libera create_checkout_link.
  assertEquals(r.escopos, ["blog:write", "checkout:link"]);
});

Deno.test("chave de agente inválida no /customer não derruba a sessão, só não dá escopo", async () => {
  // Degradação silenciosa aqui é deliberada: o `X-API-Key` é opcional, e quem
  // não o manda vale tanto quanto quem o manda errado. O que ele nunca faz é
  // credenciar.
  const r = await resolver({
    nome: "agente ruim", path: "/customer",
    authorization: `Bearer ${JWT_USUARIO}`, xApiKey: CHAVE_INEXISTENTE, esperado: null as never,
  });
  assertEquals(r.perfil, "customer");
  assertEquals(r.status, 200);
  assertEquals(r.escopos, []);
});

Deno.test("chave de agente com empresa não vale como agente confiável", async () => {
  // `checkout:link` é escopo de plataforma, e o trigger de tabela impede que uma
  // chave de empresa o carregue. Esta é a segunda porta, no código: mesmo que a
  // flag do catálogo mude um dia, a chave de parceiro não vira agente.
  const r = await resolver({
    nome: "agente de empresa", path: "/customer",
    authorization: `Bearer ${JWT_USUARIO}`, xApiKey: CHAVE_PARCEIRO, esperado: null as never,
  });
  assertEquals(r.perfil, "customer");
  assertEquals(r.escopos, []);
});

// ── 6. Ambiente da chave ────────────────────────────────────────────────────

Deno.test("o ambiente da chave viaja na resolução", async () => {
  const live = await resolver({ nome: "live", path: "/partner", authorization: `Bearer ${CHAVE_PARCEIRO}`, esperado: null as never });
  const teste = await resolver({ nome: "test", path: "/partner", authorization: `Bearer ${CHAVE_TESTE}`, esperado: null as never });
  assertEquals(live.environment, "live");
  assertEquals(teste.environment, "test");
  // Ambas credenciam: o que o ambiente decide é o que a tool pode fazer, e isso
  // é o gate de escrita, não a resolução.
  assertEquals(teste.perfil, "partner");
});

// ── 7. Path desconhecido ────────────────────────────────────────────────────

Deno.test("path que não é superfície não vira superfície", async () => {
  const r = await resolver({ nome: "path esquisito", path: "/admin", esperado: null as never });
  assertEquals(r.perfil, "public");
  assertEquals(r.status, 404);
});

// ── 8. Invariante: nenhuma entrada promove sozinha ──────────────────────────

Deno.test("nenhuma combinação alcança manager sem chave de plataforma", async () => {
  const entradas: Array<{ path: string; authorization: string | null; xApiKey: string | null }> = [];
  for (const path of ["/", "/partner", "/customer", "/manager", "/desconhecido"]) {
    for (const auth of [null, `Bearer ${CHAVE_PARCEIRO}`, `Bearer ${CHAVE_TESTE}`,
                        `Bearer ${JWT_USUARIO}`, `Bearer ${JWT_SERVICE_ROLE}`,
                        `Bearer ${CHAVE_REVOGADA}`, "Bearer null", "lixo"]) {
      for (const x of [null, CHAVE_PARCEIRO, CHAVE_INEXISTENTE]) {
        entradas.push({ path, authorization: auth, xApiKey: x });
      }
    }
  }
  let virouManager = 0;
  for (const e of entradas) {
    const r = await resolverPerfil({ ...e, verificar });
    if (r.perfil === "manager") virouManager++;
  }
  assertEquals(virouManager, 0, `${entradas.length} combinações sem chave de plataforma, nenhuma vira manager`);
});

Deno.test("nenhuma combinação alcança partner sem chave de empresa válida", async () => {
  let virouPartner = 0;
  for (const path of ["/", "/partner", "/customer", "/manager"]) {
    for (const auth of [null, `Bearer ${CHAVE_PLATAFORMA}`, `Bearer ${JWT_USUARIO}`,
                        `Bearer ${CHAVE_EXPIRADA}`, "Bearer null"]) {
      const r = await resolverPerfil({ path, authorization: auth, xApiKey: null, verificar });
      if (r.perfil === "partner") virouPartner++;
    }
  }
  assertEquals(virouPartner, 0);
});

// ── 9. Os dois caminhos reais até o mesmo servidor ──────────────────────────
// Pelo worker chega `/partner`; direto no Supabase chega
// `/functions/v1/mcp/partner`, que é como a Edge `chat` chama. Se a normalização
// errar, o caminho direto vira `public` e a superfície inteira se abre.

Deno.test("path do worker e path direto do Supabase resolvem igual", async () => {
  const pares: Array<[string, string, string]> = [
    ["/", "/functions/v1/mcp", "raiz"],
    ["/partner", "/functions/v1/mcp/partner", "partner"],
    ["/customer", "/functions/v1/mcp/customer", "customer"],
    ["/manager", "/functions/v1/mcp/manager", "manager"],
  ];
  for (const [viaWorker, direto, esperado] of pares) {
    assertEquals(superficieDoPath(viaWorker), esperado, viaWorker);
    assertEquals(superficieDoPath(direto), esperado, direto);
    assertEquals(superficieDoPath(direto + "/"), esperado, direto + " com barra");
  }
});

Deno.test("sufixo desconhecido não vira superfície por nenhum dos caminhos", async () => {
  for (const p of ["/admin", "/functions/v1/mcp/admin", "/partner/extra", "/manageR"]) {
    assertEquals(superficieDoPath(p), null, p);
  }
});

// ── 10. O motivo, que a auditoria vai usar ──────────────────────────────────
//
// Descoberto por mutação: trocar "lixo" por "JWT" na classificação do sujeito
// não muda perfil, status nem escopo, porque nas superfícies sem chave o perfil
// vem do path e o escopo vem do agente. A distinção só existe no `motivo`.
//
// Isso é verdade hoje e é aceitável, mas precisa ficar preso: o `motivo` é o que
// responde "quantas credenciais inválidas apareceram" quando a auditoria de
// falha entrar. Sem esta asserção, a classificação pode degradar em silêncio e
// só o log fica errado, que é o tipo de defeito que ninguém percebe.

Deno.test("o motivo distingue anônimo, JWT e credencial recusada", async () => {
  const anonimo = await resolver({ nome: "x", path: "/", esperado: null as never });
  const comJwt = await resolver({ nome: "x", path: "/", authorization: `Bearer ${JWT_USUARIO}`, esperado: null as never });
  const lixo = await resolver({ nome: "x", path: "/", authorization: "Bearer nao-e-nada", esperado: null as never });

  assertEquals(anonimo.motivo, "anonimo");
  assertEquals(comJwt.motivo, "sujeito_jwt");
  // Lixo não é sujeito: ele não pode se passar por sessão no log.
  assertEquals(lixo.motivo, "anonimo");

  const recusadas = [];
  for (const [chave, esperado] of [
    [CHAVE_INEXISTENTE, "chave_invalid_key"],
    [CHAVE_REVOGADA, "chave_revoked"],
    [CHAVE_EXPIRADA, "chave_expired"],
  ] as const) {
    const r = await resolver({ nome: "x", path: "/partner", authorization: `Bearer ${chave}`, esperado: null as never });
    assertEquals(r.motivo, esperado);
    recusadas.push(r.status);
  }
  // Motivos diferentes no log, resposta idêntica para quem chama.
  assertEquals(recusadas, [401, 401, 401]);
});

Deno.test("chave no header errado deixa rastro próprio", async () => {
  const r = await resolver({
    nome: "x", path: "/manager", authorization: `Bearer ${CHAVE_PARCEIRO}`, esperado: null as never,
  });
  assertEquals(r.motivo, "chave_fora_da_superficie_manager");
});

// ── 11. A URL única ─────────────────────────────────────────────────────────
//
// Na raiz não há superfície declarada, e é a credencial que escolhe. Nos paths
// explícitos ela apenas confirma. Essa diferença é o desenho inteiro: no path
// declarado sobram duas fontes independentes, e é a independência que segura o
// dia em que uma delas estiver errada.

Deno.test("na raiz, a credencial escolhe o perfil", async () => {
  const casos: Array<[string | null, string | null, string]> = [
    [null, null, "public"],
    [`Bearer ${JWT_USUARIO}`, null, "customer"],
    [`Bearer ${CHAVE_PARCEIRO}`, null, "partner"],
    [`Bearer ${CHAVE_PLATAFORMA}`, null, "manager"],
  ];
  for (const [auth, x, esperado] of casos) {
    const r = await resolverPerfil({ path: "/", authorization: auth, xApiKey: x, verificar });
    assertEquals(r.perfil, esperado, `raiz com ${auth ?? "nada"}`);
    assertEquals(r.status, 200);
  }
});

Deno.test("`/public` é escolha explícita de ficar anônimo, e a chave não promove", async () => {
  // Quem pede `/public` está dizendo "quero a superfície anônima". Uma chave no
  // header não pode transformar isso em outra coisa: seria o path deixando de
  // significar algo, que é justamente o que não queremos.
  const r = await resolverPerfil({
    path: "/public", authorization: `Bearer ${CHAVE_PARCEIRO}`, xApiKey: null, verificar,
  });
  assertEquals(r.perfil, "public");
  assertEquals(r.status, 401);
});

Deno.test("na raiz, chave ruim recusa igual, sem cair para público", async () => {
  // Rebaixar em silêncio esconderia revogação: o parceiro veria as tools
  // públicas e acharia que a chave dele funciona.
  for (const chave of [CHAVE_REVOGADA, CHAVE_EXPIRADA, CHAVE_INEXISTENTE]) {
    const r = await resolverPerfil({
      path: "/", authorization: `Bearer ${chave}`, xApiKey: null, verificar,
    });
    assertEquals(r.status, 401, chave);
    assertEquals(r.perfil, "public");
  }
});

Deno.test("a raiz não afrouxa a trava de tipo de chave", async () => {
  // Aqui a credencial escolhe, então não há segunda fonte. O que sobra é a
  // regra: chave sem empresa é Manager, chave com empresa é parceiro, e nenhuma
  // das duas alcança a outra.
  const plataforma = await resolverPerfil({
    path: "/", authorization: `Bearer ${CHAVE_PLATAFORMA}`, xApiKey: null, verificar,
  });
  assertEquals(plataforma.perfil, "manager");
  assertEquals(plataforma.companyId, null);

  const parceiro = await resolverPerfil({
    path: "/", authorization: `Bearer ${CHAVE_PARCEIRO}`, xApiKey: null, verificar,
  });
  assertEquals(parceiro.perfil, "partner");
  assertEquals(parceiro.companyId, "empresa-1");
});

Deno.test("na raiz, o agente segue sendo só escopo, e nunca perfil", async () => {
  const r = await resolverPerfil({
    path: "/", authorization: null, xApiKey: CHAVE_PLATAFORMA, verificar,
  });
  // A chave da Movepark no header do AGENTE não abre o Manager: ela só carrega
  // escopo para o sujeito que estiver ali, e não há sujeito.
  assertEquals(r.perfil, "public");
  assertEquals(r.escopos, ["blog:write", "checkout:link"]);
});

// ── Superfície /operator (assistente do operador) ───────────────────────────
// Duas credenciais obrigatórias: o token `mpo_` (o operador naquela empresa) e a
// chave da Movepark com `operator:assist` (o agente). O caso que interessa é a
// combinação quase certa: token sem chave, chave sem escopo, chave de empresa,
// token em outra superfície.

const TOKEN_OPERADOR = "mpo_token_valido_abcdefghijk";
const TOKEN_VENCIDO = "mpo_token_vencido_abcdefghij";
const CHAVE_AGENTE = "mp_live_agenteop_abcdefghijk";

const verificarComAgente: Verificacao = (chave) =>
  chave === CHAVE_AGENTE
    ? Promise.resolve({ ok: true, api_key_id: "k-agente", company_id: null, scopes: ["operator:assist"], environment: "live" })
    : verificar(chave);

const verificarAssistente = (token: string) =>
  Promise.resolve(
    token === TOKEN_OPERADOR
      ? { ok: true, profile_id: "u-op", company_id: "empresa-1", role: "operator", scopes: ["bookings:checkin", "bookings:read"] }
      : { ok: false, reason: "token_invalido" },
  );

function resolverOperador(authorization: string | null, xApiKey: string | null, path = "/operator") {
  return resolverPerfil({ path, authorization, xApiKey, verificar: verificarComAgente, verificarAssistente });
}

Deno.test("/operator: token do assistente + chave do agente abre o perfil operator", async () => {
  const r = await resolverOperador(`Bearer ${TOKEN_OPERADOR}`, CHAVE_AGENTE);
  assertEquals(r.status, 200);
  assertEquals(r.perfil, "operator");
  assertEquals(r.companyId, "empresa-1");
  assertEquals(r.actingUserId, "u-op");
  assertEquals(r.apiKeyId, "k-agente");
  // Escopo do papel mais o do agente; nada da chave além do operator:assist.
  assertEquals(r.escopos, ["bookings:checkin", "bookings:read", "operator:assist"]);
});

Deno.test("/operator: cada credencial sozinha recusa", async () => {
  const casos: Array<[string | null, string | null, string]> = [
    [`Bearer ${TOKEN_OPERADOR}`, null, "agente_ausente"],
    [null, CHAVE_AGENTE, "credencial_ausente"],
    [`Bearer ${JWT_USUARIO}`, CHAVE_AGENTE, "credencial_ausente"],
    [`Bearer ${TOKEN_OPERADOR}`, CHAVE_PLATAFORMA, "agente_sem_operator_assist"],
    [`Bearer ${TOKEN_OPERADOR}`, CHAVE_PARCEIRO, "agente_sem_operator_assist"],
    [`Bearer ${TOKEN_OPERADOR}`, CHAVE_REVOGADA, "agente_sem_operator_assist"],
    [`Bearer ${TOKEN_VENCIDO}`, CHAVE_AGENTE, "assistente_token_invalido"],
  ];
  for (const [auth, x, motivo] of casos) {
    const r = await resolverOperador(auth, x);
    assertEquals([r.status, r.perfil, r.motivo], [401, "public", motivo], `${auth} + ${x}`);
    assertEquals(r.escopos, []);
    assertEquals(r.companyId, null);
  }
});

Deno.test("/operator: chave de parceiro no Authorization não abre a superfície", async () => {
  const r = await resolverOperador(`Bearer ${CHAVE_PARCEIRO}`, null);
  assertEquals([r.status, r.perfil], [401, "public"]);
});

Deno.test("token do assistente fora do /operator recusa, inclusive na raiz", async () => {
  for (const path of ["/", "/public", "/partner", "/customer", "/manager"]) {
    const r = await resolverOperador(`Bearer ${TOKEN_OPERADOR}`, CHAVE_AGENTE, path);
    assertEquals([r.status, r.perfil], [401, "public"], path);
  }
});

Deno.test("/operator sem verificador injetado recusa tudo", async () => {
  const r = await resolverPerfil({
    path: "/operator",
    authorization: `Bearer ${TOKEN_OPERADOR}`,
    xApiKey: CHAVE_AGENTE,
    verificar: verificarComAgente,
  });
  assertEquals([r.status, r.motivo], [401, "assistente_sem_verificador"]);
});

Deno.test("o token do assistente nunca chega ao api_key_verify", async () => {
  consultasAoBanco = [];
  await resolverOperador(`Bearer ${TOKEN_OPERADOR}`, CHAVE_AGENTE);
  assertEquals(consultasAoBanco.includes(TOKEN_OPERADOR), false);
});

Deno.test("superfície /operator é reconhecida pelos dois caminhos", () => {
  assertEquals(superficieDoPath("/operator"), "operator");
  assertEquals(superficieDoPath("/functions/v1/mcp/operator"), "operator");
  assertEquals(superficieDoPath("/operatorX"), null);
});

// ── Superfície /marketing (assistente da Automação) ─────────────────────────
// Mesmo desenho do /operator: token `mpm_` (o admin naquela conversa) + chave da Movepark com
// `marketing:assist` (o agente). Escopo fixo de leitura e gravação, nunca o de disparo.

const TOKEN_MKT = "mpm_token_valido_abcdefghijk";
const TOKEN_MKT_VENCIDO = "mpm_token_vencido_abcdefghij";
const CHAVE_AGENTE_MKT = "mp_live_agentemkt_abcdefghij";

const verificarComAgenteMkt: Verificacao = (chave) =>
  chave === CHAVE_AGENTE_MKT
    ? Promise.resolve({ ok: true, api_key_id: "k-agente-mkt", company_id: null, scopes: ["marketing:assist"], environment: "live" })
    : verificarComAgente(chave);

const verificarAssistenteMarketing = (token: string) =>
  Promise.resolve(
    token === TOKEN_MKT
      ? { ok: true, profile_id: "u-adm", conversa_id: "conv-1", email: "adm@fera.ag", user_name: "Adm" }
      : { ok: false, reason: "token_invalido" },
  );

function resolverMarketing(authorization: string | null, xApiKey: string | null, path = "/marketing") {
  return resolverPerfil({
    path, authorization, xApiKey, verificar: verificarComAgenteMkt, verificarAssistente, verificarAssistenteMarketing,
  });
}

Deno.test("/marketing: token do assistente + chave do agente abre o perfil marketing", async () => {
  const r = await resolverMarketing(`Bearer ${TOKEN_MKT}`, CHAVE_AGENTE_MKT);
  assertEquals(r.status, 200);
  assertEquals(r.perfil, "marketing");
  assertEquals(r.actingUserId, "u-adm");
  assertEquals(r.conversaId, "conv-1");
  assertEquals(r.actingLabel, "adm@fera.ag (assistente)");
  assertEquals(r.apiKeyId, "k-agente-mkt");
  assertEquals(r.companyId, null);
  // Nunca o escopo de disparo.
  assertEquals(r.escopos, ["marketing:assist", "marketing:read", "marketing:write"]);
});

Deno.test("/marketing: cada credencial sozinha recusa", async () => {
  const casos: Array<[string | null, string | null, string]> = [
    [`Bearer ${TOKEN_MKT}`, null, "agente_ausente"],
    [null, CHAVE_AGENTE_MKT, "credencial_ausente"],
    [`Bearer ${JWT_USUARIO}`, CHAVE_AGENTE_MKT, "credencial_ausente"],
    [`Bearer ${TOKEN_MKT}`, CHAVE_PLATAFORMA, "agente_sem_marketing_assist"],
    [`Bearer ${TOKEN_MKT}`, CHAVE_AGENTE, "agente_sem_marketing_assist"],
    [`Bearer ${TOKEN_MKT}`, CHAVE_PARCEIRO, "agente_sem_marketing_assist"],
    [`Bearer ${TOKEN_MKT_VENCIDO}`, CHAVE_AGENTE_MKT, "assistente_marketing_token_invalido"],
    [`Bearer ${TOKEN_OPERADOR}`, CHAVE_AGENTE_MKT, "assistente_fora_da_superficie_marketing"],
  ];
  for (const [auth, x, motivo] of casos) {
    const r = await resolverMarketing(auth, x);
    assertEquals([r.status, r.perfil, r.motivo], [401, "public", motivo], `${auth} + ${x}`);
    assertEquals(r.escopos, []);
    assertEquals(r.actingUserId, null);
  }
});

Deno.test("token do assistente de marketing fora do /marketing recusa, inclusive na raiz", async () => {
  for (const path of ["/", "/public", "/partner", "/customer", "/manager", "/operator"]) {
    const r = await resolverMarketing(`Bearer ${TOKEN_MKT}`, CHAVE_AGENTE_MKT, path);
    assertEquals([r.status, r.perfil], [401, "public"], path);
  }
});

Deno.test("/marketing sem verificador injetado recusa tudo", async () => {
  const r = await resolverPerfil({
    path: "/marketing",
    authorization: `Bearer ${TOKEN_MKT}`,
    xApiKey: CHAVE_AGENTE_MKT,
    verificar: verificarComAgenteMkt,
  });
  assertEquals([r.status, r.motivo], [401, "assistente_marketing_sem_verificador"]);
});

Deno.test("o token do assistente de marketing nunca chega ao api_key_verify", async () => {
  consultasAoBanco = [];
  await resolverMarketing(`Bearer ${TOKEN_MKT}`, CHAVE_AGENTE_MKT);
  assertEquals(consultasAoBanco.includes(TOKEN_MKT), false);
});

Deno.test("superficieDoPath reconhece /marketing nos dois caminhos", () => {
  assertEquals(superficieDoPath("/marketing"), "marketing");
  assertEquals(superficieDoPath("/functions/v1/mcp/marketing"), "marketing");
});

// ── Superfície /team (copiloto da equipe nas Conversas) ─────────────────────
// Mesmo desenho: token `mpt_` (o admin naquela conversa de cliente) + chave da Movepark com
// `team:assist` (o agente). Escopo fixo: tudo que mexe com cliente ou reserva vira proposta.

const TOKEN_EQUIPE = "mpt_token_valido_abcdefghijk";
const TOKEN_EQUIPE_VENCIDO = "mpt_token_vencido_abcdefghij";
const CHAVE_AGENTE_EQUIPE = "mp_live_agenteequipe_abcdefg";

const verificarComAgenteEquipe: Verificacao = (chave) =>
  chave === CHAVE_AGENTE_EQUIPE
    ? Promise.resolve({ ok: true, api_key_id: "k-agente-equipe", company_id: null, scopes: ["team:assist"], environment: "live" })
    : verificarComAgenteMkt(chave);

const verificarAssistenteEquipe = (token: string) =>
  Promise.resolve(
    token === TOKEN_EQUIPE
      ? { ok: true, profile_id: "u-adm", thread_id: "movepark-hub:whatsapp:x:5511", booking_codes: ["MP-ABC123"], email: "adm@fera.ag", user_name: "Kallef" }
      : { ok: false, reason: "token_invalido" },
  );

function resolverEquipe(authorization: string | null, xApiKey: string | null, path = "/team") {
  return resolverPerfil({
    path, authorization, xApiKey, verificar: verificarComAgenteEquipe, verificarAssistente,
    verificarAssistenteMarketing, verificarAssistenteEquipe,
  });
}

Deno.test("/team: token do copiloto + chave do agente abre o perfil team", async () => {
  const r = await resolverEquipe(`Bearer ${TOKEN_EQUIPE}`, CHAVE_AGENTE_EQUIPE);
  assertEquals(r.status, 200);
  assertEquals(r.perfil, "team");
  assertEquals(r.actingUserId, "u-adm");
  assertEquals(r.conversaId, "movepark-hub:whatsapp:x:5511");
  assertEquals(r.bookingCodes, ["MP-ABC123"]);
  assertEquals(r.actingLabel, "Kallef");
  assertEquals(r.companyId, null);
  assertEquals(r.escopos, ["team:assist"]);
});

Deno.test("/team: cada credencial sozinha recusa", async () => {
  const casos: Array<[string | null, string | null, string]> = [
    [`Bearer ${TOKEN_EQUIPE}`, null, "agente_ausente"],
    [null, CHAVE_AGENTE_EQUIPE, "credencial_ausente"],
    [`Bearer ${JWT_USUARIO}`, CHAVE_AGENTE_EQUIPE, "credencial_ausente"],
    [`Bearer ${TOKEN_EQUIPE}`, CHAVE_AGENTE_MKT, "agente_sem_team_assist"],
    [`Bearer ${TOKEN_EQUIPE}`, CHAVE_PLATAFORMA, "agente_sem_team_assist"],
    [`Bearer ${TOKEN_EQUIPE}`, CHAVE_PARCEIRO, "agente_sem_team_assist"],
    [`Bearer ${TOKEN_EQUIPE_VENCIDO}`, CHAVE_AGENTE_EQUIPE, "assistente_equipe_token_invalido"],
    [`Bearer ${TOKEN_MKT}`, CHAVE_AGENTE_EQUIPE, "assistente_marketing_fora_da_superficie_team"],
    [`Bearer ${TOKEN_OPERADOR}`, CHAVE_AGENTE_EQUIPE, "assistente_fora_da_superficie_team"],
  ];
  for (const [auth, x, motivo] of casos) {
    const r = await resolverEquipe(auth, x);
    assertEquals([r.status, r.perfil, r.motivo], [401, "public", motivo], `${auth} + ${x}`);
    assertEquals(r.escopos, []);
    assertEquals(r.actingUserId, null);
  }
});

Deno.test("token do copiloto fora do /team recusa, inclusive na raiz", async () => {
  for (const path of ["/", "/public", "/partner", "/customer", "/manager", "/operator", "/marketing"]) {
    const r = await resolverEquipe(`Bearer ${TOKEN_EQUIPE}`, CHAVE_AGENTE_EQUIPE, path);
    assertEquals([r.status, r.perfil], [401, "public"], path);
  }
});

Deno.test("/team sem verificador injetado recusa tudo", async () => {
  const r = await resolverPerfil({
    path: "/team",
    authorization: `Bearer ${TOKEN_EQUIPE}`,
    xApiKey: CHAVE_AGENTE_EQUIPE,
    verificar: verificarComAgenteEquipe,
  });
  assertEquals([r.status, r.motivo], [401, "assistente_equipe_sem_verificador"]);
});

Deno.test("o token do copiloto nunca chega ao api_key_verify", async () => {
  consultasAoBanco = [];
  await resolverEquipe(`Bearer ${TOKEN_EQUIPE}`, CHAVE_AGENTE_EQUIPE);
  assertEquals(consultasAoBanco.includes(TOKEN_EQUIPE), false);
});

Deno.test("superficieDoPath reconhece /team nos dois caminhos", () => {
  assertEquals(superficieDoPath("/team"), "team");
  assertEquals(superficieDoPath("/functions/v1/mcp/team"), "team");
});
