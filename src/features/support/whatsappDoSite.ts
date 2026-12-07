import { WHATSAPP_SUPORTE } from "@/lib/suporte";

/**
 * Link do WhatsApp da Movepark com a mensagem já escrita. A mensagem diz de onde a pessoa
 * veio e o que ela quer, que é o que a equipe precisa saber para responder sem perguntar.
 * O número mora só em `@/lib/suporte`.
 */
export function linkDoWhatsappDoSite(mensagem: string): string {
  return `${WHATSAPP_SUPORTE.href}?text=${encodeURIComponent(mensagem)}`;
}

/** A mensagem da bolinha, em qualquer página. */
export const MENSAGEM_DA_BOLINHA = "Oi! Vim pelo site e quero reservar uma vaga.";

/** A mensagem do contato dentro do card de reserva, com a unidade no texto. */
export function mensagemDoCard(unidade: string): string {
  return `Oi! Estou na página do ${unidade} e tenho uma dúvida sobre a reserva.`;
}
