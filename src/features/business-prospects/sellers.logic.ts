export { SALES_PATH } from "@/auth/postLoginRedirect";

/** Aviso de sucesso do convite, conforme a conta já existia ou nasceu agora. */
export function sellerInviteSuccessMessage(email: string, newAccount: boolean): string {
  return newAccount
    ? `Convite enviado para ${email}`
    : `Acesso liberado. O link de entrada foi para ${email}`;
}

/** Erro do convite em linguagem de quem usa o painel. */
export function sellerInviteErrorMessage(err: unknown): string {
  const msg = (err as { message?: string } | null)?.message?.trim();
  return msg || "Não foi possível mandar o convite";
}
