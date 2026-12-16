// Lógica pura das regras de comissão por origem da venda (E0.3.12).
// Spec: docs/specs/comissao-por-origem.md. Sem React nem Supabase, para ser testável.
//
// Quem DECIDE a comissão de uma reserva é o banco (`resolve_commission`). Aqui mora só o que a
// tela precisa: ler o formulário, avisar o que a regra vai fazer e montar o link rastreado.

import type { CommissionRule } from "@/types/domain";
import { parseCommissionPct } from "@/routes/manager/finance-commissions.logic";
import { SITE_URL } from "@/lib/site";

export type FeePayer = "movepark" | "partner";
export type ChargebackBearer = "each" | "partner" | "movepark";

export const FEE_PAYER_LABEL: Record<FeePayer, string> = {
  movepark: "Movepark paga",
  partner: "Estacionamento paga",
};

/** Antecipação do cartão na regra (E0.3.14): vazio herda o padrão da empresa. */
export function anticipationPayerLabel(v: string | null | undefined): string {
  if (v === "movepark" || v === "partner") return FEE_PAYER_LABEL[v];
  return "Herda a empresa";
}

export const CHARGEBACK_LABEL: Record<ChargebackBearer, string> = {
  each: "Cada um com a sua parte",
  partner: "Estacionamento arca com tudo",
  movepark: "Movepark arca com tudo",
};

export type RuleForm = {
  id?: string;
  name: string;
  /** "" = regra global (vale para qualquer empresa). */
  companyId: string;
  utmSourcesText: string;
  /** Sites de onde o cliente vem (18/11/2026), separados por vírgula. */
  referrerDomainsText: string;
  matchWhiteLabel: boolean;
  /**
   * Quem chega por esta origem vê a ficha das unidades da empresa sem cabeçalho e rodapé
   * (16/12/2026, acordo da Pare Seguro). Só em regra de empresa.
   */
  hidesSiteNavigation: boolean;
  takeRatePct: string;
  feePayer: FeePayer;
  chargebackBearer: ChargebackBearer;
  priority: string;
  /** Dias entre o clique e a reserva; "" herda o global. */
  windowDays: string;
  isActive: boolean;
  /** yyyy-mm-dd, ou "" para sem limite. */
  validFrom: string;
  validUntil: string;
  /** Parcelamento no cartão (09/11/2026). Os dois "" = herda o padrão da empresa. */
  installmentsMax: string;
  installmentsInterestFree: string;
  /** Quem paga a antecipação do cartão nesta origem (E0.3.14). "inherit" = padrão da empresa. */
  anticipationPayer: "inherit" | FeePayer;
};

export const EMPTY_RULE_FORM: RuleForm = {
  name: "",
  companyId: "",
  utmSourcesText: "",
  referrerDomainsText: "",
  matchWhiteLabel: false,
  hidesSiteNavigation: false,
  takeRatePct: "",
  feePayer: "movepark",
  chargebackBearer: "each",
  priority: "0",
  windowDays: "",
  isActive: true,
  validFrom: "",
  validUntil: "",
  installmentsMax: "",
  installmentsInterestFree: "",
  anticipationPayer: "inherit",
};

/** "Abbapark, abbapark-insta\nsite" → ["abbapark", "abbapark-insta", "site"]: igual ao trigger do banco. */
export function parseUtmSources(raw: string): string[] {
  const out = new Set<string>();
  for (const part of raw.split(/[\s,;]+/)) {
    const u = part.trim().toLowerCase();
    if (u) out.add(u);
  }
  return [...out].sort();
}

/**
 * "https://WWW.PareSeguro.com/reserva" vira "pareseguro.com": o mesmo que `commission_domain` faz no
 * banco, para a tela mostrar exatamente o que vai ficar gravado.
 */
export function normalizeDomain(raw: string): string | null {
  const host = raw
    .trim()
    .toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
    .split("/")[0]
    .split("?")[0]
    .split("#")[0]
    .replace(/^[^@]*@/, "")
    .replace(/:[0-9]*$/, "")
    .replace(/\.$/, "")
    .replace(/^www\./, "");
  return host || null;
}

const DOMAIN_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
const OWN_DOMAIN = normalizeDomain(SITE_URL) ?? "";

export type ParsedDomains = { domains: string[]; invalid: string[]; own: string[] };

/** "pareseguro.com, https://www.pareseguro.com.br/" → domínios normalizados, inválidos e os nossos. */
export function parseReferrerDomains(raw: string): ParsedDomains {
  const ok = new Set<string>();
  const invalid: string[] = [];
  const own: string[] = [];
  for (const part of raw.split(/[\s,;]+/)) {
    if (!part.trim()) continue;
    const d = normalizeDomain(part);
    if (!d || !DOMAIN_RE.test(d)) invalid.push(part.trim());
    else if (OWN_DOMAIN && (d === OWN_DOMAIN || d.endsWith(`.${OWN_DOMAIN}`))) own.push(d);
    else ok.add(d);
  }
  return { domains: [...ok].sort(), invalid, own };
}

