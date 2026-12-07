// Aviso da equipe no Telegram (07/12/2026). Ver docs/specs/chamado-de-atendimento.md § Telegram.
//
// Quem chama: `open-support-ticket` (chamado aberto pelo cliente na reserva) e `support-handoff`
// (a Mia passou a conversa para a equipe). O bot e o grupo vêm de segredos das Edges:
//   TELEGRAM_BOT_TOKEN  token do bot (BotFather)
//   TELEGRAM_CHAT_ID    id do grupo ou canal que recebe (ex.: -1001234567890)
// Sem eles o aviso não sai e nada quebra: o e-mail da equipe e a fila do Manager continuam.
//
// Nunca lança. O texto vai em HTML do Telegram (só <b>, <i>, <a>), com tudo que vem do cliente
// escapado: uma mensagem com "<" derrubaria o envio inteiro com 400.

export type AvisoDaEquipe = {
  /** Linha de título, já sem HTML. Ex.: "Chamado CH-1A2B3C aberto". */
  titulo: string;
  /** O que o cliente escreveu, cru. É o motivo de existir o aviso. */
  mensagem: string;
  /** Linhas de contexto (rótulo, valor), sem HTML. Valores vazios saem. */
  campos: [string, string | null | undefined][];
  /** Link para abrir a conversa no Manager. */
  link?: string | null;
};

const LIMITE = 3800; // o Telegram corta em 4096; sobra para o cabeçalho e o link

export function escaparHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Monta o texto do aviso. Puro, para teste. */
export function textoDoAviso(a: AvisoDaEquipe): string {
  const linhas: string[] = [`<b>${escaparHtml(a.titulo)}</b>`];
  for (const [rotulo, valor] of a.campos) {
    const v = (valor ?? "").toString().trim();
    if (v) linhas.push(`${escaparHtml(rotulo)}: ${escaparHtml(v)}`);
  }
  const msg = a.mensagem.trim();
  const corpo = msg.length > LIMITE ? `${msg.slice(0, LIMITE)}…` : msg;
  if (corpo) linhas.push("", `<i>${escaparHtml(corpo)}</i>`);
  if (a.link) linhas.push("", `<a href="${escaparHtml(a.link)}">Abrir a conversa no Manager</a>`);
  return linhas.join("\n");
}

function env(k: string): string {
  // @ts-expect-error - Deno global
  return (globalThis.Deno?.env.get(k) ?? "").trim();
}

/** Manda o aviso. Devolve se saiu; erro vira log. */
export async function avisarNoTelegram(a: AvisoDaEquipe, fetcher: typeof fetch = fetch): Promise<boolean> {
  const token = env("TELEGRAM_BOT_TOKEN");
  const chat = env("TELEGRAM_CHAT_ID");
  if (!token || !chat) {
    console.warn("[telegram] TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID ausentes: aviso não enviado");
    return false;
  }
  try {
    const r = await fetcher(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chat,
        text: textoDoAviso(a),
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!r.ok) {
      // O corpo do Telegram diz o motivo (chat errado, bot fora do grupo); o token não aparece nele.
      console.error("[telegram] recusou:", r.status, (await r.text().catch(() => "")).slice(0, 200));
      return false;
    }
    return true;
  } catch (e) {
    console.error("[telegram] falhou:", e instanceof Error ? e.message : e);
    return false;
  }
}
