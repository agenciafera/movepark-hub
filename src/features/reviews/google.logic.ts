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

/** A nota mínima para entrar na trilha da ficha: 4 estrelas ou mais (`>=`). */
export const NOTA_MINIMA_EM_DESTAQUE = 4;

/**
 * As avaliações que a trilha da ficha mostra: só as de 4 estrelas ou mais, na ordem em que o
 * Google entregou.
 *
 * Decisão de produto de 18/12/2026 (prova social, item 6 da atividade 17tn9eadwdz), que
 * substitui a regra anterior de exibir as cinco como vieram. O primeiro corte era só nota 5;
 * no mesmo dia o Developer Fera revisou, achou que uma trilha só de nota máxima ficava
 * artificial e pediu 4 ou mais. O corte vale só para os cards: a nota média e o total
 * continuam os do Google, sobre todas as avaliações, e nunca são recalculados a partir desta
 * lista. Quando sobram menos de cinco, aparecem as que existem; a lista nunca é completada com
 * nota menor.
 *
 * A comparação é `>=`: nota fracionária a partir de 4 (4,9, por exemplo) entra, 3,9 fica de
 * fora, e nota ausente no espelho (0) também. `filter` devolve lista nova, sem mexer na
 * recebida.
 */
export function avaliacoesEmDestaque<T extends { rating: number }>(reviews: T[]): T[] {
  return reviews.filter((r) => r.rating >= NOTA_MINIMA_EM_DESTAQUE);
}

/**
 * A frase que explica, ao lado da nota, o que a trilha mostra.
 *
 * A nota é a média de todas as avaliações; a trilha são só as de 4 estrelas ou mais entre as
 * (até cinco) que o Google entrega como destaque. Como agora existe seleção nossa, a frase diz
 * isso com todas as letras: sem ela, uma trilha só de notas 4 e 5 ao lado de um 4,0 passaria
 * por amostra do conjunto, e não é. Sem card na trilha não há o que explicar, e a frase não existe.
 */
export function contextoDasAvaliacoes(total: number, exibidas: number): string | null {
  if (exibidas === 0 || total <= exibidas) return null;
  const quais =
    exibidas === 1
      ? "Abaixo está só a de 4 estrelas ou mais entre as que o Google destaca agora."
      : `Abaixo estão só as ${exibidas} de 4 estrelas ou mais entre as que o Google destaca agora.`;
  return `A nota é a média de todas as ${total.toLocaleString("pt-BR")} avaliações. ${quais}`;
}
