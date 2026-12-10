import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type {
  Json,
  MarketingCampaign,
  MarketingDiscoveries,
  MarketingFunnel,
  MarketingLeadRow,
  MarketingPipeline,
  MarketingPipelineStage,
  MarketingProfileMatrix,
  MarketingRfmContact,
  MarketingRfmOverview,
  MarketingSegment,
  MarketingSegmentContact,
  MarketingSegmentCount,
  MarketingSegmentPreview,
} from "@/types/domain";
import type { SegmentGroup } from "./segmentBuilder.logic";
import type { CampaignCanvas } from "./canvas.logic";
import type { ResultadoDoTeste, Simulacao } from "./simulacao.logic";
import type { Bloco } from "./emailBlocos.logic";
import type { ModeloDeWhatsApp } from "./whatsappTemplates.logic";
import { lerResultado, type ResultadoDaCampanha } from "./resultado.logic";

export const marketingKeys = {
  all: ["marketing"] as const,
  matrix: (locationIds?: string[]) => [...marketingKeys.all, "matrix", locationIds] as const,
  funnel: (from: string, to: string, locationIds?: string[]) =>
    [...marketingKeys.all, "funnel", from, to, locationIds] as const,
  pipelines: () => [...marketingKeys.all, "pipelines"] as const,
  leads: (pipelineId?: string, locationIds?: string[], search?: string) =>
    [...marketingKeys.all, "leads", pipelineId, locationIds, search] as const,
  segments: () => [...marketingKeys.all, "segments"] as const,
  segmentCounts: (locationIds?: string[]) =>
    [...marketingKeys.all, "segment-counts", locationIds] as const,
  segmentPreview: (definition: SegmentGroup, locationIds?: string[]) =>
    [...marketingKeys.all, "segment-preview", definition, locationIds] as const,
  segmentContacts: (definition: SegmentGroup, locationIds?: string[]) =>
    [...marketingKeys.all, "segment-contacts", definition, locationIds] as const,
  campaigns: () => [...marketingKeys.all, "campaigns"] as const,
  campaign: (id: string) => [...marketingKeys.all, "campaign", id] as const,
  messages: (campaignId: string) => [...marketingKeys.all, "messages", campaignId] as const,
  dispatchConfig: () => [...marketingKeys.all, "dispatch-config"] as const,
  campaignCost: (id: string) => [...marketingKeys.all, "campaign-cost", id] as const,
  campaignResults: (id: string) => [...marketingKeys.all, "campaign-results", id] as const,
  costOverview: () => [...marketingKeys.all, "cost-overview"] as const,
  emailModels: () => [...marketingKeys.all, "email-models"] as const,
  whatsappTemplates: () => [...marketingKeys.all, "whatsapp-templates"] as const,
  emailPreview: (entrada: unknown) => [...marketingKeys.all, "email-preview", entrada] as const,
  rfm: (locationIds?: string[], windowDays?: number) =>
    [...marketingKeys.all, "rfm", locationIds, windowDays] as const,
  rfmContacts: (segment: string, locationIds?: string[]) =>
    [...marketingKeys.all, "rfm-contacts", segment, locationIds] as const,
  discoveries: (locationIds?: string[], windowDays?: number) =>
    [...marketingKeys.all, "discoveries", locationIds, windowDays] as const,
};

/** `undefined` quer dizer "todas as unidades": é o que as RPCs esperam para não filtrar. */
function locationArg(locationIds?: string[]) {
  return locationIds?.length ? { p_location_ids: locationIds } : {};
}

// ─── Matriz de perfis e funil ────────────────────────────────────────────────

export function useProfileMatrix(locationIds?: string[]) {
  return useQuery({
    queryKey: marketingKeys.matrix(locationIds),
    staleTime: 60_000,
    queryFn: async (): Promise<MarketingProfileMatrix> => {
      const { data, error } = await supabase.rpc("marketing_profile_matrix", {
        ...locationArg(locationIds),
      });
      if (error) throw error;
      return data as unknown as MarketingProfileMatrix;
    },
  });
}

export function useConversionFunnel(from: string, to: string, locationIds?: string[]) {
  return useQuery({
    queryKey: marketingKeys.funnel(from, to, locationIds),
    staleTime: 60_000,
    queryFn: async (): Promise<MarketingFunnel> => {
      const { data, error } = await supabase.rpc("marketing_conversion_funnel", {
        p_from: from,
        p_to: to,
        ...locationArg(locationIds),
      });
      if (error) throw error;
      return data as unknown as MarketingFunnel;
    },
  });
}

