import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  acaoDeReserva,
  avisoForaDaConversa,
  codigoDaReserva,
  ESCOPOS_DE_RESERVA,
  propostaDaConversa,
  TEAM_ASSIST_TOOLS,
  textoInteiro,
} from "./team.logic.ts";
import { findTool, listTools } from "./tools.ts";

Deno.test("toda tool do /team exige team:assist e nenhuma executa ação no cliente", () => {
  for (const t of TEAM_ASSIST_TOOLS) assertEquals(t.scope, "team:assist", t.name);
  const nomes = TEAM_ASSIST_TOOLS.map((t) => t.name).sort();
  assertEquals(nomes, ["team_add_note", "team_get_booking", "team_propose_action", "team_quote_date_change", "team_search_customer"]);
});

Deno.test("o /team só lista as tools com o escopo do agente", () => {
  assertEquals(listTools("team", []).length, 0);
  assertEquals(listTools("team", ["team:assist"]).length, TEAM_ASSIST_TOOLS.length);
  // Nenhuma tool de outra superfície vaza para cá.
  assertEquals(findTool("team", "marketing_run_campaign"), null);
  assertEquals(findTool("team", "propose_booking_action"), null);
});

Deno.test("reply exige texto inteiro: nunca corta a mensagem ao cliente", () => {
  assertEquals(propostaDaConversa("reply", "  ").ok, false);
  assertEquals(propostaDaConversa("reply", "x".repeat(4001)).ok, false);
  const p = propostaDaConversa("reply", " Olá, Marcos ");
  assertEquals(p.ok && p.params, { texto: "Olá, Marcos" });
});

Deno.test("return_to_mia não leva parâmetro e ação desconhecida recusa", () => {
  const p = propostaDaConversa("return_to_mia", "ignorado");
  assertEquals(p.ok && p.params, {});
  assertEquals(propostaDaConversa("refund", "").ok, false);
});

Deno.test("só cancel, change_dates e change_vehicle agem na reserva", () => {
  assertEquals(["cancel", "change_dates", "change_vehicle"].every(acaoDeReserva), true);
  assertEquals(["check_in", "check_out", "reply", "return_to_mia", "refund"].some(acaoDeReserva), false);
  assertEquals(ESCOPOS_DE_RESERVA.includes("bookings:cancel") && ESCOPOS_DE_RESERVA.includes("bookings:write"), true);
});

Deno.test("codigoDaReserva normaliza o código do Hub e recusa o resto", () => {
  assertEquals(codigoDaReserva("mp-d494ec"), "MP-D494EC");
  assertEquals(codigoDaReserva("MPD494EC"), "MP-D494EC");
  assertEquals(codigoDaReserva("251208-1234"), "");
  assertEquals(codigoDaReserva("MP-D494EC; drop"), "");
});

Deno.test("reserva fora da conversa ganha aviso no cartão", () => {
  assertEquals(avisoForaDaConversa("MP-ABC123", ["mp-abc123"]), null);
  assertEquals(avisoForaDaConversa("MP-ZZZ999", ["MP-ABC123"]), "Atenção: a reserva MP-ZZZ999 não está ligada a esta conversa.");
});

Deno.test("textoInteiro apara e recusa acima do teto", () => {
  assertEquals(textoInteiro("  a  "), "a");
  assertEquals(textoInteiro(42), "");
  assertEquals(textoInteiro("abc", 2), "");
});
