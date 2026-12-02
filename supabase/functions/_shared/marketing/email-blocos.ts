// E-mail de campanha em blocos: tipos, validação e montador.
//
// Um montador só para o envio, o teste de mesa, o envio de teste e as prévias (tela e chat): o que
// se vê é o que sai. Bloco nunca carrega HTML; tudo que vem de pessoa ou de contato é escapado aqui.
// Layout na marca dos transacionais (_shared/email.ts), com o logo do estacionamento no topo e a
// Movepark no rodapé (regra de 23/11/2026, docs/specs/logo-do-estacionamento.md).
// Espelho da validação na tela: src/features/marketing/emailBlocos.logic.ts. Mudou aqui, muda lá.
// Spec: docs/specs/email-de-campanha-em-blocos.md.

import { BRAND, button, FONT, helpUrl, LEGAL_NAME, type Partner, privacyUrl, siteUrl } from "../email.ts";
import { escapeHtml, markdownRestritoToHtml } from "../markdown-restrito.ts";
import { type CanvasNode, renderMergeTags } from "./engine.ts";

export type Bloco =
  | { type: "imagem"; url: string; alt: string; link?: string }
  | { type: "titulo"; texto: string }
  | { type: "texto"; texto: string }
  | { type: "botao"; rotulo: string; link: string; estilo?: "cheio" | "contorno" }
  | { type: "cupom"; codigo: string; descricao?: string }
  | { type: "estacionamento"; location_id?: string }
  | { type: "divisor" };

export type Unidade = {
  id: string;
  nome: string;
  aeroporto: string | null;
  fotoUrl: string | null;
  url: string;
};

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

