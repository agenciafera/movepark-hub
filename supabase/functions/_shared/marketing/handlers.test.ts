import { assertEquals, assertRejects } from "jsr:@std/assert";
import { callMarketing } from "./handlers.ts";

const ator = { kind: "api_key" as const, id: "k-1", label: "Claude marketing (MCP)" };

type Chamada = { fn: string; args: Record<string, unknown> };

function bancoFalso(respostas: Record<string, unknown> = {}) {
  const chamadas: Chamada[] = [];
  return {
    chamadas,
    rpc: (fn: string, args: Record<string, unknown> = {}) => {
      chamadas.push({ fn, args });
      return Promise.resolve({ data: fn in respostas ? respostas[fn] : null, error: null });
    },
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "is", "in", "order", "limit"]) q[m] = () => q;
      q.maybeSingle = () => Promise.resolve({ data: null, error: null });
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok);
      return q;
    },
  };
}

const semAviso = { alertarDisparoLigado: () => Promise.resolve() };

Deno.test("get_rfm repassa unidades e janela", async () => {
  const db = bancoFalso({ marketing_rfm_overview: { totals: {} } });
  await callMarketing(db, ator, "marketing_get_rfm", { location_ids: ["l-1"], window_days: 180 }, semAviso);
  assertEquals(db.chamadas[0], {
    fn: "marketing_rfm_overview",
    args: { p_location_ids: ["l-1"], p_window_days: 180 },
  });
});

Deno.test("preview_segment com problema não consulta a base", async () => {
  const db = bancoFalso({ marketing_validate_definition: ['campo desconhecido "x"'] });
  const r = await callMarketing(db, ator, "marketing_preview_segment", {
    definition: { match: "all", rules: [{ field: "x", op: "eq", value: 1 }] },
  }, semAviso) as { problems: string[]; preview: unknown };
  assertEquals(r.problems.length, 1);
  assertEquals(r.preview, null);
  assertEquals(db.chamadas.some((c) => c.fn === "marketing_segment_preview"), false);
});

Deno.test("save_segment manda o ator da chave", async () => {
  const db = bancoFalso({ marketing_save_segment: "s-1" });
  const r = await callMarketing(db, ator, "marketing_save_segment", {
    name: "Voltaram", definition: { match: "all", rules: [] },
  }, semAviso);
  assertEquals(r, { segment_id: "s-1" });
  assertEquals(db.chamadas[0].args.p_actor, { kind: "api_key", id: "k-1", label: "Claude marketing (MCP)" });
});

Deno.test("ligar a chave geral avisa a equipe com quem ligou e o motivo", async () => {
  const avisos: Array<{ actorLabel: string; reason: string }> = [];
  const db = bancoFalso({ marketing_set_dispatch_enabled: { changed: true, enabled: true } });
  await callMarketing(db, ator, "marketing_set_dispatch_enabled", { enabled: true, reason: "campanha de dezembro" }, {
    alertarDisparoLigado: (i) => {
      avisos.push(i);
      return Promise.resolve();
    },
  });
  assertEquals(avisos, [{ actorLabel: "Claude marketing (MCP)", reason: "campanha de dezembro" }]);
});

Deno.test("desligar, ou ligar o que já estava ligado, não avisa", async () => {
  let avisos = 0;
  const deps = { alertarDisparoLigado: () => { avisos += 1; return Promise.resolve(); } };
  await callMarketing(bancoFalso({ marketing_set_dispatch_enabled: { changed: true, enabled: false } }),
    ator, "marketing_set_dispatch_enabled", { enabled: false, reason: "fim" }, deps);
  await callMarketing(bancoFalso({ marketing_set_dispatch_enabled: { changed: false, enabled: true } }),
    ator, "marketing_set_dispatch_enabled", { enabled: true, reason: "de novo" }, deps);
  assertEquals(avisos, 0);
});

Deno.test("run_campaign usa o motor com o ator da chave e o limite", async () => {
  const chamadas: Array<{ id: string; limit?: number; label: string }> = [];
  await callMarketing(bancoFalso(), ator, "marketing_run_campaign", { campaign_id: "c-1", limit: 50 }, {
    ...semAviso,
    run: (_db, id, o) => {
      chamadas.push({ id, limit: o.limit, label: o.actor.label });
      return Promise.resolve({} as never);
    },
  });
  assertEquals(chamadas, [{ id: "c-1", limit: 50, label: "Claude marketing (MCP)" }]);
});

