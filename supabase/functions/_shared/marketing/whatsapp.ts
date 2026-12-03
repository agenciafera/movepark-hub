// WhatsApp de campanha: catálogo de templates da Meta, prontidão do passo e montagem da mensagem.
//
// O catálogo (`whatsapp_template`) é o espelho da conta da Meta, sincronizado pela rotina de
// campanhas a cada 15 minutos e pelo botão da tela. O envio, o teste de mesa e o envio de teste
// leem o template daqui: status (só aprovado sai), categoria (é ela que define o custo) e onde
// estão as variáveis (cabeçalho, corpo, botão), para a mensagem mandar todas e a Meta não recusar.
// Spec: docs/specs/whatsapp-meta-templates.md § 4 (fase 0).

import { type ButtonParams, type WhatsAppConfig, whatsappConfigFromEnv } from "../whatsapp.ts";
import { type ComponenteMeta, listarTemplatesDaMeta } from "../whatsapp-meta.ts";
import { type BaseDeCusto, custoPorMensagem } from "./custo.ts";
import { type Canvas, type CanvasNode, renderMergeTags } from "./engine.ts";
import { alertarMudancasDoWhatsApp } from "./alerta.ts";

// deno-lint-ignore no-explicit-any
type Db = any;

export type CategoriaWhats = "marketing" | "utilidade" | "autenticacao";

/** A categoria da Meta (MARKETING, UTILITY, AUTHENTICATION) no vocabulário do custo. */
export function categoriaDaMeta(c: unknown): CategoriaWhats {
  const v = String(c ?? "").toUpperCase();
  if (v === "UTILITY") return "utilidade";
  if (v === "AUTHENTICATION") return "autenticacao";
  // Desconhecida conta como marketing: é a mais cara, então a previsão nunca fica abaixo do real.
  return "marketing";
}

export const ROTULO_DA_CATEGORIA: Record<CategoriaWhats, string> = {
  marketing: "marketing",
  utilidade: "utilidade",
  autenticacao: "autenticação",
};

const ROTULO_DO_STATUS: Record<string, string> = {
  APPROVED: "aprovado",
  PENDING: "em análise",
  REJECTED: "recusado",
  PAUSED: "pausado",
  DISABLED: "desativado",
  IN_APPEAL: "em recurso",
  PENDING_DELETION: "sendo apagado",
  DELETED: "apagado",
  LIMIT_EXCEEDED: "acima do limite",
  ARCHIVED: "arquivado",
  RASCUNHO: "rascunho",
};

export function rotuloDoStatus(s: unknown): string {
  const v = String(s ?? "").toUpperCase();
  return ROTULO_DO_STATUS[v] ?? v.toLowerCase();
}

export type Variavel = {
  onde: "header" | "body" | "button";
  /** "1", "2"... no template posicional; o nome no template de variável nomeada. */
  chave: string;
  /** O índice do botão, quando a variável está num botão de URL. */
  indice?: number;
  exemplo: string | null;
};

export type TemplateDoCatalogo = {
  name: string;
  language: string;
  status: string;
  category: string;
  requested_category?: string | null;
  previous_category?: string | null;
  parameter_format?: string | null;
  components: ComponenteMeta[];
  variables: Variavel[];
};

const VARIAVEL = /\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g;

function chavesDoTexto(texto: unknown): string[] {
  return [...String(texto ?? "").matchAll(VARIAVEL)].map((m) => m[1]);
}

/** Exemplos posicionais (`[["a","b"]]` ou `["a"]`) ou nomeados (`[{ param_name, example }]`). */
function exemplosDe(example: Record<string, unknown> | undefined, posicional: string, nomeado: string) {
  const pos = example?.[posicional];
  const lista = Array.isArray(pos) ? (Array.isArray(pos[0]) ? pos[0] : pos) : [];
  const nomes = Array.isArray(example?.[nomeado]) ? (example?.[nomeado] as Array<Record<string, unknown>>) : [];
  return (chave: string, i: number): string | null => {
    const n = nomes.find((x) => x.param_name === chave);
    if (n && n.example != null) return String(n.example);
    return lista[i] != null ? String(lista[i]) : null;
  };
}

