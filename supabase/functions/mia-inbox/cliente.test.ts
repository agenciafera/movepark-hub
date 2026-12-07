import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { pistasDoCliente, tipoDeVinculo } from "./cliente.ts";

Deno.test("pistas: e-mail, código do Hub e pedido do site, só do cliente", () => {
  const p = pistasDoCliente([
    { papel: "cliente", texto: "Meu e-mail é Flavio.Celso@Hotmail.com." },
    { papel: "cliente", texto: "reserva mp-dc8c9e e o pedido 261129-0013" },
    { papel: "agente", texto: "Pode mandar para contato@movepark.co ou MP-AAAAAA" },
  ]);
  assertEquals(p.emails, ["flavio.celso@hotmail.com"]);
  assertEquals(p.reservas, ["MP-DC8C9E", "261129-0013"]);
});

Deno.test("pistas: nada inventado de texto comum", () => {
  assertEquals(pistasDoCliente([{ papel: "cliente", texto: "quero cancelar, paguei 120,00 dia 12/11" }]), {
    emails: [],
    reservas: [],
  });
});

Deno.test("tipo de vínculo só aceita a lista", () => {
  assertEquals(tipoDeVinculo("email"), "email");
  assertEquals(tipoDeVinculo("profile"), null);
});
