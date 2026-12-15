// MCP server — registro de tools (definições puras + filtragem por escopo).
// Os handlers impuros (RPC/edge) ficam no index.ts, indexados por `name`.
// Lógica pura — testável com deno test. Ver docs/specs/mcp.md.

import { READ_TOOLS, toMcpToolDef } from "../_shared/assistant-tools.ts";
import { CUSTOMER_AUTH_TOOLS, CUSTOMER_TXN_TOOLS } from "./customer.logic.ts";
import { OPERATOR_ASSIST_TOOLS, OPERATOR_PARTNER_READS } from "./operator.logic.ts";
import { MARKETING_TOOLS } from "../_shared/marketing/tools.ts";
import { TEAM_ASSIST_TOOLS } from "./team.logic.ts";

export type Endpoint = "public" | "partner" | "customer" | "manager" | "operator" | "marketing" | "team";

export interface ToolDef {
  name: string;
  description: string;
  // JSON Schema do input (object). Mantido simples e alinhado à API v1.
  inputSchema: Record<string, unknown>;
  // Só parceiro: escopo exigido (espelha api_scope). Público não tem.
  scope?: string;
}

function obj(
  properties: Record<string, unknown>,
  required: string[] = [],
): Record<string, unknown> {
  return { type: "object", properties, required, additionalProperties: false };
}
const S = { type: "string" };
const INT = { type: "integer" };
const DT = { type: "string", format: "date-time" };

// ── Consumidor (público/anon) — descoberta ───────────────────────────────────
// Registro canônico em _shared/assistant-tools.ts, compartilhado com a Edge `chat`.
// Não declare tool de leitura aqui: ela divergiria do assistente web (era o que
// acontecia antes, com current_datetime, category e colunas de destino).
export const PUBLIC_TOOLS: ToolDef[] = READ_TOOLS.map(toMcpToolDef);

