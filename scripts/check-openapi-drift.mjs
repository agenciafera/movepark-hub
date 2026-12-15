// Drift guard (ADR-003, doc-as-you-build): garante que toda rota servida pelo
// gateway (supabase/functions/api/router.ts) tem um path correspondente no
// contrato OpenAPI (public/openapi.yaml). Sem dependências externas.
//
// Uso: node scripts/check-openapi-drift.mjs  (npm: bun run lint:openapi)

import { existsSync, readFileSync } from "node:fs";
import { load as yamlLoad } from "js-yaml";
import { cardForUrl, sha256File } from "./gen-card-hashes.mjs";

const router = readFileSync("supabase/functions/api/router.ts", "utf8");
const openapi = readFileSync("public/openapi.yaml", "utf8");

// O contrato precisa PARSEAR, não só casar por string: chave duplicada e escalar com ": "
// sem aspas passavam batido no regex e quebravam o /docs (que renderiza a partir daqui).
let openapiDoc;
try {
  openapiDoc = yamlLoad(openapi);
} catch (err) {
  console.error("❌ public/openapi.yaml não é YAML válido:");
  console.error("   " + (err.reason ?? err.message));
  if (err.mark) console.error(`   linha ${err.mark.line + 1}, coluna ${err.mark.column + 1}`);
  console.error("\nADR-003: o contrato publicado em api.movepark.co precisa parsear.");
  process.exit(1);
}

const HTTP_VERBS = ["get", "post", "put", "patch", "delete"];

const asOp = (metodo, caminho) =>
  `${metodo.toLowerCase()} ${caminho.replace(/:([A-Za-z_]+)/g, "{$1}")}`;

