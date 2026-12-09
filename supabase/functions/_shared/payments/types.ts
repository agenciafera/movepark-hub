// Camada de abstração de gateway de pagamento (ADR-004).
// O domínio fala SEMPRE com estas interfaces — nunca com o SDK/HTTP de um gateway específico.
// Trocar de gateway = escrever um novo adapter que implementa `PaymentGateway`, sem tocar no domínio.
//
// Escopo desta etapa (E0.1.1): apenas o ciclo de RECEBEDOR (recipient). As operações de cobrança
// (createCharge/refund) entram em E0.1.2/.3 — a interface já reserva o lugar delas.

/** Status normalizado da ficha do recebedor — espelha o enum SQL `payout_recipient_status`. */
export type RecipientStatus =
  | "draft"
  | "pending"
  | "action_required"
  | "active"
  | "refused"
  | "suspended";

/** Pendência normalizada (o que falta o parceiro resolver), pronta para exibir. */
export interface RecipientRequirement {
  code: string;
  message: string;
}

/** Telefone no formato do gateway (DDD + número). */
export interface RecipientKycPhone {
  ddd?: string | null;
  number?: string | null;
}

/** Endereço (espelha `kyc_details.address`). */
export interface RecipientKycAddress {
  zip_code?: string | null;
  street?: string | null;
  street_number?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  reference_point?: string | null;
}

/** Representante legal (managing_partner) — espelha `kyc_details.representative`. */
export interface RecipientKycRepresentative {
  name?: string | null;
  document?: string | null;
  email?: string | null;
  birthdate?: string | null; // DD/MM/AAAA (como o Pagar.me espera)
  monthly_income?: number | null; // reais (int)
  professional_occupation?: string | null;
  mother_name?: string | null;
  self_declared_legal_representative?: boolean | null;
  phone?: RecipientKycPhone | null;
  address?: RecipientKycAddress | null;
}

/** register_information além de banco/identidade — espelha `company_payout_account.kyc_details`. */
export interface RecipientKyc {
  email?: string | null;
  trade_name?: string | null; // nome fantasia (company_name)
  annual_revenue?: number | null; // reais (int)
  founding_date?: string | null; // DD/MM/AAAA
  corporation_type?: string | null;
  phone?: RecipientKycPhone | null;
  address?: RecipientKycAddress | null;
  representative?: RecipientKycRepresentative | null;
}

/** Dados agnósticos de repasse do parceiro (vêm de `company_payout_account`). */
export interface RecipientInput {
  /** Referência estável no nosso lado (company_id) — vai como `code` no gateway. */
  externalCode: string;
  legalName: string | null;
  document: string | null;
  documentType: "cnpj" | "cpf" | null;
  email?: string | null;
  bank: {
    code: string | null;
    branchNumber: string | null;
    branchCheckDigit: string | null;
    accountNumber: string | null;
    accountCheckDigit: string | null;
    type: "checking" | "savings" | null;
  };
  holderName: string | null;
  holderDocument: string | null;
  /** register_information completo (endereço, telefone, representante…) quando coletado (E1.3). */
  kyc?: RecipientKyc | null;
  /** Cadência de saque (diluir a taxa: transferir agregado, não por transação — E0.3.3). */
  transferSettings?: TransferSettings | null;
  /** Antecipação automática (E0.3.3). Requer liberação na conta Pagar.me. */
  anticipationSettings?: AnticipationSettings | null;
}

/** Cadência de transferência de um recebedor (transfer-settings da Pagar.me). */
export interface TransferSettings {
  enabled: boolean;
  interval: string; // Daily | Weekly | Monthly
  day: number;
}

/** Antecipação automática de um recebedor (automatic-anticipation-settings da Pagar.me). */
export interface AnticipationSettings {
  enabled: boolean;
  type: string; // full | 1025
  volumePercentage: number; // 0..100
  delay: number | null;
  days: number[] | null;
}

