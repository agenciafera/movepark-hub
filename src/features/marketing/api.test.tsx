import { describe, expect, it } from "vitest";
import { waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import { edge, falha, renderMutation, rpc, tabela } from "@/test/msw/supabase";
import {
  useCreateLead,
  useDeleteSegment,
  useMoveLead,
  useRunCampaign,
  useSaveCampaign,
  useSaveColumnPrefs,
  useSaveDispatchConfig,
  useSaveSegment,
  useSaveStages,
  useDeleteEmailModel,
  useSaveEmailModel,
  useSendCampaignTest,
  useSyncWhatsAppTemplates,
  useSaveWhatsAppTemplate,
  useSubmitWhatsAppTemplate,
  useDuplicateWhatsAppTemplate,
  useDeleteWhatsAppTemplate,
  useUploadMarketingImage,
  useSimulateCampaign,
  useSyncContacts,
} from "./api";
import { emptyCanvas } from "./canvas.logic";
import type { SegmentGroup } from "./segmentBuilder.logic";

/**
 * Contrato de rede das mutations de marketing.
 *
 * O que o servidor decide (quem é hub_admin, quem entra no segmento, se o disparo sai) é pgTAP e
 * deno test. Aqui a pergunta é outra: o hook manda o payload certo, no endpoint certo, e deixa a
 * recusa chegar até a tela em vez de engolir.
 */

describe("useSyncContacts", () => {
  it("chama a RPC de sincronização", async () => {
    const chamada = rpc("marketing_sync_contacts", { json: { inserted: 8, updated: 0 } });
    const { result } = renderMutation(() => useSyncContacts());

    const r = await result.current.mutateAsync();

    expect(chamada.chamadas.length).toBe(1);
    expect(r).toEqual({ inserted: 8, updated: 0 });
  });

  it("propaga a recusa do servidor", async () => {
    falha("rpc", "marketing_sync_contacts", 403, "Sem permissão para sincronizar contatos.");
    const { result } = renderMutation(() => useSyncContacts());

    await expect(result.current.mutateAsync()).rejects.toThrow(/Sem permissão/);
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});

describe("useMoveLead", () => {
  it("manda lead, coluna e ordem para a RPC", async () => {
    const chamada = rpc("marketing_move_lead", { json: null });
    const { result } = renderMutation(() => useMoveLead());

    await result.current.mutateAsync({ leadId: "lead-1", stageId: "stage-2", sortOrder: 3 });

    expect(chamada.ultimoBody).toEqual({
      p_lead_id: "lead-1",
      p_stage_id: "stage-2",
      p_sort_order: 3,
    });
  });

  it("usa ordem zero quando não vem posição", async () => {
    const chamada = rpc("marketing_move_lead", { json: null });
    const { result } = renderMutation(() => useMoveLead());

    await result.current.mutateAsync({ leadId: "lead-1", stageId: "stage-2" });

    expect(chamada.ultimoBody).toMatchObject({ p_sort_order: 0 });
  });

  it("propaga lead que sumiu", async () => {
    falha("rpc", "marketing_move_lead", 404, "Lead não encontrado.");
    const { result } = renderMutation(() => useMoveLead());

    await expect(
      result.current.mutateAsync({ leadId: "sumiu", stageId: "stage-2" }),
    ).rejects.toThrow(/não encontrado/);
  });
});

describe("useCreateLead", () => {
  it("insere o lead com o contato e a unidade", async () => {
    const insert = tabela("marketing_lead", "post", { json: [{ id: "lead-9" }] });
    const { result } = renderMutation(() => useCreateLead());

    await result.current.mutateAsync({
      pipelineId: "pipe-1",
      stageId: "stage-1",
      contactId: "contact-1",
      locationId: "loc-1",
      title: "Interessado no Confins",
      valueCents: 12000,
    });

    expect(insert.ultimoBody).toMatchObject({
      pipeline_id: "pipe-1",
      stage_id: "stage-1",
      contact_id: "contact-1",
      location_id: "loc-1",
      title: "Interessado no Confins",
      value_cents: 12000,
    });
  });

  it("manda unidade nula quando o lead não tem estacionamento", async () => {
    const insert = tabela("marketing_lead", "post", { json: [{ id: "lead-9" }] });
    const { result } = renderMutation(() => useCreateLead());

    await result.current.mutateAsync({
      pipelineId: "pipe-1",
      stageId: "stage-1",
      contactId: "contact-1",
    });

    expect(insert.ultimoBody).toMatchObject({ location_id: null, value_cents: 0 });
  });
});

describe("useSaveColumnPrefs", () => {
  it("grava as colunas escolhidas no pipeline", async () => {
    const patch = tabela("marketing_pipeline", "patch", { json: [{ id: "pipe-1" }] });
    const { result } = renderMutation(() => useSaveColumnPrefs());

    await result.current.mutateAsync({
      pipelineId: "pipe-1",
      columns: ["display_name", "total_spent"],
    });

    expect(patch.ultimoBody).toEqual({ column_prefs: ["display_name", "total_spent"] });
    expect(patch.chamadas[0].url).toContain("id=eq.pipe-1");
  });
});

describe("useSaveStages", () => {
  it("atualiza coluna existente e insere a nova", async () => {
    const patch = tabela("marketing_pipeline_stage", "patch", { json: [{ id: "stage-1" }] });
    const insert = tabela("marketing_pipeline_stage", "post", { json: [{ id: "stage-2" }] });
    const { result } = renderMutation(() => useSaveStages());

    await result.current.mutateAsync({
      pipelineId: "pipe-1",
      stages: [
        { id: "stage-1", name: "Descoberta", color: "neutral", sort_order: 1 },
        { name: "Proposta", color: "violet", sort_order: 2 },
      ],
    });

    expect(patch.chamadas.length).toBe(1);
    expect(insert.chamadas.length).toBe(1);
    expect(insert.ultimoBody).toMatchObject({ pipeline_id: "pipe-1", name: "Proposta" });
  });
});

const definicao: SegmentGroup = {
  match: "all",
  rules: [{ field: "bookings_count", op: "gte", value: 2 }],
};

describe("useSaveSegment", () => {
  it("cria pela RPC, sem slug (o servidor gera)", async () => {
    const chamada = rpc("marketing_save_segment", { json: "seg-1" });
    const { result } = renderMutation(() => useSaveSegment());

    await result.current.mutateAsync({ name: "Recorrentes", definition: definicao, locationIds: ["loc-1"] });

    expect(chamada.ultimoBody).toEqual({
      p_segment_id: null,
      p_name: "Recorrentes",
      p_definition: definicao,
      p_description: null,
      p_location_ids: ["loc-1"],
    });
  });

  it("edita mandando o id", async () => {
    const chamada = rpc("marketing_save_segment", { json: "seg-1" });
    const { result } = renderMutation(() => useSaveSegment());

    await result.current.mutateAsync({ id: "seg-1", name: "Recorrentes", definition: definicao, locationIds: [] });

    expect((chamada.ultimoBody as { p_segment_id: string }).p_segment_id).toBe("seg-1");
  });

  it("mostra a recusa do servidor", async () => {
    falha("rpc", "marketing_save_segment", 400, "Segmento do modelo RFM não muda. Crie um novo a partir dele.");
    const { result } = renderMutation(() => useSaveSegment());

    await expect(
      result.current.mutateAsync({ id: "seg-1", name: "x", definition: definicao, locationIds: [] }),
    ).rejects.toThrow(/modelo RFM não muda/);
  });
});

describe("useDeleteSegment", () => {
  it("apaga pela RPC, que faz soft delete e grava a auditoria", async () => {
    const chamada = rpc("marketing_delete_segment", { status: 204 });
    const { result } = renderMutation(() => useDeleteSegment());

    await result.current.mutateAsync("seg-1");

    expect(chamada.ultimoBody).toEqual({ p_segment_id: "seg-1" });
  });
});

describe("useSaveCampaign", () => {
  it("cria pela RPC e devolve o id", async () => {
    const chamada = rpc("marketing_save_campaign", { json: "camp-1" });
    const { result } = renderMutation(() => useSaveCampaign());

    const id = await result.current.mutateAsync({ name: "Reativação", canvas: emptyCanvas() });

    expect(id).toBe("camp-1");
    expect(chamada.ultimoBody).toMatchObject({ p_campaign_id: null, p_name: "Reativação" });
  });

  it("não manda canvas quando a chamada não mexe no fluxo", async () => {
    // Canvas nulo na RPC preserva o fluxo já salvo.
    const chamada = rpc("marketing_save_campaign", { json: "camp-1" });
    const { result } = renderMutation(() => useSaveCampaign());

    await result.current.mutateAsync({ id: "camp-1", name: "Reativação" });

    expect((chamada.ultimoBody as { p_canvas: unknown }).p_canvas).toBeNull();
  });

  it("troca o status pela RPC própria", async () => {
    rpc("marketing_save_campaign", { json: "camp-1" });
    const status = rpc("marketing_set_campaign_status", { status: 204 });
    const { result } = renderMutation(() => useSaveCampaign());

    await result.current.mutateAsync({ id: "camp-1", name: "Reativação", status: "paused" });

    expect(status.ultimoBody).toEqual({ p_campaign_id: "camp-1", p_status: "paused" });
  });
});

describe("useSimulateCampaign", () => {
  it("pede o teste de mesa à Edge, sem executar", async () => {
    const chamada = edge("marketing-run", {
      json: { campanha: { nome: "Abandono" }, escopo: {}, publico: {}, custo: {}, bloqueios: [], pode_executar: true },
    });
    const { result } = renderMutation(() => useSimulateCampaign());

    const r = await result.current.mutateAsync("camp-1");

    expect(chamada.ultimoBody).toEqual({ campaignId: "camp-1", acao: "simular" });
    expect(r.pode_executar).toBe(true);
  });

  it("mostra o motivo da trava que a Edge devolveu", async () => {
    falha("edge", "marketing-run", 400, "A campanha não tem estacionamento.");
    const { result } = renderMutation(() => useSimulateCampaign());

    await expect(result.current.mutateAsync("camp-1")).rejects.toThrow("A campanha não tem estacionamento.");
  });
});

describe("useSendCampaignTest", () => {
  it("manda o endereço escolhido junto com a ação testar", async () => {
    const chamada = edge("marketing-run", {
      json: { para: "kallef@orbitaldev.com.br", enviados: [{ node_id: "e1", assunto: "Oi" }], falhas: [] },
    });
    const { result } = renderMutation(() => useSendCampaignTest());

    const r = await result.current.mutateAsync({ campaignId: "camp-1", para: "kallef@orbitaldev.com.br" });

    expect(chamada.ultimoBody).toEqual({
      campaignId: "camp-1",
      acao: "testar",
      para: "kallef@orbitaldev.com.br",
      telefone: null,
      canal: "todos",
    });
    expect(r.enviados).toHaveLength(1);
  });

  it("manda o telefone e o canal do WhatsApp de teste", async () => {
    const chamada = edge("marketing-run", {
      json: { para: "", enviados: [], falhas: [], whatsapp: { para: "final 7182", enviados: [], falhas: [] } },
    });
    const { result } = renderMutation(() => useSendCampaignTest());
    await result.current.mutateAsync({ campaignId: "camp-1", telefone: "5541999997182", canal: "whatsapp" });
    expect(chamada.ultimoBody).toEqual({
      campaignId: "camp-1",
      acao: "testar",
      para: null,
      telefone: "5541999997182",
      canal: "whatsapp",
    });
  });
});

describe("useSyncWhatsAppTemplates", () => {
  it("pede o catálogo com sincronizar e devolve o resumo", async () => {
    const chamada = edge("marketing-run", {
      json: { templates: [], sincronizacao: { total: 20, novos: [], mudaram: [], sumiram: [] } },
    });
    const { result } = renderMutation(() => useSyncWhatsAppTemplates());
    const r = await result.current.mutateAsync();
    expect(chamada.ultimoBody).toEqual({ acao: "whatsapp_templates", sincronizar: true });
    expect(r.sincronizacao.total).toBe(20);
  });

  it("deixa a recusa da Meta chegar à tela", async () => {
    edge("marketing-run", { status: 500, json: { error: "A Meta recusou: token inválido" } });
    const { result } = renderMutation(() => useSyncWhatsAppTemplates());
    await expect(result.current.mutateAsync()).rejects.toThrow("A Meta recusou: token inválido");
  });
});

describe("useRunCampaign", () => {
  it("chama a Edge com o id da campanha", async () => {
    const chamada = edge("marketing-run", {
      json: {
        enrolled: 5,
        processed: 5,
        sent: 0,
        skipped: 5,
        suppressed: 0,
        failed: 0,
        completed: 0,
        dispatchEnabled: false,
        testRecipient: null,
        capRemaining: 200,
      },
    });
    const { result } = renderMutation(() => useRunCampaign());

    const r = await result.current.mutateAsync("camp-1");

    expect(chamada.ultimoBody).toEqual({ campaignId: "camp-1" });
    expect(r.dispatchEnabled).toBe(false);
    expect(r.skipped).toBe(5);
  });

  it("trata erro devolvido no corpo com status 200", async () => {
    // A Edge responde `{error}` com 200 em recusa de negócio; sem esta checagem o hook
    // marcaria sucesso e a tela diria que a campanha rodou.
    edge("marketing-run", { json: { error: "canvas vazio: monte o fluxo antes de executar" } });
    const { result } = renderMutation(() => useRunCampaign());

    await expect(result.current.mutateAsync("camp-1")).rejects.toThrow(/canvas vazio/);
  });
});

describe("useSaveDispatchConfig", () => {
  it("ligar a chave geral vai pela RPC com motivo da tela", async () => {
    const chamada = rpc("marketing_set_dispatch_enabled", { json: { changed: true, enabled: true } });
    const { result } = renderMutation(() => useSaveDispatchConfig());

    await result.current.mutateAsync({ enabled: true });

    expect(chamada.ultimoBody).toEqual({ p_enabled: true, p_reason: "Alterado pela tela do Manager" });
  });

  it("desligar manda false, não vazio", async () => {
    // Regressão: `if (patch.enabled)` deixaria o desligamento passar batido, e a chave geral
    // ficaria ligada achando que tinha sido desligada.
    const chamada = rpc("marketing_set_dispatch_enabled", { json: { changed: true, enabled: false } });
    const { result } = renderMutation(() => useSaveDispatchConfig());

    await result.current.mutateAsync({ enabled: false });

    expect((chamada.ultimoBody as { p_enabled: boolean }).p_enabled).toBe(false);
  });

  it("teto e destinatário vão numa chamada só", async () => {
    const chamada = rpc("marketing_set_dispatch_config", { json: {} });
    const { result } = renderMutation(() => useSaveDispatchConfig());

    await result.current.mutateAsync({ dailyCap: 500, testRecipient: "qa@movepark.co" });

    expect(chamada.chamadas.length).toBe(1);
    expect(chamada.ultimoBody).toEqual({
      p_test_recipient: "qa@movepark.co",
      p_daily_cap: 500,
      p_email_from: null,
      p_run_cap: null,
      p_test_phones: null,
    });
  });

  it("teto por execução vai como p_run_cap", async () => {
    const chamada = rpc("marketing_set_dispatch_config", { json: {} });
    const { result } = renderMutation(() => useSaveDispatchConfig());

    await result.current.mutateAsync({ runCap: 30 });

    expect(chamada.ultimoBody).toEqual({
      p_test_recipient: null,
      p_daily_cap: null,
      p_email_from: null,
      p_run_cap: 30,
      p_test_phones: null,
    });
  });

  it("telefones de teste vão como p_test_phones, separados por vírgula", async () => {
    const chamada = rpc("marketing_set_dispatch_config", { json: {} });
    const { result } = renderMutation(() => useSaveDispatchConfig());
    await result.current.mutateAsync({ testPhones: ["5541999997182", "5511988887777"] });
    expect(chamada.ultimoBody).toMatchObject({ p_test_phones: "5541999997182,5511988887777" });
  });
});

describe("modelos de e-mail", () => {
  it("salva pelo RPC auditado", async () => {
    const chamada = rpc("marketing_save_email_model", { json: "m-1" });
    const { result } = renderMutation(() => useSaveEmailModel());
    const id = await result.current.mutateAsync({
      name: "Abandono",
      subject: "Oi",
      preheader: null,
      blocks: [{ type: "divisor" }],
    });
    expect(id).toBe("m-1");
    expect(chamada.ultimoBody).toEqual({
      p_model_id: null,
      p_name: "Abandono",
      p_description: null,
      p_subject: "Oi",
      p_preheader: null,
      p_blocks: [{ type: "divisor" }],
    });
  });

  it("apaga pelo RPC auditado", async () => {
    const chamada = rpc("marketing_delete_email_model", { status: 204 });
    const { result } = renderMutation(() => useDeleteEmailModel());
    await result.current.mutateAsync("m-1");
    expect(chamada.ultimoBody).toEqual({ p_model_id: "m-1" });
  });
});

describe("useUploadMarketingImage", () => {
  it("pede a URL assinada à Edge, sobe o arquivo e devolve a URL pública", async () => {
    const pedido = edge("marketing-run", {
      json: {
        path: "campanhas/a.jpg",
        token: "t",
        url: "https://x.supabase.co/storage/v1/object/public/marketing-media/campanhas/a.jpg",
      },
    });
    let subiu = false;
    server.use(
      http.put("*/storage/v1/object/upload/sign/marketing-media/*", () => {
        subiu = true;
        return HttpResponse.json({ Key: "marketing-media/campanhas/a.jpg" });
      }),
    );
    const { result } = renderMutation(() => useUploadMarketingImage());
    const url = await result.current.mutateAsync(new File(["x"], "a.jpg", { type: "image/jpeg" }));
    expect(pedido.ultimoBody).toEqual({ acao: "upload", tipo: "image/jpeg" });
    expect(subiu).toBe(true);
    expect(url).toContain("marketing-media/campanhas/a.jpg");
  });

  it("recusa formato que o e-mail não abre", async () => {
    const { result } = renderMutation(() => useUploadMarketingImage());
    await expect(
      result.current.mutateAsync(new File(["x"], "a.webp", { type: "image/webp" })),
    ).rejects.toThrow("A imagem precisa ser JPG ou PNG.");
  });
});

describe("gestão de templates do WhatsApp", () => {
  it("salvar manda o rascunho com o formulário", async () => {
    const chamada = edge("marketing-run", { json: { id: "t-1", nome: "x", idioma: "pt_BR", problemas: [] } });
    const { result } = renderMutation(() => useSaveWhatsAppTemplate());
    const modelo = {
      nome: "x",
      idioma: "pt_BR",
      categoria: "marketing" as const,
      cabecalho: null,
      corpo: "Oi {{nome}}, tudo certo?",
      rodape: null,
      botoes: [],
      exemplos: { nome: "Ana" },
    };
    await result.current.mutateAsync({ modelo });
    expect(chamada.ultimoBody).toEqual({ acao: "whatsapp_salvar", id: null, modelo });
  });

  it("enviar, duplicar e apagar vão com o nome e o idioma", async () => {
    const enviar = edge("marketing-run", { json: { status_rotulo: "em análise", categoria: "marketing", aviso: "" } });
    const e = renderMutation(() => useSubmitWhatsAppTemplate());
    await e.result.current.mutateAsync({ nome: "x", idioma: "pt_BR" });
    expect(enviar.ultimoBody).toEqual({ acao: "whatsapp_enviar", nome: "x", idioma: "pt_BR" });

    const dup = edge("marketing-run", { json: { id: "t-2", nome: "x_v2" } });
    const d = renderMutation(() => useDuplicateWhatsAppTemplate());
    await d.result.current.mutateAsync({ nome: "x" });
    expect(dup.ultimoBody).toEqual({ acao: "whatsapp_duplicar", nome: "x", idioma: null, novo_nome: null });

    const ap = edge("marketing-run", { json: { apagado: "x", aviso: "" } });
    const a = renderMutation(() => useDeleteWhatsAppTemplate());
    await a.result.current.mutateAsync({ nome: "x", idioma: "pt_BR" });
    expect(ap.ultimoBody).toEqual({ acao: "whatsapp_apagar", nome: "x", idioma: "pt_BR" });
  });

  it("deixa a recusa chegar à tela (template usado por campanha)", async () => {
    edge("marketing-run", { status: 409, json: { error: "O template x está em Abandono. Troque o template nessas campanhas antes de apagar." } });
    const { result } = renderMutation(() => useDeleteWhatsAppTemplate());
    await expect(result.current.mutateAsync({ nome: "x" })).rejects.toThrow("Troque o template nessas campanhas");
  });
});
