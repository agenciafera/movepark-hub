// Aba Resultado da campanha: leitura do que `marketing_campaign_results` devolve e o texto de cada
// número. Spec: docs/specs/marketing-resultado-da-campanha.md § 7 e § 8.

export type Engajamento = {
  alcancadas: number;
  enviadas: number;
  entregues: number;
  abertas: number;
  clicaram: number;
  cliques: number;
  devolvidas: number;
  falharam: number;
  puladas: number;
  fora: number;
  pendentes: number;
};

export type ResultadoDaCampanha = {
  janela_dias: number;
  janela_aberta_ate: string | null;
  /** Quando a primeira pessoa passa da janela e a conversão começa a aparecer. */
  conversao_sai_em: string | null;
  engajamento: Engajamento & {
    por_canal: Partial<Record<"email" | "whatsapp", Partial<Engajamento>>>;
  };
  resultado: {
    reservas_atribuidas: number;
    receita_atribuida: number;
    pessoas_com_janela_fechada: number;
    pessoas_que_reservaram: number;
    conversao: number | null;
    clicaram_e_reservaram: number;
    reservas_com_sinal: number;
    receita_com_sinal: number;
    custo_brl: number;
    desconto_cupom_brl: number;
    saldo_brl: number;
  };
};

const n = (v: unknown) => Number(v ?? 0) || 0;

/** "73%" de uma parte sobre o total; nulo quando o total é zero. */
export function taxa(parte: number, total: number): string | null {
  if (!total) return null;
  return `${Math.round((parte / total) * 100).toLocaleString("pt-BR")}%`;
}

/** "12 de 20 (60%)", ou só "0" sem base. */
export function deDe(parte: number, total: number): string {
  const t = taxa(parte, total);
  return t
    ? `${parte.toLocaleString("pt-BR")} de ${total.toLocaleString("pt-BR")} (${t})`
    : String(parte);
}

/** A conversão só conta janela fechada; enquanto nenhuma fechou, diz quando sai. */
export function textoDaConversao(r: ResultadoDaCampanha): string {
  const fechadas = n(r.resultado.pessoas_com_janela_fechada);
  if (fechadas > 0) return deDe(n(r.resultado.pessoas_que_reservaram), fechadas);
  // A conversão aparece quando a primeira pessoa passa da janela, não quando o último envio passa.
  const saiEm = r.conversao_sai_em ?? r.janela_aberta_ate;
  if (saiEm) return `Sai em ${dataCurta(saiEm)}`;
  return "Sem envio";
}

/** "08/12" a partir de um instante, no fuso de Brasília. */
export function dataCurta(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(d);
}

/** Abertura por canal, porque o e-mail é estimativa e o WhatsApp é a leitura que a Meta informa. */
export function aberturaPorCanal(r: ResultadoDaCampanha): string | null {
  const email = r.engajamento.por_canal.email;
  const whats = r.engajamento.por_canal.whatsapp;
  const partes: string[] = [];
  if (n(email?.enviadas) > 0)
    partes.push(`e-mail ${taxa(n(email?.abertas), n(email?.enviadas))} (estimativa)`);
  if (n(whats?.enviadas) > 0)
    partes.push(`WhatsApp ${taxa(n(whats?.abertas), n(whats?.enviadas))} lidas`);
  return partes.length > 1 ? partes.join(", ") : null;
}

/** O número pode vir como texto do jsonb (numeric); a tela trata tudo como número. */
export function lerResultado(bruto: unknown): ResultadoDaCampanha | null {
  if (!bruto || typeof bruto !== "object") return null;
  const b = bruto as Record<string, unknown>;
  const e = (b.engajamento ?? {}) as Record<string, unknown>;
  const r = (b.resultado ?? {}) as Record<string, unknown>;
  const eng = (o: Record<string, unknown>): Engajamento => ({
    alcancadas: n(o.alcancadas),
    enviadas: n(o.enviadas),
    entregues: n(o.entregues),
    abertas: n(o.abertas),
    clicaram: n(o.clicaram),
    cliques: n(o.cliques),
    devolvidas: n(o.devolvidas),
    falharam: n(o.falharam),
    puladas: n(o.puladas),
    fora: n(o.fora),
    pendentes: n(o.pendentes),
  });
  const porCanal = (e.por_canal ?? {}) as Record<string, Record<string, unknown>>;
  return {
    janela_dias: n(b.janela_dias) || 7,
    janela_aberta_ate: typeof b.janela_aberta_ate === "string" ? b.janela_aberta_ate : null,
    conversao_sai_em: typeof b.conversao_sai_em === "string" ? b.conversao_sai_em : null,
    engajamento: {
      ...eng(e),
      por_canal: {
        ...(porCanal.email ? { email: eng(porCanal.email) } : {}),
        ...(porCanal.whatsapp ? { whatsapp: eng(porCanal.whatsapp) } : {}),
      },
    },
    resultado: {
      reservas_atribuidas: n(r.reservas_atribuidas),
      receita_atribuida: n(r.receita_atribuida),
      pessoas_com_janela_fechada: n(r.pessoas_com_janela_fechada),
      pessoas_que_reservaram: n(r.pessoas_que_reservaram),
      conversao: r.conversao == null ? null : n(r.conversao),
      clicaram_e_reservaram: n(r.clicaram_e_reservaram),
      reservas_com_sinal: n(r.reservas_com_sinal),
      receita_com_sinal: n(r.receita_com_sinal),
      custo_brl: n(r.custo_brl),
      desconto_cupom_brl: n(r.desconto_cupom_brl),
      saldo_brl: n(r.saldo_brl),
    },
  };
}

/** Cliques de uma mensagem: soma dos links dela. */
export function cliquesDaMensagem(m: {
  marketing_link?: Array<{ click_count: number | null }> | null;
}): number {
  return (m.marketing_link ?? []).reduce((s, l) => s + n(l.click_count), 0);
}
