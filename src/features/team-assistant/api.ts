import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { bookingsKeys } from "@/features/bookings/api";
import { inboxKeys } from "@/features/inbox/api";
import { supabase } from "@/lib/supabase";
import type { CartaoDeAcao, Fala, PapelDaFala } from "./teamAssistant.logic";

/**
 * O copiloto da equipe, pela Edge `team-assistant`.
 *
 * O navegador nunca fala com o beast-bots: a Edge confere a sessão e o papel hub_admin, lê a
 * conversa do cliente, emite o token do turno e monta o contexto do agente. Daqui só vão a
 * conversa aberta (thread_id) e a mensagem. Ver docs/specs/copiloto-da-equipe.md.
 */

export const teamAssistantKeys = {
  all: ["team-assistant"] as const,
  historico: (threadId: string) => [...teamAssistantKeys.all, "historico", threadId] as const,
};

type RespostaDoEnvio = { reply: string; used_tools: string[]; actions: CartaoDeAcao[] };
type Historico = { falas: Fala[]; cartoes: CartaoDeAcao[] };

/** A mensagem de erro da Edge é mais útil que "FunctionsHttpError". */
async function lerErro(error: unknown, padrao: string): Promise<string> {
  const contexto = (error as { context?: { json?: () => Promise<unknown> } })?.context;
  try {
    const corpo = (await contexto?.json?.()) as { error?: string } | undefined;
    return corpo?.error ?? padrao;
  } catch {
    return padrao;
  }
}

async function chamar<T>(body: Record<string, unknown>, padrao: string): Promise<T> {
  const { data, error } = await supabase.functions.invoke("team-assistant", { body });
  if (error) throw new Error(await lerErro(error, padrao));
  return data as T;
}

let seq = 0;
export const novoId = () => `copiloto-${++seq}`;

export function useHistoricoDoCopiloto(threadId: string | null) {
  return useQuery({
    queryKey: teamAssistantKeys.historico(threadId ?? "nenhuma"),
    enabled: !!threadId,
    staleTime: 0,
    queryFn: async (): Promise<Historico> => {
      const r = await chamar<{
        mensagens: Array<{ role: PapelDaFala; text: string; action_ids: string[] }>;
        actions: CartaoDeAcao[];
      }>({ acao: "historico", thread_id: threadId }, "Não consegui carregar a conversa com o copiloto.");
      return {
        falas: (r.mensagens ?? [])
          .filter((m) => m.text?.trim())
          .map((m) => ({ id: novoId(), role: m.role, text: m.text, actionIds: m.action_ids ?? [] })),
        cartoes: r.actions ?? [],
      };
    },
  });
}

export function useEnviarAoCopiloto() {
  return useMutation({
    mutationFn: (p: { threadId: string; mensagem: string }) =>
      chamar<RespostaDoEnvio>(
        { acao: "enviar", thread_id: p.threadId, mensagem: p.mensagem },
        "Não consegui falar com o copiloto agora.",
      ),
  });
}

export function useNovaConversaDoCopiloto() {
  return useMutation({
    mutationFn: (threadId: string) =>
      chamar<{ ok: boolean }>({ acao: "limpar", thread_id: threadId }, "Não consegui começar outra conversa."),
  });
}

export function useConfirmarAcaoDoCopiloto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (actionId: string) =>
      chamar<{ status: "executed" | "failed"; resumo: string; pix: { copia_e_cola: string | null; vence_em: string | null } | null }>(
        { acao: "confirmar", action_id: actionId },
        "Não consegui fazer a ação.",
      ),
    // A ação mexe na conversa (resposta, devolução) ou na reserva: as duas telas recarregam.
    onSuccess: (r) => {
      if (r.status !== "executed") return;
      void qc.invalidateQueries({ queryKey: inboxKeys.all });
      void qc.invalidateQueries({ queryKey: bookingsKeys.all });
    },
  });
}

export function useDescartarAcaoDoCopiloto() {
  return useMutation({
    mutationFn: (actionId: string) =>
      chamar<{ ok: boolean }>({ acao: "descartar", action_id: actionId }, "Não consegui descartar."),
  });
}
