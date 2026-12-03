// Perguntas automáticas com a marca da unidade (03/12/2026).

import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { linhaDaComodidade, linhaDoTipo, marcaDaUnidade, perguntasAuto } from "./marca.ts";

Deno.test("marcaDaUnidade: a parte antes de ' - ' no nome público, senão a empresa", () => {
  assertEquals(
    marcaDaUnidade("Pare Seguro - Estacionamento Aeroporto Guarulhos", "Pare Seguro Ltda"),
    "Pare Seguro",
  );
  assertEquals(marcaDaUnidade(null, "Aeropark"), "Aeropark");
  assertEquals(marcaDaUnidade(null, null), "este estacionamento");
});

// Regressão: a ficha da Pare Seguro perguntava "Onde fica o estacionamento Aeroporto de
// Guarulhos?", com o nome interno da unidade no lugar da marca.
Deno.test("perguntasAuto: a marca entra na pergunta, nunca o nome do aeroporto", () => {
  const p = perguntasAuto("Pare Seguro");
  assertEquals(p.endereco, "Onde fica o estacionamento Pare Seguro?");
  assertEquals(p.horario, "Qual o horário de funcionamento do estacionamento Pare Seguro?");
  assertEquals(p.estadiaMinima, "Existe estadia mínima no estacionamento Pare Seguro?");
  assertEquals(perguntasAuto("este estacionamento").estadiaMinima, "Existe estadia mínima neste estacionamento?");
});

// Regressão: "Vaga Descoberta, 1956 vagas — a partir de R$ 15,90/dia", com preço de catálogo
// abaixo da estadia mínima e travessão.
Deno.test("linhaDoTipo e linhaDaComodidade: sem preço e sem travessão", () => {
  assertEquals(linhaDoTipo("Vaga Descoberta", 1956), "• Vaga Descoberta: 1.956 vagas");
  assertEquals(linhaDoTipo("Valet", null), "• Valet");
  assertEquals(
    linhaDaComodidade("Vagas para motos", "A moto fica presa com corrente."),
    "• Vagas para motos: A moto fica presa com corrente.",
  );
});
