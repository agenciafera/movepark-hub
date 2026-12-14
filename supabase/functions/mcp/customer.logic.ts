// Superfície /customer do MCP — lógica pura das tools de autenticação (E0.7 / agent-booking).
// Login passwordless em nome do usuário final: o agente dispara o OTP e troca o código por uma
// sessão. Aqui só o mapeamento canal→parâmetros do GoTrue e as definições das tools; a chamada de
// rede (supabase.auth.*) fica no index.ts. Testável com deno test. Ver docs/specs/customer/agent-booking.md.

import type { ToolDef } from "./tools.ts";

export type OtpChannel = "whatsapp" | "email";
const CHANNELS: OtpChannel[] = ["whatsapp", "email"];

export function isOtpChannel(v: unknown): v is OtpChannel {
  return typeof v === "string" && (CHANNELS as string[]).includes(v);
}

/** Parâmetros de `supabase.auth.signInWithOtp` por canal. Lança em canal/identificador inválido. */
export function otpRequestParams(channel: unknown, identifier: unknown): Record<string, unknown> {
  if (!isOtpChannel(channel)) {
    throw new Error("Canal inválido. Use 'whatsapp' ou 'email'.");
  }
  const id = typeof identifier === "string" ? identifier.trim() : "";
  if (!id) throw new Error("Identificador (telefone ou e-mail) obrigatório.");

  if (channel === "whatsapp") {
    return { phone: id, options: { shouldCreateUser: true, channel: "whatsapp" } };
  }
  return { email: id, options: { shouldCreateUser: true } };
}

/** Parâmetros de `supabase.auth.verifyOtp` por canal. Lança em canal/código inválido. */
export function otpVerifyParams(
  channel: unknown,
  identifier: unknown,
  code: unknown,
): Record<string, unknown> {
  if (!isOtpChannel(channel)) {
    throw new Error("Canal inválido. Use 'whatsapp' ou 'email'.");
  }
  const id = typeof identifier === "string" ? identifier.trim() : "";
  const token = typeof code === "string" ? code.trim() : "";
  if (!id) throw new Error("Identificador (telefone ou e-mail) obrigatório.");
  if (!token) throw new Error("Código de verificação obrigatório.");

  // WhatsApp OTP verifica com type "sms" (o canal é escolhido no envio, não na verificação).
  if (channel === "whatsapp") return { phone: id, token, type: "sms" };
  return { email: id, token, type: "email" };
}

/**
 * Chave dos freios de OTP (`otp_request_allowed` e `otp_verify_allowed`), antes do hash.
 *
 * Tem que dar a mesma chave para o mesmo dono: o GoTrue trata `+55 41 98814-9449` e
 * `5541988149449` como o mesmo telefone, e se o freio não fizer o mesmo, o atacante troca a
 * formatação a cada tentativa e nunca encosta no limite. Telefone vira só dígitos; e-mail vira
 * minúsculo. Lança em canal/identificador inválido.
 */
export function otpLimiterKey(channel: unknown, identifier: unknown): string {
  if (!isOtpChannel(channel)) {
    throw new Error("Canal inválido. Use 'whatsapp' ou 'email'.");
  }
  const id = typeof identifier === "string" ? identifier.trim() : "";
  const chave = channel === "whatsapp" ? id.replace(/\D/g, "") : id.toLowerCase();
  if (!chave) throw new Error("Identificador (telefone ou e-mail) obrigatório.");
  return chave;
}

/**
 * O que fazer com o pedido de código, dado o portão do banco (`otp_request_gate`).
 *
 * `recent`: já houve pedido deste contato nos últimos 30 s (a Mia chamou duas vezes ao mesmo
 * tempo em 18/10/2026 e o segundo pedido quebrava o GoTrue com 500). Não chama o GoTrue de novo e
 * responde sem erro, para o agente não dizer ao cliente que deu problema.
 */
