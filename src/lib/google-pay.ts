// Google Pay no checkout (08/12/2026). A carteira devolve um token cifrado (ECv2) que vai à Edge
// `create-card-charge` como `google_pay_token`; quem decifra é a Pagar.me. O número do cartão nunca
// passa por nós, nem pelo navegador (ADR-004).
//
// Aqui fica o que é puro (montar o pedido ao Google, ler o endereço da carteira) e o carregamento do
// script oficial `pay.js`, que só acontece quando a config está ligada.

export type GooglePayConfig = {
  /** Quem vê o botão: só testadores até o Google aprovar, depois todos. Quem filtra é a Edge. */
  audience?: "testers" | "all";
  environment: "TEST" | "PRODUCTION";
  merchant_id: string | null;
  merchant_name: string;
  gateway_merchant_id: string;
  allowed_card_networks: string[];
};

export type GooglePayBillingAddress = {
  zip_code: string;
  line_1: string;
  line_2?: string;
  city: string;
  state: string;
  country: "BR";
};

const BASE = { apiVersion: 2, apiVersionMinor: 0 } as const;

/** Meio de pagamento aceito: cartão, tokenizado para a Pagar.me, com endereço de cobrança completo. */
export function cardPaymentMethod(cfg: GooglePayConfig) {
  return {
    type: "CARD",
    parameters: {
      allowedAuthMethods: ["PAN_ONLY", "CRYPTOGRAM_3DS"],
      allowedCardNetworks: cfg.allowed_card_networks,
      // O antifraude da Pagar.me exige endereço em cartão (17/09/2026): pede o completo à carteira.
      billingAddressRequired: true,
      billingAddressParameters: { format: "FULL" },
    },
    tokenizationSpecification: {
      type: "PAYMENT_GATEWAY",
      parameters: { gateway: "pagarme", gatewayMerchantId: cfg.gateway_merchant_id },
    },
  };
}

export function isReadyToPayRequest(cfg: GooglePayConfig) {
  return { ...BASE, allowedPaymentMethods: [cardPaymentMethod(cfg)] };
}

/** Pedido ao Google com o valor final (já com juros, se a parcela escolhida tiver). */
export function paymentDataRequest(cfg: GooglePayConfig, totalCents: number) {
  return {
    ...BASE,
    allowedPaymentMethods: [cardPaymentMethod(cfg)],
    merchantInfo: {
      merchantName: cfg.merchant_name,
      ...(cfg.merchant_id ? { merchantId: cfg.merchant_id } : {}),
    },
    transactionInfo: {
      totalPriceStatus: "FINAL",
      totalPrice: (totalCents / 100).toFixed(2),
      currencyCode: "BRL",
      countryCode: "BR",
    },
  };
}

/**
 * Endereço de cobrança da carteira no formato da Pagar.me. null quando falta CEP, cidade ou UF, ou o
 * endereço não é do Brasil: aí o checkout usa o endereço do formulário.
 */
export function billingAddressFromGoogle(raw: unknown): GooglePayBillingAddress | null {
  const a = (raw && typeof raw === "object" ? raw : null) as Record<string, unknown> | null;
  if (!a) return null;
  const s = (k: string) => (typeof a[k] === "string" ? (a[k] as string).trim() : "");
  if (s("countryCode") && s("countryCode").toUpperCase() !== "BR") return null;
  const cep = s("postalCode").replace(/\D/g, "");
  const uf = s("administrativeArea").toUpperCase();
  const line1 = [s("address1"), s("address3")].filter(Boolean).join(", ");
  if (cep.length !== 8 || !/^[A-Z]{2}$/.test(uf) || !s("locality") || !line1) return null;
  return {
    zip_code: cep,
    line_1: line1,
    ...(s("address2") ? { line_2: s("address2") } : {}),
    city: s("locality"),
    state: uf,
    country: "BR",
  };
}

/** O que importa da resposta do Google para a cobrança. */
export function readPaymentData(data: unknown): {
  token: string;
  brand: string | null;
  last4: string | null;
  billingAddress: GooglePayBillingAddress | null;
} | null {
  const d = (data && typeof data === "object" ? data : {}) as Record<string, any>;
  const pm = d.paymentMethodData ?? {};
  const token = pm.tokenizationData?.token;
  if (typeof token !== "string" || !token) return null;
  const info = pm.info ?? {};
  return {
    token,
    brand: typeof info.cardNetwork === "string" ? info.cardNetwork.toLowerCase() : null,
    last4: typeof info.cardDetails === "string" ? info.cardDetails : null,
    billingAddress: billingAddressFromGoogle(info.billingAddress),
  };
}

const SCRIPT_URL = "https://pay.google.com/gp/p/js/pay.js";
let carregando: Promise<void> | null = null;

/** Carrega o `pay.js` uma vez. Só é chamado com o Google Pay ligado. */
export function loadGooglePayScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("sem navegador"));
  if ((window as any).google?.payments?.api) return Promise.resolve();
  if (carregando) return carregando;
  carregando = new Promise<void>((resolve, reject) => {
    const el = document.createElement("script");
    el.src = SCRIPT_URL;
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => {
      carregando = null;
      reject(new Error("Não foi possível carregar o Google Pay."));
    };
    document.head.appendChild(el);
  });
  return carregando;
}

export type GooglePaymentsClient = {
  isReadyToPay: (req: unknown) => Promise<{ result: boolean }>;
  loadPaymentData: (req: unknown) => Promise<unknown>;
  createButton: (opts: Record<string, unknown>) => HTMLElement;
};

export function createPaymentsClient(cfg: GooglePayConfig): GooglePaymentsClient {
  const g = (window as any).google;
  return new g.payments.api.PaymentsClient({ environment: cfg.environment });
}

/** O cliente fechou a folha do Google: não é erro, não vira aviso. */
export function isGooglePayCancel(err: unknown): boolean {
  return Boolean(err && typeof err === "object" && (err as { statusCode?: string }).statusCode === "CANCELED");
}
