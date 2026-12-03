import { assertEquals } from "jsr:@std/assert";
import { deveRodarNaRotina, lerPedido } from "./logic.ts";

Deno.test("lerPedido: campanha e limite", () => {
  assertEquals(lerPedido({ campaignId: "c-1", limit: 50 }), {
    ok: true,
    acao: "executar",
    campaignId: "c-1",
    limit: 50,
    para: null,
    telefone: null,
    canal: "todos",
  });
});

Deno.test("lerPedido: sem limite usa 100", () => {
  assertEquals(lerPedido({ campaignId: "c-1" }), { ok: true, acao: "executar", campaignId: "c-1", limit: 100, para: null, telefone: null, canal: "todos" });
});

Deno.test("lerPedido: limite que não é número é ignorado", () => {
  assertEquals(lerPedido({ campaignId: "c-1", limit: "999" }), {
    ok: true,
    acao: "executar",
    campaignId: "c-1",
    limit: 100,
    para: null,
    telefone: null,
    canal: "todos",
  });
});

Deno.test("lerPedido: simular e testar com o endereço", () => {
  assertEquals(lerPedido({ campaignId: "c-1", acao: "simular" }), {
    ok: true,
    acao: "simular",
    campaignId: "c-1",
    limit: 100,
    para: null,
    telefone: null,
    canal: "todos",
  });
  assertEquals(lerPedido({ campaignId: "c-1", acao: "testar", para: " kallef@orbitaldev.com.br " }), {
    ok: true,
    acao: "testar",
    campaignId: "c-1",
    limit: 100,
    para: "kallef@orbitaldev.com.br",
    telefone: null,
    canal: "todos",
  });
});

Deno.test("lerPedido: ação desconhecida recusa", () => {
  assertEquals(lerPedido({ campaignId: "c-1", acao: "disparar_tudo" }), {
    ok: false,
    erro: "acao inválida: use executar, simular, testar, previa, upload ou whatsapp_templates",
  });
});

Deno.test("lerPedido: sem campanha recusa", () => {
  assertEquals(lerPedido({}), { ok: false, erro: "campaignId obrigatório" });
  assertEquals(lerPedido({ campaignId: "  " }), { ok: false, erro: "campaignId obrigatório" });
});

Deno.test("lerPedido: corpo que não é objeto recusa", () => {
  assertEquals(lerPedido(null), { ok: false, erro: "campaignId obrigatório" });
  assertEquals(lerPedido("c-1"), { ok: false, erro: "campaignId obrigatório" });
});

Deno.test("a rotina roda campanha em andamento e agendada que já chegou na hora", () => {
  const agora = new Date("2026-12-02T15:00:00Z");
  assertEquals(deveRodarNaRotina({ status: "running", scheduled_at: null }, agora), true);
  assertEquals(deveRodarNaRotina({ status: "scheduled", scheduled_at: "2026-12-02T14:00:00Z" }, agora), true);
  assertEquals(deveRodarNaRotina({ status: "scheduled", scheduled_at: "2026-12-02T16:00:00Z" }, agora), false);
  assertEquals(deveRodarNaRotina({ status: "scheduled", scheduled_at: null }, agora), false);
  for (const status of ["draft", "paused", "done", "archived"]) {
    assertEquals(deveRodarNaRotina({ status, scheduled_at: null }, agora), false);
  }
});

Deno.test("lerPedido: prévia não exige campanha e leva o e-mail", () => {
  assertEquals(lerPedido({ acao: "previa", email: { subject: "Oi", blocks: [] } }), {
    ok: true,
    acao: "previa",
    campaignId: null,
    locationIds: null,
    email: { subject: "Oi", preheader: null, blocks: [] },
  });
});

Deno.test("lerPedido: upload só JPG ou PNG", () => {
  assertEquals(lerPedido({ acao: "upload", tipo: "image/png" }), { ok: true, acao: "upload", tipo: "image/png" });
  assertEquals(lerPedido({ acao: "upload", tipo: "image/gif" }), { ok: false, erro: "a imagem precisa ser JPG ou PNG" });
});

Deno.test("lerPedido: teste só de WhatsApp para um telefone", () => {
  assertEquals(lerPedido({ campaignId: "c-1", acao: "testar", canal: "whatsapp", telefone: " 11999999999 " }), {
    ok: true,
    acao: "testar",
    campaignId: "c-1",
    limit: 100,
    para: null,
    telefone: "11999999999",
    canal: "whatsapp",
  });
});

Deno.test("lerPedido: catálogo do WhatsApp, com e sem sincronizar", () => {
  assertEquals(lerPedido({ acao: "whatsapp_templates" }), { ok: true, acao: "whatsapp_templates", sincronizar: false, status: null });
  assertEquals(lerPedido({ acao: "whatsapp_templates", sincronizar: true, status: "APPROVED" }), {
    ok: true,
    acao: "whatsapp_templates",
    sincronizar: true,
    status: "APPROVED",
  });
});

Deno.test("lerPedido: gestão de template pede o nome, menos salvar e saúde", () => {
  assertEquals(lerPedido({ acao: "whatsapp_enviar" }), { ok: false, erro: "nome do template obrigatório" });
  assertEquals(lerPedido({ acao: "whatsapp_duplicar", nome: "cart_tracking2", novo_nome: "x_v2" }), {
    ok: true,
    acao: "whatsapp_duplicar",
    nome: "cart_tracking2",
    idioma: null,
    novoNome: "x_v2",
    id: null,
    modelo: null,
  });
  assertEquals(lerPedido({ acao: "whatsapp_saude" }).ok, true);
});
