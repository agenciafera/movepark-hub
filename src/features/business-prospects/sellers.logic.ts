import { siteUrl } from "@/lib/site";

export { SALES_PATH } from "@/auth/postLoginRedirect";

/** Endereço do login sem o protocolo, para ler em voz alta ou mandar por mensagem. */
export function loginAddress(): string {
  return siteUrl("/login").replace(/^https?:\/\//, "");
}

/** Erro de "dar acesso de vendedor" em linguagem de quem usa o painel. */
export function sellerGrantErrorMessage(err: unknown): string {
  const e = err as { code?: string; message?: string } | null;
  if (e?.code === "P0002")
    return `Nenhuma conta com esse e-mail. Peça para a pessoa entrar uma vez em ${loginAddress()}`;
  if (e?.code === "PERM1") return "Só o admin dá acesso de vendedor";
  return e?.message || "Não foi possível dar o acesso";
}
