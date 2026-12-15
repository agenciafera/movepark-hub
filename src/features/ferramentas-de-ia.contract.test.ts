import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * ADR-012 (CLAUDE.md): toda capacidade da tela nasce também como ferramenta de IA.
 *
 * Varre os `api.ts` (e `*Api.ts`) de `src/features`, acha as RPCs que a tela chama e as tabelas em
 * que ela grava direto, e cobra que cada uma apareça numa ferramenta do MCP: em
 * `supabase/functions/mcp` ou no código compartilhado das tools (`supabase/functions/_shared`).
 * É varredura de fonte, aproximada de propósito: pega o caso que importa (tela nova chamando uma RPC
 * que nenhum agente alcança) sem exigir mapa escrito à mão de cada tela.
 *
 * `SO_NA_TELA` é o que já existia em 03/12/2026 sem ferramenta. Ela só encolhe: ao dar uma tool a
 * uma dessas capacidades, tire a linha no mesmo commit (o segundo teste reprova linha que sobrou).
 * Capacidade nova só entra aqui por decisão explícita, com data e motivo na linha.
 */

const RAIZ = process.cwd();

function arquivos(dir: string, filtro: (nome: string) => boolean): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return arquivos(p, filtro);
    return filtro(e.name) ? [p] : [];
  });
}

