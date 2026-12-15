import { describe, expect, it, vi } from "vitest";
import { supabase } from "@/lib/supabase";
import { edge, falha, renderMutation } from "@/test/msw/supabase";
import { useResendBookingConfirmation } from "./api";

// Enviar voucher por e-mail (15/12/2026): contrato de rede da Edge resend-booking-confirmation.
describe("useResendBookingConfirmation", () => {
  it("manda o código da reserva para a Edge e propaga a recusa do servidor", async () => {
    vi.spyOn(supabase.auth, "getSession").mockResolvedValue({
      data: { session: { access_token: "jwt" } as never },
      error: null,
    } as never);
    const chamada = edge("resend-booking-confirmation", {
      json: { ok: true, code: "MP-7K2Q9X", to: "cliente@example.com", outcome: "sent", previous_sent_at: null, sent_at: "2026-12-15T12:00:00Z" },
    });
    const { result } = renderMutation(() => useResendBookingConfirmation());
    const r = await result.current.mutateAsync({ code: "MP-7K2Q9X" });
    expect(chamada.ultimoBody).toEqual({ code: "MP-7K2Q9X" });
    // Outro e-mail: o destino digitado vai junto.
    await result.current.mutateAsync({ code: "MP-7K2Q9X", email: "outro@example.com" });
    expect(chamada.ultimoBody).toEqual({ code: "MP-7K2Q9X", email: "outro@example.com" });
    expect(r.outcome).toBe("sent");
    expect(r.to).toBe("cliente@example.com");

    falha("edge", "resend-booking-confirmation", 403, "Só a equipe Movepark reenvia a confirmação.");
    const { result: r2 } = renderMutation(() => useResendBookingConfirmation());
    await expect(r2.current.mutateAsync({ code: "MP-7K2Q9X" })).rejects.toThrow(/Só a equipe Movepark/);
  });
});
