// Gestão de templates do WhatsApp pelo Hub (fase 1): rascunho, envio para aprovação, duplicar,
// apagar, detalhe com histórico e saúde do número. A tela (Edge marketing-run) e as ferramentas de
// IA (handlers.ts) chamam estas funções, então as travas valem igual para os dois.
// Spec: docs/specs/whatsapp-meta-templates.md § 4 (fase 1).
//
// Regras fixas:
// - Template feito no Hub usa variável com nome ({{nome}}, {{estacionamento}}), igual às marcações
//   da campanha, para o passo de WhatsApp sair mapeado.
// - Só rascunho se edita. Template já enviado à Meta fica só leitura; para mudar, duplica (_v2).
// - Apagar recusa template usado por campanha que não foi arquivada nem encerrada.

import { type WhatsAppConfig, whatsappConfigFromEnv } from "../whatsapp.ts";
import { apagarTemplateNaMeta, type ComponenteMeta, criarTemplateNaMeta, saudeDoNumero } from "../whatsapp-meta.ts";
import type { BaseDeCusto } from "./custo.ts";
import type { Actor } from "./run.ts";
import { listarTemplates, rotuloDoStatus, variaveisDoTemplate } from "./whatsapp.ts";

// deno-lint-ignore no-explicit-any
type Db = any;

export type Via = "tela" | "mcp" | "assistente";

export type BotaoDoModelo = {
  tipo: "url" | "resposta" | "telefone";
  texto: string;
  url?: string | null;
  telefone?: string | null;
  /** Do botão de URL com variável no fim ({{1}}): o pedaço de exemplo que a Meta pede. */
  exemplo?: string | null;
};

export type ModeloDeWhatsApp = {
  nome: string;
  idioma: string;
  categoria: "marketing" | "utilidade";
  cabecalho: string | null;
  corpo: string;
  rodape: string | null;
  botoes: BotaoDoModelo[];
  /** Exemplo de cada variável com nome, como { nome: "Ana" }. A Meta não aprova sem exemplo. */
  exemplos: Record<string, string>;
};

export class GestaoError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const VARIAVEL = /\{\{\s*([^{}]*?)\s*\}\}/g;
const chaves = (t: string | null | undefined) => [...String(t ?? "").matchAll(VARIAVEL)].map((m) => m[1]);
const texto = (v: unknown) => (typeof v === "string" ? v : "");

/** O modelo como chega da tela ou da ferramenta, com o que faltar preenchido. */
export function lerModelo(b: unknown): ModeloDeWhatsApp {
  const o = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
  const ex = o.exemplos && typeof o.exemplos === "object" ? (o.exemplos as Record<string, unknown>) : {};
  return {
    nome: texto(o.nome).trim(),
    idioma: texto(o.idioma).trim() || "pt_BR",
    categoria: o.categoria === "utilidade" ? "utilidade" : "marketing",
    cabecalho: texto(o.cabecalho).trim() || null,
    corpo: texto(o.corpo).trim(),
    rodape: texto(o.rodape).trim() || null,
    botoes: (Array.isArray(o.botoes) ? o.botoes : []).map((x) => {
      const b = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
      const tipo = b.tipo === "url" || b.tipo === "telefone" ? b.tipo : "resposta";
      return {
        tipo,
        texto: texto(b.texto).trim(),
        url: texto(b.url).trim() || null,
        telefone: texto(b.telefone).trim() || null,
        exemplo: texto(b.exemplo).trim() || null,
      } as BotaoDoModelo;
    }),
    exemplos: Object.fromEntries(Object.entries(ex).map(([k, v]) => [k.trim(), String(v ?? "").trim()])),
  };
}

