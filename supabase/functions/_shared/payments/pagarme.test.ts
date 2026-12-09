import { assertEquals } from "jsr:@std/assert";
import {
  buildBalanceResult,
  chargeFailureDetail,
  invalidCardField,
  buildCardOrderBody,
  buildChargeResult,
  buildCreateRecipientBody,
  buildOrderBody,
  buildPayablesResult,
  buildRecipientResult,
  buildRefundResult,
  buildTransferBody,
  buildTransferResult,
  buildWithdrawalBody,
  extractKycUrl,
  mapChargeStatus,
  mapRecipientStatus,
  normalizeRequirements,
  pagarmeAuthHeader,
  pagarmeBaseUrl,
  parseKycExpiresAt,
  recipientCanNeedKyc,
} from "./pagarme.ts";
import { partnerReleaseAt, totalGatewayFeeCents } from "./fees.ts";
import type { CardChargeInput, PixChargeInput, RecipientInput } from "./types.ts";

Deno.test("pagarmeBaseUrl: host único da Core v5 (a chave define o ambiente)", () => {
  assertEquals(pagarmeBaseUrl("sk_test_abc"), "https://api.pagar.me/core/v5");
  assertEquals(pagarmeBaseUrl("sk_live_abc"), "https://api.pagar.me/core/v5");
});

Deno.test("pagarmeAuthHeader: Basic base64(secret:)", () => {
  assertEquals(pagarmeAuthHeader("sk_test_x"), "Basic " + btoa("sk_test_x:"));
});

Deno.test("mapRecipientStatus normaliza os status crus", () => {
  assertEquals(mapRecipientStatus("active"), "active");
  assertEquals(mapRecipientStatus("refused"), "refused");
  assertEquals(mapRecipientStatus("suspended"), "suspended");
  assertEquals(mapRecipientStatus("blocked"), "suspended");
  assertEquals(mapRecipientStatus("inactive"), "suspended");
  assertEquals(mapRecipientStatus("registration"), "pending");
  assertEquals(mapRecipientStatus("affiliation"), "pending");
  assertEquals(mapRecipientStatus(null), "pending");
  assertEquals(mapRecipientStatus("coisa-nova"), "pending");
});

Deno.test("normalizeRequirements aceita strings e objetos, filtra vazios", () => {
  assertEquals(normalizeRequirements(null), []);
  assertEquals(normalizeRequirements({ errors: ["faltou doc"] }), [
    { code: "requirement", message: "faltou doc" },
  ]);
  assertEquals(
    normalizeRequirements({ errors: [{ code: "bank", message: "conta inválida" }, {}] }),
    [{ code: "bank", message: "conta inválida" }],
  );
  assertEquals(normalizeRequirements({ kyc_details: { pending: ["selfie"] } }), [
    { code: "requirement", message: "selfie" },
  ]);
});

Deno.test("extractKycUrl lê kyc_url ou kyc_details.url", () => {
  assertEquals(extractKycUrl({ kyc_url: "https://x" }), "https://x");
  assertEquals(extractKycUrl({ kyc_details: { url: "https://y" } }), "https://y");
  assertEquals(extractKycUrl({}), null);
});

Deno.test("buildCreateRecipientBody: CNPJ vira corporation; CPF vira individual", () => {
  const base: RecipientInput = {
    externalCode: "company-1",
    legalName: "Estac. LTDA",
    document: "12345678000199",
    documentType: "cnpj",
    email: "a@b.co",
    bank: {
      code: "341",
      branchNumber: "1234",
      branchCheckDigit: "5",
      accountNumber: "67890",
      accountCheckDigit: "1",
      type: "checking",
    },
    holderName: "Estac. LTDA",
    holderDocument: "12345678000199",
  };
  const corp = buildCreateRecipientBody(base) as Record<string, any>;
  assertEquals(corp.code, "company-1");
  assertEquals(corp.register_information.type, "corporation");
  assertEquals(corp.register_information.company_name, "Estac. LTDA");
  assertEquals(corp.default_bank_account.bank, "341");
  assertEquals(corp.default_bank_account.holder_type, "company");

  const ind = buildCreateRecipientBody({ ...base, documentType: "cpf" }) as Record<string, any>;
  assertEquals(ind.register_information.type, "individual");
  assertEquals(ind.register_information.name, "Estac. LTDA");
  assertEquals(ind.default_bank_account.holder_type, "individual");
});

Deno.test("mapChargeStatus normaliza status de cobrança", () => {
  assertEquals(mapChargeStatus("paid"), "paid");
  assertEquals(mapChargeStatus("waiting_payment"), "pending");
  assertEquals(mapChargeStatus("pending"), "pending");
  assertEquals(mapChargeStatus("canceled"), "canceled");
  assertEquals(mapChargeStatus("refunded"), "refunded");
  assertEquals(mapChargeStatus("with_error"), "failed");
});

