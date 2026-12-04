// MCP de marketing: definição das tools (nome, descrição, schema e escopo).
//
// Registro único: o MCP do Manager espalha este array no MANAGER_TOOLS, e o assistente da tela de
// Automação vai consumi-lo por adaptador (como o chat do site faz com _shared/assistant-tools.ts).
// Os handlers ficam em handlers.ts. Spec: docs/specs/marketing-mcp.md § 5.
//
// Atenção ao guarda do CI (scripts/check-openapi-drift.mjs): ele colhe os nomes das tools pelo campo
// de nome escrito como string literal. Nenhum outro campo deste arquivo pode usar essa forma.

export type MarketingScope = "marketing:read" | "marketing:write" | "marketing:dispatch" | "marketing:optout";

export type MarketingToolDef = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  scope: MarketingScope;
};

function obj(properties: Record<string, unknown>, required: string[] = []): Record<string, unknown> {
  return { type: "object", properties, required, additionalProperties: false };
}
const S = { type: "string" };
const UUID = { type: "string", description: "uuid" };
const INT = { type: "integer" };
const BOOL = { type: "boolean" };
const LOCS = {
  type: "array",
  items: { type: "string" },
  description: "Ids de unidade (location). Vazio ou ausente = todas. Veja marketing_list_locations.",
};
const DEFINICAO = {
  type: "object",
  description:
    'Árvore do segmento: {"match":"all"|"any","rules":[{"field","op","value"} ou outro grupo]}. Campos e operadores em marketing_list_segment_fields.',
};
const BLOCOS = {
  type: "array",
  items: { type: "object" },
  description:
    'Blocos do e-mail, em ordem. Tipos: titulo {texto}; texto {texto, aceita **negrito**, *itálico* e [rótulo](https://...)}; botao {rotulo, link https, estilo "cheio" ou "contorno"}; imagem {url https do movepark.co ou do Storage, JPG ou PNG, alt, link?}; cupom {codigo de cupom ativo, descricao?}; estacionamento {location_id? de uma unidade da campanha}; divisor {}. Marcações: {{nome}}, {{reservas}}, {{ticket_medio}}, {{total_gasto}}, {{dias_sem_comprar}}, {{carro}}. Nunca HTML.',
};
const FLUXO = {
  type: "object",
  description:
    'Fluxo da campanha: {"nodes":[{"id","type","data"}],"edges":[{"from","to","branch"?}]}. type: trigger (data.modo: "continua" pega quem entrar no segmento enquanto a campanha estiver ligada e roda sozinha a cada 15 minutos das 8h às 21h com a chave geral ligada; "unica", o padrão, pega quem está no segmento agora e fecha), email (data.subject, data.preheader e data.blocks, no formato de marketing_preview_email; data.body com HTML é o formato antigo, não use), whatsapp (data.template com o nome de um template aprovado de marketing_list_whatsapp_templates, data.header_params, data.params do corpo e data.button_params por índice do botão, um valor por variável, com marcações como {{nome}}, {{estacionamento}} e {{link_estacionamento}}), wait (data.hours), condition (data.field, data.op, data.value; arestas com branch "yes"/"no"), exit.',
};

