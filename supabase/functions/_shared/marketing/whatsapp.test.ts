import { assertEquals } from "jsr:@std/assert";
import type { ComponenteMeta } from "../whatsapp-meta.ts";
import { BASE_PADRAO, custoPorMensagem } from "./custo.ts";
import type { CanvasNode } from "./engine.ts";
import {
  categoriaDaMeta,
  montarWhatsApp,
  problemasDoWhatsApp,
  sincronizarTemplates,
  type TemplateDoCatalogo,
  variaveisDoTemplate,
} from "./whatsapp.ts";

// O template de abandono que estava aprovado na conta em 03/12/2026, como a Meta devolve.
const CART_TRACKING2: ComponenteMeta[] = [
  { type: "HEADER", format: "TEXT", text: "Ei {{1}}, tudo certo?", example: { header_text: ["Pedro Araujo"] } },
  {
    type: "BODY",
    text:
      "Percebemos que você começou uma reserva de estacionamento na *{{1}}*. Para sua facilidade, segue o link para finalizar sua reserva: {{2}}\n\nCaso precise, estamos à disposição para ajudar.\n\nAtenciosamente,",
    example: { body_text: [["Meta Park", "https://movepark.co/cart/tracking"]] },
  },
  { type: "FOOTER", text: "Equipe Movepark" },
];

const tpl = (over: Partial<TemplateDoCatalogo> = {}): TemplateDoCatalogo => ({
  name: "cart_tracking2",
  language: "pt_BR",
  status: "APPROVED",
  category: "UTILITY",
  components: CART_TRACKING2,
  variables: variaveisDoTemplate(CART_TRACKING2),
  ...over,
});

const no = (data: Record<string, unknown>): CanvasNode => ({ id: "w1", type: "whatsapp", data } as CanvasNode);

const NO_ABANDONO = no({
  template: "cart_tracking2",
  header_params: ["{{nome}}"],
  params: ["{{estacionamento}}", "{{link_estacionamento}}"],
});

Deno.test("variaveisDoTemplate: cabeçalho e corpo com os exemplos da Meta", () => {
  assertEquals(variaveisDoTemplate(CART_TRACKING2), [
    { onde: "header", chave: "1", exemplo: "Pedro Araujo" },
    { onde: "body", chave: "1", exemplo: "Meta Park" },
    { onde: "body", chave: "2", exemplo: "https://movepark.co/cart/tracking" },
  ]);
});

Deno.test("variaveisDoTemplate: botão de URL com variável guarda o índice do botão", () => {
  const v = variaveisDoTemplate([
    { type: "BODY", text: "Oi" },
    {
      type: "BUTTONS",
      buttons: [
        { type: "QUICK_REPLY", text: "Parar" },
        { type: "URL", text: "Reservar", url: "https://movepark.co/l/{{1}}", example: ["feriado"] },
      ],
    },
  ]);
  assertEquals(v, [{ onde: "button", chave: "1", indice: 1, exemplo: "feriado" }]);
});

Deno.test("categoriaDaMeta: utilidade e autenticação; desconhecida conta como marketing", () => {
  assertEquals(categoriaDaMeta("UTILITY"), "utilidade");
  assertEquals(categoriaDaMeta("AUTHENTICATION"), "autenticacao");
  assertEquals(categoriaDaMeta("MARKETING"), "marketing");
  assertEquals(categoriaDaMeta(null), "marketing");
});

Deno.test("custo: utilidade custa a tabela de utilidade, não a de marketing", () => {
  assertEquals(custoPorMensagem("whatsapp", BASE_PADRAO, "utilidade"), 0.038020);
  assertEquals(custoPorMensagem("whatsapp", BASE_PADRAO), 0.34945);
});

Deno.test("montarWhatsApp: cabeçalho, corpo e rodapé com os dados da pessoa e da campanha", () => {
  const doc = {
    display_name: "Fabio Duarte",
    campaign_brand: "Pare Seguro",
    campaign_unit_url: "https://movepark.co/estacionamentos/aeroporto-guarulhos/pare-seguro",
  };
  const m = montarWhatsApp(NO_ABANDONO, doc, tpl());
  assertEquals(m.headerParams, ["Fabio"]);
  assertEquals(m.bodyParams, ["Pare Seguro", "https://movepark.co/estacionamentos/aeroporto-guarulhos/pare-seguro"]);
  assertEquals(m.buttonParams, []);
  assertEquals(m.categoria, "utilidade");
  assertEquals(m.language, "pt_BR");
  assertEquals(m.texto.startsWith("Ei Fabio, tudo certo?\n\nPercebemos que você começou uma reserva de estacionamento na *Pare Seguro*."), true);
  assertEquals(m.texto.endsWith("Equipe Movepark"), true);
});

Deno.test("problemasDoWhatsApp: pronto não acusa nada", () => {
  const canvas = { nodes: [NO_ABANDONO], edges: [] };
  assertEquals(problemasDoWhatsApp(canvas, [tpl()]), []);
});

Deno.test("problemasDoWhatsApp: template fora da conta, não aprovado e variável sem valor", () => {
  const canvas = { nodes: [NO_ABANDONO], edges: [] };
  assertEquals(problemasDoWhatsApp(canvas, []), [
    "WhatsApp: o template cart_tracking2 não está na conta da Meta. Sincronize o catálogo ou escolha outro.",
  ]);
  assertEquals(problemasDoWhatsApp(canvas, [tpl({ status: "PAUSED" })]), [
    "WhatsApp: o template cart_tracking2 está pausado na Meta. Só template aprovado sai.",
  ]);
  const semLink = { nodes: [no({ template: "cart_tracking2", header_params: ["{{nome}}"], params: ["{{estacionamento}}"] })], edges: [] };
  assertEquals(problemasDoWhatsApp(semLink, [tpl()]), [
    "WhatsApp: o template cart_tracking2 precisa de valor em corpo {{2}}.",
  ]);
});

