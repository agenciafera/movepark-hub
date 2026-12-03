import { assert, assertEquals, assertRejects } from "jsr:@std/assert";
import type { Canvas } from "./engine.ts";
import { enviosDoCaminho } from "./engine.ts";
import { type DadosDaSimulacao, enviarTeste, mascararEmail, montarSimulacao, nomeCurto } from "./simulate.ts";
import { RunError } from "./run.ts";

// Abandono: e-mail na hora, espera 24h, condição "ainda não comprou", segundo e-mail.
const FLUXO: Canvas = {
  nodes: [
    { id: "t", type: "trigger", data: { modo: "continua" } },
    { id: "e1", type: "email", data: { subject: "{{nome}}, sua vaga ficou para trás", body: "<p>Oi {{nome}}</p>" } },
    { id: "w", type: "wait", data: { hours: 24 } },
    { id: "c", type: "condition", data: { field: "bookings_count", op: "eq", value: 0 } },
    { id: "e2", type: "email", data: { subject: "Última chamada", body: "<p>Ainda dá</p>" } },
    { id: "x", type: "exit" },
  ],
  edges: [
    { from: "t", to: "e1" },
    { from: "e1", to: "w" },
    { from: "w", to: "c" },
    { from: "c", to: "e2", branch: "yes" },
    { from: "c", to: "x", branch: "no" },
  ],
};

const pessoa = (i: number, extra: Record<string, unknown> = {}) => ({
  contact_id: `c-${i}`,
  contact_key: `p${i}@ex.com`,
  display_name: `Pessoa ${i} Silva`,
  email: `p${i}@ex.com`,
  phone: null,
  email_consent: true,
  whatsapp_consent: false,
  email_suppressed: false,
  whatsapp_suppressed: false,
  location_name: "Pare Seguro GRU",
  doc: { display_name: `Pessoa ${i} Silva`, bookings_count: 0 },
  ...extra,
});

function dados(over: Partial<DadosDaSimulacao> = {}): DadosDaSimulacao {
  return {
    campaign: { id: "camp", name: "Abandono", status: "draft", send_cap: 200, segment_id: "seg", segment_name: "Abandonou" },
    canvas: FLUXO,
    scope: { problem: null, company_name: "Pare Seguro", locations: [{ id: "l1", name: "Pare Seguro GRU" }] },
    already_enrolled: 0,
    eligible_total: 3,
    run_cap: 50,
    contacts: [pessoa(1), pessoa(2), pessoa(3, { email_consent: false })],
    by_location: [{ location_id: "l1", name: "Pare Seguro GRU", pessoas: 3 }],
    due: [],
    spent: { mensagens: 0, email: 0, whatsapp: 0, custo_brl: 0 },
    dispatch: { enabled: false, daily_cap: 200, sent_today: 0, test_recipient: null, test_addresses: ["kallef@orbitaldev.com.br"] },
    cost_basis: { email_usd_por_mil: 0.1, whatsapp_marketing_usd: 0.0625, dolar_brl: 5.5912, cotacao_em: "2026-12-02" },
    ...over,
  };
}

Deno.test("caminho do fluxo pula a espera e segue a condição com o documento de agora", () => {
  assertEquals(enviosDoCaminho(FLUXO, null, { bookings_count: 0 }).map((n) => n.id), ["e1", "e2"]);
  assertEquals(enviosDoCaminho(FLUXO, null, { bookings_count: 1 }).map((n) => n.id), ["e1"]);
  assertEquals(enviosDoCaminho(FLUXO, "e1", { bookings_count: 0 }).map((n) => n.id), ["e2"]);
});

Deno.test("simulação conta quem recebe, quem fica de fora e o custo", () => {
  const s = montarSimulacao(dados());
  assertEquals(s.pode_executar, true);
  assertEquals(s.escopo.empresa, "Pare Seguro");
  assertEquals(s.publico.entram_nesta_execucao, 3);
  assertEquals(s.mensagens.nesta_execucao, { email: 2, whatsapp: 0 });
  assertEquals(s.mensagens.ate_o_fim, { email: 4, whatsapp: 0 });
  assertEquals(s.envios.find((l) => l.node_id === "e1")?.seguradas, { "sem consentimento de e-mail": 1 });
  assertEquals(s.custo.nesta_execucao.total_brl, 0.001118);
  assertEquals(
    s.custo.resumo,
    "menos de R$ 0,01 nesta execução (2 e-mails e 0 WhatsApp). Até o fim do fluxo: menos de R$ 0,01.",
  );
  assertEquals(s.pessoas[0], {
    nome: "Pessoa S.",
    email: "p***@ex.com",
    unidade: "Pare Seguro GRU",
    nesta_execucao: "E-mail: Pessoa, sua vaga ficou para trás",
  });
  assertEquals(s.exemplo?.subject, "Pessoa, sua vaga ficou para trás");
  assert(s.avisos.some((a) => a.includes("chave geral está desligada")));
  assert(s.avisos.some((a) => a.includes("contínua")));
});

