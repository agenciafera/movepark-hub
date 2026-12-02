import { assertEquals } from "jsr:@std/assert";
import { BASE_PADRAO, custoPorMensagem, custoPrevisto, lerBaseDeCusto, reais } from "./custo.ts";

Deno.test("e-mail custa US$ 0,10 por mil no câmbio da base", () => {
  // 0,10 / 1000 x 5,5912 = 0,00055912, arredondado em 6 casas.
  assertEquals(custoPorMensagem("email", BASE_PADRAO), 0.000559);
});

Deno.test("WhatsApp de campanha custa a categoria marketing", () => {
  // 0,0625 x 5,5912 = 0,34945
  assertEquals(custoPorMensagem("whatsapp", BASE_PADRAO), 0.34945);
});

Deno.test("previsão soma os dois canais", () => {
  const c = custoPrevisto({ email: 32, whatsapp: 2 }, BASE_PADRAO);
  assertEquals(c.email_brl, 0.017888);
  assertEquals(c.whatsapp_brl, 0.6989);
  assertEquals(c.total_brl, 0.716788);
});

Deno.test("base em texto JSON é lida, campo quebrado cai no padrão", () => {
  const b = lerBaseDeCusto(JSON.stringify({ dolar_brl: 6, email_usd_por_mil: "x", cotacao_em: "2027-01-02" }));
  assertEquals(b.dolar_brl, 6);
  assertEquals(b.email_usd_por_mil, BASE_PADRAO.email_usd_por_mil);
  assertEquals(b.cotacao_em, "2027-01-02");
  assertEquals(lerBaseDeCusto("não é json").dolar_brl, BASE_PADRAO.dolar_brl);
  assertEquals(lerBaseDeCusto(null).whatsapp_marketing_usd, BASE_PADRAO.whatsapp_marketing_usd);
});

Deno.test("valor abaixo de um centavo não vira R$ 0,00", () => {
  assertEquals(reais(0.000559), "menos de R$ 0,01");
  assertEquals(reais(0), "R$ 0,00");
  assertEquals(reais(0.716788), "R$ 0,72");
});
