// Custo do disparo: quanto custa cada mensagem, em reais, pela base de preço configurada.
//
// A base mora em app_setting.marketing_cost_basis (JSON) e vem com fonte e data, porque preço de
// provedor e dólar mudam: o número que a tela mostra precisa dizer de quando é. O custo de cada
// envio é gravado em marketing_message.cost_brl na hora, então o gasto passado não muda quando a
// base for atualizada. Spec: docs/specs/marketing-automation.md § 7.8.

export type BaseDeCusto = {
  /** Amazon SES: dólar por mil e-mails. */
  email_usd_por_mil: number;
  /** Meta, Brasil: dólar por mensagem de marketing entregue. */
  whatsapp_marketing_usd: number;
  /** Meta, Brasil: dólar por mensagem de utilidade entregue. */
  whatsapp_utilidade_usd: number;
  /** Meta, Brasil: dólar por mensagem de autenticação entregue. */
  whatsapp_autenticacao_usd: number;
  dolar_brl: number;
  /** AAAA-MM-DD da cotação. */
  cotacao_em: string;
  fonte_email?: string;
  fonte_whatsapp?: string;
  fonte_dolar?: string;
};

/** Valores de 02/12/2026, usados quando a base do banco falta ou vem quebrada. */
export const BASE_PADRAO: BaseDeCusto = {
  email_usd_por_mil: 0.1,
  whatsapp_marketing_usd: 0.0625,
  whatsapp_utilidade_usd: 0.0068,
  whatsapp_autenticacao_usd: 0.0068,
  dolar_brl: 5.5912,
  cotacao_em: "2026-12-02",
};

const positivo = (v: unknown, padrao: number): number => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : padrao;
};

/** Lê a base do app_setting (texto JSON ou objeto). Campo ausente ou inválido cai no padrão. */
export function lerBaseDeCusto(valor: unknown): BaseDeCusto {
  let bruto: Record<string, unknown> = {};
  if (typeof valor === "string") {
    try {
      const v = JSON.parse(valor);
      if (v && typeof v === "object") bruto = v as Record<string, unknown>;
    } catch {
      bruto = {};
    }
  } else if (valor && typeof valor === "object") {
    bruto = valor as Record<string, unknown>;
  }
  return {
    email_usd_por_mil: positivo(bruto.email_usd_por_mil, BASE_PADRAO.email_usd_por_mil),
    whatsapp_marketing_usd: positivo(bruto.whatsapp_marketing_usd, BASE_PADRAO.whatsapp_marketing_usd),
    whatsapp_utilidade_usd: positivo(bruto.whatsapp_utilidade_usd, BASE_PADRAO.whatsapp_utilidade_usd),
    whatsapp_autenticacao_usd: positivo(bruto.whatsapp_autenticacao_usd, BASE_PADRAO.whatsapp_autenticacao_usd),
    dolar_brl: positivo(bruto.dolar_brl, BASE_PADRAO.dolar_brl) || BASE_PADRAO.dolar_brl,
    cotacao_em: typeof bruto.cotacao_em === "string" ? bruto.cotacao_em : BASE_PADRAO.cotacao_em,
    ...(typeof bruto.fonte_email === "string" ? { fonte_email: bruto.fonte_email } : {}),
    ...(typeof bruto.fonte_whatsapp === "string" ? { fonte_whatsapp: bruto.fonte_whatsapp } : {}),
    ...(typeof bruto.fonte_dolar === "string" ? { fonte_dolar: bruto.fonte_dolar } : {}),
  };
}

const seis = (v: number) => Math.round(v * 1e6) / 1e6;

/**
 * Custo de uma mensagem em reais, com seis casas (o e-mail custa frações de centavo).
 * O WhatsApp custa pela categoria em que a Meta classificou o template (catálogo
 * `whatsapp_template`). Sem categoria conhecida conta como marketing, a mais cara, para a previsão
 * nunca ficar abaixo do real.
 */
export function custoPorMensagem(
  canal: "email" | "whatsapp",
  base: BaseDeCusto,
  categoria: "marketing" | "utilidade" | "autenticacao" = "marketing",
): number {
  if (canal === "email") return seis((base.email_usd_por_mil / 1000) * base.dolar_brl);
  const usd = categoria === "utilidade"
    ? base.whatsapp_utilidade_usd
    : categoria === "autenticacao"
    ? base.whatsapp_autenticacao_usd
    : base.whatsapp_marketing_usd;
  return seis(usd * base.dolar_brl);
}

export type CustoPrevisto = { email_brl: number; whatsapp_brl: number; total_brl: number };

/**
 * `whatsappBrl` é o custo do WhatsApp já somado por categoria (cada passo tem o seu template); sem
 * ele, conta tudo como marketing.
 */
export function custoPrevisto(
  contagem: { email: number; whatsapp: number },
  base: BaseDeCusto,
  whatsappBrl?: number,
): CustoPrevisto {
  const email = seis(contagem.email * custoPorMensagem("email", base));
  const whatsapp = seis(whatsappBrl ?? contagem.whatsapp * custoPorMensagem("whatsapp", base));
  return { email_brl: email, whatsapp_brl: whatsapp, total_brl: seis(email + whatsapp) };
}

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Reais para texto. Valor positivo abaixo de um centavo vira "menos de R$ 0,01", nunca "R$ 0,00". */
export function reais(v: number): string {
  if (v > 0 && v < 0.005) return "menos de R$ 0,01";
  return BRL.format(v).replace(/\u00a0/g, " ");
}