Deno.test("sem estacionamento a simulação bloqueia a execução", () => {
  const s = montarSimulacao(dados({
    scope: { problem: "A campanha não tem estacionamento.", company_name: null, locations: [] },
    eligible_total: 0,
    contacts: [],
  }));
  assertEquals(s.pode_executar, false);
  assertEquals(s.bloqueios[0], "A campanha não tem estacionamento.");
});

Deno.test("público acima do teto por execução bloqueia e diz como dividir", () => {
  const s = montarSimulacao(dados({ eligible_total: 60, run_cap: 50 }));
  assertEquals(s.pode_executar, false);
  assert(s.bloqueios.some((b) => b.includes("60 pessoas") && b.includes("teto de 50")));
});

Deno.test("teto do dia segura o excedente e avisa", () => {
  const s = montarSimulacao(dados({
    dispatch: { enabled: true, daily_cap: 10, sent_today: 9, test_recipient: null, test_addresses: [] },
  }));
  assertEquals(s.mensagens.nesta_execucao.email, 1);
  assert(s.avisos.some((a) => a.includes("teto do dia segura 1")));
});

Deno.test("quem já está na campanha com passo vencido anda a partir de onde parou", () => {
  const s = montarSimulacao(dados({
    eligible_total: 0,
    contacts: [],
    due: [pessoa(9, { current_node_id: "w" })],
  }));
  assertEquals(s.mensagens.nesta_execucao.email, 1);
  assertEquals(s.envios[0].node_id, "e2");
});

Deno.test("mascara e-mail e nome", () => {
  assertEquals(mascararEmail("kallef@orbitaldev.com.br"), "ka***@orbitaldev.com.br");
  assertEquals(mascararEmail("a@b.co"), "a***@b.co");
  assertEquals(mascararEmail(null), null);
  assertEquals(nomeCurto("Maria da Silva"), "Maria S.");
  assertEquals(nomeCurto(""), "Sem nome");
});

function bancoDoTeste(d: DadosDaSimulacao, extra: { telefones?: string; catalogo?: unknown[] } = {}) {
  const auditoria: unknown[] = [];
  return {
    auditoria,
    rpc: (fn: string, args: Record<string, unknown>) => {
      if (fn === "marketing_simulate_campaign") return Promise.resolve({ data: d, error: null });
      if (fn === "marketing_audit_write") auditoria.push(args);
      return Promise.resolve({ data: null, error: null });
    },
    // Cadeia genérica: app_setting devolve o remetente; location e coupon, nada (sem unidade e
    // sem cupom, o contexto do e-mail fica vazio).
    from: (t: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "in", "is", "eq"]) q[m] = () => q;
      q.then = (ok: (v: unknown) => void) =>
        ok({
          data: t === "app_setting"
            ? [
              { key: "marketing_email_from", value: "Movepark <ofertas@movepark.co>" },
              { key: "marketing_test_phones", value: extra.telefones ?? "" },
            ]
            : t === "whatsapp_template"
            ? (extra.catalogo ?? [])
            : [],
          error: null,
        });
      return q;
    },
  };
}

const ator = { kind: "hub_admin" as const, id: "u-1", label: "kallef" };

Deno.test("envio de teste recusa endereço fora da lista interna", async () => {
  const db = bancoDoTeste(dados());
  const enviados: string[] = [];
  const e = await assertRejects(
    () =>
      enviarTeste(db, "camp", {
        para: "cliente@gmail.com",
        actor: ator,
        deps: { sendEmail: (a) => (enviados.push(a.to), Promise.resolve({ ok: true })), siteUrl: () => "https://movepark.co" },
      }),
    RunError,
  );
  assertEquals(e.status, 403);
  assertEquals(enviados, []);
});