// rotas públicas: def("GET", "/v1/locations/:id", ...) → "get /v1/locations/{id}"
const routeOps = new Set(
  [...router.matchAll(/\bdef\(\s*"([A-Z]+)",\s*"([^"]+)"/g)].map((m) => asOp(m[1], m[2])),
);

/**
 * Rotas internas da Movepark: `internalRoute("POST", "/v1/blog/posts", ...)`.
 *
 * Elas NÃO entram no OpenAPI, por decisão de produto: ação de Manager não se
 * documenta em superfície pública. A asserção aqui é invertida, e é isso que faz
 * o guard proteger o sigilo em vez de só abrir uma exceção: se alguém publicar
 * uma delas no contrato, o CI reprova.
 */
const internalOps = new Set(
  [...router.matchAll(/\binternalRoute\(\s*"([A-Z]+)",\s*"([^"]+)"/g)].map((m) =>
    asOp(m[1], m[2]),
  ),
);

// operações do OpenAPI, já estruturadas
const openapiOps = new Set(
  Object.entries(openapiDoc?.paths ?? {}).flatMap(([p, item]) =>
    Object.keys(item ?? {})
      .filter((k) => HTTP_VERBS.includes(k))
      .map((verb) => `${verb} ${p}`),
  ),
);

const undocumented = [...routeOps].filter((op) => !openapiOps.has(op));
const unserved = [...openapiOps].filter((op) => !routeOps.has(op) && !internalOps.has(op));
const vazadas = [...internalOps].filter((op) => openapiOps.has(op));

if (vazadas.length) {
  console.error("❌ Rota INTERNA documentada no OpenAPI (public/openapi.yaml):");
  for (const op of vazadas) console.error(`   ${op}`);
  console.error(
    "\nAção de Manager não vai para superfície pública. Tire do contrato ou,\n" +
      "se a rota deixou de ser interna, troque internalRoute() por def().",
  );
  process.exit(1);
}

if (undocumented.length || unserved.length) {
  if (undocumented.length) {
    console.error("❌ Rotas do gateway sem operação no OpenAPI (public/openapi.yaml):");
    for (const op of undocumented) console.error("   - " + op);
  }
  if (unserved.length) {
    console.error("❌ Operações no OpenAPI que o gateway não serve (doc fantasma):");
    for (const op of unserved) console.error("   - " + op);
  }
  console.error("\nADR-003: documente o endpoint no OpenAPI na mesma entrega.");
  process.exit(1);
}

console.log(`✓ OpenAPI em sincronia com o gateway (${routeOps.size} operações).`);

// ── MCP: tools.ts (PUBLIC_TOOLS/PARTNER_TOOLS) ↔ server-card.json/partner-card.json ──
const toolsSrc = readFileSync("supabase/functions/mcp/tools.ts", "utf8");
const sharedSrc = readFileSync("supabase/functions/_shared/assistant-tools.ts", "utf8");
const agentSrc = readFileSync("supabase/functions/chat/agent.logic.ts", "utf8");
const customerSrc = readFileSync("supabase/functions/mcp/customer.logic.ts", "utf8");
// Tools próprias do assistente do operador (superfície interna /operator, sem card).
const operatorSrc = readFileSync("supabase/functions/mcp/operator.logic.ts", "utf8");
const marketingSrc = readFileSync("supabase/functions/_shared/marketing/tools.ts", "utf8");
// Copiloto da equipe (superfície interna /team, sem card).
const teamSrc = readFileSync("supabase/functions/mcp/team.logic.ts", "utf8");

const literalNames = (s) => [...s.matchAll(/name:\s*"([a-z_]+)"/g)].map((m) => m[1]);

// Tools de leitura do registro canônico compartilhado (MCP público + chat).
const SHARED_READ = literalNames(sharedSrc);
if (SHARED_READ.length === 0) {
  console.error("❌ Nenhuma tool encontrada em _shared/assistant-tools.ts (READ_TOOLS).");
  process.exit(1);
}
// Tools do consumidor autenticado (customer.logic.ts): login (AUTH) + reserva (TXN).
// Fatiar por bloco para separar os dois conjuntos de literais no mesmo arquivo.
const authBody = arrayBody(customerSrc, "CUSTOMER_AUTH_TOOLS");
const txnBody = arrayBody(customerSrc, "CUSTOMER_TXN_TOOLS");
const CUSTOMER_AUTH = literalNames(authBody);
const CUSTOMER_TXN = literalNames(txnBody);
const OPERATOR_ASSIST = literalNames(arrayBody(operatorSrc, "OPERATOR_ASSIST_TOOLS"));
// Automação de marketing: espalhada no MANAGER_TOOLS, interna, sem card (marketing-mcp.md).
const MARKETING = literalNames(arrayBody(marketingSrc, "MARKETING_TOOLS"));
const TEAM_ASSIST = literalNames(arrayBody(teamSrc, "TEAM_ASSIST_TOOLS"));

// Um registro pode ser DERIVADO (spread de outro array) em vez de literal. Sem resolver isso as
// tools derivadas somem do check em silêncio, que foi o que aconteceu ao fatorar. Casa a derivação,
// não a menção: um `import { READ_TOOLS }` não pode contar como uso.
const DERIVES_READ = /\.\.\.READ_TOOLS\b|READ_TOOLS\.map\(/;
const DERIVES_AUTH = /\.\.\.CUSTOMER_AUTH_TOOLS\b/;
const DERIVES_TXN = /\.\.\.CUSTOMER_TXN_TOOLS\b/;
// O registro do /operator reaproveita leituras de parceiro por filtro (essas estão, com razão, no
// card do parceiro) e espalha as próprias do assistente. Só as próprias contam como internas.
const DERIVES_OPERATOR = /\.\.\.OPERATOR_ASSIST_TOOLS\b/;
const DERIVES_MARKETING = /\.\.\.MARKETING_TOOLS\b/;
const DERIVES_TEAM = /\.\.\.TEAM_ASSIST_TOOLS\b/;
const toolNames = (s) => [
  ...literalNames(s),
  ...(DERIVES_READ.test(s) ? SHARED_READ : []),
  ...(DERIVES_AUTH.test(s) ? CUSTOMER_AUTH : []),
  ...(DERIVES_TXN.test(s) ? CUSTOMER_TXN : []),
  ...(DERIVES_OPERATOR.test(s) ? OPERATOR_ASSIST : []),
  ...(DERIVES_MARKETING.test(s) ? MARKETING : []),
  ...(DERIVES_TEAM.test(s) ? TEAM_ASSIST : []),
];

/** Corpo de um `export const NOME: ... = [ ... ];` (para não varrer o arquivo inteiro). */
function arrayBody(src, name) {
  const decl = new RegExp(`export const ${name}\\b[^=]*=`);
  const m = decl.exec(src);
  if (!m) return "";
  // A partir do "=", senão o "[]" da anotação de tipo (ToolDecl[]) casa primeiro.
  const open = src.indexOf("[", m.index + m[0].length);
  if (open < 0) return "";
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "[") depth++;
    else if (src[i] === "]" && --depth === 0) return src.slice(open, i + 1);
  }
  return src.slice(open);
}
const cardNames = (path) =>
  new Set((JSON.parse(readFileSync(path, "utf8")).tools ?? []).map((t) => t.name));

