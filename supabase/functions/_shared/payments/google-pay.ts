// Config do Google Pay (08/12/2026), em `app_setting.google_pay` (JSON). Lida pela Edge pública
// `get-payment-config` (o navegador monta o pedido ao Google com ela) e pela `create-card-charge`
// (que completa o token com o id da conta Pagar.me). Nada aqui é segredo: o `gateway_merchant_id`
// (`acc_`) e o `merchant_id` do Google vão para o navegador por desenho da própria carteira.
//
// Desligada ou incompleta = null, e o botão não aparece. Em PRODUCTION o `merchant_id` do Google
// (Google Pay & Wallet Console) é obrigatório: sem ele a carteira recusa em produção.

export type GooglePayEnvironment = "TEST" | "PRODUCTION";

export type GooglePayAudience = "testers" | "all";

export type GooglePayConfig = {
  /** Quem vê o botão. "testers" = só `is_tester()`. */
  audience: GooglePayAudience;
  environment: GooglePayEnvironment;
  /** Id de comerciante do Google. Opcional em TEST. */
  merchant_id: string | null;
  /** Nome que a folha do Google mostra ao cliente. */
  merchant_name: string;
  /** Id da conta Pagar.me (`acc_...`): o `gatewayMerchantId` do pedido ao Google. */
  gateway_merchant_id: string;
  /** Bandeiras oferecidas, no vocabulário do Google (VISA, MASTERCARD, ELO, AMEX). */
  allowed_card_networks: string[];
};

const REDES = new Set(["VISA", "MASTERCARD", "ELO", "AMEX"]);

export function parseGooglePayConfig(raw: unknown): GooglePayConfig | null {
  let v: unknown = raw;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch {
      return null;
    }
  }
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (o.enabled !== true) return null;

  const environment: GooglePayEnvironment = o.environment === "PRODUCTION" ? "PRODUCTION" : "TEST";
  const gateway = typeof o.gateway_merchant_id === "string" ? o.gateway_merchant_id.trim() : "";
  if (!/^acc_[A-Za-z0-9]+$/.test(gateway)) return null;
  const merchantId = typeof o.merchant_id === "string" && o.merchant_id.trim() ? o.merchant_id.trim() : null;
  if (environment === "PRODUCTION" && !merchantId) return null;

  const redes = Array.isArray(o.allowed_card_networks)
    ? o.allowed_card_networks.filter((r): r is string => typeof r === "string" && REDES.has(r))
    : [];

  return {
    audience: o.audience === "all" ? "all" : "testers",
    environment,
    merchant_id: merchantId,
    merchant_name: typeof o.merchant_name === "string" && o.merchant_name.trim() ? o.merchant_name.trim() : "Movepark",
    gateway_merchant_id: gateway,
    allowed_card_networks: redes.length ? redes : ["VISA", "MASTERCARD"],
  };
}

/** O Google Pay vale para este comprador? Fora do público, o botão some e a cobrança recusa. */
export function googlePayLiberado(cfg: GooglePayConfig | null, isTester: boolean): boolean {
  if (!cfg) return false;
  return cfg.audience === "all" || isTester;
}