/** Recria os contatos a partir das reservas. Não mexe em consentimento nem em descadastro. */
export function useSyncContacts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("marketing_sync_contacts");
      if (error) throw error;
      return data as unknown as { inserted: number; updated: number };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.all }),
  });
}

// ─── Pipelines e leads ───────────────────────────────────────────────────────

export type PipelineWithStages = MarketingPipeline & { stages: MarketingPipelineStage[] };

export function usePipelines() {
  return useQuery({
    queryKey: marketingKeys.pipelines(),
    staleTime: 300_000,
    queryFn: async (): Promise<PipelineWithStages[]> => {
      const { data, error } = await supabase
        .from("marketing_pipeline")
        .select("*, stages:marketing_pipeline_stage(*)")
        .order("created_at");
      if (error) throw error;
      return (data ?? []).map((p) => ({
        ...p,
        stages: [...(p.stages ?? [])].sort((a, b) => a.sort_order - b.sort_order),
      })) as PipelineWithStages[];
    },
  });
}

export function useLeads(pipelineId?: string, locationIds?: string[], search?: string) {
  return useQuery({
    queryKey: marketingKeys.leads(pipelineId, locationIds, search),
    enabled: Boolean(pipelineId),
    staleTime: 30_000,
    queryFn: async (): Promise<MarketingLeadRow[]> => {
      const { data, error } = await supabase.rpc("marketing_leads", {
        p_pipeline_id: pipelineId,
        ...locationArg(locationIds),
        ...(search?.trim() ? { p_search: search.trim() } : {}),
      });
      if (error) throw error;
      return (data ?? []) as unknown as MarketingLeadRow[];
    },
  });
}

export function useMoveLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { leadId: string; stageId: string; sortOrder?: number }) => {
      const { error } = await supabase.rpc("marketing_move_lead", {
        p_lead_id: input.leadId,
        p_stage_id: input.stageId,
        p_sort_order: input.sortOrder ?? 0,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.all }),
  });
}

export function useCreateLead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      pipelineId: string;
      stageId: string;
      contactId: string;
      locationId?: string | null;
      title?: string | null;
      valueCents?: number;
    }) => {
      const { error } = await supabase.from("marketing_lead").insert({
        pipeline_id: input.pipelineId,
        stage_id: input.stageId,
        contact_id: input.contactId,
        location_id: input.locationId ?? null,
        title: input.title ?? null,
        value_cents: input.valueCents ?? 0,
      });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.all }),
  });
}

/** Colunas escolhidas na visão de lista. Preferência de exibição, gravada no pipeline. */
export function useSaveColumnPrefs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { pipelineId: string; columns: string[] }) => {
      const { error } = await supabase
        .from("marketing_pipeline")
        .update({ column_prefs: input.columns })
        .eq("id", input.pipelineId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.pipelines() }),
  });
}

export function useSaveStages() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      pipelineId: string;
      stages: Array<{ id?: string; name: string; color: string; sort_order: number }>;
    }) => {
      for (const stage of input.stages) {
        if (stage.id) {
          const { error } = await supabase
            .from("marketing_pipeline_stage")
            .update({ name: stage.name, color: stage.color, sort_order: stage.sort_order })
            .eq("id", stage.id);
          if (error) throw error;
        } else {
          const { error } = await supabase.from("marketing_pipeline_stage").insert({
            pipeline_id: input.pipelineId,
            name: stage.name,
            color: stage.color,
            sort_order: stage.sort_order,
          });
          if (error) throw error;
        }
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.all }),
  });
}

// ─── Segmentos ───────────────────────────────────────────────────────────────

export function useSegments() {
  return useQuery({
    queryKey: marketingKeys.segments(),
    staleTime: 60_000,
    queryFn: async (): Promise<MarketingSegment[]> => {
      const { data, error } = await supabase
        .from("marketing_segment")
        .select("*")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as MarketingSegment[];
    },
  });
}

/**
 * Quantos contatos cada segmento tem, numa chamada só para a lista inteira.
 *
 * Serve para bater o olho no potencial sem abrir o segmento. Uma chamada por linha faria a tela
 * avaliar a base uma vez por segmento.
 */
export function useSegmentCounts(locationIds?: string[]) {
  return useQuery({
    queryKey: marketingKeys.segmentCounts(locationIds),
    staleTime: 60_000,
    queryFn: async (): Promise<Record<string, MarketingSegmentCount>> => {
      const { data, error } = await supabase.rpc("marketing_segment_counts", {
        ...locationArg(locationIds),
      });
      if (error) throw error;
      const linhas = (data ?? []) as unknown as MarketingSegmentCount[];
      return Object.fromEntries(linhas.map((l) => [l.segment_id, l]));
    },
  });
}

