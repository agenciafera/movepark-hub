import { normalizarUrlYoutube } from "@/lib/youtube";

/**
 * Campos de cada tipo de vaga editados no formulário da unidade (docs/specs/chegada-e-video-por-vaga.md):
 * o "Como chegar" próprio da vaga e o vídeo do YouTube da galeria dela. Moram em
 * `location_parking_type`, mas são salvos no mesmo "Salvar" da unidade, como as amenidades.
 */
export type VagaDaUnidade = {
  /** location_parking_type.id */
  id: string;
  nome: string;
  directionsText: string;
  videoUrl: string;
};

/** O que vem do banco (`useLocationParkingTypes`), só com o que o formulário usa. */
export type LinhaDeVaga = {
  id: string;
  directions_text?: string | null;
  video_url?: string | null;
  company_parking_type?: { parking_type?: { name?: string | null } | null } | null;
};

export function vagasDoBanco(linhas: readonly LinhaDeVaga[] | null | undefined): VagaDaUnidade[] {
  return (linhas ?? []).map((l) => ({
    id: l.id,
    nome: l.company_parking_type?.parking_type?.name ?? "Vaga",
    directionsText: l.directions_text ?? "",
    videoUrl: l.video_url ?? "",
  }));
}

export const VIDEO_URL_INVALIDA =
  "Cole o link de um vídeo do YouTube, como https://www.youtube.com/watch?v=...";

/** Erro por vaga (id → mensagem). Vazio = pode salvar. Campo vazio é válido (sem vídeo). */
export function errosDasVagas(vagas: readonly VagaDaUnidade[]): Record<string, string> {
  const erros: Record<string, string> = {};
  for (const v of vagas) {
    if (v.videoUrl.trim() !== "" && normalizarUrlYoutube(v.videoUrl) === null) {
      erros[v.id] = VIDEO_URL_INVALIDA;
    }
  }
  return erros;
}

type PatchDaVaga = { id: string; patch: { directions_text: string | null; video_url: string | null } };

function noBanco(v: VagaDaUnidade) {
  return {
    directions_text: v.directionsText.trim() || null,
    video_url: v.videoUrl.trim() === "" ? null : normalizarUrlYoutube(v.videoUrl),
  };
}

/**
 * Só as vagas que mudaram em relação ao que veio do banco, já no formato da coluna (texto vazio
 * vira null; vídeo vai na forma canônica). Comparar no formato do banco evita regravar a vaga
 * quando a pessoa só colou o mesmo vídeo num formato diferente.
 */
export function patchesDasVagas(
  original: readonly VagaDaUnidade[],
  atual: readonly VagaDaUnidade[],
): PatchDaVaga[] {
  const antes = new Map(original.map((v) => [v.id, noBanco(v)]));
  const out: PatchDaVaga[] = [];
  for (const v of atual) {
    const patch = noBanco(v);
    const era = antes.get(v.id);
    if (!era || era.directions_text !== patch.directions_text || era.video_url !== patch.video_url) {
      out.push({ id: v.id, patch });
    }
  }
  return out;
}
