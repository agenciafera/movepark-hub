// Núcleo do motor de campanha: matricula o público e anda um passo por pessoa.
//
// Usado pela Edge marketing-run (botão da tela) e pelo MCP (tool marketing_run_campaign). Um motor
// só para os dois, então as travas valem igual para tela e IA: prontidão do fluxo, supressão,
// consentimento, endereço, chave geral, teto do dia e destinatário de ensaio.
// Spec: docs/specs/marketing-mcp.md § 6 e marketing-automation.md § 7.

import { sendEmail as sendEmailReal, siteUrl as siteUrlReal } from "../email.ts";
import { sendWhatsAppTemplate as sendWhatsAppReal } from "../whatsapp.ts";
import { validateCanvas } from "./canvas.ts";
import { custoPorMensagem, lerBaseDeCusto } from "./custo.ts";
import { codigosDeCupom, contextoDaCampanha, cuponsInvalidos, docDaCampanha, montarEmailDoNo } from "./email-dados.ts";
import { type LinkRastreado, rastrearEmail, rastrearWhatsApp } from "./rastreio.ts";
import {
  catalogoDoCanvas,
  lerNoWhatsApp,
  montarWhatsApp,
  problemasDoWhatsApp,
  templateDoNo,
  type WhatsAppMontado,
} from "./whatsapp.ts";
import {
  advancesAfterDelivery,
  type Canvas,
  decideSend,
  type DeliveryOutcome,
  nextStep,
  renderMergeTags,
  waitUntil,
  fechaCampanha,
  modoDaCampanha,
} from "./engine.ts";

// deno-lint-ignore no-explicit-any
type Db = any;

export type Actor = { kind: "hub_admin" | "api_key" | "servidor"; id: string | null; label: string };

export type RunResult = {
  enrolled: number;
  processed: number;
  sent: number;
  skipped: number;
  suppressed: number;
  failed: number;
  completed: number;
  dispatchEnabled: boolean;
  testRecipient: string | null;
  capRemaining: number;
};

export class RunError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type RunDeps = {
  sendEmail: typeof sendEmailReal;
  sendWhatsAppTemplate: typeof sendWhatsAppReal;
  siteUrl: typeof siteUrlReal;
  /** Base das Edges, para o cabeçalho de descadastro de um clique. */
  supabaseUrl: () => string;
};

/**
 * Meia-noite de hoje em Brasília. O teto do dia contava da meia-noite UTC (21h em Brasília), e o
 * que saía à noite caía no teto do dia seguinte. O Brasil não tem horário de verão desde 2019.
 */
export function inicioDoDiaEmBrasilia(agora: Date = new Date()): Date {
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
  return new Date(`${dia}T00:00:00-03:00`);
}

/**
 * Cabeçalhos do descadastro de um clique (RFC 8058), que o Gmail e o Yahoo pedem de quem manda
 * campanha: aparece um "Cancelar inscrição" no topo do e-mail, e o provedor faz POST direto na
 * Edge, sem abrir página. O link do rodapé continua.
 */