export const MARKETING_TOOLS: MarketingToolDef[] = [
  // ── Leitura ────────────────────────────────────────────────────────────────
  {
    name: "marketing_list_locations",
    scope: "marketing:read",
    description: "Unidades (estacionamentos) com id, nome, empresa e destino. Use os ids para recortar análises, segmentos e campanhas.",
    inputSchema: obj({}),
  },
  {
    name: "marketing_get_rfm",
    scope: "marketing:read",
    description: "Matriz RFM da base de clientes do Hub: células, totais, segmentos e oportunidades. Não inclui cliente do white-label.",
    inputSchema: obj({ location_ids: LOCS, window_days: { ...INT, description: "Janela em dias. Padrão: a configurada (365)." } }),
  },
  {
    name: "marketing_get_funnel",
    scope: "marketing:read",
    description: "Funil de conversão do período: reservas criadas, pagas, check-in e concluídas, com perdas (expiradas, canceladas) e cliques de saída para o site do parceiro.",
    inputSchema: obj(
      { from: { type: "string", format: "date-time" }, to: { type: "string", format: "date-time" }, location_ids: LOCS },
      ["from", "to"],
    ),
  },
  {
    name: "marketing_get_discoveries",
    scope: "marketing:read",
    description: "Descobertas da base (mudanças de comportamento), cada uma com estado achado, estavel ou sem_dados.",
    inputSchema: obj({ location_ids: LOCS, window_days: INT }),
  },
  {
    name: "marketing_get_profiles",
    scope: "marketing:read",
    description: "Matriz de perfis de cliente por estacionamento (coortes).",
    inputSchema: obj({ location_ids: LOCS }),
  },
  {
    name: "marketing_list_segment_fields",
    scope: "marketing:read",
    description: "Catálogo de campos para montar segmento: chave, tipo, rótulo, opções e os operadores que cada tipo aceita. Leia antes de montar ou editar um segmento.",
    inputSchema: obj({}),
  },
  {
    name: "marketing_preview_segment",
    scope: "marketing:read",
    description: "Valida uma definição de segmento e, se estiver certa, conta quem casa, quem dá para alcançar por e-mail e por WhatsApp, e devolve uma amostra.",
    inputSchema: obj({ definition: DEFINICAO, location_ids: LOCS, limit: INT }, ["definition"]),
  },
  {
    name: "marketing_list_segments",
    scope: "marketing:read",
    description: "Segmentos salvos, automáticos (RFM) e manuais, com quantos casam e quantos dá para alcançar.",
    inputSchema: obj({ location_ids: LOCS }),
  },
  {
    name: "marketing_list_contacts",
    scope: "marketing:read",
    description: "Contatos com nome, e-mail, telefone e comportamento, a partir de um segmento salvo, de uma definição ou de um segmento RFM.",
    inputSchema: obj({
      segment_id: UUID,
      definition: DEFINICAO,
      rfm_segment: { type: "string", description: "Ex.: campeoes, em_risco, perdidos_vip. Veja marketing_list_segment_fields." },
      location_ids: LOCS,
      limit: INT,
    }),
  },
  {
    name: "marketing_get_contact",
    scope: "marketing:read",
    description: "Um contato pelo e-mail, telefone ou contact_key: documento completo, RFM, reservas, cartões de lead e mensagens recebidas.",
    inputSchema: obj({ email: S, phone: S, contact_key: S }),
  },
  {
    name: "marketing_list_campaigns",
    scope: "marketing:read",
    description: "Campanhas com status, público, teto e estatística da última execução.",
    inputSchema: obj({}),
  },
  {
    name: "marketing_get_campaign",
    scope: "marketing:read",
    description: "Uma campanha: fluxo, segmento, estacionamento (empresa e unidades), matrículas por status, problemas que impedem executar, as últimas mensagens e o gasto até agora (mensagens enviadas, custo em reais e média por mensagem).",
    inputSchema: obj({ campaign_id: UUID }, ["campaign_id"]),
  },
  {
    name: "marketing_list_email_models",
    scope: "marketing:read",
    description: "Modelos de e-mail de campanha salvos, com nome, descrição, assunto, pré-texto e blocos. Comece por um modelo e adapte à campanha.",
    inputSchema: obj({}),
  },
  {
    name: "marketing_preview_email",
    scope: "marketing:read",
    description:
      "Monta o e-mail pronto, como o cliente vê, a partir de blocos (subject, preheader, blocks) ou de um nó de uma campanha (campaign_id + node_id), com uma pessoa real do estacionamento da campanha. Devolve os problemas dos blocos. A tela desenha a prévia: mostre antes de salvar o e-mail.",
    inputSchema: obj({ campaign_id: UUID, node_id: S, subject: S, preheader: S, blocks: BLOCOS }),
  },
  {
    name: "marketing_get_costs",
    scope: "marketing:read",
    description:
      "Gasto com envio de campanha: no mês (desde o dia 1, horário de Brasília) e desde o começo, com mensagens enviadas, média por campanha e por mensagem, e a base de preço usada (e-mail, WhatsApp, dólar e data da cotação). O gasto de uma campanha só sai em marketing_get_campaign.",
    inputSchema: obj({}),
  },
  {
    name: "marketing_list_whatsapp_templates",
    scope: "marketing:read",
    description:
      "Templates do WhatsApp da conta da Meta, do catálogo do Hub: status (só aprovado sai), categoria em que a Meta classificou (é ela que define o custo: marketing cerca de R$ 0,35, utilidade e autenticação cerca de R$ 0,04), categoria anterior quando a Meta reclassificou, variáveis (onde ficam e o exemplo), a mensagem de exemplo e o custo por mensagem. No passo de WhatsApp da campanha, use template (nome), header_params, params (corpo) e button_params com as marcações ({{nome}}, {{estacionamento}}, {{unidade}}, {{link_estacionamento}}).",
    inputSchema: obj({
      status: { ...S, description: "Filtra pelo status da Meta, como APPROVED ou PENDING. Ausente = todos." },
    }),
  },
  {
    name: "marketing_get_whatsapp_template",
    scope: "marketing:read",
    description:
      "Um template do WhatsApp: status, categoria da Meta e a pedida, variáveis, mensagem de exemplo, custo, se dá para editar (só rascunho), o formulário do rascunho, a história (criado, enviado, mudanças de status e de categoria) e as campanhas que usam.",
    inputSchema: obj({ name: S, language: { ...S, description: "Ausente = pt_BR." } }, ["name"]),
  },
  {
    name: "marketing_get_whatsapp_health",
    scope: "marketing:read",
    description:
      "Saúde do número do WhatsApp na Meta (qualidade verde, amarela ou vermelha, nome aprovado, vazão) e quantos templates há por status.",
    inputSchema: obj({}),
  },
  {
    name: "marketing_save_whatsapp_template",
    scope: "marketing:write",
    description:
      "Cria (sem template_id) ou edita um RASCUNHO de template do WhatsApp no Hub. Não manda para a Meta: use marketing_submit_whatsapp_template depois de mostrar ao admin. Variável sempre com nome igual a uma marcação da campanha: {{nome}}, {{estacionamento}}, {{unidade}}, {{link_estacionamento}}; cada uma com exemplo. Categoria honesta: oferta, cupom e convite para comprar são marketing; aviso sobre a reserva que a pessoa começou ou fez é utilidade (a Meta reclassifica o que não for). Em marketing, inclua o botão de resposta \"Parar de receber\". Devolve os problemas que impedem o envio. Template já enviado não muda: duplique.",
    inputSchema: obj(
      {
        template_id: { ...UUID, description: "Do rascunho a editar. Ausente = novo." },
        name: { ...S, description: "Minúsculas, números e _, como movepark_abandono_v1. Não pode repetir." },
        language: { ...S, description: "Ausente = pt_BR." },
        category: { type: "string", enum: ["marketing", "utilidade"] },
        header: { ...S, description: "Cabeçalho de texto, até 60 caracteres e uma variável. Opcional." },
        body: { ...S, description: "Corpo, até 1.024 caracteres. Não começa nem termina com variável." },
        footer: { ...S, description: "Rodapé, até 60 caracteres, sem variável. Opcional." },
        buttons: {
          type: "array",
          description:
            'Até 10. {"type":"quick_reply","text"} | {"type":"url","text","url":"https://...","example"?} (variável só {{1}} no fim da URL, com example) | {"type":"phone","text","phone":"+55..."}. Texto até 25 caracteres.',
          items: { type: "object" },
        },
        examples: { type: "object", description: 'Exemplo de cada variável, como {"nome":"Ana","estacionamento":"Pare Seguro"}.' },
      },
      ["name", "category", "body", "examples"],
    ),
  },
  {
    name: "marketing_submit_whatsapp_template",
    scope: "marketing:write",
    description:
      "Manda o rascunho para a Meta aprovar. A Meta responde em minutos ou até 24 horas, e pode classificar numa categoria diferente da pedida (o retorno diz qual ficou, e o custo segue ela). O catálogo atualiza sozinho a cada 15 minutos; a campanha que usa o template só executa depois de aprovado.",
    inputSchema: obj({ name: S, language: { ...S, description: "Ausente = pt_BR." } }, ["name"]),
  },
  {
    name: "marketing_duplicate_whatsapp_template",
    scope: "marketing:write",
    description:
      "Cria um rascunho novo a partir de um template do catálogo (de qualquer status), com nome _v2 se não vier outro. É o jeito de mudar template já enviado ou recusado. Template antigo com {{1}} ganha nomes de marcação ({{nome}}, {{estacionamento}}, {{link_estacionamento}}).",
    inputSchema: obj(
      { name: S, language: { ...S, description: "Ausente = pt_BR." }, new_name: { ...S, description: "Ausente = <nome>_v2." } },
      ["name"],
    ),
  },
  {
    name: "marketing_delete_whatsapp_template",
    scope: "marketing:write",
    description:
      "Apaga um template. Rascunho sai só do Hub; enviado sai também da conta da Meta, que não deixa reusar o nome por 30 dias. Recusa se alguma campanha não encerrada usa o template.",
    inputSchema: obj({ name: S, language: { ...S, description: "Ausente = pt_BR." } }, ["name"]),
  },
  {
    name: "marketing_whatsapp_opt_out",
    scope: "marketing:optout",
    description:
      "Registra que o cliente pediu, nesta conversa do WhatsApp, para parar de receber mensagens: o telefone fica fora de toda campanha de WhatsApp, inclusive se virar contato depois. Use só com o telefone da própria conversa.",
    inputSchema: obj({ phone: { ...S, description: "Telefone da conversa, com DDD." } }, ["phone"]),
  },
  {
    name: "marketing_sync_whatsapp_templates",
    scope: "marketing:write",
    description:
      "Lê a conta da Meta e atualiza o catálogo de templates do WhatsApp agora (a rotina já faz isso a cada 15 minutos). Devolve quantos há, os novos, os que mudaram de status ou de categoria e os que sumiram.",
    inputSchema: obj({}),
  },
  {
    name: "marketing_simulate_campaign",
    scope: "marketing:read",
    description:
      "Teste de mesa da campanha, sem gravar nem enviar nada. Mostra o estacionamento (empresa e unidades), quantas pessoas entram nesta execução e o teto por execução, quem recebe o quê por canal, quem fica de fora e por quê (sem consentimento, supressão, sem endereço, teto do dia), um exemplo da mensagem montada, o custo previsto em reais (nesta execução e até o fim do fluxo), o gasto até agora e o que bloqueia a execução. Rode SEMPRE antes de propor executar uma campanha e mostre o resultado ao admin.",
    inputSchema: obj({ campaign_id: UUID }, ["campaign_id"]),
  },
  {
    name: "marketing_render_message",
    scope: "marketing:read",
    description: "Monta o e-mail ou WhatsApp de um nó da campanha para um contato, com as marcações preenchidas, sem enviar nada.",
    inputSchema: obj({ campaign_id: UUID, node_id: S, contact_key: S }, ["campaign_id", "node_id"]),
  },
  {
    name: "marketing_list_leads",
    scope: "marketing:read",
    description: "Cartões do quadro de leads do consumidor, com etapa, reserva e comportamento. Filtra por etapa (stage_key), unidade e busca.",
    inputSchema: obj({
      stage_key: { type: "string", description: "descoberta, interesse, reserva_iniciada, cliente ou perdido" },
      location_ids: LOCS,
      search: S,
    }),
  },
  {
    name: "marketing_list_coupons",
    scope: "marketing:read",
    description: "Cupons da Movepark (de plataforma), com regras e uso.",
    inputSchema: obj({}),
  },
  {
    name: "marketing_get_dispatch_config",
    scope: "marketing:read",
    description: "Configuração do disparo: chave geral, teto diário, teto de pessoas por execução, enviados hoje, destinatário de ensaio, endereços que podem receber o envio de teste, remetente e base de custo (preço por canal, dólar e data da cotação).",
    inputSchema: obj({}),
  },
  {
    name: "marketing_get_opportunities",
    scope: "marketing:read",
    description:
      "Oportunidades de hoje. Para cada jogada do manual (abandono recente, segunda compra, troca para a Flex antes da viagem, feriado com janela de envio abrindo, pedido de indicação), devolve quantas pessoas cabem agora, quantas dá para alcançar por e-mail, o ticket médio, o porquê, o segmento pronto e a frase do pedido. Comece por aqui quando perguntarem por onde começar ou o que fazer hoje.",
    inputSchema: obj({ location_ids: LOCS }),
  },
  {
    name: "marketing_get_breakdown",
    scope: "marketing:read",
    description:
      "Divide a base de compradores, ou um segmento, por uma dimensão: aeroporto, tarifa, canal, origem_trafego, pagamento, faixa_ticket ou dia_semana_entrada. Devolve pessoas e percentual por valor.",
    inputSchema: obj(
      {
        dimension: {
          type: "string",
          enum: ["aeroporto", "tarifa", "canal", "origem_trafego", "pagamento", "faixa_ticket", "dia_semana_entrada"],
        },
        definition: DEFINICAO,
        location_ids: LOCS,
      },
      ["dimension"],
    ),
  },
  {
    name: "marketing_get_trend",
    scope: "marketing:read",
    description:
      "Compras, abandonos (checkout vencido) e receita por dia ou por semana, no fuso de Brasília, até 20 períodos. Padrão: as últimas 12 semanas.",
    inputSchema: obj({
      granularity: { type: "string", enum: ["dia", "semana"] },
      from: { type: "string", format: "date-time" },
      to: { type: "string", format: "date-time" },
      location_ids: LOCS,
    }),
  },
  {
    name: "marketing_get_calendar",
    scope: "marketing:read",
    description:
      "Feriados nacionais e férias escolares dos próximos dias (padrão 90), cada um com a janela de envio (de 7 a 3 dias antes) e em quantos dias ela abre.",
    inputSchema: obj({ days: INT }),
  },
  {
    name: "marketing_measure_campaign",
    scope: "marketing:read",
    description:
      "Resultado de uma campanha, igual à aba Resultado da tela. Engajamento (pessoas alcançadas, enviadas, entregues, abertas, clicaram, cliques, falharam, pendentes; no total e por canal; abertura de e-mail é estimativa, no WhatsApp é a lida) e reservas pagas pelo último toque: reserva paga da mesma empresa até window_days dias depois da mensagem (padrão 7, até 90), contando só a última campanha que tocou a pessoa. Traz receita, conversão (só janelas fechadas), clicaram e reservaram, receita com sinal (clicou ou usou o cupom da campanha), custo, desconto do cupom e saldo. Sem grupo de controle: é correlação, não prova.",
    inputSchema: obj({ campaign_id: UUID, window_days: INT }, ["campaign_id"]),
  },
  // ── Gravação ───────────────────────────────────────────────────────────────
  {
    name: "marketing_save_segment",
    scope: "marketing:write",
    description: "Cria (sem segment_id) ou edita um segmento. A definição é validada no servidor; segmento automático do RFM não muda.",
    inputSchema: obj(
      { segment_id: UUID, name: S, definition: DEFINICAO, description: S, location_ids: LOCS },
      ["name", "definition"],
    ),
  },
  {
    name: "marketing_delete_segment",
    scope: "marketing:write",
    description: "Exclui um segmento (soft delete). Recusa segmento automático e segmento de campanha em andamento.",
    inputSchema: obj({ segment_id: UUID }, ["segment_id"]),
  },
  {
    name: "marketing_save_campaign",
    scope: "marketing:write",
    description: "Cria (sem campaign_id) ou edita uma campanha. Nasce rascunho. Devolve os problemas que ainda impedem executar. Uma campanha fala com clientes de UMA empresa só: location_ids precisa ter as unidades de uma única empresa. Sem unidade ela não executa, e unidades de empresas diferentes são recusadas.",
    inputSchema: obj(
      {
        campaign_id: UUID,
        name: S,
        segment_id: UUID,
        location_ids: {
          type: "array",
          items: { type: "string" },
          description:
            "Unidades da campanha, todas da mesma empresa (veja marketing_list_locations). Obrigatório para executar: é o que impede misturar clientes de estacionamentos diferentes.",
        },
        canvas: FLUXO,
        send_cap: { ...INT, description: "Teto de público, de 1 a 10000. Padrão 100." },
      },
      ["name"],
    ),
  },
  {
    name: "marketing_set_campaign_status",
    scope: "marketing:write",
    description: "Pausa, volta a rascunho ou arquiva uma campanha. running e done são do motor.",
    inputSchema: obj(
      { campaign_id: UUID, status: { type: "string", enum: ["draft", "paused", "archived"] } },
      ["campaign_id", "status"],
    ),
  },
  {
    name: "marketing_move_lead",
    scope: "marketing:write",
    description: "Move um cartão de lead para outra etapa (stage_key). O cartão deixa de seguir o checkout sozinho, como quando se arrasta na tela.",
    inputSchema: obj({ lead_id: UUID, stage_key: S }, ["lead_id", "stage_key"]),
  },
  {
    name: "marketing_save_coupon",
    scope: "marketing:write",
    description: "Cria (sem coupon_id) ou edita um cupom da Movepark. O desconto sai da comissão da Movepark. Percentual exige max_discount_amount; audience winback exige audience_inactive_days.",
    inputSchema: obj({
      coupon_id: UUID,
      code: S,
      title: S,
      description: S,
      terms: S,
      discount_type: { type: "string", enum: ["percent", "fixed"] },
      discount_value: { type: "number" },
      max_discount_amount: { type: "number" },
      audience: {
        type: "string",
        enum: ["code_only", "public", "first_purchase", "second_purchase", "winback"],
        description: "Quem pode usar. Padrão code_only (só quem tem o código).",
      },
      audience_inactive_days: INT,
      valid_from: { type: "string", format: "date-time" },
      valid_until: { type: "string", format: "date-time" },
      max_uses: INT,
      per_user_limit: INT,
      min_amount: { type: "number" },
      min_days: INT,
      is_active: BOOL,
      is_advertised: BOOL,
      sort_order: INT,
    }),
  },
  {
    name: "marketing_set_coupon_active",
    scope: "marketing:write",
    description: "Pausa (active=false) ou reativa um cupom da Movepark.",
    inputSchema: obj({ coupon_id: UUID, active: BOOL }, ["coupon_id", "active"]),
  },
  {
    name: "marketing_set_dispatch_config",
    scope: "marketing:write",
    description: "Troca o destinatário de ensaio (todo e-mail vai para ele em vez do cliente; vazio desliga) e o teto diário de envios. O remetente e o teto de pessoas por execução não mudam por aqui: só pela tela do Manager.",
    inputSchema: obj({ test_recipient: S, daily_cap: INT }),
  },
  {
    name: "marketing_save_email_model",
    scope: "marketing:write",
    description: "Cria (sem model_id) ou edita um modelo de e-mail reutilizável. Recusa bloco inválido e devolve os problemas.",
    inputSchema: obj(
      { model_id: UUID, name: S, description: S, subject: S, preheader: S, blocks: BLOCOS },
      ["name", "subject", "blocks"],
    ),
  },
  {
    name: "marketing_delete_email_model",
    scope: "marketing:write",
    description: "Apaga um modelo de e-mail (o registro fica, marcado como apagado, com auditoria). Campanha que já usou o modelo não muda: ela tem a própria cópia dos blocos.",
    inputSchema: obj({ model_id: UUID }, ["model_id"]),
  },
  {
    name: "marketing_sync_contacts",
    scope: "marketing:write",
    description: "Atualiza a base de contatos de marketing a partir das reservas: cria quem ainda não está nela e atualiza nome, e-mail e telefone. Devolve quantos entraram e quantos mudaram. É o mesmo botão de sincronizar da tela.",
    inputSchema: obj({}),
  },
  {
    name: "marketing_create_lead",
    scope: "marketing:write",
    description: "Põe um contato no quadro de leads do consumidor, na etapa pedida (stage_key: descoberta, interesse, reserva_iniciada, cliente ou perdido; padrão descoberta). O contato precisa existir na base (veja marketing_get_contact ou rode marketing_sync_contacts).",
    inputSchema: obj(
      {
        email: S,
        phone: S,
        contact_key: S,
        stage_key: S,
        location_id: UUID,
        title: S,
        value_cents: { ...INT, description: "Valor estimado do lead, em centavos." },
      },
    ),
  },
  {
    name: "marketing_save_lead_stages",
    scope: "marketing:write",
    description: "Edita as etapas do quadro de leads: nome, cor (#rrggbb) e ordem das existentes (pela stage_key) e cria etapa nova (sem stage_key). Não apaga etapa nem troca a stage_key, que o sincronismo do checkout usa.",
    inputSchema: obj(
      {
        stages: {
          type: "array",
          items: {
            type: "object",
            properties: { stage_key: S, name: S, color: S, sort_order: INT },
            required: ["name", "sort_order"],
            additionalProperties: false,
          },
        },
      },
      ["stages"],
    ),
  },
  {
    name: "marketing_set_lead_columns",
    scope: "marketing:write",
    description:
      "Escolhe as colunas da lista de leads, na ordem: display_name (sempre), email, phone, location_name, stage_name, cohort, growth_stage, bookings_count, total_spent, avg_ticket, days_since_last, subscription_candidate, vehicle_model, value_cents, source, created_at.",
    inputSchema: obj({ columns: { type: "array", items: S } }, ["columns"]),
  },
  {
    name: "marketing_send_test",
    scope: "marketing:write",
    description:
      "Manda as mensagens da campanha para os contatos internos de teste, com os dados de uma pessoa real do público nas marcações: o e-mail (com \"[Teste]\" no assunto) para um endereço da lista fechada (marketing_get_dispatch_config, test_addresses) e o WhatsApp para um telefone da lista fechada (test_phones). Qualquer outro destino é recusado. O WhatsApp de teste custa como uma mensagem real da categoria do template. Não matricula ninguém, não conta no teto do dia e funciona com a chave geral desligada.",
    inputSchema: obj(
      {
        campaign_id: UUID,
        to: { ...S, description: "Endereço da lista de teste. Ausente = o primeiro da lista." },
        phone: { ...S, description: "Telefone da lista de teste. Ausente = o primeiro da lista." },
        channel: { type: "string", enum: ["email", "whatsapp", "todos"], description: "O que testar. Ausente = todos." },
        contact_key: { ...S, description: "Pessoa do público usada de exemplo. Ausente = a primeira." },
      },
      ["campaign_id"],
    ),
  },
  // ── Disparo ────────────────────────────────────────────────────────────────
  {
    name: "marketing_run_campaign",
    scope: "marketing:dispatch",
    description: "Executa uma rodada da campanha. Processa no máximo o teto por execução (50 hoje) e recusa quando a rodada colocaria mais gente que isso, quando a campanha não tem estacionamento ou mistura empresas, e quando o fluxo tem problema. Com a chave geral desligada, monta e grava as mensagens como seguradas sem enviar. Antes de pedir, rode marketing_simulate_campaign e mande o envio de teste.",
    inputSchema: obj({ campaign_id: UUID, limit: INT }, ["campaign_id"]),
  },
  {
    name: "marketing_set_dispatch_enabled",
    scope: "marketing:dispatch",
    description: "Liga ou desliga a chave geral do disparo real de todas as campanhas. Exige motivo. Ligar avisa a equipe por e-mail.",
    inputSchema: obj({ enabled: BOOL, reason: S }, ["enabled", "reason"]),
  },
];
