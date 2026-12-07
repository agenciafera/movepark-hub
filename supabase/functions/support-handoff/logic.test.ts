import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { lerPedido } from "./logic.ts";

Deno.test("lerPedido: aceita o corpo do beast-bots e normaliza", () => {
  const r = lerPedido({ telefone: "+55 (41) 98814-9449", nome: "Ana", motivo: " quer  estorno ", reserva: "mp-abc123", threadId: "t1" });
  assertEquals(r, { ok: true, pedido: { telefone: "5541988149449", nome: "Ana", motivo: "quer estorno", reserva: "MP-ABC123", threadId: "t1" } });
});

Deno.test("lerPedido: reserva fora do formato vira nula; nome padrão some", () => {
  const r = lerPedido({ telefone: "41988149449", nome: "cliente", motivo: "x", reserva: "260904-0190", threadId: "t" });
  assertEquals(r.ok && r.pedido.reserva, null);
  assertEquals(r.ok && r.pedido.nome, "");
});

Deno.test("lerPedido: recusa sem telefone, conversa ou motivo", () => {
  assertEquals(lerPedido({ motivo: "x", threadId: "t" }).ok, false);
  assertEquals(lerPedido({ telefone: "41988149449", motivo: "x" }).ok, false);
  assertEquals(lerPedido({ telefone: "41988149449", threadId: "t" }).ok, false);
});
