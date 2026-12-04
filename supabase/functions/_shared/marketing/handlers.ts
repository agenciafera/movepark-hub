// MCP de marketing: execução das tools. Recebe o cliente do banco (service_role) e quem está agindo.
//
// O banco é a regra (RPCs das migrations 20261207110000 e 20261207120000). Aqui só se traduz
// argumento em chamada e se junta o que a IA precisa numa resposta. Erro de negócio das RPCs vem em
// P0001 e chega à IA com a mensagem (safeToolError no MCP). Spec: docs/specs/marketing-mcp.md § 5.
//
// Reserva do white-label não entra em nenhuma leitura: o contrato diz que esse cliente é dado do
// parceiro (reservas-wl-no-hub.md § 3.4). Tudo aqui lê marketing_* e booking.

import { validateCanvas } from "./canvas.ts";
import { type Canvas, renderMergeTags } from "./engine.ts";
import { type Actor, actorJson, runCampaign } from "./run.ts";
import { enviarTeste, previaDoEmail, simularCampanha } from "./simulate.ts";
import { hostsDeImagem, validarBlocos } from "./email-blocos.ts";
import { contextoDaCampanha, docDaCampanha, montarEmailDoNo } from "./email-dados.ts";
import { lerBaseDeCusto } from "./custo.ts";
import {
  apagarTemplate,
  type DepsDaMeta,
  detalheDoTemplate,
  duplicarTemplate,
  enviarParaAprovacao,
  lerModelo,
  salvarRascunho,
  saudeDoWhatsApp,
  type Via,
} from "./whatsapp-gestao.ts";
import {
  catalogoDoCanvas,
  lerNoWhatsApp,
  listarTemplates,
  montarWhatsApp,
  problemasDoWhatsApp,
  sincronizarTemplates,
  templateDoNo,
} from "./whatsapp.ts";
import { siteUrl } from "../email.ts";
import { calendario, hojeEmBrasilia } from "./calendario.ts";
import { oportunidadesDeHoje } from "./oportunidades.ts";

// deno-lint-ignore no-explicit-any
type Db = any;

export type MarketingDeps = {
  alertarDisparoLigado: (info: { actorLabel: string; reason: string }) => Promise<void>;
  run?: typeof runCampaign;
  simular?: typeof simularCampanha;
  testar?: typeof enviarTeste;
  sincronizarWhats?: typeof sincronizarTemplates;
  /** De onde vem a chamada, para a história do template (o assistente passa "assistente"). */
  via?: Via;
  /** Graph API da Meta (os testes trocam). */
  meta?: DepsDaMeta;
};

/** Os campos da tool (em inglês, como as outras) no formulário do Hub. */
function modeloDaTool(a: Record<string, unknown>) {
  const botoes = Array.isArray(a.buttons) ? a.buttons : [];
  return lerModelo({
    nome: a.name,
    idioma: a.language,
    // A categoria vem como a IA escrever: "utilidade", "utility" ou "UTILITY" valem o mesmo.
    categoria: ["utilidade", "utility"].includes(String(a.category ?? "").trim().toLowerCase()) ? "utilidade" : "marketing",
    cabecalho: a.header,
    corpo: a.body,
    rodape: a.footer,
    botoes: botoes.map((x) => {
      const b = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
      return {
        tipo: b.type === "url" ? "url" : b.type === "phone" ? "telefone" : "resposta",
        texto: b.text,
        url: b.url,
        telefone: b.phone,
        exemplo: b.example,
      };
    }),
    exemplos: a.examples,
  });
}

export const MARKETING_HANDLED = [
  "marketing_list_locations", "marketing_get_rfm", "marketing_get_funnel", "marketing_get_discoveries",
  "marketing_get_profiles", "marketing_list_segment_fields", "marketing_preview_segment",
  "marketing_list_segments", "marketing_list_contacts", "marketing_get_contact",
  "marketing_list_campaigns", "marketing_get_campaign", "marketing_render_message",
  "marketing_list_leads", "marketing_list_coupons", "marketing_get_dispatch_config",
  "marketing_get_opportunities", "marketing_get_breakdown", "marketing_get_trend",
  "marketing_get_calendar", "marketing_measure_campaign", "marketing_simulate_campaign",
  "marketing_list_email_models", "marketing_preview_email", "marketing_get_costs",
  "marketing_list_whatsapp_templates", "marketing_sync_whatsapp_templates",
  "marketing_get_whatsapp_template", "marketing_get_whatsapp_health", "marketing_save_whatsapp_template",
  "marketing_submit_whatsapp_template", "marketing_duplicate_whatsapp_template", "marketing_delete_whatsapp_template",
  "marketing_whatsapp_opt_out",
  "marketing_save_segment", "marketing_delete_segment", "marketing_save_campaign",
  "marketing_set_campaign_status", "marketing_move_lead", "marketing_save_coupon",
  "marketing_set_coupon_active", "marketing_set_dispatch_config", "marketing_send_test", "marketing_save_email_model", "marketing_delete_email_model",
  "marketing_sync_contacts", "marketing_create_lead", "marketing_save_lead_stages", "marketing_set_lead_columns",
  "marketing_run_campaign",
  "marketing_set_dispatch_enabled",
] as const;