Deno.test("buildOrderBody monta PIX + split", () => {
  const input: PixChargeInput = {
    externalCode: "MP-ABC123",
    amountCents: 10000,
    customer: { name: "Cliente", email: "c@ex.com", document: "39053344705", type: "individual", phone: { ddd: "11", number: "999998888" } },
    items: [{ amount: 10000, description: "Reserva MP-ABC123", quantity: 1 }],
    split: [
      { recipientId: "rp_partner", amount: 8500, type: "flat", liable: true, chargeProcessingFee: true, chargeRemainderFee: true },
      { recipientId: "rp_mp", amount: 1500, type: "flat", liable: false, chargeProcessingFee: false, chargeRemainderFee: false },
    ],
    expiresInSeconds: 3600,
    metadata: { booking_id: "b1" },
  };
  const body = buildOrderBody(input) as Record<string, any>;
  assertEquals(body.code, "MP-ABC123");
  assertEquals(body.payments[0].payment_method, "pix");
  assertEquals(body.payments[0].pix.expires_in, 3600);
  assertEquals(body.payments[0].split.length, 2);
  assertEquals(body.payments[0].split[0].recipient_id, "rp_partner");
  assertEquals(body.payments[0].split[0].options.charge_processing_fee, true);
  assertEquals(body.customer.phones.mobile_phone.area_code, "11");
  assertEquals(body.metadata.booking_id, "b1");
});

Deno.test("buildCardOrderBody: cartão novo (token) com parcelas + split", () => {
  const input: CardChargeInput = {
    externalCode: "MP-CARD1",
    amountCents: 33000,
    customer: { name: "Cliente", email: "c@ex.com", document: "39053344705", type: "individual" },
    items: [{ amount: 33000, description: "Reserva MP-CARD1", quantity: 1 }],
    split: [
      { recipientId: "rp_partner", amount: 28500, type: "flat", liable: true, chargeProcessingFee: true, chargeRemainderFee: true },
      { recipientId: "rp_mp", amount: 4500, type: "flat", liable: false, chargeProcessingFee: false, chargeRemainderFee: false },
    ],
    card: { cardToken: "token_abc" },
    billingAddress: { zip_code: "80020310", line_1: "123, Rua XV, Centro", city: "Curitiba", state: "PR", country: "BR" },
    installments: 6,
    metadata: { booking_id: "b9" },
  };
  const body = buildCardOrderBody(input) as Record<string, any>;
  // O antifraude exige o endereço junto do token.
  assertEquals(body.payments[0].credit_card.card.billing_address.zip_code, "80020310");
  assertEquals(body.code, "MP-CARD1");
  assertEquals(body.payments[0].payment_method, "credit_card");
  assertEquals(body.payments[0].credit_card.installments, 6);
  assertEquals(body.payments[0].credit_card.statement_descriptor, "MOVEPARK");
  assertEquals(body.payments[0].credit_card.card.token, "token_abc");
  // O adquirente exige `code` no item (412 sem ele); cai no código do pedido.
  assertEquals(body.items[0].code, "MP-CARD1");
  assertEquals(body.payments[0].credit_card.card_id, undefined);
  // Regressão (17/09/2026): o split ia dentro de `credit_card` e a Pagar.me ignorava em silêncio,
  // com a cobrança inteira caindo no master. O lugar é `payments[].split`, como no PIX.
  assertEquals(body.payments[0].credit_card.split, undefined);
  assertEquals(body.payments[0].split.length, 2);
  assertEquals(body.payments[0].split[0].recipient_id, "rp_partner");
});

Deno.test("buildCardOrderBody: cartão salvo usa card_id (não token)", () => {
  const body = buildCardOrderBody({
    externalCode: "MP-CARD2",
    amountCents: 10000,
    customer: { name: "C", email: "c@ex.com", document: null, type: "individual" },
    items: [{ amount: 10000, description: "x", quantity: 1 }],
    split: [{ recipientId: "rp_p", amount: 10000, type: "flat", liable: true, chargeProcessingFee: true, chargeRemainderFee: true }],
    card: { cardId: "card_saved_1" },
    installments: 1,
  }) as Record<string, any>;
  assertEquals(body.payments[0].credit_card.card_id, "card_saved_1");
  assertEquals(body.payments[0].credit_card.card, undefined);
  // Sem IP nem endereço, as chaves não vão vazias.
  assertEquals("ip" in body, false);
  assertEquals("address" in body.customer, false);
});

