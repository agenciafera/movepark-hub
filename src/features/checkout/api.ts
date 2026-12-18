import * as React from "react";
import type { GooglePayConfig } from "@/lib/google-pay";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { resolveParkingLogo, type ParkingLogo } from "@/lib/parkingLogo";
import { parseInstallmentPolicy, type InstallmentPolicy } from "@/lib/installments";
import {
  resolveBookingCoupon,
  shouldPollCheckout,
  type CheckoutCoupon,
} from "@/features/checkout/checkout.logic";
import { parseHandoffToken } from "@/features/checkout/handoff";

export type PriceBreakdown = {
  currency: string;
  days: number;
  strategy: string | null;
  base_price: number;
  old_price: number | null;
  subtotal: number;
  auto_discount: { amount: number; rule_id: string | null; label: string | null } | null;
  coupon: { code: string; discount: number } | null;
  fare?: { tier: string; label: string; amount: number } | null;
  total: number;
  line_items: unknown[];
};

export type BookingForCheckout = {
  id: string;
  code: string;
  status: "pending" | "confirmed" | "checked_in" | "completed" | "cancelled" | "expired" | "no_show";
  total_amount: number;
  currency: string;
  price_breakdown: PriceBreakdown | null;
  check_in_at: string;
  check_out_at: string;
  fare_cancel_until: string | null;
  expires_at: string | null;
  created_at: string;
  passenger_count: number | null;
  has_pcd: boolean;
  vehicle_id: string | null;
  profile_id: string;
  customer_name: string | null;
  customer_first_name: string | null;
  customer_last_name: string | null;
  customer_phone: string | null;
  customer_email: string | null;
  customer_tax_id: string | null;
  passenger_first_name: string | null;
  passenger_last_name: string | null;
  passenger_phone: string | null;
  /** Tarifa escolhida na ficha; a Superflex pergunta o voo no checkout. */
  fare_tier: string | null;
  /** Número do voo (opcional, Superflex): prova da proteção contra atraso. */
  flight_number: string | null;
  /**
   * Parcelamento congelado na reserva (regra de repasse > padrão da empresa, 09/11/2026). Os dois
   * nulos = política da plataforma. O servidor aplica o mesmo par em `create-card-charge`.
   */
  commission_installments_max: number | null;
  commission_installments_interest_free: number | null;
  location: {
    id: string;
    slug: string;
    name: string;
    address: string | null;
    /** Fonte primária das capacidades da unidade (ADR-009). */
    checkout_mode: string | null;
    /** Fotos da unidade. A primeira vira a miniatura do resumo. */
    photos: string[];
    /** Nome canônico da ficha, para o `item_name` do analytics bater com o da busca. */
    public_name: string | null;
    company: { slug: string; name: string };
    /** Logo de quem opera a vaga (unidade antes da empresa). Ver `@/lib/parkingLogo`. */
    logo?: ParkingLogo;
    /** Destino da unidade: vira `item_category` nos eventos de e-commerce. */
    destination: { code: string | null; name: string } | null;
    /**
     * Conta do Google Ads do parceiro que recebe a conversão desta unidade (bloco `partner` do
     * `purchase`). Nulos quando a unidade não tem conta própria; a da Movepark recebe sempre.
     */
    ads_conversion_id: string | null;
    ads_conversion_label: string | null;
    /** ID da métrica do GA4 do parceiro, que recebe cópia dos eventos do checkout. */
    ga4_measurement_id: string | null;
    /**
     * Aviso do estacionamento (Markdown restrito), mostrado no resumo antes de pagar. Nulo = nada.
     * Ver docs/specs/aviso-do-estacionamento.md.
     */
    partner_notice_md: string | null;
  };
  items: {
    id: string;
    item_type: "parking" | "add_on";
    quantity: number;
    unit_price: number;
    subtotal: number;
    parking_type: { code: string; name: string } | null;
    /** Id do serviço, pro passo de adicionais abrir com o que já está marcado. */
    add_on_service_id: string | null;
    add_on_service: { name: string } | null;
  }[];
  payment: {
    id: string;
    status: "pending" | "authorized" | "paid" | "refunded" | "failed" | "cancelled";
    provider: string;
    /** `pix` ou `card`: é o `payment_type` do `purchase`. */
    method: string | null;
    paid_at: string | null;
  } | null;
  /** Cupom aplicado, lido do snapshot da reserva (ver `resolveBookingCoupon`). */
  coupon: CheckoutCoupon | null;
};