// Cada registro `export const X_TOOLS` tem um card. Fatiar por bloco (e não por
// indexOf de um literal) para que um registro novo não seja atribuído em silêncio
// ao grupo vizinho. Registro sem card mapeado é erro: card novo tem que ser declarado.
const CARD_BY_REGISTRY = {
  PUBLIC_TOOLS: { label: "consumidor", card: "public/.well-known/mcp/server-card.json" },
  PARTNER_TOOLS: { label: "parceiro", card: "public/.well-known/mcp/partner-card.json" },
  CUSTOMER_TOOLS: { label: "consumidor autenticado", card: "public/.well-known/mcp/customer-card.json" },
  // Superfície interna: `card: null` significa "não tem card, e não pode ter".
  // A asserção inverte, logo abaixo: se um nome daqui aparecer em QUALQUER card,
  // o build cai. É o mesmo remédio do `internalRoute()` no OpenAPI.
  MANAGER_TOOLS: { label: "manager", card: null },
  // Assistente do operador (Mia para operadores): superfície interna, sem card.
  OPERATOR_TOOLS: { label: "operador", card: null },
  // Assistente da Automação (agente movepark-marketing): superfície interna, sem card.
  MARKETING_ASSIST_TOOLS: { label: "assistente de marketing", card: null },
  // Copiloto da equipe na caixa de Conversas (agente movepark-equipe): superfície interna, sem card.
  TEAM_TOOLS: { label: "copiloto da equipe", card: null },
};

const marks = [...toolsSrc.matchAll(/export const ([A-Z][A-Z0-9_]*_TOOLS)\s*:/g)].map((m) => ({
  name: m[1],
  start: m.index,
}));

const unmapped = marks.filter((mk) => !CARD_BY_REGISTRY[mk.name]);
if (unmapped.length) {
  console.error("❌ Registro de tools sem card mapeado em check-openapi-drift.mjs:");
  for (const mk of unmapped) console.error("   - " + mk.name);
  console.error("\nADR-003: declare o card do registro novo (e em gen-card-hashes.mjs).");
  process.exit(1);
}

const fatias = marks.map((mk, i) => ({
  ...CARD_BY_REGISTRY[mk.name],
  tools: toolNames(toolsSrc.slice(mk.start, i + 1 < marks.length ? marks[i + 1].start : undefined)),
}));

// Superfície interna: nenhum nome dela pode estar em card nenhum. A checagem é
// contra TODOS os cards, não só o "dela", porque o vazamento perigoso é o nome
// aparecer no card do consumidor ou do parceiro por copiar e colar.
const TODOS_OS_CARDS = Object.values(CARD_BY_REGISTRY)
  .map((c) => c.card)
  .filter(Boolean);