Deno.test("buildCardOrderBody: IP do comprador e endereço do cliente vão ao antifraude", () => {
  // Regressão (04/11/2026): de 20/10 a 03/11 o banco aprovou e o antifraude reprovou 11 de 13
  // reservas, com o pedido sem IP e sem endereço do cliente.
  const endereco = { zip_code: "80020310", line_1: "123, Rua XV, Centro", city: "Curitiba", state: "PR", country: "BR" };
  const body = buildCardOrderBody({
    externalCode: "MP-CARD3",
    amountCents: 10000,
    customer: { name: "C", email: "c@ex.com", document: "39053344705", type: "individual" },
    items: [{ amount: 10000, description: "x", quantity: 1 }],
    card: { cardToken: "tok" },
    billingAddress: endereco,
    ip: "200.150.10.20",
    installments: 1,
  }) as Record<string, any>;
  assertEquals(body.ip, "200.150.10.20");
  assertEquals(body.customer.address, endereco);
  assertEquals(body.payments[0].credit_card.card.billing_address, endereco);
});

Deno.test("buildChargeResult extrai qr_code e status do charge", () => {
  const r = buildChargeResult(200, {
    id: "or_1",
    status: "pending",
    charges: [{ id: "ch_1", status: "pending", last_transaction: { qr_code: "00020126...", qr_code_url: "https://qr", expires_at: "2026-06-19T12:00:00Z", status: "waiting_payment" } }],
  });
  assertEquals(r.orderId, "or_1");
  assertEquals(r.chargeId, "ch_1");
  assertEquals(r.status, "pending");
  assertEquals(r.qrCode, "00020126...");
  assertEquals(r.qrCodeUrl, "https://qr");
});

Deno.test("recipientCanNeedKyc: só pending/action_required consultam prova de vida", () => {
  assertEquals(recipientCanNeedKyc("pending"), true);
  assertEquals(recipientCanNeedKyc("action_required"), true);
  assertEquals(recipientCanNeedKyc("active"), false);
  assertEquals(recipientCanNeedKyc("refused"), false);
  assertEquals(recipientCanNeedKyc("suspended"), false);
  assertEquals(recipientCanNeedKyc("draft"), false);
});

Deno.test("buildCreateRecipientBody: PJ com KYC monta register_information completo", () => {
  const input: RecipientInput = {
    externalCode: "company-1",
    legalName: "Estac LTDA",
    document: "11222333000181",
    documentType: "cnpj",
    email: null,
    bank: {
      code: "341",
      branchNumber: "1234",
      branchCheckDigit: "5",
      accountNumber: "67890",
      accountCheckDigit: "1",
      type: "checking",
    },
    holderName: "Estac LTDA",
    holderDocument: "11222333000181",
    kyc: {
      email: "contato@estac.com",
      trade_name: "EstacioneJá",
      annual_revenue: 1000000,
      founding_date: "30/10/2010",
      corporation_type: "LTDA",
      phone: { ddd: "11", number: "999998888" },
      address: {
        zip_code: "01310930",
        street: "Av. Paulista",
        street_number: "1000",
        neighborhood: "Bela Vista",
        city: "São Paulo",
        state: "SP",
      },
      representative: {
        name: "Tony Stark",
        document: "39053344705",
        email: "tony@estac.com",
        birthdate: "12/10/1985",
        monthly_income: 12000,
        professional_occupation: "Sócio",
        self_declared_legal_representative: true,
        phone: { ddd: "11", number: "988887777" },
        address: { zip_code: "01310930", street: "Av. Paulista", street_number: "1000", city: "São Paulo", state: "SP" },
      },
    },
  };
  const body = buildCreateRecipientBody(input) as Record<string, any>;
  const reg = body.register_information;
  assertEquals(reg.type, "corporation");
  assertEquals(reg.company_name, "EstacioneJá");
  assertEquals(reg.trading_name, "Estac LTDA");
  assertEquals(reg.email, "contato@estac.com");
  assertEquals(reg.annual_revenue, 1000000);
  assertEquals(reg.founding_date, "2010-10-30"); // DD/MM/AAAA → ISO
  assertEquals(reg.main_address.zip_code, "01310930");
  // Pagar.me exige complementary e reference_point; vazios viram "N/A" (fallback do adapter).
  assertEquals(reg.main_address.complementary, "N/A");
  assertEquals(reg.main_address.reference_point, "N/A");
  assertEquals(reg.managing_partners[0].address.complementary, "N/A");
  assertEquals(reg.phone_numbers, [{ ddd: "11", number: "999998888", type: "mobile" }]);
  assertEquals(reg.managing_partners[0].name, "Tony Stark");
  assertEquals(reg.managing_partners[0].type, "individual");
  assertEquals(reg.managing_partners[0].self_declared_legal_representative, true);
  assertEquals(body.default_bank_account.holder_type, "company");

  // Complement/reference_point reais são preservados (não viram "N/A").
  const withCompl = buildCreateRecipientBody({
    ...input,
    kyc: { ...input.kyc!, address: { ...input.kyc!.address!, complement: "Sala 12", reference_point: "ao lado do metrô" } },
  }) as Record<string, any>;
  assertEquals(withCompl.register_information.main_address.complementary, "Sala 12");
  assertEquals(withCompl.register_information.main_address.reference_point, "ao lado do metrô");

  // holder_name é truncado em 30 chars (limite do Pagar.me).
  const longHolder = buildCreateRecipientBody({
    ...input,
    holderName: "TRACES ESTACIONAMENTOS E PARTICIPACOES LTDA",
  }) as Record<string, any>;
  const hn = longHolder.default_bank_account.holder_name as string;
  assertEquals(hn.length <= 30, true);
  assertEquals(hn, "TRACES ESTACIONAMENTOS E PARTI");
  assertEquals(body.default_bank_account.bank, "341");
});