const checkoutKey = (code: string) => ["checkout-booking", code] as const;

/**
 * Carrega booking pelo code + items + location + último payment.
 * Faz polling rápido enquanto status='pending' pra detectar confirmação automática.
 */
export function useCheckoutBooking(code: string | undefined) {
  return useQuery({
    queryKey: code ? checkoutKey(code) : ["checkout-booking", "none"],
    queryFn: async (): Promise<BookingForCheckout | null> => {
      if (!code) return null;
      const { data, error } = await supabase
        .from("booking")
        .select(
          `id, code, status, total_amount, currency, price_breakdown, check_in_at, check_out_at,
           fare_cancel_until, expires_at, created_at, passenger_count, has_pcd, vehicle_id, profile_id,
           customer_name, customer_first_name, customer_last_name, customer_phone, customer_email,
           customer_tax_id, passenger_first_name, passenger_last_name, passenger_phone, fare_tier, flight_number,
           commission_installments_max, commission_installments_interest_free,
           location:location!inner(id, slug, name, address, photos, checkout_mode, public_name,
             ads_conversion_id, ads_conversion_label, ga4_measurement_id, logo_url, logo_dark_url,
             partner_notice_md,
             company:company!inner(slug, name, logo_url, logo_dark_url),
             destination:destination(code, name)),
           items:booking_item(id, item_type, quantity, unit_price, subtotal, add_on_service_id,
             parking_type:parking_type(code, name),
             add_on_service:add_on_service(name)
           ),
           coupons:booking_coupon(discount_applied),
           payments:payment(id, status, provider, method, paid_at, created_at)`,
        )
        .eq("code", code)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      // deno-lint-ignore no-explicit-any
      const row = data as any;
      const payments = (row.payments ?? [])
        .slice()
        // deno-lint-ignore no-explicit-any
        .sort((a: any, b: any) => b.created_at.localeCompare(a.created_at));
      const lastPayment = payments[0] ?? null;
      const bc = (row.coupons ?? [])[0] ?? null;
      return {
        id: row.id,
        code: row.code,
        status: row.status,
        total_amount: Number(row.total_amount),
        currency: row.currency,
        price_breakdown: (row.price_breakdown as PriceBreakdown | null) ?? null,
        check_in_at: row.check_in_at,
        check_out_at: row.check_out_at,
        fare_cancel_until: row.fare_cancel_until,
        expires_at: row.expires_at,
        created_at: row.created_at,
        passenger_count: row.passenger_count,
        has_pcd: row.has_pcd,
        vehicle_id: row.vehicle_id,
        profile_id: row.profile_id,
        customer_name: row.customer_name,
        customer_first_name: row.customer_first_name,
        customer_last_name: row.customer_last_name,
        customer_phone: row.customer_phone,
        customer_email: row.customer_email,
        customer_tax_id: row.customer_tax_id,
        passenger_first_name: row.passenger_first_name,
        passenger_last_name: row.passenger_last_name,
        passenger_phone: row.passenger_phone,
        fare_tier: row.fare_tier ?? null,
        flight_number: row.flight_number ?? null,
        commission_installments_max: row.commission_installments_max ?? null,
        commission_installments_interest_free: row.commission_installments_interest_free ?? null,
        location: {
          ...row.location,
          // `photos` é jsonb no banco: normaliza pra array antes de sair daqui,
          // igual o listing faz, pra tela não precisar checar o formato.
          photos: Array.isArray(row.location?.photos) ? (row.location.photos as string[]) : [],
          public_name: row.location?.public_name ?? null,
          destination: row.location?.destination ?? null,
          ads_conversion_id: row.location?.ads_conversion_id ?? null,
          ads_conversion_label: row.location?.ads_conversion_label ?? null,
          ga4_measurement_id: row.location?.ga4_measurement_id ?? null,
          partner_notice_md: row.location?.partner_notice_md ?? null,
          logo: resolveParkingLogo(row.location, row.location?.company),
        },
        items: (row.items ?? []).map(
          // deno-lint-ignore no-explicit-any
          (it: any) => ({
            id: it.id,
            item_type: it.item_type,
            quantity: it.quantity,
            unit_price: Number(it.unit_price),
            subtotal: Number(it.subtotal),
            parking_type: it.parking_type,
            add_on_service_id: it.add_on_service_id ?? null,
            add_on_service: it.add_on_service,
          }),
        ),
        payment: lastPayment
          ? {
              id: lastPayment.id,
              status: lastPayment.status,
              provider: lastPayment.provider,
              method: lastPayment.method ?? null,
              paid_at: lastPayment.paid_at,
            }
          : null,
        coupon: resolveBookingCoupon(row.price_breakdown?.coupon, bc),
      };
    },
    enabled: !!code,
    // Polling: enquanto pending, recarrega a cada 2s (boost pra detectar confirmação)
    refetchInterval: (q) => {
      const d = q.state.data;
      return shouldPollCheckout(d?.status, d?.payment?.status) ? 2000 : false;
    },
  });
}