export function otpGateDecision(
  gate: unknown,
  channel: unknown,
): { send: true } | { send: false; result: Record<string, unknown> } {
  if (gate === "recent") {
    return {
      send: false,
      result: {
        status: "already_requested",
        channel,
        message: "Já pedimos um código para este contato há poucos segundos. Confira a mensagem; se não chegar, peça outro em 1 minuto.",
      },
    };
  }
  if (gate === "blocked") {
    throw new Error("Muitas tentativas de login. Espere alguns minutos e tente de novo.");
  }
  return { send: true };
}

/** Erro do GoTrue no disparo, em português. O 429 dele é a espera de 60 s entre códigos. */
export function otpSendErrorMessage(error: { message?: string; status?: number } | null | undefined): string {
  const msg = String(error?.message ?? "");
  if (error?.status === 429 || /only request this after/i.test(msg)) {
    return "Um código foi enviado há pouco. Espere 1 minuto para pedir outro.";
  }
  return msg || "Não foi possível enviar o código agora. Tente de novo em instantes.";
}

export interface VerifyLoginDeps {
  hash: (s: string) => Promise<string>;
  /** `otp_verify_allowed`: registra a tentativa e diz se ela cabe na janela. */
  permitido: (identifierHash: string) => Promise<boolean>;
  /** `supabase.auth.verifyOtp`. */
  verificar: (params: Record<string, unknown>) => Promise<{
    data: {
      session: { access_token: string; refresh_token: string; expires_at?: number; token_type: string } | null;
      user: { id: string } | null;
    };
    error: { message: string } | null;
  }>;
}

/**
 * `verify_login_otp`: troca o código por sessão, com freio por identificador.
 *
 * O freio vem ANTES do GoTrue e conta toda tentativa, certa ou errada. Ele é por identificador
 * porque a verificação sai desta Edge: o limite por IP do GoTrue vê o IP da Edge, não o de quem
 * chamou, e foi assim que 1.708 tentativas passaram em 14/10/2026. Entrada malformada é recusada
 * antes, sem gastar tentativa.
 */
export async function verifyLoginOtp(
  a: Record<string, unknown>,
  deps: VerifyLoginDeps,
): Promise<{
  access_token: string;
  refresh_token: string;
  expires_at: number | undefined;
  token_type: string;
  user: { id: string | null };
}> {
  const params = otpVerifyParams(a.channel, a.identifier, a.code);
  const chave = await deps.hash(otpLimiterKey(a.channel, a.identifier));
  if (!(await deps.permitido(chave))) {
    throw new Error("Muitas tentativas de código. Espere alguns minutos e peça um código novo.");
  }

  const { data, error } = await deps.verificar(params);
  if (error) throw new Error(error.message);
  const s = data.session;
  if (!s) throw new Error("Código verificado, mas nenhuma sessão foi criada.");
  return {
    access_token: s.access_token,
    refresh_token: s.refresh_token,
    expires_at: s.expires_at,
    token_type: s.token_type,
    user: { id: data.user?.id ?? null },
  };
}

/**
 * Telefone afirmado pelo chamador confiável, no formato do `auth.users`: só dígitos, sem `+`.
 *
 * Aceita `+5541988149449` e `5541988149449`. Número do Brasil exige DDD e o nono dígito
 * (13 dígitos, `55 DD 9XXXXXXXX`): sem ele o GoTrue trataria como outro telefone e criaria uma
 * conta duplicada para a mesma pessoa. Fora do Brasil vale E.164 genérico (8 a 15 dígitos).
 * Lança em formato inválido.
 */