export type RulePayload = {
  id?: string;
  name: string;
  company_id: string | null;
  utm_sources: string[];
  referrer_domains: string[];
  match_white_label: boolean;
  hides_site_navigation: boolean;
  take_rate_bps: number;
  gateway_fee_payer: FeePayer;
  chargeback_bearer: ChargebackBearer;
  priority: number;
  attribution_window_days: number | null;
  is_active: boolean;
  valid_from: string | null;
  valid_until: string | null;
  installments_max: number | null;
  installments_interest_free: number | null;
  anticipation_fee_payer: FeePayer | null;
};

function dayStart(d: string): string | null {
  return d ? new Date(`${d}T00:00:00-03:00`).toISOString() : null;
}

/** Valida o formulário com as MESMAS regras das constraints do banco, para o erro vir antes do 400. */
export function validateRuleForm(f: RuleForm): { ok: true; payload: RulePayload } | { ok: false; error: string } {
  const name = f.name.trim();
  if (!name) return { ok: false, error: "Dê um nome à regra. Ele aparece na reserva como o canal da venda." };
  const utm = parseUtmSources(f.utmSourcesText);
  const sites = parseReferrerDomains(f.referrerDomainsText);
  if (sites.invalid.length > 0) {
    return {
      ok: false,
      error: `"${sites.invalid[0]}" não é um endereço de site. Use só o domínio, como pareseguro.com.`,
    };
  }
  if (sites.own.length > 0) {
    return { ok: false, error: `${sites.own[0]} é o site da própria Movepark e não serve como origem do parceiro.` };
  }
  if (f.matchWhiteLabel && !f.companyId) {
    return { ok: false, error: "Site white-label é sempre de uma empresa: escolha a empresa da regra." };
  }
  if (f.hidesSiteNavigation && !f.companyId) {
    return { ok: false, error: "Só dá para esconder a navegação em regra de uma empresa. Escolha a empresa." };
  }
  if (!f.matchWhiteLabel && utm.length === 0 && sites.domains.length === 0) {
    return {
      ok: false,
      error: "Informe ao menos um utm_source ou um site de origem, ou marque o site white-label da empresa.",
    };
  }
  const pct = parseCommissionPct(f.takeRatePct);
  if ("error" in pct) return { ok: false, error: pct.error };
  if (pct.bps >= 10000) return { ok: false, error: "A comissão não pode consumir todo o valor da reserva." };
  const priority = Number(f.priority.trim() === "" ? "0" : f.priority);
  if (!Number.isInteger(priority)) return { ok: false, error: "Prioridade é um número inteiro." };
  const windowRaw = f.windowDays.trim();
  const windowDays = windowRaw === "" ? null : Number(windowRaw);
  if (windowDays != null && (!Number.isInteger(windowDays) || windowDays < 1 || windowDays > 90)) {
    return { ok: false, error: "A janela de atribuição é um número inteiro de 1 a 90 dias. Deixe vazio para usar o padrão." };
  }
  const from = dayStart(f.validFrom);
  const until = dayStart(f.validUntil);
  if (from && until && until <= from) return { ok: false, error: "O fim da vigência tem que ser depois do início." };
  const parcelas = parseInstallmentsPair(f.installmentsMax, f.installmentsInterestFree);
  if ("error" in parcelas) return { ok: false, error: parcelas.error };
  return {
    ok: true,
    payload: {
      ...(f.id ? { id: f.id } : {}),
      name,
      company_id: f.companyId || null,
      utm_sources: utm,
      referrer_domains: sites.domains,
      match_white_label: f.matchWhiteLabel,
      hides_site_navigation: f.hidesSiteNavigation,
      take_rate_bps: pct.bps,
      gateway_fee_payer: f.feePayer,
      chargeback_bearer: f.chargebackBearer,
      priority,
      attribution_window_days: windowDays,
      is_active: f.isActive,
      valid_from: from,
      valid_until: until,
      installments_max: parcelas.max,
      installments_interest_free: parcelas.interestFree,
      anticipation_fee_payer: f.anticipationPayer === "inherit" ? null : f.anticipationPayer,
    },
  };
}

export function formFromRule(r: CommissionRule): RuleForm {
  const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }) : "");
  return {
    id: r.id,
    name: r.name,
    companyId: r.company_id ?? "",
    utmSourcesText: r.utm_sources.join(", "),
    referrerDomainsText: (r.referrer_domains ?? []).join(", "),
    matchWhiteLabel: r.match_white_label,
    hidesSiteNavigation: r.hides_site_navigation ?? false,
    takeRatePct: String(r.take_rate_bps / 100),
    feePayer: r.gateway_fee_payer === "partner" ? "partner" : "movepark",
    chargebackBearer:
      r.chargeback_bearer === "partner" || r.chargeback_bearer === "movepark" ? r.chargeback_bearer : "each",
    priority: String(r.priority),
    windowDays: r.attribution_window_days == null ? "" : String(r.attribution_window_days),
    isActive: r.is_active,
    validFrom: day(r.valid_from),
    validUntil: day(r.valid_until),
    installmentsMax: r.installments_max == null ? "" : String(r.installments_max),
    installmentsInterestFree: r.installments_interest_free == null ? "" : String(r.installments_interest_free),
    anticipationPayer:
      r.anticipation_fee_payer === "partner" || r.anticipation_fee_payer === "movepark" ? r.anticipation_fee_payer : "inherit",
  };
}