// Escritas diretas do dono na reserva `pending` (veículo, viagem, dados do checkout e abandono). O
// trigger `booking_guard_write_allowlist` recusa qualquer coluna fora da lista: campo novo aqui
// exige migration na allowlist (docs/specs/booking-flow.md).
export function useUpdateBookingVehicle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { bookingId: string; vehicleId: string }) => {
      const { error } = await supabase
        .from("booking")
        .update({ vehicle_id: args.vehicleId })
        .eq("id", args.bookingId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["checkout-booking"] }),
  });
}

export function useUpdateBookingTrip() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      bookingId: string;
      passenger_count: number | null;
      has_pcd: boolean;
    }) => {
      const { bookingId, ...rest } = args;
      const { error } = await supabase
        .from("booking")
        .update(rest)
        .eq("id", bookingId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["checkout-booking"] }),
  });
}

export function useUpdateBookingCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      bookingId: string;
      customer_first_name?: string | null;
      customer_last_name?: string | null;
      customer_phone?: string | null;
      customer_email?: string | null;
      customer_tax_id?: string | null;
      passenger_first_name?: string | null;
      passenger_last_name?: string | null;
      passenger_phone?: string | null;
      flight_number?: string | null;
    }) => {
      const { bookingId, ...rest } = args;
      const { error } = await supabase
        .from("booking")
        .update(rest)
        .eq("id", bookingId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["checkout-booking"] }),
  });
}

/**
 * Guarda o telefone do checkout como dica de pré-preenchimento (profiles.preferences), não como
 * credencial de login. Best-effort; o pagamento lê o telefone do snapshot do booking. Promover a
 * credencial exige verificação (tela "Meus logins"). Edge attach-phone-silent, ADR-006.
 */
