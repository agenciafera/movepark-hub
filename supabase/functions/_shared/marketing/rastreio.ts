// Rastreio das mensagens de campanha (03/12/2026): link movepark.co/r/<código>, que conta o clique e
// leva para a mesma página, e o pixel movepark.co/o/<código>, que marca a abertura do e-mail.
// Sem banco e sem rede: o motor (run.ts) grava os links e o worker do site atende os dois caminhos.
// Spec: docs/specs/marketing-resultado-da-campanha.md § 4 e § 5.

import type { WhatsAppMontado } from "./whatsapp.ts";

const ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
/** 248 é o maior múltiplo de 62 até 256: byte acima disso é descartado para o sorteio ficar uniforme. */
const LIMITE_UNIFORME = 248;

export type LinkRastreado = { code: string; url: string; position: number };

type Bytes = (n: number) => Uint8Array;
const bytesReais: Bytes = (n) => crypto.getRandomValues(new Uint8Array(n));

/** Código de 10 letras e números, sorteado. Não deriva de id nenhum, então não dá para adivinhar. */
export function novoCodigo(bytes: Bytes = bytesReais): string {
  let out = "";
  while (out.length < 10) {
    for (const b of bytes(16)) {
      if (b >= LIMITE_UNIFORME) continue;
      out += ALFABETO[b % 62];
      if (out.length === 10) break;
    }
  }
  return out;
}

/** O descadastro tem que funcionar sem passar por nós: nunca vira link rastreado. */
export function ehDescadastro(url: string): boolean {
  return /\/descadastro\b|\/functions\/v1\/marketing-unsubscribe\b/i.test(url);
}

/** O href do HTML vem escapado pelo montador (`&amp;`): a URL gravada é a que o navegador abriria. */
function desescapar(url: string): string {
  return url
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

const URL_INTEIRA = /^https?:\/\/\S+$/i;
const HREF = /href=(["'])(https?:\/\/[^"']+)\1/gi;

/** Um código por URL distinta da mensagem, na ordem em que a URL aparece. */
function registro(base: string, codigo: () => string) {
  const raiz = base.replace(/\/+$/, "");
  const porUrl = new Map<string, LinkRastreado>();
  return {
    links: () => [...porUrl.values()],
    rastreado: (url: string): string => {
      let l = porUrl.get(url);
      if (!l) {
        l = { code: codigo(), url, position: porUrl.size };
        porUrl.set(url, l);
      }
      return `${raiz}/r/${l.code}`;
    },
  };
}

/**
 * Troca todo link http(s) do e-mail pelo rastreado (menos o descadastro) e põe o pixel de abertura
 * antes do `</body>`.
 */
export function rastrearEmail(
  html: string,
  base: string,
  codigo: () => string = () => novoCodigo(),
): { html: string; links: LinkRastreado[]; trackCode: string } {
  const reg = registro(base, codigo);
  const trocado = html.replace(HREF, (todo, aspas: string, bruto: string) => {
    const url = desescapar(bruto);
    if (ehDescadastro(url) || url.length > 2048) return todo;
    return `href=${aspas}${reg.rastreado(url)}${aspas}`;
  });
  const trackCode = codigo();
  const pixel =
    `<img src="${base.replace(/\/+$/, "")}/o/${trackCode}" width="1" height="1" alt="" ` +
    `style="display:block;width:1px;height:1px;border:0;" />`;
  const comPixel = /<\/body>/i.test(trocado)
    ? trocado.replace(/<\/body>/i, `${pixel}</body>`)
    : `${trocado}${pixel}`;
  return { html: comPixel, links: reg.links(), trackCode };
}

/**
 * Troca pelo rastreado todo parâmetro do template cujo valor inteiro é uma URL http(s), e a mesma
 * URL no texto guardado da mensagem. Sufixo de botão de URL (o template fixa o começo) fica como está.
 */
export function rastrearWhatsApp(
  m: WhatsAppMontado,
  base: string,
  codigo: () => string = () => novoCodigo(),
): { montado: WhatsAppMontado; links: LinkRastreado[] } {
  const reg = registro(base, codigo);
  const trocar = (v: string) =>
    URL_INTEIRA.test(v.trim()) && v.trim().length <= 2048 ? reg.rastreado(v.trim()) : v;
  const headerParams = m.headerParams.map(trocar);
  const bodyParams = m.bodyParams.map(trocar);
  const buttonParams = m.buttonParams.map((b) => ({ ...b, params: b.params.map(trocar) }));
  const links = reg.links();
  // A URL mais longa primeiro: uma que começa com a outra não pode ser trocada pela metade.
  let texto = m.texto;
  for (const l of [...links].sort((a, b) => b.url.length - a.url.length)) {
    texto = texto.split(l.url).join(`${base.replace(/\/+$/, "")}/r/${l.code}`);
  }
  return { montado: { ...m, headerParams, bodyParams, buttonParams, texto }, links };
}
