// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert";
import {
  MODELO_DE_RETOMADA,
  janelaDoWhatsApp,
  nomeParaModelo,
  retomarConversa,
  textoDoModelo,
} from "./inbox-retomada.ts";

const H = 60 * 60 * 1000;
const AGORA = Date.parse("2026-12-07T12:00:00Z");

Deno.test("janela: conta da última fala do cliente, não da equipe", () => {
  const j = janelaDoWhatsApp(
    [
      { papel: "cliente", em: new Date(AGORA - 30 * H).toISOString() },
      { papel: "agente", em: new Date(AGORA - 1 * H).toISOString() },
    ],
    AGORA,
  );
  assertEquals(j.aberta, false);
  assertEquals(j.fechaEm, new Date(AGORA - 6 * H).toISOString());
});

Deno.test("janela: aberta até 24 horas depois da fala do cliente", () => {
  assertEquals(janelaDoWhatsApp([{ papel: "cliente", em: new Date(AGORA - 23 * H).toISOString() }], AGORA).aberta, true);
  assertEquals(janelaDoWhatsApp([{ papel: "cliente", em: new Date(AGORA - 24 * H).toISOString() }], AGORA).aberta, false);
});

Deno.test("janela: sem fala do cliente está fechada", () => {
  assertEquals(janelaDoWhatsApp([], AGORA), { aberta: false, ultimaDoCliente: null, fechaEm: null });
});

Deno.test("nome: tira quebra de linha e espaço repetido, que a Meta recusa", () => {
  assertEquals(nomeParaModelo("  Patricia\n\tSouza     Lima "), "Patricia Souza Lima");
  assertEquals(nomeParaModelo(42), "");
  assertEquals(nomeParaModelo("x".repeat(100)).length, 60);
});

const COMPONENTES = [
  { type: "BODY", text: "Oi, {{nome}}. Toque abaixo." },
  { type: "FOOTER", text: "Movepark" },
  { type: "BUTTONS", buttons: [{ type: "QUICK_REPLY", text: "Quero atendimento" }, { type: "QUICK_REPLY", text: "Já está resolvido" }] },
];

Deno.test("texto gravado: corpo com o nome e os botões", () => {
  assertEquals(
    textoDoModelo(COMPONENTES, "Patricia"),
    "Oi, Patricia. Toque abaixo.\n\n[Quero atendimento] [Já está resolvido]",
  );
});

function adminCom(modelo: Record<string, unknown> | null) {
  const q: any = {
    select: () => q,
    eq: () => q,
    is: () => q,
    maybeSingle: () => Promise.resolve({ data: modelo, error: null }),
  };
  return { from: () => q };
}

const APROVADO = { name: MODELO_DE_RETOMADA, language: "pt_BR", status: "APPROVED", components: COMPONENTES };
const ATOR = { id: "uid-1", nome: "Kallef" };

function beastCom(falas: unknown[], telefone = "5541992745836") {
  const chamadas: Record<string, unknown>[] = [];
  const beast = (corpo: Record<string, unknown>) => {
    chamadas.push(corpo);
    if (corpo.acao === "abrir") return Promise.resolve({ ok: true, status: 200, json: { telefone, falas } });
    return Promise.resolve({ ok: true, status: 200, json: { ok: true } });
  };
  return { beast, chamadas };
}

const FECHADA = [{ papel: "cliente", em: new Date(AGORA - 48 * H).toISOString() }];

Deno.test("retomar: manda o modelo ao telefone da conversa e grava a fala", async () => {
  const { beast, chamadas } = beastCom(FECHADA);
  const envios: any[] = [];
  const r = await retomarConversa(
    { admin: adminCom(APROVADO), beast, agora: AGORA, enviar: (a) => (envios.push(a), Promise.resolve({ ok: true, wamid: "w1" })) },
    { threadId: "t1", nome: "Patricia", ator: ATOR },
  );
  assertEquals(r.ok, true);
  assertEquals(envios[0].to, "5541992745836");
  assertEquals(envios[0].bodyParams, ["Patricia"]);
  assertEquals(envios[0].bodyNames, ["nome"]);
  const reg = chamadas.find((c) => c.acao === "registrar")!;
  assertEquals(reg.modelo, MODELO_DE_RETOMADA);
  assertEquals(reg.assumidaPor, "uid-1");
  assertEquals(String(reg.texto).startsWith("Oi, Patricia."), true);
});