export function useAttachPhone() {
  return useMutation({
    mutationFn: async (args: { phone: string }): Promise<{ status: string }> => {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Você precisa estar logado");
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/attach-phone-silent`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(args),
      });
      if (!res.ok) throw new Error(`Falha ao anexar telefone (HTTP ${res.status})`);
      return res.json();
    },
  });
}

/**
 * Guarda o e-mail digitado no checkout como dica de pré-preenchimento (16/09/2026), espelho do
 * telefone: quem entra por WhatsApp não tem e-mail na conta e, sem isso, digitava de novo a cada
 * compra. Não é credencial (ADR-006): não mescla conta nem vira login. RPC `set_email_hint`,
 * keyed em `auth.uid()`. Best-effort.
 */
export function useSetEmailHint() {
  return useMutation({
    mutationFn: async (args: { email: string }) => {
      const rpc = supabase.rpc.bind(supabase) as unknown as (
        fn: "set_email_hint",
        a: { p_email: string },
      ) => PromiseLike<{ error: { message: string } | null }>;
      const { error } = await rpc("set_email_hint", { p_email: args.email });
      if (error) throw error;
    },
  });
}

/**
 * Caixa "Quero receber ofertas" do passo 1 (02/12/2026): liga e-mail e WhatsApp de marketing do
 * contato da reserva, com origem "checkout". RPC `marketing_registrar_opt_in`, que confere que a
 * reserva é de quem está logado. Best-effort: não trava o checkout.
 */
export function useRegistrarOptIn() {
  return useMutation({
    mutationFn: async (args: { bookingCode: string }) => {
      const rpc = supabase.rpc.bind(supabase) as unknown as (
        fn: "marketing_registrar_opt_in",
        a: { p_booking_code: string },
      ) => PromiseLike<{ error: { message: string } | null }>;
      const { error } = await rpc("marketing_registrar_opt_in", { p_booking_code: args.bookingCode });
      if (error) throw error;
    },
  });
}

export function useCancelBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { bookingId: string }) => {
      // Libera capacidade
      await supabase.rpc("release_booking_capacity", { p_booking_id: args.bookingId });
      // Pending nunca pago que o cliente largou = abandono → `expired` (não `cancelled`).
      const { error } = await supabase
        .from("booking")
        .update({ status: "expired", deleted_at: new Date().toISOString() })
        .eq("id", args.bookingId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["checkout-booking"] }),
  });
}

/**
 * Resgate do link de handoff (reserva por agente): se a URL tem `#ht=<segredo>`, troca o segredo por
 * uma sessão (Edge redeem-checkout-handoff), faz setSession e limpa o fragment da URL. Enquanto resolve,
 * devolve `redeeming: true` para a página segurar o redirect de login. Uso único: rodamos uma vez.
 */
export function useHandoffRedemption(): { redeeming: boolean } {
  const qc = useQueryClient();
  const [redeeming, setRedeeming] = React.useState(() =>
    typeof window !== "undefined" ? !!parseHandoffToken(window.location.hash) : false,
  );
  const ran = React.useRef(false);

  React.useEffect(() => {
    if (ran.current || typeof window === "undefined") return;
    const token = parseHandoffToken(window.location.hash);
    if (!token) return;
    ran.current = true;

    (async () => {
      try {
        const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/redeem-checkout-handoff`;
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({ token }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          access_token?: string;
          refresh_token?: string;
        };
        if (res.ok && data.access_token && data.refresh_token) {
          await supabase.auth.setSession({
            access_token: data.access_token,
            refresh_token: data.refresh_token,
          });
          // A sessão nova muda o que a RLS enxerga: revalida tudo (auth + booking sob o dono).
          await qc.invalidateQueries();
        }
      } catch {
        // Falhou: cai no gate normal (login). Não trava o checkout.
      } finally {
        // Limpa o segredo da URL de qualquer jeito (não deixa no histórico).
        const clean = window.location.pathname + window.location.search;
        window.history.replaceState(null, "", clean);
        setRedeeming(false);
      }
    })();
  }, [qc]);

  return { redeeming };
}

/** true quando a reserva já tem aceite de Termos registrado (RLS do dono). Usado no deep-link. */
export function useTermsAccepted(bookingId: string | undefined) {
  return useQuery({
    queryKey: ["terms-accepted", bookingId],
    enabled: !!bookingId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("terms_acceptance")
        .select("id")
        .eq("booking_id", bookingId as string)
        .maybeSingle();
      if (error) throw error;
      return !!data;
    },
  });
}

export type RenewHoldResult = {
  ok: boolean;
  reason?: "not_pending" | "cap_reached";
  expires_at: string | null;
  cap_at?: string | null;
  cap_reached?: boolean;
};

/**
 * Renova o hold da reserva pendente (modal keep-alive "Ainda está aí?"). Server-authoritative via
 * RPC `renew_booking_hold`: estende `expires_at` respeitando o teto (`booking_hold_max_minutes`).
 */
export function useRenewBookingHold() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (bookingId: string): Promise<RenewHoldResult> => {
      const { data, error } = await supabase.rpc("renew_booking_hold", { p_booking_id: bookingId });
      if (error) throw error;
      return data as RenewHoldResult;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["checkout-booking"] }),
  });
}

/** Teto de renovação do hold (min), config em `booking_hold_max_minutes` — lido via RPC pública. */
export function useBookingHoldMax() {
  return useQuery({
    queryKey: ["booking-hold-max"],
    queryFn: async (): Promise<number> => {
      const { data, error } = await supabase.rpc("get_booking_hold_max_minutes");
      if (error) throw error;
      return Number(data) || 90;
    },
    staleTime: 5 * 60_000,
  });
}


type MockPaymentResponse = {
  payment_id: string;
  status: "pending";
  expected_confirmation_in_seconds: number;
  pix_payload: string | null;
};

export function useMockPayment() {
  return useMutation({
    mutationFn: async (args: {
      booking_code: string;
      method: "pix" | "card";
      card_number?: string;
    }): Promise<MockPaymentResponse> => {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Você precisa estar logado");
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/mock-payment`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(args),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? `Pagamento falhou (HTTP ${res.status})`);
      }
      return res.json();
    },
  });
}

export type PixChargeResponse = {
  payment_id: string;
  status: "pending" | "paid" | "failed" | "refunded" | "canceled";
  qr_code: string | null;
  qr_code_url: string | null;
  expires_at: string | null;
};

/** Cobrança PIX real com split (E0.1.2) — Edge create-pix-charge. */
export function useCreatePixCharge() {
  return useMutation({
    mutationFn: async (args: { booking_code: string }): Promise<PixChargeResponse> => {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Você precisa estar logado");
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-pix-charge`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(args),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? `Falha ao gerar PIX (HTTP ${res.status})`);
      }
      return res.json();
    },
  });
}

export type PaymentConfig = {
  public_key: string;
  installment_policy: InstallmentPolicy;
  /** Google Pay (08/12/2026). null = desligado, e o botão não aparece. */
  google_pay: GooglePayConfig | null;
};

/** Config pública de pagamento (public key + política de parcelamento) — Edge get-payment-config. */
export function usePaymentConfig() {
  return useQuery({
    queryKey: ["payment-config"],
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<PaymentConfig> => {
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-payment-config`;
      // O JWT vai junto para a Edge decidir se o Google Pay aparece (só testadores, até o Google
      // aprovar). Sem sessão, a config sai igual para todo mundo.
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      const res = await fetch(url, {
        headers: {
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok) throw new Error(`Falha ao carregar config de pagamento (HTTP ${res.status})`);
      const body = await res.json();
      return {
        public_key: body.public_key ?? "",
        installment_policy: parseInstallmentPolicy(body.installment_policy),
        google_pay: body.google_pay?.gateway_merchant_id ? (body.google_pay as GooglePayConfig) : null,
      };
    },
  });
}

export type CardChargeArgs = {
  booking_code: string;
  installments: number;
  card_token?: string;
  payment_method_id?: string;
  /** Token da carteira Google Pay (`tokenizationData.token`), no lugar de card_token (08/12/2026). */
  google_pay_token?: string;
  save_card?: boolean;
  holder_name?: string;
  brand?: string;
  last4?: string;
  exp_month?: number;
  exp_year?: number;
  /** Endereço de cobrança (antifraude da Pagar.me exige em cartão novo). */
  billing_address?: { zip_code: string; line_1: string; line_2?: string; city: string; state: string; country: "BR" };
  /**
   * Diferença de troca de datas de reserva paga (17/11/2026), pelo mesmo caminho do checkout.
   * `expected_delta_cents` é a diferença que o cliente viu na prévia.
   */
  date_change?: { check_in_at: string; check_out_at: string; expected_delta_cents: number };
  /**
   * Upgrade de tarifa no cartão (26/11/2026): só à vista (`installments` = 1), 100% Movepark.
   * `expected_delta_cents` é a diferença que o cliente viu na tabela do upgrade.
   */
  fare_upgrade?: { target_tier: "flex" | "superflex"; expected_delta_cents: number };
};

export type CardChargeResponse = {
  payment_id: string;
  /**
   * `unconfirmed` (HTTP 202): o gateway não respondeu e o cartão pode ter sido cobrado. A reserva
   * fica esperando o aviso; o cliente NÃO deve tentar de novo (26/11/2026, MP-F00991).
   */
  status: "pending" | "paid" | "failed" | "refunded" | "canceled" | "unconfirmed";
  /** Texto para o cliente quando `status` é `unconfirmed`. */
  message?: string;
  installments: number;
  charged_amount: number;
  interest_amount: number;
  saved_card: boolean;
  /** Só na diferença de datas e no upgrade: `applied` = aprovado na hora e a reserva já mudou. */
  date_change?: boolean;
  fare_upgrade?: boolean;
  applied?: boolean;
};

/** Cobrança cartão real com split + parcelamento (E0.1.3) — Edge create-card-charge. */
export function useCreateCardCharge() {
  return useMutation({
    mutationFn: async (args: CardChargeArgs): Promise<CardChargeResponse> => {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Você precisa estar logado");
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-card-charge`;
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(args),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        // O status vai junto para o rastro do checkout (checkoutTrail.ts).
        throw Object.assign(new Error(err.error ?? `Falha ao processar o cartão (HTTP ${res.status})`), {
          httpStatus: res.status,
          // Ex.: antifraud_reproved, antifraud_limit (a tela leva o cliente ao PIX).
          code: typeof err.code === "string" ? err.code : null,
        });
      }
      return res.json();
    },
  });
}

export function useSetBookingAddons() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { code: string; addOnIds: string[] }) => {
      const { error } = await supabase.rpc("set_booking_addons", {
        p_code: args.code,
        p_add_on_ids: args.addOnIds,
      });
      if (error) throw error;
    },
    onSuccess: (_d, args) => {
      qc.invalidateQueries({ queryKey: ["checkout-booking", args.code] });
    },
  });
}

/**
 * Leituras do "Refazer esta reserva" (tela de reserva expirada). Só `select`: nada aqui escreve
 * na reserva expirada. A reserva guarda a unidade e o tipo de vaga (`booking_item.parking_type_id`),
 * mas não o `location_parking_type`, que é o que o `create-booking` pede; ele é resolvido pela
 * unidade + tipo. Tem que sobrar exatamente uma vaga ativa, senão volta nulo e a tela manda o
 * cliente para a ficha.
 */
export async function fetchRebookTarget(bookingId: string): Promise<{
  locationParkingTypeId: string | null;
  destinoSlug: string | null;
  loteSlug: string | null;
  origin: string | null;
}> {
  const { data, error } = await supabase
    .from("booking")
    .select(
      `origin, location_id,
       location:location!inner(public_slug, destination:destination(public_slug)),
       items:booking_item(item_type, parking_type_id)`,
    )
    .eq("id", bookingId)
    .maybeSingle();
  if (error) throw error;
  // deno-lint-ignore no-explicit-any
  const row = data as any;
  const alvo = {
    locationParkingTypeId: null as string | null,
    destinoSlug: (row?.location?.destination?.public_slug ?? null) as string | null,
    loteSlug: (row?.location?.public_slug ?? null) as string | null,
    origin: (row?.origin ?? null) as string | null,
  };
  const parkingTypeId = ((row?.items ?? []) as { item_type: string; parking_type_id: string | null }[]).find(
    (i) => i.item_type === "parking",
  )?.parking_type_id;
  if (!row?.location_id || !parkingTypeId) return alvo;

  const { data: vagas, error: vagasError } = await supabase
    .from("location_parking_type")
    .select("id, company_parking_type:company_parking_type!inner(parking_type_id)")
    .eq("location_id", row.location_id)
    .eq("is_active", true)
    .eq("company_parking_type.parking_type_id", parkingTypeId)
    .limit(2);
  if (vagasError) throw vagasError;
  if (vagas?.length === 1) alvo.locationParkingTypeId = vagas[0].id as string;
  return alvo;
}

/** Total e tarifa da reserva recém-criada, para comparar com a expirada antes de seguir. */
export async function fetchCreatedBookingOffer(
  code: string,
): Promise<{ total_amount: number; fare_tier: string | null } | null> {
  const { data, error } = await supabase
    .from("booking")
    .select("total_amount, fare_tier")
    .eq("code", code)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { total_amount: Number(data.total_amount), fare_tier: data.fare_tier ?? null };
}