for (const { label, card, tools } of fatias.filter((f) => f.card === null)) {
  const vazadas = tools.filter((t) => TODOS_OS_CARDS.some((c) => cardNames(c).has(t)));
  if (vazadas.length) {
    console.error(`❌ Tool interna do MCP (${label}) anunciada em card público:`);
    for (const t of vazadas) console.error("   - " + t);
    console.error("\nAção de Manager não vai para card. Tire do card, não daqui.");
    process.exit(1);
  }
}

const checks = fatias
  .filter((f) => f.card !== null)
  .map(({ label, card, tools }) => ({ label, tools, card: cardNames(card) }));

let mcpDrift = false;
for (const { label, tools, card } of checks) {
  const exposed = new Set(tools);
  const absent = [...exposed].filter((t) => !card.has(t));
  // Direção inversa: card anunciando tool que a superfície não expõe. Sem isto um
  // registro esvaziado passa em silêncio, porque não sobra nada para comparar.
  const extra = [...card].filter((t) => !exposed.has(t));
  if (absent.length) {
    mcpDrift = true;
    console.error(`❌ Tools do MCP (${label}) sem entrada no card:`);
    for (const t of absent) console.error("   - " + t);
  }
  if (extra.length) {
    mcpDrift = true;
    console.error(`❌ Card do MCP (${label}) anuncia tool que a superfície não expõe:`);
    for (const t of extra) console.error("   - " + t);
  }
}
if (mcpDrift) {
  console.error("\nADR-003: documente a tool no server-card/partner-card na mesma entrega.");
  process.exit(1);
}

const total = checks.reduce((n, c) => n + new Set(c.tools).size, 0);
const internas = fatias.filter((f) => f.card === null).reduce((n, f) => n + new Set(f.tools).size, 0);
console.log(
  `✓ MCP em sincronia (tools.ts ↔ cards): ${total} tools, e ${internas} internas fora de todo card.`,
);

// ── Assistente web (chat) ↔ registro compartilhado ───────────────────────────
// O chat é a terceira superfície que expõe as tools de leitura. Antes ele tinha
// catálogo próprio e divergiu (current_datetime, category, colunas de destino).
const chatTools = toolNames(arrayBody(agentSrc, "TOOLS"));
const chatMissing = SHARED_READ.filter((t) => !chatTools.includes(t));
if (chatMissing.length) {
  console.error("❌ Tools de leitura ausentes no catálogo do chat (chat/agent.logic.ts):");
  for (const t of chatMissing) console.error("   - " + t);
  console.error("\nO chat deve espalhar READ_TOOLS, não redeclarar tool de leitura.");
  process.exit(1);
}
// As transacionais do chat executam PELO MCP /customer, então todo nome transacional que o chat
// declara tem que existir em CUSTOMER_TXN_TOOLS (senão o bot chama uma tool que o MCP não serve).
const chatTxn = chatTools.filter((t) => !SHARED_READ.includes(t));
const chatTxnOrphan = chatTxn.filter((t) => !CUSTOMER_TXN.includes(t));
if (chatTxnOrphan.length) {
  console.error("❌ Tools transacionais do chat que o MCP /customer não tem (chat/agent.logic.ts):");
  for (const t of chatTxnOrphan) console.error("   - " + t);
  console.error("\nO chat executa transacionais pelo MCP; declare a tool em customer.logic.ts.");
  process.exit(1);
}
console.log(
  `✓ Chat em sincronia com o registro compartilhado (${SHARED_READ.length} leitura + ${chatTxn.length} transacional via MCP).`,
);

