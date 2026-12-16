/**
 * Vídeo do YouTube na galeria da vaga (docs/specs/chegada-e-video-por-vaga.md).
 *
 * O banco guarda só a forma canônica `https://www.youtube.com/watch?v=<id>` (CHECK em
 * `location_parking_type.video_url`). O admin aceita as formas que o YouTube oferece para copiar e
 * normaliza aqui; a página tira o id e monta o embed, sem nunca usar a URL crua como `src`.
 */

const ID_RE = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"]);
const CAMINHOS_COM_ID = ["shorts", "embed", "live", "v"];

/** Id de 11 caracteres do vídeo, ou null quando o texto não é uma URL de vídeo do YouTube. */
export function idDoYoutube(valor: string | null | undefined): string | null {
  const texto = (valor ?? "").trim();
  if (texto === "") return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(texto) ? texto : `https://${texto}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  const partes = url.pathname.split("/").filter(Boolean);

  let id: string | null = null;
  if (host === "youtu.be" || host === "www.youtu.be") {
    id = partes[0] ?? null;
  } else if (HOSTS.has(host) || host === "www.youtube-nocookie.com" || host === "youtube-nocookie.com") {
    if (partes[0] === "watch") id = url.searchParams.get("v");
    else if (CAMINHOS_COM_ID.includes(partes[0] ?? "")) id = partes[1] ?? null;
  }
  return id && ID_RE.test(id) ? id : null;
}

/** Forma canônica que o banco aceita, ou null quando não é um vídeo do YouTube. */
export function normalizarUrlYoutube(valor: string | null | undefined): string | null {
  const id = idDoYoutube(valor);
  return id ? `https://www.youtube.com/watch?v=${id}` : null;
}

/** Embed sem cookie até o play, já tocando (o iframe só nasce no clique da fachada). */
export function embedDoYoutube(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
}

/** Miniatura que o YouTube gera para todo vídeo (480×360), usada na fachada. */
export function miniaturaDoYoutube(id: string): string {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}
