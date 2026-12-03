// Teste de mesa da campanha: quem receberia o quê, de qual estacionamento, quem fica de fora e
// quanto custa, sem matricular, sem gravar mensagem e sem enviar nada. E o envio de teste, que
// manda as mensagens da campanha só para a lista fechada de endereços internos.
//
// O banco entrega os dados (RPC marketing_simulate_campaign, a mesma regra de quem entra que a
// matrícula usa) e aqui o fluxo é andado com as mesmas funções do motor (nextStep, decideSend,
// renderMergeTags). A previsão bate com a execução porque é o mesmo código.
// Spec: docs/specs/marketing-automation.md § 7.6 e § 7.7.

import { sendEmail as sendEmailReal, siteUrl as siteUrlReal } from "../email.ts";
import { validateCanvas } from "./canvas.ts";
import {
  type Canvas,
  type CanvasNode,
  decideSend,
  enviosDoCaminho,
  modoDaCampanha,
  nextStep,
  renderMergeTags,
} from "./engine.ts";
import { type BaseDeCusto, custoPorMensagem, custoPrevisto, type CustoPrevisto, lerBaseDeCusto, reais } from "./custo.ts";
import { type Actor, actorJson, RunError } from "./run.ts";
import { hostsDeImagem, validarBlocos } from "./email-blocos.ts";
import {
  codigosDeCupom,
  CONTEXTO_VAZIO,
  type ContextoDoEmail,
  contextoDaCampanha,
  cuponsInvalidos,
  docDaCampanha,
  montarEmailDoNo,
} from "./email-dados.ts";
import { sendWhatsAppTemplate as sendWhatsAppReal, toWhatsAppNumber } from "../whatsapp.ts";
import {
  catalogoDoCanvas,
  categoriaDaMeta,
  lerNoWhatsApp,
  montarWhatsApp,
  problemasDoWhatsApp,
  ROTULO_DA_CATEGORIA,
  type TemplateDoCatalogo,
  templateDoNo,
} from "./whatsapp.ts";

// deno-lint-ignore no-explicit-any
type Db = any;

/** Uma pessoa como o banco devolve: nova no segmento ou já na campanha com passo vencido. */
export type PessoaDoBanco = {
  contact_id: string;
  contact_key: string;
  display_name?: string | null;
  email?: string | null;
  phone?: string | null;
  email_consent?: boolean | null;
  whatsapp_consent?: boolean | null;
  email_suppressed?: boolean | null;
  whatsapp_suppressed?: boolean | null;
  location_name?: string | null;
  current_node_id?: string | null;
  doc?: Record<string, unknown> | null;
};

/** O que marketing_simulate_campaign devolve. */
export type DadosDaSimulacao = {
  campaign: {
    id: string;
    name: string;
    status: string;
    send_cap: number;
    segment_id: string | null;
    segment_name: string | null;
  };
  canvas: Canvas;
  scope: {
    problem: string | null;
    company_name: string | null;
    locations: Array<{ id: string; name: string; company?: string | null }>;
  };
  already_enrolled: number;
  eligible_total: number;
  run_cap: number;
  contacts: PessoaDoBanco[];
  by_location: Array<{ location_id: string | null; name: string | null; pessoas: number }>;
  due: PessoaDoBanco[];
  spent: { mensagens: number; email: number; whatsapp: number; custo_brl: number | string };
  dispatch: {
    enabled: boolean;
    daily_cap: number;
    sent_today: number;
    test_recipient: string | null;
    test_addresses: string[];
  };
  cost_basis: unknown;
};

export type LinhaDeEnvio = {
  node_id: string;
  canal: "email" | "whatsapp";
  titulo: string;
  /** Do WhatsApp: a categoria do template na Meta, que define o custo. */
  categoria?: string | null;
  custo_por_mensagem_brl?: number;
  nesta_execucao: number;
  ate_o_fim: number;
  seguradas: Record<string, number>;
};

export type PessoaNaSimulacao = {
  nome: string;
  email: string | null;
  unidade: string | null;
  nesta_execucao: string;
};

