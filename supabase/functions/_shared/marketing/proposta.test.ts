import { assertEquals } from "jsr:@std/assert";
import { argsDaProposta, DISPATCH_TOOLS, proporDisparo, resumirProposta } from "./proposta.ts";

function ferramentas(respostas: Record<string, unknown>) {
  const chamadas: string[] = [];
  return {
    chamadas,
    tool: (nome: string) => {
      chamadas.push(nome);
      return Promise.resolve(respostas[nome] ?? {});
    },
  };
}

const SIMULACAO_OK = {
  campanha: { nome: "Abandono Pare Seguro", status: "draft", segmento: "Abandonou nas últimas 12 horas" },
  escopo: { empresa: "Pare Seguro", unidades: ["Pare Seguro GRU"] },
  bloqueios: [],
  avisos: ["A chave geral está desligada: executar agora grava as mensagens como seguradas e ninguém recebe."],
  publico: { entram_nesta_execucao: 5, processados_nesta_execucao: 5, teto_por_execucao: 50 },
  mensagens: { nesta_execucao: { email: 4, whatsapp: 0 } },
  custo: { nesta_execucao: { total_brl: 0.002236 }, ate_o_fim: { total_brl: 0.004472 }, resumo: "menos de R$ 0,01 nesta execução" },
  gasto: { custo_brl: 0, mensagens: 0 },
  disparo: { chave_ligada: false },
};
const CAMPANHA_OK = { marketing_simulate_campaign: SIMULACAO_OK };

Deno.test("disparo, chave geral e apagar template são as únicas que viram proposta", () => {
  assertEquals([...DISPATCH_TOOLS].sort(), [
    "marketing_delete_whatsapp_template",
    "marketing_run_campaign",
    "marketing_set_dispatch_enabled",
  ]);
});

Deno.test("apagar template usado por campanha ativa vira cartão sem Confirmar", async () => {
  const tool = (nome: string) =>
    Promise.resolve(
      nome === "marketing_get_whatsapp_template"
        ? { nome: "cart_tracking2", idioma: "pt_BR", status_rotulo: "aprovado", categoria: "utilidade", editavel: false, campanhas: [{ nome: "Abandono Pare Seguro", status: "running" }] }
        : null,
    );
  const r = await resumirProposta("marketing_delete_whatsapp_template", { name: "cart_tracking2" }, tool);
  assertEquals(r.problemas, ["Usado por Abandono Pare Seguro. Troque o template nessas campanhas antes de apagar."]);
  assertEquals(argsDaProposta("marketing_delete_whatsapp_template", { name: " x " }), { ok: true, args: { name: "x" } });
});

Deno.test("resumirProposta monta o cartão com o teste de mesa: estacionamento, público, custo e bloqueios", async () => {
  const t = ferramentas(CAMPANHA_OK);
  assertEquals(await resumirProposta("marketing_run_campaign", { campaign_id: "c-1" }, t.tool), {
    campanha: "Abandono Pare Seguro",
    status: "draft",
    segmento: "Abandonou nas últimas 12 horas",
    empresa: "Pare Seguro",
    unidades: ["Pare Seguro GRU"],
    publico: 5,
    processados: 5,
    teto_por_execucao: 50,
    email: 4,
    whatsapp: 0,
    custo_previsto_brl: 0.002236,
    custo_ate_o_fim_brl: 0.004472,
    custo_resumo: "menos de R$ 0,01 nesta execução",
    gasto_brl: 0,
    disparo_ligado: false,
    avisos: SIMULACAO_OK.avisos,
    problemas: [],
  });
  assertEquals(t.chamadas, ["marketing_simulate_campaign"]);
});

Deno.test("resumirProposta da chave geral mostra o pedido, o motivo e o estado de agora", async () => {
  const t = ferramentas({ marketing_get_dispatch_config: { enabled: false } });
  assertEquals(
    await resumirProposta("marketing_set_dispatch_enabled", { enabled: true, reason: "dezembro" }, t.tool),
    { ligar: true, motivo: "dezembro", disparo_ligado_agora: false },
  );
});

Deno.test("argsDaProposta guarda só o que cada tool aceita", () => {
  assertEquals(argsDaProposta("marketing_run_campaign", { campaign_id: "c-1", limit: 5, extra: "x" }), {
    ok: true,
    args: { campaign_id: "c-1", limit: 5 },
  });
  assertEquals(argsDaProposta("marketing_run_campaign", {}).ok, false);
  assertEquals(argsDaProposta("marketing_set_dispatch_enabled", { enabled: true }).ok, false);
  assertEquals(argsDaProposta("marketing_set_dispatch_enabled", { enabled: false, reason: " pausa " }), {
    ok: true,
    args: { enabled: false, reason: "pausa" },
  });
  assertEquals(argsDaProposta("marketing_save_segment", {}).ok, false);
});

Deno.test("proporDisparo grava a proposta e não chama a tool de disparo", async () => {
  const t = ferramentas(CAMPANHA_OK);
  const gravadas: unknown[] = [];
  const r = await proporDisparo("marketing_run_campaign", { campaign_id: "c-1" }, {
    tool: t.tool,
    gravar: (linha) => {
      gravadas.push(linha);
      return Promise.resolve("p-1");
    },
  });
  assertEquals(t.chamadas.includes("marketing_run_campaign"), false);
  assertEquals(r.status, "proposta");
  assertEquals(r.proposta_id, "p-1");
  assertEquals((gravadas[0] as { status: string }).status, "proposed");
  assertEquals((gravadas[0] as { args: unknown }).args, { campaign_id: "c-1" });
});

Deno.test("campanha sem estacionamento vira proposta bloqueada", async () => {
  const t = ferramentas({
    ...CAMPANHA_OK,
    marketing_simulate_campaign: { ...SIMULACAO_OK, bloqueios: ["A campanha não tem estacionamento."] },
  });
  const gravadas: Array<{ status: string }> = [];
  const r = await proporDisparo("marketing_run_campaign", { campaign_id: "c-1" }, {
    tool: t.tool,
    gravar: (linha) => {
      gravadas.push(linha);
      return Promise.resolve("p-2");
    },
  });
  assertEquals(gravadas[0].status, "blocked");
  assertEquals(String(r.aviso).includes("problemas"), true);
});

Deno.test("argumento faltando volta como erro ao agente e não grava nada", async () => {
  let gravou = false;
  const r = await proporDisparo("marketing_set_dispatch_enabled", { enabled: true }, {
    tool: ferramentas({}).tool,
    gravar: () => {
      gravou = true;
      return Promise.resolve("x");
    },
  });
  assertEquals(gravou, false);
  assertEquals(r, { ok: false, erro: "Falta dizer se liga ou desliga, e o motivo." });
});