// ── Escopo órfão (catálogo api_scope ↔ implementação) ────────────────────────
// Espelha `api_scope where assignable_to_api_key = true`. Doc-as-you-build (ADR-003): escopo
// atribuível novo ⇒ entra aqui + ganha rota no gateway OU tool MCP. Os escopos só-internos
// (team:*, finance:*, payouts:*, api-keys:write, webhooks:write) NÃO entram aqui nem podem
// aparecer em router/tools.
const ASSIGNABLE_SCOPES = new Set([
  "addons:read", "addons:write", "availability:read", "bookings:cancel", "bookings:checkin",
  "bookings:read", "bookings:write", "coupons:read", "coupons:write", "discounts:read",
  "discounts:write", "faq:read", "locations:read", "locations:write", "occupancy:read",
  "parking-types:read", "parking-types:write", "pricing:read", "pricing:write", "reviews:read",
  "reviews:write", "wps:write", "checkout:link", "blog:read", "blog:write", "wl:read", "identity:assert",
  "operator:assist", "marketing:read", "marketing:write", "marketing:dispatch", "marketing:assist", "marketing:optout",
  "inbox:resume", "inbox:notes", "team:assist",
  "dashboard:read",
  "price-research:read", "price-research:write",
  "bookings:resend",
]);

// `def(` e `internalRoute(`: escopo de rota interna também conta como usado, senão
// `blog:write` apareceria como órfão só por não estar no contrato público.
const routerScopes = [
  ...router.matchAll(/\b(?:def|internalRoute)\(\s*"[A-Z]+",\s*"[^"]+",\s*\[[^\]]*\],\s*"([^"]+)"/g),
].map((m) => m[1]);
// Escopos declarados em tools.ts E em customer.logic.ts (onde vivem `checkout:link` e `identity:assert`).
const toolScopes = [toolsSrc, customerSrc, operatorSrc, marketingSrc, teamSrc].flatMap((src) =>
  [...src.matchAll(/scope:\s*"([^"]+)"/g)].map((m) => m[1]),
);
const usedScopes = new Set([...routerScopes, ...toolScopes]);

const orphanScopes = [...ASSIGNABLE_SCOPES].filter((s) => !usedScopes.has(s));
const unknownScopes = [...usedScopes].filter((s) => !ASSIGNABLE_SCOPES.has(s));

if (orphanScopes.length || unknownScopes.length) {
  if (orphanScopes.length) {
    console.error("❌ Escopos atribuíveis sem nenhuma rota/tool (escopo órfão):");
    for (const s of orphanScopes) console.error("   - " + s);
  }
  if (unknownScopes.length) {
    console.error("❌ Escopos usados em router/tools fora do catálogo atribuível (typo ou escopo interno vazando):");
    for (const s of unknownScopes) console.error("   - " + s);
  }
  console.error("\nADR-003: todo escopo assignable tem ≥1 endpoint/tool; escopo interno nunca é roteado.");
  process.exit(1);
}
console.log(`✓ Escopos em sincronia (catálogo ↔ rota/tool): ${ASSIGNABLE_SCOPES.size} atribuíveis.`);

// ── Frescor do sha256 dos cards (agent-skills/index.json) ────────────────────
const skillsIndex = JSON.parse(readFileSync("public/.well-known/agent-skills/index.json", "utf8"));
const referenced = (skillsIndex.skills ?? [])
  .map((s) => ({ name: s.name, card: cardForUrl(s.url ?? ""), have: s.sha256 }))
  .filter((s) => s.card);

const missingCards = referenced.filter((s) => !existsSync(s.card));
if (missingCards.length) {
  console.error("❌ agent-skills/index.json referencia card que não existe:");
  for (const s of missingCards) console.error(`   - ${s.name} → ${s.card}`);
  process.exit(1);
}

const staleHashes = referenced.filter((s) => s.have !== sha256File(s.card));

if (staleHashes.length) {
  console.error("❌ sha256 desatualizado em agent-skills/index.json:");
  for (const s of staleHashes) console.error(`   - ${s.name} (rode: bun run gen:cards)`);
  process.exit(1);
}
console.log("✓ sha256 dos cards em sincronia (agent-skills/index.json).");