Deno.test("buildRefundResult: charge cru (não order) → status + amount estornado", () => {
  const r = buildRefundResult(200, {
    id: "ch_1",
    status: "refunded",
    amount: 15900,
    last_transaction: { status: "refunded" },
  });
  assertEquals(r.chargeId, "ch_1");
  assertEquals(r.status, "refunded");
  assertEquals(r.refundedAmountCents, 15900);
  assertEquals(r.httpStatus, 200);
});

Deno.test("buildRefundResult: PIX assíncrono cai no last_transaction.status", () => {
  const r = buildRefundResult(200, {
    id: "ch_2",
    status: "paid",
    amount: 5000,
    last_transaction: { status: "pending_refund" },
  });
  // status da charge ainda 'paid', mas a transação indica refunded → normaliza p/ refunded
  assertEquals(r.status, "paid"); // b.status tem precedência (charge.status manda)
  assertEquals(r.refundedAmountCents, 5000);
});

Deno.test("buildRefundResult: body vazio/erro → campos nulos", () => {
  const r = buildRefundResult(422, null);
  assertEquals(r.chargeId, null);
  assertEquals(r.status, "pending");
  assertEquals(r.refundedAmountCents, null);
  assertEquals(r.httpStatus, 422);
});

Deno.test("buildCreateRecipientBody: emite transfer_settings só quando configurado", () => {
  const base: RecipientInput = {
    externalCode: "company-1", legalName: "X", document: "11222333000181", documentType: "cnpj",
    email: null,
    bank: { code: "341", branchNumber: "1", branchCheckDigit: "1", accountNumber: "1", accountCheckDigit: "1", type: "checking" },
    holderName: "X", holderDocument: "11222333000181",
  };
  const without = buildCreateRecipientBody(base) as Record<string, any>;
  assertEquals(without.transfer_settings, undefined);

  const withT = buildCreateRecipientBody({
    ...base,
    transferSettings: { enabled: true, interval: "Daily", day: 0 },
  }) as Record<string, any>;
  assertEquals(withT.transfer_settings, { transfer_enabled: true, transfer_interval: "Daily", transfer_day: 0 });
});

Deno.test("buildRecipientResult: kyc/pendências em status pending → action_required", () => {
  const r = buildRecipientResult(200, {
    id: "rp_1",
    status: "registration",
    kyc_url: "https://kyc",
  });
  assertEquals(r.externalId, "rp_1");
  assertEquals(r.status, "action_required");
  assertEquals(r.kycUrl, "https://kyc");
  assertEquals(r.httpStatus, 200);

  const active = buildRecipientResult(200, { id: "rp_2", status: "active" });
  assertEquals(active.status, "active");
});

// E0.3.1-a: cartão em análise/antifraude → 'authorized' (habilita a blindagem do cron). PIX ocioso
// (waiting_payment/processing/created) DEVE ficar em 'pending' — senão o cron nunca expiraria PIX
// abandonado (ADR-005).
Deno.test("mapChargeStatus: cartão-em-análise vira authorized", () => {
  assertEquals(mapChargeStatus("authorized"), "authorized");
  assertEquals(mapChargeStatus("analyzing"), "authorized");
  assertEquals(mapChargeStatus("in_analysis"), "authorized");
  assertEquals(mapChargeStatus("pending_review"), "authorized");
  assertEquals(mapChargeStatus("AUTHORIZED"), "authorized");
});

Deno.test("mapChargeStatus: PIX ocioso permanece pending (não vira authorized)", () => {
  assertEquals(mapChargeStatus("waiting_payment"), "pending");
  assertEquals(mapChargeStatus("processing"), "pending");
  assertEquals(mapChargeStatus("created"), "pending");
  assertEquals(mapChargeStatus("pending"), "pending");
  assertEquals(mapChargeStatus(""), "pending");
  assertEquals(mapChargeStatus(null), "pending");
});

Deno.test("mapChargeStatus: terminais inalterados", () => {
  assertEquals(mapChargeStatus("paid"), "paid");
  assertEquals(mapChargeStatus("canceled"), "canceled");
  assertEquals(mapChargeStatus("cancelled"), "canceled");
  assertEquals(mapChargeStatus("refunded"), "refunded");
  assertEquals(mapChargeStatus("pending_refund"), "refunded");
  assertEquals(mapChargeStatus("failed"), "failed");
  assertEquals(mapChargeStatus("not_authorized"), "failed");
});

