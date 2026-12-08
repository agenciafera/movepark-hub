/**
 * Lógica pura do wrapper de `create-booking`.
 *
 * A regra de reserva (capacidade, preço, cupom, expiração) vive na RPC
 * `create_booking_atomic`, que tem pgTAP próprio. O que estava sem teste é o wrapper:
 * o que ele valida antes de chamar, como monta os argumentos, e o `update` de UTM,
 * que é o ÚNICO ponto onde esta função escreve na `booking` fora da RPC atômica, com
 * service_role. É lá que um campo a mais no corpo viraria escrita não autorizada.
 */

export type FareTier = "basica" | "flex" | "superflex";

/**
 * O tipo mora aqui e o index importa: duas definicoes do mesmo corpo divergem, e a
 * que fica sem teste e sempre a que engana.
 *
 * O index-signature no fim nao e descuido: o corpo chega de um `req.json()`, entao ele
 * PODE trazer campo que ninguem declarou. Declarar isso e o que deixa os testes de
 * campo extra dizerem algo, em vez de o TypeScript fingir que o excesso nao existe.
 */
export type CreateBookingInput = {
  location_parking_type_id?: string;
  check_in_at?: string;
  check_out_at?: string;
  passenger_count?: number | null;
  has_pcd?: boolean;
  vehicle_id?: string | null;
  add_on_service_ids?: string[] | null;
  coupon_code?: string | null;
  origin?: string | null;
  fare_tier?: FareTier | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  /**
   * Prova da origem (E0.3.12): quando clicou, por onde entrou e de onde veio. `referrals` são as
   * chegadas SEM UTM vindas de outro site (18/11/2026), que a regra reconhece pelo domínio.
   */
  attribution?: { clicked_at?: unknown; landing_url?: unknown; referrer?: unknown; referrals?: unknown } | null;
  /** Ids do GA4 (cookies `_ga` e `_ga_<stream>`), para o purchase do servidor casar com a sessão. */
  ga?: { client_id?: unknown; session_id?: unknown } | null;
  [extra: string]: unknown;
};

export type Validacao = { ok: true } | { ok: false; status: number; erro: string };

export function validarEntrada(input: CreateBookingInput): Validacao {
  if (!input.location_parking_type_id) {
    return { ok: false, status: 400, erro: "location_parking_type_id é obrigatório" };
  }
  if (!input.check_in_at || !input.check_out_at) {
    return { ok: false, status: 400, erro: "check_in_at e check_out_at são obrigatórios" };
  }
  return { ok: true };
}

/** Origens que o navegador pode declarar: de onde a pessoa entrou no site. */
export const ORIGENS_DO_SITE = ["hub_search", "hub_destino", "hub_direct"] as const;
/** Origens dos agentes. Só valem com a prova de que a chamada veio do nosso MCP. */
export const ORIGENS_DE_AGENTE = ["mcp", "whatsapp-bot", "webchat-bot"] as const;

/**
 * A origem que vai para a reserva (varredura de 07/12/2026). Ela entra na regra de comissão
 * (`resolve_commission` casa `white_label` com a regra do white-label do parceiro) e no relatório
 * de venda dos agentes, então o corpo da requisição não decide sozinho: o navegador só declara de
 * onde entrou no site; a origem de agente exige `agenteInterno` (o MCP prova com o cabeçalho
 * interno); `white_label`, `api` e qualquer outra coisa nunca entram por aqui e viram null.
 */
export function decidirOrigem(origin: unknown, agenteInterno: boolean): string | null {
  if (typeof origin !== "string") return null;
  if ((ORIGENS_DO_SITE as readonly string[]).includes(origin)) return origin;
  if (agenteInterno && (ORIGENS_DE_AGENTE as readonly string[]).includes(origin)) return origin;
  return null;
}

/** Cabeçalho com que o MCP prova que a chamada é dele (o valor é a service key do projeto). */
export const CABECALHO_AGENTE = "x-movepark-agent";

/** Compara o segredo sem atalho por tamanho de prefixo. Vazio nunca confere. */
export function segredoConfere(recebido: string | null | undefined, esperado: string | null | undefined): boolean {
  if (!recebido || !esperado || recebido.length !== esperado.length) return false;
  let diff = 0;
  for (let i = 0; i < esperado.length; i++) diff |= recebido.charCodeAt(i) ^ esperado.charCodeAt(i);
  return diff === 0;
}

/**
 * Monta os argumentos da RPC. Nada aqui é passado adiante do corpo cru: cada
 * parâmetro é nomeado, então um campo extra enviado pelo cliente não alcança a RPC.
 */
export function montarArgsRpc(profileId: string, input: CreateBookingInput, agenteInterno = false) {
  return {
    p_profile_id: profileId,
    p_location_parking_type_id: input.location_parking_type_id,
    p_check_in_at: input.check_in_at,
    p_check_out_at: input.check_out_at,
    p_passenger_count: input.passenger_count ?? null,
    p_has_pcd: input.has_pcd ?? false,
    p_vehicle_id: input.vehicle_id ?? null,
    p_add_on_ids: input.add_on_service_ids ?? null,
    p_coupon_code: input.coupon_code ?? null,
    p_origin: decidirOrigem(input.origin, agenteInterno),
    p_fare_tier: input.fare_tier ?? "basica",
  };
}

export type DecisaoUtm =
  | { gravar: false }
  | { gravar: true; patch: { utm_source: string | null; utm_medium: string | null; utm_campaign: string | null } };