/**
 * Prévia do público. `enabled` fica a cargo de quem chama para não bater no banco a cada tecla
 * digitada dentro do construtor.
 */
export function useSegmentPreview(
  definition: SegmentGroup,
  locationIds?: string[],
  enabled = true,
) {
  return useQuery({
    queryKey: marketingKeys.segmentPreview(definition, locationIds),
    enabled,
    staleTime: 30_000,
    queryFn: async (): Promise<MarketingSegmentPreview> => {
      const { data, error } = await supabase.rpc("marketing_segment_preview", {
        p_definition: definition as unknown as Json,
        ...locationArg(locationIds),
      });
      if (error) throw error;
      return data as unknown as MarketingSegmentPreview;
    },
  });
}

export function useSegmentContacts(
  definition: SegmentGroup,
  locationIds?: string[],
  enabled = true,
) {
  return useQuery({
    queryKey: marketingKeys.segmentContacts(definition, locationIds),
    enabled,
    staleTime: 30_000,
    queryFn: async (): Promise<MarketingSegmentContact[]> => {
      const { data, error } = await supabase.rpc("marketing_segment_contacts", {
        p_definition: definition as unknown as Json,
        ...locationArg(locationIds),
      });
      if (error) throw error;
      return (data ?? []) as unknown as MarketingSegmentContact[];
    },
  });
}

/**
 * RPCs de gravação com auditoria (20261207120000_marketing_mcp_gravacao). Não estão no database.ts:
 * o `gen:types` sai incompleto e apaga funções que existem no banco (memória do projeto), então a
 * chamada passa por este cast localizado até a regeneração sair limpa. A tela e o MCP de marketing
 * gravam pelas mesmas RPCs (docs/specs/marketing-mcp.md § 3).
 */
async function rpcAuditada(fn: string, args: Record<string, unknown>): Promise<unknown> {
  const cliente = supabase as unknown as {
    rpc: (f: string, a: Record<string, unknown>) => PromiseLike<{ data: unknown; error: unknown }>;
  };
  const { data, error } = await cliente.rpc(fn, args);
  if (error) throw error;
  return data;
}

export function useSaveSegment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id?: string;
      name: string;
      description?: string | null;
      definition: SegmentGroup;
      locationIds: string[];
    }) =>
      // O servidor valida a definição, gera o slug, recusa segmento do RFM e grava a auditoria.
      (await rpcAuditada("marketing_save_segment", {
        p_segment_id: input.id ?? null,
        p_name: input.name,
        p_definition: input.definition,
        p_description: input.description ?? null,
        p_location_ids: input.locationIds,
      })) as string,
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.all }),
  });
}

export function useDeleteSegment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      // Soft delete no servidor: campanha antiga aponta para o segmento, e apagar de verdade
      // deixaria o histórico sem explicação de para quem aquilo foi.
      await rpcAuditada("marketing_delete_segment", { p_segment_id: id });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.all }),
  });
}

// ─── Campanhas ───────────────────────────────────────────────────────────────

export function useCampaigns() {
  return useQuery({
    queryKey: marketingKeys.campaigns(),
    staleTime: 30_000,
    queryFn: async (): Promise<MarketingCampaign[]> => {
      const { data, error } = await supabase
        .from("marketing_campaign")
        .select("*")
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as MarketingCampaign[];
    },
  });
}

export function useCampaign(id: string) {
  return useQuery({
    queryKey: marketingKeys.campaign(id),
    enabled: Boolean(id),
    queryFn: async (): Promise<MarketingCampaign | null> => {
      const { data, error } = await supabase
        .from("marketing_campaign")
        .select("*")
        .eq("id", id)
        .is("deleted_at", null)
        .maybeSingle();
      if (error) throw error;
      return data as MarketingCampaign | null;
    },
  });
}

export function useSaveCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id?: string;
      name: string;
      segmentId?: string | null;
      locationIds?: string[];
      canvas?: CampaignCanvas;
      sendCap?: number;
      status?: MarketingCampaign["status"];
    }) => {
      const id = (await rpcAuditada("marketing_save_campaign", {
        p_campaign_id: input.id ?? null,
        p_name: input.name,
        p_segment_id: input.segmentId ?? null,
        p_location_ids: input.locationIds ?? null,
        // Nulo preserva o fluxo já salvo: um save que não mexe no fluxo não pode zerá-lo.
        p_canvas: input.canvas ?? null,
        p_send_cap: input.sendCap ?? null,
      })) as string;
      if (input.status) {
        await rpcAuditada("marketing_set_campaign_status", {
          p_campaign_id: id,
          p_status: input.status,
        });
      }
      return id;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.all }),
  });
}

