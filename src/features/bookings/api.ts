import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/types/database";
import type {
  BookingStatus,
  BookingWithRelations,
  BookingsPageSummary,
  UnifiedBookingRow,
  WlListRow,
} from "@/types/domain";
import type { PartnerPayablesEntry } from "./bookingFees.logic";
import type { BookingHistoryEntry } from "./bookingHistory.logic";
import { parseExtraDaysTable, type ExtraDaysTable } from "./extraDays.logic";
import { CHANNEL_ORIGINS, type ChannelFilter, type PaymentMethodFilter } from "./bookingList.logic";

type BookingUpdate = Database["public"]["Tables"]["booking"]["Update"];

export type BookingFilters = {
  status?: BookingStatus[];
  companyIds?: string[];
  locationIds?: string[];
  from?: string;
  to?: string;
  /**
   * Qual data o `from`/`to` recorta. Padrão `check_in_at` (o pátio olha quem chega). O Manager
   * usa `created_at`, a data da compra: reserva feita hoje para a semana que vem aparece hoje
   * (decidido em 16/09/2026, quando a primeira reserva de teste sumiu da lista por ter check-in
   * amanhã). A ordenação NÃO acompanha o campo: a lista sai sempre da compra mais recente para a
   * mais antiga (`created_at desc`), nas duas telas (decidido em 05/10/2026, porque ordenar por
   * check-in jogava a reserva recém-feita para o meio da lista do Operator).
   */
  dateField?: "check_in_at" | "created_at";
  /** Código da reserva, nome, e-mail ou telefone do cliente (snapshot da reserva). */
  search?: string;
  /** Forma do pagamento; `none` = reserva que nunca teve pagamento. */
  paymentMethod?: PaymentMethodFilter;
  /** Canal de venda (agrupa `booking.origin`). */
  channel?: ChannelFilter;
  /** Comparecimento, nas duas origens (13/10/2026): chegou, não veio ou ainda pendente. */
  attendance?: "compareceu" | "no_show" | "pendente";
  /** Só reservas com (true) ou sem (false) PCD. */
  pcd?: boolean;
  /** Adicional (14/10/2026): `any` = qualquer um, `none` = nenhum, senão o nome do adicional. */
  addOn?: string;
  /** Afiliado: só o site tem; `true` deixa só reserva do site. */
  affiliated?: boolean;
  /** Fonte da campanha (`utm_source`), sem diferença de caixa. */
  utmSource?: string;
  /** Com (true) ou sem (false) troca de placa registrada. */
  plateChanged?: boolean;
};

export const bookingsKeys = {
  all: ["bookings"] as const,
  detail: (id: string) => [...bookingsKeys.all, "detail", id] as const,
  recent: (locationIds?: string[]) => [...bookingsKeys.all, "recent", locationIds] as const,
};

const baseSelect =
  "*, profile:profiles(id, full_name, tax_id), location:location(id, name, slug, timezone, company:company(id, name, slug)), vehicle:vehicle(id, license_plate, model, color), payments:payment(id, status, refunded_at, created_at, paid_at, method, installments), fare_extensions:booking_fare_extension(id, kind, flight_number, new_check_out_at, requested_check_out_at, overage_daily_cents, overage_cents, actual_check_out_at, overage_charged_cents, overage_note, partner_credit_cents), items:booking_item(item_type, parking_type:parking_type(name))";

/**
 * Lista única, Hub + white-label (reservas-unificadas-hub-wl.md § 3).
 *
 * O servidor (`bookings_list_page`, com a permissão de quem chama) junta as duas origens, aplica
 * os filtros, ordena pela compra e pagina. A reserva do Hub volta só com o id e é montada aqui com
 * a mesma consulta de sempre (`baseSelect`: pagamento, dinheiro, proteção de voo), então a linha
 * do Hub é idêntica à de antes. A do site já vem pronta.
 */
export type BookingPageFilters = BookingFilters & {
  /** Origem: todas, só Hub ou só site. Para quem não tem white-label o servidor nem lê o site. */
  source?: "all" | "hub" | "wl";
  /** Visão do estacionamento: só reserva que virou venda (mesma regra de `partnerSeesBooking`). */
  partnerView?: boolean;
  /**
   * Leitura do balcão (papel Operação, sem `finance:read`): a reserva vem da RPC
   * `operator_bookings_by_ids`, sem valor nenhum. Quem tem o escopo lê a tabela como sempre.
   */
  counter?: boolean;
  page: number;
  pageSize: number;
};