/** O que impede o modelo de ir para a Meta, em português, um problema por linha. */
export function validarModelo(m: ModeloDeWhatsApp): string[] {
  const p: string[] = [];
  if (!/^[a-z0-9_]{1,512}$/.test(m.nome)) p.push("O nome usa só letras minúsculas, números e _, como movepark_abandono_v2.");
  if (!/^[a-z]{2}(_[A-Z]{2})?$/.test(m.idioma)) p.push("O idioma é o código da Meta, como pt_BR.");
  if (!m.corpo) p.push("O corpo da mensagem está vazio.");
  if (m.corpo.length > 1024) p.push("O corpo passa de 1.024 caracteres.");
  if (m.cabecalho && m.cabecalho.length > 60) p.push("O cabeçalho passa de 60 caracteres.");
  if (m.rodape && m.rodape.length > 60) p.push("O rodapé passa de 60 caracteres.");
  if (chaves(m.rodape).length > 0) p.push("O rodapé não aceita variável.");
  if (chaves(m.cabecalho).length > 1) p.push("O cabeçalho aceita uma variável só.");

  const todas = [...chaves(m.cabecalho), ...chaves(m.corpo)];
  for (const c of new Set(todas)) {
    if (/^\d+$/.test(c)) p.push(`Use variável com nome, como {{nome}}, no lugar de {{${c}}}.`);
    else if (!/^[a-z][a-z0-9_]*$/.test(c)) p.push(`A variável {{${c}}} usa só letras minúsculas, números e _.`);
    else if (!m.exemplos[c]) p.push(`Falta o exemplo da variável {{${c}}}: a Meta não aprova sem ele.`);
  }
  if (/^\{\{/.test(m.corpo) || /\}\}$/.test(m.corpo)) p.push("O corpo não pode começar nem terminar com variável.");
  if (/\}\}\s*\{\{/.test(m.corpo)) p.push("Duas variáveis seguidas no corpo: ponha texto entre elas.");

  if (m.botoes.length > 10) p.push("São no máximo 10 botões.");
  if (m.botoes.filter((b) => b.tipo === "url").length > 2) p.push("São no máximo 2 botões de link.");
  if (m.botoes.filter((b) => b.tipo === "telefone").length > 1) p.push("É no máximo 1 botão de ligação.");
  m.botoes.forEach((b, i) => {
    const n = `Botão ${i + 1}:`;
    if (!b.texto) p.push(`${n} falta o texto.`);
    if (b.texto.length > 25) p.push(`${n} o texto passa de 25 caracteres.`);
    if (b.tipo === "url") {
      if (!/^https:\/\/\S+$/.test(b.url ?? "")) p.push(`${n} o link precisa começar com https://.`);
      const vs = chaves(b.url);
      if (vs.length > 1 || (vs.length === 1 && (vs[0] !== "1" || !/\{\{\s*1\s*\}\}$/.test(b.url ?? "")))) {
        p.push(`${n} o link aceita uma variável só, {{1}}, no fim.`);
      }
      if (vs.length === 1 && !b.exemplo) p.push(`${n} falta o exemplo do fim do link.`);
    }
    if (b.tipo === "telefone" && !/^\+\d{10,15}$/.test(b.telefone ?? "")) {
      p.push(`${n} o telefone vai com DDI, como +5511999999999.`);
    }
  });
  return p;
}

/** Os componentes no formato da Meta, com variável nomeada e os exemplos. */
export function componentesDoModelo(m: ModeloDeWhatsApp): ComponenteMeta[] {
  const exemplosDe = (t: string | null) => chaves(t).map((c) => ({ param_name: c, example: m.exemplos[c] }));
  const out: ComponenteMeta[] = [];
  if (m.cabecalho) {
    const ex = exemplosDe(m.cabecalho);
    out.push({
      type: "HEADER",
      format: "TEXT",
      text: m.cabecalho,
      ...(ex.length > 0 ? { example: { header_text_named_params: ex } } : {}),
    });
  }
  const exCorpo = exemplosDe(m.corpo);
  out.push({ type: "BODY", text: m.corpo, ...(exCorpo.length > 0 ? { example: { body_text_named_params: exCorpo } } : {}) });
  if (m.rodape) out.push({ type: "FOOTER", text: m.rodape });
  if (m.botoes.length > 0) {
    out.push({
      type: "BUTTONS",
      buttons: m.botoes.map((b) =>
        b.tipo === "url"
          ? { type: "URL", text: b.texto, url: b.url ?? "", ...(chaves(b.url).length > 0 ? { example: [b.exemplo ?? ""] } : {}) }
          : b.tipo === "telefone"
          ? { type: "PHONE_NUMBER", text: b.texto, phone_number: b.telefone ?? "" }
          : { type: "QUICK_REPLY", text: b.texto }
      ),
    });
  }
  return out;
}