async function rpc(db: Db, fn: string, args: Record<string, unknown> = {}): Promise<unknown> {
  const { data, error } = await db.rpc(fn, args);
  if (error) throw error;
  return data;
}

async function rows(q: PromiseLike<{ data: unknown; error: unknown }>): Promise<unknown> {
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

const ids = (v: unknown): string[] | null =>
  Array.isArray(v) && v.length > 0 ? v.map(String) : null;
const num = (v: unknown): number | null =>
  v === undefined || v === null || v === "" ? null : Number(v);
const txt = (v: unknown): string | null =>
  v === undefined || v === null ? null : String(v);

function contactKeyFrom(a: Record<string, unknown>): string {
  if (a.contact_key) return String(a.contact_key);
  if (a.email) return String(a.email).trim().toLowerCase();
  if (a.phone) return String(a.phone).replace(/\D/g, "");
  throw new Error("Informe email, phone ou contact_key.");
}

// Espelho de LEAD_COLUMNS (src/features/marketing/leadColumns.logic.ts): as colunas que a lista de
// leads sabe mostrar. Mudou lá, muda aqui.
const COLUNAS_DE_LEAD = [
  "display_name", "email", "phone", "location_name", "stage_name", "cohort", "growth_stage",
  "bookings_count", "total_spent", "avg_ticket", "days_since_last", "subscription_candidate",
  "vehicle_model", "value_cents", "source", "created_at",
];

async function quadroDoConsumidor(db: Db): Promise<{ id: string; column_prefs: unknown }> {
  const { data, error } = await db.from("marketing_pipeline")
    .select("id, column_prefs")
    .eq("is_default", true)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Quadro de leads não encontrado.");
  return data;
}

async function audit(
  db: Db,
  actor: Actor,
  action: string,
  entity: string,
  entityId: string | null,
  before: unknown,
  after: unknown,
) {
  await rpc(db, "marketing_audit_write", {
    p_actor: actorJson(actor),
    p_action: action,
    p_entity: entity,
    p_entity_id: entityId,
    p_before: before ?? null,
    p_after: after ?? null,
    p_reason: null,
  });
}

export async function callMarketing(
  db: Db,
  actor: Actor,
  name: string,
  a: Record<string, unknown>,
  deps: MarketingDeps,
): Promise<unknown> {
  const run = deps.run ?? runCampaign;
  const ator = actorJson(actor);
  const viaDe = () => ({ actor, via: deps.via ?? (actor.kind === "api_key" ? "mcp" as const : "tela" as const) });

  switch (name) {
    // ── Leitura ──────────────────────────────────────────────────────────────
    case "marketing_list_locations":
      return {
        unidades: await rows(
          db.from("location")
            .select("id, name, slug, checkout_mode, is_listed, destination_id, company:company_id(name, slug)")
            .is("deleted_at", null)
            .order("name"),
        ),
      };

    case "marketing_get_rfm":
      return await rpc(db, "marketing_rfm_overview", {
        p_location_ids: ids(a.location_ids),
        p_window_days: num(a.window_days),
      });

    case "marketing_get_funnel":
      return await rpc(db, "marketing_conversion_funnel", {
        p_from: String(a.from),
        p_to: String(a.to),
        p_location_ids: ids(a.location_ids),
      });

    case "marketing_get_discoveries":
      return await rpc(db, "marketing_discoveries", {
        p_location_ids: ids(a.location_ids),
        p_window_days: num(a.window_days) ?? 90,
      });

    case "marketing_get_profiles":
      return await rpc(db, "marketing_profile_matrix", { p_location_ids: ids(a.location_ids) });

    case "marketing_list_segment_fields":
      return { campos: await rpc(db, "marketing_segment_fields") };

    case "marketing_preview_segment": {
      const problems = ((await rpc(db, "marketing_validate_definition", {
        p_def: a.definition,
      })) as string[] | null) ?? [];
      if (problems.length > 0) return { problems, preview: null };
      const preview = await rpc(db, "marketing_segment_preview", {
        p_definition: a.definition,
        p_location_ids: ids(a.location_ids),
        p_limit: num(a.limit) ?? 25,
      });
      return { problems: [], preview };
    }

    case "marketing_list_segments": {
      const segmentos = ((await rows(
        db.from("marketing_segment")
          .select("id, name, slug, description, definition, location_ids, is_system, updated_at")
          .is("deleted_at", null)
          .order("name"),
      )) as Array<Record<string, unknown>> | null) ?? [];
      const contagens = ((await rpc(db, "marketing_segment_counts", {
        p_location_ids: ids(a.location_ids),
      })) as Array<Record<string, unknown>> | null) ?? [];
      const porId = new Map(contagens.map((c) => [c.segment_id, c]));
      return {
        segmentos: segmentos.map((s) => ({
          ...s,
          total: porId.get(s.id)?.total ?? 0,
          reachable_email: porId.get(s.id)?.reachable_email ?? 0,
          reachable_whatsapp: porId.get(s.id)?.reachable_whatsapp ?? 0,
        })),
      };
    }

    case "marketing_list_contacts": {
      const limite = num(a.limit) ?? 100;
      if (a.rfm_segment) {
        return await rpc(db, "marketing_rfm_contacts", {
          p_segment: String(a.rfm_segment),
          p_location_ids: ids(a.location_ids),
          p_limit: limite,
        });
      }
      let definicao = a.definition;
      if (!definicao && a.segment_id) {
        const { data, error } = await db.from("marketing_segment")
          .select("definition")
          .eq("id", String(a.segment_id))
          .is("deleted_at", null)
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("Segmento não encontrado.");
        definicao = data.definition;
      }
      if (!definicao) throw new Error("Informe segment_id, definition ou rfm_segment.");
      return {
        contatos: await rpc(db, "marketing_segment_contacts", {
          p_definition: definicao,
          p_location_ids: ids(a.location_ids),
          p_limit: limite,
        }),
      };
    }

    case "marketing_get_contact": {
      const chave = contactKeyFrom(a);
      // Sem o unsubscribe_token: ele é a credencial do link de descadastro e não tem uso aqui.
      const { data: contato, error } = await db.from("marketing_contact")
        .select("id, contact_key, profile_id, marketing_email, marketing_phone, display_name, source, owner_id, tags, custom, email_consent, whatsapp_consent, consent_source, consent_at, unsubscribed_at, last_synced_at, created_at, updated_at")
        .eq("contact_key", chave)
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw error;
      if (!contato) throw new Error("Contato não encontrado na base de marketing.");
      const { data: doc } = await db.rpc("marketing_contact_doc", { p_location_ids: null })
        .eq("contact_key", chave)
        .maybeSingle();
      const { data: rfm } = await db.rpc("marketing_contact_rfm", { p_location_ids: null, p_window_days: null })
        .eq("contact_key", chave)
        .maybeSingle();
      const reservas = await rows(
        db.from("marketing_booking_fact")
          .select("booking_id, status, is_purchase, created_at, check_in_at, check_out_at, total_amount, location_id, utm_source, origin")
          .eq("contact_key", chave)
          .order("created_at", { ascending: false })
          .limit(20),
      );
      const leads = await rows(
        db.from("marketing_lead")
          .select("id, title, stage_id, booking_id, auto_synced, created_at, stage:stage_id(name, stage_key)")
          .eq("contact_id", contato.id)
          .is("deleted_at", null),
      );
      const mensagens = await rows(
        db.from("marketing_message")
          .select("id, campaign_id, channel, status, subject, error, sent_at, created_at")
          .eq("contact_id", contato.id)
          .order("created_at", { ascending: false })
          .limit(20),
      );
      return { contato, documento: doc?.doc ?? null, rfm, reservas, leads, mensagens };
    }

    case "marketing_list_campaigns":
      return {
        campanhas: await rows(
          db.from("marketing_campaign")
            .select("id, name, slug, status, segment_id, location_ids, send_cap, stats, started_at, finished_at, updated_at")
            .is("deleted_at", null)
            .order("updated_at", { ascending: false }),
        ),
      };

    case "marketing_get_campaign": {
      const { data: camp, error } = await db.from("marketing_campaign")
        .select("*, segment:segment_id(id, name, definition)")
        .eq("id", String(a.campaign_id))
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw error;
      if (!camp) throw new Error("Campanha não encontrada.");
      const matriculas = ((await rows(
        db.from("marketing_enrollment").select("status").eq("campaign_id", camp.id).limit(10000),
      )) as Array<{ status: string }> | null) ?? [];
      const porStatus: Record<string, number> = {};
      for (const m of matriculas) porStatus[m.status] = (porStatus[m.status] ?? 0) + 1;
      const mensagens = await rows(
        db.from("marketing_message")
          .select("id, channel, status, to_address, subject, error, sent_at, created_at")
          .eq("campaign_id", camp.id)
          .order("created_at", { ascending: false })
          .limit(20),
      );
      const escopo = (await rpc(db, "marketing_campaign_scope", { p_campaign_id: camp.id })) as
        | { problem: string | null; company_name: string | null; locations: Array<{ name: string }> }
        | null;
      const gasto = await rpc(db, "marketing_campaign_cost", { p_campaign_id: camp.id });
      return {
        campanha: camp,
        estacionamento: {
          empresa: escopo?.company_name ?? null,
          unidades: (escopo?.locations ?? []).map((l) => l.name),
          problema: escopo?.problem ?? null,
        },
        matriculas: porStatus,
        problemas: [
          ...(escopo?.problem ? [escopo.problem] : []),
          ...validateCanvas(camp.canvas as Canvas).map((p) => p.message),
        ],
        mensagens,
        gasto,
      };
    }

    case "marketing_list_email_models":
      return {
        modelos: await rows(
          db.from("marketing_email_model")
            .select("id, name, description, subject, preheader, blocks, updated_at")
            .is("deleted_at", null)
            .order("name"),
        ),
      };

    case "marketing_preview_email": {
      let email = { subject: txt(a.subject) ?? "", preheader: txt(a.preheader), blocks: a.blocks as unknown };
      if (a.campaign_id && a.node_id) {
        const { data: camp } = await db.from("marketing_campaign")
          .select("canvas")
          .eq("id", String(a.campaign_id))
          .is("deleted_at", null)
          .maybeSingle();
        const node = ((camp?.canvas as Canvas | null)?.nodes ?? []).find((n) => n.id === String(a.node_id));
        if (!node || node.type !== "email") throw new Error("Nó de e-mail não encontrado nesta campanha.");
        email = {
          subject: String(node.data?.subject ?? ""),
          preheader: (node.data?.preheader as string | null) ?? null,
          blocks: node.data?.blocks ?? [],
        };
      }
      const r = await previaDoEmail(db, { campaignId: txt(a.campaign_id), email });
      return { channel: "email", subject: r.subject, body: r.html, problemas: r.problemas };
    }

    case "marketing_get_costs":
      return await rpc(db, "marketing_cost_overview");

    case "marketing_list_whatsapp_templates": {
      const base = lerBaseDeCusto(await rpc(db, "marketing_cost_basis"));
      return { templates: await listarTemplates(db, { status: txt(a.status), base }) };
    }

    case "marketing_get_whatsapp_template": {
      const base = lerBaseDeCusto(await rpc(db, "marketing_cost_basis"));
      return await detalheDoTemplate(db, { nome: String(a.name ?? ""), idioma: txt(a.language) }, base);
    }

    case "marketing_get_whatsapp_health":
      return await saudeDoWhatsApp(db, deps.meta);

    case "marketing_save_whatsapp_template":
      return await salvarRascunho(db, { id: txt(a.template_id), modelo: modeloDaTool(a) }, viaDe());

    case "marketing_submit_whatsapp_template":
      return await enviarParaAprovacao(db, { nome: String(a.name ?? ""), idioma: txt(a.language) }, viaDe(), deps.meta);

    case "marketing_duplicate_whatsapp_template":
      return await duplicarTemplate(db, { nome: String(a.name ?? ""), idioma: txt(a.language), novoNome: txt(a.new_name) }, viaDe());

    case "marketing_delete_whatsapp_template":
      return await apagarTemplate(db, { nome: String(a.name ?? ""), idioma: txt(a.language) }, viaDe(), deps.meta);

    case "marketing_whatsapp_opt_out":
      return await rpc(db, "marketing_whatsapp_opt_out", { p_phone: String(a.phone ?? ""), p_actor: ator });

    case "marketing_sync_whatsapp_templates": {
      const r = await (deps.sincronizarWhats ?? sincronizarTemplates)(db);
      await audit(db, actor, "whatsapp.sync", "whatsapp_template", null, null, r);
      return r;
    }

    case "marketing_simulate_campaign":
      return await (deps.simular ?? simularCampanha)(db, String(a.campaign_id), actor);

    case "marketing_render_message": {
      const { data: camp, error } = await db.from("marketing_campaign")
        .select("id, canvas, location_ids, segment:segment_id(definition)")
        .eq("id", String(a.campaign_id))
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw error;
      if (!camp) throw new Error("Campanha não encontrada.");
      const canvas = (camp.canvas ?? { nodes: [], edges: [] }) as Canvas;
      const node = canvas.nodes.find((n) => n.id === String(a.node_id));
      if (!node || (node.type !== "email" && node.type !== "whatsapp")) {
        throw new Error("Nó de envio (email ou whatsapp) não encontrado nesta campanha.");
      }
      // O exemplo sai do estacionamento da campanha: nunca um cliente nem um número de outra empresa.
      const locsDaCampanha = ids(camp.location_ids);
      let chave = a.contact_key ? String(a.contact_key) : null;
      if (!chave && camp.segment?.definition) {
        const amostra = ((await rpc(db, "marketing_segment_contacts", {
          p_definition: camp.segment.definition,
          p_location_ids: locsDaCampanha,
          p_limit: 1,
        })) as Array<{ contact_key: string }> | null) ?? [];
        chave = amostra[0]?.contact_key ?? null;
      }
      let doc: Record<string, unknown> = {};
      if (chave) {
        const { data } = await db.rpc("marketing_contact_doc", { p_location_ids: locsDaCampanha })
          .eq("contact_key", chave)
          .maybeSingle();
        doc = (data?.doc ?? {}) as Record<string, unknown>;
      }
      const ctx = await contextoDaCampanha(db, locsDaCampanha);
      if (node.type === "email") {
        const montado = montarEmailDoNo(node, doc, ctx, `${siteUrl()}/descadastro`);
        return { channel: "email", contact_key: chave, subject: montado.subject, body: montado.html };
      }
      // O WhatsApp sai do template do catálogo, com cabeçalho, corpo e rodapé: o que o cliente lê.
      const catalogo = await catalogoDoCanvas(db, { nodes: [node], edges: [] });
      const tpl = templateDoNo(lerNoWhatsApp(node), catalogo);
      const docCampanha = docDaCampanha(doc, ctx);
      if (!tpl) {
        return {
          channel: "whatsapp",
          contact_key: chave,
          template: String(node.data?.template ?? ""),
          params: Array.isArray(node.data?.params)
            ? (node.data?.params as string[]).map((p) => renderMergeTags(String(p), docCampanha))
            : [],
          problemas: problemasDoWhatsApp({ nodes: [node], edges: [] }, catalogo),
        };
      }
      const w = montarWhatsApp(node, docCampanha, tpl);
      return {
        channel: "whatsapp",
        contact_key: chave,
        template: w.template,
        categoria: w.categoria,
        params: [...w.headerParams, ...w.bodyParams],
        body: w.texto,
        problemas: problemasDoWhatsApp({ nodes: [node], edges: [] }, catalogo),
      };
    }

    case "marketing_list_leads": {
      const cartoes = ((await rpc(db, "marketing_leads", {
        p_pipeline_id: null,
        p_location_ids: ids(a.location_ids),
        p_search: txt(a.search),
      })) as Array<Record<string, unknown>> | null) ?? [];
      if (!a.stage_key) return { leads: cartoes.slice(0, 200) };
      const etapas = ((await rows(
        db.from("marketing_pipeline_stage").select("id").eq("stage_key", String(a.stage_key)),
      )) as Array<{ id: string }> | null) ?? [];
      const alvo = new Set(etapas.map((e) => e.id));
      return { leads: cartoes.filter((c) => alvo.has(String(c.stage_id))).slice(0, 200) };
    }

    case "marketing_list_coupons":
      return { cupons: await rpc(db, "manager_list_platform_coupons") };

    case "marketing_get_dispatch_config":
      return await rpc(db, "marketing_dispatch_config");

    case "marketing_get_opportunities":
      return await oportunidadesDeHoje((fn, args) => rpc(db, fn, args), ids(a.location_ids), hojeEmBrasilia());

    case "marketing_get_breakdown": {
      const definicao = a.definition ?? null;
      if (definicao !== null) {
        const problems = ((await rpc(db, "marketing_validate_definition", { p_def: definicao })) as string[] | null) ?? [];
        if (problems.length > 0) return { problems };
      }
      return await rpc(db, "marketing_breakdown", {
        p_dimension: txt(a.dimension),
        p_definition: definicao,
        p_location_ids: ids(a.location_ids),
      });
    }

    case "marketing_get_trend":
      return await rpc(db, "marketing_trend", {
        p_granularity: txt(a.granularity) ?? "semana",
        p_from: txt(a.from),
        p_to: txt(a.to),
        p_location_ids: ids(a.location_ids),
      });

    case "marketing_get_calendar": {
      const hoje = hojeEmBrasilia();
      return { hoje, datas: calendario(hoje, num(a.days) ?? 90) };
    }

    // A mesma função da aba Resultado da tela (marketing-resultado-da-campanha.md § 9).
    case "marketing_measure_campaign":
      return await rpc(db, "marketing_campaign_results", {
        p_campaign_id: String(a.campaign_id),
        p_window_days: num(a.window_days) ?? 7,
      });

    // ── Gravação ─────────────────────────────────────────────────────────────
    case "marketing_save_segment":
      return {
        segment_id: await rpc(db, "marketing_save_segment", {
          p_segment_id: txt(a.segment_id),
          p_name: String(a.name ?? ""),
          p_definition: a.definition,
          p_description: txt(a.description),
          p_location_ids: ids(a.location_ids),
          p_actor: ator,
        }),
      };

    case "marketing_delete_segment":
      await rpc(db, "marketing_delete_segment", { p_segment_id: String(a.segment_id), p_actor: ator });
      return { ok: true };

    case "marketing_save_campaign": {
      // Sem segment_id no pedido, a campanha que já existe mantém o segmento. A função do banco grava
      // o que vier, e um fluxo salvo pela IA sem o campo apagava o público (03/12/2026: as duas
      // campanhas de abandono ficaram sem segmento até o teste de mesa acusar).
      let segmento = txt(a.segment_id);
      if (a.campaign_id && !("segment_id" in a)) {
        const { data: atual, error } = await db.from("marketing_campaign")
          .select("segment_id")
          .eq("id", String(a.campaign_id))
          .maybeSingle();
        if (error) throw error;
        segmento = (atual?.segment_id as string | null | undefined) ?? null;
      }
      const id = (await rpc(db, "marketing_save_campaign", {
        p_campaign_id: txt(a.campaign_id),
        p_name: String(a.name ?? ""),
        p_segment_id: segmento,
        p_location_ids: ids(a.location_ids),
        p_canvas: a.canvas ?? null,
        p_send_cap: num(a.send_cap),
        p_actor: ator,
      })) as string;
      const { data: camp } = await db.from("marketing_campaign").select("canvas").eq("id", id).maybeSingle();
      const problemas = validateCanvas(
        (camp?.canvas ?? { nodes: [], edges: [] }) as Canvas,
      ).map((p) => p.message);
      return { campaign_id: id, ready: problemas.length === 0, problems: problemas };
    }

    case "marketing_set_campaign_status":
      await rpc(db, "marketing_set_campaign_status", {
        p_campaign_id: String(a.campaign_id),
        p_status: String(a.status),
        p_actor: ator,
      });
      return { ok: true };

    case "marketing_move_lead": {
      const { data: lead, error } = await db.from("marketing_lead")
        .select("id, pipeline_id, stage_id")
        .eq("id", String(a.lead_id))
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw error;
      if (!lead) throw new Error("Lead não encontrado.");
      const { data: etapa } = await db.from("marketing_pipeline_stage")
        .select("id")
        .eq("pipeline_id", lead.pipeline_id)
        .eq("stage_key", String(a.stage_key))
        .maybeSingle();
      if (!etapa) {
        throw new Error("Etapa não encontrada. Use descoberta, interesse, reserva_iniciada, cliente ou perdido.");
      }
      await rpc(db, "marketing_move_lead", { p_lead_id: lead.id, p_stage_id: etapa.id, p_sort_order: 0 });
      await audit(db, actor, "lead.move", "marketing_lead", lead.id, { stage_id: lead.stage_id }, {
        stage_id: etapa.id,
      });
      return { ok: true };
    }

    case "marketing_save_coupon": {
      let atual: Record<string, unknown> = {};
      if (a.coupon_id) {
        const { data, error } = await db.from("coupon")
          .select("*")
          .eq("id", String(a.coupon_id))
          .is("company_id", null)
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("Cupom da Movepark não encontrado.");
        atual = data;
      }
      const v = (k: string) => (k in a ? a[k] : atual[k]) ?? null;
      const id = await rpc(db, "manager_upsert_platform_coupon", {
        p_id: txt(a.coupon_id),
        p_code: v("code"),
        p_title: v("title"),
        p_description: v("description"),
        p_terms: v("terms"),
        p_discount_type: v("discount_type"),
        p_discount_value: v("discount_value"),
        p_max_discount_amount: v("max_discount_amount"),
        p_audience: v("audience") ?? "code_only",
        p_audience_inactive_days: v("audience_inactive_days"),
        p_valid_from: v("valid_from"),
        p_valid_until: v("valid_until"),
        p_max_uses: v("max_uses"),
        p_per_user_limit: v("per_user_limit"),
        p_min_amount: v("min_amount"),
        p_min_days: v("min_days"),
        p_is_active: v("is_active") ?? false,
        p_is_advertised: v("is_advertised") ?? false,
        p_sort_order: v("sort_order") ?? 0,
      });
      const { data: depois } = await db.from("coupon").select("*").eq("id", id).maybeSingle();
      await audit(db, actor, a.coupon_id ? "coupon.update" : "coupon.create", "coupon", String(id),
        a.coupon_id ? atual : null, depois);
      return { coupon_id: id };
    }

    case "marketing_set_coupon_active": {
      await rpc(db, "manager_set_platform_coupon_active", {
        p_coupon_id: String(a.coupon_id),
        p_is_active: a.active === true,
      });
      await audit(db, actor, "coupon.active", "coupon", String(a.coupon_id), null, {
        is_active: a.active === true,
      });
      return { ok: true };
    }

    case "marketing_set_dispatch_config":
      return await rpc(db, "marketing_set_dispatch_config", {
        p_test_recipient: txt(a.test_recipient),
        p_daily_cap: num(a.daily_cap),
        p_email_from: null,
        p_actor: ator,
      });

    case "marketing_save_email_model": {
      // @ts-expect-error - Deno global
      const hosts = hostsDeImagem(siteUrl(), Deno.env.get("SUPABASE_URL") ?? "");
      const problemas = validarBlocos(a.blocks, hosts);
      if (problemas.length > 0) return { ok: false, erro: problemas.join(" ") };
      const id = await rpc(db, "marketing_save_email_model", {
        p_model_id: txt(a.model_id),
        p_name: String(a.name ?? ""),
        p_description: txt(a.description),
        p_subject: String(a.subject ?? ""),
        p_preheader: txt(a.preheader),
        p_blocks: a.blocks,
        p_actor: ator,
      });
      return { model_id: id };
    }

    case "marketing_delete_email_model":
      await rpc(db, "marketing_delete_email_model", { p_model_id: String(a.model_id), p_actor: ator });
      return { ok: true };

    case "marketing_sync_contacts": {
      const r = await rpc(db, "marketing_sync_contacts");
      await audit(db, actor, "contacts.sync", "marketing_contact", null, null, r);
      return r;
    }

    case "marketing_create_lead": {
      const chave = contactKeyFrom(a);
      const { data: contato, error } = await db.from("marketing_contact")
        .select("id")
        .eq("contact_key", chave)
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw error;
      if (!contato) throw new Error("Contato não encontrado na base de marketing. Rode marketing_sync_contacts se ele reservou há pouco.");
      const quadro = await quadroDoConsumidor(db);
      const { data: etapa } = await db.from("marketing_pipeline_stage")
        .select("id")
        .eq("pipeline_id", quadro.id)
        .eq("stage_key", txt(a.stage_key) ?? "descoberta")
        .maybeSingle();
      if (!etapa) {
        throw new Error("Etapa não encontrada. Use descoberta, interesse, reserva_iniciada, cliente ou perdido.");
      }
      const linha = {
        pipeline_id: quadro.id,
        stage_id: etapa.id,
        contact_id: contato.id,
        location_id: txt(a.location_id),
        title: txt(a.title),
        value_cents: Math.max(0, Math.round(num(a.value_cents) ?? 0)),
        source: "assistente",
      };
      const { data: lead, error: insErr } = await db.from("marketing_lead").insert(linha).select("id").single();
      if (insErr) throw insErr;
      await audit(db, actor, "lead.create", "marketing_lead", lead.id, null, linha);
      return { lead_id: lead.id };
    }

    case "marketing_save_lead_stages": {
      const etapas = Array.isArray(a.stages) ? (a.stages as Array<Record<string, unknown>>) : [];
      if (etapas.length === 0) throw new Error("Informe as etapas.");
      for (const e of etapas) {
        const nome = String(e.name ?? "").trim();
        if (!nome || nome.length > 40) throw new Error("Toda etapa precisa de nome, com até 40 letras.");
        if (e.color !== undefined && !/^#[0-9a-f]{6}$/i.test(String(e.color))) {
          throw new Error("A cor da etapa vai no formato #rrggbb.");
        }
      }
      const quadro = await quadroDoConsumidor(db);
      const { data: antes } = await db.from("marketing_pipeline_stage")
        .select("id, stage_key, name, color, sort_order")
        .eq("pipeline_id", quadro.id);
      const porChave = new Map(((antes ?? []) as Array<{ id: string; stage_key: string | null }>)
        .filter((x) => x.stage_key)
        .map((x) => [x.stage_key as string, x.id]));
      for (const e of etapas) {
        const campos = {
          name: String(e.name).trim(),
          sort_order: Math.round(Number(e.sort_order) || 0),
          ...(e.color !== undefined ? { color: String(e.color) } : {}),
        };
        if (e.stage_key) {
          const id = porChave.get(String(e.stage_key));
          if (!id) throw new Error(`Etapa ${String(e.stage_key)} não existe neste quadro.`);
          const { error } = await db.from("marketing_pipeline_stage").update(campos).eq("id", id);
          if (error) throw error;
        } else {
          const { error } = await db.from("marketing_pipeline_stage").insert({ pipeline_id: quadro.id, ...campos });
          if (error) throw error;
        }
      }
      const { data: depois } = await db.from("marketing_pipeline_stage")
        .select("id, stage_key, name, color, sort_order")
        .eq("pipeline_id", quadro.id);
      await audit(db, actor, "pipeline.stages", "marketing_pipeline", quadro.id, antes, depois);
      return { etapas: depois };
    }

    case "marketing_set_lead_columns": {
      const colunas = Array.isArray(a.columns) ? a.columns.map(String) : [];
      const desconhecidas = colunas.filter((c) => !COLUNAS_DE_LEAD.includes(c));
      if (desconhecidas.length > 0) throw new Error(`Coluna desconhecida: ${desconhecidas.join(", ")}.`);
      // O nome é a âncora da linha: fica sempre, na frente.
      const finais = ["display_name", ...colunas.filter((c) => c !== "display_name")];
      const quadro = await quadroDoConsumidor(db);
      const { error } = await db.from("marketing_pipeline").update({ column_prefs: finais }).eq("id", quadro.id);
      if (error) throw error;
      await audit(db, actor, "pipeline.columns", "marketing_pipeline", quadro.id, { column_prefs: quadro.column_prefs }, {
        column_prefs: finais,
      });
      return { colunas: finais };
    }

    case "marketing_send_test":
      return await (deps.testar ?? enviarTeste)(db, String(a.campaign_id), {
        para: txt(a.to),
        telefone: txt(a.phone),
        canal: a.channel === "email" || a.channel === "whatsapp" ? a.channel : "todos",
        contactKey: txt(a.contact_key),
        actor,
      });

    // ── Disparo ──────────────────────────────────────────────────────────────
    case "marketing_run_campaign":
      return await run(db, String(a.campaign_id), { limit: num(a.limit) ?? undefined, actor });

    case "marketing_set_dispatch_enabled": {
      const r = (await rpc(db, "marketing_set_dispatch_enabled", {
        p_enabled: a.enabled === true,
        p_reason: String(a.reason ?? ""),
        p_actor: ator,
      })) as { changed: boolean; enabled: boolean } | null;
      if (r?.enabled && r.changed) {
        await deps.alertarDisparoLigado({ actorLabel: actor.label, reason: String(a.reason ?? "") });
      }
      return r;
    }

    default:
      throw new Error(`Tool desconhecida: ${name}`);
  }
}
