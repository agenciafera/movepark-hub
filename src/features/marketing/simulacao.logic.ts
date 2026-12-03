/**
 * Teste de mesa e custo da campanha, do lado da tela (docs/specs/marketing-automation.md § 7.6 a
 * § 7.8). A conta é do servidor (`_shared/marketing/simulate.ts`); aqui só se lê a resposta e se
 * formata. A forma espelha o `Simulacao` de lá.
 */

export type CustoPrevisto = { email_brl: number; whatsapp_brl: number; total_brl: number };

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
  envios: Array<{
    node_id: string;
    canal: "email" | "whatsapp";
    titulo: string;
    /** Do WhatsApp: a categoria do template na Meta (marketing, utilidade, autenticação). */
    categoria?: string | null;
    custo_por_mensagem_brl?: number;
    nesta_execucao: number;
    ate_o_fim: number;
    seguradas: Record<string, number>;
  }>;
  mensagens: {
    nesta_execucao: { email: number; whatsapp: number };
    ate_o_fim: { email: number; whatsapp: number };
  };
  custo: {
    nesta_execucao: CustoPrevisto;
    ate_o_fim: CustoPrevisto;
    por_mensagem: { email_brl: number; whatsapp_brl: number };
    resumo: string;
    base: { dolar_brl: number; cotacao_em: string; fonte_email?: string; fonte_whatsapp?: string; fonte_dolar?: string };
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
  pessoas: Array<{ nome: string; email: string | null; unidade: string | null; nesta_execucao: string }>;
};

export type ResultadoDoTeste = {
  para: string;
  contato_de_exemplo: string | null;
  unidade: string | null;
  enviados: Array<{ node_id: string; assunto: string }>;
  falhas: Array<{ node_id: string; erro: string }>;
  /** O WhatsApp de teste, para um telefone da lista fechada (com os 4 finais). */
  whatsapp?: {
    para: string | null;
    enviados: Array<{ node_id: string; template: string; texto: string }>;
    falhas: Array<{ node_id: string; erro: string }>;
  };
  whatsapp_sem_teste: string[];
};

/** O que o toast do envio de teste diz, de e-mail e de WhatsApp. */
export function resumoDoTeste(r: ResultadoDoTeste): { ok: boolean; texto: string } {
  const w = r.whatsapp ?? { para: null, enviados: [], falhas: [] };
  const falha = r.falhas[0]?.erro ?? w.falhas[0]?.erro ?? null;
  const partes: string[] = [];
  if (r.enviados.length > 0) partes.push(`${plural(r.enviados.length, "e-mail", "e-mails")} para ${r.para}`);
  if (w.enviados.length > 0) partes.push(`${plural(w.enviados.length, "WhatsApp", "WhatsApps")} para o ${w.para}`);
  if (falha) return { ok: false, texto: partes.length > 0 ? `Saiu ${partes.join(" e ")}, mas falhou: ${falha}` : `Falhou: ${falha}` };
  return { ok: true, texto: partes.length > 0 ? `Teste enviado: ${partes.join(" e ")}.` : "Nada para testar." };
}

const CUSTO_ZERO: CustoPrevisto = { email_brl: 0, whatsapp_brl: 0, total_brl: 0 };

/**
 * A saída de uma tool ou da Edge é uma simulação? Confere o mínimo e completa o que faltar com
 * vazio: o painel não pode quebrar a página por um campo ausente (o painel de disparo quebrou
 * assim no CI de 02/12/2026).
 */
export function lerSimulacao(saida: unknown): Simulacao | null {
  const s = saida as Partial<Simulacao> | null;
  if (!s || typeof s !== "object") return null;
  if (!s.campanha || !s.escopo || !s.publico || !s.custo || !Array.isArray(s.bloqueios)) return null;
  const zero = { email: 0, whatsapp: 0 };
  return {
    ...(s as Simulacao),
    escopo: {
      empresa: s.escopo.empresa ?? null,
      problema: s.escopo.problema ?? null,
      unidades: s.escopo.unidades ?? [],
    },
    avisos: s.avisos ?? [],
    por_unidade: s.por_unidade ?? [],
    envios: s.envios ?? [],
    pessoas: s.pessoas ?? [],
    exemplo: s.exemplo ?? null,
    pode_executar: s.pode_executar === true,
    publico: {
      novos_no_segmento: 0,
      entram_nesta_execucao: 0,
      ja_na_campanha: 0,
      com_passo_vencido: 0,
      processados_nesta_execucao: 0,
      teto_por_execucao: 50,
      teto_da_campanha: 0,
      amostra_parcial: false,
      ...(s.publico as Partial<Simulacao["publico"]>),
    },
    mensagens: {
      nesta_execucao: s.mensagens?.nesta_execucao ?? zero,
      ate_o_fim: s.mensagens?.ate_o_fim ?? zero,
    },
    custo: {
      nesta_execucao: s.custo.nesta_execucao ?? CUSTO_ZERO,
      ate_o_fim: s.custo.ate_o_fim ?? CUSTO_ZERO,
      por_mensagem: s.custo.por_mensagem ?? { email_brl: 0, whatsapp_brl: 0 },
      resumo: s.custo.resumo ?? "",
      base: s.custo.base ?? { dolar_brl: 0, cotacao_em: "" },
    },
    gasto: {
      mensagens: 0,
      email: 0,
      whatsapp: 0,
      custo_brl: 0,
      media_por_mensagem_brl: null,
      ...(s.gasto as Partial<Simulacao["gasto"]> | undefined),
    },
  };
}