const RPC_DA_TELA = /(?:\.rpc|rpcAuditada|rpc[A-Z][A-Za-z]*)\(\s*"([a-z0-9_]+)"/g;
const RPC_DA_TOOL = /rpc\w*\(\s*(?:\w+,\s*)?"([a-z0-9_]+)"/g;
// `from("tabela")` seguido, sem outro `from(` no meio, de uma gravação.
const GRAVACAO = /from\(\s*"([a-z0-9_]+)"\s*\)(?:(?!from\()[\s\S]){0,400}?\.(insert|update|upsert|delete)\(/g;

function capacidadesDaTela(): Map<string, string> {
  const out = new Map<string, string>();
  const apis = arquivos(join(RAIZ, "src", "features"), (n) => /^(api|[A-Za-z]*Api)\.ts$/.test(n));
  for (const p of apis) {
    const s = readFileSync(p, "utf8");
    const feature = p.split("/features/")[1]?.split("/")[0] ?? p;
    for (const m of s.matchAll(RPC_DA_TELA)) out.set(`rpc:${m[1]}`, feature);
    for (const m of s.matchAll(GRAVACAO)) out.set(`escrita:${m[1]}`, feature);
  }
  return out;
}

function alcanceDasTools(): { rpcs: Set<string>; escritas: Set<string> } {
  const fontes = [
    ...arquivos(join(RAIZ, "supabase", "functions", "mcp"), (n) => n.endsWith(".ts") && !n.endsWith(".test.ts")),
    ...arquivos(join(RAIZ, "supabase", "functions", "_shared"), (n) => n.endsWith(".ts") && !n.endsWith(".test.ts")),
  ].map((p) => readFileSync(p, "utf8")).join("\n");
  return {
    rpcs: new Set([...fontes.matchAll(RPC_DA_TOOL)].map((m) => m[1])),
    escritas: new Set([...fontes.matchAll(GRAVACAO)].map((m) => m[1])),
  };
}

/** Capacidades da tela sem ferramenta de IA em 03/12/2026. Só encolhe. */
const SO_NA_TELA: string[] = [
  "escrita:address", // addresses
  "escrita:app_setting", // payouts, settings
  "escrita:blog_author", // blog
  "escrita:blog_category", // blog
  "escrita:blog_tag", // blog
  "escrita:commission_rule", // commission
  "escrita:company", // companies
  "escrita:company_parking_type", // parking-types
  "escrita:company_payout_account", // payouts
  "escrita:destination", // destinations
  "escrita:destination_point", // destinations
  "escrita:faq", // faqs
  "escrita:faq_category", // faqs
  "escrita:home_featured_offer", // home
  "escrita:location", // locations
  "escrita:location_parking_type", // parking-types
  "escrita:operator_assistant_company", // operator-assistant
  "escrita:operator_playbook_article", // operator-assistant
  "escrita:payment_method", // payment-methods
  "escrita:profile_company", // users
  "escrita:profiles", // profile
  "escrita:review", // reviews
  "rpc:admin_resolve_guarantee_claim", // guarantee
  "rpc:admin_search", // command-palette
  "rpc:admin_set_booking_commission", // commission
  "rpc:admin_set_fare", // fares
  "rpc:admin_set_user_role", // users
  "rpc:apply_coupon_to_booking", // customer-coupons
  "rpc:booking_access_code", // bookings
  "rpc:booking_attribution", // attribution
  "rpc:booking_extra_days_table", // bookings
  "rpc:check_availability", // listing
  "rpc:claim_spot_guarantee", // bookings
  "rpc:commission_channel_report", // commission
  "rpc:company_access_link_revoke", // payouts
  "rpc:company_list_members", // team
  "rpc:company_remove_member", // team
  "rpc:company_set_member_role", // team
  "rpc:coupon_redeem", // customer-coupons
  "rpc:customer_coupon_wallet", // customer-coupons
  "rpc:destination_price_freshness", // blog
  "rpc:destination_price_index", // price-index
  "rpc:destination_prospect_cards", // destinations
  "rpc:get_booking_hold_max_minutes", // checkout
  "rpc:get_current_legal_document", // legal
  "rpc:get_my_identities", // identity
  "rpc:get_my_membership", // growth
  "rpc:get_my_referrals", // growth
  "rpc:get_my_wallet", // growth
  "rpc:home_featured_offers", // search
  "rpc:hub_create_platform_api_key", // manager-docs
  "rpc:hub_list_platform_api_keys", // manager-docs
  "rpc:hub_revoke_platform_api_key", // manager-docs
  "rpc:location_external_readiness", // locations
  "rpc:location_hub_readiness", // locations
  "rpc:location_occupancy_daily", // dashboard
  "rpc:locations_high_demand_today", // dashboard
  "rpc:locations_proximity", // destinations
  "rpc:lowest_daily_rate", // destinations, search
  "rpc:manager_daily_flow", // dashboard
  "rpc:manager_dashboard_overview", // dashboard
  "rpc:manager_external_exit_clicks", // attribution
  "rpc:manager_location_address_apply", // location-address-audit
  "rpc:manager_location_address_audit", // location-address-audit
  "rpc:manager_location_address_dismiss", // location-address-audit
  "rpc:manager_location_address_scan", // location-address-audit
  "rpc:manager_prospect_location_delete", // prospect-locations
  "rpc:manager_prospect_location_precheck", // prospect-locations
  "rpc:manager_prospect_location_save", // prospect-locations
  "rpc:manager_prospect_location_set_state", // prospect-locations
  "rpc:manager_prospect_locations", // prospect-locations
  "rpc:my_commission_channels", // commission
  "rpc:nearest_destination", // locations
  "rpc:open_support_ticket_count", // support
  "rpc:operator_accept_contract", // payouts
  "rpc:operator_assistant_liberado", // operator-assistant
  "rpc:operator_create_api_key", // api-keys
  "rpc:operator_delete_addon", // addons
  "rpc:operator_delete_coupon", // coupons
  "rpc:manager_business_prospects", // business-prospects (09/12/2026: prospecção B2B interna, sem tool)
  "rpc:manager_business_prospect_detail", // business-prospects (09/12/2026: prospecção B2B interna, sem tool)
  "rpc:manager_business_prospect_save", // business-prospects (09/12/2026: prospecção B2B interna, sem tool)
  "rpc:manager_business_prospect_add_note", // business-prospects (09/12/2026: prospecção B2B interna, sem tool)
  "rpc:manager_business_prospect_import_csv", // business-prospects (09/12/2026: prospecção B2B interna, sem tool)
  "rpc:manager_business_prospect_move", // business-prospects (11/12/2026: kanban de prospecção interno, sem tool, mesma decisão de 09/12)
  "rpc:manager_business_prospect_reminder_add", // business-prospects (11/12/2026: kanban de prospecção interno, sem tool, mesma decisão de 09/12)
  "rpc:manager_business_prospect_reminder_delete", // business-prospects (11/12/2026: kanban de prospecção interno, sem tool, mesma decisão de 09/12)
  "rpc:manager_business_prospect_reminder_set_done", // business-prospects (11/12/2026: kanban de prospecção interno, sem tool, mesma decisão de 09/12)
  "rpc:manager_prospect_team", // business-prospects (11/12/2026: kanban de prospecção interno, sem tool, mesma decisão de 09/12)
  "rpc:manager_prospect_seller_revoke", // business-prospects (11/12/2026: kanban de prospecção interno, sem tool, mesma decisão de 09/12)
  "rpc:manager_business_prospect_contact_add", // business-prospects (12/12/2026: meta, ranking e contato da prospecção interna, sem tool, mesma decisão de 09/12; registrado em 15/12)
  "rpc:manager_prospect_goal_config", // business-prospects (12/12/2026: meta, ranking e contato da prospecção interna, sem tool, mesma decisão de 09/12; registrado em 15/12)
  "rpc:manager_prospect_goal_set", // business-prospects (12/12/2026: meta, ranking e contato da prospecção interna, sem tool, mesma decisão de 09/12; registrado em 15/12)
  "rpc:manager_prospect_ranking", // business-prospects (12/12/2026: meta, ranking e contato da prospecção interna, sem tool, mesma decisão de 09/12; registrado em 15/12)
  "rpc:manager_prospect_team_goal", // business-prospects (12/12/2026: meta, ranking e contato da prospecção interna, sem tool, mesma decisão de 09/12; registrado em 15/12)
  "rpc:operator_delete_discount", // discounts
  "rpc:operator_list_api_keys", // api-keys
  "rpc:operator_location_occupancy", // availability
  "rpc:operator_record_flight_checkout", // bookings
  "rpc:operator_recoverable_bookings", // recovery
  "rpc:operator_respond_review", // reviews
  "rpc:operator_revoke_api_key", // api-keys
  "rpc:operator_rotate_api_key", // api-keys
  "rpc:operator_set_coupon_active", // coupons
  "rpc:operator_set_date_blocked", // availability
  "rpc:operator_set_discount_active", // discounts
  "rpc:operator_set_location_addon", // addons
  "rpc:operator_set_location_amenities", // amenities
  "rpc:operator_set_pricing", // parking-types
  "rpc:operator_set_revenue_goal", // dashboard
  "rpc:operator_update_api_key_scopes", // api-keys
  "rpc:operator_upsert_addon", // addons
  "rpc:operator_upsert_coupon", // coupons
  "rpc:operator_upsert_discount", // discounts
  "rpc:partner_booking_payables", // bookings
  "rpc:partner_contract_current", // payouts
  "rpc:partner_fee_table", // commission
  "rpc:payout_balance", // payouts
  "rpc:payout_debt_lines", // payouts
  "rpc:payout_debt_overview", // payouts
  "rpc:payout_debt_settle", // payouts
  "rpc:payout_refund_manual_mark_paid", // payouts
  "rpc:payout_release_days", // payouts
  "rpc:payout_statement", // payouts
  "rpc:pricing_schedule_cancel", // parking-types
  "rpc:pricing_schedule_create", // parking-types
  "rpc:prospect_researched_sources", // price-index. 09/12/2026: leitura pública do build (quais praças têm preço pesquisado), irmã de destination_prospect_cards; o agente lê o mesmo dado em /precos.json
  "rpc:public_coupon_offers", // customer-coupons
  "rpc:publish_legal_document", // legal
  "rpc:redeem_referral_code", // growth
  "rpc:release_booking_capacity", // checkout
  "rpc:remove_coupon_from_booking", // customer-coupons
  "rpc:renew_booking_hold", // checkout
  "rpc:set_booking_addons", // checkout
  "rpc:set_company_anticipation", // payouts
  "rpc:set_company_installments", // companies
  "rpc:set_company_take_rate", // companies
  "rpc:social_post_publish_now", // social
  "rpc:submit_review", // reviews
  "rpc:wl_mirror_trigger", // parking-types
];

describe("ADR-012: toda capacidade da tela tem ferramenta de IA", () => {
  const tela = capacidadesDaTela();
  const tools = alcanceDasTools();
  const semTool = [...tela.keys()]
    .filter((k) => {
      const [tipo, nome] = k.split(":");
      return tipo === "rpc" ? !tools.rpcs.has(nome) : !tools.escritas.has(nome);
    })
    .sort();

  it("nenhuma capacidade nova da tela nasce sem ferramenta no MCP", () => {
    expect(semTool.filter((k) => !SO_NA_TELA.includes(k))).toEqual([]);
  });

  it("a lista do que é só da tela não guarda linha que já ganhou ferramenta ou sumiu", () => {
    expect(SO_NA_TELA.filter((k) => !semTool.includes(k))).toEqual([]);
  });
});