Deno.test("envio de teste manda os e-mails do caminho para o endereço interno, sem token de descadastro", async () => {
  const db = bancoDoTeste(dados());
  const envios: Array<{ to: string; subject: string; html: string; headers?: Record<string, string> }> = [];
  const r = await enviarTeste(db, "camp", {
    para: "KALLEF@orbitaldev.com.br",
    actor: ator,
    deps: {
      sendEmail: (a) => (envios.push(a), Promise.resolve({ ok: true })),
      siteUrl: () => "https://movepark.co",
    },
  });
  assertEquals(envios.map((e) => e.to), ["kallef@orbitaldev.com.br", "kallef@orbitaldev.com.br"]);
  assertEquals(envios[0].subject, "[Teste] Pessoa, sua vaga ficou para trás");
  assert(envios[0].html.includes('href="https://movepark.co/descadastro"'));
  assert(envios[0].html.includes("Você recebeu este e-mail porque aceitou receber ofertas"));
  assertEquals(envios[0].headers, undefined);
  assertEquals(r.enviados.length, 2);
  assertEquals(db.auditoria.length, 1);
});

Deno.test("envio de teste usa de exemplo quem receberia o e-mail", async () => {
  const db = bancoDoTeste(dados({ contacts: [pessoa(7, { email: null }), pessoa(8)] }));
  const envios: Array<{ subject: string }> = [];
  const r = await enviarTeste(db, "camp", {
    actor: ator,
    deps: { sendEmail: (a) => (envios.push(a), Promise.resolve({ ok: true })), siteUrl: () => "" },
  });
  assertEquals(r.contato_de_exemplo, "Pessoa S.");
  assertEquals(envios[0].subject, "[Teste] Pessoa, sua vaga ficou para trás");
});

Deno.test("envio de teste recusa campanha sem estacionamento", async () => {
  const db = bancoDoTeste(dados({ scope: { problem: "A campanha não tem estacionamento.", company_name: null, locations: [] } }));
  const e = await assertRejects(
    () => enviarTeste(db, "camp", { actor: ator, deps: { sendEmail: () => Promise.resolve({ ok: true }), siteUrl: () => "" } }),
    RunError,
  );
  assertEquals(e.status, 409);
});

Deno.test("cupom que não vale bloqueia a execução", () => {
  const s = montarSimulacao(dados(), { cuponsInvalidos: ["SUMIU"] });
  assertEquals(s.pode_executar, false);
  assert(s.bloqueios.some((b) => b.includes("SUMIU")));
});

Deno.test("exemplo do e-mail vem montado pelo montador, com o parceiro no topo", () => {
  const s = montarSimulacao(dados(), { ctx: { parceiro: { name: "Pare Seguro", logo: null }, unidades: [], fotos: [] } });
  assert(String(s.exemplo?.body).includes("<!doctype html>"));
  assert(String(s.exemplo?.body).includes("Pare Seguro"));
});

// ── WhatsApp ──────────────────────────────────────────────────────────────────
import { variaveisDoTemplate } from "./whatsapp.ts";

const COMPONENTES_ABANDONO = [
  { type: "HEADER", format: "TEXT", text: "Ei {{1}}, tudo certo?", example: { header_text: ["Pedro"] } },
  { type: "BODY", text: "Você começou uma reserva na *{{1}}*: {{2}}", example: { body_text: [["Meta Park", "https://x"]] } },
];
const TEMPLATE_ABANDONO = {
  name: "cart_tracking2",
  language: "pt_BR",
  status: "APPROVED",
  category: "UTILITY",
  components: COMPONENTES_ABANDONO,
  variables: variaveisDoTemplate(COMPONENTES_ABANDONO),
};
const FLUXO_WHATS: Canvas = {
  nodes: [
    { id: "t", type: "trigger", data: { modo: "continua" } },
    {
      id: "wa",
      type: "whatsapp",
      // Valores fixos no corpo: o banco falso não devolve unidade, e a marca e o link vêm dela.
      data: { template: "cart_tracking2", header_params: ["{{nome}}"], params: ["Pare Seguro", "https://movepark.co/x"] },
    },
    { id: "x", type: "exit" },
  ],
  edges: [{ from: "t", to: "wa" }, { from: "wa", to: "x" }],
};

