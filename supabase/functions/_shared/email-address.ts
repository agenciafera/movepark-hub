// Crivo do e-mail de destino digitado por uma pessoa da equipe (voucher por e-mail, 15/12/2026).
// Simples de propósito: um endereço só, sem espaço, vírgula, ponto e vírgula, aspas nem sinais de
// maior e menor, para nada do que se digita virar segundo destinatário ou cabeçalho. O front
// repete a mesma expressão em `VoucherEmailDialogButton.tsx`.

const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/;

/** `null`: nada informado. `{ ok: false }`: informado e inválido. */
export function parseTypedEmail(v: unknown): { ok: true; email: string | null } | { ok: false } {
  const email = typeof v === "string" ? v.trim().toLowerCase() : "";
  if (!email) return { ok: true, email: null };
  if (email.length > 254 || !EMAIL.test(email)) return { ok: false };
  return { ok: true, email };
}