export type BookingsPage = {
  total: number;
  rows: UnifiedBookingRow[];
  summary: BookingsPageSummary;
};

const EMPTY_SUMMARY: BookingsPageSummary = {
  hub: { total: 0, paid: 0, pix: 0, card: 0, paid_amount: 0, awaiting: 0, lost: 0 },
  wl: { total: 0, paid: 0, paid_amount: 0 },
};

// A RPC não está em `database.ts` (o gen types vem apagando tipos que existem; ver
// src/features/wl-health/api.ts). O cast fica aqui só.
function rpc(fn: string, args: Record<string, unknown>) {
  const call = supabase.rpc.bind(supabase) as unknown as (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string } | null }>;
  return call(fn, args);
}

async function fetchBookingsPage(
  f: BookingPageFilters,
  withSummary = false,
): Promise<BookingsPage> {
  const { data, error } = await rpc("bookings_list_page", {
    p_source: f.source ?? "all",
    p_statuses: f.status?.length ? f.status : null,
    p_location_ids: f.locationIds?.length ? f.locationIds : null,
    p_company_ids: f.companyIds?.length ? f.companyIds : null,
    p_date_field: f.dateField ?? "check_in_at",
    p_from: f.from ?? null,
    p_to: f.to ?? null,
    p_search: f.search?.trim() || null,
    p_payment: f.paymentMethod ?? null,
    p_channel_origins: f.channel ? CHANNEL_ORIGINS[f.channel] : null,
    p_partner_view: f.partnerView ?? false,
    p_limit: f.pageSize,
    p_offset: f.page * f.pageSize,
    // O resumo do recorte não muda de uma página para outra: só `useBookingsSummary` o pede.
    p_with_summary: withSummary,
    p_attendance: f.attendance ?? null,
    p_pcd: f.pcd ?? null,
    p_add_on: f.addOn ?? null,
    p_affiliated: f.affiliated ?? null,
    p_utm_source: f.utmSource ?? null,
    p_plate_changed: f.plateChanged ?? null,
  });
  if (error) throw new Error(error.message);
  const r = (data ?? {}) as {
    total?: number;
    items?: { source: "hub" | "wl"; id: string; wl?: WlListRow }[];
    summary?: BookingsPageSummary;
  };
  const items = r.items ?? [];

  const hubIds = items.filter((i) => i.source === "hub").map((i) => i.id);
  const hubById = new Map<string, BookingWithRelations>();
  if (hubIds.length && f.counter) {
    // Balcão: a policy de `booking` só libera a linha a quem tem `finance:read`, então a reserva
    // vem pela RPC, na mesma forma do `baseSelect` e com os valores nulos.
    const { data: hub, error: hubErr } = await rpc("operator_bookings_by_ids", { p_ids: hubIds });
    if (hubErr) throw new Error(hubErr.message);
    for (const b of (Array.isArray(hub) ? hub : []) as BookingWithRelations[]) hubById.set(b.id, b);
  } else if (hubIds.length) {
    const { data: hub, error: hubErr } = await supabase
      .from("booking")
      .select(baseSelect)
      .in("id", hubIds);
    if (hubErr) throw hubErr;
    for (const b of (hub ?? []) as unknown as BookingWithRelations[]) hubById.set(b.id, b);
  }

  const rows: UnifiedBookingRow[] = [];
  for (const i of items) {
    if (i.source === "wl" && i.wl) rows.push({ source: "wl", id: i.id, wl: i.wl });
    else if (i.source === "hub" && hubById.has(i.id))
      rows.push({ source: "hub", id: i.id, booking: hubById.get(i.id)! });
  }
  return { total: Number(r.total ?? 0), rows, summary: r.summary ?? EMPTY_SUMMARY };
}

/**
 * Teto de linhas por chamada da RPC `bookings_list_page` (`v_limit`, `least(p_limit, 200)`). Pedir
 * mais não adianta: a RPC devolve 200 e a tela achava que a lista tinha acabado.
 */
