import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { Database } from "@/types/database";

type PaymentMethodRow = Database["public"]["Tables"]["payment_method"]["Row"];

const KEY = ["my-payment-methods"] as const;

export function useMyPaymentMethods(profileId: string | undefined) {
  return useQuery({
    queryKey: [...KEY, profileId ?? "anon"],
    queryFn: async (): Promise<PaymentMethodRow[]> => {
      if (!profileId) return [];
      const { data, error } = await supabase
        .from("payment_method")
        .select("*")
        .eq("profile_id", profileId)
        .is("deleted_at", null)
        // O antigo cadastro simulado da conta gravava `mock`: não cobra, então não aparece.
        .neq("provider", "mock")
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as PaymentMethodRow[];
    },
    enabled: !!profileId,
    staleTime: 60_000,
  });
}

/**
 * Cartão salvo nasce só nas Edges de cobrança (service_role), com o token do gateway. Desde
 * 08/12/2026 o cliente não grava na tabela: só marca padrão e remove (migration 20261211450000).
 */

export function useSetDefaultPaymentMethod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: { id: string; profileId: string }) => {
      await supabase
        .from("payment_method")
        .update({ is_default: false })
        .eq("profile_id", args.profileId);
      const { error } = await supabase
        .from("payment_method")
        .update({ is_default: true })
        .eq("id", args.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useDeletePaymentMethod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("payment_method")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