export function normalizeAssertedPhone(v: unknown): string {
  const bruto = typeof v === "string" ? v.trim() : "";
  if (!/^\+?[\d\s().-]+$/.test(bruto)) throw new Error("Telefone inválido. Use E.164, ex.: 5541988149449.");
  const d = bruto.replace(/\D/g, "");
  if (d.startsWith("55")) {
    if (!/^55[1-9]\d9\d{8}$/.test(d)) {
      throw new Error("Telefone do Brasil precisa de DDD e do nono dígito, ex.: 5541988149449.");
    }
    return d;
  }
  if (!/^[1-9]\d{7,14}$/.test(d)) throw new Error("Telefone inválido. Use E.164, ex.: 5541988149449.");
  return d;
}

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: "object" as const,
  properties,
  required,
  additionalProperties: false,
});
const CHANNEL_PROP = { type: "string", enum: CHANNELS, description: "whatsapp ou email" };

// Tools de autenticação da superfície /customer. Sem `scope` (o modelo de escopo é só do parceiro).
export const CUSTOMER_AUTH_TOOLS: ToolDef[] = [
  {
    name: "request_login_otp",
    description:
      "Dispara um código de acesso (OTP) por WhatsApp ou e-mail para o usuário entrar. Passo 1 do login.",
    inputSchema: obj(
      {
        identifier: { type: "string", description: "Telefone em E.164 (WhatsApp) ou e-mail" },
        channel: CHANNEL_PROP,
      },
      ["identifier", "channel"],
    ),
  },
  {
    name: "verify_login_otp",
    description:
      "Troca o código recebido por uma sessão. Devolve access_token e refresh_token para o agente agir em nome do usuário. Passo 2 do login.",
    inputSchema: obj(
      {
        identifier: { type: "string", description: "O mesmo identificador do passo 1" },
        channel: CHANNEL_PROP,
        code: { type: "string", description: "Código de 6 dígitos recebido" },
      },
      ["identifier", "channel", "code"],
    ),
  },
  {
    name: "whoami",
    description:
      "Diz se há usuário autenticado no token atual e devolve id/e-mail/telefone. Não exige argumentos.",
    inputSchema: obj({}),
  },
  {
    // Chamador confiável: exige chave mp_ com `identity:assert` (header X-API-Key). Cria sessão
    // sem OTP, então é privilégio do bot da Movepark, que recebe o telefone já verificado pela
    // Meta. Sem a chave a tool nem aparece no tools/list. Ver agent-booking.md §4.
    name: "assert_verified_identity",
    scope: "identity:assert",
    description:
      "Entra como o dono de um telefone que o canal (WhatsApp) já verificou, sem código. Cria a conta se o telefone ainda não tiver uma. Devolve access_token e refresh_token, como verify_login_otp. Exige chave de agente confiável.",
    inputSchema: obj(
      { phone: { type: "string", description: "Telefone verificado pelo canal, E.164 com ou sem +, ex.: 5541988149449" } },
      ["phone"],
    ),
  },
];

// Monta o corpo do POST /create-booking a partir dos argumentos da tool. Puro (testável).
// Não manda idempotency_key: a dedup do consumidor é DERIVADA no servidor em create_booking_atomic
// (profile + vaga + datas), porque um modelo não inventa chave estável entre duas mensagens.
// origin: "mcp" marca a procedência da reserva feita pelo agente. O agente da Movepark (chave de
// agente confiável) pode dizer o canal, para separar a venda dele em relatório; sem a chave o canal
// é ignorado, senão qualquer agente se passaria pelo nosso.
export const AGENT_CHANNELS = ["whatsapp-bot", "webchat-bot"] as const;

export function bookingOrigin(channel: unknown, agenteConfiavel: boolean): string {
  return agenteConfiavel && (AGENT_CHANNELS as readonly unknown[]).includes(channel) ? (channel as string) : "mcp";
}

export function buildCreateBookingBody(
  a: Record<string, unknown>,
  agenteConfiavel = false,
): Record<string, unknown> {
  return {
    location_parking_type_id: a.location_parking_type_id,
    check_in_at: a.check_in_at,
    check_out_at: a.check_out_at,
    fare_tier: a.fare_tier ?? null,
    add_on_service_ids: a.add_on_service_ids ?? null,
    coupon_code: a.coupon_code ?? null,
    passenger_count: a.passenger_count ?? null,
    has_pcd: a.has_pcd ?? false,
    origin: bookingOrigin(a.channel, agenteConfiavel),
  };
}