Deno.test("list_contacts sem critério explica o que falta", async () => {
  await assertRejects(
    () => callMarketing(bancoFalso(), ator, "marketing_list_contacts", {}, semAviso),
    Error,
    "Informe segment_id, definition ou rfm_segment.",
  );
});

Deno.test("tool desconhecida é recusada", async () => {
  await assertRejects(() => callMarketing(bancoFalso(), ator, "marketing_nao_existe", {}, semAviso));
});
Deno.test("oportunidades medem as jogadas numa chamada só, com as unidades", async () => {
  const db = bancoFalso({
    marketing_segment_summaries: [{ chave: "abandono_recente", publico: 5, alcance_email: 4, ticket_medio: 190.83 }],
  });
  const r = await callMarketing(db, ator, "marketing_get_opportunities", { location_ids: ["l-1"] }, semAviso) as {
    oportunidades: Array<{ chave: string }>;
  };
  assertEquals(r.oportunidades.map((o) => o.chave), ["abandono_recente"]);
  assertEquals(db.chamadas.length, 1);
  assertEquals(db.chamadas[0].args.p_location_ids, ["l-1"]);
});

Deno.test("distribuição com segmento inválido não consulta a base", async () => {
  const db = bancoFalso({ marketing_validate_definition: ['campo desconhecido "x"'] });
  const r = await callMarketing(db, ator, "marketing_get_breakdown", {
    dimension: "tarifa",
    definition: { match: "all", rules: [{ field: "x", op: "eq", value: 1 }] },
  }, semAviso) as { problems: string[] };
  assertEquals(r.problems.length, 1);
  assertEquals(db.chamadas.some((c) => c.fn === "marketing_breakdown"), false);
});

Deno.test("distribuição sem segmento vai direto, com definição nula", async () => {
  const db = bancoFalso({ marketing_breakdown: { dimensao: "aeroporto", total: 0, itens: [] } });
  await callMarketing(db, ator, "marketing_get_breakdown", { dimension: "aeroporto" }, semAviso);
  assertEquals(db.chamadas[0], {
    fn: "marketing_breakdown",
    args: { p_dimension: "aeroporto", p_definition: null, p_location_ids: null },
  });
});

Deno.test("tendência por semana é o padrão", async () => {
  const db = bancoFalso({ marketing_trend: { granularidade: "semana", serie: [] } });
  await callMarketing(db, ator, "marketing_get_trend", {}, semAviso);
  assertEquals(db.chamadas[0].args.p_granularity, "semana");
});

Deno.test("calendário não consulta o banco e traz a janela", async () => {
  const db = bancoFalso();
  const r = await callMarketing(db, ator, "marketing_get_calendar", { days: 366 }, semAviso) as {
    datas: Array<{ janela_de: string }>;
  };
  assertEquals(db.chamadas.length, 0);
  assertEquals(typeof r.datas[0]?.janela_de, "string");
});

Deno.test("resultado da campanha é o mesmo da tela, com janela de 7 dias por padrão", async () => {
  const db = bancoFalso({ marketing_campaign_results: { resultado: {} } });
  await callMarketing(db, ator, "marketing_measure_campaign", { campaign_id: "c-1" }, semAviso);
  assertEquals(db.chamadas[0], {
    fn: "marketing_campaign_results",
    args: { p_campaign_id: "c-1", p_window_days: 7 },
  });
  await callMarketing(db, ator, "marketing_measure_campaign", { campaign_id: "c-1", window_days: 14 }, semAviso);
  assertEquals(db.chamadas[1], {
    fn: "marketing_campaign_results",
    args: { p_campaign_id: "c-1", p_window_days: 14 },
  });
});

Deno.test("salvar modelo com bloco ruim devolve o problema e não grava", async () => {
  const db = bancoFalso({ marketing_save_email_model: "m-1" });
  const r = await callMarketing(db, ator, "marketing_save_email_model", {
    name: "X",
    subject: "Oi",
    blocks: [{ type: "botao", rotulo: "Ir", link: "http://x" }],
  }, semAviso);
  assertEquals(r, { ok: false, erro: "Bloco 1 (botão): o link precisa começar com https://." });
  assertEquals(db.chamadas.some((c) => c.fn === "marketing_save_email_model"), false);
});