Deno.test("montarWhatsApp: template de variável com nome manda o nome de cada uma", () => {
  const nomeado: ComponenteMeta[] = [
    { type: "HEADER", format: "TEXT", text: "Oi {{nome}}", example: { header_text_named_params: [{ param_name: "nome", example: "Ana" }] } },
    {
      type: "BODY",
      text: "Sua vaga na {{estacionamento}} está aqui: {{link_estacionamento}}",
      example: {
        body_text_named_params: [
          { param_name: "estacionamento", example: "Pare Seguro" },
          { param_name: "link_estacionamento", example: "https://movepark.co/x" },
        ],
      },
    },
  ];
  const t = tpl({ name: "x", parameter_format: "NAMED", components: nomeado, variables: variaveisDoTemplate(nomeado) });
  const no = { id: "w", type: "whatsapp", data: { template: "x", header_params: ["{{nome}}"], params: ["{{estacionamento}}", "{{link_estacionamento}}"] } } as CanvasNode;
  assertEquals(problemasDoWhatsApp({ nodes: [no], edges: [] }, [t]), []);
  const m = montarWhatsApp(no, { display_name: "Ana Lima", campaign_brand: "Pare Seguro", campaign_unit_url: "https://movepark.co/x" }, t);
  assertEquals(m.headerNames, ["nome"]);
  assertEquals(m.bodyNames, ["estacionamento", "link_estacionamento"]);
  assertEquals(m.texto, "Oi Ana\n\nSua vaga na Pare Seguro está aqui: https://movepark.co/x");
});

function bancoDoCatalogo(atuais: Array<Record<string, unknown>>) {
  const gravados: { upsert: unknown[]; updates: Array<{ valores: unknown; id: unknown }>; eventos: unknown[] } = {
    upsert: [],
    updates: [],
    eventos: [],
  };
  const db = {
    from: (_t: string) => ({
      select: () => Promise.resolve({ data: atuais, error: null }),
      insert: (linhas: unknown[]) => {
        gravados.eventos.push(...linhas);
        return Promise.resolve({ error: null });
      },
      upsert: (linhas: unknown[]) => {
        gravados.upsert.push(...linhas);
        return Promise.resolve({ error: null });
      },
      update: (valores: unknown) => ({
        eq: (_c: string, id: unknown) => {
          gravados.updates.push({ valores, id });
          return Promise.resolve({ error: null });
        },
      }),
    }),
  };
  return { db, gravados };
}

Deno.test("sincronizarTemplates: grava o catálogo, conta mudanças e marca o que sumiu da Meta", async () => {
  const { db, gravados } = bancoDoCatalogo([
    { id: "1", name: "cart_tracking2", language: "pt_BR", status: "PENDING", category: "UTILITY", origin: "meta", deleted_at: null },
    { id: "2", name: "velho", language: "pt_BR", status: "APPROVED", category: "MARKETING", origin: "meta", deleted_at: null },
  ]);
  const fetcher = (async () =>
    new Response(
      JSON.stringify({
        data: [
          { id: "m1", name: "cart_tracking2", language: "pt_BR", status: "APPROVED", category: "UTILITY", rejected_reason: "NONE", components: CART_TRACKING2 },
          { id: "m2", name: "novo", language: "pt_BR", status: "PENDING", category: "MARKETING", components: [{ type: "BODY", text: "Oi" }] },
        ],
        paging: {},
      }),
      { status: 200 },
    )) as unknown as typeof fetch;
  const avisos: unknown[] = [];
  const r = await sincronizarTemplates(db, {
    cfg: { phoneNumberId: "p", accessToken: "t", apiVersion: "v21.0", language: "pt_BR" },
    wabaId: "w",
    fetcher,
    alertar: (_db, info) => (avisos.push(info), Promise.resolve(1)),
  });
  assertEquals(r.total, 2);
  assertEquals(r.novos, ["novo"]);
  assertEquals(r.mudaram, [{ template: "cart_tracking2", campo: "status", de: "PENDING", para: "APPROVED" }]);
  assertEquals(r.sumiram, ["velho"]);
  const linha = gravados.upsert[0] as Record<string, unknown>;
  assertEquals(linha.rejected_reason, null);
  assertEquals((linha.variables as unknown[]).length, 3);
  assertEquals((gravados.updates[0].valores as Record<string, unknown>).status, "DELETED");
  assertEquals(gravados.eventos, [
    { template_id: "1", kind: "status", de: "PENDING", para: "APPROVED", via: "sync", actor_label: "Rotina de campanhas" },
  ]);
  assertEquals(avisos, [{ templates: [{ template: "cart_tracking2", idioma: null, campo: "status", de: "PENDING", para: "APPROVED" }] }]);
});

Deno.test("montarWhatsApp: nome vazio vira viajante e outra variável vazia é apontada", () => {
  const m = montarWhatsApp(NO_ABANDONO, { display_name: "", campaign_brand: "Pare Seguro" }, tpl());
  assertEquals(m.headerParams, ["viajante"]);
  assertEquals(m.texto.startsWith("Ei viajante, tudo certo?"), true);
  assertEquals(m.vazias, ["corpo {{2}}"]);
});