// Tools transacionais da superfície /customer (exigem Authorization: Bearer <access_token>).
// Reservar em nome do usuário logado; sem `scope` (o gate é o JWT + RLS do dono). O pagamento fica
// fora do MCP: o agente monta a reserva e o handoff (F3) leva ao checkout. accept_terms e lookup_plate
// entram em F3 (aceite tem ressalva jurídica; consulta de placa é API externa paga).
export const CUSTOMER_TXN_TOOLS: ToolDef[] = [
  {
    name: "create_booking",
    description:
      "Cria uma reserva pendente para o usuário logado e segura a vaga. Use os ids vindos de get_parking_types. Confirme os dados com o usuário antes de reservar. Cada reserva é de um carro. Para dois carros nas mesmas datas (o do cliente e o de um parente, por exemplo), crie a primeira, vincule a placa dela com set_booking_vehicle e só então crie a segunda: sem a placa na primeira, a segunda chamada devolve a mesma reserva.",
    inputSchema: obj(
      {
        location_parking_type_id: { type: "string", description: "id do tipo de vaga (location_parking_type)" },
        check_in_at: { type: "string", format: "date-time", description: "Check-in ISO-8601" },
        check_out_at: { type: "string", format: "date-time", description: "Check-out ISO-8601" },
        fare_tier: { type: "string", enum: ["basica", "flex", "superflex"], description: "Tarifa (default basica)" },
        add_on_service_ids: { type: "array", items: { type: "string" }, description: "Serviços adicionais (opcional)" },
        coupon_code: { type: "string", description: "Cupom (opcional)" },
        passenger_count: { type: "integer", description: "Nº de passageiros (opcional)" },
        has_pcd: { type: "boolean", description: "Vaga PCD (opcional)" },
        channel: {
          type: "string",
          enum: [...AGENT_CHANNELS],
          description: "Canal do agente da Movepark (só vale com chave de agente confiável; sem ela a reserva fica como mcp)",
        },
      },
      ["location_parking_type_id", "check_in_at", "check_out_at"],
    ),
  },
  {
    // Mesmo motor da reserva, desfeito no fim: o total é o que create_booking gravaria.
    name: "quote_booking",
    description:
      "Cota uma reserva sem criá-la: devolve o total exato que create_booking gravaria (diárias com a tolerância da unidade, tarifa, desconto, cupom e adicionais) e recusa pelos mesmos motivos (sem vaga, estadia mínima, antecedência). Não segura a vaga. O checkout ainda pode somar adicionais escolhidos lá e juros do cartão parcelado. Com chave de agente confiável, cota sem login (sem cupom).",
    inputSchema: obj(
      {
        location_parking_type_id: { type: "string", description: "id do tipo de vaga (location_parking_type)" },
        check_in_at: { type: "string", format: "date-time", description: "Check-in ISO-8601" },
        check_out_at: { type: "string", format: "date-time", description: "Check-out ISO-8601" },
        fare_tier: { type: "string", enum: ["basica", "flex", "superflex"], description: "Tarifa (default basica)" },
        add_on_service_ids: { type: "array", items: { type: "string" }, description: "Serviços adicionais (opcional)" },
        coupon_code: { type: "string", description: "Cupom (opcional)" },
        passenger_count: { type: "integer", description: "Nº de passageiros (opcional)" },
        has_pcd: { type: "boolean", description: "Vaga PCD (opcional)" },
      },
      ["location_parking_type_id", "check_in_at", "check_out_at"],
    ),
  },
  {
    name: "set_booking_customer",
    description:
      "Preenche os dados do pagador na reserva (CPF/CNPJ e telefone são exigidos no pagamento). Campos ausentes ficam como estão.",
    inputSchema: obj(
      {
        booking_code: { type: "string", description: "Código da reserva (MP-...)" },
        tax_id: { type: "string", description: "CPF ou CNPJ do pagador" },
        phone: { type: "string", description: "Telefone com DDD (E.164)" },
        email: { type: "string", description: "E-mail do pagador" },
        first_name: { type: "string", description: "Nome" },
        last_name: { type: "string", description: "Sobrenome" },
      },
      ["booking_code"],
    ),
  },
  {
    name: "add_vehicle",
    description:
      "Cadastra um veículo do usuário pela placa. Devolve o vehicle_id para vincular à reserva.",
    inputSchema: obj(
      {
        license_plate: { type: "string", description: "Placa" },
        model: { type: "string", description: "Modelo (opcional)" },
        color: { type: "string", description: "Cor (opcional)" },
        set_default: { type: "boolean", description: "Tornar o veículo padrão (opcional)" },
      },
      ["license_plate"],
    ),
  },
  {
    name: "set_booking_vehicle",
    description: "Vincula um veículo já cadastrado (vehicle_id) à reserva.",
    inputSchema: obj(
      {
        booking_code: { type: "string", description: "Código da reserva (MP-...)" },
        vehicle_id: { type: "string", description: "id do veículo (de add_vehicle ou list)" },
      },
      ["booking_code", "vehicle_id"],
    ),
  },
  {
    name: "list_my_bookings",
    description:
      "Lista as reservas do usuário logado, cada uma com a unidade (location: id, public_name, endereço e company) e o último aviso que o Movepark mandou (last_notification: evento, canal e quando), para entender a que mensagem o cliente está respondendo.",
    inputSchema: obj({ limit: { type: "integer", description: "máximo (default 10)" } }),
  },
  {
    name: "get_booking",
    description:
      "Detalhe de uma reserva do usuário pelo código, com a unidade (location: id, public_name, address, google_maps_url, phone e company.name; use ESTE location.id para endereço, FAQ e traslado, nunca outra unidade do mesmo aeroporto), o último aviso enviado (last_notification) e a Tarifa comprada: fare_tier, fare_cancel_until (até quando cancela com devolução) e fare_benefits (date_change diz se pode trocar datas). Reserva cancelada também sai (status cancelled). Se a reserva foi feita com outra conta e outro telefone, passe `confirmation` com o e-mail da compra ou a placa do carro: batendo, ela sai só para leitura (read_only: true), sem os dados de contato, e nenhuma ação vale nela por aqui.",
    inputSchema: obj(
      {
        booking_code: { type: "string", description: "Código (MP-...)" },
        confirmation: {
          type: "string",
          description: "Opcional: e-mail usado na compra ou placa do veículo, que o próprio cliente informou",
        },
      },
      ["booking_code"],
    ),
  },
  {
    name: "get_booking_status",
    description:
      "Estado da reserva e do pagamento (para acompanhar a confirmação sem consultar tabelas). Devolve status, pagamento e expiração.",
    inputSchema: obj({ booking_code: { type: "string", description: "Código (MP-...)" } }, ["booking_code"]),
  },
  {
    name: "cancel_booking",
    description:
      "Cancela uma reserva do usuário. Confirme com o usuário antes de cancelar. Paga e dentro do prazo da Tarifa (fare_cancel_until de get_booking): cancela e devolve o valor integral. Paga e fora do prazo: recusa e não cancela. Não paga: só libera a vaga.",
    inputSchema: obj(
      {
        booking_code: { type: "string", description: "Código (MP-...)" },
        reason: { type: "string", description: "Motivo (opcional)" },
      },
      ["booking_code"],
    ),
  },
  {
    // Troca de datas de reserva PAGA pelo próprio cliente (08/12/2026). As duas tools chamam a Edge
    // `change-booking-dates-paid`, a mesma da tela "Minhas reservas": o gate da Tarifa
    // (`fare_benefits.date_change`), a conta pela tabela da compra e a devolução moram lá.
    // Ver docs/specs/booking-modifications.md §8.
    name: "preview_date_change",
    description:
      "Prévia da troca de datas de uma reserva paga do usuário: quanto ele paga a mais (delta_cents > 0), quanto volta (delta_cents < 0) ou se não muda nada (0). Não altera nada. Recusa quando a Tarifa da reserva não permite trocar datas (a Básica não permite) ou quando a reserva já começou.",
    inputSchema: obj(
      {
        booking_code: { type: "string", description: "Código (MP-...)" },
        check_in_at: { type: "string", format: "date-time", description: "Nova entrada, ISO-8601" },
        check_out_at: { type: "string", format: "date-time", description: "Nova saída, ISO-8601" },
      },
      ["booking_code", "check_in_at", "check_out_at"],
    ),
  },
  {
    name: "apply_date_change",
    description:
      "Troca as datas de uma reserva paga do usuário, depois que ele confirmou a prévia de preview_date_change. Passe o delta_cents da prévia em expected_delta_cents: se o valor mudou, a troca é recusada (quote_changed) e nada acontece. Diferença zero ou negativa vale na hora (a negativa volta pelo mesmo meio de pagamento). Diferença positiva devolve um PIX (qr_code, o copia e cola) e as datas só mudam quando ele for pago.",
    inputSchema: obj(
      {
        booking_code: { type: "string", description: "Código (MP-...)" },
        check_in_at: { type: "string", format: "date-time", description: "Nova entrada, ISO-8601 (a mesma da prévia)" },
        check_out_at: { type: "string", format: "date-time", description: "Nova saída, ISO-8601 (a mesma da prévia)" },
        expected_delta_cents: { type: "integer", description: "delta_cents devolvido por preview_date_change" },
      },
      ["booking_code", "check_in_at", "check_out_at", "expected_delta_cents"],
    ),
  },
  {
    // Chamador confiável: exige chave mp_ com `checkout:link` (header X-API-Key), além do JWT do
    // usuário. O link autentica quem o abre, então gerar link é privilégio do nosso bot, não de
    // qualquer agente. Ver agent-booking.md §9 item 6 (session fixation).
    name: "create_checkout_link",
    scope: "checkout:link",
    description:
      "Gera um link de uso único que abre o checkout já logado. Entregue este link ao usuário para ele pagar (PIX ou cartão) e receber o voucher. Exige chave de agente confiável. Passe o refresh_token que veio de verify_login_otp.",
    inputSchema: obj(
      {
        booking_code: { type: "string", description: "Código da reserva (MP-...)" },
        refresh_token: { type: "string", description: "O refresh_token da sessão (de verify_login_otp)" },
      },
      ["booking_code", "refresh_token"],
    ),
  },
];