/** Resultado normalizado de qualquer operação de recebedor. */
export interface RecipientResult {
  /** Id do recebedor no gateway (null se ainda não criado). */
  externalId: string | null;
  status: RecipientStatus;
  /** Status cru do gateway, preservado para diagnóstico. */
  rawStatus: string | null;
  /** Link de verificação/KYC fornecido pelo gateway, quando houver. */
  kycUrl: string | null;
  /**
   * Validade do `kycUrl`, em ISO com offset. No Pagar.me o link vive 20 minutos, então guardar
   * isso é o que permite contar o tempo na tela e decidir quando vale reemitir.
   */
  kycExpiresAt: string | null;
  requirements: RecipientRequirement[];
  /** Resposta crua (já redigida de segredos) para o log. */
  raw: unknown;
  /** Status HTTP da chamada, para o evento de auditoria. */
  httpStatus: number | null;
  /** Antecipação automática configurada no recebedor (E0.3.14), quando o gateway devolve. */
  anticipationSettings?: AnticipationSettings | null;
}

// ── Cobrança (E0.1.2: PIX com split) ────────────────────────────────────────

/** Status normalizado da cobrança (espelha o enum SQL `payment_status`). */
export type ChargeStatus = "pending" | "authorized" | "paid" | "failed" | "refunded" | "canceled";

/** Uma perna do split: quanto vai pra qual recebedor e quem arca taxa/risco. */
export interface SplitRule {
  /**
   * Recebedor no gateway. `null` no modo de custódia: ali o split não é enviado, a perna existe
   * só como razão do que devemos, e quem lê esse razão usa `liable` e o valor, nunca o id.
   */
  recipientId: string | null;
  /** Em centavos quando type='flat'; em % (0–100) quando type='percentage'. */
  amount: number;
  type: "flat" | "percentage";
  /**
   * De quem é a perna. É o que o razão usa para achar a perna do parceiro desde o split dinâmico
   * (E0.3.5): `liable` deixou de marcar o parceiro quando o chargeback foi para a Movepark. Regras
   * antigas, sem `role`, seguem lidas por `liable` (ver `split_rule_is_partner` no banco).
   */
  role?: "partner" | "movepark";
  /** Responsável por chargeback/estorno. */
  liable: boolean;
  /** Arca (parte d)a taxa de processamento do gateway. */
  chargeProcessingFee: boolean;
  /** Recebe o restante de centavos não divisível. */
  chargeRemainderFee: boolean;
}

export interface ChargeCustomer {
  name: string;
  email: string;
  document: string | null;
  type: "individual" | "company";
  phone?: { ddd: string; number: string } | null;
}

export interface BillingAddress {
  zip_code: string;
  /** "Número, Rua, Bairro", como a Pagar.me pede. */
  line_1: string;
  line_2?: string;
  city: string;
  /** UF com 2 letras. */
  state: string;
  country: string;
}

export interface ChargeItem {
  amount: number; // centavos
  description: string;
  quantity: number;
  /**
   * Código do item. O adquirente do cartão exige (`412 "The item Code is required"`, medido em
   * 17/09/2026); o PIX não valida. Sem ele, o adapter usa o código do pedido (a reserva).
   */
  code?: string;
}

export interface PixChargeInput {
  /** Referência no nosso lado (código da reserva) → vira `code` na order. */
  externalCode: string;
  amountCents: number;
  customer: ChargeCustomer;
  items: ChargeItem[];
  /**
   * Pernas do split no gateway. OPCIONAL: quando ausente, o pedido não carrega split e o valor
   * cai inteiro na conta da chave de API (modelo de custódia). Ver `app_setting.pagarme_split_enabled`.
   */
  split?: SplitRule[];
  expiresInSeconds: number;
  /** Repassado em metadata da order (p/ casar no webhook). */
  metadata?: Record<string, string>;
  /** Header `Idempotency-Key` do POST /orders. Ausente = o adapter gera um por chamada. */
  idempotencyKey?: string;
}