export type CampaignRunResult = {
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

/**
 * Dispara a campanha pela Edge `marketing-run`. O envio de verdade só acontece com
 * `marketing_dispatch_enabled` ligado; com ela desligada a Edge grava tudo como `skipped` e a
 * tela mostra o que sairia.
 */
export function useRunCampaign() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (campaignId: string): Promise<CampaignRunResult> => {
      const { data, error } = await supabase.functions.invoke("marketing-run", {
        body: { campaignId },
      });
      if (error) throw error;
      if ((data as { error?: string })?.error) {
        throw new Error((data as { error: string }).error);
      }
      return data as CampaignRunResult;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.all }),
  });
}

/** A mensagem de erro da Edge (o motivo da trava) é mais útil que "FunctionsHttpError". */
async function erroDaEdge(error: unknown): Promise<Error> {
  const contexto = (error as { context?: { json?: () => Promise<unknown> } })?.context;
  try {
    const corpo = (await contexto?.json?.()) as { error?: string } | undefined;
    if (corpo?.error) return new Error(corpo.error);
  } catch {
    // corpo não é JSON: cai na mensagem do próprio erro
  }
  return error instanceof Error ? error : new Error("Não deu certo.");
}

async function chamarMarketingRun<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("marketing-run", { body });
  if (error) throw await erroDaEdge(error);
  if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
  return data as T;
}

/**
 * Teste de mesa (docs/specs/marketing-automation.md § 7.6): quem receberia o quê, de qual
 * estacionamento, quem fica de fora e quanto custa. Não grava nada.
 */
export function useSimulateCampaign() {
  return useMutation({
    mutationFn: (campaignId: string) => chamarMarketingRun<Simulacao>({ campaignId, acao: "simular" }),
  });
}

/**
 * Manda as mensagens da campanha para os contatos internos de teste (§ 7.7): o e-mail para um
 * endereço da lista e o WhatsApp para um telefone da lista (docs/specs/whatsapp-meta-templates.md).
 */
export function useSendCampaignTest() {
  return useMutation({
    mutationFn: (input: {
      campaignId: string;
      para?: string | null;
      telefone?: string | null;
      canal?: "email" | "whatsapp" | "todos";
    }) =>
      chamarMarketingRun<ResultadoDoTeste>({
        campaignId: input.campaignId,
        acao: "testar",
        para: input.para ?? null,
        telefone: input.telefone ?? null,
        canal: input.canal ?? "todos",
      }),
  });
}

// ─── Templates do WhatsApp (catálogo da Meta) ────────────────────────────────

export type VariavelDoTemplate = { onde: "header" | "body" | "button"; chave: string; botao?: number; exemplo: string | null };

/** Um template do catálogo, como a Edge devolve (espelha listarTemplates de _shared/marketing/whatsapp.ts). */
export type TemplateDoWhatsApp = {
  nome: string;
  idioma: string;
  status: string;
  status_rotulo: string;
  categoria: string;
  categoria_pedida: string | null;
  categoria_anterior: string | null;
  reclassificado: boolean;
  qualidade: string | null;
  motivo_da_recusa: string | null;
  variaveis: VariavelDoTemplate[];
  exemplo: string;
  texto: { cabecalho: string | null; corpo: string; rodape: string | null; botoes: string[] };
  custo_por_mensagem_brl: number;
  origem: string;
  sincronizado_em: string | null;
};

export type ResultadoDaSincronizacao = {
  total: number;
  novos: string[];
  mudaram: Array<{ template: string; campo: "status" | "categoria"; de: string | null; para: string }>;
  sumiram: string[];
};

/** O catálogo de templates do WhatsApp, sincronizado com a Meta pela rotina a cada 15 minutos. */
export function useWhatsAppTemplates(enabled = true) {
  return useQuery({
    queryKey: marketingKeys.whatsappTemplates(),
    enabled,
    staleTime: 60_000,
    queryFn: async () =>
      (await chamarMarketingRun<{ templates: TemplateDoWhatsApp[] }>({ acao: "whatsapp_templates" })).templates ?? [],
  });
}

/** Lê a conta da Meta agora e atualiza o catálogo. */
export function useSyncWhatsAppTemplates() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      chamarMarketingRun<{ templates: TemplateDoWhatsApp[]; sincronizacao: ResultadoDaSincronizacao }>({
        acao: "whatsapp_templates",
        sincronizar: true,
      }),
    onSuccess: (r) => qc.setQueryData(marketingKeys.whatsappTemplates(), r.templates ?? []),
  });
}

