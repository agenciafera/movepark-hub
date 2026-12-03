// Proposta de disparo do assistente da Automação (docs/specs/assistente-marketing.md § 4).
//
// As duas tools de disparo (executar campanha, ligar ou desligar a chave geral) nunca executam
// pela superfície /marketing do MCP. Viram uma linha em marketing_assistant_action, com o resumo
// do efeito, e só o clique do admin na Edge marketing-assistant executa, com os argumentos
// gravados aqui.

export const DISPATCH_TOOLS = new Set([
  "marketing_run_campaign",
  "marketing_set_dispatch_enabled",
  // Apagar template é irreversível: a Meta trava o nome por 30 dias (ADR-012, cartão).
  "marketing_delete_whatsapp_template",
]);

export type ToolFn = (nome: string, args: Record<string, unknown>) => Promise<unknown>;

/** O que o cartão mostra antes do clique: o efeito, com número que veio das tools. */
export async function resumirProposta(
  nome: string,
  args: Record<string, unknown>,
  tool: ToolFn,
): Promise<Record<string, unknown>> {
  if (nome === "marketing_run_campaign") {
    // O cartão mostra o teste de mesa: estacionamento, quem recebe, custo e o que bloqueia. É a
    // mesma conta que a tela faz no botão Simular, então o admin confirma vendo o efeito real.
    const s = (await tool("marketing_simulate_campaign", { campaign_id: args.campaign_id })) as {
      campanha?: { nome?: string; status?: string; segmento?: string | null };
      escopo?: { empresa?: string | null; unidades?: string[] };
      bloqueios?: string[];
      avisos?: string[];
      publico?: { entram_nesta_execucao?: number; processados_nesta_execucao?: number; teto_por_execucao?: number };
      mensagens?: { nesta_execucao?: { email?: number; whatsapp?: number } };
      custo?: { nesta_execucao?: { total_brl?: number }; ate_o_fim?: { total_brl?: number }; resumo?: string };
      gasto?: { custo_brl?: number; mensagens?: number };
      disparo?: { chave_ligada?: boolean };
    };
    return {
      campanha: s?.campanha?.nome ?? null,
      status: s?.campanha?.status ?? null,
      segmento: s?.campanha?.segmento ?? null,
      empresa: s?.escopo?.empresa ?? null,
      unidades: s?.escopo?.unidades ?? [],
      publico: s?.publico?.entram_nesta_execucao ?? 0,
      processados: s?.publico?.processados_nesta_execucao ?? 0,
      teto_por_execucao: s?.publico?.teto_por_execucao ?? null,
      email: s?.mensagens?.nesta_execucao?.email ?? 0,
      whatsapp: s?.mensagens?.nesta_execucao?.whatsapp ?? 0,
      custo_previsto_brl: s?.custo?.nesta_execucao?.total_brl ?? 0,
      custo_ate_o_fim_brl: s?.custo?.ate_o_fim?.total_brl ?? 0,
      custo_resumo: s?.custo?.resumo ?? null,
      gasto_brl: s?.gasto?.custo_brl ?? 0,
      disparo_ligado: s?.disparo?.chave_ligada === true,
      avisos: s?.avisos ?? [],
      problemas: s?.bloqueios ?? [],
    };
  }
  if (nome === "marketing_delete_whatsapp_template") {
    const t = (await tool("marketing_get_whatsapp_template", { name: args.name, language: args.language })) as {
      nome?: string;
      idioma?: string;
      status_rotulo?: string;
      categoria?: string;
      editavel?: boolean;
      campanhas?: Array<{ nome: string; status: string }>;
    };
    const ativas = (t?.campanhas ?? []).filter((c) => !["archived", "done"].includes(c.status));
    return {
      template: t?.nome ?? args.name,
      idioma: t?.idioma ?? args.language ?? "pt_BR",
      status: t?.status_rotulo ?? null,
      categoria: t?.categoria ?? null,
      rascunho: t?.editavel === true,
      campanhas: (t?.campanhas ?? []).map((c) => c.nome),
      problemas: ativas.length > 0
        ? [`Usado por ${ativas.map((c) => c.nome).join(", ")}. Troque o template nessas campanhas antes de apagar.`]
        : [],
    };
  }
  if (nome === "marketing_set_dispatch_enabled") {
    const cfg = (await tool("marketing_get_dispatch_config", {})) as { enabled?: boolean };
    return {
      ligar: args.enabled === true,
      motivo: String(args.reason ?? ""),
      disparo_ligado_agora: cfg?.enabled === true,
    };
  }
  return {};
}

/** Os argumentos que a proposta grava: só o que cada tool de disparo aceita. */
export function argsDaProposta(
  nome: string,
  args: Record<string, unknown>,
): { ok: true; args: Record<string, unknown> } | { ok: false; erro: string } {
  if (nome === "marketing_run_campaign") {
    if (typeof args.campaign_id !== "string" || !args.campaign_id) return { ok: false, erro: "Falta a campanha." };
    return {
      ok: true,
      args: { campaign_id: args.campaign_id, ...(typeof args.limit === "number" ? { limit: args.limit } : {}) },
    };
  }
  if (nome === "marketing_delete_whatsapp_template") {
    if (typeof args.name !== "string" || !args.name.trim()) return { ok: false, erro: "Falta o nome do template." };
    return {
      ok: true,
      args: { name: args.name.trim(), ...(typeof args.language === "string" && args.language ? { language: args.language } : {}) },
    };
  }
  if (nome === "marketing_set_dispatch_enabled") {
    if (typeof args.enabled !== "boolean" || !String(args.reason ?? "").trim()) {
      return { ok: false, erro: "Falta dizer se liga ou desliga, e o motivo." };
    }
    return { ok: true, args: { enabled: args.enabled, reason: String(args.reason).trim() } };
  }
  return { ok: false, erro: "Só execução de campanha, chave geral e apagar template viram proposta." };
}

export type GravarProposta = (linha: {
  tool: string;
  args: Record<string, unknown>;
  resumo: Record<string, unknown>;
  status: "proposed" | "blocked";
}) => Promise<string>;

/**
 * Monta e grava a proposta. Erro de argumento volta como dado (`{ ok: false, erro }`), porque o
 * MCP só repassa ao agente mensagem de erro de negócio, e o agente precisa saber o que corrigir.
 */
export async function proporDisparo(
  nome: string,
  args: Record<string, unknown>,
  deps: { tool: ToolFn; gravar: GravarProposta },
): Promise<Record<string, unknown>> {
  const a = argsDaProposta(nome, args);
  if (!a.ok) return { ok: false, erro: a.erro };
  const resumo = await resumirProposta(nome, a.args, deps.tool);
  const problemas = Array.isArray(resumo.problemas) ? resumo.problemas : [];
  const status = problemas.length > 0 ? "blocked" : "proposed";
  const id = await deps.gravar({ tool: nome, args: a.args, resumo, status });
  return {
    status: "proposta",
    proposta_id: id,
    tool: nome,
    resumo,
    aviso: status === "blocked"
      ? "Há problemas e o cartão não oferece Confirmar. Corrija e peça de novo."
      : "Aguardando o clique do admin no cartão. Nada foi executado.",
  };
}