/**
 * Token cifrado que o Google Pay devolve em `paymentMethodData.tokenizationData.token` (ECv2). Quem
 * decifra é a Pagar.me: o backend só repassa. `merchantIdentifier` é o id da conta Pagar.me (`acc_`),
 * o mesmo `gatewayMerchantId` que o navegador mandou ao Google.
 */
export interface GooglePayPayload {
  signature: string;
  intermediateSigningKey: { signedKey: string; signatures: string[] };
  protocolVersion: string;
  signedMessage: string;
  merchantIdentifier: string;
}

/** Cobrança com cartão de crédito (E0.1.3). Token é single-use; cartão salvo usa cardId. */
export interface CardChargeInput {
  externalCode: string;
  /** Total efetivamente cobrado (com juros de parcelamento, se houver). */
  amountCents: number;
  customer: ChargeCustomer;
  items: ChargeItem[];
  /**
   * Pernas do split no gateway. OPCIONAL: quando ausente, o pedido não carrega split e o valor
   * cai inteiro na conta da chave de API (modelo de custódia). Ver `app_setting.pagarme_split_enabled`.
   */
  split?: SplitRule[];
  /**
   * token (tokenização client-side, single-use) OU cardId (cartão salvo) OU googlePay (carteira
   * Google Pay, 08/12/2026). Exatamente um dos três.
   */
  card: { cardToken?: string; cardId?: string; googlePay?: GooglePayPayload };
  /**
   * Endereço de cobrança. O antifraude exige em cartão (`validation_error | billing`, medido em
   * 17/09/2026) e ele não entra no token: vai junto do token no pedido. Cartão salvo já tem o dele.
   */
  billingAddress?: BillingAddress;
  /** IP do comprador, para o antifraude (sem ele o pedido é avaliado às cegas). */
  ip?: string;
  installments: number;
  statementDescriptor?: string;
  metadata?: Record<string, string>;
  /** Header `Idempotency-Key` do POST /orders. Ausente = o adapter gera um por chamada. */
  idempotencyKey?: string;
}

/** Resultado normalizado de uma cobrança. */
export interface ChargeResult {
  orderId: string | null;
  chargeId: string | null;
  status: ChargeStatus;
  /** PIX copia-e-cola. */
  qrCode: string | null;
  /** URL da imagem do QR. */
  qrCodeUrl: string | null;
  expiresAt: string | null;
  raw: unknown;
  httpStatus: number | null;
}

/**
 * Pedido achado na busca por código (`findOrdersByCode`). Serve para descobrir se um POST /orders
 * que voltou 5xx criou a cobrança mesmo assim (25/11/2026, MP-F00991): o resultado normalizado mais
 * o que precisa para casar com a tentativa (quando nasceu, valor, meio).
 */
export interface GatewayOrder extends ChargeResult {
  createdAt: string | null;
  amountCents: number | null;
  /** `credit_card`, `pix`… como o gateway devolve. */
  paymentMethod: string | null;
}

// ── Estorno (E0.3.2) ────────────────────────────────────────────────────────

/** Entrada do estorno. amountCents omitido = estorno total; presente = parcial. */
export interface RefundInput {
  /** charge.id do gateway (NÃO o order id). */
  chargeId: string;
  amountCents?: number;
  /**
   * De quem sai o estorno, quando a cobrança foi capturada com split. Sem isto o gateway segue o
   * split da captura e debita o parceiro. Com uma regra só, no master, a Movepark absorve e a perna
   * do parceiro vira dívida no razão (E0.3.5). Só pode ser enviado em cobrança capturada COM split.
   */
  split?: SplitRule[];
}

/** Resultado normalizado de um estorno. */
export interface RefundResult {
  chargeId: string | null;
  /** Status da cobrança após o estorno (esperado "refunded"; PIX pode vir "pending"). */
  status: ChargeStatus;
  refundedAmountCents: number | null;
  /**
   * Mensagens da adquirente quando a transação de estorno falhou dentro de um HTTP 200 (a cobrança
   * segue `paid`, `last_transaction.status = failed`). Ex.: "Saldo insuficiente." (17/09/2026).
   */
  failureMessages?: string[];
  raw: unknown;
  httpStatus: number | null;
}