Deno.test("chargeStatusToPaymentStatus: authorized passa direto; canceled vira cancelled", async () => {
  const { chargeStatusToPaymentStatus } = await import("./index.ts");
  assertEquals(chargeStatusToPaymentStatus("authorized"), "authorized");
  assertEquals(chargeStatusToPaymentStatus("paid"), "paid");
  assertEquals(chargeStatusToPaymentStatus("canceled"), "cancelled");
});

Deno.test("parseKycExpiresAt: lê o expires_at real do gateway", () => {
  // Corpo capturado em produção em 30/07/2026 (a doc promete `expiration_date`, vem `expires_at`).
  assertEquals(
    parseKycExpiresAt({ url: "https://x", expires_at: "2026-07-30T20:46:41Z" }),
    "2026-07-30T20:46:41.000Z",
  );
});

Deno.test("parseKycExpiresAt: aceita o expiration_date da documentação", () => {
  assertEquals(
    parseKycExpiresAt({ expiration_date: "2024-02-10T20:35:46.046Z" }),
    "2024-02-10T20:35:46.046Z",
  );
});

Deno.test("parseKycExpiresAt: string sem fuso é lida como UTC", () => {
  // Se caísse no Date.parse cru, o valor viraria hora local e o contador de 20 min erraria em horas.
  assertEquals(parseKycExpiresAt({ expires_at: "2026-07-30T20:46:41" }), "2026-07-30T20:46:41.000Z");
});

Deno.test("parseKycExpiresAt: offset explícito é preservado como instante", () => {
  assertEquals(
    parseKycExpiresAt({ expires_at: "2026-07-30T17:46:41-03:00" }),
    "2026-07-30T20:46:41.000Z",
  );
});

Deno.test("parseKycExpiresAt: ausente, vazio ou inválido vira null", () => {
  assertEquals(parseKycExpiresAt({ url: "https://x" }), null);
  assertEquals(parseKycExpiresAt({ expires_at: "   " }), null);
  assertEquals(parseKycExpiresAt({ expires_at: "nao é data" }), null);
  assertEquals(parseKycExpiresAt(null), null);
  assertEquals(parseKycExpiresAt("string solta"), null);
});

Deno.test("buildRecipientResult: nasce sem validade (quem preenche é o kyc_link)", () => {
  const r = buildRecipientResult(200, { id: "re_1", status: "affiliation" });
  assertEquals(r.kycExpiresAt, null);
});

Deno.test("buildOrderBody: sem split, a chave é OMITIDA do corpo (custódia)", () => {
  // Mandar `split: []` não é equivalente: a API valida o array e recusa o pedido.
  const body = buildOrderBody({
    externalCode: "MP-SEMSPLIT",
    amountCents: 14790,
    customer: { name: "C", email: "c@ex.com", document: "39053344705", type: "individual" },
    items: [{ amount: 14790, description: "Reserva", quantity: 1 }],
    expiresInSeconds: 1800,
  }) as Record<string, any>;
  assertEquals("split" in body.payments[0], false);
  assertEquals(body.payments[0].payment_method, "pix");
  assertEquals(body.payments[0].pix.expires_in, 1800);
});

Deno.test("buildOrderBody: split vazio também some do corpo", () => {
  const body = buildOrderBody({
    externalCode: "MP-VAZIO",
    amountCents: 1000,
    customer: { name: "C", email: "c@ex.com", document: null, type: "individual" },
    items: [{ amount: 1000, description: "x", quantity: 1 }],
    split: [],
    expiresInSeconds: 900,
  }) as Record<string, any>;
  assertEquals("split" in body.payments[0], false);
});

Deno.test("buildCardOrderBody: sem split, a chave é OMITIDA de credit_card", () => {
  const body = buildCardOrderBody({
    externalCode: "MP-CARDSEM",
    amountCents: 10000,
    customer: { name: "C", email: "c@ex.com", document: null, type: "individual" },
    items: [{ amount: 10000, description: "x", quantity: 1 }],
    card: { cardToken: "tok" },
    installments: 1,
  }) as Record<string, any>;
  assertEquals("split" in body.payments[0].credit_card, false);
  assertEquals(body.payments[0].credit_card.installments, 1);
});

// ── Recebíveis (GET /payables): a taxa real do gateway ──────────────────────
// Com a custódia ligada a cobrança inteira cai na Movepark e a taxa do gateway virou custo nosso.
// Ela não aparece na order nem na charge: só em `/payables`, um recebível por parcela.

