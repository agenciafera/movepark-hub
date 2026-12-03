import { assertEquals, assertRejects } from "jsr:@std/assert";
import type { ComponenteMeta } from "../whatsapp-meta.ts";
import {
  apagarTemplate,
  componentesDoModelo,
  enviarParaAprovacao,
  GestaoError,
  lerModelo,
  modeloDosComponentes,
  salvarRascunho,
  validarModelo,
} from "./whatsapp-gestao.ts";

const ator = { kind: "hub_admin" as const, id: "u-1", label: "kallef" };
const ctx = { actor: ator, via: "tela" as const };

const ABANDONO = lerModelo({
  nome: "movepark_abandono_v1",
  categoria: "utilidade",
  cabecalho: "Oi {{nome}}",
  corpo: "Sua reserva na {{estacionamento}} ficou pela metade. Para terminar: {{link_estacionamento}}\n\nQualquer dúvida, responda aqui.",
  rodape: "Equipe Movepark",
  botoes: [{ tipo: "resposta", texto: "Parar de receber" }],
  exemplos: { nome: "Ana", estacionamento: "Pare Seguro", link_estacionamento: "https://movepark.co/x" },
});

Deno.test("validarModelo: modelo bom não tem problema", () => {
  assertEquals(validarModelo(ABANDONO), []);
});

Deno.test("validarModelo: nome, variável posicional, exemplo, começo com variável e botão", () => {
  const ruim = lerModelo({
    nome: "Abandono V1",
    corpo: "{{1}} começou {{nome}}{{link}}",
    rodape: "Equipe {{nome}}",
    botoes: [{ tipo: "url", texto: "Finalizar", url: "http://x.com/{{1}}" }],
    exemplos: { nome: "Ana" },
  });
  const p = validarModelo(ruim);
  assertEquals(p.includes("O nome usa só letras minúsculas, números e _, como movepark_abandono_v2."), true);
  assertEquals(p.includes("Use variável com nome, como {{nome}}, no lugar de {{1}}."), true);
  assertEquals(p.includes("Falta o exemplo da variável {{link}}: a Meta não aprova sem ele."), true);
  assertEquals(p.includes("O corpo não pode começar nem terminar com variável."), true);
  assertEquals(p.includes("Duas variáveis seguidas no corpo: ponha texto entre elas."), true);
  assertEquals(p.includes("O rodapé não aceita variável."), true);
  assertEquals(p.includes("Botão 1: o link precisa começar com https://."), true);
  assertEquals(p.includes("Botão 1: falta o exemplo do fim do link."), true);
});

Deno.test("componentesDoModelo: variável com nome e exemplos no formato da Meta", () => {
  const c = componentesDoModelo(ABANDONO);
  assertEquals(c[0], {
    type: "HEADER",
    format: "TEXT",
    text: "Oi {{nome}}",
    example: { header_text_named_params: [{ param_name: "nome", example: "Ana" }] },
  });
  assertEquals((c[1].example as Record<string, unknown>).body_text_named_params, [
    { param_name: "estacionamento", example: "Pare Seguro" },
    { param_name: "link_estacionamento", example: "https://movepark.co/x" },
  ]);
  assertEquals(c[2], { type: "FOOTER", text: "Equipe Movepark" });
  assertEquals(c[3], { type: "BUTTONS", buttons: [{ type: "QUICK_REPLY", text: "Parar de receber" }] });
});

Deno.test("modeloDosComponentes: duplicar o cart_tracking2 troca {{1}} por nomes que viram marcação", () => {
  const cart: ComponenteMeta[] = [
    { type: "HEADER", format: "TEXT", text: "Ei {{1}}, tudo certo?", example: { header_text: ["Pedro"] } },
    { type: "BODY", text: "Reserva na *{{1}}*: {{2}}\n\nAtenciosamente,", example: { body_text: [["Meta Park", "https://movepark.co/c"]] } },
    { type: "FOOTER", text: "Equipe Movepark" },
  ];
  const m = modeloDosComponentes("cart_tracking2", "pt_BR", "UTILITY", cart);
  assertEquals(m.cabecalho, "Ei {{nome}}, tudo certo?");
  assertEquals(m.corpo, "Reserva na *{{estacionamento}}*: {{link_estacionamento}}\n\nAtenciosamente,");
  assertEquals(m.exemplos, { nome: "Pedro", estacionamento: "Meta Park", link_estacionamento: "https://movepark.co/c" });
  assertEquals(m.categoria, "utilidade");
  assertEquals(validarModelo({ ...m, nome: "cart_tracking2_v2" }), []);
});

// ── Banco ────────────────────────────────────────────────────────────────────

type Linha = Record<string, unknown>;