// Nomes das tools que exigem sessão (JWT). O handler recusa cedo, com mensagem amigável, se faltar.
export const CUSTOMER_TXN_NAMES: ReadonlySet<string> = new Set(CUSTOMER_TXN_TOOLS.map((t) => t.name));

/**
 * Corpo da Edge `change-booking-dates-paid` para as tools de troca de datas do cliente. Puro (testável).
 * Só repassa os campos do cliente: `waive_fare_upgrade` e `extend` são da equipe e nunca saem daqui.
 */
export function buildDateChangeBody(
  tool: string,
  a: Record<string, unknown>,
): Record<string, unknown> {
  const base = { booking_code: a.booking_code, check_in_at: a.check_in_at, check_out_at: a.check_out_at };
  return tool === "preview_date_change"
    ? { ...base, dry_run: true }
    : { ...base, expected_delta_cents: a.expected_delta_cents };
}

/** Corpo da RPC `quote_booking` a partir dos argumentos da tool. Puro (testável). */
export function buildQuoteBookingArgs(a: Record<string, unknown>): Record<string, unknown> {
  return {
    p_location_parking_type_id: a.location_parking_type_id,
    p_check_in_at: a.check_in_at,
    p_check_out_at: a.check_out_at,
    p_fare_tier: a.fare_tier ?? "basica",
    p_add_on_ids: a.add_on_service_ids ?? null,
    p_coupon_code: a.coupon_code ?? null,
    p_passenger_count: a.passenger_count ?? null,
    p_has_pcd: a.has_pcd ?? false,
  };
}