const payablesBody = {
  data: [
    {
      id: 4304241393,
      status: "waiting_funds",
      amount: 3090,
      fee: 155,
      anticipation_fee: 0,
      fraud_coverage_fee: 0,
      installment: 1,
      charge_id: "ch_abc",
      recipient_id: "re_mp",
      type: "credit",
      payment_method: "credit_card",
      payment_date: "2026-08-03T03:00:00Z",
    },
    {
      id: 4304241394,
      status: "waiting_funds",
      amount: 3090,
      fee: 140,
      anticipation_fee: 12,
      fraud_coverage_fee: 3,
      installment: 2,
      charge_id: "ch_abc",
      recipient_id: "re_mp",
      type: "credit",
      payment_method: "credit_card",
      payment_date: "2026-09-03T03:00:00Z",
    },
  ],
  paging: {},
};

Deno.test("buildPayablesResult: lê os recebíveis da cobrança", () => {
  const r = buildPayablesResult(200, payablesBody);
  assertEquals(r.httpStatus, 200);
  assertEquals(r.payables.length, 2);
  assertEquals(r.payables[0].chargeId, "ch_abc");
  assertEquals(r.payables[0].recipientId, "re_mp");
  assertEquals(r.payables[0].amountCents, 3090);
  assertEquals(r.payables[0].feeCents, 155);
  assertEquals(r.payables[1].anticipationFeeCents, 12);
  assertEquals(r.payables[1].fraudCoverageFeeCents, 3);
  assertEquals(r.payables[1].type, "credit");
});

Deno.test("buildPayablesResult: corpo vazio ou inesperado não quebra", () => {
  assertEquals(buildPayablesResult(200, null).payables, []);
  assertEquals(buildPayablesResult(200, {}).payables, []);
  assertEquals(buildPayablesResult(404, { message: "not found" }).payables, []);
});

Deno.test("totalGatewayFeeCents: soma as três taxas de todas as parcelas", () => {
  // 155 + (140 + 12 + 3) = 310
  assertEquals(totalGatewayFeeCents(buildPayablesResult(200, payablesBody).payables), 310);
});

Deno.test("totalGatewayFeeCents: depois do estorno, os recebíveis de refund (taxa negativa) ficam de fora", () => {
  // MP-3535C3 (22/09/2026): venda de 4890 com taxa 185 no parceiro; estorno total devolve o MDR ao master.
  const r = buildPayablesResult(200, {
    data: [
      { id: 1, charge_id: "ch_x", type: "refund", amount: -1835, fee: -185, recipient_id: "re_mp" },
      { id: 2, charge_id: "ch_x", type: "refund", amount: -3055, fee: 0, recipient_id: "re_p" },
      { id: 3, charge_id: "ch_x", type: "credit", amount: 1650, fee: 0, recipient_id: "re_mp" },
      { id: 4, charge_id: "ch_x", type: "credit", amount: 3240, fee: 185, recipient_id: "re_p" },
    ],
  });
  assertEquals(totalGatewayFeeCents(r.payables), 185);
  // só refund, sem crédito: não dá para saber a taxa da venda
  assertEquals(totalGatewayFeeCents(r.payables.filter((p) => p.type === "refund")), null);
});

Deno.test("totalGatewayFeeCents: sem recebível não inventa zero como se soubesse", () => {
  assertEquals(totalGatewayFeeCents([]), null);
});

Deno.test("totalGatewayFeeCents: recebível sem taxa conta como zero", () => {
  const r = buildPayablesResult(200, { data: [{ id: 1, charge_id: "ch_x", amount: 100 }] });
  assertEquals(totalGatewayFeeCents(r.payables), 0);
});

// ── Repasse entre recebedores (POST /transfers) ─────────────────────────────
// A rota tem DUAS semânticas definidas pelo corpo: `{amount, recipient_id}` é saque para a conta
// bancária, `{amount, source_id, target_id}` é repasse entre recebedores. Mandar a chave errada
// manda o dinheiro para outro lugar, então o corpo tem teste próprio.

Deno.test("buildTransferBody: as duas pernas, em centavos", () => {
  const body = buildTransferBody({
    amountCents: 7650,
    sourceRecipientId: "re_master",
    targetRecipientId: "re_parceiro",
    idempotencyKey: "k1",
  });
  assertEquals(body.amount, 7650);
  assertEquals(body.source_id, "re_master");
  assertEquals(body.target_id, "re_parceiro");
});

Deno.test("buildTransferBody: NUNCA emite recipient_id (isso seria saque, não repasse)", () => {
  const body = buildTransferBody({
    amountCents: 100,
    sourceRecipientId: "re_master",
    targetRecipientId: "re_parceiro",
    idempotencyKey: "k2",
  });
  assertEquals("recipient_id" in body, false);
});

Deno.test("buildTransferBody: a chave de idempotência não vai no corpo (é header)", () => {
  const body = buildTransferBody({
    amountCents: 100,
    sourceRecipientId: "re_a",
    targetRecipientId: "re_b",
    idempotencyKey: "k3",
  });
  assertEquals("idempotency_key" in body, false);
  assertEquals("idempotencyKey" in body, false);
});

