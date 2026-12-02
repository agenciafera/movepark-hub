/**
 * E-mail de campanha em blocos, do lado da tela: tipos, operações do editor e o espelho da
 * validação de `supabase/functions/_shared/marketing/email-blocos.ts`, que é a regra que vale (o
 * motor recusa bloco ruim). Mudou lá, muda aqui; os mesmos casos de teste rodam dos dois lados.
 * Spec: docs/specs/email-de-campanha-em-blocos.md.
 */
import { SITE_URL } from "@/lib/site";

export type Bloco =
  | { type: "imagem"; url: string; alt: string; link?: string }
  | { type: "titulo"; texto: string }
  | { type: "texto"; texto: string }
  | { type: "botao"; rotulo: string; link: string; estilo?: "cheio" | "contorno" }
  | { type: "cupom"; codigo: string; descricao?: string }
  | { type: "estacionamento"; location_id?: string }
  | { type: "divisor" };

export const TIPOS_DE_BLOCO: Array<{ type: Bloco["type"]; rotulo: string }> = [
  { type: "titulo", rotulo: "Título" },
  { type: "texto", rotulo: "Texto" },
  { type: "botao", rotulo: "Botão" },
  { type: "imagem", rotulo: "Imagem" },
  { type: "estacionamento", rotulo: "Card do estacionamento" },
  { type: "cupom", rotulo: "Cupom" },
  { type: "divisor", rotulo: "Divisor" },
];

const ROTULO: Record<Bloco["type"], string> = {
  imagem: "imagem",
  titulo: "título",
  texto: "texto",
  botao: "botão",
  cupom: "cupom",
  estacionamento: "estacionamento",
  divisor: "divisor",
};

export const MAX_BLOCOS = 20;
export const MAX_TEXTO = 2000;

export function novoBloco(type: Bloco["type"]): Bloco {
  switch (type) {
    case "titulo":
      return { type, texto: "" };
    case "texto":
      return { type, texto: "" };
    case "botao":
      return { type, rotulo: "", link: "https://movepark.co", estilo: "cheio" };
    case "imagem":
      return { type, url: "", alt: "" };
    case "cupom":
      return { type, codigo: "" };
    case "estacionamento":
      return { type };
    case "divisor":
      return { type };
  }
}

export function moverBloco(blocos: Bloco[], de: number, para: number): Bloco[] {
  if (para < 0 || para >= blocos.length || de === para) return blocos;
  const copia = [...blocos];
  const [b] = copia.splice(de, 1);
  copia.splice(para, 0, b);
  return copia;
}

export function removerBloco(blocos: Bloco[], i: number): Bloco[] {
  return blocos.filter((_, j) => j !== i);
}

export function atualizarBloco(blocos: Bloco[], i: number, patch: Record<string, unknown>): Bloco[] {
  return blocos.map((b, j) => (j === i ? ({ ...b, ...patch } as Bloco) : b));
}

/** Hosts aceitos em imagem: o site e o Storage público do projeto. */
export function hostsDaTela(): string[] {
  const host = (u: string) => {
    try {
      return new URL(u).host;
    } catch {
      return "";
    }
  };
  return [host(SITE_URL), host(String(import.meta.env.VITE_SUPABASE_URL ?? ""))].filter(Boolean);
}

const https = (v: unknown) => typeof v === "string" && /^https:\/\/\S+$/i.test(v.trim());
const vazio = (v: unknown) => typeof v !== "string" || !v.trim();

export function validarBlocos(blocos: unknown, hosts: string[]): string[] {
  if (!Array.isArray(blocos)) return ["Os blocos do e-mail vieram num formato inválido."];
  if (blocos.length === 0) return ["O e-mail não tem nenhum bloco."];
  if (blocos.length > MAX_BLOCOS) return [`O e-mail passa de ${MAX_BLOCOS} blocos.`];
  const p: string[] = [];
  blocos.forEach((bruto: unknown, i) => {
    const b = (bruto && typeof bruto === "object" ? bruto : {}) as Record<string, unknown>;
    const tipo = String(b.type ?? "") as Bloco["type"];
    const n = i + 1;
    if (!(tipo in ROTULO)) {
      p.push(`Bloco ${n}: tipo desconhecido.`);
      return;
    }
    const pre = `Bloco ${n} (${ROTULO[tipo]}):`;
    const textos = ["texto", "rotulo", "alt", "descricao", "codigo"]
      .map((k) => b[k])
      .filter((v): v is string => typeof v === "string");
    if (textos.some((t) => t.length > MAX_TEXTO)) p.push(`${pre} passa de ${MAX_TEXTO} caracteres.`);
    if ((tipo === "titulo" || tipo === "texto") && vazio(b.texto)) p.push(`${pre} está vazio.`);
    if (tipo === "botao") {
      if (vazio(b.rotulo)) p.push(`${pre} está sem rótulo.`);
      if (!https(b.link)) p.push(`${pre} o link precisa começar com https://.`);
    }
    if (tipo === "imagem") {
      let host = "";
      try {
        host = new URL(String(b.url)).host;
      } catch {
        host = "";
      }
      if (!https(b.url) || !hosts.includes(host)) {
        p.push(`${pre} só imagem do movepark.co ou enviada pela tela.`);
      } else if (!/\.(jpe?g|png)(\?.*)?$/i.test(String(b.url))) {
        p.push(`${pre} a imagem precisa ser JPG ou PNG.`);
      }
      if (vazio(b.alt)) p.push(`${pre} falta a descrição da imagem.`);
      if (b.link !== undefined && b.link !== "" && !https(b.link)) {
        p.push(`${pre} o link precisa começar com https://.`);
      }
    }
    if (tipo === "cupom" && vazio(b.codigo)) p.push(`${pre} está sem código.`);
  });
  return p;
}

/** HTML do formato antigo virando texto, para abrir no editor de blocos sem perder a mensagem. */
export function textoDoHtmlAntigo(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
