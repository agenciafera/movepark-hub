// Lógica pura do copiloto da equipe nas Conversas. Ver docs/specs/copiloto-da-equipe.md.
import type { CartaoDeAcao as CartaoBase } from "@/features/operator-assistant/operatorAssistant.logic";

export {
  type Fala,
  type PapelDaFala,
  juntarCartoes,
  podeConfirmar,
  rotuloDoEfeito,
} from "@/features/operator-assistant/operatorAssistant.logic";

/** O cartão do copiloto: o mesmo do operador, mais o texto da resposta ao cliente. */
export interface CartaoDeAcao extends CartaoBase {
  texto: string | null;
}

const ROTULO_DA_ACAO: Record<string, string> = {
  reply: "Responder o cliente",
  return_to_mia: "Devolver para a Mia",
  cancel: "Cancelar reserva",
  change_dates: "Alterar datas",
  change_vehicle: "Trocar veículo",
};

export function rotuloDaAcao(kind: string): string {
  return ROTULO_DA_ACAO[kind] ?? "Ação";
}

/** Ação que mexe na conversa, e não em reserva: sem dinheiro, sem linha de efeito. */
export function acaoDaConversa(kind: string): boolean {
  return kind === "reply" || kind === "return_to_mia";
}

/** O que o cartão diz sobre o próprio estado, quando não há mais botão. */
export function rotuloDoStatus(c: CartaoDeAcao, agora: Date): string | null {
  if (c.status === "proposed") {
    return new Date(c.expires_at).getTime() > agora.getTime() ? null : "Proposta vencida. Peça de novo.";
  }
  if (c.status === "executing") return "Fazendo…";
  if (c.status === "executed") return c.result?.resumo ?? "Feito.";
  if (c.status === "failed") return c.result?.resumo ?? `Não foi feito: ${c.error ?? "erro"}`;
  if (c.status === "dismissed") return "Descartada.";
  return "Proposta vencida.";
}

/** Atalhos para a primeira pergunta sobre a conversa aberta. */
export const SUGESTOES = [
  "Resume esta conversa para mim",
  "O que o cliente ainda está esperando?",
  "Escreve uma resposta para o cliente",
] as const;
