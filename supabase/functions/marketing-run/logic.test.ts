import { assertEquals } from "jsr:@std/assert";
import { deveRodarNaRotina, lerPedido } from "./logic.ts";

Deno.test("lerPedido: campanha e limite", () => {
  assertEquals(lerPedido({ campaignId: "c-1", limit: 50 }), { ok: true, campaignId: "c-1", limit: 50 });
});

Deno.test("lerPedido: sem limite usa 100", () => {
  assertEquals(lerPedido({ campaignId: "c-1" }), { ok: true, campaignId: "c-1", limit: 100 });
});

Deno.test("lerPedido: limite que não é número é ignorado", () => {
  assertEquals(lerPedido({ campaignId: "c-1", limit: "999" }), { ok: true, campaignId: "c-1", limit: 100 });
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
