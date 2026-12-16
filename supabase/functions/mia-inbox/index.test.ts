// deno-lint-ignore-file no-explicit-any
import { assertEquals } from "jsr:@std/assert";
import { acaoValida, corpoParaOBeastBots, handler, anexarPrioridade, anexoConfirmado, anexoDoCorpo, registrarAtendente, textoDaNota } from "./index.ts";

const URL_ = "http://localhost/mia-inbox";

Deno.test("OPTIONS devolve CORS", async () => {
  const res = await handler(new Request(URL_, { method: "OPTIONS" }));
  assertEquals(res.status, 200);
  assertEquals(res.headers.get("Access-Control-Allow-Origin"), "*");
});

Deno.test("metodo diferente de POST e recusado", async () => {
  const res = await handler(new Request(URL_, { method: "GET" }));
  assertEquals(res.status, 405);
});

Deno.test("sem Authorization e 401, e nao vaza o token", async () => {
  Deno.env.set("MASTRA_ADMIN_TOKEN", "mk_segredo_de_teste");
  Deno.env.set("MASTRA_BASE_URL", "https://beast-bots.exemplo");
  const res = await handler(
    new Request(URL_, { method: "POST", body: JSON.stringify({ acao: "listar" }) }),
  );
  assertEquals(res.status, 401);
  assertEquals((await res.text()).includes("mk_segredo_de_teste"), false);
});

// --- A lista fechada de acoes ---
// Tudo que passa por aqui roda no BeastBots com o token de admin. Acao nova entra de
// proposito, nao por acidente.
Deno.test("acao fora da lista e recusada", () => {
  assertEquals(acaoValida("listar"), true);
  assertEquals(acaoValida("responder"), true);
  assertEquals(acaoValida("apagar"), false);
  assertEquals(acaoValida(""), false);
  assertEquals(acaoValida(null), false);
});

// --- O corpo e montado campo a campo, nunca repassado ---
Deno.test("quem assumiu sai do JWT, nunca do corpo", () => {
  const corpo = corpoParaOBeastBots("assumir", "uid-do-jwt", "Kallef", {
    threadId: "movepark-hub:whatsapp:x",
    // O navegador tentando dizer quem assumiu. Nao pode passar.
    assumidaPor: "outro-admin",
  } as any);
  assertEquals(corpo.assumidaPor, "uid-do-jwt");
});

Deno.test("campo desconhecido do navegador nao chega ao BeastBots", () => {
  const corpo = corpoParaOBeastBots("marcar", "uid", "Kallef", {
    threadId: "t",
    lidaAte: "2026-01-01",
    agentId: "go2park",
    inventado: "x",
  } as any);
  assertEquals(Object.keys(corpo).sort().join(","), "acao,agentId,lidaAte,threadId");
  // O agente e' cravado aqui: aceitar do corpo abriria a conversa do outro tenant.
  assertEquals(corpo.agentId, "movepark-hub");
});

Deno.test("marcar como nao lida preserva o nulo", () => {
  assertEquals(corpoParaOBeastBots("marcar", "uid", "Kallef", { threadId: "t", lidaAte: null }).lidaAte, null);
});

Deno.test("listar nao carrega threadId", () => {
  const corpo = corpoParaOBeastBots("listar", "uid", "Kallef", { threadId: "t", limite: 10 });
  assertEquals("threadId" in corpo, false);
  assertEquals(corpo.limite, 10);
});

Deno.test("responder leva o texto e quem escreveu", () => {
  const corpo = corpoParaOBeastBots("responder", "uid", "Kallef", { threadId: "t", texto: "ola" });
  assertEquals(corpo.texto, "ola");
  assertEquals(corpo.assumidaPor, "uid");
});

// A acao precisa estar na lista fechada, senao a Edge devolve 400 e a tela para de
// carregar. Aconteceu: o front pedia `anexo` e a Edge recusava.
Deno.test("a acao de anexo passa, e o compartilhamento nao existe mais", () => {
  assertEquals(acaoValida("anexo"), true);
  // O link publico de leitura saiu: a conversa se leva em texto, pelo "Copiar conversa".
  assertEquals(acaoValida("compartilhar"), false);
  assertEquals(acaoValida("descompartilhar"), false);
});

Deno.test("anexo leva a mensagem e a parte, e nada mais", () => {
  const corpo = corpoParaOBeastBots("anexo", "uid", "Kallef", {
    threadId: "t", messageId: "m1", parte: 2, texto: "ignorado",
  } as never);
  assertEquals(Object.keys(corpo).sort().join(","), "acao,agentId,messageId,parte,threadId");
  assertEquals(corpo.parte, 2);
});