// ── Parceiro (autenticado por chave + escopo) — sobre a API v1 ────────────────
export const PARTNER_TOOLS: ToolDef[] = [
  {
    name: "list_locations",
    description: "Lista as unidades da sua empresa.",
    scope: "locations:read",
    inputSchema: obj({ limit: INT, offset: INT }),
  },
  {
    name: "get_location",
    description: "Detalhe de uma unidade da sua empresa.",
    scope: "locations:read",
    inputSchema: obj({ location_id: S }, ["location_id"]),
  },
  {
    name: "list_parking_types",
    description: "Tipos de vaga de uma unidade da sua empresa.",
    scope: "parking-types:read",
    inputSchema: obj({ location_id: S }, ["location_id"]),
  },
  {
    name: "get_availability",
    description: "Disponibilidade de um tipo de vaga num período.",
    scope: "availability:read",
    inputSchema: obj(
      { location_parking_type_id: S, from: DT, to: DT },
      ["location_parking_type_id", "from", "to"],
    ),
  },
  {
    name: "simulate_price",
    description: "Simula o preço de uma reserva de um tipo de vaga da sua empresa.",
    scope: "pricing:read",
    inputSchema: obj(
      { location_parking_type_id: S, days: { ...INT, minimum: 1, default: 1 } },
      ["location_parking_type_id"],
    ),
  },
  {
    name: "list_bookings",
    description: "Lista reservas da sua empresa (filtros opcionais).",
    scope: "bookings:read",
    inputSchema: obj({ status: S, from: DT, to: DT, limit: INT, offset: INT }),
  },
  {
    name: "get_booking",
    description: "Detalhe de uma reserva da sua empresa.",
    scope: "bookings:read",
    inputSchema: obj({ booking_id: S }, ["booking_id"]),
  },
  {
    name: "create_booking",
    description: "Cria uma reserva atribuída à sua empresa (idempotente por idempotency_key).",
    scope: "bookings:write",
    inputSchema: obj(
      {
        location_parking_type_id: S,
        check_in_at: DT,
        check_out_at: DT,
        customer_name: S,
        customer_email: { ...S, format: "email" },
        customer_phone: S,
        add_on_service_ids: { type: "array", items: S },
        coupon_code: S,
        idempotency_key: S,
      },
      ["location_parking_type_id", "check_in_at", "check_out_at"],
    ),
  },
  {
    name: "cancel_booking",
    description: "Cancela uma reserva da sua empresa.",
    scope: "bookings:cancel",
    inputSchema: obj({ booking_id: S, reason: S }, ["booking_id"]),
  },
  {
    name: "check_in_booking",
    description: "Registra check-in (confirmed → checked_in).",
    scope: "bookings:checkin",
    inputSchema: obj({ booking_id: S }, ["booking_id"]),
  },
  {
    name: "check_out_booking",
    description: "Registra check-out (checked_in → completed).",
    scope: "bookings:checkin",
    inputSchema: obj({ booking_id: S }, ["booking_id"]),
  },
  {
    name: "change_booking_dates",
    description: "Reagenda uma reserva pendente: revalida capacidade e re-precifica.",
    scope: "bookings:write",
    inputSchema: obj({ booking_id: S, check_in_at: DT, check_out_at: DT }, [
      "booking_id",
      "check_in_at",
      "check_out_at",
    ]),
  },
  {
    name: "change_booking_vehicle",
    description:
      "Troca o veículo/placa de uma reserva (pendente ou confirmada). Informe vehicle_id (do titular) ou license_plate.",
    scope: "bookings:write",
    inputSchema: obj({ booking_id: S, vehicle_id: S, license_plate: S }, ["booking_id"]),
  },
  {
    name: "wps_event",
    description:
      "Evento de pátio (WPS): entrada/saída de veículo por placa (ANPR) ou booking_code → check-in/check-out. Idempotente por event_id.",
    scope: "wps:write",
    inputSchema: obj(
      {
        event_id: S,
        type: { type: "string", enum: ["vehicle.entered", "vehicle.exited"] },
        plate: S,
        booking_code: S,
        location_ref: S,
        occurred_at: DT,
      },
      ["event_id", "type"],
    ),
  },
  // Promoções — cupons
  { name: "list_coupons", description: "Lista os cupons da empresa.", scope: "coupons:read", inputSchema: obj({}) },
  {
    name: "upsert_coupon",
    description: "Cria/atualiza um cupom (id ausente = novo).",
    scope: "coupons:write",
    inputSchema: obj(
      {
        id: S, code: S, description: S, discount_type: { type: "string", enum: ["percent", "fixed"] },
        discount_value: { type: "number" }, valid_from: DT, valid_until: DT, max_uses: INT,
        is_active: { type: "boolean" }, per_user_limit: INT, min_amount: { type: "number" }, min_days: INT,
        parking_type_ids: { type: "array", items: S },
      },
      ["code", "discount_type", "discount_value"],
    ),
  },
  { name: "set_coupon_active", description: "Ativa/desativa um cupom.", scope: "coupons:write",
    inputSchema: obj({ id: S, is_active: { type: "boolean" } }, ["id", "is_active"]) },
  { name: "delete_coupon", description: "Exclui um cupom (bloqueado se já usado).", scope: "coupons:write",
    inputSchema: obj({ id: S }, ["id"]) },
  // Promoções — descontos
  { name: "list_discounts", description: "Lista os descontos automáticos da empresa.", scope: "discounts:read", inputSchema: obj({}) },
  {
    name: "upsert_discount",
    description: "Cria/atualiza um desconto automático (id ausente = novo).",
    scope: "discounts:write",
    inputSchema: obj(
      {
        id: S, location_id: S, name: S, description: S, discount_type: { type: "string", enum: ["percent", "fixed"] },
        discount_value: { type: "number" }, valid_from: DT, valid_until: DT, min_days: INT,
        min_amount: { type: "number" }, advance_days: INT, allow_coupon_stack: { type: "boolean" },
        priority: INT, is_active: { type: "boolean" }, parking_type_ids: { type: "array", items: S },
      },
      ["name", "discount_type", "discount_value"],
    ),
  },
  { name: "set_discount_active", description: "Ativa/desativa um desconto.", scope: "discounts:write",
    inputSchema: obj({ id: S, is_active: { type: "boolean" } }, ["id", "is_active"]) },
  { name: "delete_discount", description: "Exclui um desconto (bloqueado se já usado).", scope: "discounts:write",
    inputSchema: obj({ id: S }, ["id"]) },
  // Serviços adicionais
  { name: "list_addons", description: "Lista os serviços adicionais da empresa.", scope: "addons:read", inputSchema: obj({}) },
  {
    name: "upsert_addon",
    description: "Cria/atualiza um serviço adicional (id ausente = novo).",
    scope: "addons:write",
    inputSchema: obj(
      { id: S, code: S, name: S, description: S, base_price: { type: "number" }, is_active: { type: "boolean" } },
      ["name"],
    ),
  },
  {
    name: "set_location_addon",
    description: "Habilita/precifica um serviço adicional numa unidade.",
    scope: "addons:write",
    inputSchema: obj(
      { id: S, location_id: S, is_active: { type: "boolean" }, price_override: { type: "number" } },
      ["id", "location_id"],
    ),
  },
  { name: "delete_addon", description: "Exclui um serviço adicional (bloqueado se já usado).", scope: "addons:write",
    inputSchema: obj({ id: S }, ["id"]) },
  // Avaliações
  { name: "list_reviews", description: "Lista avaliações das unidades da empresa.", scope: "reviews:read",
    inputSchema: obj({ limit: INT }) },
  { name: "respond_review", description: "Responde publicamente a uma avaliação.", scope: "reviews:write",
    inputSchema: obj({ id: S, response: S }, ["id", "response"]) },
  // Ocupação
  { name: "get_occupancy", description: "Ocupação por data de uma unidade (booked/capacity).", scope: "occupancy:read",
    inputSchema: obj({ location_id: S, from: { type: "string", format: "date" }, to: { type: "string", format: "date" } },
      ["location_id", "from", "to"]) },
  // Escritas
  {
    name: "update_location",
    description: "Edita dados de uma unidade (campos ausentes = mantém).",
    scope: "locations:write",
    inputSchema: obj({ location_id: S, name: S, address: S, phone: S, email: S, reservation_policy: S, has_notice: { type: "boolean" }, notice: S }, ["location_id"]),
  },
  {
    name: "update_parking_type",
    description: "Edita um tipo de vaga: status, capacidade e regras (campos ausentes = mantém).",
    scope: "parking-types:write",
    inputSchema: obj(
      {
        location_parking_type_id: S, is_active: { type: "boolean" }, capacity: INT,
        near_capacity_threshold: INT, near_capacity_message: S, has_minimum_stay: { type: "boolean" },
        minimum_stay_value: INT, minimum_stay_unit: S, has_minimum_date: { type: "boolean" }, minimum_date: { type: "string", format: "date" },
      },
      ["location_parking_type_id"],
    ),
  },
  // Precificação (E1.4.1) e bloqueio de datas (E1.4.2)
  {
    name: "update_pricing_rule",
    description: "Edita a regra de preço de um tipo de vaga: base_price, estratégia e faixas (tiers).",
    scope: "pricing:write",
    inputSchema: obj(
      {
        location_parking_type_id: S,
        base_price: { type: "number" },
        rule: { type: "object", description: "Regra (strategy, fractional_day_policy, old_price_*, tiers incrementais/mensal/horário)" },
        tiers: { type: "array", items: { type: "object" }, description: "Faixas por diárias: { from_day, to_day, unit_price, total_price }" },
      },
      ["location_parking_type_id"],
    ),
  },
  {
    name: "set_date_blocked",
    description: "Bloqueia/desbloqueia uma data específica de um tipo de vaga (manutenção, lotado).",
    scope: "pricing:write",
    inputSchema: obj(
      { location_parking_type_id: S, date: { type: "string", format: "date" }, blocked: { type: "boolean" } },
      ["location_parking_type_id", "date", "blocked"],
    ),
  },
];