// ── Recebíveis / taxa do gateway ────────────────────────────────────────────

/**
 * Um recebível (payable) da cobrança: uma linha por parcela, por recebedor. É o ÚNICO lugar onde a
 * taxa do gateway aparece: a order e a charge não trazem. Com a custódia ligada (split desligado),
 * a cobrança inteira cai na Movepark e essa taxa é custo nosso.
 */
export interface GatewayPayable {
  id: string | null;
  chargeId: string | null;
  recipientId: string | null;
  /** Valor bruto do recebível, em centavos. */
  amountCents: number | null;
  /** Taxa de processamento (MDR), em centavos. */
  feeCents: number | null;
  anticipationFeeCents: number | null;
  fraudCoverageFeeCents: number | null;
  /** credit | refund | chargeback | chargeback_refund. */
  type: string | null;
  /** waiting_funds | paid. */
  status: string | null;
  installment: number | null;
  paymentDate: string | null;
}

export interface PayablesResult {
  payables: GatewayPayable[];
  raw: unknown;
  httpStatus: number | null;
}

// ── Repasse entre recebedores (custódia) ────────────────────────────────────

/**
 * Repasse da conta da Movepark para o recebedor do parceiro. Não confundir com saque: no gateway a
 * mesma rota faz as duas coisas, e quem decide é o CORPO. Aqui só existe o repasse.
 */
export interface TransferInput {
  amountCents: number;
  sourceRecipientId: string;
  targetRecipientId: string;
  /** Vai no header `Idempotency-Key`; sem ela, um retry vira transferência duplicada. */
  idempotencyKey: string;
  metadata?: Record<string, string>;
}

/** Saque: do saldo do recebedor para a conta bancária dele (`POST /transfers` com `recipient_id`). */
export interface WithdrawalInput {
  recipientId: string;
  amountCents: number;
  /** Vai no header `Idempotency-Key`; sem ela, um retry vira saque duplicado. */
  idempotencyKey: string;
  metadata?: Record<string, string>;
}

export interface TransferResult {
  transferId: string | null;
  /** Status cru do gateway (created/pending_transfer/transferred/failed/...). */
  status: string | null;
  amountCents: number | null;
  sourceId: string | null;
  targetId: string | null;
  /** Taxa da transferência cobrada pelo gateway (`fee`), quando ele devolve. */
  feeCents?: number | null;
  /** Previsão de crédito no banco (`funding_estimated_date`), ISO. */
  fundingEstimatedDate?: string | null;
  /** Quando o banco creditou (`funding_date`), ISO. */
  fundingDate?: string | null;
  /** Motivo do banco quando falha (`bank_response`). */
  bankResponse?: string | null;
  raw: unknown;
  httpStatus: number | null;
}

/** Saldo de um recebedor. Vale por recebedor: `GET /balance` no nível da conta responde 404. */
export interface RecipientBalance {
  availableCents: number | null;
  waitingFundsCents: number | null;
  transferredCents: number | null;
  raw: unknown;
  httpStatus: number | null;
}

// ── Antecipação pontual (E0.3.14) ───────────────────────────────────────────

/** Antecipação pontual (bulk_anticipations) ou automática, normalizada. */
export interface AnticipationResult {
  id: string | null;
  /** pending | pre_approved | approved | refused | canceled. */
  status: string | null;
  /** spot | automatic. */
  type: string | null;
  amountCents: number | null;
  anticipationFeeCents: number | null;
  feeCents: number | null;
  paymentDate: string | null;
  timeframe: string | null;
  raw: unknown;
  httpStatus: number | null;
}

/** Máximo antecipável agora. O mínimo foi descontinuado pela Pagar.me. */
export interface AnticipationLimits {
  maxAmountCents: number | null;
  maxAnticipationFeeCents: number | null;
  raw: unknown;
  httpStatus: number | null;
}