/** Há um JWT de usuário no `Authorization`? Chave `mp_` não é sessão (o resolvedor nem a deixa chegar aqui). */
export function temSessao(authHeader: string | null): boolean {
  const v = (authHeader ?? "").trim();
  if (!v.toLowerCase().startsWith("bearer ")) return false;
  const t = v.slice(7).trim();
  return t.split(".").length === 3 && !t.startsWith("mp_");
}

/** Erro que vem do token (vencido, assinatura ruim), e não da consulta. */
export function erroDeSessao(e: unknown): boolean {
  const m = String((e as { message?: string })?.message ?? e ?? "");
  return /jwt|token is expired|invalid claim|bad_jwt|PGRST30[0-3]/i.test(m);
}

/**
 * A unidade que sai junto da reserva no get_booking e no list_my_bookings.
 *
 * Antes saíam só `name` e `slug`, e todas as unidades de um aeroporto se chamam igual
 * ("Aeroporto de Guarulhos"). Em 09/12/2026 a Mia consultou a MP-B44C52, da Pare Seguro,
 * sem ter como saber a unidade, e passou à cliente o endereço da Aeropark. Com o `id`, a
 * empresa e o endereço, o agente não precisa adivinhar.
 */
export const UNIDADE_DA_RESERVA =
  "location:location_id(id, name, public_name, slug, address, address_complement, google_maps_url, phone, company:company_id(name, slug))";