Deno.test("buildTransferResult: lê a transferência criada", () => {
  const r = buildTransferResult(200, {
    id: 539328550,
    amount: 7650,
    status: "pending_transfer",
    source_id: "re_master",
    source_type: "recipient",
    target_id: "re_parceiro",
    target_type: "recipient",
    created_at: "2026-09-11T12:00:00Z",
  });
  assertEquals(r.transferId, "539328550");
  assertEquals(r.amountCents, 7650);
  assertEquals(r.status, "pending_transfer");
  assertEquals(r.sourceId, "re_master");
  assertEquals(r.targetId, "re_parceiro");
  assertEquals(r.httpStatus, 200);
});

Deno.test("buildTransferResult: recusa do gateway não inventa id", () => {
  const r = buildTransferResult(422, { message: "saldo insuficiente" });
  assertEquals(r.transferId, null);
  assertEquals(r.amountCents, null);
  assertEquals(r.httpStatus, 422);
});

Deno.test("buildBalanceResult: saldo do recebedor em centavos", () => {
  const b = buildBalanceResult(200, {
    currency: "BRL",
    available_amount: 11329,
    waiting_funds_amount: 500,
    transferred_amount: 1000,
  });
  assertEquals(b.availableCents, 11329);
  assertEquals(b.waitingFundsCents, 500);
  assertEquals(b.transferredCents, 1000);
});

Deno.test("buildBalanceResult: sem corpo, saldo é desconhecido e não zero", () => {
  assertEquals(buildBalanceResult(404, null).availableCents, null);
});

Deno.test("buildWithdrawalBody: saque leva amount e recipient_id, nunca source/target", () => {
  const b = buildWithdrawalBody({ recipientId: "re_p", amountCents: 5000, idempotencyKey: "k", metadata: { company_id: "c1" } });
  assertEquals(b, { amount: 5000, recipient_id: "re_p", metadata: { company_id: "c1" } });
});

Deno.test("partnerReleaseAt: a última payment_date dos créditos do recebedor do parceiro", () => {
  const payables = [
    { id: "1", chargeId: "ch", recipientId: "re_p", amountCents: 100, feeCents: 1, anticipationFeeCents: 0, fraudCoverageFeeCents: 0, type: "credit", status: "waiting_funds", installment: 1, paymentDate: "2026-10-16" },
    { id: "2", chargeId: "ch", recipientId: "re_p", amountCents: 100, feeCents: 1, anticipationFeeCents: 0, fraudCoverageFeeCents: 0, type: "credit", status: "waiting_funds", installment: 2, paymentDate: "2026-11-16" },
    { id: "3", chargeId: "ch", recipientId: "re_mp", amountCents: 20, feeCents: 0, anticipationFeeCents: 0, fraudCoverageFeeCents: 0, type: "credit", status: "paid", installment: 1, paymentDate: "2026-12-01" },
    { id: "4", chargeId: "ch", recipientId: "re_p", amountCents: -100, feeCents: 0, anticipationFeeCents: 0, fraudCoverageFeeCents: 0, type: "refund", status: "paid", installment: 1, paymentDate: "2027-01-01" },
  ];
  assertEquals(partnerReleaseAt(payables, "re_p"), "2026-11-16");
  assertEquals(partnerReleaseAt(payables, "re_x"), null);
  assertEquals(partnerReleaseAt(payables, null), null);
});

Deno.test("chargeFailureDetail: 412 do adquirente é erro de integração, não recusa do emissor", () => {
  const raw = { charges: [{ last_transaction: { gateway_response: { code: "412", errors: [{ message: "The item Code is required." }] } } }] };
  assertEquals(chargeFailureDetail(raw), { code: "412", messages: ["The item Code is required."], integrationError: true, antifraudReproved: false });
  const recusa = { charges: [{ last_transaction: { gateway_response: { code: "1000", errors: [] } } }] };
  assertEquals(chargeFailureDetail(recusa).integrationError, false);
  assertEquals(chargeFailureDetail(null), { code: null, messages: [], integrationError: false, antifraudReproved: false });
  // Banco aprovou, antifraude reprovou: não é recusa do emissor.
  const af = { charges: [{ last_transaction: { status: "not_authorized", acquirer_return_code: "0000", gateway_response: { code: "200" }, antifraud_response: { status: "reproved" } } }] };
  assertEquals(chargeFailureDetail(af).antifraudReproved, true);
  assertEquals(chargeFailureDetail(af).integrationError, false);
});

Deno.test("buildRefundResult: transação de cancelamento falhada dentro do 200 é estorno recusado", () => {
  const r = buildRefundResult(200, {
    id: "ch_1", status: "paid", amount: 3090,
    last_transaction: { operation_type: "cancel", status: "failed", gateway_response: { code: "400", errors: [{ message: "action_forbidden |  | Saldo insuficiente." }] } },
  });
  assertEquals(r.status, "failed");
  assertEquals(r.failureMessages, ["action_forbidden |  | Saldo insuficiente."]);
  // Estorno que passou: a cobrança já volta refunded.
  const ok = buildRefundResult(200, { id: "ch_2", status: "refunded", amount: 1800, last_transaction: { operation_type: "cancel", status: "refunded" } });
  assertEquals(ok.status, "refunded");
  assertEquals(ok.failureMessages, undefined);
});