/** Hosts aceitos em imagem: o site e o Storage público do projeto. */
export function hostsDeImagem(site: string, supabaseUrl: string): string[] {
  const host = (u: string) => {
    try {
      return new URL(u).host;
    } catch {
      return "";
    }
  };
  return [host(site), host(supabaseUrl)].filter(Boolean);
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

/** O que o nó de e-mail guarda, no formato novo (blocos) ou no antigo (HTML em `body`). */
export function emailDoNo(node: CanvasNode): {
  assunto: string;
  preheader: string | null;
  blocos: Bloco[] | null;
  corpoAntigo: string | null;
} {
  const d = (node.data ?? {}) as Record<string, unknown>;
  const blocos = Array.isArray(d.blocks) ? (d.blocks as Bloco[]) : null;
  return {
    assunto: String(d.subject ?? ""),
    preheader: typeof d.preheader === "string" && d.preheader.trim() ? d.preheader : null,
    blocos,
    corpoAntigo: blocos ? null : typeof d.body === "string" ? d.body : null,
  };
}

// Valor de marcação dentro do markdown leva barra invertida nos caracteres de marcação: um nome como
// "[x](https://...)" sai como texto e nunca vira link.
const escapaMd = (v: string) => v.replace(/([\\*_[\]()])/g, "\\$1");

const P = `margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.65;color:${BRAND.body};`;
const ESTILOS_MD = {
  paragrafo: P,
  lista: `margin:0 0 16px;padding-left:20px;font-family:${FONT};font-size:16px;line-height:1.65;color:${BRAND.body};`,
  item: "margin:0 0 6px;",
  link: `color:${BRAND.violetActive};text-decoration:underline;`,
  negrito: `color:${BRAND.navy};`,
};

function botaoContorno(href: string, label: string): string {
  return `<a href="${href}" style="display:inline-block;background:#ffffff;color:${BRAND.violetActive};text-decoration:none;font-family:${FONT};font-size:16px;font-weight:600;line-height:1;padding:14px 28px;border-radius:8px;border:1.5px solid ${BRAND.violet};">${label}</a>`;
}

function blocoHtml(b: Bloco, doc: Record<string, unknown>, unidades: Unidade[]): string {
  const tag = (t: string) => renderMergeTags(t, doc, { escape: true });
  switch (b.type) {
    case "titulo":
      return `<h1 style="margin:0 0 16px;font-family:${FONT};font-size:26px;line-height:1.25;font-weight:600;letter-spacing:-0.4px;color:${BRAND.navy};">${tag(b.texto)}</h1>`;
    case "texto":
      return markdownRestritoToHtml(
        renderMergeTags(b.texto, doc, { escape: escapaMd }).replace(/\n{2,}/g, "\n"),
        ESTILOS_MD,
      );
    case "botao": {
      const href = escapeHtml(b.link);
      const label = tag(b.rotulo);
      const a = b.estilo === "contorno" ? botaoContorno(href, label) : button(href, label);
      return `<p style="margin:8px 0 24px;text-align:center;">${a}</p>`;
    }
    case "imagem": {
      const img = `<img src="${escapeHtml(b.url)}" alt="${escapeHtml(b.alt)}" width="520" style="display:block;width:100%;max-width:520px;height:auto;border:0;border-radius:8px;">`;
      return `<div style="margin:0 0 20px;">${b.link ? `<a href="${escapeHtml(b.link)}">${img}</a>` : img}</div>`;
    }
    case "cupom":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;"><tr><td align="center" style="padding:18px;border:1.5px dashed ${BRAND.violet};border-radius:10px;background:${BRAND.surface};font-family:${FONT};"><p style="margin:0 0 4px;font-size:13px;color:${BRAND.muted};">Use o cupom</p><p style="margin:0;font-size:22px;font-weight:700;letter-spacing:1px;color:${BRAND.navy};">${escapeHtml(b.codigo)}</p>${b.descricao ? `<p style="margin:6px 0 0;font-size:14px;color:${BRAND.body};">${tag(b.descricao)}</p>` : ""}</td></tr></table>`;
    case "estacionamento": {
      const u = unidades.find((x) => x.id === b.location_id) ?? unidades[0];
      if (!u) return "";
      const foto = u.fotoUrl
        ? `<tr><td><img src="${escapeHtml(u.fotoUrl)}" alt="${escapeHtml(u.nome)}" width="520" style="display:block;width:100%;max-width:520px;height:auto;border:0;border-radius:10px 10px 0 0;"></td></tr>`
        : "";
      const aeroporto = u.aeroporto && u.aeroporto !== u.nome
        ? `<p style="margin:2px 0 0;font-size:14px;color:${BRAND.muted};">${escapeHtml(u.aeroporto)}</p>`
        : "";
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border:1px solid ${BRAND.hairline};border-radius:10px;">${foto}<tr><td style="padding:16px 18px;font-family:${FONT};"><p style="margin:0;font-size:17px;font-weight:600;color:${BRAND.navy};">${escapeHtml(u.nome)}</p>${aeroporto}<p style="margin:14px 0 0;">${button(escapeHtml(u.url), "Ver o estacionamento")}</p></td></tr></table>`;
    }
    case "divisor":
      return `<hr style="border:0;border-top:1px solid ${BRAND.hairline};margin:8px 0 24px;">`;
  }
}

export type EntradaDoEmail = {
  assunto: string;
  preheader?: string | null;
  blocos?: Bloco[] | null;
  corpoAntigo?: string | null;
  doc: Record<string, unknown>;
  parceiro: Partner | null;
  unidades: Unidade[];
  descadastroUrl: string;
};

export function renderizarEmailDeCampanha(i: EntradaDoEmail): { subject: string; html: string } {
  const subject = renderMergeTags(i.assunto || "Movepark", i.doc);
  const miolo = i.blocos
    ? i.blocos.map((b) => blocoHtml(b, i.doc, i.unidades)).join("")
    : renderMergeTags(String(i.corpoAntigo ?? ""), i.doc, { escape: true });
  const primeiroTexto = (i.blocos ?? []).find((b) => b.type === "texto") as { texto?: string } | undefined;
  const pre = renderMergeTags(i.preheader || primeiroTexto?.texto || subject, i.doc)
    .replace(/[*_[\]()]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);
  const wordmark = `${siteUrl()}/brand/logo-movepark-email.png`;
  const p = i.parceiro;
  const topo = p
    ? p.logo
      ? `<img src="${escapeHtml(p.logo)}" height="44" alt="${escapeHtml(p.name)}" style="display:block;border:0;outline:none;height:44px;width:auto;max-width:240px;">`
      : `<p style="margin:0;font-family:${FONT};font-size:18px;line-height:1.3;font-weight:700;color:${BRAND.navy};">${escapeHtml(p.name)}</p>`
    : `<img src="${wordmark}" width="108" height="16" alt="Movepark" style="display:block;border:0;outline:none;height:16px;width:auto;">`;
  const marcaNoRodape = p
    ? `<img src="${wordmark}" width="95" height="14" alt="Movepark" style="display:block;border:0;outline:none;height:14px;width:auto;margin:0 0 12px;">`
    : "";
  const link = (href: string, label: string) =>
    `<a href="${href}" style="color:${BRAND.muted};text-decoration:underline;">${label}</a>`;
  const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>${escapeHtml(subject)}</title>
<style>a{color:${BRAND.violetActive};}@media only screen and (max-width:480px){.mp-pad{padding-left:22px!important;padding-right:22px!important;}}</style></head>
<body style="margin:0;padding:0;width:100%;background:${BRAND.pageBg};">
<span style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;overflow:hidden;">${escapeHtml(pre)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.pageBg};"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;">
<tr><td class="mp-pad" style="padding:28px 40px 0;font-family:${FONT};">${topo}</td></tr>
<tr><td class="mp-pad" style="padding:28px 40px 24px;font-family:${FONT};font-size:16px;line-height:1.65;color:${BRAND.body};">${miolo}</td></tr>
<tr><td class="mp-pad" style="padding:24px 40px 32px;border-top:1px solid ${BRAND.hairline};font-family:${FONT};font-size:12px;line-height:1.7;color:${BRAND.muted};">
${marcaNoRodape}
<p style="margin:0 0 6px;">Você recebeu este e-mail porque aceitou receber ofertas da Movepark. ${link(escapeHtml(i.descadastroUrl), "Descadastrar")}</p>
<p style="margin:0 0 6px;">${link(helpUrl(), "Central de Ajuda")} &nbsp;&middot;&nbsp; ${link(privacyUrl(), "Privacidade")}</p>
<p style="margin:0;">&copy; 2026 ${LEGAL_NAME}</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, html: html.replace(/\n\s*/g, "").trim() };
}
