import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { montarConfigPublica, pareceChaveSecreta } from "./logic.ts";

/**
 * A rota é aberta e o corpo que ela devolve é público. A asserção que importa aqui
 * é a de que nenhuma chave secreta sai, em nenhum branch.
 */

Deno.test("a public key publishable passa inteira", () => {
  const c = montarConfigPublica("pk_PLJ29q6u2ocMEQvp", null);
  assertEquals(c.public_key, "pk_PLJ29q6u2ocMEQvp");
});

Deno.test("chave secreta NÃO sai, mesmo configurada por engano", () => {
  for (const k of ["sk_test_abc123", "sk_live_abc123", "sk_abc123"]) {
    assertEquals(montarConfigPublica(k, null).public_key, "", `${k} não pode vazar`);
  }
});

Deno.test("espaço e caixa não driblam a checagem", () => {
  // Copiar do painel costuma trazer espaço junto, e ninguém garante a caixa.
  for (const k of ["  sk_live_abc  ", "SK_LIVE_ABC", "Sk_Test_Abc"]) {
    assertEquals(montarConfigPublica(k, null).public_key, "", `${k} não pode vazar`);
  }
});

Deno.test("variável ausente vira string vazia, não a palavra undefined", () => {
  assertEquals(montarConfigPublica(undefined, null).public_key, "");
});

Deno.test("a política vem sempre completa, mesmo sem app_setting", () => {
  const c = montarConfigPublica("pk_x", null);
  assertEquals(typeof c.installment_policy.maxInstallments, "number");
  assertEquals(typeof c.installment_policy.enabled, "boolean");
});

Deno.test("campo estranho no app_setting não chega ao corpo público", () => {
  // O parse remonta a política campo a campo, então isto já é verdade. O teste
  // existe para o dia em que alguém trocar o remonta por um spread.
  const c = montarConfigPublica(
    "pk_x",
    JSON.stringify({ maxInstallments: 6, secret_key: "sk_live_vazou" }),
  );
  assertEquals("secret_key" in c.installment_policy, false);
  assertEquals(JSON.stringify(c).includes("sk_live_vazou"), false);
  assertEquals(c.installment_policy.maxInstallments, 6);
});

Deno.test("pareceChaveSecreta não confunde a publishable", () => {
  assertEquals(pareceChaveSecreta("pk_live_abc"), false);
  assertEquals(pareceChaveSecreta("sk_live_abc"), true);
});

// Google Pay (08/12/2026): só aparece ligado e com o id da conta Pagar.me; em produção, com o id do Google.
Deno.test("google_pay: desligado, incompleto ou produção sem merchant_id = null", () => {
  assertEquals(montarConfigPublica("pk_x", null).google_pay, null);
  assertEquals(montarConfigPublica("pk_x", null, JSON.stringify({ enabled: false, gateway_merchant_id: "acc_a1" })).google_pay, null);
  assertEquals(montarConfigPublica("pk_x", null, JSON.stringify({ enabled: true, gateway_merchant_id: "sk_errado" })).google_pay, null);
  assertEquals(
    montarConfigPublica("pk_x", null, JSON.stringify({ enabled: true, environment: "PRODUCTION", gateway_merchant_id: "acc_a1" })).google_pay,
    null,
  );
  const ligado = montarConfigPublica(
    "pk_x",
    null,
    JSON.stringify({ enabled: true, audience: "all", environment: "PRODUCTION", merchant_id: "BCR2DN", gateway_merchant_id: "acc_a1", allowed_card_networks: ["VISA", "XPTO"] }),
  ).google_pay;
  assertEquals(ligado?.environment, "PRODUCTION");
  assertEquals(ligado?.merchant_id, "BCR2DN");
  assertEquals(ligado?.allowed_card_networks, ["VISA"]);
  assertEquals(ligado?.merchant_name, "Movepark");
});

// Google Pay só para testadores (10/12/2026): até o Google aprovar os prints, o cliente comum não vê.
Deno.test("google_pay: público testers só sai para testador; ausente vale testers", () => {
  const cfg = JSON.stringify({ enabled: true, merchant_id: "BCR2DN", gateway_merchant_id: "acc_a1" });
  assertEquals(montarConfigPublica("pk_x", null, cfg).google_pay, null);
  assertEquals(montarConfigPublica("pk_x", null, cfg, false).google_pay, null);
  assertEquals(montarConfigPublica("pk_x", null, cfg, true).google_pay?.audience, "testers");
  const todos = JSON.stringify({ enabled: true, audience: "all", gateway_merchant_id: "acc_a1" });
  assertEquals(montarConfigPublica("pk_x", null, todos, false).google_pay?.audience, "all");
});