// Regressão MP-2356FD (10/10/2026): "invalid_parameter | cvv | Formato inválido." virava
// "tente em alguns minutos" e o cliente desistia.
Deno.test("invalidCardField: aponta o dado do cartão que o adquirente recusou", () => {
  assertEquals(invalidCardField(["invalid_parameter | cvv | Formato inválido."]), "cvv");
  assertEquals(invalidCardField(["invalid_parameter | card.exp_year | inválido"]), "expiry");
  assertEquals(invalidCardField(["invalid_parameter | holder_name | inválido"]), "holder");
  assertEquals(invalidCardField(["The item Code is required."]), null);
  assertEquals(invalidCardField(["At least one customer phone number is required"]), null);
});

// ── Antecipação (E0.3.14) ───────────────────────────────────────────────────
import { buildAnticipationLimits, buildAnticipationResult, readAnticipationSettings } from "./pagarme.ts";

Deno.test("antecipação pontual: normaliza a resposta da Pagar.me", () => {
  const r = buildAnticipationResult(200, {
    id: "ba_1",
    status: "approved",
    amount: 100000,
    fee: 5000,
    anticipation_fee: 3000,
    type: "spot",
    timeframe: "start",
    payment_date: "2026-11-16T00:00:00.000Z",
  });
  assertEquals(r.id, "ba_1");
  assertEquals(r.anticipationFeeCents, 3000);
  assertEquals(r.paymentDate, "2026-11-16T00:00:00.000Z");
});

Deno.test("limites: lê só o máximo (o mínimo foi descontinuado)", () => {
  const l = buildAnticipationLimits(200, { maximum: { amount: 79652, anticipation_fee: 2953, fee: 0 } });
  assertEquals(l.maxAmountCents, 79652);
  assertEquals(l.maxAnticipationFeeCents, 2953);
});

Deno.test("configuração do recebedor: enabled/type/volume/delay", () => {
  assertEquals(
    readAnticipationSettings({
      automatic_anticipation_settings: { enabled: false, type: "full", volume_percentage: 0, delay: 365 },
    }),
    { enabled: false, type: "full", volumePercentage: 0, delay: 365, days: null },
  );
  assertEquals(readAnticipationSettings({}), null);
});

Deno.test("recebedor lido traz a configuração de antecipação", async () => {
  const { buildRecipientResult } = await import("./pagarme.ts");
  const r = buildRecipientResult(200, {
    id: "re_1",
    status: "active",
    automatic_anticipation_settings: { enabled: true, type: "full", volume_percentage: 100, delay: 29 },
  });
  assertEquals(r.anticipationSettings?.delay, 29);
});

Deno.test("buildCardOrderBody: Google Pay vai como payload cifrado, com split e parcelas", () => {
  const body = buildCardOrderBody({
    externalCode: "MP-GP1",
    amountCents: 20000,
    customer: { name: "Cliente", email: "c@ex.com", document: "39053344705", type: "individual" },
    items: [{ amount: 20000, description: "Reserva MP-GP1", quantity: 1 }],
    split: [
      { recipientId: "rp_partner", amount: 17000, type: "flat", liable: true, chargeProcessingFee: true, chargeRemainderFee: true },
      { recipientId: "rp_mp", amount: 3000, type: "flat", liable: false, chargeProcessingFee: false, chargeRemainderFee: false },
    ],
    card: {
      googlePay: {
        signature: "sig",
        intermediateSigningKey: { signedKey: "sk-json", signatures: ["s1"] },
        protocolVersion: "ECv2",
        signedMessage: "msg-json",
        merchantIdentifier: "acc_teste",
      },
    },
    billingAddress: { zip_code: "80020310", line_1: "123, Rua XV, Centro", city: "Curitiba", state: "PR", country: "BR" },
    installments: 2,
  }) as Record<string, any>;
  const cc = body.payments[0].credit_card;
  assertEquals(body.payments[0].payment_method, "credit_card");
  assertEquals(cc.installments, 2);
  assertEquals(cc.payload.type, "google_pay");
  assertEquals(cc.payload.google_pay, {
    signature: "sig",
    intermediate_signing_key: { signed_key: "sk-json", signatures: ["s1"] },
    version: "ECv2",
    signed_message: "msg-json",
    merchant_identifier: "acc_teste",
  });
  // Sem cartão digitado: nem token nem card_id. O endereço segue no cliente, para o antifraude.
  assertEquals(cc.card, undefined);
  assertEquals(cc.card_id, undefined);
  assertEquals(body.customer.address.zip_code, "80020310");
  assertEquals(body.payments[0].split.length, 2);
});
