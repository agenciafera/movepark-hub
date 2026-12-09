import { describe, expect, it } from "vitest";
import {
  billingAddressFromGoogle,
  isGooglePayCancel,
  paymentDataRequest,
  readPaymentData,
  type GooglePayConfig,
} from "./google-pay";

const cfg: GooglePayConfig = {
  environment: "PRODUCTION",
  merchant_id: "BCR2DN",
  merchant_name: "Movepark",
  gateway_merchant_id: "acc_teste",
  allowed_card_networks: ["VISA", "MASTERCARD"],
};

describe("paymentDataRequest", () => {
  it("tokeniza para a Pagar.me com o id da conta e cobra o valor final em reais", () => {
    const req = paymentDataRequest(cfg, 33087);
    const card = req.allowedPaymentMethods[0];
    expect(card.tokenizationSpecification.parameters).toEqual({ gateway: "pagarme", gatewayMerchantId: "acc_teste" });
    expect(card.parameters.billingAddressRequired).toBe(true);
    expect(req.transactionInfo).toMatchObject({ totalPrice: "330.87", currencyCode: "BRL", totalPriceStatus: "FINAL" });
    expect(req.merchantInfo).toEqual({ merchantName: "Movepark", merchantId: "BCR2DN" });
  });

  it("em TEST sem merchant_id não manda merchantId", () => {
    const req = paymentDataRequest({ ...cfg, environment: "TEST", merchant_id: null }, 100);
    expect(req.merchantInfo).toEqual({ merchantName: "Movepark" });
  });
});

describe("billingAddressFromGoogle", () => {
  it("converte o endereço da carteira para o formato da Pagar.me", () => {
    expect(
      billingAddressFromGoogle({
        postalCode: "80020-310",
        address1: "Rua XV de Novembro, 123",
        address2: "Apto 4",
        address3: "Centro",
        locality: "Curitiba",
        administrativeArea: "pr",
        countryCode: "BR",
      }),
    ).toEqual({
      zip_code: "80020310",
      line_1: "Rua XV de Novembro, 123, Centro",
      line_2: "Apto 4",
      city: "Curitiba",
      state: "PR",
      country: "BR",
    });
  });

  it("recusa endereço incompleto ou de fora do Brasil", () => {
    expect(billingAddressFromGoogle({ postalCode: "123", address1: "Rua", locality: "X", administrativeArea: "SP" })).toBeNull();
    expect(billingAddressFromGoogle({ postalCode: "80020310", address1: "Rua", locality: "X", administrativeArea: "Paraná" })).toBeNull();
    expect(
      billingAddressFromGoogle({ postalCode: "10001000", address1: "Main St", locality: "NY", administrativeArea: "NY", countryCode: "US" }),
    ).toBeNull();
    expect(billingAddressFromGoogle(null)).toBeNull();
  });
});

describe("readPaymentData", () => {
  it("tira o token, a bandeira, o final e o endereço", () => {
    const d = readPaymentData({
      paymentMethodData: {
        tokenizationData: { type: "PAYMENT_GATEWAY", token: '{"protocolVersion":"ECv2"}' },
        info: { cardNetwork: "VISA", cardDetails: "1234", billingAddress: null },
      },
    });
    expect(d).toEqual({ token: '{"protocolVersion":"ECv2"}', brand: "visa", last4: "1234", billingAddress: null });
  });

  it("sem token não há cobrança", () => {
    expect(readPaymentData({ paymentMethodData: {} })).toBeNull();
  });
});

it("fechar a folha do Google é cancelamento, não erro", () => {
  expect(isGooglePayCancel({ statusCode: "CANCELED" })).toBe(true);
  expect(isGooglePayCancel(new Error("x"))).toBe(false);
});
