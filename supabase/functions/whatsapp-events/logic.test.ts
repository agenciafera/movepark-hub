import { assertEquals } from "jsr:@std/assert";
import { tokenConfere } from "./logic.ts";

Deno.test("tokenConfere: só o token certo entra, e sem token configurado ninguém entra", () => {
  assertEquals(tokenConfere("abc123", "abc123"), true);
  assertEquals(tokenConfere("abc124", "abc123"), false);
  assertEquals(tokenConfere("abc", "abc123"), false);
  assertEquals(tokenConfere("", ""), false);
  assertEquals(tokenConfere("qualquer", ""), false);
});
