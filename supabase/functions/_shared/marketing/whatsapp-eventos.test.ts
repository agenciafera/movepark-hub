import { assertEquals } from "jsr:@std/assert";
import { aplicarEventosDeTemplate, eventosDoNumeroQueAvisam, lerEventosDaMeta, mudancasQueAvisam } from "./whatsapp-eventos.ts";
import { alertarMudancasDoWhatsApp } from "./alerta.ts";
import { tplWhatsAppMudancas } from "../email.ts";

// O formato que a Meta entrega no webhook (um corpo pode trazer vários eventos).
const CORPO = {
  object: "whatsapp_business_account",
  entry: [
    {
      id: "449333654922434",
      changes: [
        {
          field: "messages",
          value: {
            messaging_product: "whatsapp",
            metadata: { phone_number_id: "456610384191644" },
            statuses: [{ id: "wamid.A", status: "delivered", timestamp: "1764770000", pricing: { billable: true, category: "utility" } }],
          },
        },
        {
          field: "message_template_status_update",
          value: { event: "REJECTED", message_template_id: 9, message_template_name: "movepark_x_v1", message_template_language: "pt_BR", reason: "INCORRECT_CATEGORY" },
        },
        {
          field: "template_category_update",
          value: { message_template_id: 10, message_template_name: "movepark_abandono_v1", message_template_language: "pt_BR", previous_category: "UTILITY", new_category: "MARKETING" },
        },
        {
          field: "message_template_status_update",
          value: { event: "REINSTATED", message_template_id: 11, message_template_name: "cupom", message_template_language: "pt_BR", reason: "NONE" },
        },
        { field: "phone_number_quality_update", value: { display_phone_number: "5511994752952", event: "FLAGGED", current_limit: "TIER_1K" } },
      ],
    },
  ],
};

Deno.test("lerEventosDaMeta: separa entrega, template e número", () => {
  const ev = lerEventosDaMeta(CORPO);
  assertEquals(ev.statuses.length, 1);
  assertEquals(ev.templates.map((t) => [t.campo, t.nome, t.para]), [
    ["status", "movepark_x_v1", "REJECTED"],
    ["categoria", "movepark_abandono_v1", "MARKETING"],
    ["status", "cupom", "APPROVED"],
  ]);
  assertEquals(ev.templates[0].motivo, "INCORRECT_CATEGORY");
  assertEquals(ev.numero, [{ evento: "FLAGGED", numero: "5511994752952", limite: "TIER_1K" }]);
  assertEquals(lerEventosDaMeta({ qualquer: 1 }), { statuses: [], templates: [], numero: [] });
});

function banco(linhas: Array<Record<string, unknown>>) {
  const gravado = { updates: [] as Array<Record<string, unknown>>, eventos: [] as Array<Record<string, unknown>> };
  const db = {
    from: (t: string) => {
      const filtros: Array<[string, unknown]> = [];
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.is = () => q;
      q.eq = (c: string, v: unknown) => (filtros.push([c, v]), q);
      q.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve({ data: linhas.filter((l) => filtros.every(([c, v]) => String(l[c]) === String(v))), error: null }).then(ok);
      q.update = (v: Record<string, unknown>) => {
        gravado.updates.push(v);
        return { eq: () => Promise.resolve({ error: null }) };
      };
      q.insert = (v: Record<string, unknown>) => {
        if (t === "whatsapp_template_event") gravado.eventos.push(v);
        return Promise.resolve({ error: null });
      };
      return q;
    },
  };
  return { db, gravado };
}

Deno.test("aplicarEventosDeTemplate: grava a mudança, a história e não repete o que a sincronização já viu", async () => {
  const { db, gravado } = banco([
    { id: "t-10", meta_id: "10", name: "movepark_abandono_v1", language: "pt_BR", status: "APPROVED", category: "MARKETING" },
    { id: "t-9", meta_id: "9", name: "movepark_x_v1", language: "pt_BR", status: "PENDING", category: "UTILITY" },
  ]);
  const ev = lerEventosDaMeta(CORPO);
  const m = await aplicarEventosDeTemplate(db, ev.templates);
  // A categoria do abandono já estava MARKETING (a sincronização chegou antes): não muda nem avisa.
  // "cupom" não está no catálogo: fica para a próxima sincronização.
  assertEquals(m, [{ template: "movepark_x_v1", idioma: "pt_BR", campo: "status", de: "PENDING", para: "REJECTED", motivo: "INCORRECT_CATEGORY" }]);
  assertEquals(gravado.updates[0].status, "REJECTED");
  assertEquals(gravado.updates[0].rejected_reason, "INCORRECT_CATEGORY");
  assertEquals(gravado.eventos[0].via, "webhook");
});

Deno.test("o que avisa a equipe: aprovado, recusado, reclassificado, qualidade baixa e número sinalizado", () => {
  assertEquals(
    mudancasQueAvisam([
      { template: "a", idioma: null, campo: "status", de: null, para: "PENDING" },
      { template: "b", idioma: null, campo: "status", de: null, para: "APPROVED" },
      { template: "c", idioma: null, campo: "qualidade", de: "GREEN", para: "GREEN" },
      { template: "d", idioma: null, campo: "categoria", de: "UTILITY", para: "MARKETING" },
    ]).map((x) => x.template),
    ["b", "d"],
  );
  assertEquals(eventosDoNumeroQueAvisam([{ evento: "UNFLAGGED", numero: null, limite: null }]), []);
});

Deno.test("tplWhatsAppMudancas: diz o que mudou, escapa o nome e leva para a tela", () => {
  const m = tplWhatsAppMudancas({
    templates: [
      { template: "x<b>", idioma: "pt_BR", campo: "status", de: "PENDING", para: "REJECTED", motivo: "INCORRECT_CATEGORY" },
      { template: "movepark_abandono_v1", idioma: "pt_BR", campo: "categoria", de: "UTILITY", para: "MARKETING" },
    ],
    numero: [{ evento: "FLAGGED", numero: "5511994752952", limite: null }],
    quando: "03/12/2026 15:00",
  });
  assertEquals(m.subject, "WhatsApp: a Meta mudou um template ou o número");
  assertEquals(m.html.includes("x&lt;b&gt;"), true);
  assertEquals(m.html.includes("mudou de utilidade para marketing"), true);
  assertEquals(m.html.includes("/manager/marketing/whatsapp"), true);
  assertEquals(/[–—]/.test(m.html), false);
});

Deno.test("alertarMudancasDoWhatsApp: sem mudança que avise não manda e-mail", async () => {
  let enviou = false;
  const n = await alertarMudancasDoWhatsApp({}, { templates: [{ template: "a", idioma: null, campo: "status", de: null, para: "PENDING" }] }, {
    enviar: () => ((enviou = true), Promise.resolve({ ok: true })),
  });
  assertEquals(n, 0);
  assertEquals(enviou, false);
});