// Consumidor autenticado (usuário final logado por OTP): descoberta (READ_TOOLS) + login +
// transacionais (reservar em nome do usuário). Sem `scope` (o gate é o JWT + RLS do dono).
export const CUSTOMER_TOOLS: ToolDef[] = [
  ...READ_TOOLS.map(toMcpToolDef),
  ...CUSTOMER_AUTH_TOOLS,
  ...CUSTOMER_TXN_TOOLS,
];

// ── Manager (Movepark) — escrita do blog, atrás de chave de plataforma ────────
//
// Superfície interna: `/mcp/manager`. Ela **não tem card público** e recusa até o
// `tools/list` sem chave de plataforma válida, então de fora ela não anuncia nada.
// O `lint:openapi` reprova o build se um nome daqui vazar para qualquer card.
//
// Os handlers são os mesmos da rota interna da API v1, em
// `_shared/blog-write.ts`: uma regra, duas superfícies.
export const MANAGER_TOOLS: ToolDef[] = [
  {
    // O agente de WhatsApp (a Mia, no BeastBots) precisa saber para qual domínio e com
    // quais slugs falar antes de cotar ou reservar no white-label. No Dify essa lista é
    // escrita à mão dentro do prompt e já está errada em produção: oferece empresa
    // inativa e tipo de vaga que não existe. Aqui é consulta.
    //
    // Fica no /manager, e não no /public, porque é fiação interna da integração com o
    // parceiro. Não é segredo (os slugs aparecem na URL do próprio white-label), mas
    // publicá-la anonimamente seria convite para scriptar contra o backend deles.
    name: "get_wl_mapping",
    scope: "wl:read",
    description:
      "Unidades de checkout externo com o domínio e os slugs do white-label, e as diárias mínimas de cada tipo de vaga. Use antes de cotar preço ou gerar link de pagamento. Cada unidade traz checkout_mode; com include_hub=true vêm também as unidades que vendem pelo Hub mas ainda têm white-label, para consultar reserva feita lá.",
    inputSchema: obj({
      include_hub: {
        type: "boolean",
        description: "Incluir unidades checkout_mode=hub que ainda têm white-label (para consultar reserva antiga). Padrão false: só as que vendem pelo white-label.",
      },
    }),
  },
  {
    // ADR-012: o card "De onde vêm as vendas" do dashboard e esta tool leem a mesma RPC
    // (`marketing_channel_summary`), com a mesma lista fechada de canais do banco.
    name: "get_acquisition_channels",
    scope: "dashboard:read",
    description:
      "Reservas pagas e receita por canal de aquisição (Google Ads, busca orgânica, Meta Ads, redes sociais, assistentes de IA, site do estacionamento, site Movepark, Mia, CRM e automação, direto) num período, com o período anterior para comparar e a série semanal. Eixo: data em que a reserva foi criada. A mesma regra do card do dashboard do Manager.",
    inputSchema: obj(
      {
        from: { type: "string", description: "Início do período, ISO 8601 (inclusivo)." },
        to: { type: "string", description: "Fim do período, ISO 8601 (exclusivo)." },
        compare_from: { type: "string", description: "Início do período de comparação. Sem ele, o período anterior do mesmo tamanho." },
        compare_to: { type: "string", description: "Fim do período de comparação (exclusivo)." },
        location_ids: { type: "array", items: { type: "string" }, description: "Recorte por unidade (ids). Vazio: toda a rede." },
        source: { type: "string", enum: ["hub", "wl", "all"], description: "Origem das reservas: só Hub, só white-label ou as duas (padrão)." },
      },
      ["from", "to"],
    ),
  },
  {
    name: "upsert_blog_post",
    description: "Cria um post do blog, ou atualiza o que já tem o mesmo slug.",
    scope: "blog:write",
    inputSchema: obj(
      {
        slug: S,
        title: S,
        body_md: S,
        excerpt: S,
        cover_image_url: S,
        meta_title: S,
        meta_description: S,
        category: S,
        author: S,
        destination: S,
        tags: { type: "array", items: S },
        is_published: { type: "boolean" },
      },
      ["slug", "title", "body_md"],
    ),
  },
  {
    name: "publish_blog_post",
    description: "Publica ou despublica um post do blog.",
    scope: "blog:write",
    inputSchema: obj({ slug: S, is_published: { type: "boolean" } }, ["slug"]),
  },
  {
    name: "delete_blog_post",
    description: "Exclui um post do blog (soft delete: a linha fica, com deleted_at).",
    scope: "blog:write",
    inputSchema: obj({ slug: S }, ["slug"]),
  },
  {
    // Conversas (07/12/2026, ADR-012): o mesmo que o botão "Retomar conversa" da tela, pela mesma
    // regra (_shared/inbox-retomada.ts). O telefone sai da conversa gravada, nunca do argumento.
    name: "inbox_resume_conversation",
    scope: "inbox:resume",
    description:
      "Chama de volta pelo WhatsApp um cliente cuja conversa passou de 24 horas sem mensagem dele: manda o modelo aprovado movepark_retomar_atendimento (botões 'Quero atendimento' e 'Já está resolvido') ao telefone da conversa e grava a mensagem nela. Recusa se o cliente escreveu nas últimas 24 horas (aí basta responder) ou se a conversa não é do WhatsApp. Manda mensagem a cliente real: use só quando a equipe pediu.",
    inputSchema: obj(
      {
        thread_id: { type: "string", description: "Id da conversa na caixa de Conversas (o threadId)." },
        nome: { type: "string", description: "Primeiro nome do cliente, como vai na saudação ('Oi, Patricia.')." },
      },
      ["thread_id", "nome"],
    ),
  },
  {
    // Nota interna da conversa (08/12/2026, ADR-012): o mesmo que a aba "Nota interna" da tela,
    // pelas mesmas RPCs (inbox_notes / inbox_note_add). Fica só no Hub: nunca chega ao cliente.
    name: "inbox_list_notes",
    scope: "inbox:notes",
    description:
      "Lista as notas internas da equipe numa conversa da caixa de Conversas, da mais antiga para a mais nova, com quem escreveu e quando. O cliente e a Mia não veem essas notas.",
    inputSchema: obj(
      { thread_id: { type: "string", description: "Id da conversa na caixa de Conversas (o threadId)." } },
      ["thread_id"],
    ),
  },
  {
    name: "inbox_add_note",
    scope: "inbox:notes",
    description:
      "Grava uma nota interna numa conversa da caixa de Conversas: o que aconteceu, o que foi decidido. Fica só para a equipe da Movepark, nunca é enviada ao cliente. Assina com o nome da chave de API. Até 4000 caracteres.",
    inputSchema: obj(
      {
        thread_id: { type: "string", description: "Id da conversa na caixa de Conversas (o threadId)." },
        texto: { type: "string", description: "O texto da nota." },
      },
      ["thread_id", "texto"],
    ),
  },
  // Pesquisa de preço de lote mapeado (ADR-012, 10/12/2026). As mesmas RPCs da tela
  // /manager/pesquisa-de-preco. Aplicar e desfazer mudam preço publicado no site, então só
  // executam com `confirm: true`; sem ele devolvem o que fariam.
  {
    name: "price_research_list_pending",
    scope: "price-research:read",
    description:
      "Propostas de preço de lote mapeado que o robô não publicou sozinho, cada uma com o motivo da revisão, o trecho da página lida, a origem e o preço publicado hoje para comparar.",
    inputSchema: obj({}),
  },
  {
    name: "price_research_list_recent",
    scope: "price-research:read",
    description:
      "Preços pesquisados que entraram nas fichas nos últimos dias, com quem publicou (robô ou pessoa), o valor anterior e se ainda dá para desfazer.",
    inputSchema: obj({ days: { type: "integer", description: "Janela em dias, de 1 a 90. Padrão 30." } }),
  },
  {
    name: "price_research_coverage",
    scope: "price-research:read",
    description:
      "Cobertura da pesquisa de preço por praça: fichas, com preço, sem preço, nunca tentadas, vencidas, último sucesso e o motivo de falha mais comum.",
    inputSchema: obj({}),
  },
  {
    name: "price_research_decide",
    scope: "price-research:write",
    description:
      "Aplica ou recusa uma proposta da fila de revisão. Aplicar publica o preço na página do destino: sem confirm=true a tool só devolve o que seria publicado, para a pessoa confirmar.",
    inputSchema: obj(
      {
        id: { type: "string", description: "Id da proposta (de price_research_list_pending)." },
        action: { type: "string", enum: ["apply", "reject"] },
        note: { type: "string", description: "Motivo da decisão, opcional." },
        confirm: { type: "boolean", description: "true depois que uma pessoa confirmou a aplicação." },
      },
      ["id", "action"],
    ),
  },
  {
    name: "price_research_revert",
    scope: "price-research:write",
    description:
      "Desfaz a publicação mais recente de uma ficha e devolve o preço, a data e a fonte anteriores. Sem confirm=true a tool só devolve o que seria restaurado, para a pessoa confirmar.",
    inputSchema: obj(
      {
        id: { type: "string", description: "Id da publicação (de price_research_list_recent, com pode_desfazer=true)." },
        note: { type: "string", description: "Motivo, opcional." },
        confirm: { type: "boolean", description: "true depois que uma pessoa confirmou." },
      },
      ["id"],
    ),
  },
  // Reenvio da confirmação com o voucher em anexo (ADR-012, 15/12/2026). A mesma regra do botão
  // "Enviar voucher por e-mail" da ficha da reserva no Manager (_shared/booking-resend.ts). Manda
  // e-mail ao cliente, então só executa com `confirm: true`; sem ele devolve para quem iria.
  {
    name: "resend_booking_confirmation",
    scope: "bookings:resend",
    description:
      "Reenvia ao cliente o e-mail de confirmação da reserva, com o voucher em PDF em anexo. Só reserva confirmada ou com check-in feito. Sem confirm=true a tool só devolve o destinatário e a data do último envio, para a pessoa confirmar.",
    inputSchema: obj(
      {
        code: { type: "string", description: "Código da reserva (ex.: MP-7K2Q9X)." },
        email: { type: "string", description: "Opcional: manda a este e-mail em vez do contato da reserva." },
        confirm: { type: "boolean", description: "true depois que uma pessoa confirmou o envio." },
      },
      ["code"],
    ),
  },
  // Voucher de reserva do site white-label por e-mail (ADR-012, 15/12/2026). A mesma regra do
  // botão da ficha da reserva do site (_shared/wl-voucher-email.ts), no mesmo escopo do reenvio
  // da confirmação: os dois mandam voucher ao cliente. Só executa com `confirm: true`.
  {
    name: "send_wl_booking_voucher",
    scope: "bookings:resend",
    description:
      "Envia ao cliente, por e-mail, o voucher em PDF de uma reserva feita no site white-label do parceiro. Só reserva confirmada no site e com voucher emitido; vai para o e-mail da reserva ou para o informado em email. Sem confirm=true a tool só devolve o destinatário e o estacionamento, para a pessoa confirmar.",
    inputSchema: obj(
      {
        wl_booking_id: { type: "string", description: "Id da reserva do site (uuid), o mesmo da URL /manager/bookings/site/<id>." },
        email: { type: "string", description: "Opcional: manda a este e-mail em vez do contato da reserva. Obrigatório quando a reserva não tem e-mail." },
        confirm: { type: "boolean", description: "true depois que uma pessoa confirmou o envio." },
      },
      ["wl_booking_id"],
    ),
  },
  // Automação de marketing inteira (segmento, campanha, cupom, leads e disparo), em três escopos de
  // plataforma. Registro único em _shared/marketing. Spec: docs/specs/marketing-mcp.md.
  ...MARKETING_TOOLS,
];