Deno.test("salvar modelo válido grava pelo RPC auditado com o ator", async () => {
  const db = bancoFalso({ marketing_save_email_model: "m-1" });
  const r = await callMarketing(db, ator, "marketing_save_email_model", {
    name: "Abandono",
    subject: "Oi {{nome}}",
    blocks: [{ type: "titulo", texto: "Sua vaga" }],
  }, semAviso);
  assertEquals(r, { model_id: "m-1" });
  const c = db.chamadas.find((x) => x.fn === "marketing_save_email_model");
  assertEquals(c?.args.p_name, "Abandono");
  assertEquals((c?.args.p_actor as { kind: string }).kind, "api_key");
});

Deno.test("gasto da operação sai da RPC de custo", async () => {
  const db = bancoFalso({ marketing_cost_overview: { mes: { custo_brl: 0.0017 } } });
  const r = await callMarketing(db, ator, "marketing_get_costs", {}, semAviso);
  assertEquals(r, { mes: { custo_brl: 0.0017 } });
  assertEquals(db.chamadas[0].fn, "marketing_cost_overview");
});

Deno.test("apagar modelo vai pela RPC auditada com o ator", async () => {
  const db = bancoFalso();
  const r = await callMarketing(db, ator, "marketing_delete_email_model", { model_id: "m-1" }, semAviso);
  assertEquals(r, { ok: true });
  assertEquals(db.chamadas[0].fn, "marketing_delete_email_model");
  assertEquals(db.chamadas[0].args.p_model_id, "m-1");
});

Deno.test("lead de contato que não está na base é recusado com o caminho", async () => {
  const db = bancoFalso();
  await assertRejects(
    () => callMarketing(db, ator, "marketing_create_lead", { email: "ninguem@ex.com" }, semAviso),
    Error,
    "Contato não encontrado",
  );
});

Deno.test("coluna de lead desconhecida é recusada antes de gravar", async () => {
  const db = bancoFalso();
  await assertRejects(
    () => callMarketing(db, ator, "marketing_set_lead_columns", { columns: ["email", "senha"] }, semAviso),
    Error,
    "Coluna desconhecida: senha.",
  );
});

Deno.test("etapa com cor fora do formato é recusada antes de gravar", async () => {
  const db = bancoFalso();
  await assertRejects(
    () => callMarketing(db, ator, "marketing_save_lead_stages", { stages: [{ name: "Quente", color: "red", sort_order: 6 }] }, semAviso),
    Error,
    "#rrggbb",
  );
});

// Regressão de 03/12/2026: salvar só o fluxo de uma campanha pela IA apagava o segmento dela.
Deno.test("save_campaign sem segment_id mantém o segmento da campanha", async () => {
  const chamadas: Chamada[] = [];
  const db = {
    rpc: (fn: string, args: Record<string, unknown> = {}) => {
      chamadas.push({ fn, args });
      return Promise.resolve({ data: fn === "marketing_save_campaign" ? "c-1" : null, error: null });
    },
    from: (t: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "is"]) q[m] = () => q;
      q.maybeSingle = () =>
        Promise.resolve({
          data: t === "marketing_campaign" ? { segment_id: "seg-1", canvas: { nodes: [], edges: [] } } : null,
          error: null,
        });
      return q;
    },
  };
  await callMarketing(db, ator, "marketing_save_campaign", { campaign_id: "c-1", name: "Abandono", canvas: { nodes: [], edges: [] } }, semAviso);
  assertEquals(chamadas[0].args.p_segment_id, "seg-1");

  chamadas.length = 0;
  await callMarketing(db, ator, "marketing_save_campaign", { campaign_id: "c-1", name: "Abandono", segment_id: null }, semAviso);
  assertEquals(chamadas[0].args.p_segment_id, null, "segment_id null explícito continua limpando");
});

Deno.test("save_whatsapp_template aceita a categoria em maiúsculas", async () => {
  const gravados: Array<Record<string, unknown>> = [];
  const db = {
    rpc: () => Promise.resolve({ data: null, error: null }),
    from: () => {
      const q: Record<string, unknown> = {};
      q.insert = (linha: Record<string, unknown>) => {
        gravados.push(linha);
        const r: Record<string, unknown> = {};
        r.select = () => r;
        r.single = () => Promise.resolve({ data: { id: "t-1" }, error: null });
        r.then = (ok: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(ok);
        return r;
      };
      return q;
    },
  };
  await callMarketing(db, ator, "marketing_save_whatsapp_template", {
    name: "x_v1",
    category: "UTILITY",
    body: "Oi {{nome}}, sua reserva está aqui.",
    examples: { nome: "Ana" },
  }, semAviso);
  assertEquals(gravados[0].requested_category, "UTILITY");
});
