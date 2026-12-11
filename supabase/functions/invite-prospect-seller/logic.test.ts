import { assertEquals } from "jsr:@std/assert";
import { fallbackLinkType, grantErrorMessage, parseSellerInviteInput } from "./logic.ts";

Deno.test("parseSellerInviteInput: normaliza o e-mail", () => {
  assertEquals(parseSellerInviteInput({ email: "  Vendas@Exemplo.COM " }), {
    ok: true,
    email: "vendas@exemplo.com",
  });
});

Deno.test("parseSellerInviteInput: recusa vazio, texto sem @ e corpo ausente", () => {
  for (const body of [{ email: "" }, { email: "sem-arroba" }, null, {}]) {
    assertEquals(parseSellerInviteInput(body).ok, false);
  }
});

Deno.test("fallbackLinkType: conta que já existe cai para magiclink", () => {
  assertEquals(fallbackLinkType(true), "magiclink");
  assertEquals(fallbackLinkType(false), null);
});

Deno.test("grantErrorMessage: códigos conhecidos viram texto da tela", () => {
  assertEquals(grantErrorMessage({ code: "PERM1" }), "Só a equipe Movepark dá acesso de vendedor.");
  assertEquals(grantErrorMessage({ code: "P0002" }), "Nenhuma conta com esse e-mail.");
  assertEquals(grantErrorMessage({ code: "X", message: "outro" }), "outro");
  assertEquals(grantErrorMessage(null), "Não deu para dar o acesso.");
});