// ── Assistente do operador (a Mia para operadores) ────────────────────────────
//
// Superfície interna: `/mcp/operator`. Igual ao Manager, **sem card público**, e o
// `lint:openapi` reprova se um nome daqui vazar para card. Só leitura de parceiro
// mais as tools próprias do assistente: as escritas de parceiro (cupom, preço,
// unidade) ficam de fora porque não passariam pelo clique de confirmação. A única
// "escrita" é `propose_booking_action`, que só cria a proposta.
// Ver docs/specs/assistente-do-operador.md.
export const OPERATOR_TOOLS: ToolDef[] = [
  ...PARTNER_TOOLS.filter((t) => (OPERATOR_PARTNER_READS as readonly string[]).includes(t.name)),
  ...OPERATOR_ASSIST_TOOLS,
];

// ── Assistente da Automação (agente movepark-marketing do beast-bots) ─────────
//
// Superfície interna `/mcp/marketing`, sem card. O registro de marketing inteiro, com uma troca:
// as duas tools de disparo valem aqui pelo escopo do agente e só criam proposta
// (marketing-assist.ts). Ver docs/specs/assistente-marketing.md § 4.
const AVISO_DE_PROPOSTA =
  " Nesta superfície a chamada não executa: cria uma proposta, e o admin confirma no cartão da tela.";