export function cabecalhosDeDescadastro(supabaseUrl: string, token: string): Record<string, string> {
  if (!token || !supabaseUrl) return {};
  return {
    "List-Unsubscribe": `<${supabaseUrl.replace(/\/+$/, "")}/functions/v1/marketing-unsubscribe?t=${token}&c=email>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}

type Rastreio = {
  corpo: string;
  whats: WhatsAppMontado | null;
  links: LinkRastreado[];
  trackCode: string | null;
};

/** Corpo e parâmetros com os links rastreados e, no e-mail, o pixel de abertura. */
export function prepararRastreio(
  canal: "email" | "whatsapp",
  corpo: string,
  whats: WhatsAppMontado | null,
  base: string,
  codigo?: () => string,
): Rastreio {
  if (!base) return { corpo, whats, links: [], trackCode: null };
  if (canal === "email") {
    const r = rastrearEmail(corpo, base, codigo);
    return { corpo: r.html, whats, links: r.links, trackCode: r.trackCode };
  }
  if (!whats) return { corpo, whats, links: [], trackCode: null };
  const r = rastrearWhatsApp(whats, base, codigo);
  return { corpo: r.montado.texto, whats: r.montado, links: r.links, trackCode: null };
}

/**
 * Grava os links rastreados da mensagem. Devolve se a mensagem pode sair rastreada: sem links não há
 * o que gravar; sem a mensagem gravada ou com erro na gravação, o envio usa os links normais.
 */
export async function gravarLinks(
  admin: Db,
  campaignId: string,
  messageId: string | null,
  links: LinkRastreado[],
): Promise<boolean> {
  if (!messageId) return false;
  if (links.length === 0) return true;
  const { error } = await admin.from("marketing_link").insert(
    links.map((l) => ({
      code: l.code,
      url: l.url,
      position: l.position,
      message_id: messageId,
      campaign_id: campaignId,
    })),
  );
  if (error) {
    console.warn("[marketing] links rastreados não gravados; a mensagem sai com os links normais:", error.message);
    return false;
  }
  return true;
}

export function actorJson(actor: Actor): Record<string, unknown> {
  return { kind: actor.kind, id: actor.id, label: actor.label };
}

export async function runCampaign(
  admin: Db,
  campaignId: string,
  opts: { limit?: number; actor: Actor; deps?: Partial<RunDeps> },
): Promise<RunResult> {
  const deps: RunDeps = {
    sendEmail: opts.deps?.sendEmail ?? sendEmailReal,
    sendWhatsAppTemplate: opts.deps?.sendWhatsAppTemplate ?? sendWhatsAppReal,
    siteUrl: opts.deps?.siteUrl ?? siteUrlReal,
    // @ts-expect-error - Deno global
    supabaseUrl: opts.deps?.supabaseUrl ?? (() => Deno.env.get("SUPABASE_URL") ?? ""),
  };

  const { data: campaign, error: campErr } = await admin
    .from("marketing_campaign")
    .select("id, name, status, canvas, send_cap, location_ids")
    .eq("id", campaignId)
    .is("deleted_at", null)
    .maybeSingle();

  if (campErr || !campaign) throw new RunError(404, "Campanha não encontrada.");
  if (campaign.status === "paused" || campaign.status === "archived" || campaign.status === "done") {
    throw new RunError(409, `Campanha ${campaign.status}: nada a executar.`);
  }

  const canvas = (campaign.canvas ?? { nodes: [], edges: [] }) as Canvas;
  const problemas = validateCanvas(canvas);
  if (problemas.length > 0) {
    throw new RunError(
      400,
      `O fluxo tem problema e não roda: ${problemas.map((p) => p.message).join(" ")}`,
    );
  }

  // Cupom do e-mail que não vale mais trava a execução: o cliente receberia um código recusado.
  const invalidos = await cuponsInvalidos(admin, codigosDeCupom(canvas));
  if (invalidos.length > 0) {
    throw new RunError(400, `O cupom ${invalidos.join(", ")} não existe, está inativo ou venceu.`);
  }
  // Template de WhatsApp fora da conta, não aprovado ou com variável sem valor trava a execução: a
  // Meta recusaria cada mensagem (docs/specs/whatsapp-meta-templates.md § 4).
  const catalogoWhats = await catalogoDoCanvas(admin, canvas);
  const problemasWhats = problemasDoWhatsApp(canvas, catalogoWhats);
  if (problemasWhats.length > 0) throw new RunError(400, problemasWhats.join(" "));
  // Logo do parceiro, card e fotos das unidades da campanha, lidos uma vez por execução.
  const ctxDoEmail = await contextoDaCampanha(admin, (campaign.location_ids as string[] | null) ?? null);

  // ── Config de disparo ──────────────────────────────────────────────────────
  const { data: settings } = await admin
    .from("app_setting")
    .select("key, value")
    .in("key", [
      "marketing_dispatch_enabled",
      "marketing_daily_send_cap",
      "marketing_test_recipient",
      "marketing_email_from",
      "marketing_email_reply_to",
      "partner_email_from",
      "support_inbox",
      "marketing_run_audience_cap",
      "marketing_cost_basis",
    ]);
  const cfg: Record<string, string> = Object.fromEntries(
    (settings ?? []).map((r: { key: string; value: string }) => [r.key, r.value ?? ""]),
  );
  const dispatchEnabled = String(cfg.marketing_dispatch_enabled).toLowerCase() === "true";
  const testRecipient = (cfg.marketing_test_recipient ?? "").trim();
  const from = (cfg.marketing_email_from || cfg.partner_email_from || "").trim();
  const replyTo = (cfg.marketing_email_reply_to || cfg.support_inbox || "").trim() || undefined;
  const dailyCap = Number(cfg.marketing_daily_send_cap ?? "200") || 200;
  // Teto de pessoas por execução: a matrícula recusa acima dele (SQL) e a rodada não processa mais
  // do que ele, venha o limit de onde vier. Spec: marketing-automation.md § 7.5.
  const tetoPorExecucao = Number(cfg.marketing_run_audience_cap ?? "50") || 50;
  const limit = Math.min(Math.max(Number(opts.limit ?? 100) || 100, 1), 500, tetoPorExecucao);
  const baseDeCusto = lerBaseDeCusto(cfg.marketing_cost_basis);

  // Quanto já saiu hoje, somando todas as campanhas. O teto é da plataforma, não da campanha.
  const inicioDoDia = inicioDoDiaEmBrasilia();
  const { count: sentToday } = await admin
    .from("marketing_message")
    .select("id", { count: "exact", head: true })
    .eq("status", "sent")
    .gte("sent_at", inicioDoDia.toISOString());
  let capRemaining = Math.max(0, dailyCap - (sentToday ?? 0));

  // ── Matrícula ──────────────────────────────────────────────────────────────
  const { data: enrollResult, error: enrollErr } = await admin.rpc("marketing_enroll_campaign", {
    p_campaign_id: campaignId,
  });
  if (enrollErr) throw new RunError(400, enrollErr.message);

  const { data: due, error: dueErr } = await admin.rpc("marketing_due_enrollments", {
    p_campaign_id: campaignId,
    p_limit: limit,
  });
  if (dueErr) throw new RunError(400, dueErr.message);

  await admin
    .from("marketing_campaign")
    .update({
      status: "running",
      started_at: campaign.status === "draft" ? new Date().toISOString() : undefined,
    })
    .eq("id", campaignId);

  // ── Caminhada pelos nós ────────────────────────────────────────────────────
  //
  // Um passo por execução: cada contato anda até o próximo envio ou espera (`nextStep`), e só sai
  // do envio quando a mensagem teve destino final (`advancesAfterDelivery`). Segurada (ensaio ou
  // teto do dia) e falha deixam o contato onde estava, então a próxima execução manda a mesma
  // mensagem. Correção de 25/11/2026 (marketing-automation.md § 11).
  const stats = { processed: 0, sent: 0, skipped: 0, suppressed: 0, failed: 0, completed: 0 };

  const concluir = async (enrollmentId: string) => {
    await admin
      .from("marketing_enrollment")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("id", enrollmentId);
    stats.completed += 1;
  };

  const esperar = async (enrollmentId: string, node: { id: string; data?: Record<string, unknown> }) => {
    await admin
      .from("marketing_enrollment")
      .update({
        status: "waiting",
        current_node_id: node.id,
        wait_until: waitUntil(node.data, new Date()).toISOString(),
      })
      .eq("id", enrollmentId);
  };

  for (const row of (due ?? []) as Array<Record<string, unknown>>) {
    const enrollmentId = String(row.enrollment_id);
    const contactId = String(row.contact_id);
    // A marca, a unidade e a página dela entram no doc para as marcações da mensagem.
    const doc = docDaCampanha((row.doc ?? {}) as Record<string, unknown>, ctxDoEmail);
    stats.processed += 1;

    const passo = nextStep(canvas, (row.current_node_id as string | null) ?? null, doc);
    if (passo.kind === "end") {
      await concluir(enrollmentId);
      continue;
    }
    if (passo.kind === "wait") {
      await esperar(enrollmentId, passo.node);
      continue;
    }

    // Envio.
    const node = passo.node;
    const canal = node.type as "email" | "whatsapp";
    const endereco = canal === "email" ? (row.email as string) : (row.phone as string);
    let decisao = decideSend({
      channel: canal,
      address: endereco,
      consent: canal === "email" ? Boolean(row.email_consent) : Boolean(row.whatsapp_consent),
      suppressed: canal === "email" ? Boolean(row.email_suppressed) : Boolean(row.whatsapp_suppressed),
      dispatchEnabled,
      capRemaining,
    });

    // O e-mail sai do montador de blocos (email-blocos.ts), o mesmo da prévia e do teste de mesa.
    // O token de descadastro vem antes, porque o link dele vai dentro do HTML.
    let token = "";
    if (canal === "email") {
      const { data: contato } = await admin
        .from("marketing_contact")
        .select("unsubscribe_token")
        .eq("id", contactId)
        .maybeSingle();
      token = String(contato?.unsubscribe_token ?? "");
    }
    const montado = canal === "email"
      ? montarEmailDoNo(node, doc, ctxDoEmail, `${deps.siteUrl()}/descadastro?t=${token}`)
      : null;
    const tplWhats = canal === "whatsapp" ? templateDoNo(lerNoWhatsApp(node), catalogoWhats) : null;
    const whats = tplWhats ? montarWhatsApp(node, doc, tplWhats) : null;
    const assunto = montado?.subject ?? null;
    const corpo = montado
      ? montado.html
      : (whats?.texto ?? renderMergeTags(String(node.data?.preview ?? ""), doc));
    const template = canal === "whatsapp" ? (whats?.template ?? String(node.data?.template ?? "")) : null;
    // Variável vazia para esta pessoa: a Meta recusaria (131008). Não manda e diz o motivo.
    if (decisao.status === "queued" && whats && whats.vazias.length > 0) {
      // Fica de fora como supressão: segurar faria a pessoa travar neste passo para sempre.
      decisao = { status: "suppressed", reason: `sem valor para ${whats.vazias.join(", ")}` };
    }
    // O destino real do ensaio. Guardado na própria linha para a tela não mentir sobre
    // para onde a mensagem foi.
    const destinoReal =
      canal === "email" && testRecipient ? testRecipient : String(endereco ?? "");

    // Rastreio só no que vai sair: o link passa por movepark.co/r/<código> e o e-mail leva o pixel
    // de abertura (marketing-resultado-da-campanha.md § 4 e § 5).
    const rastreio = decisao.status === "queued"
      ? prepararRastreio(canal, corpo, whats, deps.siteUrl())
      : { corpo, whats, links: [] as LinkRastreado[], trackCode: null as string | null };

    const { data: msg } = await admin
      .from("marketing_message")
      .insert({
        campaign_id: campaignId,
        enrollment_id: enrollmentId,
        contact_id: contactId,
        node_id: node.id,
        channel: canal,
        status: decisao.status,
        to_address: destinoReal,
        subject: assunto,
        body: rastreio.corpo,
        template_name: template,
        error: decisao.reason ?? null,
        ...(rastreio.trackCode ? { track_code: rastreio.trackCode } : {}),
      })
      .select("id")
      .single();

    // Sem os links gravados o /r/ não teria para onde levar: a mensagem sai com os links normais.
    const rastreada = await gravarLinks(admin, campaignId, msg?.id ?? null, rastreio.links);
    const corpoDoEnvio = rastreada ? rastreio.corpo : corpo;
    const whatsDoEnvio = rastreada ? rastreio.whats : whats;
    if (!rastreada && msg?.id && (rastreio.trackCode || rastreio.links.length > 0)) {
      await admin.from("marketing_message").update({ body: corpo, track_code: null }).eq("id", msg.id);
    }

    let resultado: DeliveryOutcome;
    if (decisao.status === "queued") {
      let ok = false;
      let erro: string | undefined;
      // O id do provedor: wamid da Meta no WhatsApp, id da SES no e-mail.
      let wamid: string | undefined;
      if (canal === "email") {
        const res = await deps.sendEmail({
          from,
          to: destinoReal,
          replyTo,
          subject: assunto ?? "Movepark",
          html: corpoDoEnvio,
          headers: cabecalhosDeDescadastro(deps.supabaseUrl(), token),
        });
        ok = res.ok;
        erro = res.error;
        // O id da SES liga o aviso de entrega (email_event) a esta mensagem.
        wamid = res.providerId;
      } else {
        const res = await deps.sendWhatsAppTemplate({
          to: destinoReal,
          template: template ?? "",
          headerParams: whatsDoEnvio?.headerParams ?? [],
          bodyParams: whatsDoEnvio?.bodyParams ?? [],
          buttonParams: whatsDoEnvio?.buttonParams ?? [],
          language: whatsDoEnvio?.language,
          headerNames: whatsDoEnvio?.headerNames,
          bodyNames: whatsDoEnvio?.bodyNames,
        });
        ok = res.ok;
        erro = res.error;
        wamid = res.wamid;
      }
      await admin
        .from("marketing_message")
        .update({
          status: ok ? "sent" : "failed",
          sent_at: ok ? new Date().toISOString() : null,
          error: ok ? null : (erro ?? "falha no envio"),
          // Custo do momento do envio: o gasto passado não muda quando a base for atualizada. O
          // WhatsApp custa pela categoria do template na Meta.
          cost_brl: ok ? custoPorMensagem(canal, baseDeCusto, whats?.categoria) : null,
          // O id do provedor liga o aviso de entrega (Meta ou SES) a esta mensagem.
          ...(wamid ? { provider_id: wamid } : {}),
        })
        .eq("id", msg?.id);
      if (ok) {
        stats.sent += 1;
        capRemaining -= 1;
        resultado = "sent";
      } else {
        stats.failed += 1;
        resultado = "failed";
      }
    } else if (decisao.status === "suppressed") {
      stats.suppressed += 1;
      resultado = "suppressed";
    } else {
      stats.skipped += 1;
      resultado = "skipped";
    }

    // Falhas neste nó, contando a de agora: é o que decide se ainda vale tentar de novo.
    let falhas = 0;
    if (resultado === "failed") {
      const { count } = await admin
        .from("marketing_message")
        .select("id", { count: "exact", head: true })
        .eq("enrollment_id", enrollmentId)
        .eq("node_id", node.id)
        .eq("status", "failed");
      falhas = count ?? 1;
    }
    if (!advancesAfterDelivery(resultado, falhas)) continue;

    // Saiu do envio. Se o que vem depois é fim ou espera, já resolve agora: concluir na hora
    // evita que a campanha fique "em andamento" esperando um clique só para fechar, e a espera
    // começa a contar do envio, não da próxima execução.
    const depois = nextStep(canvas, node.id, doc);
    if (depois.kind === "end") {
      await concluir(enrollmentId);
    } else if (depois.kind === "wait") {
      await esperar(enrollmentId, depois.node);
    } else {
      await admin
        .from("marketing_enrollment")
        .update({ status: "active", current_node_id: node.id, wait_until: null })
        .eq("id", enrollmentId);
    }
  }

  // Sem ninguém pendente, a campanha fecha. Evita que ela fique "running" para sempre no painel.
  const { count: pendentes } = await admin
    .from("marketing_enrollment")
    .select("id", { count: "exact", head: true })
    .eq("campaign_id", campaignId)
    .in("status", ["active", "waiting"]);

  await admin
    .from("marketing_campaign")
    .update({
      stats: { ...stats, updated_at: new Date().toISOString() },
      ...(fechaCampanha(pendentes ?? 0, modoDaCampanha(canvas))
        ? { status: "done", finished_at: new Date().toISOString() }
        : {}),
    })
    .eq("id", campaignId);

  const result: RunResult = {
    ...stats,
    enrolled: (enrollResult as { enrolled?: number } | null)?.enrolled ?? 0,
    dispatchEnabled,
    testRecipient: testRecipient || null,
    capRemaining,
  };

  // Auditoria da execução. Nunca derruba a resposta: o envio já aconteceu.
  const { error: auditErr } = await admin.rpc("marketing_audit_write", {
    p_actor: actorJson(opts.actor),
    p_action: "campaign.run",
    p_entity: "marketing_campaign",
    p_entity_id: campaignId,
    p_before: null,
    p_after: result,
    p_reason: null,
  });
  if (auditErr) console.warn("[marketing] auditoria da execução falhou:", auditErr.message);

  return result;
}
