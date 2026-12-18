// Lógica pura das avaliações do Google. Sem React/Supabase → testável (Vitest).

/** Limite de cache do Google para conteúdo do Places que não seja o place_id. */
export const GOOGLE_CACHE_DAYS = 30;

/**
 * O HTML do SSG também é cache: uma página construída há 40 dias carrega conteúdo do Google
 * fora do prazo. O componente confere no cliente e não renderiza, mesmo que a policy do banco
 * já tenha escondido a linha para quem consulta agora.
 */
export function isSnapshotFresh(fetchedAt: string, now: Date = new Date()): boolean {
  const age = now.getTime() - new Date(fetchedAt).getTime();
  return age < GOOGLE_CACHE_DAYS * 24 * 60 * 60 * 1000;
}

export type BadgeChoice =
  | { source: "movepark"; avg: number; count: number }
  | { source: "google"; avg: number; count: number }
  | null;

/**
 * O card de busca mostra UM selo só: em 375px, dois selos viram ruído e nenhuma das notas é
 * lida. Prioridade para a Movepark, que é a nota que a gente controla e que o cliente entende
 * como "de quem reservou aqui". A do Google preenche o vazio.
 */
export function pickCardBadge(
  movepark: { avg: number | null; count: number },
  google: { rating: number | null; count: number } | null,
): BadgeChoice {
  if (movepark.avg != null && movepark.count > 0) {
    return { source: "movepark", avg: movepark.avg, count: movepark.count };
  }
  if (google?.rating != null && google.count > 0) {
    return { source: "google", avg: google.rating, count: google.count };
  }
  return null;
}

/**
 * Tamanho a partir do qual a avaliação entra recolhida no carrossel.
 *
 * O espelho guarda avaliação de 78 a 4.064 caracteres (medido em set/2026, média ~700). Num
 * carrossel de altura única a mais longa manda na altura de todas, então uma sozinha devolveria
 * o scroll que o carrossel veio cortar. Recolher sem oferecer o "Ler mais" não seria opção: o
 * texto de terceiro sai como veio, e quem recolhe tem que abrir na própria página.
 *
 * O corte é por caractere, e não por medição de DOM: o HTML nasce no SSG, e
 * `scrollHeight > clientHeight` só responde depois da hidratação. 280 está acima do que as 6
 * linhas mostram no card mais estreito (~300px), então avaliação curta entra sem recolher linha
 * nenhuma, e recolhido e "Ler mais" andam sempre juntos.
 */
export const REVIEW_CLAMP_CHARS = 280;

export function isLongReviewText(text: string): boolean {
  return text.trim().length > REVIEW_CLAMP_CHARS;
}

/**
 * A frase que explica as avaliações em destaque ao lado da nota.
 *
 * O Google entrega no máximo cinco avaliações, escolhidas por ele, e a gente não escolhe
 * nenhuma (ver GoogleReviewsBlock). Quando as cinco puxam para um lado, a trilha contradiz a
 * nota: na Virapark eram quatro notas 1 ao lado de um 4,0 em 4.116 avaliações (18/12/2026).
 * A saída honesta é dizer as duas médias, a de todas e a das que aparecem, em vez de esconder
 * avaliação ou resumir "temas". A segunda parte só entra quando a diferença passa de 1 ponto:
 * abaixo disso a amostra não contradiz nada e a frase seria ruído.
 */
export function contextoDasAvaliacoes(
  nota: number | null,
  total: number,
  notasEmDestaque: number[],
): string | null {
  const n = notasEmDestaque.length;
  if (n === 0 || total <= n) return null;
  const base = `A nota é a média de todas as ${total.toLocaleString("pt-BR")} avaliações. Abaixo estão as ${n} que o Google destaca agora, em geral as mais recentes, sem seleção nossa.`;
  if (nota == null) return base;
  const mediaDoDestaque = notasEmDestaque.reduce((a, b) => a + b, 0) / n;
  if (Math.abs(mediaDoDestaque - nota) < 1) return base;
  const br = (v: number) => v.toFixed(1).replace(".", ",");
  return `${base} Elas não representam o conjunto: a média destas ${n} é ${br(mediaDoDestaque)}, e a de todas é ${br(nota)}.`;
}