/** Um template com o formulário do rascunho, a história e as campanhas que usam. */
export type DetalheDoTemplate = TemplateDoWhatsApp & {
  id: string;
  editavel: boolean;
  modelo: ModeloDeWhatsApp | null;
  historico: Array<{
    kind: string;
    de: string | null;
    para: string | null;
    motivo: string | null;
    via: string;
    actor_label: string | null;
    created_at: string;
  }>;
  campanhas: Array<{ id: string; nome: string; status: string }>;
};

export type SaudeDoWhatsApp = {
  numero: string | null;
  nome_verificado: string | null;
  nome_aprovado: string | null;
  qualidade: string | null;
  qualidade_rotulo: string | null;
  vazao: string | null;
  templates_por_status: Record<string, number>;
};

type RefDoTemplate = { nome: string; idioma?: string | null };

export function useWhatsAppTemplate(ref: RefDoTemplate | null) {
  return useQuery({
    queryKey: [...marketingKeys.whatsappTemplates(), "detalhe", ref?.nome ?? "", ref?.idioma ?? ""],
    enabled: Boolean(ref?.nome),
    queryFn: () =>
      chamarMarketingRun<DetalheDoTemplate>({ acao: "whatsapp_template", nome: ref!.nome, idioma: ref!.idioma ?? null }),
  });
}

export function useWhatsAppHealth() {
  return useQuery({
    queryKey: [...marketingKeys.whatsappTemplates(), "saude"],
    staleTime: 5 * 60_000,
    queryFn: () => chamarMarketingRun<SaudeDoWhatsApp>({ acao: "whatsapp_saude" }),
  });
}

/** Mutations da gestão de templates: todas atualizam o catálogo da tela. */
function useAcaoDeTemplate<I, R>(montar: (input: I) => Record<string, unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: I) => chamarMarketingRun<R>(montar(input)),
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.whatsappTemplates() }),
  });
}

/** Cria ou edita o rascunho (só rascunho muda). Não manda para a Meta. */
export function useSaveWhatsAppTemplate() {
  return useAcaoDeTemplate<{ id?: string | null; modelo: ModeloDeWhatsApp }, { id: string; nome: string; problemas: string[] }>(
    (i) => ({ acao: "whatsapp_salvar", id: i.id ?? null, modelo: i.modelo }),
  );
}

/** Manda o rascunho para a Meta aprovar. */
export function useSubmitWhatsAppTemplate() {
  return useAcaoDeTemplate<RefDoTemplate, { status_rotulo: string; categoria: string; aviso: string }>((i) => ({
    acao: "whatsapp_enviar",
    nome: i.nome,
    idioma: i.idioma ?? null,
  }));
}

export function useDuplicateWhatsAppTemplate() {
  return useAcaoDeTemplate<RefDoTemplate & { novoNome?: string | null }, { id: string; nome: string }>((i) => ({
    acao: "whatsapp_duplicar",
    nome: i.nome,
    idioma: i.idioma ?? null,
    novo_nome: i.novoNome ?? null,
  }));
}

export function useDeleteWhatsAppTemplate() {
  return useAcaoDeTemplate<RefDoTemplate, { apagado: string; aviso: string }>((i) => ({
    acao: "whatsapp_apagar",
    nome: i.nome,
    idioma: i.idioma ?? null,
  }));
}

export type CampaignCost = {
  mensagens: number;
  email: number;
  whatsapp: number;
  custo_brl: number;
  media_por_mensagem_brl: number | null;
  primeiro_envio: string | null;
  ultimo_envio: string | null;
  /** WhatsApps que a Meta avisou que chegaram e que foram lidos (fase 2 do WhatsApp). */
  whatsapp_entregues?: number;
  whatsapp_lidas?: number;
  whatsapp_falharam_na_meta?: number;
};

/**
 * Aba Resultado: entrega, abertura, clique e reservas pagas pelo último toque em 7 dias. A mesma
 * função da tool marketing_measure_campaign (docs/specs/marketing-resultado-da-campanha.md).
 */
export function useCampaignResults(campaignId: string) {
  return useQuery({
    queryKey: marketingKeys.campaignResults(campaignId),
    enabled: Boolean(campaignId),
    staleTime: 30_000,
    queryFn: async (): Promise<ResultadoDaCampanha | null> =>
      // Função de 20261211310000, fora do database.ts: mesma chamada sem tipo das RPCs auditadas.
      lerResultado(await rpcAuditada("marketing_campaign_results", { p_campaign_id: campaignId, p_window_days: 7 })),
  });
}

