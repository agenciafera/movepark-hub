import { useAuth } from "@/auth/context";

/**
 * A pessoa lê as DIÁRIAS das reservas da empresa em escopo? (`bookings:amounts`: Dono, Gerente,
 * Financeiro e Operação com valores; hub_admin sempre.) Quem não lê é o balcão (papel Operação).
 *
 * É diferente de `useSeesMoney` (`finance:read`): quem tem só este escopo vê quantas diárias, a
 * diária e a soma, e nada mais. Nem valor pago, nem plano, nem comissão ou repasse. O servidor é
 * quem decide: as RPCs do balcão devolvem o `price_breakdown` reduzido às linhas de vaga para quem
 * tem o escopo e nulo para quem não tem (docs/specs/permissions.md, "Dinheiro da reserva").
 */
export function useSeesBookingAmounts(): boolean {
  const { hasScope, effectiveCompanyIds } = useAuth();
  return hasScope("bookings:amounts", effectiveCompanyIds[0]);
}
