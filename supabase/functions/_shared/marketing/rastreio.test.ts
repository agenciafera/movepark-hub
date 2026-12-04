import { assertEquals, assertMatch, assertNotEquals } from "jsr:@std/assert";
import { ehDescadastro, novoCodigo, rastrearEmail, rastrearWhatsApp } from "./rastreio.ts";
import type { WhatsAppMontado } from "./whatsapp.ts";

const BASE = "https://movepark.co";

/** Códigos previsíveis para o teste conferir a troca. */
function sequencia() {
  let i = 0;
  return () => `Cod${String(i++).padStart(7, "0")}`;
}

Deno.test("o código tem 10 letras e números e muda a cada sorteio", () => {
  const a = novoCodigo();
  const b = novoCodigo();
  assertMatch(a, /^[A-Za-z0-9]{10}$/);
  assertNotEquals(a, b);
});

Deno.test("o sorteio descarta byte acima de 247 para não pender para as primeiras letras", () => {
  // 255 e 248 são descartados; 0 vira A, 61 vira 9, 62 volta para A.
  const bytes = () => new Uint8Array([255, 248, 0, 61, 62, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  assertEquals(novoCodigo(bytes), "A9ABCDEFGH");
});

Deno.test("e-mail: troca os links, repete o código da mesma URL e guarda a URL desescapada", () => {
  const html =
    '<html><body><a href="https://movepark.co/estacionamentos/a?x=1&amp;y=2">Garantir</a>' +
    '<a href="https://movepark.co/estacionamentos/a?x=1&amp;y=2">de novo</a>' +
    '<a href="https://instagram.com/movepark">Insta</a></body></html>';
  const r = rastrearEmail(html, BASE, sequencia());
  assertEquals(r.links, [
    { code: "Cod0000000", url: "https://movepark.co/estacionamentos/a?x=1&y=2", position: 0 },
    { code: "Cod0000001", url: "https://instagram.com/movepark", position: 1 },
  ]);
  assertEquals(r.html.includes('href="https://movepark.co/r/Cod0000000">Garantir'), true);
  assertEquals(r.html.includes('href="https://movepark.co/r/Cod0000000">de novo'), true);
  assertEquals(r.html.includes("instagram.com"), false);
});

Deno.test("e-mail: o descadastro, o mailto e o tel ficam como estão", () => {
  const html =
    '<body><a href="https://movepark.co/descadastro?t=abc">Descadastrar</a>' +
    '<a href="mailto:contato@movepark.co">e-mail</a><a href="tel:+5511999999999">ligar</a></body>';
  const r = rastrearEmail(html, BASE, sequencia());
  assertEquals(r.links, []);
  assertEquals(r.html.includes('href="https://movepark.co/descadastro?t=abc"'), true);
  assertEquals(r.html.includes('href="mailto:contato@movepark.co"'), true);
});

Deno.test("e-mail: o pixel entra antes do fim do corpo, com o próprio código", () => {
  const r = rastrearEmail("<html><body><p>Oi</p></body></html>", BASE, sequencia());
  assertEquals(r.trackCode, "Cod0000000");
  assertEquals(
    r.html,
    '<html><body><p>Oi</p><img src="https://movepark.co/o/Cod0000000" width="1" height="1" alt="" ' +
      'style="display:block;width:1px;height:1px;border:0;" /></body></html>',
  );
});

Deno.test("e-mail sem body ganha o pixel no fim", () => {
  const r = rastrearEmail("<p>Oi</p>", BASE, sequencia());
  assertEquals(
    r.html.endsWith(
      '/o/Cod0000000" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;" />',
    ),
    true,
  );
});

Deno.test("descadastro é reconhecido pela página e pela Edge", () => {
  assertEquals(ehDescadastro("https://movepark.co/descadastro?t=1"), true);
  assertEquals(
    ehDescadastro("https://x.supabase.co/functions/v1/marketing-unsubscribe?t=1&c=email"),
    true,
  );
  assertEquals(ehDescadastro("https://movepark.co/destinos"), false);
});

const montado: WhatsAppMontado = {
  template: "cart_tracking2",
  language: "pt_BR",
  headerParams: ["Lia"],
  bodyParams: ["Abbapark", "https://movepark.co/estacionamentos/aeroporto-curitiba/abbapark"],
  buttonParams: [{ index: 0, params: ["estacionamentos/aeroporto-curitiba/abbapark"] }],
  texto:
    "Ei Lia, tudo certo?\n\nPercebemos que você começou uma reserva na *Abbapark*. Segue o link: " +
    "https://movepark.co/estacionamentos/aeroporto-curitiba/abbapark",
  categoria: "utilidade",
  vazias: [],
};

Deno.test("WhatsApp: a URL do corpo vira rastreada, no parâmetro e no texto guardado", () => {
  const r = rastrearWhatsApp(montado, BASE, sequencia());
  assertEquals(r.links, [
    {
      code: "Cod0000000",
      url: "https://movepark.co/estacionamentos/aeroporto-curitiba/abbapark",
      position: 0,
    },
  ]);
  assertEquals(r.montado.bodyParams, ["Abbapark", "https://movepark.co/r/Cod0000000"]);
  assertEquals(r.montado.headerParams, ["Lia"]);
  assertEquals(r.montado.texto.endsWith("Segue o link: https://movepark.co/r/Cod0000000"), true);
});

Deno.test("WhatsApp: sufixo de botão de URL não é URL inteira e fica como está", () => {
  const r = rastrearWhatsApp(montado, BASE, sequencia());
  assertEquals(r.montado.buttonParams, [
    { index: 0, params: ["estacionamentos/aeroporto-curitiba/abbapark"] },
  ]);
});

Deno.test("WhatsApp sem link não gera código", () => {
  const r = rastrearWhatsApp(
    { ...montado, bodyParams: ["Abbapark", "amanhã"], texto: "oi" },
    BASE,
    sequencia(),
  );
  assertEquals(r.links, []);
  assertEquals(r.montado.texto, "oi");
});