/** O nome que a variável posicional ganha ao duplicar um template antigo ({{1}} vira {{nome}}). */
function nomeParaPosicional(onde: string, exemplo: string | null, usados: Set<string>, i: number): string {
  const ex = String(exemplo ?? "");
  const base = onde === "header"
    ? "nome"
    : /^https?:\/\//i.test(ex)
    ? "link_estacionamento"
    : /park|estacion/i.test(ex)
    ? "estacionamento"
    : `variavel_${i + 1}`;
  let n = base;
  for (let k = 2; usados.has(n); k++) n = `${base}_${k}`;
  usados.add(n);
  return n;
}

/** O modelo editável a partir dos componentes de um template da Meta (para duplicar). */
export function modeloDosComponentes(
  nome: string,
  idioma: string,
  categoria: string | null,
  components: ComponenteMeta[],
): ModeloDeWhatsApp {
  const vars = variaveisDoTemplate(components);
  const usados = new Set<string>();
  const exemplos: Record<string, string> = {};
  const trocar = (textoOriginal: string, onde: "header" | "body") => {
    let i = 0;
    return textoOriginal.replace(VARIAVEL, (_todo, chave: string) => {
      const v = vars.find((x) => x.onde === onde && x.chave === chave);
      const nomeVar = /^\d+$/.test(chave) ? nomeParaPosicional(onde, v?.exemplo ?? null, usados, i) : chave;
      i += 1;
      exemplos[nomeVar] = v?.exemplo ?? "";
      return `{{${nomeVar}}}`;
    });
  };
  const de = (tipo: string) => components.find((c) => String(c.type ?? "").toUpperCase() === tipo);
  const cab = de("HEADER");
  return {
    nome,
    idioma,
    categoria: String(categoria ?? "").toUpperCase() === "UTILITY" ? "utilidade" : "marketing",
    cabecalho: cab && String(cab.format ?? "TEXT").toUpperCase() === "TEXT" && cab.text ? trocar(cab.text, "header") : null,
    corpo: trocar(de("BODY")?.text ?? "", "body"),
    rodape: de("FOOTER")?.text ?? null,
    botoes: (de("BUTTONS")?.buttons ?? []).map((b) => {
      const t = String(b.type ?? "").toUpperCase();
      return t === "URL"
        ? { tipo: "url", texto: b.text ?? "", url: b.url ?? null, exemplo: Array.isArray(b.example) ? String(b.example[0] ?? "") : null }
        : t === "PHONE_NUMBER"
        ? { tipo: "telefone", texto: b.text ?? "", telefone: b.phone_number ?? null }
        : { tipo: "resposta", texto: b.text ?? "" };
    }) as BotaoDoModelo[],
    exemplos,
  };
}

// ── Banco ──────────────────────────────────────────────────────────────────

type Ctx = { actor: Actor; via: Via };

async function evento(
  admin: Db,
  templateId: string,
  kind: string,
  ctx: Ctx | { via: "sync" },
  extra: { de?: string | null; para?: string | null; motivo?: string | null } = {},
) {
  const { error } = await admin.from("whatsapp_template_event").insert({
    template_id: templateId,
    kind,
    de: extra.de ?? null,
    para: extra.para ?? null,
    motivo: extra.motivo ?? null,
    via: ctx.via,
    actor_label: "actor" in ctx ? ctx.actor.label : "Rotina de campanhas",
  });
  if (error) console.warn("[whatsapp] histórico do template falhou:", error.message);
}

export { evento as registrarEventoDoTemplate };

