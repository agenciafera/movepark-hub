import { toWhatsappDigits } from "@/features/guarantee/whatsapp";

/**
 * Contato do lead. Os campos `whatsapp_comercial` e `email` vieram da pesquisa como texto livre,
 * com o valor e uma nota de onde ele foi achado ("(11) 92137-6719 (https://wa.me/... em
 * bandeirapark.com.br/contato)"), às vezes dois números, às vezes "não encontrado". Daqui sai só o
 * que dá para clicar; a nota continua na tela, porque diz se o contato foi confirmado.
 */

export type ProspectPhone = {
  /** Com código de país, pronto para o wa.me. */
  digits: string;
  /** `(11) 92137-6719` */
  display: string;
};

// DDD + 8 ou 9 dígitos, com ou sem parênteses, espaço e hífen. Os limites de dígito impedem
// casar pedaço de um número maior (o `5511921376719` de dentro da URL) e o 0800.
const PHONE_RE = /(?<!\d)\(?(\d{2})\)?\s*(9?\d{4})[-.\s]?(\d{4})(?!\d)/g;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

export function extractPhones(text: string | null | undefined): ProspectPhone[] {
  if (!text) return [];
  const seen = new Set<string>();
  const out: ProspectPhone[] = [];
  for (const m of text.matchAll(PHONE_RE)) {
    const [, ddd, first, last] = m;
    if (ddd.startsWith("0")) continue;
    const digits = toWhatsappDigits(`${ddd}${first}${last}`);
    if (!digits || seen.has(digits)) continue;
    seen.add(digits);
    out.push({ digits, display: `(${ddd}) ${first}-${last}` });
  }
  return out;
}

export function extractEmails(text: string | null | undefined): string[] {
  if (!text) return [];
  return [...new Set((text.match(EMAIL_RE) ?? []).map((e) => e.toLowerCase()))];
}

/** Abre a conversa no WhatsApp já com a mensagem sugerida digitada (quando há uma). */
export function prospectWhatsappUrl(phone: ProspectPhone, message?: string | null): string {
  const text = message?.trim();
  return text
    ? `https://wa.me/${phone.digits}?text=${encodeURIComponent(text)}`
    : `https://wa.me/${phone.digits}`;
}

/**
 * A nota da pesquisa só aparece quando diz algo além do próprio valor: "contato@x.com" sozinho não
 * precisa de legenda, "contato@x.com (apenas no perfil Google; não confirmado)" precisa.
 */
export function contactNote(text: string | null | undefined, values: string[]): string | null {
  if (!text) return null;
  let rest = text;
  for (const v of values) rest = rest.split(v).join("");
  return /[a-zà-ú]{3,}/i.test(rest) ? text.trim() : null;
}
