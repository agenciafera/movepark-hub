// Adapter Pagar.me (Core API v5) para a interface `PaymentGateway`.
// O Pagar.me só existe AQUI — o resto do código fala via `PaymentGateway`/`RecipientResult`.
//
// ⚠️ O CORPO EXATO de POST /recipients e a forma do link de KYC dependem da Recipients API doc
// (ainda a confirmar). A lógica isolada abaixo (base URL por chave, Basic auth, mapeamento de
// status, normalização de pendências, montagem do body) é testável sem rede; os campos de KYC
// completos (endereço, sócios, nascimento, etc.) são coletados em E1.3.

import type {
  AnticipationLimits,
  AnticipationRequest,
  AnticipationResult,
  AnticipationSettings,
  CardChargeInput,
  ChargeResult,
  ChargeStatus,
  GatewayOrder,
  GatewayPayable,
  PayablesResult,
  PaymentGateway,
  PixChargeInput,
  RecipientBalance,
  RecipientInput,
  RecipientKycAddress,
  RecipientKycPhone,
  RecipientRequirement,
  RecipientResult,
  RecipientStatus,
  RefundInput,
  RefundResult,
  SplitRule,
  TransferInput,
  TransferResult,
  TransferSettings,
  WithdrawalInput,
} from "./types.ts";
import { GatewayConfigError } from "./types.ts";

// Core API v5: host ÚNICO. O ambiente (teste vs produção) é definido pela CHAVE
// (sk_test_ vs sk_live_), não por host separado — `sdx-api` não atende a Core v5.
const CORE_BASE = "https://api.pagar.me/core/v5";

/** Base URL da Core API v5 (mesma para teste e produção; a chave define o ambiente). */
export function pagarmeBaseUrl(_secretKey: string): string {
  return CORE_BASE;
}

/** Basic auth do Pagar.me: secret key como usuário, senha vazia. */
export function pagarmeAuthHeader(secretKey: string): string {
  return "Basic " + btoa(`${secretKey}:`);
}

/**
 * Status normalizados em que a prova de vida (KYC) AINDA pode ser exigida — vale a pena consultar
 * o link. `active`/`refused`/`suspended`/`draft` não precisam (aprovado, recusado ou sem id).
 */
export function recipientCanNeedKyc(status: RecipientStatus): boolean {
  return status === "pending" || status === "action_required";
}

/** Mapeia o status cru do recebedor Pagar.me → status normalizado da ficha. */
export function mapRecipientStatus(raw: string | null | undefined): RecipientStatus {
  switch ((raw ?? "").toLowerCase()) {
    case "active":
      return "active";
    case "refused":
      return "refused";
    case "suspended":
    case "blocked":
    case "inactive":
      return "suspended";
    case "registration":
    case "affiliation":
    case "":
      return "pending";
    default:
      return "pending";
  }
}

/**
 * Normaliza pendências de KYC/verificação retornadas pelo gateway para `{code, message}`.
 * Defensivo: aceita as formas conhecidas (`kyc_details`, `verification`, `errors`) sem quebrar
 * se a doc trouxer outra. Filtra entradas vazias.
 */
export function normalizeRequirements(body: unknown): RecipientRequirement[] {
  const out: RecipientRequirement[] = [];
  if (!body || typeof body !== "object") return out;
  const b = body as Record<string, unknown>;

  const pushFrom = (arr: unknown) => {
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (typeof item === "string") {
        out.push({ code: "requirement", message: item });
      } else if (item && typeof item === "object") {
        const o = item as Record<string, unknown>;
        const message =
          (o.message as string) ?? (o.description as string) ?? (o.reason as string) ?? null;
        if (message) {
          out.push({ code: (o.code as string) ?? (o.type as string) ?? "requirement", message });
        }
      }
    }
  };

  // Formas conhecidas/plausíveis da v5.
  pushFrom(b.errors);
  const kyc = b.kyc_details as Record<string, unknown> | undefined;
  if (kyc) pushFrom(kyc.pending ?? kyc.requirements ?? kyc.errors);
  const verification = b.verification as Record<string, unknown> | undefined;
  if (verification) pushFrom(verification.pending ?? verification.requirements);

  return out;
}

/**
 * Normaliza a validade do link de prova de vida para ISO com offset.
 *
 * A doc do Pagar.me diz que o campo é `expiration_date`; o que chega de verdade é `expires_at`
 * (medido em produção em 30/07/2026), então aceita os dois. String sem fuso é tratada como UTC:
 * sem isso o `Date.parse` assumiria o fuso de quem roda e o contador de 20 minutos erraria em horas.
 */