export type Simulacao = {
  campanha: { id: string; nome: string; status: string; modo: "continua" | "unica"; segmento: string | null };
  escopo: { empresa: string | null; unidades: string[]; problema: string | null };
  pode_executar: boolean;
  bloqueios: string[];
  avisos: string[];
  publico: {
    novos_no_segmento: number;
    entram_nesta_execucao: number;
    ja_na_campanha: number;
    com_passo_vencido: number;
    processados_nesta_execucao: number;
    teto_por_execucao: number;
    teto_da_campanha: number;
    amostra_parcial: boolean;
  };
  por_unidade: Array<{ unidade: string; pessoas: number }>;
  envios: LinhaDeEnvio[];
  mensagens: {
    nesta_execucao: { email: number; whatsapp: number };
    ate_o_fim: { email: number; whatsapp: number };
  };
  custo: {
    nesta_execucao: CustoPrevisto;
    ate_o_fim: CustoPrevisto;
    por_mensagem: { email_brl: number; whatsapp_brl: number };
    resumo: string;
    base: BaseDeCusto;
  };
  gasto: { mensagens: number; email: number; whatsapp: number; custo_brl: number; media_por_mensagem_brl: number | null };
  disparo: {
    chave_ligada: boolean;
    teto_diario: number;
    enviadas_hoje: number;
    restante_hoje: number;
    destinatario_de_ensaio: string | null;
    enderecos_de_teste: string[];
  };
  exemplo: {
    pessoa: string;
    unidade: string | null;
    channel: "email" | "whatsapp";
    subject?: string;
    body?: string;
    template?: string;
    params?: string[];
    /** Do WhatsApp: a mensagem como o cliente lê. */
    texto?: string;
  } | null;
  pessoas: PessoaNaSimulacao[];
};