/** Onde o template pede valor: cabeçalho de texto, corpo e botões de URL com variável. */
export function variaveisDoTemplate(components: ComponenteMeta[]): Variavel[] {
  const out: Variavel[] = [];
  for (const c of components ?? []) {
    const tipo = String(c.type ?? "").toUpperCase();
    if (tipo === "HEADER" && String(c.format ?? "TEXT").toUpperCase() === "TEXT") {
      const ex = exemplosDe(c.example, "header_text", "header_text_named_params");
      chavesDoTexto(c.text).forEach((chave, i) => out.push({ onde: "header", chave, exemplo: ex(chave, i) }));
    } else if (tipo === "BODY") {
      const ex = exemplosDe(c.example, "body_text", "body_text_named_params");
      chavesDoTexto(c.text).forEach((chave, i) => out.push({ onde: "body", chave, exemplo: ex(chave, i) }));
    } else if (tipo === "BUTTONS") {
      (c.buttons ?? []).forEach((b, indice) => {
        if (String(b.type ?? "").toUpperCase() !== "URL") return;
        const ex = Array.isArray(b.example) ? b.example : [];
        chavesDoTexto(b.url).forEach((chave, i) =>
          out.push({ onde: "button", chave, indice, exemplo: ex[i] != null ? String(ex[i]) : null })
        );
      });
    }
  }
  return out;
}

/** O que o passo de WhatsApp guarda no fluxo. */
export type NoWhatsApp = {
  template: string;
  language: string | null;
  header_params: string[];
  params: string[];
  button_params: Record<string, string[]>;
};

const lista = (v: unknown): string[] => (Array.isArray(v) ? v.map((x) => String(x ?? "")) : []);

export function lerNoWhatsApp(node: CanvasNode): NoWhatsApp {
  const d = (node.data ?? {}) as Record<string, unknown>;
  const botoes = d.button_params && typeof d.button_params === "object" ? d.button_params as Record<string, unknown> : {};
  return {
    template: String(d.template ?? "").trim(),
    language: typeof d.language === "string" && d.language.trim() ? d.language.trim() : null,
    header_params: lista(d.header_params),
    params: lista(d.params),
    button_params: Object.fromEntries(Object.entries(botoes).map(([k, v]) => [k, lista(v)])),
  };
}

/** O template do passo no catálogo: pelo nome, no idioma do passo, ou o pt_BR, ou o primeiro. */
export function templateDoNo(no: NoWhatsApp, catalogo: TemplateDoCatalogo[]): TemplateDoCatalogo | null {
  const doNome = catalogo.filter((t) => t.name === no.template);
  if (no.language) return doNome.find((t) => t.language === no.language) ?? null;
  return doNome.find((t) => t.language === "pt_BR") ?? doNome[0] ?? null;
}

function valoresDoNo(no: NoWhatsApp, v: Variavel, ordem: number): string {
  if (v.onde === "header") return no.header_params[ordem] ?? "";
  if (v.onde === "body") return no.params[ordem] ?? "";
  return no.button_params[String(v.indice)]?.[ordem] ?? "";
}

/** A posição da variável dentro do lugar dela (cabeçalho, corpo ou aquele botão). */
function ordensDasVariaveis(vars: Variavel[]): number[] {
  const contagem = new Map<string, number>();
  return vars.map((v) => {
    const lugar = v.onde === "button" ? `button:${v.indice}` : v.onde;
    const n = contagem.get(lugar) ?? 0;
    contagem.set(lugar, n + 1);
    return n;
  });
}

const ROTULO_DO_LUGAR = { header: "cabeçalho", body: "corpo", button: "botão" } as const;

/**
 * O que impede o passo de WhatsApp de sair: template fora da conta, não aprovado, variável nomeada
 * (ainda não sai pelo Hub) ou variável sem valor. Vale para executar, para o teste de mesa e para o
 * envio de teste, com a mesma mensagem.
 */