function banco(templates: Linha[], campanhas: Linha[] = []) {
  const gravados = { inserts: [] as Array<{ tabela: string; linha: unknown }>, updates: [] as Array<{ tabela: string; valores: Linha }> };
  const from = (tabela: string) => {
    const filtros: Array<[string, unknown]> = [];
    const q: Record<string, unknown> = {};
    const linhas = () => (tabela === "whatsapp_template" ? templates : tabela === "marketing_campaign" ? campanhas : []);
    const filtradas = () => linhas().filter((l) => filtros.every(([c, v]) => l[c] === v));
    q.select = () => q;
    q.eq = (c: string, v: unknown) => (filtros.push([c, v]), q);
    q.is = () => q;
    q.not = () => q;
    q.like = () => Promise.resolve({ data: [], error: null });
    q.order = () => q;
    q.limit = () => Promise.resolve({ data: [], error: null });
    q.maybeSingle = () => Promise.resolve({ data: filtradas()[0] ?? null, error: null });
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: filtradas(), error: null }).then(ok);
    q.insert = (linha: Linha) => {
      gravados.inserts.push({ tabela, linha });
      const r: Record<string, unknown> = {};
      r.select = () => r;
      r.single = () => Promise.resolve({ data: { id: "novo-1" }, error: null });
      r.then = (ok: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(ok);
      return r;
    };
    q.update = (valores: Linha) => {
      gravados.updates.push({ tabela, valores });
      const r: Record<string, unknown> = {};
      r.eq = () => r;
      r.then = (ok: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(ok);
      return r;
    };
    return q;
  };
  return { db: { from }, gravados };
}

Deno.test("salvarRascunho: cria rascunho do Hub com componentes e categoria pedida", async () => {
  const { db, gravados } = banco([]);
  const r = await salvarRascunho(db, { modelo: ABANDONO }, ctx);
  assertEquals(r, { id: "novo-1", nome: "movepark_abandono_v1", idioma: "pt_BR", problemas: [] });
  const linha = gravados.inserts.find((i) => i.tabela === "whatsapp_template")?.linha as Linha;
  assertEquals(linha.status, "RASCUNHO");
  assertEquals(linha.origin, "hub");
  assertEquals(linha.requested_category, "UTILITY");
  assertEquals(linha.parameter_format, "NAMED");
  assertEquals(gravados.inserts.some((i) => i.tabela === "whatsapp_template_event"), true);
});

Deno.test("salvarRascunho: template já enviado à Meta não muda", async () => {
  const { db } = banco([{ id: "t-1", status: "APPROVED", origin: "hub", name: "x", deleted_at: null }]);
  const e = await assertRejects(() => salvarRascunho(db, { id: "t-1", modelo: ABANDONO }, ctx), GestaoError);
  assertEquals(e.status, 409);
});

Deno.test("enviarParaAprovacao: manda à Meta com variável nomeada e registra a categoria que ela deu", async () => {
  const { db, gravados } = banco([
    { id: "t-1", name: "movepark_abandono_v1", language: "pt_BR", status: "RASCUNHO", hub_form: ABANDONO, deleted_at: null },
  ]);
  let corpo: Linha = {};
  const fetcher = (async (_u: string, init: RequestInit) => {
    corpo = JSON.parse(String(init.body));
    return new Response(JSON.stringify({ id: "m-9", status: "PENDING", category: "MARKETING" }), { status: 200 });
  }) as unknown as typeof fetch;
  const r = await enviarParaAprovacao(db, { nome: "movepark_abandono_v1" }, ctx, {
    cfg: { phoneNumberId: "p", accessToken: "t", apiVersion: "v21.0", language: "pt_BR" },
    wabaId: "w",
    fetcher,
  });
  assertEquals(corpo.parameter_format, "NAMED");
  assertEquals(corpo.category, "UTILITY");
  assertEquals(r.status, "PENDING");
  assertEquals(r.categoria, "marketing");
  assertEquals(String(r.aviso).startsWith("A Meta classificou como marketing"), true);
  const upd = gravados.updates.find((u) => u.tabela === "whatsapp_template")?.valores as Linha;
  assertEquals(upd.meta_id, "m-9");
  assertEquals(upd.category, "MARKETING");
});

Deno.test("apagarTemplate: recusa template usado por campanha ativa e não chama a Meta", async () => {
  const { db } = banco(
    [{ id: "t-1", name: "cart_tracking2", language: "pt_BR", status: "APPROVED", meta_id: "m-1", deleted_at: null }],
    [{ id: "c-1", name: "Abandono Pare Seguro", status: "running", canvas: { nodes: [{ type: "whatsapp", data: { template: "cart_tracking2" } }] } }],
  );
  let chamou = false;
  const fetcher = (async () => ((chamou = true), new Response("{}"))) as unknown as typeof fetch;
  const e = await assertRejects(
    () => apagarTemplate(db, { nome: "cart_tracking2" }, ctx, { cfg: { phoneNumberId: "p", accessToken: "t", apiVersion: "v21.0", language: "pt_BR" }, wabaId: "w", fetcher }),
    GestaoError,
  );
  assertEquals(e.status, 409);
  assertEquals(e.message.includes("Abandono Pare Seguro"), true);
  assertEquals(chamou, false);
});