/** Linha do gasto da operação no painel de disparo. Nula quando a leitura veio incompleta. */
export function linhaDoGasto(v: unknown): string | null {
  const o = v as {
    mes?: { mensagens?: number; custo_brl?: number };
    total?: { mensagens?: number; campanhas?: number; custo_brl?: number; media_por_mensagem_brl?: number | null; media_por_campanha_brl?: number | null };
  } | null;
  if (!o?.mes || !o?.total) return null;
  const mes = `Gasto no mês: ${reais(o.mes.custo_brl)} em ${plural(Number(o.mes.mensagens ?? 0), "mensagem", "mensagens")}.`;
  const total = ` Desde o começo: ${reais(o.total.custo_brl)} em ${plural(Number(o.total.mensagens ?? 0), "mensagem", "mensagens")}`;
  const medias = Number(o.total.campanhas ?? 0) > 0
    ? `, média de ${reais(o.total.media_por_campanha_brl ?? 0)} por campanha e ${reais(o.total.media_por_mensagem_brl ?? 0)} por mensagem.`
    : ".";
  return mes + total + medias;
}

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const BRL_FINO = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 5,
});

/** Reais para a tela. Valor positivo abaixo de um centavo vira "menos de R$ 0,01". */
export function reais(v: number | null | undefined): string {
  const n = Number(v ?? 0);
  if (n > 0 && n < 0.005) return "menos de R$ 0,01";
  return BRL.format(n).replace(/\u00a0/g, " ");
}

/** Preço unitário com as casas que importam (o e-mail custa frações de centavo). */
export function reaisUnitario(v: number): string {
  return BRL_FINO.format(v).replace(/\u00a0/g, " ");
}

export function plural(n: number, um: string, varios: string): string {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
}

/** "02/12/2026" a partir de "2026-12-02", cortando o texto (Date mudaria o dia no fuso). */
export function dataDaCotacao(iso: string): string {
  return /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso;
}

export function linhaDaBase(s: Simulacao): string {
  const b = s.custo.base;
  return (
    `E-mail a ${reaisUnitario(s.custo.por_mensagem.email_brl)} e WhatsApp a ` +
    `${reaisUnitario(s.custo.por_mensagem.whatsapp_brl)} por mensagem, com o dólar a ` +
    `${reaisUnitario(b.dolar_brl)} em ${dataDaCotacao(b.cotacao_em)}.`
  );
}

export function linhaDasSeguradas(seguradas: Record<string, number>): string {
  const partes = Object.entries(seguradas)
    .filter(([, n]) => n > 0)
    .map(([motivo, n]) => `${n} ${motivo}`);
  return partes.length ? partes.join(", ") : "-";
}

/** Cartão do assistente: a proposta de executar, já com o teste de mesa. */
export function linhasDaPropostaDeExecucao(r: Record<string, unknown>): string[] {
  const n = (v: unknown) => Number(v ?? 0);
  const linhas: string[] = [String(r.campanha ?? "Campanha sem nome")];
  if (r.empresa) {
    const unidades = Array.isArray(r.unidades) ? (r.unidades as string[]) : [];
    linhas.push(`Estacionamento: ${String(r.empresa)}${unidades.length ? ` (${unidades.join(", ")})` : ""}.`);
  }
  linhas.push(
    `${plural(n(r.publico), "pessoa entra", "pessoas entram")} nesta execução` +
      (r.teto_por_execucao ? `, teto de ${n(r.teto_por_execucao)} por execução.` : "."),
  );
  linhas.push(
    `Saem ${plural(n(r.email), "e-mail", "e-mails")} e ${plural(n(r.whatsapp), "WhatsApp", "WhatsApp")}.`,
  );
  linhas.push(`Custo previsto: ${String(r.custo_resumo ?? reais(n(r.custo_previsto_brl)))}`);
  linhas.push(
    r.disparo_ligado
      ? "Disparo real ligado: as mensagens saem para clientes."
      : "Disparo real desligado: as mensagens ficam seguradas e ninguém recebe nada.",
  );
  const problemas = Array.isArray(r.problemas) ? (r.problemas as string[]) : [];
  if (problemas.length > 0) linhas.push(`Não executa: ${problemas.join(" ")}`);
  return linhas;
}