export type RuleStatus = "active" | "inactive" | "scheduled" | "expired";

export function ruleStatus(r: Pick<CommissionRule, "is_active" | "valid_from" | "valid_until">, now: Date = new Date()): RuleStatus {
  if (!r.is_active) return "inactive";
  if (r.valid_until && new Date(r.valid_until) <= now) return "expired";
  if (r.valid_from && new Date(r.valid_from) > now) return "scheduled";
  return "active";
}

export const RULE_STATUS_LABEL: Record<RuleStatus, string> = {
  active: "Ativa",
  inactive: "Desligada",
  scheduled: "Agendada",
  expired: "Vencida",
};

/**
 * A taxa do gateway só sai da perna da Movepark quando a perna cobre a taxa estimada (PIX 1,5%,
 * cartão 6%: os mesmos números de `estimatedGatewayFeeCents` na Edge). Com comissão baixa a taxa
 * volta para o estacionamento, e quem cadastra a regra precisa saber disso ANTES de prometer.
 */
export function feeCoverageWarning(takeRateBps: number, feePayer: FeePayer): string | null {
  if (feePayer === "partner") return null;
  if (takeRateBps < 150) {
    return "Com essa comissão a Movepark não cobre a taxa do gateway nem no PIX: a taxa sai da parte do estacionamento em todas as vendas.";
  }
  if (takeRateBps < 600) {
    return "No cartão a taxa do gateway (cerca de 6%) passa dessa comissão: nas vendas em cartão a taxa sai da parte do estacionamento. No PIX a Movepark paga.";
  }
  return null;
}

/** Quanto cada lado recebe numa venda de exemplo, para a regra ser lida em reais. */
export function splitExample(takeRateBps: number, totalCents = 10000): { partnerCents: number; moveparkCents: number } {
  const moveparkCents = Math.round((totalCents * takeRateBps) / 10000);
  return { partnerCents: totalCents - moveparkCents, moveparkCents };
}

/** Link da página do estacionamento com o UTM da regra, para ele divulgar. */
export function trackedLink(pageUrl: string, utmSource: string, utmMedium = "parceiro"): string {
  const u = new URL(pageUrl);
  u.searchParams.set("utm_source", utmSource);
  u.searchParams.set("utm_medium", utmMedium);
  return u.toString();
}

// ── Parcelamento no cartão (09/11/2026) ─────────────────────────────────────
// A regra e a empresa podem definir o parcelamento. As MESMAS regras das constraints do banco:
// os dois juntos ou nenhum, máximo de 1 a 24, sem juros de 1 até o máximo.

export type InstallmentsPair = { max: number | null; interestFree: number | null };

export function parseInstallmentsPair(maxText: string, freeText: string): InstallmentsPair | { error: string } {
  const maxRaw = maxText.trim();
  const freeRaw = freeText.trim();
  if (maxRaw === "" && freeRaw === "") return { max: null, interestFree: null };
  if (maxRaw === "" || freeRaw === "") {
    return { error: "Preencha o máximo de parcelas e até quantas sem juros, ou deixe os dois vazios para herdar." };
  }
  const max = Number(maxRaw);
  const free = Number(freeRaw);
  if (!Number.isInteger(max) || max < 1 || max > 24) {
    return { error: "O máximo de parcelas é um número inteiro de 1 a 24. Use 1 para só à vista." };
  }
  if (!Number.isInteger(free) || free < 1 || free > max) {
    return { error: `As parcelas sem juros vão de 1 até ${max}. Use 1 para cobrar juros desde a 2ª parcela.` };
  }
  return { max, interestFree: free };
}

/** Como o parcelamento aparece na tabela e no aviso: o que o cliente vai ver no checkout. */
export function installmentsLabel(max: number | null | undefined, free: number | null | undefined): string {
  if (max == null || free == null) return "Herda";
  if (max <= 1) return "Só à vista";
  if (free >= max) return `Até ${max}x sem juros`;
  if (free <= 1) return `Até ${max}x, juros desde a 2ª`;
  return `Até ${max}x, ${free}x sem juros`;
}

/** A prévia do formulário: o que o cliente verá, ou o que falta corrigir. */
export function installmentsPreview(maxText: string, freeText: string, inherited = "o padrão da empresa"): string {
  const pair = parseInstallmentsPair(maxText, freeText);
  if ("error" in pair) return "confira os dois números.";
  if (pair.max == null) return `vale ${inherited}.`;
  const label = installmentsLabel(pair.max, pair.interestFree);
  return `${label.charAt(0).toLowerCase()}${label.slice(1)}.`;
}
