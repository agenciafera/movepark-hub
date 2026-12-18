import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/EmptyState";
import { useCreateBooking } from "@/features/listing/api";
import { bookingAttributionPayload } from "@/lib/utm";
import { gaIdsPayload } from "@/lib/ga-cookie";
import { fetchCreatedBookingOffer, fetchRebookTarget, type BookingForCheckout } from "./api";
import {
  REBOOK_MESSAGES,
  buildRebookPayload,
  isCheckInPast,
  isSameOffer,
  rebookFallbackPath,
  type RebookTarget,
} from "./rebook.logic";

/**
 * Tela de reserva expirada. "Refazer esta reserva" cria uma reserva NOVA pelo caminho oficial
 * (`useCreateBooking` → Edge `create-booking`), com a mesma vaga, datas e tarifa. A expirada não é
 * tocada. Só segue para o checkout da nova quando o total e a tarifa saíram iguais; se mudaram,
 * ou se a criação falhou (esgotou, saiu do ar, erro), o cliente vai para a ficha com as datas e
 * um aviso, e decide lá.
 *
 * Não dispara evento de analytics próprio: o `begin_checkout` da reserva nova sai do checkout,
 * como em qualquer reserva.
 */
export function ExpiredBooking({ booking }: { booking: BookingForCheckout }) {
  const navigate = useNavigate();
  const createBooking = useCreateBooking();
  // Trava de duplo clique: a ref barra o segundo clique na hora, o estado desabilita o botão.
  // Não é solta depois: todo caminho termina saindo desta tela.
  const refazendo = React.useRef(false);
  const [busy, setBusy] = React.useState(false);

  async function refazer() {
    if (refazendo.current) return;
    refazendo.current = true;
    setBusy(true);

    let target: RebookTarget | null = null;
    try {
      target = await fetchRebookTarget(booking.id);
    } catch {
      target = null;
    }
    const paraAFicha = (aviso: string, comDatas: boolean) => {
      toast.warning(aviso, { duration: 12000 });
      navigate(rebookFallbackPath(booking, target, comDatas));
    };

    if (isCheckInPast(booking.check_in_at)) return paraAFicha(REBOOK_MESSAGES.datasPassaram, false);
    const payload = target ? buildRebookPayload(booking, target) : null;
    if (!payload) return paraAFicha(REBOOK_MESSAGES.falhou, true);

    let created: { code: string };
    try {
      created = await createBooking.mutateAsync({
        ...payload,
        // Mesma prova de origem e ids do GA4 que a ficha manda ao reservar.
        ...bookingAttributionPayload(),
        ...gaIdsPayload(),
      });
    } catch {
      return paraAFicha(REBOOK_MESSAGES.falhou, true);
    }

    // Confere o que o servidor gravou, não o que a tela pediu.
    let igual = false;
    try {
      const oferta = await fetchCreatedBookingOffer(created.code);
      igual = !!oferta && isSameOffer(booking, oferta);
    } catch {
      igual = false;
    }
    if (!igual) return paraAFicha(REBOOK_MESSAGES.valorMudou, true);

    navigate(`/checkout/${created.code}`);
  }

  return (
    <EmptyState
      title="Sua reserva expirou"
      description="Dá para refazer com as mesmas datas e a mesma tarifa. Se o valor tiver mudado, você confere antes de reservar."
      action={
        <div className="flex flex-col items-center gap-2">
          <Button type="button" onClick={() => void refazer()} disabled={busy}>
            {busy ? "Refazendo…" : "Refazer esta reserva"}
          </Button>
          <Button asChild variant="ghost">
            <Link to="/">Buscar de novo</Link>
          </Button>
        </div>
      }
    />
  );
}