export const RPC_PAGE_CAP = 200;

/**
 * Todas as linhas do recorte, para exportar (fase 6): a mesma consulta da tela, página a página no
 * teto da RPC, até `max`. Devolve também o total, para a tela avisar quando o recorte passa do teto.
 *
 * Bug de 03/12/2026: o export pedia 500 por página, recebia 200 (o teto) e, como veio menos do que
 * pediu, parava ali. Uma lista de 250 reservas saía com 200 na planilha. Agora o laço anda pelo
 * total que a própria RPC informa, e não pelo tamanho da página devolvida.
 */
export async function fetchBookingsForExport(
  filters: Omit<BookingPageFilters, "page" | "pageSize">,
  max: number,
  /** Andamento, página a página, para a tela mostrar o progresso de uma planilha grande. */
  onProgress?: (fetched: number, total: number) => void,
): Promise<{ total: number; rows: UnifiedBookingRow[] }> {
  const pageSize = RPC_PAGE_CAP;
  const rows: UnifiedBookingRow[] = [];
  let total = 0;
  for (let page = 0; rows.length < max; page++) {
    const r = await fetchBookingsPage({ ...filters, page, pageSize });
    total = r.total;
    rows.push(...r.rows);
    onProgress?.(Math.min(rows.length, max), Math.min(total, max));
    // Acabou quando o offset passou do total, ou quando a RPC não devolveu nada (defesa contra laço
    // infinito se o total mudar entre uma página e outra).
    if ((page + 1) * pageSize >= total || r.rows.length === 0) break;
  }
  return { total, rows: rows.slice(0, max) };
}

/**
 * Histórico da reserva com quem fez (`booking_history`, fase 6). A chave fica sob `bookingsKeys.all`
 * para a marcação de check-in/no-show na própria tela já recarregar a linha do tempo.
 */
export function useBookingHistory(bookingId: string | undefined) {
  return useQuery({
    queryKey: [...bookingsKeys.all, "history", bookingId ?? ""] as const,
    enabled: !!bookingId,
    queryFn: async (): Promise<BookingHistoryEntry[]> => {
      const { data, error } = await rpc("booking_history", { p_booking_id: bookingId });
      if (error) throw new Error(error.message);
      return Array.isArray(data) ? (data as BookingHistoryEntry[]) : [];
    },
  });
}

export function useBookingsPage(filters: BookingPageFilters, enabled = true) {
  return useQuery({
    queryKey: [...bookingsKeys.all, "page", filters] as const,
    queryFn: () => fetchBookingsPage(filters),
    enabled,
    placeholderData: (prev) => prev,
  });
}

/** Os filtros do recorte, sem a página (chave do resumo, que não muda entre páginas). */
export function withoutPage(f: BookingPageFilters): Omit<BookingPageFilters, "page" | "pageSize"> {
  const r: Partial<BookingPageFilters> = { ...f };
  delete r.page;
  delete r.pageSize;
  return r as Omit<BookingPageFilters, "page" | "pageSize">;
}

/**
 * Resumo do recorte (números por origem), uma vez por conjunto de filtros: a chave não leva a
 * página, então trocar de página não refaz a conta (13/10/2026, desempenho da lista única).
 */
export function useBookingsSummary(filters: Omit<BookingPageFilters, "page" | "pageSize">) {
  return useQuery({
    queryKey: [...bookingsKeys.all, "summary", filters] as const,
    queryFn: async () =>
      (await fetchBookingsPage({ ...filters, page: 0, pageSize: 1 }, true)).summary,
    placeholderData: (prev) => prev,
  });
}

/**
 * Select da tela da reserva: as relações da lista, com o pagamento completo (split, taxa,
 * abatimento, estorno), que é de onde saem os valores destrinchados. A RLS de `payment` já deixa
 * a empresa ler os pagamentos das próprias reservas, então vale para Manager e Operator.
 */
const detailSelect = baseSelect.replace(
  "payments:payment(id, status, refunded_at, created_at, paid_at, method, installments)",
  "payments:payment(id, status, refunded_at, created_at, paid_at, method, amount, installments, split, split_sent_to_gateway, debt_recovered_cents, gateway_fee_cents, partner_release_at, refunded_amount, refund_absorbed_by_master, refund_partner_cents, anticipation_comp_cents, anticipation_fee_partner_cents, anticipation_fee_movepark_cents, anticipation_credit_cents, anticipation_estimate_cents)",
);

