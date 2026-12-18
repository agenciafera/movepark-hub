// Lógica pura do "Refazer esta reserva" da tela de reserva expirada (testável sem React).
//
// Refazer é criar uma reserva NOVA pelo mesmo caminho da ficha (Edge `create-booking`), com o
// mesmo tipo de vaga, as mesmas datas e a mesma tarifa. A reserva expirada nunca é reativada nem
// alterada. Se o valor mudou, ou se a criação falhou, o cliente vai para a ficha conferir antes
// de reservar.

import { caminhoFicha } from "@/lib/urls";
import { BOOKING_ORIGIN, type BookingOrigin } from "@/lib/bookingOrigin";

type FareTierDb = "basica" | "flex" | "superflex";

/** O que a reserva expirada precisa ter para ser refeita. */
export interface RebookSource {
  total_amount: number;
  check_in_at: string;
  check_out_at: string;
  fare_tier: string | null;
  vehicle_id: string | null;
  passenger_count: number | null;
  has_pcd: boolean;
  coupon: { code: string } | null;
  items: {
    item_type: "parking" | "add_on";
    subtotal: number;
    parking_type: { code: string } | null;
  }[];
}

/** O que a leitura do banco resolve antes de recriar (ver `fetchRebookTarget`). */
export interface RebookTarget {
  /** `location_parking_type.id` da vaga. Nulo = não deu para resolver com segurança. */
  locationParkingTypeId: string | null;
  /** `public_slug` do destino e da unidade, que montam a URL da ficha. */
  destinoSlug: string | null;
  loteSlug: string | null;
  /** Origem gravada na reserva expirada. */
  origin: string | null;
}

export const REBOOK_MESSAGES = {
  valorMudou: "O valor dessa vaga mudou. Confira o novo valor antes de reservar.",
  falhou:
    "Não deu para refazer a reserva com as mesmas datas. Confira a disponibilidade e o valor antes de reservar.",
  datasPassaram: "As datas dessa reserva já passaram. Escolha novas datas para reservar.",
} as const;

const FARES: readonly string[] = ["basica", "flex", "superflex"];

/** A tarifa como o banco grava. Sem tarifa na reserva é a Básica, o mesmo padrão da Edge. */
export function normalizeFare(fare: string | null | undefined): FareTierDb | null {
  if (fare == null) return "basica";
  return FARES.includes(fare) ? (fare as FareTierDb) : null;
}

/** true quando a entrada da reserva já passou: não há o que refazer com as mesmas datas. */
export function isCheckInPast(checkInAt: string, now: Date = new Date()): boolean {
  const t = new Date(checkInAt).getTime();
  return Number.isNaN(t) || t <= now.getTime();
}

/**
 * A origem da reserva nova. Repete a da expirada quando é uma das que o site pode declarar; o
 * resto (agente, white-label, vazio) vira entrada direta, que é o que esta tela é. A Edge
 * recusaria as outras de qualquer forma.
 */
export function rebookOrigin(origin: string | null | undefined): BookingOrigin {
  if (origin === BOOKING_ORIGIN.HUB_SEARCH || origin === BOOKING_ORIGIN.HUB_DESTINO) return origin;
  return BOOKING_ORIGIN.HUB_DIRECT;
}

/**
 * Corpo do `create-booking` para refazer a reserva: mesma vaga, datas, tarifa, veículo,
 * passageiros, PCD e cupom. Adicionais ficam de fora, como na ficha: são escolhidos no passo
 * próprio do checkout. Devolve null quando a tarifa gravada não é uma das conhecidas.
 */
export function buildRebookPayload(booking: RebookSource, target: RebookTarget) {
  const fare = normalizeFare(booking.fare_tier);
  if (!target.locationParkingTypeId || !fare) return null;
  return {
    location_parking_type_id: target.locationParkingTypeId,
    check_in_at: booking.check_in_at,
    check_out_at: booking.check_out_at,
    vehicle_id: booking.vehicle_id,
    passenger_count: booking.passenger_count,
    has_pcd: booking.has_pcd,
    coupon_code: booking.coupon?.code ?? null,
    fare_tier: fare,
    origin: rebookOrigin(target.origin),
  };
}

/**
 * Total da reserva expirada sem os adicionais, em centavos. É com ele que o total da nova se
 * compara: a nova nasce sem adicionais, então comparar com o total cheio acusaria mudança de
 * preço onde só faltou o adicional.
 */
export function expectedTotalCents(booking: RebookSource): number {
  const addOns = booking.items
    .filter((i) => i.item_type === "add_on")
    .reduce((sum, i) => sum + Math.round(Number(i.subtotal) * 100), 0);
  return Math.round(Number(booking.total_amount) * 100) - addOns;
}

/**
 * true quando a reserva nova saiu igual à expirada: mesmo total (ao centavo) e mesma tarifa.
 * Qualquer dúvida (valor que não é número, tarifa desconhecida) conta como diferente.
 */
export function isSameOffer(
  booking: RebookSource,
  created: { total_amount: number; fare_tier: string | null },
): boolean {
  const novo = Math.round(Number(created.total_amount) * 100);
  if (!Number.isFinite(novo)) return false;
  const tarifaAntiga = normalizeFare(booking.fare_tier);
  if (!tarifaAntiga || normalizeFare(created.fare_tier) !== tarifaAntiga) return false;
  return novo === expectedTotalCents(booking);
}

/**
 * Para onde vai quem não pôde seguir direto ao checkout: a ficha do estacionamento, com o tipo de
 * vaga e as datas na URL (a ficha lê `?from=` e `?to=`). Sem os slugs públicos, a home. Com
 * `comDatas` falso (datas que já passaram) a ficha abre sem datas.
 */
export function rebookFallbackPath(
  booking: RebookSource,
  target: Pick<RebookTarget, "destinoSlug" | "loteSlug"> | null,
  comDatas: boolean,
): string {
  if (!target?.destinoSlug || !target.loteSlug) return "/";
  const params = new URLSearchParams();
  const vaga = booking.items.find((i) => i.item_type === "parking")?.parking_type?.code;
  if (vaga) params.set("vaga", vaga);
  if (comDatas) {
    params.set("from", booking.check_in_at);
    params.set("to", booking.check_out_at);
  }
  const query = params.toString();
  const base = caminhoFicha(target.destinoSlug, target.loteSlug);
  return query ? `${base}?${query}` : base;
}