async function linhaDoTemplate(admin: Db, nome: string, idioma?: string | null) {
  let q = admin.from("whatsapp_template")
    .select("id, meta_id, name, language, status, category, requested_category, origin, components, hub_form, deleted_at")
    .eq("name", nome)
    .is("deleted_at", null);
  if (idioma) q = q.eq("language", idioma);
  const { data, error } = await q;
  if (error) throw error;
  const linhas = (data ?? []) as Array<Record<string, unknown>>;
  const linha = linhas.find((l) => l.language === (idioma ?? "pt_BR")) ?? linhas[0];
  if (!linha) throw new GestaoError(404, `Não achei o template ${nome}${idioma ? ` (${idioma})` : ""} no catálogo.`);
  return linha;
}

/** Campanhas não encerradas que usam o template num passo de WhatsApp. */
export async function campanhasQueUsam(admin: Db, nome: string, soAtivas = false): Promise<Array<{ id: string; nome: string; status: string }>> {
  let q = admin.from("marketing_campaign").select("id, name, status, canvas").is("deleted_at", null);
  if (soAtivas) q = q.not("status", "in", "(archived,done)");
  const { data, error } = await q;
  if (error) throw error;
  return ((data ?? []) as Array<{ id: string; name: string; status: string; canvas: { nodes?: Array<{ type: string; data?: Record<string, unknown> }> } }>)
    .filter((c) => (c.canvas?.nodes ?? []).some((n) => n.type === "whatsapp" && String(n.data?.template ?? "") === nome))
    .map((c) => ({ id: c.id, nome: c.name, status: c.status }));
}

const CATEGORIA_DA_META = { marketing: "MARKETING", utilidade: "UTILITY" } as const;

/**
 * Cria ou edita um rascunho. Só rascunho se edita: template já enviado à Meta fica só leitura, e
 * para mudar duplica. O nome não pode repetir um que exista ou tenha existido no catálogo (a Meta
 * trava o nome apagado por 30 dias).
 */
export async function salvarRascunho(
  admin: Db,
  entrada: { id?: string | null; modelo: ModeloDeWhatsApp },
  ctx: Ctx,
): Promise<{ id: string; nome: string; idioma: string; problemas: string[] }> {
  const m = entrada.modelo;
  const problemas = validarModelo(m);
  const components = componentesDoModelo(m);
  const linha = {
    name: m.nome,
    language: m.idioma,
    hub_form: m,
    components,
    variables: variaveisDoTemplate(components),
    parameter_format: "NAMED",
    requested_category: CATEGORIA_DA_META[m.categoria],
  };

  if (entrada.id) {
    const { data: atual, error } = await admin.from("whatsapp_template")
      .select("id, status, origin, name, deleted_at").eq("id", entrada.id).maybeSingle();
    if (error) throw error;
    if (!atual || atual.deleted_at) throw new GestaoError(404, "Rascunho não encontrado.");
    if (atual.status !== "RASCUNHO") {
      throw new GestaoError(409, `O template ${atual.name} já foi enviado à Meta e não muda. Duplique para fazer uma versão nova.`);
    }
    const { error: e2 } = await admin.from("whatsapp_template").update(linha).eq("id", entrada.id).eq("status", "RASCUNHO");
    if (e2) throw traduzirConflito(e2, m.nome);
    await evento(admin, entrada.id, "editado", ctx);
    return { id: entrada.id, nome: m.nome, idioma: m.idioma, problemas };
  }

  const { data: criado, error } = await admin.from("whatsapp_template")
    .insert({
      ...linha,
      status: "RASCUNHO",
      origin: "hub",
      created_by: ctx.actor.kind === "hub_admin" ? ctx.actor.id : null,
    })
    .select("id")
    .single();
  if (error) throw traduzirConflito(error, m.nome);
  await evento(admin, String(criado.id), "criado", ctx);
  return { id: String(criado.id), nome: m.nome, idioma: m.idioma, problemas };
}

function traduzirConflito(e: { code?: string; message?: string }, nome: string): Error {
  if (e.code === "23505") {
    return new GestaoError(409, `Já existe (ou existiu nos últimos 30 dias) um template chamado ${nome}. Use outro nome, como ${nome}_v2.`);
  }
  return new Error(e.message ?? "Não deu para gravar o template.");
}

