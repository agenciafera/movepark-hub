import { assertEquals, assertStringIncludes } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { lerSugestoes, montarPrompt } from "./sugestoes.ts";

Deno.test("montarPrompt: traz a conversa, quem falou e as reservas", () => {
  const p = montarPrompt(
    [
      { papel: "cliente", texto: "Fui cobrado duas vezes na MP-ABC123" },
      { papel: "agente", autor: "Mia", texto: "Vou te ajudar." },
      { papel: "agente", autor: "Kallef", texto: "Já estou olhando." },
    ],
    [{ code: "MP-ABC123", status: "confirmed", check_in_at: "2026-12-10T12:00:00Z", check_out_at: "2026-12-12T12:00:00Z", company_name: "Aeropark", location_name: "GRU" }],
    "seja breve",
  );
  assertStringIncludes(p, "CLIENTE: Fui cobrado duas vezes");
  assertStringIncludes(p, "MIA (robô): Vou te ajudar.");
  assertStringIncludes(p, "EQUIPE (Kallef): Já estou olhando.");
  assertStringIncludes(p, "MP-ABC123: confirmada, Aeropark · GRU");
  assertStringIncludes(p, "Pedido de quem está atendendo: seja breve");
  assertStringIncludes(p, "Nunca use travessão");
});

Deno.test("montarPrompt: sem reserva diz isso, e não inventa", () => {
  assertStringIncludes(montarPrompt([{ papel: "cliente", texto: "oi" }], []), "nenhuma reserva achada");
});

Deno.test("lerSugestoes: até três, sem vazio, sem repetição e sem travessão", () => {
  assertEquals(
    lerSugestoes({ sugestoes: ["Oi — tudo certo", "", "Oi, tudo certo", 3, "b", "c", "d"] }),
    ["Oi, tudo certo", "b", "c"],
  );
  assertEquals(lerSugestoes({}), []);
  assertEquals(lerSugestoes(null), []);
});