// Sem estar na lista, a tela pedia a transcricao e a Edge devolvia 400: o audio ficava
// em "Nao consegui transcrever" para sempre, mesmo com o BeastBots sabendo transcrever.
Deno.test("transcrever passa, levando so' a mensagem e a parte", () => {
  assertEquals(acaoValida("transcrever"), true);
  const corpo = corpoParaOBeastBots("transcrever", "uid", "Kallef", {
    threadId: "t", messageId: "m1", parte: 2, texto: "ignorado", assumidaPor: "outro",
  } as never);
  assertEquals(Object.keys(corpo).sort().join(","), "acao,agentId,messageId,parte,threadId");
  assertEquals(corpo.messageId, "m1");
  assertEquals(corpo.parte, 2);
});

Deno.test("listar leva busca e cursor ao BeastBots", () => {
  // Regressao de 27/08: o portao montava o corpo campo a campo e nao copiava
  // `busca` nem `cursor`. A lista respondia 200 e devolvia sempre a primeira
  // pagina, entao a busca "funcionava" sem filtrar e a rolagem infinita repetia
  // as mesmas 30 conversas.
  const corpo = corpoParaOBeastBots("listar", "uid", "Kallef", {
    limite: 30,
    busca: "voucher",
    cursor: "2026-08-27T20:00:00.000Z",
  });
  assertEquals(corpo.busca, "voucher");
  assertEquals(corpo.cursor, "2026-08-27T20:00:00.000Z");
});

Deno.test("busca gigante e' cortada antes de virar consulta", () => {
  const corpo = corpoParaOBeastBots("listar", "uid", "Kallef", { busca: "a".repeat(500) });
  assertEquals(String(corpo.busca).length, 120);
});

Deno.test("o nome de quem responde vem do perfil, nao do corpo", () => {
  // A tela tem dois lados direitos, a Mia e a equipe. Sem nome eles se confundem.
  // O nome sai do perfil de quem tem o JWT: aceitar do corpo deixaria um admin
  // assinar como outro.
  const corpo = corpoParaOBeastBots("responder", "uid", "Kallef Alexandre", {
    threadId: "t",
    texto: "ola",
    assumidaPorNome: "Outro Admin",
  } as any);
  assertEquals(corpo.assumidaPorNome, "Kallef Alexandre");
});

Deno.test("so' responder carrega o nome", () => {
  assertEquals("assumidaPorNome" in corpoParaOBeastBots("marcar", "uid", "Kallef", { threadId: "t" }), false);
});

Deno.test("anexarPrioridade: casa pelo telefone em dígitos e deixa nulo quem não tem reserva prioritária", () => {
  const lista = { conversas: [{ id: "a", telefone: "+55 41 98814-9449" }, { id: "b", telefone: "5511999999999" }], proximoCursor: null };
  const out = anexarPrioridade(lista, { "5541988149449": { tier: "superflex", reserva: "MP-1", sla_minutos: 15 } }) as {
    conversas: { id: string; prioridade: unknown }[];
  };
  assertEquals(out.conversas[0].prioridade, { tier: "superflex", reserva: "MP-1", sla_minutos: 15 });
  assertEquals(out.conversas[1].prioridade, null);
});

Deno.test("anexarPrioridade: resposta sem lista passa intacta", () => {
  assertEquals(anexarPrioridade({ error: "x" }, {}), { error: "x" });
  assertEquals(anexarPrioridade(null, {}), null);
});

// --- chamados na caixa de Conversas (07/12/2026) --------------------------------

Deno.test("listar: o recorte atravessa só se for conhecido", () => {
  assertEquals(corpoParaOBeastBots("listar", "u", "K", { filtro: "chamados" }).filtro, "chamados");
  assertEquals(corpoParaOBeastBots("listar", "u", "K", { filtro: "nao-lidas" }).filtro, "nao-lidas");
  assertEquals("filtro" in corpoParaOBeastBots("listar", "u", "K", { filtro: "tudo; drop" }), false);
});

Deno.test("sugerir: vai ao beast-bots como abrir, sem campo extra", () => {
  const corpo = corpoParaOBeastBots("sugerir", "u", "K", { threadId: "t1", texto: "x" });
  assertEquals(corpo, { acao: "abrir", agentId: "movepark-hub", threadId: "t1" });
  assertEquals(acaoValida("sugerir"), true);
});

