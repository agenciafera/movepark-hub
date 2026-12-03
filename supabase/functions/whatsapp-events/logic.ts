// Porta da Edge whatsapp-events, separada para ter teste sem subir Supabase.

/** Compara o token em tempo constante. Sem token configurado, ninguém entra. */
export function tokenConfere(recebido: string, esperado: string): boolean {
  if (!esperado || !recebido || recebido.length !== esperado.length) return false;
  let diff = 0;
  for (let i = 0; i < esperado.length; i++) diff |= recebido.charCodeAt(i) ^ esperado.charCodeAt(i);
  return diff === 0;
}
