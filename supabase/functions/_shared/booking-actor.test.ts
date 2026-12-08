import { assertEquals } from "jsr:@std/assert";
import { actorSeesMoney, decideActor, PAPEL_NAO_PERMITE, resolveBookingActor, SEM_PERMISSAO } from "./booking-actor.ts";

const base = { isOwner: false, isHubAdmin: false, isMember: false, hasScope: false };

Deno.test("decideActor: o dono segue os gates de cliente, mesmo sendo da equipe", () => {
  assertEquals(decideActor({ ...base, isOwner: true, isMember: true, hasScope: true }), { kind: "owner" });
});

Deno.test("decideActor: hub_admin é equipe de qualquer empresa", () => {
  assertEquals(decideActor({ ...base, isHubAdmin: true }), { kind: "staff", hubAdmin: true });
});

Deno.test("decideActor: membro com o escopo é equipe", () => {
  assertEquals(decideActor({ ...base, isMember: true, hasScope: true }), { kind: "staff", hubAdmin: false });
});

Deno.test("decideActor: membro sem o escopo (o Financeiro cancelando) é barrado", () => {
  assertEquals(decideActor({ ...base, isMember: true, hasScope: false }), {
    kind: "denied",
    status: 403,
    error: PAPEL_NAO_PERMITE,
  });
});

Deno.test("decideActor: quem não é da empresa é barrado", () => {
  assertEquals(decideActor(base), { kind: "denied", status: 403, error: SEM_PERMISSAO });
});

/** Client falso: responde por tabela e por RPC, e guarda o escopo pedido. */
function fakeClients(o: { role?: string; member?: boolean; scopes?: string[] }) {
  const pedidos: string[] = [];
  const query = (row: unknown) => {
    const q = {
      select: () => q,
      eq: () => q,
      maybeSingle: () => Promise.resolve({ data: row }),
    };
    return q;
  };
  const admin = {
    from: (t: string) =>
      t === "profiles" ? query(o.role ? { role: o.role } : null) : query(o.member ? { company_id: "c1" } : null),
  };
  const userClient = {
    rpc: (_fn: string, args: { p_scope: string }) => {
      pedidos.push(args.p_scope);
      return Promise.resolve({ data: (o.scopes ?? []).includes(args.p_scope) });
    },
  };
  return { admin, userClient, pedidos };
}

Deno.test("resolveBookingActor: confere o escopo pedido com o JWT de quem chama", async () => {
  const c = fakeClients({ role: "company_operator", member: true, scopes: ["bookings:read", "finance:read"] });
  const actor = await resolveBookingActor({
    admin: c.admin,
    userClient: c.userClient,
    userId: "u1",
    ownerId: "dono",
    companyId: "c1",
    scope: "bookings:cancel",
  });
  assertEquals(actor.kind, "denied");
  assertEquals(c.pedidos, ["bookings:cancel"]);
});

Deno.test("resolveBookingActor: dono não consulta papel nem escopo", async () => {
  const c = fakeClients({});
  const actor = await resolveBookingActor({
    admin: c.admin,
    userClient: c.userClient,
    userId: "dono",
    ownerId: "dono",
    companyId: "c1",
    scope: "bookings:write",
  });
  assertEquals(actor, { kind: "owner" });
  assertEquals(c.pedidos, []);
});

Deno.test("actorSeesMoney: só dono, hub_admin ou finance:read", async () => {
  const balcao = fakeClients({ scopes: ["bookings:write"] });
  const financeiro = fakeClients({ scopes: ["finance:read"] });
  const staff = { kind: "staff", hubAdmin: false } as const;
  assertEquals(await actorSeesMoney({ actor: staff, userClient: balcao.userClient, companyId: "c1" }), false);
  assertEquals(await actorSeesMoney({ actor: staff, userClient: financeiro.userClient, companyId: "c1" }), true);
  assertEquals(
    await actorSeesMoney({ actor: { kind: "staff", hubAdmin: true }, userClient: balcao.userClient, companyId: "c1" }),
    true,
  );
  assertEquals(await actorSeesMoney({ actor: { kind: "owner" }, userClient: balcao.userClient, companyId: "c1" }), true);
});

// 08/12/2026: reserva comprada logada por e-mail, com o WhatsApp verificado de outra conta no contato.
import { digitosDoTelefone, formatosDoTelefone, telefoneVerificadoBate } from "./booking-actor.ts";

Deno.test("telefone verificado da conta bate com o snapshot em qualquer formato", () => {
  const conta = { phone: "5515991680394", phone_confirmed_at: "2026-12-08T17:59:56Z" };
  for (const t of ["+5515991680394", "5515991680394", "15991680394", "(15) 99168-0394"]) {
    assertEquals(telefoneVerificadoBate(conta, t), true, t);
  }
});

Deno.test("telefone sem verificação não dá posse da reserva", () => {
  assertEquals(telefoneVerificadoBate({ phone: "5515991680394", phone_confirmed_at: null }, "+5515991680394"), false);
  assertEquals(telefoneVerificadoBate(null, "+5515991680394"), false);
});

Deno.test("telefone diferente ou ausente não bate", () => {
  const conta = { phone: "5515991680394", phone_confirmed_at: "x" };
  assertEquals(telefoneVerificadoBate(conta, "+5515991680395"), false);
  assertEquals(telefoneVerificadoBate(conta, null), false);
  assertEquals(telefoneVerificadoBate(conta, "123"), false);
});

Deno.test("formatos do telefone cobrem os do snapshot", () => {
  assertEquals(formatosDoTelefone("5515991680394").slice(0, 4), [
    "+5515991680394",
    "5515991680394",
    "15991680394",
    "(15) 99168-0394",
  ]);
  assertEquals(formatosDoTelefone(null), []);
  assertEquals(digitosDoTelefone("(11) 3456-7890"), "551134567890");
});

// Regressão (08/12/2026): o WhatsApp entrega alguns celulares sem o nono dígito (553183468838) e
// a reserva do mesmo cliente está gravada com ele. Os dois lados viram o mesmo número.
Deno.test("celular sem o nono dígito é o mesmo número com o 9", () => {
  assertEquals(digitosDoTelefone("553183468838"), "5531983468838");
  assertEquals(digitosDoTelefone("3183468838"), "5531983468838");
  assertEquals(digitosDoTelefone("(31) 98346-8838"), "5531983468838");
  // Fixo (começa com 2 a 5) não ganha o 9.
  assertEquals(digitosDoTelefone("553133468838"), "553133468838");
  const conta = { phone: "553183468838", phone_confirmed_at: "2026-12-08T22:05:00Z" };
  assertEquals(telefoneVerificadoBate(conta, "(31) 98346-8838"), true);
  assertEquals(telefoneVerificadoBate(conta, "(31) 98346-8839"), false);
});

Deno.test("a busca por telefone cobre o snapshot gravado com e sem o 9", () => {
  const formatos = formatosDoTelefone("553183468838");
  for (const f of ["+5531983468838", "5531983468838", "31983468838", "(31) 98346-8838",
                   "+553183468838", "553183468838", "3183468838", "(31) 8346-8838"]) {
    assertEquals(formatos.includes(f), true, f);
  }
  // Fixo não ganha formato com o 9.
  assertEquals(formatosDoTelefone("551134567890").some((f) => f.includes("934567890")), false);
});
