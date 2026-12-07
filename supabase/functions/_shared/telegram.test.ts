import { assertEquals, assertStringIncludes } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { avisarNoTelegram, textoDoAviso } from "./telegram.ts";

Deno.test("textoDoAviso: traz a mensagem do cliente escapada e pula campo vazio", () => {
  const t = textoDoAviso({
    titulo: "Chamado CH-1A2B3C aberto",
    mensagem: "Cobraram <duas> vezes & ninguém responde",
    campos: [["Reserva", "MP-ABC123"], ["E-mail", ""], ["Telefone", null]],
    link: "https://movepark.co/manager/conversas?c=x&y",
  });
  assertStringIncludes(t, "<b>Chamado CH-1A2B3C aberto</b>");
  assertStringIncludes(t, "<i>Cobraram &lt;duas&gt; vezes &amp; ninguém responde</i>");
  assertStringIncludes(t, "Reserva: MP-ABC123");
  assertEquals(t.includes("E-mail"), false);
  assertEquals(t.includes("Telefone"), false);
  assertStringIncludes(t, 'href="https://movepark.co/manager/conversas?c=x&amp;y"');
});

Deno.test("textoDoAviso: mensagem longa é cortada abaixo do limite do Telegram", () => {
  const t = textoDoAviso({ titulo: "x", mensagem: "a".repeat(5000), campos: [] });
  assertEquals(t.length < 4096, true);
});

Deno.test("avisarNoTelegram: sem segredos não chama a API e devolve false", async () => {
  let chamou = false;
  const ok = await avisarNoTelegram({ titulo: "x", mensagem: "y", campos: [] }, (() => {
    chamou = true;
    return Promise.resolve(new Response("{}"));
  }) as typeof fetch);
  assertEquals(ok, false);
  assertEquals(chamou, false);
});

Deno.test("avisarNoTelegram: com segredos manda HTML ao grupo e nunca lança", async () => {
  Deno.env.set("TELEGRAM_BOT_TOKEN", "123:abc");
  Deno.env.set("TELEGRAM_CHAT_ID", "-100");
  try {
    let corpo: Record<string, unknown> = {};
    const ok = await avisarNoTelegram({ titulo: "x", mensagem: "y", campos: [] }, ((_u: string, init: RequestInit) => {
      corpo = JSON.parse(String(init.body));
      return Promise.resolve(new Response("{}"));
    }) as typeof fetch);
    assertEquals(ok, true);
    assertEquals(corpo.chat_id, "-100");
    assertEquals(corpo.parse_mode, "HTML");
    const falhou = await avisarNoTelegram({ titulo: "x", mensagem: "y", campos: [] }, (() =>
      Promise.reject(new Error("rede"))) as typeof fetch);
    assertEquals(falhou, false);
  } finally {
    Deno.env.delete("TELEGRAM_BOT_TOKEN");
    Deno.env.delete("TELEGRAM_CHAT_ID");
  }
});