export const MARKETING_ASSIST_TOOLS: ToolDef[] = [
  // A saída por "parar" é do agente de atendimento, com o telefone da conversa dele. O assistente
  // da Automação não tem conversa com cliente, então não recebe a tool.
  ...MARKETING_TOOLS.filter((t) => t.scope !== "marketing:optout").map((t) =>
    t.scope === "marketing:dispatch"
      ? { ...t, scope: "marketing:assist", description: t.description + AVISO_DE_PROPOSTA }
      : t
  ),
];

// ── Copiloto da equipe (agente movepark-equipe do beast-bots) ────────────────
//
// Superfície interna `/mcp/team`, sem card. O admin conversa sobre uma conversa da caixa de
// Conversas; o que mexe com cliente ou reserva só cria proposta (team.ts). Ver
// docs/specs/copiloto-da-equipe.md.
export const TEAM_TOOLS: ToolDef[] = [...TEAM_ASSIST_TOOLS];

const REGISTRY: Record<Endpoint, ToolDef[]> = {
  public: PUBLIC_TOOLS,
  partner: PARTNER_TOOLS,
  customer: CUSTOMER_TOOLS,
  manager: MANAGER_TOOLS,
  operator: OPERATOR_TOOLS,
  marketing: MARKETING_ASSIST_TOOLS,
  team: TEAM_TOOLS,
};