Deno.test("busca e vínculo de cliente são ações aceitas; outra coisa não", () => {
  assertEquals(acaoValida("buscar-cliente"), true);
  assertEquals(acaoValida("vincular"), true);
  assertEquals(acaoValida("desvincular"), true);
  assertEquals(acaoValida("apagar-cliente"), false);
});

// --- Retomar fora da janela (07/12/2026) ---
Deno.test("retomar é ação da lista fechada", () => {
  assertEquals(acaoValida("retomar"), true);
});

Deno.test("retomar exige sessão como as outras ações", async () => {
  const res = await handler(
    new Request(URL_, { method: "POST", body: JSON.stringify({ acao: "retomar", threadId: "t", nome: "x" }) }),
  );
  assertEquals(res.status, 401);
});

Deno.test("retomar não pega o telefone do corpo: o número sai da conversa", async () => {
  const fonte = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  const bloco = fonte.split('corpo.acao === "retomar"')[1]?.split("corpoParaOBeastBots")[0] ?? "";
  assertEquals(/corpo\.telefone/.test(bloco), false);
});

// Nota interna (08/12/2026): só no Hub, nunca vai ao beast-bots.
Deno.test("anotar e apagar-nota são ações válidas", () => {
  assertEquals(acaoValida("anotar"), true);
  assertEquals(acaoValida("apagar-nota"), true);
});

Deno.test("texto da nota: apara, recusa vazio e longo demais", () => {
  assertEquals(textoDaNota("  combinado 18h  "), "combinado 18h");
  assertEquals(textoDaNota("   "), null);
  assertEquals(textoDaNota(123), null);
  assertEquals(textoDaNota("a".repeat(4001)), null);
  assertEquals(textoDaNota("a".repeat(4000))?.length, 4000);
});

// Troca de atendente (16/12/2026): quem atende vai ao banco, que decide se grava a nota.
Deno.test("registrar atendente: manda a conversa, o uid e o nome ao banco", async () => {
  const chamadas: any[] = [];
  const admin = { rpc: (fn: string, args: unknown) => (chamadas.push([fn, args]), Promise.resolve({ data: null, error: null })) };
  await registrarAtendente(admin, "t1", "uid-1", "Kallef");
  await registrarAtendente(admin, "t1", "uid-2", "");
  assertEquals(chamadas[0], ["inbox_attend", { p_thread: "t1", p_actor_key: "uid-1", p_actor_label: "Kallef" }]);
  assertEquals(chamadas[1][1].p_actor_label, "Equipe");
});

Deno.test("registrar atendente: falha no banco não derruba a resposta que já saiu", async () => {
  await registrarAtendente({ rpc: () => Promise.reject(new Error("fora do ar")) }, "t1", "uid-1", "Kallef");
  await registrarAtendente({ rpc: () => Promise.resolve({ error: { message: "x" } }) }, "t1", "uid-1", "Kallef");
});

// Arquivo e imagem na resposta (16/12/2026).
Deno.test("responder: o anexo atravessa campo a campo, e só no responder", () => {
  const anexo = { nome: "voucher.pdf", mime: "application/PDF", dados: "aGVsbG8=", extra: "não passa" };
  const corpo = corpoParaOBeastBots("responder", "uid", "Kallef", { threadId: "t", texto: "Segue", anexo });
  assertEquals(corpo.anexo, { nome: "voucher.pdf", mime: "application/pdf", dados: "aGVsbG8=" });
  assertEquals("anexo" in corpoParaOBeastBots("assumir", "uid", "Kallef", { threadId: "t", anexo }), false);
});

Deno.test("anexo: recusa o que não tem forma de arquivo", () => {
  assertEquals(anexoDoCorpo(null), null);
  assertEquals(anexoDoCorpo({ mime: "image/png" }), null);
  assertEquals(anexoDoCorpo({ mime: "não é mime", dados: "aGVsbG8=" }), null);
  assertEquals(anexoDoCorpo({ mime: "image/png", dados: "" }), null);
  assertEquals(anexoDoCorpo({ mime: "image/png", dados: "a".repeat(14_000_001) }), null);
  assertEquals(anexoDoCorpo({ mime: "image/png", dados: "aGVsbG8=" })?.nome, "");
});

Deno.test("anexo: só conta como enviado com a confirmação do beast-bots", () => {
  assertEquals(anexoConfirmado('{"ok":true,"anexo":true}'), true);
  assertEquals(anexoConfirmado('{"ok":true}'), false);
  assertEquals(anexoConfirmado("não é json"), false);
});
