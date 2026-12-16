import type { AnexoParaEnviar } from "./api";

/**
 * O arquivo que a equipe anexa à resposta (16/12/2026).
 *
 * Os tipos e os tetos espelham os do beast-bots (`inbox-anexo.ts`), que é quem decide de
 * verdade. Conferir aqui só poupa a viagem: sem isto a pessoa esperaria o envio de 10 MB
 * para ouvir que o tipo não serve.
 */
export const MAX_BYTES_IMAGEM = 5 * 1024 * 1024;
export const MAX_BYTES_DOCUMENTO = 10 * 1024 * 1024;

const IMAGENS = ["image/jpeg", "image/png"];
const DOCUMENTOS = [
  "application/pdf",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];

/** O `accept` do seletor de arquivo. */
export const TIPOS_ACEITOS = [...IMAGENS, ...DOCUMENTOS].join(",");

export function ehImagem(mime: string): boolean {
  return IMAGENS.includes(mime);
}

/** A frase do problema, ou null se o arquivo pode ir. */
export function problemaDoAnexo(f: { type: string; size: number }): string | null {
  const imagem = ehImagem(f.type);
  if (!imagem && !DOCUMENTOS.includes(f.type)) {
    return "Esse tipo de arquivo não é aceito. Envie JPG, PNG, PDF, Word, Excel, PowerPoint ou texto.";
  }
  if (f.size === 0) return "O arquivo está vazio.";
  if (imagem && f.size > MAX_BYTES_IMAGEM)
    return "A imagem passa de 5 MB, que é o limite do WhatsApp.";
  if (!imagem && f.size > MAX_BYTES_DOCUMENTO)
    return "O arquivo passa de 10 MB. Envie um link para ele.";
  return null;
}

/** "340 KB", "2,4 MB". */
export function tamanhoLegivel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

/** Imagem colada do print não tem nome: ganha um com a extensão certa. */
export function nomeDoAnexo(f: { name?: string; type: string }): string {
  if (f.name?.trim()) return f.name.trim();
  return f.type === "image/png" ? "imagem.png" : f.type === "image/jpeg" ? "imagem.jpg" : "arquivo";
}

/** Lê o arquivo e devolve o que a Edge espera, com o base64 sem o prefixo `data:`. */
export function lerAnexo(f: File): Promise<AnexoParaEnviar> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onerror = () => reject(new Error("Não consegui ler o arquivo."));
    leitor.onload = () => {
      const dados = String(leitor.result ?? "").replace(/^data:[^,]*,/, "");
      if (!dados) return reject(new Error("Não consegui ler o arquivo."));
      resolve({ nome: nomeDoAnexo(f), mime: f.type, dados });
    };
    leitor.readAsDataURL(f);
  });
}
