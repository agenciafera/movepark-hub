// Respostas sugeridas para quem atende em Conversas (07/12/2026).
//
// A pessoa abre a conversa, toca em "Sugerir respostas" e recebe três rascunhos curtos, na voz
// da Movepark, para editar e mandar. Nada sai sozinho: a sugestão cai na caixa de texto e quem
// envia é a pessoa. Por isso o modelo recebe só o que está na tela (as falas e as reservas do
// telefone) e as regras de marca, e não tem ferramenta nenhuma.
//
// Lógica pura aqui, para teste; a chamada ao Gemini fica no index.

export type FalaParaSugestao = { papel: "cliente" | "agente"; autor?: string; texto: string; em?: string };
export type ReservaParaSugestao = {
  code: string;
  status: string;
  check_in_at: string;
  check_out_at: string;
  location_name?: string | null;
  company_name?: string | null;
  fare_tier?: string | null;
};

export const MODELO_DE_SUGESTAO = "gemini-2.5-flash";
const FALAS_NO_PROMPT = 30;

const STATUS: Record<string, string> = {
  pending: "aguardando pagamento",
  confirmed: "confirmada",
  checked_in: "carro no pátio",
  completed: "concluída",
  cancelled: "cancelada",
  expired: "expirada",
  no_show: "não compareceu",
};

function dataBR(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

/** O pedido ao modelo. As falas mais recentes, as reservas e as regras. */
export function montarPrompt(falas: FalaParaSugestao[], reservas: ReservaParaSugestao[], instrucao = ""): string {
  const recentes = falas.filter((f) => f.texto?.trim()).slice(-FALAS_NO_PROMPT);
  const conversa = recentes
    .map((f) => {
      const quem = f.papel === "cliente" ? "CLIENTE" : f.autor && f.autor !== "Mia" ? `EQUIPE (${f.autor})` : "MIA (robô)";
      return `${quem}: ${f.texto.trim().slice(0, 1200)}`;
    })
    .join("\n");
  const fichas = reservas.length
    ? reservas
        .slice(0, 5)
        .map(
          (r) =>
            `- ${r.code}: ${STATUS[r.status] ?? r.status}, ${[r.company_name, r.location_name].filter(Boolean).join(" · ")}, entrada ${dataBR(r.check_in_at)}, saída ${dataBR(r.check_out_at)}${r.fare_tier ? `, plano ${r.fare_tier}` : ""}`,
        )
        .join("\n")
    : "- nenhuma reserva achada pelo telefone desta conversa";

  return `Você ajuda a equipe de atendimento da Movepark, plataforma de reserva de estacionamento perto de aeroportos, a responder um cliente no WhatsApp.

Escreva TRÊS respostas diferentes que a pessoa da equipe pode mandar agora, como próxima mensagem da conversa. Cada uma com um caminho diferente (por exemplo: resolver direto, pedir o dado que falta, explicar o próximo passo).

Regras:
- Português do Brasil, tom direto e humano, frases curtas, no máximo 3 frases por resposta.
- Escreva como uma pessoa da equipe da Movepark, em primeira pessoa do plural ("vamos", "conferimos").
- Nunca use travessão (— ou –). Use vírgula, ponto ou dois-pontos.
- Não invente valor, prazo, política, nem que algo já foi feito (estorno, cancelamento, troca). Se depende de uma ação da equipe, diga o que vai ser feito ou pergunte o que falta.
- Não prometa prazo em minutos. O atendimento é de segunda a sexta, das 9h às 18h.
- Não peça senha, número de cartão nem código de verificação.
- Sem emoji, sem saudação longa, sem assinatura.
- Use o primeiro nome do cliente só se ele aparecer na conversa.
${instrucao.trim() ? `\nPedido de quem está atendendo: ${instrucao.trim().slice(0, 300)}\n` : ""}
Reservas deste telefone:
${fichas}

Conversa (da mais antiga para a mais nova):
${conversa || "(sem mensagens)"}

Responda só com o JSON pedido.`;
}

export const ESQUEMA_DA_SUGESTAO = {
  type: "OBJECT",
  properties: { sugestoes: { type: "ARRAY", items: { type: "STRING" } } },
  required: ["sugestoes"],
};

/** Limpa o que voltou do modelo: até três, sem vazio, sem travessão, sem repetição. */
export function lerSugestoes(bruto: unknown): string[] {
  const lista = (bruto as { sugestoes?: unknown })?.sugestoes;
  if (!Array.isArray(lista)) return [];
  const vistas = new Set<string>();
  const out: string[] = [];
  for (const item of lista) {
    if (typeof item !== "string") continue;
    const t = item.replace(/\s*[—–]\s*/g, ", ").replace(/\s+\n/g, "\n").trim();
    if (!t || vistas.has(t)) continue;
    vistas.add(t);
    out.push(t.slice(0, 700));
    if (out.length === 3) break;
  }
  return out;
}
