/**
 * Formulário de template do WhatsApp feito no Hub, do lado da tela
 * (docs/specs/whatsapp-meta-templates.md, fase 1). O servidor valida de novo antes de gravar e de
 * mandar para a Meta (`_shared/marketing/whatsapp-gestao.ts`); aqui o espelho só avisa antes.
 */

import { SITE_URL } from "@/lib/site";

export type BotaoDoModelo = {
  tipo: "url" | "resposta" | "telefone";
  texto: string;
  url?: string | null;
  telefone?: string | null;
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
  exemplos: Record<string, string>;
};

export const MODELO_VAZIO: ModeloDeWhatsApp = {
  nome: "",
  idioma: "pt_BR",
  categoria: "marketing",
  cabecalho: null,
  corpo: "",
  rodape: "Equipe Movepark",
  botoes: [{ tipo: "resposta", texto: "Parar de receber" }],
  exemplos: {},
};

/** Exemplo de partida das marcações da campanha, para o admin não digitar o óbvio. */
const EXEMPLO_PADRAO: Record<string, string> = {
  nome: "Ana",
  primeiro_nome: "Ana",
  estacionamento: "Pare Seguro",
  unidade: "Aeroporto de Guarulhos",
  link_estacionamento: `${SITE_URL}/estacionamentos/aeroporto-guarulhos/pare-seguro`,
};

const VARIAVEL = /\{\{\s*([^{}]*?)\s*\}\}/g;
const chaves = (t: string | null | undefined) => [...String(t ?? "").matchAll(VARIAVEL)].map((m) => m[1]);

/** As variáveis do cabeçalho e do corpo, sem repetir, na ordem em que aparecem. */
export function variaveisDoModelo(m: ModeloDeWhatsApp): string[] {
  return [...new Set([...chaves(m.cabecalho), ...chaves(m.corpo)])];
}

/** Os exemplos do formulário, com o padrão das marcações conhecidas e sem os de variável que saiu. */
export function exemplosAtualizados(m: ModeloDeWhatsApp): Record<string, string> {
  return Object.fromEntries(variaveisDoModelo(m).map((v) => [v, m.exemplos[v] ?? EXEMPLO_PADRAO[v] ?? ""]));
}

/** Espelho de validarModelo (servidor). As mensagens são as mesmas. */
export function problemasDoModelo(m: ModeloDeWhatsApp): string[] {
  const p: string[] = [];
  if (!/^[a-z0-9_]{1,512}$/.test(m.nome)) p.push("O nome usa só letras minúsculas, números e _, como movepark_abandono_v2.");
  if (!m.corpo.trim()) p.push("O corpo da mensagem está vazio.");
  if (m.corpo.length > 1024) p.push("O corpo passa de 1.024 caracteres.");
  if (m.cabecalho && m.cabecalho.length > 60) p.push("O cabeçalho passa de 60 caracteres.");
  if (m.rodape && m.rodape.length > 60) p.push("O rodapé passa de 60 caracteres.");
  if (chaves(m.rodape).length > 0) p.push("O rodapé não aceita variável.");
  if (chaves(m.cabecalho).length > 1) p.push("O cabeçalho aceita uma variável só.");
  for (const c of variaveisDoModelo(m)) {
    if (/^\d+$/.test(c)) p.push(`Use variável com nome, como {{nome}}, no lugar de {{${c}}}.`);
    else if (!/^[a-z][a-z0-9_]*$/.test(c)) p.push(`A variável {{${c}}} usa só letras minúsculas, números e _.`);
    else if (!m.exemplos[c]) p.push(`Falta o exemplo da variável {{${c}}}: a Meta não aprova sem ele.`);
  }
  const corpo = m.corpo.trim();
  if (/^\{\{/.test(corpo) || /\}\}$/.test(corpo)) p.push("O corpo não pode começar nem terminar com variável.");
  if (/\}\}\s*\{\{/.test(corpo)) p.push("Duas variáveis seguidas no corpo: ponha texto entre elas.");
  if (m.botoes.length > 10) p.push("São no máximo 10 botões.");
  if (m.botoes.filter((b) => b.tipo === "url").length > 2) p.push("São no máximo 2 botões de link.");
  if (m.botoes.filter((b) => b.tipo === "telefone").length > 1) p.push("É no máximo 1 botão de ligação.");
  m.botoes.forEach((b, i) => {
    const n = `Botão ${i + 1}:`;
    if (!b.texto.trim()) p.push(`${n} falta o texto.`);
    if (b.texto.length > 25) p.push(`${n} o texto passa de 25 caracteres.`);
    if (b.tipo === "url" && !/^https:\/\/\S+$/.test(b.url ?? "")) p.push(`${n} o link precisa começar com https://.`);
    if (b.tipo === "url" && chaves(b.url).length === 1 && !b.exemplo) p.push(`${n} falta o exemplo do fim do link.`);
    if (b.tipo === "telefone" && !/^\+\d{10,15}$/.test(b.telefone ?? "")) p.push(`${n} o telefone vai com DDI, como +5511999999999.`);
  });
  return p;
}

/** A mensagem como chega, com o exemplo no lugar de cada variável. */
export function previaDoModelo(m: ModeloDeWhatsApp): string {
  const trocar = (t: string) => t.replace(VARIAVEL, (todo, c: string) => m.exemplos[c] || todo);
  return [
    m.cabecalho ? trocar(m.cabecalho) : null,
    trocar(m.corpo),
    m.rodape,
    m.botoes.length > 0 ? m.botoes.map((b) => `[${b.texto}]`).join(" ") : null,
  ]
    .filter(Boolean)
    .join("\n\n");
}

const ROTULO_DO_EVENTO: Record<string, string> = {
  criado: "Rascunho criado",
  editado: "Rascunho editado",
  enviado: "Enviado para a Meta",
  status: "Status mudou",
  categoria: "Categoria mudou",
  qualidade: "Qualidade mudou",
  duplicado: "Criado como cópia",
  apagado: "Apagado",
};

const ROTULO_DA_META: Record<string, string> = {
  APPROVED: "aprovado",
  PENDING: "em análise",
  REJECTED: "recusado",
  PAUSED: "pausado",
  DISABLED: "desativado",
  RASCUNHO: "rascunho",
  DELETED: "apagado",
  MARKETING: "marketing",
  UTILITY: "utilidade",
  AUTHENTICATION: "autenticação",
  GREEN: "verde",
  YELLOW: "amarela",
  RED: "vermelha",
};

/** Uma linha da história do template, como a tela mostra. */
export function linhaDoEvento(e: { kind: string; de: string | null; para: string | null; motivo: string | null }): string {
  const r = (v: string | null) => (v ? (ROTULO_DA_META[v] ?? v.toLowerCase()) : null);
  const base = ROTULO_DO_EVENTO[e.kind] ?? e.kind;
  const mudanca = e.de || e.para ? `: ${[r(e.de), r(e.para)].filter(Boolean).join(" para ")}` : "";
  return `${base}${mudanca}${e.motivo ? ` (${e.motivo})` : ""}`;
}