/** Placa só com letra e número, em maiúscula ("abc-1d23" e "ABC1D23" são a mesma). */
export function placaNormalizada(v: unknown): string {
  return String(v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/**
 * O cliente provou que a reserva é dele, sem ser o dono da conta nem o telefone dela?
 *
 * Caso da MP-C428B0 (12/12/2026): comprada logada com outra conta e com outro telefone no
 * contato. A Mia não achava, e a conversa ia para a equipe só para ler a reserva. Com o
 * e-mail da compra ou a placa, o cliente vê a reserva, mas só para LER: a mesma regra das
 * reservas do white-label (D62 do beast-bots). Alterar ou cancelar continua exigindo a conta
 * da compra, porque e-mail e placa não são credencial (ADR-006).
 *
 * O e-mail compara inteiro, sem caixa. A placa compara normalizada e precisa de 7 caracteres,
 * para "ABC" não confirmar nada.
 */
export function confirmacaoDaReserva(
  confirmacao: unknown,
  reserva: { customer_email?: string | null; placa?: string | null },
): "email" | "placa" | null {
  const c = String(confirmacao ?? "").trim();
  if (!c) return null;
  if (c.includes("@")) {
    const email = String(reserva.customer_email ?? "").trim().toLowerCase();
    return email && email === c.toLowerCase() ? "email" : null;
  }
  const placa = placaNormalizada(c);
  if (placa.length !== 7) return null;
  return placa === placaNormalizada(reserva.placa) ? "placa" : null;
}

/** A reserva confirmada por e-mail ou placa sai sem o contato e o CPF de quem comprou. */
export function reservaSoParaLeitura<T extends Record<string, unknown>>(
  reserva: T,
  por: "email" | "placa",
): Omit<T, "customer_tax_id" | "customer_phone" | "customer_email" | "vehicle"> & {
  read_only: true;
  confirmed_by: "email" | "placa";
  note: string;
} {
  const { customer_tax_id: _c, customer_phone: _p, customer_email: _e, vehicle: _v, ...resto } = reserva;
  return {
    ...resto,
    read_only: true,
    confirmed_by: por,
    note:
      "Reserva de outra conta, confirmada pelo cliente. Só para consulta: alterar, cancelar ou pagar exige entrar em Minhas reservas com a conta da compra.",
  } as never;
}