function configDaMeta(cfg?: WhatsAppConfig | null): WhatsAppConfig {
  // @ts-expect-error - Deno env
  const c = cfg ?? whatsappConfigFromEnv((k: string) => Deno.env.get(k));
  if (!c) throw new GestaoError(503, "WhatsApp não configurado nas Edges.");
  return c;
}

async function idDaConta(admin: Db, wabaId?: string | null): Promise<string> {
  if (wabaId) return wabaId;
  const { data } = await admin.from("app_setting").select("value").eq("key", "whatsapp_waba_id").maybeSingle();
  const id = String(data?.value ?? "").trim();
  if (!id) throw new GestaoError(503, "Falta o ID da conta do WhatsApp (app_setting.whatsapp_waba_id).");
  return id;
}

export type DepsDaMeta = { cfg?: WhatsAppConfig | null; wabaId?: string | null; fetcher?: typeof fetch };

/**
 * Manda o rascunho para a Meta aprovar. A Meta pode classificar numa categoria diferente da pedida
 * já na criação: o retorno diz qual ficou, e o histórico registra.
 */
export async function enviarParaAprovacao(
  admin: Db,
  ref: { nome: string; idioma?: string | null },
  ctx: Ctx,
  deps: DepsDaMeta = {},
): Promise<Record<string, unknown>> {
  const linha = await linhaDoTemplate(admin, ref.nome, ref.idioma);
  if (linha.status !== "RASCUNHO") {
    throw new GestaoError(409, `O template ${ref.nome} já foi enviado (está ${rotuloDoStatus(linha.status)}).`);
  }
  const m = lerModelo(linha.hub_form);
  const problemas = validarModelo(m);
  if (problemas.length > 0) throw new GestaoError(400, `O rascunho tem problemas: ${problemas.join(" ")}`);

  const cfg = configDaMeta(deps.cfg);
  const waba = await idDaConta(admin, deps.wabaId);
  const pedida = CATEGORIA_DA_META[m.categoria];
  const r = await criarTemplateNaMeta(cfg, waba, {
    name: m.nome,
    language: m.idioma,
    category: pedida,
    parameter_format: "NAMED",
    components: componentesDoModelo(m),
  }, deps.fetcher ?? fetch);

  const agora = new Date().toISOString();
  const { error } = await admin.from("whatsapp_template").update({
    meta_id: r.id,
    status: r.status,
    category: r.category,
    requested_category: pedida,
    submitted_at: agora,
    last_synced_at: agora,
  }).eq("id", linha.id);
  if (error) throw error;
  await evento(admin, String(linha.id), "enviado", ctx, { de: "RASCUNHO", para: r.status });
  const reclassificado = r.category && r.category !== pedida;
  if (reclassificado) await evento(admin, String(linha.id), "categoria", ctx, { de: pedida, para: r.category, motivo: "classificação da Meta na criação" });
  return {
    nome: m.nome,
    idioma: m.idioma,
    status: r.status,
    status_rotulo: rotuloDoStatus(r.status),
    categoria_pedida: m.categoria,
    categoria: r.category === "UTILITY" ? "utilidade" : r.category === "AUTHENTICATION" ? "autenticação" : "marketing",
    aviso: (reclassificado ? `A Meta classificou como ${r.category === "MARKETING" ? "marketing" : r.category}, e o custo segue essa categoria. ` : "") +
      "A Meta costuma responder em minutos e pode levar até 24 horas. O catálogo atualiza sozinho a cada 15 minutos.",
  };
}

/** Um rascunho novo a partir de um template do catálogo (de qualquer status). */
export async function duplicarTemplate(
  admin: Db,
  ref: { nome: string; idioma?: string | null; novoNome?: string | null },
  ctx: Ctx,
): Promise<{ id: string; nome: string; idioma: string; problemas: string[] }> {
  const linha = await linhaDoTemplate(admin, ref.nome, ref.idioma);
  const base = linha.hub_form
    ? lerModelo(linha.hub_form)
    : modeloDosComponentes(String(linha.name), String(linha.language), (linha.category ?? linha.requested_category) as string | null, (linha.components ?? []) as ComponenteMeta[]);
  let nome = (ref.novoNome ?? "").trim();
  if (!nome) {
    const { data } = await admin.from("whatsapp_template").select("name").like("name", `${linha.name}_v%`);
    const usados = new Set(((data ?? []) as Array<{ name: string }>).map((r) => r.name));
    let k = 2;
    while (usados.has(`${linha.name}_v${k}`)) k++;
    nome = `${linha.name}_v${k}`;
  }
  const r = await salvarRascunho(admin, { modelo: { ...base, nome } }, ctx);
  await evento(admin, r.id, "duplicado", ctx, { motivo: `cópia de ${linha.name}` });
  return r;
}