/** Quanto a campanha já gastou: soma do custo gravado em cada envio. */
export function useCampaignCost(campaignId: string) {
  return useQuery({
    queryKey: marketingKeys.campaignCost(campaignId),
    enabled: Boolean(campaignId),
    queryFn: async (): Promise<CampaignCost> => {
      // Função de 20261211100000, fora do database.ts: regenerar os tipos hoje reescreve o arquivo
      // inteiro com outro gerador. Mesma chamada sem tipo das RPCs auditadas.
      return (await rpcAuditada("marketing_campaign_cost", { p_campaign_id: campaignId })) as CampaignCost;
    },
  });
}

export type CostOverview = {
  mes: { desde: string; mensagens: number; custo_brl: number };
  total: {
    mensagens: number;
    campanhas: number;
    custo_brl: number;
    media_por_mensagem_brl: number | null;
    media_por_campanha_brl: number | null;
  };
  base: {
    dolar_brl?: number;
    cotacao_em?: string;
    email_usd_por_mil?: number;
    whatsapp_marketing_usd?: number;
    whatsapp_utilidade_usd?: number;
  };
};

/** Gasto da operação: no mês, no total e em média por mensagem e por campanha. */
export function useCostOverview() {
  return useQuery({
    queryKey: marketingKeys.costOverview(),
    staleTime: 60_000,
    queryFn: async (): Promise<CostOverview> => {
      return (await rpcAuditada("marketing_cost_overview", {})) as CostOverview;
    },
  });
}

// ─── E-mail em blocos e modelos (docs/specs/email-de-campanha-em-blocos.md) ───

export type EmailDoNo = { subject: string; preheader: string | null; blocks: Bloco[] };

export type ModeloDeEmail = {
  id: string;
  name: string;
  description: string | null;
  subject: string;
  preheader: string | null;
  blocks: Bloco[];
  updated_at: string;
};

export type PreviaDoEmail = { subject: string; html: string; problemas: string[]; fotos: string[] };

export function useEmailModels() {
  return useQuery({
    queryKey: marketingKeys.emailModels(),
    queryFn: async (): Promise<ModeloDeEmail[]> => {
      // Tabela de 20261211120000, fora do database.ts (o gerador de tipos reescreve o arquivo
      // inteiro hoje). Mesma saída das RPCs sem tipo.
      const cliente = supabase as unknown as {
        from: (t: string) => {
          select: (c: string) => {
            is: (c: string, v: null) => {
              order: (c: string) => PromiseLike<{ data: unknown; error: unknown }>;
            };
          };
        };
      };
      const { data, error } = await cliente
        .from("marketing_email_model")
        .select("id, name, description, subject, preheader, blocks, updated_at")
        .is("deleted_at", null)
        .order("name");
      if (error) throw error;
      return (data ?? []) as ModeloDeEmail[];
    },
  });
}

export function useSaveEmailModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: {
      id?: string;
      name: string;
      description?: string | null;
      subject: string;
      preheader: string | null;
      blocks: Bloco[];
    }) =>
      (await rpcAuditada("marketing_save_email_model", {
        p_model_id: m.id ?? null,
        p_name: m.name,
        p_description: m.description ?? null,
        p_subject: m.subject,
        p_preheader: m.preheader,
        p_blocks: m.blocks,
      })) as string,
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.emailModels() }),
  });
}

export function useDeleteEmailModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await rpcAuditada("marketing_delete_email_model", { p_model_id: id });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.emailModels() }),
  });
}

/**
 * Prévia do e-mail montada no servidor, pelo mesmo montador do envio: o que se vê é o que sai.
 * `null` desliga a consulta (o editor manda a entrada já com atraso de digitação).
 */
export function useEmailPreview(
  entrada: { campaignId?: string; locationIds?: string[]; email: EmailDoNo } | null,
) {
  return useQuery({
    queryKey: marketingKeys.emailPreview(entrada),
    enabled: Boolean(entrada),
    staleTime: 60_000,
    placeholderData: (anterior) => anterior,
    queryFn: () =>
      chamarMarketingRun<PreviaDoEmail>({
        acao: "previa",
        campaignId: entrada!.campaignId,
        locationIds: entrada!.locationIds,
        email: entrada!.email,
      }),
  });
}