/**
 * Decide se o `update` de UTM roda, e com qual payload.
 *
 * O patch é montado a partir de TRÊS campos nomeados, nunca do corpo inteiro. É o
 * que impede alguém de mandar `status` ou `total_amount` no mesmo JSON e ver isso
 * chegar num update com service_role, que ignora RLS.
 */
export function decidirUtm(
  bookingId: string | undefined,
  input: CreateBookingInput,
): DecisaoUtm {
  if (!bookingId) return { gravar: false };
  if (!input.utm_source && !input.utm_medium && !input.utm_campaign) {
    return { gravar: false };
  }
  return {
    gravar: true,
    patch: {
      utm_source: input.utm_source ?? null,
      utm_medium: input.utm_medium ?? null,
      utm_campaign: input.utm_campaign ?? null,
    },
  };
}

/** Chegada sem UTM vinda de outro site: de onde, quando e por qual página entrou. */
export type Chegada = { referrer: string; arrived_at: string; landing_url: string | null };

export type Atribuicao = {
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  clicked_at: string | null;
  landing_url: string | null;
  referrer: string | null;
  /** Só aparece quando há chegada válida. A mais nova primeiro, no máximo `MAX_CHEGADAS`. */
  referrals?: Chegada[];
};

/** Quantas chegadas o banco confere. O navegador guarda o mesmo número (src/lib/utm.ts). */
export const MAX_CHEGADAS = 5;

function texto(v: unknown, max: number): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
}

function dataIso(v: unknown): string | null {
  const raw = texto(v, 40);
  const d = raw ? new Date(raw) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null;
}

function caminho(v: unknown): string | null {
  const t = texto(v, 500);
  return t && t.startsWith("/") && !t.startsWith("//") ? t : null;
}

function enderecoWeb(v: unknown): string | null {
  const t = texto(v, 500);
  return t && /^https?:\/\//i.test(t) ? t : null;
}

/**
 * As chegadas sem UTM (18/11/2026). Cada uma precisa de endereço http(s) E de hora legível: sem a
 * hora não há janela para conferir, e o banco a ignoraria de qualquer jeito. Ordena da mais nova
 * para a mais velha, porque o banco confere nessa ordem e a primeira que casar vence.
 */
export function montarChegadas(raw: unknown): Chegada[] {
  if (!Array.isArray(raw)) return [];
  const out: Chegada[] = [];
  for (const item of raw.slice(0, 20)) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const referrer = enderecoWeb(r.referrer);
    const arrived_at = dataIso(r.arrived_at);
    if (!referrer || !arrived_at) continue;
    out.push({ referrer, arrived_at, landing_url: caminho(r.landing_url) });
  }
  return out.sort((x, y) => y.arrived_at.localeCompare(x.arrived_at)).slice(0, MAX_CHEGADAS);
}

/**
 * Monta a prova da origem que vai para `booking_apply_commission` (E0.3.12).
 *
 * Mesmo cuidado do patch de UTM: só campos NOMEADOS, cada um com tipo e tamanho conferidos,
 * porque isto vira jsonb gravado com service_role. Data ilegível vira null (o banco trata como
 * "sem data do clique"), página de entrada tem que ser caminho do próprio site e o referrer tem
 * que ser http(s). Sem UTM e sem chegada de outro site não há o que provar: devolve null e a
 * reserva é do Hub, salvo o white-label, que o banco reconhece pela `origin`.
 */
export function montarAtribuicao(input: CreateBookingInput): Atribuicao | null {
  const utm_source = texto(input.utm_source, 200);
  const utm_medium = texto(input.utm_medium, 200);
  const utm_campaign = texto(input.utm_campaign, 200);
  const a = input.attribution && typeof input.attribution === "object" ? input.attribution : {};
  const referrals = montarChegadas(a.referrals);
  const temUtm = !!(utm_source || utm_medium || utm_campaign);
  if (!temUtm && referrals.length === 0) return null;

  return {
    utm_source,
    utm_medium,
    utm_campaign,
    // Os campos do clique só valem junto do UTM: sem ele, não houve clique rastreado.
    clicked_at: temUtm ? dataIso(a.clicked_at) : null,
    landing_url: temUtm ? caminho(a.landing_url) : null,
    referrer: temUtm ? enderecoWeb(a.referrer) : null,
    ...(referrals.length > 0 ? { referrals } : {}),
  };
}

export type PatchGa = { ga_client_id: string | null; ga_session_id: string | null };

/**
 * Os ids do GA4 que vão para a reserva (docs/specs/analytics-ecommerce.md §3). Mesmo cuidado
 * do UTM: dois campos NOMEADOS, cada um com formato conferido, porque viram escrita com
 * service_role. O `client_id` do GA é `<aleatório>.<timestamp>` e o `session_id` é um
 * timestamp; qualquer outra coisa é descartada (vira null), nunca gravada.
 */
export function decidirGa(bookingId: string | undefined, input: CreateBookingInput): { gravar: false } | { gravar: true; patch: PatchGa } {
  if (!bookingId) return { gravar: false };
  const ga = input.ga && typeof input.ga === "object" ? input.ga : null;
  if (!ga) return { gravar: false };
  const client = texto(ga.client_id, 64);
  const session = texto(ga.session_id, 32);
  const ga_client_id = client && /^\d{1,20}\.\d{1,20}$/.test(client) ? client : null;
  const ga_session_id = ga_client_id && session && /^\d{1,20}$/.test(session) ? session : null;
  if (!ga_client_id) return { gravar: false };
  return { gravar: true, patch: { ga_client_id, ga_session_id } };
}