/**
 * Apaga o template. Rascunho sai só do Hub; enviado sai também da Meta (que trava o nome por 30
 * dias). Recusa se uma campanha não encerrada usa o template.
 */
export async function apagarTemplate(
  admin: Db,
  ref: { nome: string; idioma?: string | null },
  ctx: Ctx,
  deps: DepsDaMeta = {},
): Promise<Record<string, unknown>> {
  const linha = await linhaDoTemplate(admin, ref.nome, ref.idioma);
  const usam = await campanhasQueUsam(admin, String(linha.name), true);
  if (usam.length > 0) {
    throw new GestaoError(409, `O template ${linha.name} está em ${usam.map((c) => c.nome).join(", ")}. Troque o template nessas campanhas antes de apagar.`);
  }
  if (linha.status !== "RASCUNHO") {
    await apagarTemplateNaMeta(configDaMeta(deps.cfg), await idDaConta(admin, deps.wabaId), String(linha.name), String(linha.meta_id), deps.fetcher ?? fetch);
  }
  const { error } = await admin.from("whatsapp_template")
    .update({ status: linha.status === "RASCUNHO" ? "RASCUNHO" : "DELETED", deleted_at: new Date().toISOString() })
    .eq("id", linha.id);
  if (error) throw error;
  await evento(admin, String(linha.id), "apagado", ctx, { de: String(linha.status) });
  return {
    apagado: linha.name,
    idioma: linha.language,
    aviso: linha.status === "RASCUNHO" ? "O rascunho saiu do Hub." : "Saiu da conta da Meta, que não deixa reusar o nome por 30 dias.",
  };
}

/** Um template com o que ele diz, custa e pede, a história e as campanhas que o usam. */
export async function detalheDoTemplate(
  admin: Db,
  ref: { nome: string; idioma?: string | null },
  base: BaseDeCusto,
): Promise<Record<string, unknown>> {
  const linha = await linhaDoTemplate(admin, ref.nome, ref.idioma);
  const lista = await listarTemplates(admin, { base });
  const item = lista.find((t) => t.nome === linha.name && t.idioma === linha.language) ?? {};
  const { data: eventos } = await admin.from("whatsapp_template_event")
    .select("kind, de, para, motivo, via, actor_label, created_at")
    .eq("template_id", linha.id)
    .order("created_at", { ascending: false })
    .limit(30);
  return {
    ...item,
    id: linha.id,
    editavel: linha.status === "RASCUNHO",
    modelo: linha.hub_form ?? null,
    historico: eventos ?? [],
    campanhas: await campanhasQueUsam(admin, String(linha.name)),
  };
}

/** A saúde do número e o retrato do catálogo. */
export async function saudeDoWhatsApp(admin: Db, deps: DepsDaMeta = {}): Promise<Record<string, unknown>> {
  const numero = await saudeDoNumero(configDaMeta(deps.cfg), deps.fetcher ?? fetch);
  const { data } = await admin.from("whatsapp_template").select("status").is("deleted_at", null);
  const porStatus: Record<string, number> = {};
  for (const r of (data ?? []) as Array<{ status: string }>) {
    const s = rotuloDoStatus(r.status);
    porStatus[s] = (porStatus[s] ?? 0) + 1;
  }
  const QUALIDADE: Record<string, string> = { GREEN: "verde", YELLOW: "amarela", RED: "vermelha" };
  return {
    ...numero,
    qualidade_rotulo: numero.qualidade ? (QUALIDADE[numero.qualidade] ?? numero.qualidade.toLowerCase()) : null,
    templates_por_status: porStatus,
  };
}