/** Sobe uma imagem JPG ou PNG para o bucket público de campanha e devolve a URL pública. */
export function useUploadMarketingImage() {
  return useMutation({
    mutationFn: async (file: File): Promise<string> => {
      if (file.type !== "image/png" && file.type !== "image/jpeg") {
        throw new Error("A imagem precisa ser JPG ou PNG.");
      }
      if (file.size > 2 * 1024 * 1024) throw new Error("A imagem passa de 2 MB.");
      const alvo = await chamarMarketingRun<{ path: string; token: string; url: string }>({
        acao: "upload",
        tipo: file.type,
      });
      const { error } = await supabase.storage
        .from("marketing-media")
        .uploadToSignedUrl(alvo.path, alvo.token, file, { contentType: file.type });
      if (error) throw error;
      return alvo.url;
    },
  });
}

export type MensagemDaCampanha = {
  id: string;
  channel: "email" | "whatsapp";
  status: string;
  to_address: string | null;
  subject: string | null;
  error: string | null;
  sent_at: string | null;
  created_at: string;
  delivered_at: string | null;
  read_at: string | null;
  opened_at: string | null;
  provider_status: string | null;
  /** Links rastreados da mensagem, com os cliques de cada um. */
  marketing_link: Array<{ click_count: number | null }> | null;
};

/** Linhas por página do histórico de mensagens da campanha. */
export const CAMPAIGN_MESSAGES_PAGE_SIZE = 25;

/**
 * Histórico de mensagens de uma campanha, uma página por vez (10/12/2026). Antes vinham as 200
 * mais recentes e o resto ficava inalcançável. A busca é pelo destinatário (e-mail ou telefone) e
 * vai ao servidor; `total` é a contagem do filtro inteiro.
 */
export function useCampaignMessages(campaignId: string, opts: { page?: number; search?: string } = {}) {
  const page = opts.page ?? 0;
  // Escapa os curingas do ILIKE: "joao_silva" tem que achar o sublinhado, não qualquer letra.
  const termo = (opts.search ?? "").trim().replace(/[\\%_]/g, (c) => `\\${c}`);
  return useQuery({
    queryKey: [...marketingKeys.messages(campaignId), page, termo] as const,
    enabled: Boolean(campaignId),
    staleTime: 15_000,
    placeholderData: (anterior) => anterior,
    queryFn: async (): Promise<{ rows: MensagemDaCampanha[]; total: number }> => {
      // delivered_at, read_at e provider_status são de 20261211250000; opened_at e marketing_link de
      // 20261211310000. Fora do database.ts (regenerar os tipos hoje reescreve o arquivo inteiro com
      // outro gerador): a leitura vai sem tipo.
      const colunas: string =
        "id, channel, status, to_address, subject, error, sent_at, created_at, delivered_at, read_at, opened_at, provider_status, marketing_link(click_count)";
      let q = supabase
        .from("marketing_message")
        .select(colunas, { count: "exact" })
        .eq("campaign_id", campaignId);
      if (termo) q = q.ilike("to_address", `%${termo}%`);
      const { data, error, count } = await q
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(page * CAMPAIGN_MESSAGES_PAGE_SIZE, (page + 1) * CAMPAIGN_MESSAGES_PAGE_SIZE - 1);
      if (error) throw error;
      return { rows: (data ?? []) as unknown as MensagemDaCampanha[], total: count ?? 0 };
    },
  });
}

// ─── Configuração de disparo ─────────────────────────────────────────────────

export type DispatchConfig = {
  enabled: boolean;
  dailyCap: number;
  /** Teto de pessoas por execução: acima dele a execução é recusada (§ 7.5). */
  runCap: number;
  testRecipient: string;
  /** Lista fechada de quem pode receber o envio de teste. Só muda no banco. */
  testAddresses: string[];
  /** Lista fechada de telefones do WhatsApp de teste (55 + DDD + número). Só muda pela tela. */
  testPhones: string[];
  emailFrom: string;
};

export function useDispatchConfig() {
  return useQuery({
    queryKey: marketingKeys.dispatchConfig(),
    staleTime: 60_000,
    queryFn: async (): Promise<DispatchConfig> => {
      const { data, error } = await supabase
        .from("app_setting")
        .select("key, value")
        .in("key", [
          "marketing_dispatch_enabled",
          "marketing_daily_send_cap",
          "marketing_test_recipient",
          "marketing_email_from",
          "marketing_run_audience_cap",
          "marketing_test_addresses",
          "marketing_test_phones",
        ]);
      if (error) throw error;
      const map = Object.fromEntries((data ?? []).map((r) => [r.key, r.value ?? ""]));
      return {
        enabled: String(map.marketing_dispatch_enabled).toLowerCase() === "true",
        dailyCap: Number(map.marketing_daily_send_cap ?? "200") || 200,
        runCap: Number(map.marketing_run_audience_cap ?? "50") || 50,
        testRecipient: map.marketing_test_recipient ?? "",
        testAddresses: String(map.marketing_test_addresses ?? "")
          .split(/[,;\s]+/)
          .map((x) => x.trim().toLowerCase())
          .filter(Boolean),
        testPhones: String(map.marketing_test_phones ?? "")
          .split(/[,;\s]+/)
          .map((x) => x.replace(/\D/g, ""))
          .filter((x) => x.length >= 10),
        emailFrom: map.marketing_email_from ?? "",
      };
    },
  });
}