function registry(endpoint: Endpoint): ToolDef[] {
  return REGISTRY[endpoint];
}

// `tools/list`: público devolve tudo; parceiro filtra pelos escopos da chave.
// Devolve o shape MCP (name/description/inputSchema) — sem `scope`/handler.
export function listTools(
  endpoint: Endpoint,
  scopes: string[] = [],
): Array<Pick<ToolDef, "name" | "description" | "inputSchema">> {
  // Regra única em qualquer superfície: tool sem `scope` é sempre visível; com `scope`, só quando a
  // chave concede. Público não tem tool com escopo; no consumidor só `create_checkout_link` e
  // `assert_verified_identity` têm.
  return registry(endpoint)
    .filter((t) => !t.scope || scopes.includes(t.scope))
    .map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));
}

export function findTool(endpoint: Endpoint, name: string): ToolDef | null {
  return registry(endpoint).find((t) => t.name === name) ?? null;
}

// Gate de segurança do `tools/call`: uma tool só é chamável se existe E (é pública, ou não exige
// escopo, ou a chave tem o escopo). Espelha o filtro de `listTools` — garante que uma tool
// escondida na listagem também NÃO seja executável (senão dava pra chamar tool fora de escopo
// sabendo o nome). Fora de escopo é tratado como inexistente (não revela a existência da tool).
export function isToolCallable(endpoint: Endpoint, name: string, scopes: string[] = []): boolean {
  const tool = findTool(endpoint, name);
  if (!tool) return false;
  return !tool.scope || scopes.includes(tool.scope);
}

// Valida os campos `required` do inputSchema (checagem leve, sem libs externas).
export function missingRequired(tool: ToolDef, args: Record<string, unknown>): string | null {
  const required = (tool.inputSchema.required as string[] | undefined) ?? [];
  for (const k of required) {
    const v = args[k];
    if (v === undefined || v === null || v === "") return k;
  }
  return null;
}