Deno.test("retomar: com a janela aberta não envia nada", async () => {
  const { beast } = beastCom([{ papel: "cliente", em: new Date(AGORA - 2 * H).toISOString() }]);
  let enviou = false;
  const r = await retomarConversa(
    { admin: adminCom(APROVADO), beast, agora: AGORA, enviar: () => ((enviou = true), Promise.resolve({ ok: true })) },
    { threadId: "t1", nome: "Patricia", ator: ATOR },
  );
  assertEquals(r.ok ? 0 : r.status, 409);
  assertEquals(enviou, false);
});

Deno.test("retomar: modelo não aprovado não envia", async () => {
  const { beast } = beastCom(FECHADA);
  let enviou = false;
  const r = await retomarConversa(
    { admin: adminCom({ ...APROVADO, status: "PENDING" }), beast, agora: AGORA, enviar: () => ((enviou = true), Promise.resolve({ ok: true })) },
    { threadId: "t1", nome: "Patricia", ator: ATOR },
  );
  assertEquals(r.ok ? 0 : r.status, 409);
  assertEquals(enviou, false);
});

Deno.test("retomar: conversa sem telefone (webchat) é recusada", async () => {
  const { beast } = beastCom(FECHADA, "");
  const r = await retomarConversa(
    { admin: adminCom(APROVADO), beast, agora: AGORA, enviar: () => Promise.resolve({ ok: true }) },
    { threadId: "t1", nome: "Patricia", ator: ATOR },
  );
  assertEquals(r.ok ? 0 : r.status, 422);
});

Deno.test("retomar: sem nome é recusado antes de abrir a conversa", async () => {
  const { beast, chamadas } = beastCom(FECHADA);
  const r = await retomarConversa(
    { admin: adminCom(APROVADO), beast, agora: AGORA, enviar: () => Promise.resolve({ ok: true }) },
    { threadId: "t1", nome: " \n ", ator: ATOR },
  );
  assertEquals(r.ok ? 0 : r.status, 400);
  assertEquals(chamadas.length, 0);
});

Deno.test("retomar: falha ao gravar na conversa não vira erro (a mensagem já saiu)", async () => {
  const beast = (corpo: Record<string, unknown>) =>
    corpo.acao === "abrir"
      ? Promise.resolve({ ok: true, status: 200, json: { telefone: "5541992745836", falas: FECHADA } })
      : Promise.reject(new Error("fora do ar"));
  const r = await retomarConversa(
    { admin: adminCom(APROVADO), beast, agora: AGORA, enviar: () => Promise.resolve({ ok: true, wamid: "w" }) },
    { threadId: "t1", nome: "Patricia", ator: ATOR },
  );
  assertEquals(r.ok && r.registrada, false);
  assertEquals(r.ok, true);
});

// Troca de atendente (16/12/2026): retomar é atender, então registra quem mandou.
Deno.test("retomar: registra quem mandou como atendente da conversa", async () => {
  const { beast } = beastCom(FECHADA);
  const rpcs: any[] = [];
  const admin = { ...adminCom(APROVADO), rpc: (fn: string, args: unknown) => (rpcs.push([fn, args]), Promise.resolve({ error: null })) };
  const r = await retomarConversa(
    { admin, beast, agora: AGORA, enviar: () => Promise.resolve({ ok: true, wamid: "w" }) },
    { threadId: "t1", nome: "Patricia", ator: ATOR },
  );
  assertEquals(r.ok, true);
  assertEquals(rpcs, [["inbox_attend", { p_thread: "t1", p_actor_key: "uid-1", p_actor_label: "Kallef" }]]);
});
