// Lógica pura do convite de vendedor da prospecção. Testável com `deno test`.

import { normalizeEmail } from "../invite-company-member/logic.ts";

/** Valida o corpo do pedido. Devolve o erro pronto para a resposta 400. */
export function parseSellerInviteInput(
  body: unknown,
): { ok: true; email: string } | { ok: false; error: string } {
  const email = normalizeEmail((body as { email?: unknown } | null)?.email);
  if (!email) return { ok: false, error: "E-mail inválido." };
  return { ok: true, email };
}

/**
 * O convite cria a conta; se ela já existe, o Supabase recusa o `invite` e o link vira
 * `magiclink`. Os dois entram logado. Devolve o tipo a usar na segunda tentativa, ou null.
 */
export function fallbackLinkType(inviteFailed: boolean): "magiclink" | null {
  return inviteFailed ? "magiclink" : null;
}

/** Mensagem do erro do banco ao conceder o acesso, legível para a tela de Vendedores. */
export function grantErrorMessage(err: { code?: string; message?: string } | null): string {
  if (err?.code === "PERM1") return "Só a equipe Movepark dá acesso de vendedor.";
  if (err?.code === "P0002") return "Nenhuma conta com esse e-mail.";
  return err?.message ?? "Não deu para dar o acesso.";
}
