import { assertEquals } from "jsr:@std/assert";
import {
  buildBodyComponents,
  buildComponents,
  buildTemplateComponents,
  componentesDoEnvio,
  sendWhatsAppTemplate,
  toWhatsAppNumber,
  whatsappConfigFromEnv,
} from "./whatsapp.ts";

Deno.test("whatsappConfigFromEnv: null sem phone id/token", () => {
  assertEquals(whatsappConfigFromEnv(() => undefined), null);
  assertEquals(whatsappConfigFromEnv((k) => (k === "WHATSAPP_OFFICIAL_TOKEN" ? "t" : undefined)), null);
});

Deno.test("whatsappConfigFromEnv: monta com defaults de versão/idioma", () => {
  const env: Record<string, string> = {
    WHATSAPP_OFFICIAL_PHONE_NUMBER_ID: "123",
    WHATSAPP_OFFICIAL_TOKEN: "tok",
  };
  const cfg = whatsappConfigFromEnv((k) => env[k]);
  assertEquals(cfg, { phoneNumberId: "123", accessToken: "tok", apiVersion: "v21.0", language: "pt_BR" });
});

Deno.test("buildBodyComponents: vazio → sem body; com params → na ordem", () => {
  assertEquals(buildBodyComponents([]), []);
  assertEquals(buildBodyComponents(["Ana", "MP-AB12"]), [
    { type: "body", parameters: [{ type: "text", text: "Ana" }, { type: "text", text: "MP-AB12" }] },
  ]);
});

Deno.test("toWhatsAppNumber: normaliza pra 55DDDNUMERO; rejeita curto", () => {
  assertEquals(toWhatsAppNumber("(11) 99999-9999"), "5511999999999");
  assertEquals(toWhatsAppNumber("5511999999999"), "5511999999999");
  assertEquals(toWhatsAppNumber("11999"), null);
  assertEquals(toWhatsAppNumber(null), null);
});

Deno.test("buildComponents: sem params de botão → só o body (template de utilidade)", () => {
  assertEquals(buildComponents(["Ana", "MP-AB12"]), [
    { type: "body", parameters: [{ type: "text", text: "Ana" }, { type: "text", text: "MP-AB12" }] },
  ]);
});

// Regressão: o template de OTP tem botão de copiar código e a Meta recusa o envio sem o parâmetro
// dele (131008). Foi o que derrubava o pedido de código do attach-identifier.
Deno.test("buildComponents: com param de botão → body + botão url no índice 0", () => {
  assertEquals(buildComponents(["123456"], ["123456"]), [
    { type: "body", parameters: [{ type: "text", text: "123456" }] },
    { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: "123456" }] },
  ]);
});

Deno.test("buildTemplateComponents: cabeçalho, corpo e botão no índice certo", () => {
  assertEquals(
    buildTemplateComponents({
      headerParams: ["Ana"],
      bodyParams: ["Pare Seguro", "https://movepark.co/x"],
      buttonParams: [{ index: 1, params: ["cupom"] }, { index: 0, params: [] }],
    }),
    [
      { type: "header", parameters: [{ type: "text", text: "Ana" }] },
      {
        type: "body",
        parameters: [{ type: "text", text: "Pare Seguro" }, { type: "text", text: "https://movepark.co/x" }],
      },
      { type: "button", sub_type: "url", index: "1", parameters: [{ type: "text", text: "cupom" }] },
    ],
  );
});

Deno.test("sendWhatsAppTemplate: manda cabeçalho e idioma do template e devolve o wamid", async () => {
  const original = globalThis.fetch;
  let corpo: Record<string, unknown> = {};
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    corpo = JSON.parse(String(init.body));
    return new Response(JSON.stringify({ messages: [{ id: "wamid.ABC" }] }), { status: 200 });
  }) as typeof fetch;
  try {
    const r = await sendWhatsAppTemplate({
      to: "11999999999",
      template: "cart_tracking2",
      headerParams: ["Ana"],
      bodyParams: ["Pare Seguro", "https://movepark.co/x"],
      language: "pt_BR",
      config: { phoneNumberId: "1", accessToken: "t", apiVersion: "v21.0", language: "en_US" },
    });
    assertEquals(r, { ok: true, wamid: "wamid.ABC" });
    const t = corpo.template as Record<string, unknown>;
    assertEquals(t.language, { code: "pt_BR" });
    assertEquals((t.components as unknown[]).length, 2);
  } finally {
    globalThis.fetch = original;
  }
});

// 13/12/2026: o "Retomar conversa" deu 100 "Parameter name is missing or empty". O modelo
// `movepark_retomar_atendimento` tem só corpo com {{nome}}, e o caminho curto descartava o nome.
Deno.test("componentesDoEnvio: corpo com variável nomeada leva o parameter_name", () => {
  assertEquals(componentesDoEnvio({ bodyParams: ["Márcio"], bodyNames: ["nome"] }), [
    { type: "body", parameters: [{ type: "text", parameter_name: "nome", text: "Márcio" }] },
  ]);
});

Deno.test("componentesDoEnvio: posicional segue sem nome e o botão do OTP continua", () => {
  assertEquals(componentesDoEnvio({ bodyParams: ["123456"], urlButtonParams: ["123456"] }), [
    { type: "body", parameters: [{ type: "text", text: "123456" }] },
    { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: "123456" }] },
  ]);
});

Deno.test("sendWhatsAppTemplate: modelo só de corpo com nome manda o parameter_name à Meta", async () => {
  const original = globalThis.fetch;
  let corpo: Record<string, unknown> = {};
  globalThis.fetch = (async (_url: string, init: RequestInit) => {
    corpo = JSON.parse(String(init.body));
    return new Response(JSON.stringify({ messages: [{ id: "wamid.R" }] }), { status: 200 });
  }) as typeof fetch;
  try {
    const r = await sendWhatsAppTemplate({
      to: "5511999983213",
      template: "movepark_retomar_atendimento",
      bodyParams: ["Márcio"],
      bodyNames: ["nome"],
      config: { phoneNumberId: "1", accessToken: "t", apiVersion: "v21.0", language: "pt_BR" },
    });
    assertEquals(r.ok, true);
    const t = corpo.template as { components: Array<{ parameters: Array<Record<string, unknown>> }> };
    assertEquals(t.components[0].parameters[0].parameter_name, "nome");
  } finally {
    globalThis.fetch = original;
  }
});
