// O núcleo do motor recusa antes de matricular: campanha inexistente, pausada ou com fluxo que não
// está pronto. O caminho de envio é coberto por engine.test.ts (regras) e pelo pgTAP (matrícula).
import { assertEquals, assertRejects } from "jsr:@std/assert";
import {
  cabecalhosDeDescadastro,
  gravarLinks,
  inicioDoDiaEmBrasilia,
  prepararRastreio,
  runCampaign,
  RunError,
} from "./run.ts";

const ator = { kind: "api_key" as const, id: "k-1", label: "Claude marketing (MCP)" };

function bancoFalso(campanha: Record<string, unknown> | null) {
  const chamadas: string[] = [];
  const consulta = () => {
    const q: Record<string, unknown> = {};
    for (const m of ["select", "eq", "is", "in", "gte", "update", "insert", "order", "limit"]) {
      q[m] = () => q;
    }
    q.maybeSingle = () => Promise.resolve({ data: campanha, error: null });
    q.single = () => Promise.resolve({ data: { id: "m-1" }, error: null });
    return q;
  };
  return {
    chamadas,
    from: (t: string) => {
      chamadas.push(`from:${t}`);
      return consulta();
    },
    rpc: (n: string) => {
      chamadas.push(`rpc:${n}`);
      return Promise.resolve({ data: { enrolled: 0 }, error: null });
    },
  };
}

Deno.test("campanha inexistente devolve 404", async () => {
  const db = bancoFalso(null);
  const e = await assertRejects(() => runCampaign(db, "c-1", { actor: ator }), RunError);
  assertEquals(e.status, 404);
});

Deno.test("campanha pausada devolve 409 e não matricula ninguém", async () => {
  const db = bancoFalso({ id: "c-1", status: "paused", canvas: { nodes: [], edges: [] } });
  const e = await assertRejects(() => runCampaign(db, "c-1", { actor: ator }), RunError);
  assertEquals(e.status, 409);
  assertEquals(db.chamadas.includes("rpc:marketing_enroll_campaign"), false);
});

Deno.test("fluxo que não está pronto devolve 400 com o problema e não matricula", async () => {
  const db = bancoFalso({
    id: "c-1",
    status: "draft",
    canvas: {
      nodes: [{ id: "trigger", type: "trigger" }, { id: "w", type: "whatsapp", data: {} }],
      edges: [{ from: "trigger", to: "w" }],
    },
  });
  const e = await assertRejects(() => runCampaign(db, "c-1", { actor: ator }), RunError);
  assertEquals(e.status, 400);
  assertEquals(e.message.includes("sem template"), true);
  assertEquals(db.chamadas.includes("rpc:marketing_enroll_campaign"), false);
});

Deno.test("o dia do teto começa à meia-noite de Brasília, não de UTC", () => {
  // 23h30 de 02/12 em Brasília ainda é 02/12; em UTC já seria 03/12.
  assertEquals(inicioDoDiaEmBrasilia(new Date("2026-12-03T02:30:00Z")).toISOString(), "2026-12-02T03:00:00.000Z");
  assertEquals(inicioDoDiaEmBrasilia(new Date("2026-12-02T12:00:00Z")).toISOString(), "2026-12-02T03:00:00.000Z");
});

Deno.test("descadastro de um clique aponta para a Edge com o token do contato", () => {
  assertEquals(cabecalhosDeDescadastro("https://x.supabase.co", "tok-1"), {
    "List-Unsubscribe": "<https://x.supabase.co/functions/v1/marketing-unsubscribe?t=tok-1&c=email>",
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  });
  assertEquals(cabecalhosDeDescadastro("https://x.supabase.co", ""), {});
});

function codigos() {
  let i = 0;
  return () => `Cod${String(i++).padStart(7, "0")}`;
}

Deno.test("rastreio do e-mail: link trocado, pixel e código da abertura", () => {
  const r = prepararRastreio(
    "email",
    '<body><a href="https://movepark.co/estacionamentos/x">Ir</a></body>',
    null,
    "https://movepark.co",
    codigos(),
  );
  assertEquals(r.links, [{ code: "Cod0000000", url: "https://movepark.co/estacionamentos/x", position: 0 }]);
  assertEquals(r.trackCode, "Cod0000001");
  assertEquals(r.corpo.includes('href="https://movepark.co/r/Cod0000000"'), true);
  assertEquals(r.corpo.includes('src="https://movepark.co/o/Cod0000001"'), true);
});

Deno.test("rastreio sem endereço do site não mexe em nada", () => {
  const r = prepararRastreio("email", '<a href="https://a.com">x</a>', null, "", codigos());
  assertEquals(r, { corpo: '<a href="https://a.com">x</a>', whats: null, links: [], trackCode: null });
});

function bancoDeLinks(erro: string | null) {
  const gravados: unknown[] = [];
  return {
    gravados,
    from: (t: string) => ({
      insert: (linhas: unknown) => {
        gravados.push({ t, linhas });
        return Promise.resolve({ error: erro ? { message: erro } : null });
      },
    }),
  };
}

Deno.test("links gravados com a mensagem e a campanha: a mensagem sai rastreada", async () => {
  const db = bancoDeLinks(null);
  const ok = await gravarLinks(db, "c-1", "m-1", [{ code: "Cod0000000", url: "https://a.com", position: 0 }]);
  assertEquals(ok, true);
  assertEquals(db.gravados, [{
    t: "marketing_link",
    linhas: [{ code: "Cod0000000", url: "https://a.com", position: 0, message_id: "m-1", campaign_id: "c-1" }],
  }]);
});

Deno.test("falha ao gravar os links faz a mensagem sair com os links normais", async () => {
  const db = bancoDeLinks("duplicate key");
  assertEquals(await gravarLinks(db, "c-1", "m-1", [{ code: "Cod0000000", url: "https://a.com", position: 0 }]), false);
});

Deno.test("sem a mensagem gravada não há rastreio; sem links não há o que gravar", async () => {
  const db = bancoDeLinks(null);
  assertEquals(await gravarLinks(db, "c-1", null, [{ code: "Cod0000000", url: "https://a.com", position: 0 }]), false);
  assertEquals(await gravarLinks(db, "c-1", "m-1", []), true);
  assertEquals(db.gravados, []);
});