/**
 * Uma reserva pelo código, com as relações da lista e o pagamento completo (tela de detalhe).
 * `counter` (balcão, sem `finance:read`): vem da RPC `operator_booking_by_code`, sem valor.
 */
export function useBookingByCode(
  code: string | undefined,
  opts: { counter?: boolean; /** Relê a cada 3 s, enquanto um PIX gerado pela equipe espera. */ poll?: boolean } = {},
) {
  const counter = opts.counter ?? false;
  return useQuery({
    queryKey: [...bookingsKeys.all, "by-code", code ?? "", counter] as const,
    enabled: !!code,
    refetchInterval: opts.poll ? 3000 : false,
    queryFn: async (): Promise<BookingWithRelations | null> => {
      if (counter) {
        const { data, error } = await rpc("operator_booking_by_code", { p_code: code! });
        if (error) throw new Error(error.message);
        return (data ?? null) as BookingWithRelations | null;
      }
      const { data, error } = await supabase
        .from("booking")
        .select(detailSelect)
        .eq("code", code!)
        .limit(1);
      if (error) throw error;
      return ((data ?? [])[0] ?? null) as unknown as BookingWithRelations | null;
    },
  });
}

export function useRecentBookings(limit = 20, locationIds?: string[]) {
  return useQuery({
    queryKey: bookingsKeys.recent(locationIds),
    queryFn: async () => {
      let q = supabase
        .from("booking")
        .select(baseSelect)
        .is("deleted_at", null)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (locationIds?.length) q = q.in("location_id", locationIds);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as BookingWithRelations[];
    },
  });
}

type UpdateStatusInput = {
  bookingId: string;
  status: BookingStatus;
  timestamp?: { field: "checked_in_at" | "checked_out_at"; value: string };
  notes?: string;
};

// Escrita direta na reserva: o trigger `booking_guard_write_allowlist` só aceita do staff `status`,
// `checked_in_at`, `checked_out_at` e `notes`. Campo novo neste patch exige migration na allowlist
// (docs/specs/booking-flow.md), senão o PATCH volta 403.
export function useUpdateBookingStatus(opts: { counter?: boolean } = {}) {
  const qc = useQueryClient();
  const counter = opts.counter ?? false;
  return useMutation({
    mutationFn: async ({ bookingId, status, timestamp, notes }: UpdateStatusInput) => {
      if (counter) {
        // Balcão: o UPDATE com `where` também passa pela policy de SELECT, que não libera a linha
        // sem `finance:read`. A RPC confere `bookings:write`/`bookings:checkin` e grava as mesmas
        // quatro colunas que o gatilho de allowlist aceita.
        const { error } = await rpc("operator_set_booking_status", {
          p_booking_id: bookingId,
          p_status: status,
          p_checked_in_at: timestamp?.field === "checked_in_at" ? timestamp.value : null,
          p_checked_out_at: timestamp?.field === "checked_out_at" ? timestamp.value : null,
          p_notes: notes ?? null,
          p_set_notes: notes !== undefined,
        });
        if (error) throw new Error(error.message);
        return;
      }
      const patch: BookingUpdate = { status };
      if (timestamp) patch[timestamp.field] = timestamp.value;
      if (notes !== undefined) patch.notes = notes;
      const { error } = await supabase.from("booking").update(patch).eq("id", bookingId);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bookingsKeys.all });
    },
  });
}

/**
 * Check-out de reserva com proteção de voo acionada (25/09/2026): registra a saída real e o que o
 * balcão cobrou pelo excedente. A RPC confere o escopo, calcula o excedente e conclui a reserva.
 */
export function useRecordFlightCheckout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      bookingId: string;
      actualCheckOutAt: string;
      chargedCents: number;
      note: string | null;
    }) => {
      const { data, error } = await supabase.rpc("operator_record_flight_checkout", {
        p_booking_id: args.bookingId,
        p_actual_check_out_at: args.actualCheckOutAt,
        p_overage_charged_cents: args.chargedCents,
        p_note: args.note ?? undefined,
      });
      if (error) throw error;
      return data as {
        overage_cents: number;
        overage_charged_cents: number;
        actual_check_out_at: string;
      };
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: bookingsKeys.all }),
  });
}