export function problemasDoWhatsApp(canvas: Canvas, catalogo: TemplateDoCatalogo[]): string[] {
  const out: string[] = [];
  for (const node of canvas?.nodes ?? []) {
    if (node.type !== "whatsapp") continue;
    const no = lerNoWhatsApp(node);
    if (!no.template) continue; // a falta de template já é problema do validateCanvas
    const tpl = templateDoNo(no, catalogo);
    if (!tpl) {
      out.push(`WhatsApp: o template ${no.template} não está na conta da Meta. Sincronize o catálogo ou escolha outro.`);
      continue;
    }
    if (String(tpl.status).toUpperCase() !== "APPROVED") {
      out.push(`WhatsApp: o template ${no.template} está ${rotuloDoStatus(tpl.status)} na Meta. Só template aprovado sai.`);
      continue;
    }
    const ordens = ordensDasVariaveis(tpl.variables);
    const faltam = tpl.variables
      .filter((v, i) => !valoresDoNo(no, v, ordens[i]).trim())
      .map((v) => `${ROTULO_DO_LUGAR[v.onde]} {{${v.chave}}}`);
    if (faltam.length > 0) {
      out.push(`WhatsApp: o template ${no.template} precisa de valor em ${faltam.join(", ")}.`);
    }
  }
  return out;
}

export type WhatsAppMontado = {
  template: string;
  language: string;
  headerParams: string[];
  bodyParams: string[];
  buttonParams: ButtonParams[];
  /** Nomes das variáveis do cabeçalho e do corpo, só no template de variável com nome. */
  headerNames?: string[];
  bodyNames?: string[];
  /** A mensagem como o cliente lê: cabeçalho, corpo e rodapé com os valores. */
  texto: string;
  categoria: CategoriaWhats;
  /** Variáveis que ficaram vazias para esta pessoa: a Meta recusa texto vazio (131008). */
  vazias: string[];
};

/** Nome vazio vira "viajante": a Meta não aceita variável em branco e "Ei , tudo certo?" não sai. */
export const NOME_PADRAO = "viajante";

function substituir(texto: string, vars: Variavel[], valores: string[]): string {
  return texto.replace(VARIAVEL, (todo, chave: string) => {
    const i = vars.findIndex((v) => v.chave === chave);
    return i >= 0 ? (valores[i] ?? "") : todo;
  });
}

/** A mensagem de um passo de WhatsApp para uma pessoa, pronta para enviar ou mostrar. */
export function montarWhatsApp(node: CanvasNode, doc: Record<string, unknown>, tpl: TemplateDoCatalogo): WhatsAppMontado {
  const no = lerNoWhatsApp(node);
  const ordens = ordensDasVariaveis(tpl.variables);
  const valor = (v: Variavel, i: number) => {
    const bruto = valoresDoNo(no, v, ordens[i]);
    const pronto = renderMergeTags(bruto, doc).trim();
    if (!pronto && /\{\{\s*(primeiro_)?nome\s*\}\}/i.test(bruto)) return NOME_PADRAO;
    return pronto;
  };
  const valores = tpl.variables.map(valor);
  const vazias = tpl.variables.filter((_v, i) => !valores[i]).map((v) => `${ROTULO_DO_LUGAR[v.onde]} {{${v.chave}}}`);
  const doLugar = (onde: Variavel["onde"], indice?: number) =>
    tpl.variables
      .map((v, i) => ({ v, valor: valores[i] }))
      .filter(({ v }) => v.onde === onde && (onde !== "button" || v.indice === indice));

  const headerParams = doLugar("header").map((x) => x.valor);
  const bodyParams = doLugar("body").map((x) => x.valor);
  const indices = [...new Set(tpl.variables.filter((v) => v.onde === "button").map((v) => v.indice as number))];
  const buttonParams = indices.map((index) => ({ index, params: doLugar("button", index).map((x) => x.valor) }));

  const partes: string[] = [];
  for (const c of tpl.components ?? []) {
    const tipo = String(c.type ?? "").toUpperCase();
    if (tipo === "HEADER" && c.text) {
      const vs = tpl.variables.filter((v) => v.onde === "header");
      partes.push(substituir(c.text, vs, headerParams));
    } else if (tipo === "BODY" && c.text) {
      const vs = tpl.variables.filter((v) => v.onde === "body");
      partes.push(substituir(c.text, vs, bodyParams));
    } else if (tipo === "FOOTER" && c.text) {
      partes.push(c.text);
    } else if (tipo === "BUTTONS") {
      const rotulos = (c.buttons ?? []).map((b) => b.text).filter(Boolean);
      if (rotulos.length > 0) partes.push(rotulos.map((r) => `[${r}]`).join(" "));
    }
  }

  const nomeado = String(tpl.parameter_format ?? "").toUpperCase() === "NAMED";
  return {
    template: tpl.name,
    language: tpl.language,
    headerParams,
    bodyParams,
    buttonParams,
    ...(nomeado
      ? {
        headerNames: doLugar("header").map((x) => x.v.chave),
        bodyNames: doLugar("body").map((x) => x.v.chave),
      }
      : {}),
    texto: partes.join("\n\n"),
    categoria: categoriaDaMeta(tpl.category),
    vazias,
  };
}

