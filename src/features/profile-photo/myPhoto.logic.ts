/**
 * Regras da foto do perfil (menu do avatar no topo do painel). Espelham `validateAvatar` da Edge
 * `upload-asset` (a Edge é quem decide; aqui é só para avisar antes de subir).
 */
export const MY_PHOTO_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export const MY_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const MY_PHOTO_ACCEPT = MY_PHOTO_MIME.join(",");

/** Devolve a mensagem de erro, ou null quando a foto pode subir. */
export function myPhotoError(file: { type: string; size: number }): string | null {
  if (!(MY_PHOTO_MIME as readonly string[]).includes(file.type)) {
    return "Use uma foto em JPG, PNG ou WebP.";
  }
  if (file.size <= 0) return "O arquivo está vazio.";
  if (file.size > MY_PHOTO_MAX_BYTES) return "A foto passa de 5 MB. Escolha uma menor.";
  return null;
}

/** Iniciais do avatar: primeira letra das duas primeiras palavras do nome. */
export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}