export type CancelBookingResult = {
  status: string;
  refunded: boolean;
  refund_pending: boolean;
  /** O gateway recusou o estorno de forma definitiva: a devolução foi para a fila manual. */
  refund_manual?: boolean;
};

/**
 * Cancela uma reserva como staff (operador/hub_admin) via Edge `cancel-booking`, que estorna o
 * pagamento quando aplicável (E0.3.2). Staff pode estornar como override (fora da janela de 24h).
 */
export function useCancelBookingStaff() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (bookingCode: string): Promise<CancelBookingResult> => {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Sessão expirada. Entre novamente.");

      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/cancel-booking`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ booking_code: bookingCode }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? `Falha ao cancelar (HTTP ${res.status})`);
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bookingsKeys.all });
    },
  });
}

// ── Rastro do gateway (E0.3.9) ───────────────────────────────────────────────

export type GatewayTrailPayment = {
  id: string;
  kind: string;
  method: string | null;
  status: string;
  amount: number;
  installments: number | null;
  provider_payment_id: string | null;
  provider_charge_id: string | null;
  created_at: string;
  paid_at: string | null;
  expires_at: string | null;
  refunded_at: string | null;
  refunded_amount: number | null;
  refund_reason: string | null;
  refund_absorbed_by_master: boolean;
  refund_partner_cents: number;
  refund_partner_balance_cents: number | null;
  refund_split: unknown;
  /** Estorno avulso pelo Manager: a reserva ficou como estava. */
  refund_keeps_booking?: boolean;
  refund_requested_by_email?: string | null;
  split:
    | {
        role?: string;
        recipientId?: string | null;
        amount: number;
        liable?: boolean;
        chargeProcessingFee?: boolean;
      }[]
    | null;
  split_sent_to_gateway: boolean | null;
  debt_recovered_cents: number;
  gateway_fee_cents: number | null;
  gateway_fee_synced_at: string | null;
  partner_release_at: string | null;
  pix_qr_code_url: string | null;
};

export type GatewayTrailEvent = {
  id: string;
  payment_id: string | null;
  kind: string;
  http_status: number | null;
  request: unknown;
  response: unknown;
  note: string | null;
  created_at: string;
};

export type GatewayTrail = { payments: GatewayTrailPayment[]; events: GatewayTrailEvent[] };

/**
 * O que a Pagar.me devolveu para esta reserva (RPC `booking_gateway_trail`): os pagamentos com
 * order e charge, split, estorno, taxa e liberação, e o rastro de cada chamada (cobrança,
 * estorno, webhooks) com a resposta crua. Só hub_admin; para os outros a RPC devolve nulo.
 */
export function useBookingGatewayTrail(bookingId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [...bookingsKeys.all, "gateway-trail", bookingId ?? "none"] as const,
    enabled: enabled && !!bookingId,
    queryFn: async (): Promise<GatewayTrail | null> => {
      const rpc = supabase.rpc.bind(supabase) as unknown as (
        fn: "booking_gateway_trail",
        a: { p_booking_id: string },
      ) => PromiseLike<{ data: GatewayTrail | null; error: { message: string } | null }>;
      const { data, error } = await rpc("booking_gateway_trail", { p_booking_id: bookingId! });
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

/**
 * Tabela de dias a mais da reserva (26/11/2026), para o balcão cobrar quem sai depois do combinado.
 * Preço de tabela (o da compra, ou o de hoje em reserva antiga), nunca o que a reserva pagou; por
 * isso o balcão, que não lê `booking`, também chama. Nulo quando a vaga não tem tabela.
 */
export function useExtraDaysTable(bookingId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [...bookingsKeys.all, "extra-days", bookingId ?? "none"] as const,
    enabled: enabled && !!bookingId,
    queryFn: async (): Promise<ExtraDaysTable | null> => {
      const { data, error } = await supabase.rpc("booking_extra_days_table", {
        p_booking_id: bookingId!,
      });
      if (error) throw error;
      return parseExtraDaysTable(data);
    },
  });
}

/**
 * Recebíveis da reserva na visão do estacionamento (24/11/2026), para o "Ver taxas" do Operator.
 * A RPC exige finance:read na empresa da reserva e não devolve o id do recebedor na Pagar.me.
 */
export function usePartnerBookingPayables(bookingId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [...bookingsKeys.all, "partner-payables", bookingId ?? "none"] as const,
    enabled: enabled && !!bookingId,
    queryFn: async (): Promise<PartnerPayablesEntry[]> => {
      const { data, error } = await supabase.rpc("partner_booking_payables", {
        p_booking_id: bookingId!,
      });
      if (error) throw error;
      return (data ?? []) as unknown as PartnerPayablesEntry[];
    },
  });
}

const REFUND_PAYMENT_URL =`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/refund-payment`;

/**
 * Estorna UM pagamento sem cancelar a reserva (hub_admin, Edge `refund-payment`, 19/10/2026).
 * O motivo é obrigatório e fica no pagamento e no rastro, com quem pediu.
 */
export function useRefundPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      paymentId: string;
      reason: string;
    }): Promise<{ ok: boolean; status: string; refund_pending: boolean }> => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("Sessão expirada. Entre novamente.");
      const res = await fetch(REFUND_PAYMENT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ payment_id: args.paymentId, reason: args.reason }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? `Falha (HTTP ${res.status})`);
      return body;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: bookingsKeys.all });
      qc.invalidateQueries({ queryKey: ["payout-recipients"] });
      qc.invalidateQueries({ queryKey: ["payout-accounts"] });
    },
  });
}

const RESEND_CONFIRMATION_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/resend-booking-confirmation`;

export type ResendConfirmationResult = {
  ok: boolean;
  code: string;
  to: string;
  outcome: "sent" | "held" | "not_sent";
  previous_sent_at: string | null;
  sent_at: string | null;
};

/**
 * Manda de novo ao cliente o e-mail de confirmação, com o voucher em PDF em anexo (hub_admin, Edge
 * `resend-booking-confirmation`, 15/12/2026). `held`: a unidade tem integração de cancela e o
 * e-mail sai quando o código chegar.
 */
export function useResendBookingConfirmation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      code: string;
      /** Destino digitado por quem envia. Sem ele, vai para o contato da reserva. */
      email?: string;
    }): Promise<ResendConfirmationResult> => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("Sessão expirada. Entre novamente.");
      const res = await fetch(RESEND_CONFIRMATION_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ code: args.code, ...(args.email ? { email: args.email } : {}) }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? `Falha (HTTP ${res.status})`);
      return body;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: bookingsKeys.all }),
  });
}