/** "kallef@orbitaldev.com.br" vira "ka***@orbitaldev.com.br". Telefone fica com os 4 finais. */
export function mascararEmail(email: string | null | undefined): string | null {
  const e = String(email ?? "").trim();
  if (!e.includes("@")) return e ? "***" : null;
  const [local, dominio] = e.split("@");
  const visivel = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visivel}***@${dominio}`;
}

/** Primeiro nome e a inicial do sobrenome: dá para reconhecer sem expor o nome inteiro. */
export function nomeCurto(nome: string | null | undefined): string {
  const partes = String(nome ?? "").trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "Sem nome";
  if (partes.length === 1) return partes[0];
  return `${partes[0]} ${partes[partes.length - 1].charAt(0).toUpperCase()}.`;
}

function tituloDoNo(node: CanvasNode): string {
  if (node.type === "email") return String(node.data?.subject ?? "E-mail sem assunto");
  return String(node.data?.template ?? "Modelo sem nome");
}

function esperaEmTexto(node: CanvasNode): string {
  const h = Number(node.data?.hours ?? 24);
  if (!Number.isFinite(h) || h <= 0) return "Espera";
  if (h % 24 === 0) return `Espera ${h / 24} ${h === 24 ? "dia" : "dias"}`;
  return `Espera ${h} ${h === 1 ? "hora" : "horas"}`;
}

type Pessoa = PessoaDoBanco & { nova: boolean };

/** Monta o teste de mesa a partir do que o banco devolveu. Função pura: é o que o deno test cobre. */
export function montarSimulacao(
  d: DadosDaSimulacao,
  extra: { ctx?: ContextoDoEmail; cuponsInvalidos?: string[]; catalogoWhats?: TemplateDoCatalogo[] } = {},
): Simulacao {
  const ctx = extra.ctx ?? CONTEXTO_VAZIO;
  const canvas = (d.canvas ?? { nodes: [], edges: [] }) as Canvas;
  const base = lerBaseDeCusto(d.cost_basis);
  const modo = modoDaCampanha(canvas);
  const problemaDeEscopo = d.scope?.problem ?? null;
  const tetoPorExecucao = Number(d.run_cap) || 50;
  const tetoDaCampanha = Number(d.campaign.send_cap) || 0;
  const jaNaCampanha = Number(d.already_enrolled) || 0;
  const novos = Number(d.eligible_total) || 0;
  const entram = Math.max(0, Math.min(novos, tetoDaCampanha - jaNaCampanha));

  const bloqueios: string[] = [];
  const avisos: string[] = [];
  if (problemaDeEscopo) bloqueios.push(problemaDeEscopo);
  if (!d.campaign.segment_id) {
    bloqueios.push("A campanha não tem segmento. Escolha o público antes de executar.");
  }
  if (["paused", "archived", "done"].includes(d.campaign.status)) {
    bloqueios.push(
      d.campaign.status === "paused"
        ? "A campanha está pausada. Retome antes de executar."
        : "A campanha está encerrada. Crie outra para mandar de novo.",
    );
  }
  for (const p of validateCanvas(canvas)) bloqueios.push(`Fluxo: ${p.message}`);
  const catalogo = extra.catalogoWhats ?? null;
  if (catalogo) for (const p of problemasDoWhatsApp(canvas, catalogo)) bloqueios.push(p);
  const tplDoNo = (node: CanvasNode) => (catalogo ? templateDoNo(lerNoWhatsApp(node), catalogo) : null);
  const categoriaDoNo = (node: CanvasNode) => {
    const t = tplDoNo(node);
    return t ? categoriaDaMeta(t.category) : "marketing" as const;
  };
  const custoDoNo = (node: CanvasNode) =>
    custoPorMensagem(node.type === "email" ? "email" : "whatsapp", base, categoriaDoNo(node));
  for (const c of extra.cuponsInvalidos ?? []) {
    bloqueios.push(`O cupom ${c} não existe, está inativo ou venceu.`);
  }
  if (entram > tetoPorExecucao) {
    bloqueios.push(
      `Esta execução colocaria ${entram} pessoas na campanha, acima do teto de ${tetoPorExecucao} por execução. ` +
        `Baixe o teto de pessoas da campanha para ${tetoPorExecucao} ou menos, ou divida o segmento.`,
    );
  }

  // A ordem da execução: quem já estava com passo vencido vem antes (entrou antes), depois os
  // novos por ordem de cadastro. A rodada processa até o teto por execução.
  const novosQueEntram = (d.contacts ?? []).slice(0, entram).map((p) => ({ ...p, nova: true }));
  const fila: Pessoa[] = [...(d.due ?? []).map((p) => ({ ...p, nova: false })), ...novosQueEntram];
  const processados = fila.slice(0, tetoPorExecucao);
  const amostraParcial = entram > (d.contacts ?? []).length;

  const restanteHoje = Math.max(0, (Number(d.dispatch.daily_cap) || 0) - (Number(d.dispatch.sent_today) || 0));
  let saidasContadas = 0;

  const linhas = new Map<string, LinhaDeEnvio>();
  const linha = (node: CanvasNode): LinhaDeEnvio => {
    let l = linhas.get(node.id);
    if (!l) {
      l = {
        node_id: node.id,
        canal: node.type as "email" | "whatsapp",
        titulo: tituloDoNo(node),
        ...(node.type === "whatsapp"
          ? { categoria: tplDoNo(node) ? ROTULO_DA_CATEGORIA[categoriaDoNo(node)] : null }
          : {}),
        custo_por_mensagem_brl: custoDoNo(node),
        nesta_execucao: 0,
        ate_o_fim: 0,
        seguradas: {},
      };
      linhas.set(node.id, l);
    }
    return l;
  };

  const decidir = (p: Pessoa, node: CanvasNode) => {
    const canal = node.type as "email" | "whatsapp";
    const dec = decideSend({
      channel: canal,
      address: canal === "email" ? p.email : p.phone,
      consent: canal === "email" ? Boolean(p.email_consent) : Boolean(p.whatsapp_consent),
      suppressed: canal === "email" ? Boolean(p.email_suppressed) : Boolean(p.whatsapp_suppressed),
      // O teste de mesa responde "o que sai quando a chave estiver ligada". A chave vai à parte.
      dispatchEnabled: true,
      capRemaining: restanteHoje - saidasContadas,
    });
    // Variável vazia para esta pessoa fica de fora, igual ao envio (run.ts).
    const tpl = canal === "whatsapp" && dec.status === "queued" ? tplDoNo(node) : null;
    if (tpl) {
      const m = montarWhatsApp(node, docDaCampanha((p.doc ?? {}) as Record<string, unknown>, ctx), tpl);
      if (m.vazias.length > 0) return { status: "suppressed" as const, reason: `sem valor para ${m.vazias.join(", ")}` };
    }
    return dec;
  };

  const nesta = { email: 0, whatsapp: 0 };
  let whatsNestaBrl = 0;
  const pessoas: PessoaNaSimulacao[] = [];
  let exemplo: Simulacao["exemplo"] = null;

  for (const p of processados) {
    const doc = docDaCampanha((p.doc ?? {}) as Record<string, unknown>, ctx);
    const passo = nextStep(canvas, p.nova ? null : (p.current_node_id ?? null), doc);
    let oQue = "Termina o fluxo";
    if (passo.kind === "wait") {
      oQue = esperaEmTexto(passo.node);
    } else if (passo.kind === "deliver") {
      const node = passo.node;
      const l = linha(node);
      const dec = decidir(p, node);
      if (dec.status === "queued") {
        saidasContadas += 1;
        l.nesta_execucao += 1;
        nesta[l.canal] += 1;
        if (l.canal === "whatsapp") whatsNestaBrl += custoDoNo(node);
        // O exemplo sai do montador do envio: o que o admin vê é o que o cliente recebe.
        const montado = node.type === "email" ? montarEmailDoNo(node, doc, ctx, `${siteUrlReal()}/descadastro`) : null;
        const tpl = node.type === "whatsapp" ? tplDoNo(node) : null;
        const whats = tpl ? montarWhatsApp(node, doc, tpl) : null;
        oQue = montado ? `E-mail: ${montado.subject}` : `WhatsApp: ${String(node.data?.template ?? "")}`;
        if (!exemplo) {
          exemplo = montado
            ? {
              pessoa: nomeCurto(p.display_name),
              unidade: p.location_name ?? null,
              channel: "email",
              subject: montado.subject,
              body: montado.html,
            }
            : {
              pessoa: nomeCurto(p.display_name),
              unidade: p.location_name ?? null,
              channel: "whatsapp",
              template: String(node.data?.template ?? ""),
              params: whats
                ? [...whats.headerParams, ...whats.bodyParams]
                : Array.isArray(node.data?.params)
                ? (node.data?.params as string[]).map((x) => renderMergeTags(String(x), doc))
                : [],
              ...(whats ? { texto: whats.texto } : {}),
            };
        }
      } else {
        const motivo = dec.reason ?? "fica de fora";
        l.seguradas[motivo] = (l.seguradas[motivo] ?? 0) + 1;
        oQue = `Fica de fora: ${motivo}`;
      }
    }
    if (pessoas.length < 50) {
      pessoas.push({
        nome: nomeCurto(p.display_name),
        email: mascararEmail(p.email),
        unidade: p.location_name ?? null,
        nesta_execucao: oQue,
      });
    }
  }

  // Até o fim do fluxo: todo novo que entra e todo vencido, cada um pelo caminho inteiro, contando
  // só o que passaria por consentimento, supressão e endereço.
  const ateOFim = { email: 0, whatsapp: 0 };
  let whatsAteOFimBrl = 0;
  for (const p of [...(d.due ?? []).map((x) => ({ ...x, nova: false })), ...novosQueEntram] as Pessoa[]) {
    const doc = docDaCampanha((p.doc ?? {}) as Record<string, unknown>, ctx);
    for (const node of enviosDoCaminho(canvas, p.nova ? null : (p.current_node_id ?? null), doc)) {
      const canal = node.type as "email" | "whatsapp";
      const dec = decideSend({
        channel: canal,
        address: canal === "email" ? p.email : p.phone,
        consent: canal === "email" ? Boolean(p.email_consent) : Boolean(p.whatsapp_consent),
        suppressed: canal === "email" ? Boolean(p.email_suppressed) : Boolean(p.whatsapp_suppressed),
        dispatchEnabled: true,
        capRemaining: Number.MAX_SAFE_INTEGER,
      });
      if (dec.status !== "queued") continue;
      linha(node).ate_o_fim += 1;
      ateOFim[canal] += 1;
      if (canal === "whatsapp") whatsAteOFimBrl += custoDoNo(node);
    }
  }

  const custoNesta = custoPrevisto(nesta, base, whatsNestaBrl);
  const custoAteOFim = custoPrevisto(ateOFim, base, whatsAteOFimBrl);
  const gastoTotal = Number(d.spent?.custo_brl ?? 0) || 0;
  const gastoMsgs = Number(d.spent?.mensagens ?? 0) || 0;

  if (!d.dispatch.enabled) {
    avisos.push("A chave geral está desligada: executar agora grava as mensagens como seguradas e ninguém recebe.");
  }
  if (d.dispatch.test_recipient) {
    avisos.push(`O destinatário de ensaio está ligado: todo e-mail vai para ${d.dispatch.test_recipient} em vez do cliente.`);
  }
  const seguradasPeloTeto = [...linhas.values()].reduce(
    (s, l) => s + (l.seguradas["teto de envio do dia atingido"] ?? 0),
    0,
  );
  if (seguradasPeloTeto > 0) {
    avisos.push(`O teto do dia segura ${seguradasPeloTeto} mensagens. Elas saem na próxima execução com teto livre.`);
  }
  if (fila.length > processados.length) {
    avisos.push(`Cabem ${processados.length} pessoas por execução. As outras ${fila.length - processados.length} ficam para a próxima.`);
  }
  if (amostraParcial) {
    avisos.push("O público é maior que a amostra lida: as contagens por pessoa valem para a amostra.");
  }
  if (modo === "continua") {
    avisos.push("Campanha contínua: com ela em andamento e a chave ligada, a rotina roda sozinha a cada 15 minutos, das 8h às 21h, e pega quem entrar no segmento.");
  }

  // "Até o fim" só aparece quando o fluxo ainda tem envio depois desta execução.
  const resumoDoCusto = (nesta.email + nesta.whatsapp === 0
    ? "Nenhuma mensagem sai nesta execução."
    : `${reais(custoNesta.total_brl)} nesta execução (${nesta.email} e-mails e ${nesta.whatsapp} WhatsApp).`) +
    (custoAteOFim.total_brl > custoNesta.total_brl
      ? ` Até o fim do fluxo: ${reais(custoAteOFim.total_brl)}${custoAteOFim.total_brl >= 0.005 ? " no máximo" : ""}.`
      : "");

  return {
    campanha: {
      id: d.campaign.id,
      nome: d.campaign.name,
      status: d.campaign.status,
      modo,
      segmento: d.campaign.segment_name ?? null,
    },
    escopo: {
      empresa: d.scope?.company_name ?? null,
      unidades: (d.scope?.locations ?? []).map((l) => l.name),
      problema: problemaDeEscopo,
    },
    pode_executar: bloqueios.length === 0,
    bloqueios,
    avisos,
    publico: {
      novos_no_segmento: novos,
      entram_nesta_execucao: entram,
      ja_na_campanha: jaNaCampanha,
      com_passo_vencido: (d.due ?? []).length,
      processados_nesta_execucao: processados.length,
      teto_por_execucao: tetoPorExecucao,
      teto_da_campanha: tetoDaCampanha,
      amostra_parcial: amostraParcial,
    },
    por_unidade: (d.by_location ?? []).map((u) => ({ unidade: u.name ?? "Sem unidade", pessoas: u.pessoas })),
    envios: [...linhas.values()],
    mensagens: { nesta_execucao: nesta, ate_o_fim: ateOFim },
    custo: {
      nesta_execucao: custoNesta,
      ate_o_fim: custoAteOFim,
      por_mensagem: {
        email_brl: custoPorMensagem("email", base),
        // O do primeiro passo de WhatsApp do fluxo; cada linha de envio traz o seu.
        whatsapp_brl: (() => {
          const n = canvas.nodes.find((x) => x.type === "whatsapp");
          return n ? custoDoNo(n) : custoPorMensagem("whatsapp", base);
        })(),
      },
      resumo: resumoDoCusto,
      base,
    },
    gasto: {
      mensagens: gastoMsgs,
      email: Number(d.spent?.email ?? 0) || 0,
      whatsapp: Number(d.spent?.whatsapp ?? 0) || 0,
      custo_brl: gastoTotal,
      media_por_mensagem_brl: gastoMsgs > 0 ? Math.round((gastoTotal / gastoMsgs) * 1e6) / 1e6 : null,
    },
    disparo: {
      chave_ligada: Boolean(d.dispatch.enabled),
      teto_diario: Number(d.dispatch.daily_cap) || 0,
      enviadas_hoje: Number(d.dispatch.sent_today) || 0,
      restante_hoje: restanteHoje,
      destinatario_de_ensaio: d.dispatch.test_recipient ?? null,
      enderecos_de_teste: d.dispatch.test_addresses ?? [],
    },
    exemplo,
    pessoas,
  };
}

async function dadosDoBanco(admin: Db, campaignId: string): Promise<DadosDaSimulacao> {
  const { data, error } = await admin.rpc("marketing_simulate_campaign", { p_campaign_id: campaignId });
  if (error) throw new RunError(error.code === "42501" ? 403 : 400, error.message);
  if (!data) throw new RunError(404, "Campanha não encontrada.");
  return data as DadosDaSimulacao;
}

/** Teste de mesa de uma campanha. Não grava nada; a auditoria registra que foi feito. */
export async function simularCampanha(admin: Db, campaignId: string, actor?: Actor): Promise<Simulacao> {
  const d = await dadosDoBanco(admin, campaignId);
  const locs = (d.scope?.locations ?? []).map((l) => l.id);
  const ctx = d.scope?.problem ? CONTEXTO_VAZIO : await contextoDaCampanha(admin, locs);
  const canvasDaCampanha = (d.canvas ?? { nodes: [], edges: [] }) as Canvas;
  const invalidos = await cuponsInvalidos(admin, codigosDeCupom(canvasDaCampanha));
  const catalogoWhats = await catalogoDoCanvas(admin, canvasDaCampanha);
  const sim = montarSimulacao(d, { ctx, cuponsInvalidos: invalidos, catalogoWhats });
  if (actor) {
    const { error } = await admin.rpc("marketing_audit_write", {
      p_actor: actorJson(actor),
      p_action: "campaign.simulate",
      p_entity: "marketing_campaign",
      p_entity_id: campaignId,
      p_before: null,
      p_after: {
        pode_executar: sim.pode_executar,
        bloqueios: sim.bloqueios,
        entram: sim.publico.entram_nesta_execucao,
        mensagens: sim.mensagens.nesta_execucao,
        custo_brl: sim.custo.nesta_execucao.total_brl,
      },
      p_reason: null,
    });
    if (error) console.warn("[marketing] auditoria da simulação falhou:", error.message);
  }
  return sim;
}

export type ResultadoDoTeste = {
  /** O e-mail que recebeu o teste (vazio quando o teste foi só de WhatsApp). */
  para: string;
  contato_de_exemplo: string | null;
  unidade: string | null;
  enviados: Array<{ node_id: string; assunto: string }>;
  falhas: Array<{ node_id: string; erro: string }>;
  /** O WhatsApp de teste: para qual telefone (com os 4 finais) e o que saiu. */
  whatsapp: {
    para: string | null;
    enviados: Array<{ node_id: string; template: string; texto: string }>;
    falhas: Array<{ node_id: string; erro: string }>;
  };
  /** Mantido para quem lia o formato antigo: sempre vazio, o WhatsApp agora tem teste. */
  whatsapp_sem_teste: string[];
};

type DepsDoTeste = {
  sendEmail: typeof sendEmailReal;
  sendWhatsAppTemplate: typeof sendWhatsAppReal;
  siteUrl: typeof siteUrlReal;
};

const finais = (tel: string) => `final ${tel.replace(/\D/g, "").slice(-4)}`;

/** Lista fechada de telefones de teste, em app_setting.marketing_test_phones (só pela tela). */
export function lerTelefonesDeTeste(valor: unknown): string[] {
  return String(valor ?? "")
    .split(/[,;\n]/)
    .map((t) => toWhatsAppNumber(t))
    .filter((t): t is string => Boolean(t));
}

/**
 * Manda as mensagens da campanha para os contatos internos de teste, com os dados de uma pessoa
 * real do público para as etiquetas saírem preenchidas: o e-mail para um endereço da lista fechada
 * (app_setting.marketing_test_addresses) e o WhatsApp para um telefone da lista fechada
 * (app_setting.marketing_test_phones). Não matricula, não grava marketing_message, não conta no
 * teto do dia e funciona com a chave geral desligada. `canal` escolhe o que testar.
 */
export async function enviarTeste(
  admin: Db,
  campaignId: string,
  opts: {
    para?: string | null;
    telefone?: string | null;
    canal?: "email" | "whatsapp" | "todos" | null;
    contactKey?: string | null;
    actor: Actor;
    deps?: Partial<DepsDoTeste>;
  },
): Promise<ResultadoDoTeste> {
  const deps: DepsDoTeste = {
    sendEmail: opts.deps?.sendEmail ?? sendEmailReal,
    sendWhatsAppTemplate: opts.deps?.sendWhatsAppTemplate ?? sendWhatsAppReal,
    siteUrl: opts.deps?.siteUrl ?? siteUrlReal,
  };
  const canal = opts.canal ?? "todos";
  const d = await dadosDoBanco(admin, campaignId);
  if (d.scope?.problem) throw new RunError(409, d.scope.problem);

  const canvas = (d.canvas ?? { nodes: [], edges: [] }) as Canvas;
  const pessoas = [...(d.contacts ?? []), ...(d.due ?? [])];
  // O exemplo é alguém que receberia a mensagem de verdade: o teste mostra a mensagem como sai.
  const pessoa = (opts.contactKey ? pessoas.find((p) => p.contact_key === opts.contactKey) : null) ??
    pessoas.find((p) => p.email && p.email_consent && !p.email_suppressed) ??
    pessoas.find((p) => p.phone && p.whatsapp_consent && !p.whatsapp_suppressed) ??
    pessoas[0] ?? null;
  const ctx = await contextoDaCampanha(admin, (d.scope?.locations ?? []).map((l) => l.id));
  // Sem ninguém no público agora, o teste usa uma pessoa de exemplo: variável vazia a Meta recusa.
  const doc = docDaCampanha((pessoa?.doc ?? DOC_EXEMPLO) as Record<string, unknown>, ctx);

  let nos = enviosDoCaminho(canvas, null, doc);
  if (!nos.some((n) => n.type === "email")) nos = [...nos, ...canvas.nodes.filter((n) => n.type === "email")];
  const emails = canal === "whatsapp" ? [] : nos.filter((n) => n.type === "email").slice(0, 5);
  const whatsapps = canal === "email" ? [] : canvas.nodes.filter((n) => n.type === "whatsapp").slice(0, 3);
  if (emails.length === 0 && whatsapps.length === 0) {
    throw new RunError(400, canal === "whatsapp" ? "A campanha não tem WhatsApp para testar." : "A campanha não tem mensagem para testar.");
  }

  const { data: settings } = await admin
    .from("app_setting")
    .select("key, value")
    .in("key", [
      "marketing_email_from",
      "marketing_email_reply_to",
      "partner_email_from",
      "support_inbox",
      "marketing_test_phones",
    ]);
  const cfg: Record<string, string> = Object.fromEntries(
    (settings ?? []).map((r: { key: string; value: string }) => [r.key, r.value ?? ""]),
  );

  // ── E-mail ────────────────────────────────────────────────────────────────
  let para = "";
  const enviados: ResultadoDoTeste["enviados"] = [];
  const falhas: ResultadoDoTeste["falhas"] = [];
  if (emails.length > 0) {
    const lista = (d.dispatch?.test_addresses ?? []).map((x) => x.toLowerCase());
    if (lista.length === 0) throw new RunError(409, "Não há endereço de teste configurado.");
    para = String(opts.para ?? lista[0]).trim().toLowerCase();
    if (!lista.includes(para)) {
      throw new RunError(403, `O envio de teste só vai para os endereços internos da lista (${lista.join(", ")}).`);
    }
    const from = (cfg.marketing_email_from || cfg.partner_email_from || "").trim();
    const replyTo = (cfg.marketing_email_reply_to || cfg.support_inbox || "").trim() || undefined;
    for (const node of emails) {
      const montado = montarEmailDoNo(node, doc, ctx, `${deps.siteUrl()}/descadastro`);
      const res = await deps.sendEmail({ from, to: para, replyTo, subject: `[Teste] ${montado.subject}`, html: montado.html });
      if (res.ok) enviados.push({ node_id: node.id, assunto: montado.subject });
      else falhas.push({ node_id: node.id, erro: res.error ?? "falha no envio" });
    }
  }

  // ── WhatsApp ──────────────────────────────────────────────────────────────
  const whatsapp: ResultadoDoTeste["whatsapp"] = { para: null, enviados: [], falhas: [] };
  if (whatsapps.length > 0) {
    const telefones = lerTelefonesDeTeste(cfg.marketing_test_phones);
    if (telefones.length === 0) throw new RunError(409, "Não há telefone de teste configurado.");
    const tel = opts.telefone ? toWhatsAppNumber(opts.telefone) : telefones[0];
    if (!tel || !telefones.includes(tel)) {
      throw new RunError(403, `O WhatsApp de teste só vai para os telefones internos da lista (${telefones.map(finais).join(", ")}).`);
    }
    whatsapp.para = finais(tel);
    const catalogo = await catalogoDoCanvas(admin, canvas);
    const problemas = problemasDoWhatsApp({ nodes: whatsapps, edges: [] }, catalogo);
    for (const node of whatsapps) {
      const tpl = templateDoNo(lerNoWhatsApp(node), catalogo);
      const problema = problemas.find((p) => p.includes(` ${lerNoWhatsApp(node).template} `));
      if (!tpl || problema) {
        whatsapp.falhas.push({ node_id: node.id, erro: problema ?? "Passo de WhatsApp sem template." });
        continue;
      }
      const m = montarWhatsApp(node, doc, tpl);
      if (m.vazias.length > 0) {
        whatsapp.falhas.push({ node_id: node.id, erro: `Sem valor para ${m.vazias.join(", ")}.` });
        continue;
      }
      const res = await deps.sendWhatsAppTemplate({
        to: tel,
        template: m.template,
        headerParams: m.headerParams,
        bodyParams: m.bodyParams,
        buttonParams: m.buttonParams,
        language: m.language,
        headerNames: m.headerNames,
        bodyNames: m.bodyNames,
      });
      if (res.ok) whatsapp.enviados.push({ node_id: node.id, template: m.template, texto: m.texto });
      else whatsapp.falhas.push({ node_id: node.id, erro: res.error ?? "falha no envio" });
    }
  }

  const resultado: ResultadoDoTeste = {
    para,
    contato_de_exemplo: pessoa ? nomeCurto(pessoa.display_name) : null,
    unidade: pessoa?.location_name ?? null,
    enviados,
    falhas,
    whatsapp,
    whatsapp_sem_teste: [],
  };
  const { error } = await admin.rpc("marketing_audit_write", {
    p_actor: actorJson(opts.actor),
    p_action: "campaign.test_send",
    p_entity: "marketing_campaign",
    p_entity_id: campaignId,
    p_before: null,
    p_after: resultado,
    p_reason: null,
  });
  if (error) console.warn("[marketing] auditoria do envio de teste falhou:", error.message);
  return resultado;
}

const DOC_EXEMPLO: Record<string, unknown> = {
  display_name: "Maria Souza",
  bookings_count: 2,
  avg_ticket: 180,
  total_spent: 360,
  days_since_last: 40,
  vehicle_model: "Onix",
};

/**
 * Prévia de um e-mail em blocos, para a tela (Edge marketing-run, ação "previa") e para o chat (tool
 * marketing_preview_email). Com campanha, usa uma pessoa real do público e as unidades dela; sem,
 * uma pessoa de exemplo e as unidades pedidas. Devolve também os problemas dos blocos e as fotos de
 * e-mail das unidades, que o editor oferece para escolha. Não grava nada.
 */
export async function previaDoEmail(
  admin: Db,
  entrada: {
    campaignId?: string | null;
    locationIds?: string[] | null;
    email: { subject: string; preheader?: string | null; blocks: unknown };
  },
): Promise<{ subject: string; html: string; problemas: string[]; fotos: string[] }> {
  let locs = entrada.locationIds ?? null;
  let doc = DOC_EXEMPLO;
  if (entrada.campaignId) {
    const { data: camp } = await admin
      .from("marketing_campaign")
      .select("location_ids")
      .eq("id", entrada.campaignId)
      .maybeSingle();
    const daCampanha = (camp?.location_ids as string[] | null) ?? null;
    if (daCampanha && daCampanha.length > 0) locs = daCampanha;
    const { data: amostra } = await admin
      .rpc("marketing_campaign_eligible", { p_campaign_id: entrada.campaignId })
      .limit(1);
    if (Array.isArray(amostra) && amostra[0]?.doc) doc = amostra[0].doc as Record<string, unknown>;
  }
  const ctx = await contextoDaCampanha(admin, locs);
  // @ts-expect-error - Deno global
  const hosts = hostsDeImagem(siteUrlReal(), Deno.env.get("SUPABASE_URL") ?? "");
  const problemas = validarBlocos(entrada.email.blocks, hosts);
  const blocos = Array.isArray(entrada.email.blocks) ? entrada.email.blocks : [];
  const node = {
    id: "previa",
    type: "email" as const,
    data: { subject: entrada.email.subject, preheader: entrada.email.preheader ?? null, blocks: blocos },
  };
  const montado = montarEmailDoNo(node, doc, ctx, `${siteUrlReal()}/descadastro`);
  return { ...montado, problemas, fotos: ctx.fotos };
}