export function useSaveDispatchConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<Omit<DispatchConfig, "testAddresses">>) => {
      if (patch.enabled !== undefined) {
        // Vai para a auditoria com o motivo fixo da tela; pelo MCP o motivo é obrigatório e livre.
        await rpcAuditada("marketing_set_dispatch_enabled", {
          p_enabled: patch.enabled,
          p_reason: "Alterado pela tela do Manager",
        });
      }
      if (
        patch.dailyCap !== undefined ||
        patch.runCap !== undefined ||
        patch.testRecipient !== undefined ||
        patch.emailFrom !== undefined ||
        patch.testPhones !== undefined
      ) {
        await rpcAuditada("marketing_set_dispatch_config", {
          p_test_recipient: patch.testRecipient ?? null,
          p_daily_cap: patch.dailyCap ?? null,
          p_email_from: patch.emailFrom ?? null,
          p_run_cap: patch.runCap ?? null,
          p_test_phones: patch.testPhones !== undefined ? patch.testPhones.join(",") : null,
        });
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.dispatchConfig() }),
  });
}

// ─── Tempo real ──────────────────────────────────────────────────────────────

/**
 * Mantém o kanban em dia com o checkout sem recarregar a página.
 *
 * O gatilho do banco move o cartão quando a reserva muda de status; aqui a gente só escuta a
 * tabela e invalida a query. Recalcular o board no cliente a partir do evento seria manter uma
 * segunda cópia da regra de ordenação e do recorte por unidade, que já vivem na RPC.
 *
 * A RLS vale no canal, então só hub_admin recebe evento. Sem sessão o Realtime nem conecta, o que
 * é o caso do SSG no build.
 */
export function useLeadsRealtime(enabled = true) {
  const qc = useQueryClient();

  React.useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const canal = supabase
      .channel("marketing-leads")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "marketing_lead" },
        () => {
          // Invalida a raiz: um cartão novo mexe no kanban, na lista e na contagem da coluna.
          qc.invalidateQueries({ queryKey: marketingKeys.all });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [qc, enabled]);
}

// ─── RFM e descobertas (E3.2) ────────────────────────────────────────────────

/**
 * Painel RFM. `staleTime` alto de propósito: o score é recalculado a cada consulta e varre a base
 * inteira, então refazer a conta a cada troca de aba é caro sem mudar nada na tela.
 */
export function useRfmOverview(locationIds?: string[], windowDays?: number) {
  return useQuery({
    queryKey: marketingKeys.rfm(locationIds, windowDays),
    staleTime: 120_000,
    queryFn: async (): Promise<MarketingRfmOverview> => {
      const { data, error } = await supabase.rpc("marketing_rfm_overview", {
        ...locationArg(locationIds),
        ...(windowDays ? { p_window_days: windowDays } : {}),
      });
      if (error) throw error;
      return data as unknown as MarketingRfmOverview;
    },
  });
}

/** Quem está numa célula da matriz. Só busca quando uma célula foi realmente aberta. */
export function useRfmContacts(segment: string | null, locationIds?: string[]) {
  return useQuery({
    queryKey: marketingKeys.rfmContacts(segment ?? "", locationIds),
    enabled: Boolean(segment),
    staleTime: 120_000,
    queryFn: async (): Promise<MarketingRfmContact[]> => {
      const { data, error } = await supabase.rpc("marketing_rfm_contacts", {
        p_segment: segment as string,
        ...locationArg(locationIds),
      });
      if (error) throw error;
      return (data ?? []) as unknown as MarketingRfmContact[];
    },
  });
}

export function useDiscoveries(locationIds?: string[], windowDays?: number) {
  return useQuery({
    queryKey: marketingKeys.discoveries(locationIds, windowDays),
    staleTime: 120_000,
    queryFn: async (): Promise<MarketingDiscoveries> => {
      const { data, error } = await supabase.rpc("marketing_discoveries", {
        ...locationArg(locationIds),
        ...(windowDays ? { p_window_days: windowDays } : {}),
      });
      if (error) throw error;
      return data as unknown as MarketingDiscoveries;
    },
  });
}