const RECONCILE_FEES_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/reconcile-gateway-fees`;

/**
 * Apura no gateway a taxa e a data de liberação das cobranças de UMA reserva (hub_admin). A tela
 * da reserva chama ao abrir quando a taxa ainda não foi apurada: o cron demora até 30 min e o
 * recebível já existe segundos depois do pagamento.
 */
export function useReconcileBookingFees() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      bookingId: string,
    ): Promise<{ ok: boolean; checked: number; updated: number }> => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) throw new Error("Sessão expirada. Entre novamente.");
      const res = await fetch(RECONCILE_FEES_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ booking_id: bookingId }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? `Falha (HTTP ${res.status})`);
      return body;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: bookingsKeys.all }),
  });
}

export type BookingFilterOptions = { add_ons: string[]; utm_sources: string[] };

/**
 * Opções dos selects de adicional e de fonte da campanha, do que quem chama enxerga no último ano
 * (`bookings_filter_options`). Mudam devagar: ficam 10 minutos sem refazer a conta.
 */
export function useBookingFilterOptions(companyIds?: string[]) {
  return useQuery({
    queryKey: [...bookingsKeys.all, "filter-options", companyIds ?? null] as const,
    queryFn: async (): Promise<BookingFilterOptions> => {
      const { data, error } = await rpc("bookings_filter_options", {
        p_company_ids: companyIds?.length ? companyIds : null,
      });
      if (error) throw new Error(error.message);
      const r = (data ?? {}) as Partial<BookingFilterOptions>;
      return { add_ons: r.add_ons ?? [], utm_sources: r.utm_sources ?? [] };
    },
    staleTime: 10 * 60 * 1000,
  });
}