export interface AnticipationRequest {
  recipientId: string;
  /** Valor líquido que se quer receber, em centavos. */
  requestedCents: number;
  /** start = recebíveis mais próximos; end = mais distantes. */
  timeframe: "start" | "end";
  /** ISO yyyy-mm-dd; ausente = o gateway decide. */
  paymentDate?: string;
}

/** Contrato que todo gateway de pagamento deve implementar. */
export interface PaymentGateway {
  readonly provider: string;
  /** Cria/registra o recebedor no gateway a partir dos dados agnósticos. */
  createRecipient(input: RecipientInput): Promise<RecipientResult>;
  /** Relê o estado atual do recebedor no gateway. */
  /**
   * Lê o recebedor no gateway. `opts.kycLink: false` pula a emissão do link de prova de vida.
   * Emitir link tem efeito colateral: cada chamada cria um link novo e invalida o anterior, o que
   * zeraria o contador do parceiro a cada poll do cron.
   */
  getRecipient(externalId: string, opts?: { kycLink?: boolean }): Promise<RecipientResult>;
  /** Cria uma cobrança PIX com split. */
  createPixCharge(input: PixChargeInput): Promise<ChargeResult>;
  /** Cria uma cobrança com cartão de crédito (parcelado) + split. */
  createCardCharge(input: CardChargeInput): Promise<ChargeResult>;
  /** Relê o estado atual de uma cobrança (pelo id da order). */
  getCharge(orderId: string): Promise<ChargeResult>;
  /**
   * Pedidos com este `code` criados desde `createdSinceIso`. Usado depois de um 5xx na criação:
   * o gateway pode ter criado a cobrança mesmo respondendo erro. Lista vazia = não achou (ou a
   * busca falhou: quem chama trata as duas coisas igual, como "não sei").
   */
  findOrdersByCode(code: string, createdSinceIso: string): Promise<GatewayOrder[]>;
  /** Estorna uma cobrança (total ou parcial). O split é revertido proporcionalmente pelo gateway. */
  refundCharge(input: RefundInput): Promise<RefundResult>;
  /** Lista os recebíveis de uma cobrança (de onde sai a taxa real do gateway). */
  listPayables(chargeId: string): Promise<PayablesResult>;
  /** Repassa da conta da Movepark para o recebedor do parceiro (custódia). */
  createTransfer(input: TransferInput): Promise<TransferResult>;
  /** Relê uma transferência pelo id (conciliação do repasse quando o webhook não chega). */
  getTransfer(transferId: string): Promise<TransferResult>;
  /** Saque do recebedor para a conta bancária dele (E0.3.7). Mesma rota e mesma resposta do repasse. */
  createWithdrawal(input: WithdrawalInput): Promise<TransferResult>;
  /** Saldo de um recebedor, para o pré-voo do repasse. */
  getRecipientBalance(recipientId: string): Promise<RecipientBalance>;
  /** Atualiza a cadência de transferência de um recebedor (PATCH transfer-settings). */
  updateTransferSettings(externalId: string, settings: TransferSettings): Promise<RecipientResult>;
  /** Atualiza a antecipação automática de um recebedor (PATCH automatic-anticipation-settings). */
  updateAnticipationSettings(
    externalId: string,
    settings: AnticipationSettings,
  ): Promise<RecipientResult>;
  /** Máximo antecipável agora (GET bulk_anticipations/limits). */
  getAnticipationLimits(recipientId: string, timeframe?: "start" | "end"): Promise<AnticipationLimits>;
  /** Simula uma antecipação pontual sem criar (POST bulk_anticipations/simulate). */
  simulateAnticipation(input: AnticipationRequest): Promise<AnticipationResult>;
  /** Cria a antecipação pontual (POST bulk_anticipations). */
  createAnticipation(input: AnticipationRequest): Promise<AnticipationResult>;
  /** Lista as antecipações do recebedor, para conciliar status. */
  listAnticipations(recipientId: string): Promise<AnticipationResult[]>;
}

/** Erro de configuração do gateway (ex.: secret ausente) — separado de erro de negócio. */
export class GatewayConfigError extends Error {}
