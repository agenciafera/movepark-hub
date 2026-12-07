import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { lerPedido } from "./logic.ts";

Deno.test("lerPedido: aceita o corpo do beast-bots e normaliza", () => {
  const r = lerPedido({ telefone: "+55 (41) 98814-9449", nome: "Ana", motivo: " quer  estorno ", reserva: "mp-abc123", threadId: "t1" });
  assertEquals(r, { ok: true, pedido: { telefone: "5541988149449", nome: "Ana", motivo: "quer estorno", reserva: "MP-ABC123", email: null, threadId: "t1" } });
});

Deno.test("lerPedido: pedido do site passa; reserva fora do formato vira nula; nome padrão some", () => {
  const site = lerPedido({ telefone: "41988149449", nome: "cliente", motivo: "x", reserva: "260904-0190", threadId: "t" });
  assertEquals(site.ok && site.pedido.reserva, "260904-0190");
  assertEquals(site.ok && site.pedido.nome, "");
  const lixo = lerPedido({ telefone: "41988149449", motivo: "x", reserva: "minha reserva", threadId: "t" });
  assertEquals(lixo.ok && lixo.pedido.reserva, null);
});

Deno.test("lerPedido: e-mail informado entra minúsculo; inválido vira nulo", () => {
  const ok = lerPedido({ telefone: "41988149449", motivo: "x", email: " Flavio@Hotmail.com ", threadId: "t" });
  assertEquals(ok.ok && ok.pedido.email, "flavio@hotmail.com");
  const ruim = lerPedido({ telefone: "41988149449", motivo: "x", email: "flavio arroba hotmail", threadId: "t" });
  assertEquals(ruim.ok && ruim.pedido.email, null);
});

Deno.test("lerPedido: recusa sem telefone, conversa ou motivo", () => {
  assertEquals(lerPedido({ motivo: "x", threadId: "t" }).ok, false);
  assertEquals(lerPedido({ telefone: "41988149449", motivo: "x" }).ok, false);
  assertEquals(lerPedido({ telefone: "41988149449", threadId: "t" }).ok, false);
});