Deno.test("WhatsApp de teste vai só para o telefone da lista e manda cabeçalho e corpo", async () => {
  const db = bancoDoTeste(dados({ canvas: FLUXO_WHATS }), { telefones: "5541999997182", catalogo: [TEMPLATE_ABANDONO] });
  const envios: Array<Record<string, unknown>> = [];
  const r = await enviarTeste(db, "camp", {
    canal: "whatsapp",
    actor: ator,
    deps: {
      sendEmail: () => Promise.resolve({ ok: true }),
      sendWhatsAppTemplate: (a) => (envios.push(a as unknown as Record<string, unknown>), Promise.resolve({ ok: true, wamid: "w" })),
      siteUrl: () => "",
    },
  });
  assertEquals(envios.length, 1);
  assertEquals(envios[0].to, "5541999997182");
  assertEquals(envios[0].template, "cart_tracking2");
  assertEquals(envios[0].headerParams, ["Pessoa"]);
  assertEquals(r.whatsapp.para, "final 7182");
  assertEquals(r.whatsapp.enviados[0].texto.startsWith("Ei Pessoa, tudo certo?"), true);
  assertEquals(r.enviados, []);
});

Deno.test("WhatsApp de teste recusa telefone fora da lista", async () => {
  const db = bancoDoTeste(dados({ canvas: FLUXO_WHATS }), { telefones: "5541999997182", catalogo: [TEMPLATE_ABANDONO] });
  const enviados: unknown[] = [];
  const e = await assertRejects(
    () =>
      enviarTeste(db, "camp", {
        canal: "whatsapp",
        telefone: "11988887777",
        actor: ator,
        deps: {
          sendEmail: () => Promise.resolve({ ok: true }),
          sendWhatsAppTemplate: (a) => (enviados.push(a), Promise.resolve({ ok: true })),
          siteUrl: () => "",
        },
      }),
    RunError,
  );
  assertEquals(e.status, 403);
  assertEquals(enviados, []);
});

Deno.test("teste de mesa: WhatsApp de utilidade custa a tabela de utilidade e template pausado bloqueia", () => {
  const comWhats = dados({
    canvas: FLUXO_WHATS,
    contacts: [pessoa(1, { phone: "11999990001", whatsapp_consent: true })],
    eligible_total: 1,
  });
  const ok = montarSimulacao(comWhats, { catalogoWhats: [TEMPLATE_ABANDONO] });
  assertEquals(ok.pode_executar, true);
  assertEquals(ok.mensagens.nesta_execucao.whatsapp, 1);
  assertEquals(ok.custo.nesta_execucao.whatsapp_brl, 0.03802);
  assertEquals(ok.envios[0].categoria, "utilidade");
  assertEquals(ok.exemplo?.channel, "whatsapp");

  const pausado = montarSimulacao(comWhats, { catalogoWhats: [{ ...TEMPLATE_ABANDONO, status: "PAUSED" }] });
  assertEquals(pausado.pode_executar, false);
  assertEquals(pausado.bloqueios.some((b) => b.includes("pausado")), true);
});

Deno.test("WhatsApp de teste sem ninguém no público usa a pessoa de exemplo, nunca variável vazia", async () => {
  const db = bancoDoTeste(dados({ canvas: FLUXO_WHATS, contacts: [], due: [], eligible_total: 0 }), {
    telefones: "5541999997182",
    catalogo: [TEMPLATE_ABANDONO],
  });
  const envios: Array<Record<string, unknown>> = [];
  const r = await enviarTeste(db, "camp", {
    canal: "whatsapp",
    actor: ator,
    deps: {
      sendEmail: () => Promise.resolve({ ok: true }),
      sendWhatsAppTemplate: (a) => (envios.push(a as unknown as Record<string, unknown>), Promise.resolve({ ok: true })),
      siteUrl: () => "",
    },
  });
  assertEquals(envios[0].headerParams, ["Maria"]);
  assertEquals(r.whatsapp.enviados.length, 1);
});

Deno.test("teste de mesa: variável vazia para a pessoa fica de fora com o motivo", () => {
  const fluxo: Canvas = {
    ...FLUXO_WHATS,
    nodes: FLUXO_WHATS.nodes.map((n) =>
      n.id === "wa" ? { ...n, data: { ...n.data, params: ["{{estacionamento}}", "https://movepark.co/x"] } } : n
    ),
  };
  // Sem unidade no contexto, {{estacionamento}} sai vazio.
  const s = montarSimulacao(
    dados({ canvas: fluxo, contacts: [pessoa(1, { phone: "11999990001", whatsapp_consent: true })], eligible_total: 1 }),
    { catalogoWhats: [TEMPLATE_ABANDONO] },
  );
  assertEquals(s.mensagens.nesta_execucao.whatsapp, 0);
  assertEquals(s.envios[0].seguradas, { "sem valor para corpo {{1}}": 1 });
});
