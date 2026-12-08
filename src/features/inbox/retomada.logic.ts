import type { JanelaDoWhatsApp, ReservaDaConversa } from "@/features/inbox/api";
import { fichaDoCliente } from "@/features/inbox/reservaNaConversa.logic";

/**
 * A caixa de texto dá lugar ao "Retomar conversa" quando a janela de 24 horas do WhatsApp fechou.
 *
 * Só no WhatsApp: o webchat não tem janela. Sem a informação (backend antigo), a tela segue como
 * antes, com a caixa de texto: esconder a resposta por falta de dado seria pior que um envio
 * recusado.
 */
export function precisaRetomar(p: {
  janela: JanelaDoWhatsApp | null | undefined;
  origem: "whatsapp" | "webchat" | null | undefined;
  telefone: string | null | undefined;
}): boolean {
  if (!p.janela || p.janela.aberta) return false;
  if (p.origem === "webchat") return false;
  return (p.telefone ?? "").replace(/\D/g, "").length >= 10;
}

/** O primeiro nome do cliente, para a saudação do modelo. Vazio quando nenhuma reserva tem nome. */
export function primeiroNomeDoCliente(reservas: ReservaDaConversa[] | null | undefined): string {
  const nome = fichaDoCliente(reservas ?? []).nome ?? "";
  const primeiro = nome.trim().split(/\s+/)[0] ?? "";
  if (!primeiro) return "";
  return primeiro.charAt(0).toLocaleUpperCase("pt-BR") + primeiro.slice(1).toLocaleLowerCase("pt-BR");
}

/**
 * O que o cliente vai ler. Espelha o modelo `movepark_retomar_atendimento` aprovado na Meta em
 * 07/12/2026; o texto gravado na conversa sai do modelo guardado no banco, não daqui.
 */
export function previaDaRetomada(nome: string): string {
  const n = nome.trim() || "…";
  return `Oi, ${n}. Recebemos o seu pedido sobre a sua reserva e queremos resolver com você. Toque abaixo para falar com a nossa equipe por aqui.`;
}

export const BOTOES_DA_RETOMADA = ["Quero atendimento", "Já está resolvido"] as const;