export function parseKycExpiresAt(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const raw = b.expires_at ?? b.expiration_date;
  if (typeof raw !== "string" || !raw.trim()) return null;
  const s = raw.trim();
  const hasZone = /(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(s);
  const ms = Date.parse(hasZone ? s : `${s}Z`);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/** Extrai o link de verificação/KYC da resposta, se presente. */
export function extractKycUrl(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (typeof b.kyc_url === "string") return b.kyc_url;
  const kyc = b.kyc_details as Record<string, unknown> | undefined;
  if (kyc && typeof kyc.url === "string") return kyc.url;
  return null;
}

const undef = <T>(v: T | null | undefined): T | undefined => (v == null ? undefined : v);

/** DD/MM/AAAA → AAAA-MM-DD (founding_date do Pagar.me). Passa adiante se já não bater o formato. */
function brDateToIso(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const m = value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : value;
}

// O Pagar.me EXIGE complementary e reference_point no endereço do recebedor (mesmo quando o lote
// não tem). Como é quirk do gateway, resolvemos aqui (adapter, ADR-004) com um fallback não-vazio.
const orNa = (v: string | null | undefined): string =>
  typeof v === "string" && v.trim() ? v.trim() : "N/A";

// O Pagar.me limita o holder_name da conta a 30 caracteres — trunca (razão social longa não cabe).
function capHolderName(v: string | null | undefined): string | undefined {
  if (v == null) return undefined;
  const s = String(v).trim();
  return s.length > 30 ? s.slice(0, 30).trim() : s;
}

function mapAddress(a: RecipientKycAddress | null | undefined) {
  if (!a) return undefined;
  return {
    street: undef(a.street),
    complementary: orNa(a.complement),
    street_number: undef(a.street_number),
    neighborhood: undef(a.neighborhood),
    city: undef(a.city),
    state: undef(a.state),
    zip_code: undef(a.zip_code),
    reference_point: orNa(a.reference_point),
  };
}

function mapPhones(p: RecipientKycPhone | null | undefined) {
  if (!p || (!p.ddd && !p.number)) return undefined;
  return [{ ddd: undef(p.ddd), number: undef(p.number), type: "mobile" }];
}

/**
 * Monta o corpo de POST /recipients a partir dos dados agnósticos.
 * Para PJ (cnpj) com KYC coletado (E1.3), monta o register_information completo (endereço,
 * telefone, faturamento, fundação, tipo societário e representante legal). Sem KYC, faz o corpo
 * mínimo — o gateway então responde com pendências (`requirements`), que é o fluxo de verificação.
 */
export function buildCreateRecipientBody(input: RecipientInput): Record<string, unknown> {
  const isCompany = input.documentType === "cnpj";
  const k = input.kyc;

  const register: Record<string, unknown> = isCompany
    ? {
        type: "corporation",
        company_name: undef(k?.trade_name) ?? undef(input.legalName),
        trading_name: undef(input.legalName),
        email: undef(k?.email) ?? undef(input.email),
        document: undef(input.document),
        annual_revenue: undef(k?.annual_revenue),
        corporation_type: undef(k?.corporation_type),
        founding_date: brDateToIso(k?.founding_date),
        main_address: mapAddress(k?.address),
        phone_numbers: mapPhones(k?.phone),
        managing_partners: k?.representative
          ? [
              {
                name: undef(k.representative.name),
                email: undef(k.representative.email),
                document: undef(k.representative.document),
                type: "individual",
                birthdate: undef(k.representative.birthdate),
                monthly_income: undef(k.representative.monthly_income),
                professional_occupation: undef(k.representative.professional_occupation),
                mother_name: undef(k.representative.mother_name),
                self_declared_legal_representative: undef(
                  k.representative.self_declared_legal_representative,
                ),
                address: mapAddress(k.representative.address),
                phone_numbers: mapPhones(k.representative.phone),
              },
            ]
          : undefined,
      }
    : {
        type: "individual",
        name: undef(input.legalName) ?? undef(input.holderName),
        email: undef(k?.email) ?? undef(input.email),
        document: undef(input.document),
      };

  const t = input.transferSettings;
  const a = input.anticipationSettings;
  return {
    code: input.externalCode,
    register_information: register,
    default_bank_account: {
      holder_name: capHolderName(input.holderName),
      holder_type: isCompany ? "company" : "individual",
      holder_document: undef(input.holderDocument) ?? undef(input.document),
      bank: undef(input.bank.code),
      branch_number: undef(input.bank.branchNumber),
      branch_check_digit: undef(input.bank.branchCheckDigit),
      account_number: undef(input.bank.accountNumber),
      account_check_digit: undef(input.bank.accountCheckDigit),
      type: undef(input.bank.type),
    },
    // Cadência de saque agregada (E0.3.3) — só quando configurado (empresa ?? global).
    transfer_settings: t
      ? { transfer_enabled: t.enabled, transfer_interval: t.interval, transfer_day: t.day }
      : undefined,
    // Antecipação automática (E0.3.3) — só quando habilitada (requer liberação Pagar.me).
    automatic_anticipation_settings: a?.enabled
      ? {
          enabled: true,
          type: a.type,
          volume_percentage: a.volumePercentage,
          ...(a.delay != null ? { delay: a.delay } : {}),
          ...(a.days && a.days.length ? { days: a.days } : {}),
        }
      : undefined,
  };
}

/** Constrói o `RecipientResult` normalizado a partir da resposta crua do gateway. */
export function buildRecipientResult(httpStatus: number, body: unknown): RecipientResult {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const rawStatus = (b.status as string) ?? null;
  const kycUrl = extractKycUrl(body);
  const requirements = normalizeRequirements(body);
  let status = mapRecipientStatus(rawStatus);
  // Se o gateway pede verificação (link de KYC ou pendências) e ainda não recusou/ativou,
  // a ficha exige ação do parceiro.
  if ((kycUrl || requirements.length > 0) && (status === "pending")) {
    status = "action_required";
  }
  return {
    externalId: (b.id as string) ?? null,
    status,
    rawStatus,
    kycUrl,
    kycExpiresAt: null,
    requirements,
    raw: body,
    httpStatus,
    anticipationSettings: readAnticipationSettings(body),
  };
}

// ── Cobrança PIX com split ──────────────────────────────────────────────────

/** Mapeia o status cru (order/charge/last_transaction) → status normalizado da cobrança. */
export function mapChargeStatus(raw: string | null | undefined): ChargeStatus {
  switch ((raw ?? "").toLowerCase()) {
    case "paid":
      return "paid";
    case "canceled":
    case "cancelled":
      return "canceled";
    case "refunded":
    case "pending_refund":
      return "refunded";
    case "failed":
    case "with_error":
    case "not_authorized":
      return "failed";
    // Cartão em análise/antifraude = dinheiro comprometido (habilita a blindagem do cron, ADR-005).
    // NÃO inclui `waiting_payment` (PIX ocioso) — esse fica em `pending` e continua expirando.
    case "authorized":
    case "analyzing":
    case "in_analysis":
    case "pending_review":
      return "authorized";
    case "pending":
    case "processing":
    case "waiting_payment":
    case "created":
    case "":
      return "pending";
    default:
      return "pending";
  }
}

/** Monta o corpo de POST /orders com PIX + split. */
export function buildOrderBody(input: PixChargeInput): Record<string, unknown> {
  return {
    code: input.externalCode,
    customer: {
      name: input.customer.name,
      email: input.customer.email,
      document: input.customer.document ?? undefined,
      type: input.customer.type,
      phones: input.customer.phone
        ? {
            mobile_phone: {
              country_code: "55",
              area_code: input.customer.phone.ddd,
              number: input.customer.phone.number,
            },
          }
        : undefined,
    },
    items: input.items.map((i) => ({
      amount: i.amount,
      description: i.description,
      quantity: i.quantity,
      // Obrigatório no cartão (o adquirente recusa com 412 sem ele); inofensivo no PIX.
      code: i.code ?? input.externalCode,
    })),
    payments: [
      {
        payment_method: "pix",
        pix: { expires_in: input.expiresInSeconds },
        // Sem split, a chave sai do corpo. Mandar `split: []` não é equivalente: a API valida o
        // array e recusa. Ausente = o valor cai inteiro na conta da chave de API (custódia).
        ...(input.split?.length ? { split: mapGatewaySplit(input.split) } : {}),
      },
    ],
    metadata: input.metadata,
  };
}

/**
 * Corpo de `DELETE /charges/{id}`. Sem nada = estorno total seguindo o split da captura. Com
 * `split`, a Pagar.me estorna de quem a regra disser ("cancelar cobrança com split"): é assim que
 * o estorno sai 100% do master e a perna do parceiro vira dívida no razão (E0.3.5). `role` não vai
 * ao gateway: `mapGatewaySplit` só emite os campos dele.
 */
export function buildRefundBody(
  input: Pick<RefundInput, "amountCents" | "split">,
): Record<string, unknown> | undefined {
  const body: Record<string, unknown> = {};
  if (input.amountCents != null) body.amount = input.amountCents;
  if (input.split?.length) body.split = mapGatewaySplit(input.split);
  return Object.keys(body).length ? body : undefined;
}

/** Mapeia SplitRule[] (agnóstico) → o formato `split[]` do Pagar.me. */
function mapGatewaySplit(split: SplitRule[]) {
  return split.map((s) => ({
    amount: s.amount,
    type: s.type,
    recipient_id: s.recipientId,
    options: {
      liable: s.liable,
      charge_processing_fee: s.chargeProcessingFee,
      charge_remainder_fee: s.chargeRemainderFee,
    },
  }));
}

/** Monta o body do POST /orders para CARTÃO de crédito (parcelado) com split. */
export function buildCardOrderBody(input: CardChargeInput): Record<string, unknown> {
  // Cartão novo → token (single-use); cartão salvo → card_id; Google Pay → payload cifrado, que a
  // Pagar.me decifra (doc "Google Pay™" da API v5). O endereço da carteira vai em `customer.address`.
  const gp = input.card.googlePay;
  const cardRef = gp
    ? {
        payload: {
          type: "google_pay",
          google_pay: {
            signature: gp.signature,
            intermediate_signing_key: {
              signed_key: gp.intermediateSigningKey.signedKey,
              signatures: gp.intermediateSigningKey.signatures,
            },
            version: gp.protocolVersion,
            signed_message: gp.signedMessage,
            merchant_identifier: gp.merchantIdentifier,
          },
        },
      }
    : input.card.cardId
    ? { card_id: input.card.cardId }
    : {
        card: {
          token: input.card.cardToken,
          // O endereço não entra no token; sem ele aqui o antifraude recusa o pedido.
          ...(input.billingAddress ? { billing_address: input.billingAddress } : {}),
        },
      };
  return {
    code: input.externalCode,
    // IP e endereço do cliente alimentam o antifraude. Sem eles, de 20/10 a 03/11/2026 o banco
    // aprovou e o antifraude da Pagar.me reprovou 11 de 13 reservas.
    ...(input.ip ? { ip: input.ip } : {}),
    customer: {
      name: input.customer.name,
      email: input.customer.email,
      document: input.customer.document ?? undefined,
      type: input.customer.type,
      phones: input.customer.phone
        ? {
            mobile_phone: {
              country_code: "55",
              area_code: input.customer.phone.ddd,
              number: input.customer.phone.number,
            },
          }
        : undefined,
      ...(input.billingAddress ? { address: input.billingAddress } : {}),
    },
    items: input.items.map((i) => ({
      amount: i.amount,
      description: i.description,
      quantity: i.quantity,
      // Obrigatório no cartão (o adquirente recusa com 412 sem ele); inofensivo no PIX.
      code: i.code ?? input.externalCode,
    })),
    payments: [
      {
        payment_method: "credit_card",
        credit_card: {
          installments: input.installments,
          statement_descriptor: input.statementDescriptor ?? "MOVEPARK",
          ...cardRef,
        },
        // O split mora em `payments[].split`, como no PIX. Dentro de `credit_card` a Pagar.me
        // ignora em silêncio: a cobrança passa e o valor inteiro cai no master (medido no
        // MP-6CFA4B, 17/09/2026). Sem split a chave é omitida, nunca enviada vazia.
        ...(input.split?.length ? { split: mapGatewaySplit(input.split) } : {}),
      },
    ],
    metadata: input.metadata,
  };
}

/** Extrai o ChargeResult normalizado da resposta de order do Pagar.me. */
export function buildChargeResult(httpStatus: number, body: unknown): ChargeResult {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const charges = Array.isArray(b.charges) ? (b.charges as Record<string, unknown>[]) : [];
  const charge = charges[0] ?? {};
  const tx = (charge.last_transaction ?? {}) as Record<string, unknown>;
  const status = mapChargeStatus(
    (b.status as string) ?? (charge.status as string) ?? (tx.status as string),
  );
  return {
    orderId: (b.id as string) ?? null,
    chargeId: (charge.id as string) ?? null,
    status,
    qrCode: (tx.qr_code as string) ?? null,
    qrCodeUrl: (tx.qr_code_url as string) ?? null,
    expiresAt: (tx.expires_at as string) ?? null,
    raw: body,
    httpStatus,
  };
}

/**
 * Lista de `GET /orders?code=...` → pedidos normalizados. A v5 devolve `{ data: [...] }`; cada item
 * é a mesma order do POST, então o `ChargeResult` sai do mesmo `buildChargeResult`.
 */
export function buildOrderList(httpStatus: number, body: unknown): GatewayOrder[] {
  if (httpStatus < 200 || httpStatus >= 300) return [];
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const rows = Array.isArray(b.data) ? (b.data as Record<string, unknown>[]) : [];
  return rows.map((o) => {
    const charge = (Array.isArray(o.charges) ? (o.charges as Record<string, unknown>[])[0] : null) ?? {};
    const amount = Number(o.amount ?? charge.amount);
    return {
      ...buildChargeResult(httpStatus, o),
      createdAt: (o.created_at as string) ?? null,
      amountCents: Number.isFinite(amount) ? amount : null,
      paymentMethod: (charge.payment_method as string) ?? null,
    };
  });
}

/** Query de `GET /orders` por código, só os pedidos desde `createdSinceIso`. */
export function orderSearchPath(code: string, createdSinceIso: string): string {
  const q = new URLSearchParams({ code, created_since: createdSinceIso, size: "20" });
  return `/orders?${q.toString()}`;
}

/**
 * Extrai o RefundResult da resposta de DELETE /charges/{id}. Diferente de `buildChargeResult`,
 * o corpo aqui é UM charge (`{ id, status, amount, last_transaction }`), não uma order com `charges[]`.
 */
export function buildRefundResult(httpStatus: number, body: unknown): RefundResult {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const tx = (b.last_transaction ?? {}) as Record<string, unknown>;
  // A recusa do estorno vem dentro de um 200: a cobrança segue `paid` e a transação de
  // cancelamento nasce `failed` com o motivo em gateway_response. Sem olhar a transação, o
  // cancelamento seguia como "estorno pendente" e o cliente ficava sem devolução (MP-6CFA4B).
  const gr = (tx.gateway_response ?? {}) as Record<string, unknown>;
  const errors = Array.isArray(gr.errors) ? gr.errors : [];
  const failureMessages = errors
    .map((e) => (e && typeof e === "object" ? (e as Record<string, unknown>).message : null))
    .filter((m): m is string => typeof m === "string" && m.trim().length > 0);
  const txFailed = tx.operation_type === "cancel" && String(tx.status ?? "").toLowerCase() === "failed";
  const status = txFailed ? "failed" : mapChargeStatus((b.status as string) ?? (tx.status as string));
  return {
    chargeId: (b.id as string) ?? null,
    status,
    refundedAmountCents: typeof b.amount === "number" ? (b.amount as number) : null,
    ...(txFailed ? { failureMessages } : {}),
    raw: body,
    httpStatus,
  };
}

// ── Antecipação (E0.3.14) ───────────────────────────────────────────────────

const numOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const strOrNull = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

export function buildAnticipationResult(httpStatus: number, body: unknown): AnticipationResult {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  return {
    id: strOrNull(b.id),
    status: strOrNull(b.status),
    type: strOrNull(b.type),
    amountCents: numOrNull(b.amount),
    anticipationFeeCents: numOrNull(b.anticipation_fee),
    feeCents: numOrNull(b.fee),
    paymentDate: strOrNull(b.payment_date),
    timeframe: strOrNull(b.timeframe),
    raw: body,
    httpStatus,
  };
}

export function buildAnticipationLimits(httpStatus: number, body: unknown): AnticipationLimits {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const max = (b.maximum && typeof b.maximum === "object" ? b.maximum : {}) as Record<string, unknown>;
  return {
    maxAmountCents: numOrNull(max.amount),
    maxAnticipationFeeCents: numOrNull(max.anticipation_fee),
    raw: body,
    httpStatus,
  };
}

/** Lê `automatic_anticipation_settings` da resposta do recebedor. A Pagar.me às vezes manda texto. */
export function readAnticipationSettings(body: unknown): AnticipationSettings | null {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const s = b.automatic_anticipation_settings as Record<string, unknown> | undefined;
  if (!s || typeof s !== "object") return null;
  const days = Array.isArray(s.days)
    ? (s.days as unknown[]).filter((d): d is number => typeof d === "number")
    : null;
  return {
    enabled: s.enabled === true || s.enabled === "true",
    type: strOrNull(s.type) ?? "full",
    volumePercentage: Number(s.volume_percentage ?? 0) || 0,
    delay: s.delay == null || s.delay === "null" ? null : Number(s.delay),
    days: days && days.length ? days : null,
  };
}

// ── Recebíveis (GET /payables) ──────────────────────────────────────────────

/**
 * Normaliza a resposta de `GET /payables`. Um recebível por PARCELA e por recebedor, e é o único
 * lugar da API onde a taxa do gateway aparece (a order e a charge não trazem).
 */
export function buildPayablesResult(httpStatus: number, body: unknown): PayablesResult {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const rows = Array.isArray(b.data) ? (b.data as Record<string, unknown>[]) : [];
  const num = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  const str = (v: unknown): string | null => {
    if (typeof v === "string" && v.trim()) return v;
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
    return null;
  };
  return {
    payables: rows.map((r) => ({
      id: str(r.id),
      chargeId: str(r.charge_id),
      recipientId: str(r.recipient_id),
      amountCents: num(r.amount),
      feeCents: num(r.fee),
      anticipationFeeCents: num(r.anticipation_fee),
      fraudCoverageFeeCents: num(r.fraud_coverage_fee),
      type: str(r.type),
      status: str(r.status),
      installment: num(r.installment),
      paymentDate: str(r.payment_date),
    })),
    raw: body,
    httpStatus,
  };
}

// ── Repasse entre recebedores + saldo ───────────────────────────────────────

/**
 * Corpo de `POST /transfers` para REPASSE. A mesma rota faz saque quando o corpo traz
 * `recipient_id`, e aí o destino é a conta bancária do recebedor. Aqui a chave `recipient_id`
 * nunca aparece: este caminho só move dinheiro entre recebedores.
 *
 * A chave de idempotência NÃO entra no corpo; ela vai no header `Idempotency-Key`.
 */
export function buildTransferBody(input: TransferInput): Record<string, unknown> {
  return {
    amount: input.amountCents,
    source_id: input.sourceRecipientId,
    target_id: input.targetRecipientId,
    ...(input.metadata ? { metadata: input.metadata } : {}),
  };
}

/**
 * Corpo de `POST /transfers` para SAQUE: com `recipient_id` o destino é a conta bancária do
 * recebedor. É a outra cara da mesma rota do repasse (que usa source/target).
 */
export function buildWithdrawalBody(input: WithdrawalInput): Record<string, unknown> {
  return {
    amount: input.amountCents,
    recipient_id: input.recipientId,
    ...(input.metadata ? { metadata: input.metadata } : {}),
  };
}

/**
 * O que a adquirente/emissor disse numa cobrança de cartão que falhou: `gateway_response.code` e
 * as mensagens. Código 412 (ou 4xx de validação) é erro NOSSO no pedido, não recusa do emissor,
 * e o cliente não pode ler "cartão recusado" para isso.
 */
export function chargeFailureDetail(raw: unknown): { code: string | null; messages: string[]; integrationError: boolean; antifraudReproved: boolean } {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const charges = Array.isArray(r.charges) ? r.charges : [];
  const tx = ((charges[0] as Record<string, unknown> | undefined)?.last_transaction ?? {}) as Record<string, unknown>;
  const gr = (tx.gateway_response ?? {}) as Record<string, unknown>;
  const code = typeof gr.code === "string" ? gr.code : typeof gr.code === "number" ? String(gr.code) : null;
  const errors = Array.isArray(gr.errors) ? gr.errors : [];
  const messages = errors
    .map((e) => (e && typeof e === "object" ? (e as Record<string, unknown>).message : null))
    .filter((m): m is string => typeof m === "string" && m.trim().length > 0);
  const integrationError = code === "412" || code === "400" || code === "422";
  // O banco pode aprovar ("0000 Transação aprovada") e o ANTIFRAUDE da Pagar.me reprovar em
  // seguida: a transação volta `not_authorized` com antifraud_response.status = "reproved". Não é
  // recusa do emissor, e trocar de cartão raramente resolve (medido em 18/09/2026, três seguidas).
  const af = (tx.antifraud_response ?? {}) as Record<string, unknown>;
  const antifraudReproved = String(af.status ?? "").toLowerCase() === "reproved";
  return { code, messages, integrationError, antifraudReproved };
}

/**
 * Qual dado do cartão o adquirente recusou, quando o erro de integração aponta um campo do cartão
 * (ex.: "invalid_parameter | cvv | Formato inválido.", MP-2356FD, 10/10/2026). É erro do que o
 * cliente digitou, não nosso: a tela tem que dizer o que corrigir, não "tente em alguns minutos".
 */
export function invalidCardField(messages: string[]): "cvv" | "expiry" | "holder" | null {
  const texto = messages.join(" ").toLowerCase();
  if (/\bcvv\b|security_code/.test(texto)) return "cvv";
  if (/exp_(month|year)/.test(texto)) return "expiry";
  if (/holder_name/.test(texto)) return "holder";
  return null;
}

/** Normaliza a resposta de `POST /transfers`. Id vem numérico na v5. */
export function buildTransferResult(httpStatus: number, body: unknown): TransferResult {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const id = b.id;
  return {
    transferId:
      typeof id === "string" && id.trim()
        ? id
        : typeof id === "number" && Number.isFinite(id)
          ? String(id)
          : null,
    status: typeof b.status === "string" ? b.status : null,
    amountCents: typeof b.amount === "number" && Number.isFinite(b.amount) ? b.amount : null,
    sourceId: typeof b.source_id === "string" ? b.source_id : null,
    targetId: typeof b.target_id === "string" ? b.target_id : null,
    feeCents: typeof b.fee === "number" && Number.isFinite(b.fee) ? b.fee : null,
    fundingEstimatedDate: gatewayDateToIso(b.funding_estimated_date),
    fundingDate: gatewayDateToIso(b.funding_date),
    bankResponse: typeof b.bank_response === "string" && b.bank_response.trim() ? b.bank_response : null,
    raw: body,
    httpStatus,
  };
}

/**
 * Data do gateway em ISO. A doc do objeto transferência declara `funding_date` como inteiro e
 * `funding_estimated_date` como ISO; na prática os dois chegam como string ISO. Aceita os dois
 * (inteiro = epoch em segundos ou milissegundos) e devolve null para o que não é data.
 */
export function gatewayDateToIso(v: unknown): string | null {
  if (typeof v === "string" && v.trim()) {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  if (typeof v === "number" && Number.isFinite(v) && v > 0) {
    const ms = v < 1e11 ? v * 1000 : v;
    return new Date(ms).toISOString();
  }
  return null;
}

/**
 * Normaliza `GET /recipients/{id}/balance`. Campo ausente vira null, não zero: no pré-voo do
 * repasse, "não sei o saldo" e "saldo zero" levam a decisões diferentes.
 */
export function buildBalanceResult(httpStatus: number, body: unknown): RecipientBalance {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const num = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  return {
    availableCents: num(b.available_amount),
    waitingFundsCents: num(b.waiting_funds_amount),
    transferredCents: num(b.transferred_amount),
    raw: body,
    httpStatus,
  };
}

export class PagarmeGateway implements PaymentGateway {
  readonly provider = "pagarme";
  private readonly secretKey: string;

  constructor(secretKey: string | undefined) {
    if (!secretKey) {
      throw new GatewayConfigError("PAGARME_SECRET_KEY ausente — configure o secret no Supabase.");
    }
    this.secretKey = secretKey;
  }

  private async request(method: string, path: string, body?: unknown): Promise<RecipientResult> {
    const res = await fetch(`${pagarmeBaseUrl(this.secretKey)}${path}`, {
      method,
      headers: {
        Authorization: pagarmeAuthHeader(this.secretKey),
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    let parsed: unknown = null;
    try {
      parsed = await res.json();
    } catch {
      parsed = null;
    }
    return buildRecipientResult(res.status, parsed);
  }

  /**
   * Gera o link de Prova de Vida (KYC) — POST /recipients/{id}/kyc_link.
   * Só existe quando o recebedor precisa da prova de vida; se não precisar (ex.: staging
   * aprovado automaticamente), o gateway responde 404 e devolvemos null.
   */
  private async fetchKycLink(
    externalId: string,
  ): Promise<{ url: string | null; expiresAt: string | null; httpStatus: number; body: unknown }> {
    const res = await fetch(
      `${pagarmeBaseUrl(this.secretKey)}/recipients/${externalId}/kyc_link`,
      {
        method: "POST",
        headers: {
          Authorization: pagarmeAuthHeader(this.secretKey),
          "Content-Type": "application/json",
        },
      },
    );
    const raw = await res.text();
    let body: unknown = raw.slice(0, 1000);
    try {
      body = JSON.parse(raw);
    } catch {
      // resposta não-JSON: guarda o texto cru truncado
    }
    if (!res.ok) {
      // 404 = prova de vida não aplicável; 400 = sem id. Loga porque um link que não vem
      // deixa o parceiro travado sem sinal nenhum na UI.
      console.error("[pagarme] kyc_link falhou", res.status, raw.slice(0, 500));
      return { url: null, expiresAt: null, httpStatus: res.status, body };
    }
    const url = (body as { url?: string } | null)?.url ?? null;
    if (!url) console.error("[pagarme] kyc_link sem url", res.status, raw.slice(0, 500));
    return { url, expiresAt: parseKycExpiresAt(body), httpStatus: res.status, body };
  }

  /**
   * Se o recebedor não está aprovado, tenta anexar o link de prova de vida. A tentativa fica
   * registrada em `raw.kyc_link_attempt` — sem isso, uma falha aqui some (o link nunca aparece
   * pro parceiro e não sobra rastro nenhum no `payout_recipient_event`).
   */
  private async withKycLink(result: RecipientResult): Promise<RecipientResult> {
    if (!result.externalId || !recipientCanNeedKyc(result.status)) return result;
    const attempt = await this.fetchKycLink(result.externalId);
    const raw =
      result.raw && typeof result.raw === "object"
        ? { ...(result.raw as Record<string, unknown>), kyc_link_attempt: attempt }
        : result.raw;
    if (!attempt.url) return { ...result, raw };
    return {
      ...result,
      raw,
      kycUrl: attempt.url,
      kycExpiresAt: attempt.expiresAt,
      status: "action_required",
    };
  }

  async createRecipient(input: RecipientInput): Promise<RecipientResult> {
    const result = await this.request("POST", "/recipients", buildCreateRecipientBody(input));
    return this.withKycLink(result);
  }

  async getRecipient(
    externalId: string,
    opts?: { kycLink?: boolean },
  ): Promise<RecipientResult> {
    const result = await this.request("GET", `/recipients/${externalId}`);
    // Emitir link tem efeito colateral no gateway (invalida o anterior), então quem só quer ler
    // o status passa `kycLink: false`.
    if (opts?.kycLink === false) return result;
    return this.withKycLink(result);
  }

  async updateTransferSettings(
    externalId: string,
    settings: TransferSettings,
  ): Promise<RecipientResult> {
    return this.request("PATCH", `/recipients/${externalId}/transfer-settings`, {
      transfer_enabled: settings.enabled,
      transfer_interval: settings.interval,
      transfer_day: settings.day,
    });
  }

  async updateAnticipationSettings(
    externalId: string,
    settings: AnticipationSettings,
  ): Promise<RecipientResult> {
    const body: Record<string, unknown> = {
      enabled: settings.enabled,
      type: settings.type,
      volume_percentage: settings.volumePercentage,
    };
    if (settings.delay != null) body.delay = settings.delay;
    if (settings.days && settings.days.length) body.days = settings.days;
    return this.request(
      "PATCH",
      `/recipients/${externalId}/automatic-anticipation-settings`,
      body,
    );
  }

  private async rawFetch(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<{ httpStatus: number; parsed: unknown }> {
    const res = await fetch(`${pagarmeBaseUrl(this.secretKey)}${path}`, {
      method,
      headers: {
        Authorization: pagarmeAuthHeader(this.secretKey),
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    let parsed: unknown = null;
    try {
      parsed = await res.json();
    } catch {
      parsed = null;
    }
    return { httpStatus: res.status, parsed };
  }

  private async charge(method: string, path: string, body?: unknown): Promise<ChargeResult> {
    const { httpStatus, parsed } = await this.rawFetch(method, path, body);
    return buildChargeResult(httpStatus, parsed);
  }

  /**
   * POST /orders com `Idempotency-Key`. Até 25/11/2026 o pedido ia sem a chave (só o repasse e o
   * saque mandavam). Erro de rede não lança: vira `httpStatus: 0`, porque o pedido pode ter chegado
   * ao gateway, e quem chama trata 0 e 5xx do mesmo jeito, como resultado desconhecido.
   */
  private async createOrder(body: Record<string, unknown>, idempotencyKey: string): Promise<ChargeResult> {
    let res: Response;
    try {
      res = await fetch(`${pagarmeBaseUrl(this.secretKey)}/orders`, {
        method: "POST",
        headers: {
          Authorization: pagarmeAuthHeader(this.secretKey),
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(body),
      });
    } catch (e) {
      return buildChargeResult(0, { message: e instanceof Error ? e.message : "erro de rede" });
    }
    let parsed: unknown = null;
    try {
      parsed = await res.json();
    } catch {
      parsed = null;
    }
    return buildChargeResult(res.status, parsed);
  }

  createPixCharge(input: PixChargeInput): Promise<ChargeResult> {
    return this.createOrder(buildOrderBody(input), input.idempotencyKey ?? crypto.randomUUID());
  }

  createCardCharge(input: CardChargeInput): Promise<ChargeResult> {
    return this.createOrder(buildCardOrderBody(input), input.idempotencyKey ?? crypto.randomUUID());
  }

  getCharge(orderId: string): Promise<ChargeResult> {
    return this.charge("GET", `/orders/${orderId}`);
  }

  async findOrdersByCode(code: string, createdSinceIso: string): Promise<GatewayOrder[]> {
    try {
      const { httpStatus, parsed } = await this.rawFetch("GET", orderSearchPath(code, createdSinceIso));
      return buildOrderList(httpStatus, parsed);
    } catch (e) {
      console.error("[pagarme] busca de pedidos por código falhou:", code, e instanceof Error ? e.message : e);
      return [];
    }
  }

  /**
   * Estorna a cobrança: DELETE /charges/{chargeId}. `amount` só no estorno parcial. Sem `split`,
   * a Pagar.me segue o split da captura e debita o parceiro; com `split` (E0.3.5), estorna de quem
   * a regra disser, e é assim que o estorno sai 100% do master. PIX devolve ao pagador
   * automaticamente (não precisa de bank_account, ao contrário do boleto).
   */
  async refundCharge({ chargeId, amountCents, split }: RefundInput): Promise<RefundResult> {
    const body = buildRefundBody({ amountCents, split });
    const { httpStatus, parsed } = await this.rawFetch("DELETE", `/charges/${chargeId}`, body);
    return buildRefundResult(httpStatus, parsed);
  }

  /**
   * Recebíveis de uma cobrança. `size=1000` cobre qualquer parcelamento (teto de 24) sem precisar
   * paginar; a paginação por `page` está sendo descontinuada em favor de `forward_cursor`, e não
   * chegamos perto do limite.
   */
  /**
   * Repasse ao parceiro. O header `Idempotency-Key` é o que impede um retry de virar transferência
   * duplicada, e a rota tem rate limit apertado (7), então quem chama não faz lote.
   */
  async createTransfer(input: TransferInput): Promise<TransferResult> {
    const res = await fetch(`${pagarmeBaseUrl(this.secretKey)}/transfers`, {
      method: "POST",
      headers: {
        Authorization: pagarmeAuthHeader(this.secretKey),
        "Content-Type": "application/json",
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify(buildTransferBody(input)),
    });
    let parsed: unknown = null;
    try {
      parsed = await res.json();
    } catch {
      parsed = null;
    }
    return buildTransferResult(res.status, parsed);
  }

  /** Saque para o banco do recebedor. Mesma rota, mesmo header de idempotência do repasse. */
  async createWithdrawal(input: WithdrawalInput): Promise<TransferResult> {
    const res = await fetch(`${pagarmeBaseUrl(this.secretKey)}/transfers`, {
      method: "POST",
      headers: {
        Authorization: pagarmeAuthHeader(this.secretKey),
        "Content-Type": "application/json",
        "Idempotency-Key": input.idempotencyKey,
      },
      body: JSON.stringify(buildWithdrawalBody(input)),
    });
    let parsed: unknown = null;
    try {
      parsed = await res.json();
    } catch {
      parsed = null;
    }
    return buildTransferResult(res.status, parsed);
  }

  /**
   * Relê a transferência (`GET /transfers/{id}`). É a rede de segurança do repasse: nenhum evento
   * `transfer.*` chegou ao webhook em toda a história da conta, então o status não pode depender dele.
   */
  async getTransfer(transferId: string): Promise<TransferResult> {
    const { httpStatus, parsed } = await this.rawFetch(
      "GET",
      `/transfers/${encodeURIComponent(transferId)}`,
    );
    return buildTransferResult(httpStatus, parsed);
  }

  /** Saldo é POR RECEBEDOR: `GET /balance` no nível da conta responde 404. */
  async getRecipientBalance(recipientId: string): Promise<RecipientBalance> {
    const { httpStatus, parsed } = await this.rawFetch(
      "GET",
      `/recipients/${encodeURIComponent(recipientId)}/balance`,
    );
    return buildBalanceResult(httpStatus, parsed);
  }

  async listPayables(chargeId: string): Promise<PayablesResult> {
    const { httpStatus, parsed } = await this.rawFetch(
      "GET",
      `/payables?charge_id=${encodeURIComponent(chargeId)}&size=1000`,
    );
    return buildPayablesResult(httpStatus, parsed);
  }

  /** O `timeframe` é obrigatório na consulta (medido em 13/11/2026: sem ele, 422). */
  async getAnticipationLimits(recipientId: string, timeframe: "start" | "end" = "start"): Promise<AnticipationLimits> {
    const { httpStatus, parsed } = await this.rawFetch(
      "GET",
      `/recipients/${encodeURIComponent(recipientId)}/bulk_anticipations/limits?timeframe=${timeframe}`,
    );
    return buildAnticipationLimits(httpStatus, parsed);
  }

  async simulateAnticipation(input: AnticipationRequest): Promise<AnticipationResult> {
    const { httpStatus, parsed } = await this.rawFetch(
      "POST",
      `/recipients/${encodeURIComponent(input.recipientId)}/bulk_anticipations/simulate`,
      { timeframe: input.timeframe, requested_amount: input.requestedCents },
    );
    return buildAnticipationResult(httpStatus, parsed);
  }

  async createAnticipation(input: AnticipationRequest): Promise<AnticipationResult> {
    const body: Record<string, unknown> = {
      timeframe: input.timeframe,
      requested_amount: input.requestedCents,
      automatic_transfer: false,
    };
    if (input.paymentDate) body.payment_date = input.paymentDate;
    const { httpStatus, parsed } = await this.rawFetch(
      "POST",
      `/recipients/${encodeURIComponent(input.recipientId)}/bulk_anticipations`,
      body,
    );
    return buildAnticipationResult(httpStatus, parsed);
  }

  async listAnticipations(recipientId: string): Promise<AnticipationResult[]> {
    const { httpStatus, parsed } = await this.rawFetch(
      "GET",
      `/recipients/${encodeURIComponent(recipientId)}/bulk_anticipations?size=100`,
    );
    const b = (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown>;
    const rows = Array.isArray(b.data) ? (b.data as unknown[]) : [];
    return rows.map((r) => buildAnticipationResult(httpStatus, r));
  }
}
