import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  codigosDoHub,
  comoExecutarDaEquipe,
  contextoDaConversa,
  dentroDoLimite,
  lerConfig,
  lerCorpo,
  memoriaDe,
  novoToken,
  podeConfirmar,
  resumoDaEquipe,
} from "./logic.ts";

const THREAD = "movepark-hub:whatsapp:whatsapp:456610384191644:5515991680394";
const UID = "655539c0-2fb0-4033-a180-66f0d03128a8";

Deno.test("lerCorpo aceita só a lista fechada e o thread_id no formato do beast-bots", () => {
  assertEquals(lerCorpo({ acao: "enviar", thread_id: THREAD, mensagem: " resume " }).corpo, {
    acao: "enviar", threadId: THREAD, mensagem: "resume",
  });
  assertEquals(lerCorpo({ acao: "historico", thread_id: THREAD, extra: 1 }).corpo, { acao: "historico", threadId: THREAD });
  assertEquals(lerCorpo({ acao: "enviar", thread_id: "a b", mensagem: "x" }).corpo, null);
  assertEquals(lerCorpo({ acao: "enviar", thread_id: THREAD, mensagem: "x".repeat(2001) }).corpo, null);
  assertEquals(lerCorpo({ acao: "confirmar", action_id: "nao-e-uuid" }).corpo, null);
  assertEquals(lerCorpo({ acao: "apagar-tudo" }).corpo, null);
});

Deno.test("config: desligado explícito vale, lixo cai no padrão", () => {
  assertEquals(lerConfig('{"enabled": false}').enabled, false);
  assertEquals(lerConfig("lixo"), { enabled: true, max_messages_per_user_hour: 60 });
  assertEquals(dentroDoLimite({ enabled: true, max_messages_per_user_hour: 2 }, 2) !== null, true);
  assertEquals(dentroDoLimite({ enabled: true, max_messages_per_user_hour: 2 }, 1), null);
  assertEquals(dentroDoLimite({ enabled: false, max_messages_per_user_hour: 2 }, 0), "O copiloto está desligado agora.");
});

Deno.test("memória no namespace do tenant e token com prefixo próprio", () => {
  assertEquals(memoriaDe(UID, "c1"), { resource: `movepark-equipe:hub:${UID}`, thread: `movepark-equipe:hub:${UID}:c1` });
  const t = novoToken(new Uint8Array(24));
  assertEquals(t.startsWith("mpt_") && t.length === 52, true);
});

Deno.test("podeConfirmar: só a própria proposta, viva e no prazo", () => {
  const agora = new Date("2026-12-08T12:00:00Z");
  const base = { id: "a", profile_id: UID, thread_id: THREAD, kind: "reply", status: "proposed", expires_at: "2026-12-08T12:05:00Z", params: {} };
  assertEquals(podeConfirmar(base, UID, agora), null);
  assertEquals(podeConfirmar(base, "outro", agora), "Esta proposta é de outra pessoa.");
  assertEquals(podeConfirmar({ ...base, status: "executed" }, UID, agora), "Esta ação já foi feita.");
  assertEquals(podeConfirmar({ ...base, expires_at: "2026-12-08T11:59:00Z" }, UID, agora) !== null, true);
  assertEquals(podeConfirmar(null, UID, agora), "Proposta não encontrada.");
});

Deno.test("reply e return_to_mia executam pela mia-inbox, com a conversa da PROPOSTA", () => {
  assertEquals(comoExecutarDaEquipe({ kind: "reply", thread_id: THREAD, params: { texto: "Oi" } }, ""), {
    tipo: "edge", funcao: "mia-inbox", corpo: { acao: "responder", threadId: THREAD, texto: "Oi" },
  });
  assertEquals(comoExecutarDaEquipe({ kind: "reply", thread_id: THREAD, params: { texto: " " } }, ""), null);
  assertEquals(comoExecutarDaEquipe({ kind: "return_to_mia", thread_id: THREAD, params: {} }, ""), {
    tipo: "edge", funcao: "mia-inbox", corpo: { acao: "devolver", threadId: THREAD },
  });
});

Deno.test("ações de reserva vão pelas mesmas Edges do operador; check-in não existe aqui", () => {
  const cancel = comoExecutarDaEquipe({ kind: "cancel", thread_id: THREAD, params: { booking_code: "MP-ABC123", reason: "x" } }, "confirmed");
  assertEquals(cancel && cancel.tipo === "edge" && cancel.funcao, "cancel-booking");
  const datas = comoExecutarDaEquipe(
    { kind: "change_dates", thread_id: THREAD, params: { booking_code: "MP-ABC123", check_in_at: "a", check_out_at: "b", expected_delta_cents: 0 } },
    "confirmed",
  );
  assertEquals(datas && datas.tipo === "edge" && datas.funcao, "change-booking-dates-paid");
  assertEquals(comoExecutarDaEquipe({ kind: "check_in", thread_id: THREAD, params: { booking_code: "MP-ABC123" } }, "confirmed"), null);
});

Deno.test("resumo do resultado da conversa", () => {
  assertEquals(resumoDaEquipe("reply", {}), "Mensagem enviada ao cliente.");
  assertEquals(resumoDaEquipe("return_to_mia", {}), "Conversa devolvida para a Mia, chamado encerrado.");
});

Deno.test("contexto: últimas falas, áudio transcrito, notas e reservas do Hub para o token", () => {
  const falas = Array.from({ length: 65 }, (_, i) => ({ papel: i % 2 ? "agente" : "cliente", autor: "", texto: `f${i}`, em: "t", anexos: [] }));
  falas.push({ papel: "cliente", autor: "", texto: "", em: "t", anexos: [{ tipo: "audio", transcricao: "chego às 19h" }] as never });
  const c = contextoDaConversa(
    { telefone: "5515991680394", falas, janela: { aberta: true } },
    [{ autor: "Kallef", texto: "Pare Seguro aceitou", em: "t" }],
    [
      { tipo: "hub", code: "mp-d494ec", status: "confirmed" },
      { tipo: "site", code: "251208-1234", status: "confirmed" },
    ],
  );
  assertEquals(c.falas.length, 60);
  assertEquals(c.falasOmitidas, 6);
  assertEquals(c.falas.at(-1)?.texto, "[áudio: chego às 19h]");
  assertEquals(c.falas[0].autor === "Cliente" || c.falas[0].autor === "Mia", true);
  assertEquals(c.notas[0].texto, "Pare Seguro aceitou");
  assertEquals(c.janelaAberta, true);
  assertEquals(codigosDoHub(c), ["MP-D494EC"]);
});
