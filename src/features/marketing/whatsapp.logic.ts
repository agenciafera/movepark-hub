/**
 * O passo de WhatsApp do fluxo, do lado da tela (docs/specs/whatsapp-meta-templates.md § 4).
 *
 * O passo guarda o nome do template e um valor por variável, separado por lugar: `header_params`
 * (cabeçalho), `params` (corpo) e `button_params` (por índice do botão). O valor é texto com as
 * marcações da campanha. O servidor confere de novo antes de enviar (problemasDoWhatsApp).
 */
import type { TemplateDoWhatsApp, VariavelDoTemplate } from "./api";

export type DadosDoPasso = {
  template?: string;
  language?: string | null;
  header_params?: string[];
  params?: string[];
  button_params?: Record<string, string[]>;
};

/** As marcações que o WhatsApp de campanha aceita, com o que cada uma vira. */
export const MARCACOES_DO_WHATSAPP: Array<{ tag: string; descricao: string }> = [
  { tag: "{{nome}}", descricao: "primeiro nome da pessoa" },
  { tag: "{{estacionamento}}", descricao: "marca do parceiro da campanha" },
  { tag: "{{unidade}}", descricao: "nome da unidade" },
  { tag: "{{link_estacionamento}}", descricao: "página da unidade no site" },
];

/** Posição de cada variável dentro do lugar dela (cabeçalho, corpo ou aquele botão). */
export function ordens(variaveis: VariavelDoTemplate[]): number[] {
  const contagem = new Map<string, number>();
  return variaveis.map((v) => {
    const lugar = v.onde === "button" ? `button:${v.botao}` : v.onde;
    const n = contagem.get(lugar) ?? 0;
    contagem.set(lugar, n + 1);
    return n;
  });
}

export function valorDaVariavel(d: DadosDoPasso, v: VariavelDoTemplate, ordem: number): string {
  if (v.onde === "header") return d.header_params?.[ordem] ?? "";
  if (v.onde === "body") return d.params?.[ordem] ?? "";
  return d.button_params?.[String(v.botao)]?.[ordem] ?? "";
}

/** O patch do passo quando uma variável muda de valor. */
export function comValor(d: DadosDoPasso, v: VariavelDoTemplate, ordem: number, valor: string): DadosDoPasso {
  const troca = (lista: string[] | undefined) => {
    const nova = [...(lista ?? [])];
    while (nova.length <= ordem) nova.push("");
    nova[ordem] = valor;
    return nova;
  };
  if (v.onde === "header") return { header_params: troca(d.header_params) };
  if (v.onde === "body") return { params: troca(d.params) };
  const chave = String(v.botao);
  return { button_params: { ...(d.button_params ?? {}), [chave]: troca(d.button_params?.[chave]) } };
}

/**
 * Valores de partida ao escolher um template: o abandono já sai pronto quando o exemplo da Meta
 * parece nome, estacionamento ou link. O resto fica vazio para a pessoa preencher.
 */
export function valoresIniciais(t: TemplateDoWhatsApp): DadosDoPasso {
  const sugestao = (v: VariavelDoTemplate): string => {
    const ex = String(v.exemplo ?? "");
    if (v.onde === "header") return "{{nome}}";
    if (/^https?:\/\//i.test(ex)) return "{{link_estacionamento}}";
    if (/park|estacion/i.test(ex)) return "{{estacionamento}}";
    return "";
  };
  let d: DadosDoPasso = { template: t.nome, language: t.idioma, header_params: [], params: [], button_params: {} };
  const os = ordens(t.variaveis);
  t.variaveis.forEach((v, i) => {
    d = { ...d, ...comValor(d, v, os[i], sugestao(v)) };
  });
  return d;
}

const ROTULO_DO_LUGAR = { header: "Cabeçalho", body: "Corpo", button: "Botão" } as const;

export function rotuloDaVariavel(v: VariavelDoTemplate): string {
  const lugar = v.onde === "button" ? `${ROTULO_DO_LUGAR.button} ${Number(v.botao) + 1}` : ROTULO_DO_LUGAR[v.onde];
  return `${lugar} {{${v.chave}}}`;
}

/** A prévia do passo: o texto do template com o valor de cada variável no lugar dela. */
export function previaDoPasso(t: TemplateDoWhatsApp, d: DadosDoPasso): string {
  const os = ordens(t.variaveis);
  const trocar = (texto: string, onde: VariavelDoTemplate["onde"]) =>
    texto.replace(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g, (todo, chave: string) => {
      const i = t.variaveis.findIndex((v) => v.onde === onde && v.chave === chave);
      if (i < 0) return todo;
      return valorDaVariavel(d, t.variaveis[i], os[i]) || `[${rotuloDaVariavel(t.variaveis[i])}]`;
    });
  const partes = [
    t.texto.cabecalho ? trocar(t.texto.cabecalho, "header") : null,
    trocar(t.texto.corpo, "body"),
    t.texto.rodape,
    t.texto.botoes.length > 0 ? t.texto.botoes.map((b) => `[${b}]`).join(" ") : null,
  ];
  return partes.filter(Boolean).join("\n\n");
}

/** Variáveis sem valor, para a tela avisar antes do servidor recusar. */
export function variaveisVazias(t: TemplateDoWhatsApp, d: DadosDoPasso): string[] {
  const os = ordens(t.variaveis);
  return t.variaveis.filter((v, i) => !valorDaVariavel(d, v, os[i]).trim()).map(rotuloDaVariavel);
}

const STATUS_DA_MENSAGEM: Record<string, string> = {
  queued: "Na fila",
  sent: "Enviada",
  failed: "Falhou",
  skipped: "Segurada",
  suppressed: "Bloqueada",
};

/** O estado de uma mensagem da campanha. No WhatsApp, o aviso da Meta diz se chegou e se foi lida. */
export function estadoDaMensagem(m: {
  channel: string;
  status: string;
  delivered_at?: string | null;
  read_at?: string | null;
  opened_at?: string | null;
  provider_status?: string | null;
}): string {
  if (m.channel === "whatsapp" && m.status === "sent") {
    if (m.read_at) return "Lida";
    if (m.delivered_at) return "Entregue";
  }
  // E-mail: a SES diz se chegou ou voltou; o pixel diz se foi aberto (estimativa).
  if (m.channel === "email" && m.status === "sent") {
    if (m.provider_status === "bounced") return "Devolvido";
    if (m.provider_status === "complaint") return "Marcado como spam";
    if (m.opened_at) return "Aberto";
    if (m.delivered_at) return "Entregue";
  }
  return STATUS_DA_MENSAGEM[m.status] ?? m.status;
}

/** "8 de 10 chegaram, 5 lidas": a entrega do WhatsApp da campanha. Nula sem WhatsApp enviado. */
export function linhaDaEntrega(g: { whatsapp?: number; whatsapp_entregues?: number; whatsapp_lidas?: number } | null | undefined): string | null {
  const total = Number(g?.whatsapp ?? 0);
  if (!total) return null;
  const chegaram = Number(g?.whatsapp_entregues ?? 0);
  const lidas = Number(g?.whatsapp_lidas ?? 0);
  return `${chegaram} de ${total} ${chegaram === 1 ? "chegou" : "chegaram"}, ${lidas} ${lidas === 1 ? "lida" : "lidas"}`;
}