/** Cabeçalho, corpo, rodapé e rótulos dos botões, com as variáveis cruas ({{1}}). */
export function textoPorParte(components: ComponenteMeta[]): {
  cabecalho: string | null;
  corpo: string;
  rodape: string | null;
  botoes: string[];
} {
  const de = (tipo: string) => (components ?? []).find((c) => String(c.type ?? "").toUpperCase() === tipo);
  const cab = de("HEADER");
  return {
    cabecalho: cab && String(cab.format ?? "TEXT").toUpperCase() === "TEXT" ? (cab.text ?? null) : null,
    corpo: de("BODY")?.text ?? "",
    rodape: de("FOOTER")?.text ?? null,
    botoes: (de("BUTTONS")?.buttons ?? []).map((b) => String(b.text ?? "")).filter(Boolean),
  };
}

const COLUNAS =
  "name, language, status, category, requested_category, previous_category, parameter_format, components, variables";

function linhaDoCatalogo(r: Record<string, unknown>): TemplateDoCatalogo {
  return {
    name: String(r.name),
    language: String(r.language),
    status: String(r.status),
    category: String(r.category ?? ""),
    requested_category: (r.requested_category as string | null) ?? null,
    previous_category: (r.previous_category as string | null) ?? null,
    parameter_format: (r.parameter_format as string | null) ?? null,
    components: (Array.isArray(r.components) ? r.components : []) as ComponenteMeta[],
    variables: (Array.isArray(r.variables) ? r.variables : []) as Variavel[],
  };
}

/** Os templates que os passos de WhatsApp do fluxo citam, lidos uma vez. */
export async function catalogoDoCanvas(admin: Db, canvas: Canvas): Promise<TemplateDoCatalogo[]> {
  const nomes = [
    ...new Set(
      (canvas?.nodes ?? []).filter((n) => n.type === "whatsapp").map((n) => lerNoWhatsApp(n).template).filter(Boolean),
    ),
  ];
  if (nomes.length === 0) return [];
  const { data, error } = await admin.from("whatsapp_template").select(COLUNAS).in("name", nomes).is("deleted_at", null);
  if (error) throw error;
  return ((data ?? []) as Array<Record<string, unknown>>).map(linhaDoCatalogo);
}

export type ResultadoDaSincronizacao = {
  total: number;
  novos: string[];
  mudaram: Array<{ template: string; campo: "status" | "categoria" | "qualidade"; de: string | null; para: string }>;
  sumiram: string[];
};

/**
 * Lê todos os templates da conta da Meta e atualiza o catálogo. Template que sumiu da Meta fica
 * marcado como apagado, para campanha antiga não apontar para algo que parece vivo.
 */
