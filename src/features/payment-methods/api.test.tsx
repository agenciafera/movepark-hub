import { describe, expect, it } from "vitest";
import { renderMutation, tabela } from "@/test/msw/supabase";
import {
  useDeletePaymentMethod,
  useSetDefaultPaymentMethod,
} from "./api";

/** Contrato de rede dos cartões salvos do cliente. */

describe("useSetDefaultPaymentMethod", () => {
  // Atenção ao nome do argumento (`profileId`): escrito errado, só produz um filtro
  // `profile_id=eq.undefined`, que o Postgrest aceita calado.
  it("desmarca todos do perfil e marca só o escolhido", async () => {
    const patch = tabela("payment_method", "patch", { json: [] });

    const { result } = renderMutation(() => useSetDefaultPaymentMethod());
    await result.current.mutateAsync({ id: "pm9", profileId: "u1" });

    expect(patch.chamadas).toHaveLength(2);
    expect(patch.chamadas[0].body).toEqual({ is_default: false });
    expect(patch.chamadas[0].url).toContain("profile_id=eq.u1");
    expect(patch.chamadas[1].body).toEqual({ is_default: true });
    expect(patch.chamadas[1].url).toContain("id=eq.pm9");
  });
});

describe("useDeletePaymentMethod", () => {
  it("faz soft delete: marca deleted_at, não apaga a linha", async () => {
    const patch = tabela("payment_method", "patch", { json: [] });
    const hard = tabela("payment_method", "delete", { json: [] });

    const { result } = renderMutation(() => useDeletePaymentMethod());
    await result.current.mutateAsync("pm9");

    expect((patch.ultimoBody as { deleted_at: string }).deleted_at).toBeTruthy();
    expect(hard.chamadas).toHaveLength(0);
  });
});