export async function sincronizarTemplates(
  admin: Db,
  deps: {
    cfg?: WhatsAppConfig | null;
    wabaId?: string | null;
    fetcher?: typeof fetch;
    /** Aviso à equipe do que mudou (aprovado, recusado, reclassificado...). Os testes trocam. */
    alertar?: typeof alertarMudancasDoWhatsApp;
  } = {},
): Promise<ResultadoDaSincronizacao> {
  // @ts-expect-error - Deno env
  const cfg = deps.cfg ?? whatsappConfigFromEnv((k: string) => Deno.env.get(k));
  if (!cfg) throw new Error("WhatsApp não configurado nas Edges.");
  let wabaId = deps.wabaId ?? null;
  if (!wabaId) {
    const { data } = await admin.from("app_setting").select("value").eq("key", "whatsapp_waba_id").maybeSingle();
    wabaId = String(data?.value ?? "").trim() || null;
  }
  if (!wabaId) throw new Error("Falta o ID da conta do WhatsApp (app_setting.whatsapp_waba_id).");

  const daMeta = await listarTemplatesDaMeta(cfg, wabaId, deps.fetcher ?? fetch);
  const { data: atuais, error } = await admin
    .from("whatsapp_template")
    .select("id, name, language, status, category, quality_score, origin, deleted_at");
  if (error) throw error;
  const chave = (n: string, l: string) => `${n}|${l}`;
  const porChave = new Map<string, Record<string, unknown>>(
    ((atuais ?? []) as Array<Record<string, unknown>>).map((r) => [chave(String(r.name), String(r.language)), r]),
  );

  const agora = new Date().toISOString();
  const resultado: ResultadoDaSincronizacao = { total: daMeta.length, novos: [], mudaram: [], sumiram: [] };
  const linhas = daMeta.map((t) => {
    const antes = porChave.get(chave(t.name, t.language));
    if (!antes) resultado.novos.push(t.name);
    else {
      if (String(antes.status) !== t.status) {
        resultado.mudaram.push({ template: t.name, campo: "status", de: String(antes.status), para: t.status });
      }
      if (String(antes.category ?? "") !== t.category) {
        resultado.mudaram.push({ template: t.name, campo: "categoria", de: (antes.category as string) ?? null, para: t.category });
      }
      const qualidade = t.quality_score?.score ?? null;
      if (qualidade && antes.quality_score && String(antes.quality_score) !== qualidade) {
        resultado.mudaram.push({ template: t.name, campo: "qualidade", de: String(antes.quality_score), para: qualidade });
      }
    }
    return {
      meta_id: t.id,
      name: t.name,
      language: t.language,
      status: t.status,
      category: t.category,
      previous_category: t.previous_category ?? null,
      sub_category: t.sub_category ?? null,
      parameter_format: t.parameter_format ?? null,
      quality_score: t.quality_score?.score ?? null,
      rejected_reason: t.rejected_reason && t.rejected_reason !== "NONE" ? t.rejected_reason : null,
      components: t.components ?? [],
      variables: variaveisDoTemplate(t.components ?? []),
      origin: (antes?.origin as string | undefined) ?? "meta",
      last_synced_at: agora,
      deleted_at: null,
    };
  });
  if (linhas.length > 0) {
    const { error: e2 } = await admin.from("whatsapp_template").upsert(linhas, { onConflict: "name,language" });
    if (e2) throw e2;
  }

  // A história do template: cada mudança vista na Meta vira uma linha (docs/specs § 4, fase 1).
  if (resultado.mudaram.length > 0) {
    const ids = new Map(
      ((atuais ?? []) as Array<Record<string, unknown>>).map((r) => [String(r.name), String(r.id)]),
    );
    const KIND = { status: "status", categoria: "categoria", qualidade: "qualidade" } as const;
    const eventos = resultado.mudaram
      .filter((m) => ids.has(m.template))
      .map((m) => ({
        template_id: ids.get(m.template),
        kind: KIND[m.campo],
        de: m.de,
        para: m.para,
        via: "sync",
        actor_label: "Rotina de campanhas",
      }));
    if (eventos.length > 0) {
      const { error: e3 } = await admin.from("whatsapp_template_event").insert(eventos);
      if (e3) console.warn("[whatsapp] histórico da sincronização falhou:", e3.message);
    }
    // O evento em tempo real e a sincronização avisam só o que mudou no catálogo: quem chegar
    // primeiro avisa, o outro já encontra o valor novo.
    await (deps.alertar ?? alertarMudancasDoWhatsApp)(admin, {
      templates: resultado.mudaram.map((m) => ({ template: m.template, idioma: null, campo: m.campo, de: m.de, para: m.para })),
    });
  }

  const vistos = new Set(daMeta.map((t) => chave(t.name, t.language)));
  const sumiram = ((atuais ?? []) as Array<Record<string, unknown>>).filter(
    (r) => !r.deleted_at && String(r.status) !== "RASCUNHO" && !vistos.has(chave(String(r.name), String(r.language))),
  );
  for (const r of sumiram) {
    await admin.from("whatsapp_template").update({ status: "DELETED", deleted_at: agora, last_synced_at: agora }).eq("id", r.id);
    resultado.sumiram.push(String(r.name));
  }
  return resultado;
}

/** O catálogo para a tela e para o agente: o que cada template diz, custa e pede. */
export async function listarTemplates(
  admin: Db,
  opts: { status?: string | null; base: BaseDeCusto },
): Promise<Array<Record<string, unknown>>> {
  let q = admin
    .from("whatsapp_template")
    .select(`${COLUNAS}, quality_score, rejected_reason, origin, last_synced_at, updated_at`)
    .is("deleted_at", null)
    .order("name");
  if (opts.status) q = q.eq("status", opts.status.toUpperCase());
  const { data, error } = await q;
  if (error) throw error;
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => {
    const t = linhaDoCatalogo(r);
    // Rascunho ainda não tem categoria da Meta: vale a pedida.
    const categoria = categoriaDaMeta(t.category || t.requested_category);
    const exemplo = montarWhatsApp(
      {
        id: "exemplo",
        type: "whatsapp",
        data: {
          template: t.name,
          language: t.language,
          header_params: t.variables.filter((v) => v.onde === "header").map((v) => v.exemplo ?? ""),
          params: t.variables.filter((v) => v.onde === "body").map((v) => v.exemplo ?? ""),
          button_params: Object.fromEntries(
            [...new Set(t.variables.filter((v) => v.onde === "button").map((v) => v.indice))].map((i) => [
              String(i),
              t.variables.filter((v) => v.onde === "button" && v.indice === i).map((v) => v.exemplo ?? ""),
            ]),
          ),
        },
      } as CanvasNode,
      {},
      t,
    );
    return {
      nome: t.name,
      idioma: t.language,
      status: t.status,
      status_rotulo: rotuloDoStatus(t.status),
      categoria: ROTULO_DA_CATEGORIA[categoria],
      categoria_pedida: t.requested_category ? ROTULO_DA_CATEGORIA[categoriaDaMeta(t.requested_category)] : null,
      categoria_anterior: t.previous_category ? ROTULO_DA_CATEGORIA[categoriaDaMeta(t.previous_category)] : null,
      reclassificado: Boolean(t.previous_category && t.previous_category !== t.category),
      qualidade: r.quality_score ?? null,
      motivo_da_recusa: r.rejected_reason ?? null,
      variaveis: t.variables.map((v) => ({
        onde: v.onde,
        chave: v.chave,
        ...(v.indice !== undefined ? { botao: v.indice } : {}),
        exemplo: v.exemplo,
      })),
      exemplo: exemplo.texto,
      // O texto de cada parte com as variáveis cruas, para a tela montar a prévia do passo.
      texto: textoPorParte(t.components),
      custo_por_mensagem_brl: custoPorMensagem("whatsapp", opts.base, categoria),
      origem: r.origin ?? "meta",
      sincronizado_em: r.last_synced_at ?? null,
    };
  });
}
