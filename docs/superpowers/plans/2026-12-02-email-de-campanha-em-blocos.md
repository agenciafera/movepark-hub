# E-mail de campanha em blocos (fase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** E-mail de campanha montado em blocos (imagem, título, texto, botão, cupom, card do estacionamento, divisor) por um montador único no servidor, com editor e prévia ao vivo na tela, modelos reutilizáveis e a IA montando e mostrando a prévia no chat.

**Architecture:** O nó `email` do fluxo ganha `preheader` e `blocks`. `_shared/marketing/email-blocos.ts` valida e monta o HTML com a marca dos transacionais; `_shared/marketing/email-dados.ts` busca o que depende do banco (logo do parceiro, card da unidade, cupom). Envio, teste de mesa, envio de teste, prévia da Edge e tools do MCP chamam o mesmo montador. A tela espelha só a validação.

**Tech Stack:** Deno (Edges), Postgres/Supabase (RPC, Storage), React + TanStack Query + shadcn (tela), Mastra no beast-bots (agente).

Spec: `docs/specs/email-de-campanha-em-blocos.md`.

## Global Constraints

- Trabalho direto na `main` do Hub; beast-bots em branch + PR (merge só com ok do Kallef, merge é deploy).
- Vitest com Node 22: `source ~/.nvm/nvm.sh && nvm use 22 && bun run test`.
- Deno: `deno test --no-check --no-lock --allow-env --allow-net --allow-read <caminho>`.
- Migration: `supabase db query --linked -f <arquivo>` e depois `insert into supabase_migrations.schema_migrations(version, name)`; carimbo único (`ls supabase/migrations | sed 's/_.*//' | sort | uniq -d` vazio).
- pgTAP no vivo: `node scripts/pgtap-vivo.mjs supabase/tests/<teste>.test.sql`.
- Não regenerar `database.ts` (o gerador reescreve o arquivo inteiro): RPC nova vai pela chamada sem tipo `rpcAuditada` de `src/features/marketing/api.ts`.
- Função nova no `public`: `revoke all ... from public, anon, authenticated` nominal e grant explícito.
- Texto visível passa pela skill `revisar-texto`. Proibido travessão e meia-risca em qualquer texto.
- Bloco nunca carrega HTML. Link e imagem só `https`; imagem só de `movepark.co` ou do Storage público do projeto.
- Nenhuma campanha nova executada e a chave geral não muda sem ordem do Kallef.
- Deploy das Edges: `supabase functions deploy marketing-run --no-verify-jwt`, `supabase functions deploy mcp --no-verify-jwt`, `supabase functions deploy marketing-assistant` (sem a flag: não está no `config.toml`).
- Commit: `tipo(escopo): descrição` em pt-BR, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nunca commitar `deno.lock`.

## Mapa de arquivos

| Arquivo | Papel |
|---|---|
| `supabase/functions/_shared/email.ts` | Exporta `BRAND`, `FONT`, `LEGAL_NAME`, `helpUrl`, `privacyUrl`, `button` (já existem, ficam públicos) |
| `supabase/functions/_shared/marketing/engine.ts` | `renderMergeTags` aceita escape por função |
| `supabase/functions/_shared/marketing/email-blocos.ts` (novo) | Tipos, validação e montador puro |
| `supabase/functions/_shared/marketing/email-dados.ts` (novo) | Contexto do e-mail vindo do banco: parceiro, unidades, fotos, cupons |
| `supabase/functions/_shared/marketing/canvas.ts` | Nó de e-mail válido com blocos |
| `supabase/functions/_shared/marketing/run.ts` | Envio pelo montador |
| `supabase/functions/_shared/marketing/simulate.ts` | Exemplo e envio de teste pelo montador; bloqueio de cupom; `previaDoEmail` |
| `supabase/functions/marketing-run/{index,logic}.ts` | Ações `previa` e `upload` |
| `supabase/functions/_shared/marketing/{tools,handlers}.ts` | Tools de modelo e prévia |
| `supabase/migrations/20261211110000_marketing_email_model.sql` (novo) | Tabela de modelos, RPCs, bucket, três modelos |
| `supabase/tests/marketing_email_model.test.sql` (novo) | pgTAP |
| `src/features/marketing/emailBlocos.logic.ts` (novo) | Espelho da validação e operações do editor |
| `src/features/marketing/canvas.logic.ts` | Espelho da regra do nó de e-mail |
| `src/features/marketing/api.ts` | Hooks de modelo, prévia e upload |
| `src/features/marketing/EditorDeEmail.tsx` (novo) | Editor com prévia |
| `src/features/marketing/CampaignCanvasEditor.tsx` | Botão "Editar e-mail" abre o editor |
| `src/routes/manager/marketing-modelos.tsx` (novo) + `src/routes.tsx` + `src/components/shared/nav-items.ts` | Página Modelos |
| `src/features/marketing-assistant/{conversa.logic.ts,partes/VisualDaTool.tsx}` | Prévia e gravação de modelo no chat |
| beast-bots `src/mastra/tenants/movepark-marketing/persona.ts`, `evals/marketing*.ts` | Agente |

---

### Task 1: Montador puro de blocos

**Files:**
- Modify: `supabase/functions/_shared/email.ts` (tornar públicos `BRAND`, `FONT`, `LEGAL_NAME`, `helpUrl`, `privacyUrl`, `button`)
- Modify: `supabase/functions/_shared/marketing/engine.ts` (`renderMergeTags` com escape por função)
- Create: `supabase/functions/_shared/marketing/email-blocos.ts`
- Test: `supabase/functions/_shared/marketing/email-blocos.test.ts`

**Interfaces:**
- Produces:
  - `type Bloco` (união dos sete tipos), `type Unidade = { id: string; nome: string; aeroporto: string | null; fotoUrl: string | null; url: string }`
  - `validarBlocos(blocos: unknown, hosts: string[]): string[]`
  - `renderizarEmailDeCampanha(i: EntradaDoEmail): { subject: string; html: string }` com `EntradaDoEmail = { assunto: string; preheader?: string | null; blocos?: Bloco[] | null; corpoAntigo?: string | null; doc: Record<string, unknown>; parceiro: Partner | null; unidades: Unidade[]; descadastroUrl: string }`
  - `hostsDeImagem(site: string, supabaseUrl: string): string[]`
  - `emailDoNo(node: CanvasNode): { assunto: string; preheader: string | null; blocos: Bloco[] | null; corpoAntigo: string | null }`

- [ ] **Step 1: exportar a marca em `email.ts`**

Trocar `const BRAND = {` por `export const BRAND = {`, `const FONT =` por `export const FONT =`, `const LEGAL_NAME =` por `export const LEGAL_NAME =`, `function helpUrl()` por `export function helpUrl()`, `function privacyUrl()` por `export function privacyUrl()`, `function button(` por `export function button(`.

- [ ] **Step 2: escape por função em `renderMergeTags` (engine.ts)**

```ts
export function renderMergeTags(
  texto: string,
  doc: Record<string, unknown>,
  opts?: { escape?: boolean | ((valor: string) => string) },
): string {
  const escapar: (v: string) => string =
    typeof opts?.escape === "function" ? opts.escape : opts?.escape ? escapeHtml : (v) => v;
```
e no `replace`: `return escapar(bruto);` no lugar de `return escapar ? escapeHtml(bruto) : bruto;`.

- [ ] **Step 3: teste que falha (`email-blocos.test.ts`)**

```ts
import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert";
import { emailDoNo, hostsDeImagem, renderizarEmailDeCampanha, validarBlocos } from "./email-blocos.ts";

const HOSTS = hostsDeImagem("https://movepark.co", "https://abc.supabase.co");
const UNIDADE = {
  id: "l1", nome: "Aeroporto de Guarulhos", aeroporto: "Aeroporto de Guarulhos",
  fotoUrl: "https://movepark.co/Estacionamentos/pare-seguro/email/pare-seguro-2.jpg",
  url: "https://movepark.co/estacionamentos/aeroporto-guarulhos/pare-seguro",
};
const base = {
  assunto: "{{nome}}, sua vaga ficou para trás",
  preheader: "Ainda dá tempo.",
  doc: { display_name: "Fabio Nunes" },
  parceiro: { name: "Pare Seguro", logo: "https://movepark.co/logos/pare-seguro.png" },
  unidades: [UNIDADE],
  descadastroUrl: "https://movepark.co/descadastro?t=abc",
};

Deno.test("blocos válidos não têm problema", () => {
  assertEquals(validarBlocos([
    { type: "titulo", texto: "Sua vaga" },
    { type: "texto", texto: "Oi {{nome}}" },
    { type: "botao", rotulo: "Garantir", link: "https://movepark.co/x" },
    { type: "imagem", url: "https://abc.supabase.co/storage/v1/object/public/marketing-media/a.jpg", alt: "Pátio" },
    { type: "estacionamento" },
    { type: "cupom", codigo: "VOLTA10" },
    { type: "divisor" },
  ], HOSTS), []);
});

Deno.test("validação recusa link sem https, imagem de host de fora, bloco vazio e tipo desconhecido", () => {
  const p = validarBlocos([
    { type: "botao", rotulo: "Ir", link: "http://movepark.co" },
    { type: "imagem", url: "https://outro.com/a.jpg", alt: "x" },
    { type: "texto", texto: "  " },
    { type: "video" },
  ], HOSTS);
  assertEquals(p, [
    "Bloco 1 (botão): o link precisa começar com https://.",
    "Bloco 2 (imagem): só imagem do movepark.co ou enviada pela tela.",
    "Bloco 3 (texto): está vazio.",
    "Bloco 4: tipo desconhecido.",
  ]);
  assertEquals(validarBlocos([], HOSTS), ["O e-mail não tem nenhum bloco."]);
  assertEquals(validarBlocos("x", HOSTS), ["Os blocos do e-mail vieram num formato inválido."]);
});

Deno.test("monta com logo do parceiro no topo, Movepark no rodapé e descadastro", () => {
  const r = renderizarEmailDeCampanha({ ...base, blocos: [{ type: "titulo", texto: "Sua vaga" }] });
  assertEquals(r.subject, "Fabio, sua vaga ficou para trás");
  assertStringIncludes(r.html, 'alt="Pare Seguro"');
  assertStringIncludes(r.html, "logo-movepark-email.png");
  assertStringIncludes(r.html, 'href="https://movepark.co/descadastro?t=abc"');
  assertStringIncludes(r.html, "Ainda dá tempo.");
});

Deno.test("texto escapa HTML e marcação, aceita negrito e link https", () => {
  const r = renderizarEmailDeCampanha({
    ...base,
    doc: { display_name: "<b>[x](https://mal.com)</b>" },
    blocos: [{ type: "texto", texto: "Oi {{nome}}, **vale hoje**. [Ver](https://movepark.co/a) <script>" }],
  });
  assert(!r.html.includes("<script>"));
  assert(!r.html.includes('href="https://mal.com"'));
  assertStringIncludes(r.html, "&lt;b&gt;");
  assertStringIncludes(r.html, "<strong");
  assertStringIncludes(r.html, 'href="https://movepark.co/a"');
});

Deno.test("card do estacionamento usa a foto de e-mail e o link da ficha", () => {
  const r = renderizarEmailDeCampanha({ ...base, blocos: [{ type: "estacionamento" }] });
  assertStringIncludes(r.html, UNIDADE.fotoUrl);
  assertStringIncludes(r.html, UNIDADE.url);
  assertStringIncludes(r.html, "Ver o estacionamento");
});

Deno.test("botão, cupom e divisor", () => {
  const r = renderizarEmailDeCampanha({ ...base, blocos: [
    { type: "botao", rotulo: "Garantir minha vaga", link: "https://movepark.co/x", estilo: "contorno" },
    { type: "cupom", codigo: "VOLTA10", descricao: "10% na próxima" },
    { type: "divisor" },
  ] });
  assertStringIncludes(r.html, "Garantir minha vaga");
  assertStringIncludes(r.html, "VOLTA10");
  assertStringIncludes(r.html, "10% na próxima");
});

Deno.test("nó antigo com HTML sai na casca nova", () => {
  const r = renderizarEmailDeCampanha({ ...base, blocos: null, corpoAntigo: "<p>Oi {{nome}}</p>" });
  assertStringIncludes(r.html, "<p>Oi Fabio</p>");
  assertStringIncludes(r.html, 'alt="Pare Seguro"');
});

Deno.test("emailDoNo lê o nó novo e o antigo", () => {
  assertEquals(emailDoNo({ id: "n", type: "email", data: { subject: "A", preheader: "P", blocks: [{ type: "divisor" }] } }), {
    assunto: "A", preheader: "P", blocos: [{ type: "divisor" }], corpoAntigo: null,
  });
  assertEquals(emailDoNo({ id: "n", type: "email", data: { subject: "A", body: "<p>x</p>" } }), {
    assunto: "A", preheader: null, blocos: null, corpoAntigo: "<p>x</p>",
  });
});
```

- [ ] **Step 4: rodar e ver falhar**

Run: `deno test --no-check --no-lock --allow-env --allow-net --allow-read supabase/functions/_shared/marketing/email-blocos.test.ts`
Expected: FAIL, módulo `./email-blocos.ts` não existe.

- [ ] **Step 5: implementar `email-blocos.ts`**

```ts
// E-mail de campanha em blocos: tipos, validação e montador. Um montador só para envio, teste de
// mesa, envio de teste e prévias (tela e chat): o que se vê é o que sai. Bloco nunca carrega HTML;
// tudo que vem de pessoa ou de contato é escapado aqui. Layout na marca dos transacionais
// (_shared/email.ts), com o logo do estacionamento no topo e a Movepark no rodapé (regra de
// 23/11/2026). Spec: docs/specs/email-de-campanha-em-blocos.md.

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

export type Unidade = { id: string; nome: string; aeroporto: string | null; fotoUrl: string | null; url: string };

const ROTULO: Record<Bloco["type"], string> = {
  imagem: "imagem", titulo: "título", texto: "texto", botao: "botão",
  cupom: "cupom", estacionamento: "estacionamento", divisor: "divisor",
};

export const MAX_BLOCOS = 20;
export const MAX_TEXTO = 2000;

/** Hosts aceitos em imagem: o site e o Storage público do projeto. */
export function hostsDeImagem(site: string, supabaseUrl: string): string[] {
  const host = (u: string) => {
    try { return new URL(u).host; } catch { return ""; }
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
  blocos.forEach((b: Record<string, unknown>, i) => {
    const tipo = String(b?.type ?? "") as Bloco["type"];
    const n = i + 1;
    if (!(tipo in ROTULO)) {
      p.push(`Bloco ${n}: tipo desconhecido.`);
      return;
    }
    const pre = `Bloco ${n} (${ROTULO[tipo]}):`;
    const textos = ["texto", "rotulo", "alt", "descricao", "codigo"].map((k) => b[k]).filter((v) => typeof v === "string");
    if (textos.some((t) => (t as string).length > MAX_TEXTO)) p.push(`${pre} passa de ${MAX_TEXTO} caracteres.`);
    if ((tipo === "titulo" || tipo === "texto") && vazio(b.texto)) p.push(`${pre} está vazio.`);
    if (tipo === "botao") {
      if (vazio(b.rotulo)) p.push(`${pre} está sem rótulo.`);
      if (!https(b.link)) p.push(`${pre} o link precisa começar com https://.`);
    }
    if (tipo === "imagem") {
      let host = "";
      try { host = new URL(String(b.url)).host; } catch { host = ""; }
      if (!https(b.url) || !hosts.includes(host)) p.push(`${pre} só imagem do movepark.co ou enviada pela tela.`);
      else if (!/\.(jpe?g|png)(\?.*)?$/i.test(String(b.url))) p.push(`${pre} a imagem precisa ser JPG ou PNG.`);
      if (vazio(b.alt)) p.push(`${pre} falta a descrição da imagem.`);
      if (b.link !== undefined && b.link !== "" && !https(b.link)) p.push(`${pre} o link precisa começar com https://.`);
    }
    if (tipo === "cupom" && vazio(b.codigo)) p.push(`${pre} está sem código.`);
  });
  return p;
}

/** O que o nó de e-mail guarda, no formato novo (blocos) ou no antigo (HTML em `body`). */
export function emailDoNo(node: CanvasNode): {
  assunto: string; preheader: string | null; blocos: Bloco[] | null; corpoAntigo: string | null;
} {
  const d = node.data ?? {};
  const blocos = Array.isArray(d.blocks) ? (d.blocks as Bloco[]) : null;
  return {
    assunto: String(d.subject ?? ""),
    preheader: typeof d.preheader === "string" && d.preheader.trim() ? d.preheader : null,
    blocos,
    corpoAntigo: blocos ? null : typeof d.body === "string" ? d.body : null,
  };
}

// Valor de marcação dentro do markdown: barra invertida nos caracteres de marcação, para um nome
// como "[x](https://...)" sair como texto e nunca virar link.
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
      return `<p style="margin:8px 0 24px;text-align:center;">${b.estilo === "contorno" ? botaoContorno(href, label) : button(href, label)}</p>`;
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
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;border:1px solid ${BRAND.hairline};border-radius:10px;">${foto}<tr><td style="padding:16px 18px;font-family:${FONT};"><p style="margin:0;font-size:17px;font-weight:600;color:${BRAND.navy};">${escapeHtml(u.nome)}</p>${u.aeroporto && u.aeroporto !== u.nome ? `<p style="margin:2px 0 0;font-size:14px;color:${BRAND.muted};">${escapeHtml(u.aeroporto)}</p>` : ""}<p style="margin:14px 0 0;">${button(escapeHtml(u.url), "Ver o estacionamento")}</p></td></tr></table>`;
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
    .replace(/[*_[\]()]/g, "").replace(/\s+/g, " ").trim().slice(0, 140);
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
```

(Se `escapeHtml` de `markdown-restrito.ts` não for exportado, ele é: linha 92 do arquivo. `Partner` e `siteUrl` já são exportados por `email.ts`.)

- [ ] **Step 6: rodar e ver passar**

Run: `deno test --no-check --no-lock --allow-env --allow-net --allow-read supabase/functions/_shared/marketing/ supabase/functions/_shared/email.test.ts`
Expected: tudo PASS (os testes antigos de `engine.test.ts` continuam verdes com o escape por função).

- [ ] **Step 7: commit**

```bash
git add supabase/functions/_shared/email.ts supabase/functions/_shared/marketing/engine.ts supabase/functions/_shared/marketing/email-blocos.ts supabase/functions/_shared/marketing/email-blocos.test.ts
git commit -m "feat(marketing): montador de e-mail de campanha em blocos, na marca dos transacionais"
```

---

### Task 2: Nó de e-mail válido com blocos (servidor e tela)

**Files:**
- Modify: `supabase/functions/_shared/marketing/canvas.ts`
- Test: `supabase/functions/_shared/marketing/canvas.test.ts`
- Create: `src/features/marketing/emailBlocos.logic.ts`
- Modify: `src/features/marketing/canvas.logic.ts`
- Test: `src/features/marketing/canvas.logic.test.ts`, `src/features/marketing/emailBlocos.logic.test.ts`

**Interfaces:**
- Consumes: `validarBlocos`, `hostsDeImagem` (Task 1).
- Produces (tela): `type Bloco`, `TIPOS_DE_BLOCO: Array<{ type: Bloco["type"]; rotulo: string }>`, `novoBloco(type)`, `moverBloco(blocos, de, para)`, `removerBloco(blocos, i)`, `atualizarBloco(blocos, i, patch)`, `validarBlocos(blocos, hosts)`, `hostsDaTela(): string[]`.

- [ ] **Step 1: teste que falha (servidor, `canvas.test.ts`)**

```ts
Deno.test("e-mail em blocos é válido sem body, e bloco ruim vira problema", () => {
  const ok = fluxo({ subject: "Oi", blocks: [{ type: "titulo", texto: "Oi" }] });
  assertEquals(validateCanvas(ok), []);
  const ruim = fluxo({ subject: "Oi", blocks: [{ type: "botao", rotulo: "Ir", link: "http://x" }] });
  assertEquals(validateCanvas(ruim).map((p) => p.message), ["Bloco 1 (botão): o link precisa começar com https://."]);
  assertEquals(validateCanvas(fluxo({ subject: "Oi" })).map((p) => p.message), ["E-mail sem corpo."]);
});
```
com o ajudante no topo do arquivo de teste:
```ts
const fluxo = (data: Record<string, unknown>) => ({
  nodes: [{ id: "t", type: "trigger" }, { id: "e", type: "email", data }, { id: "x", type: "exit" }],
  edges: [{ from: "t", to: "e" }, { from: "e", to: "x" }],
}) as never;
```

- [ ] **Step 2: rodar e ver falhar**

Run: `deno test --no-check --no-lock --allow-env --allow-net --allow-read supabase/functions/_shared/marketing/canvas.test.ts`
Expected: FAIL ("E-mail sem corpo." aparece no fluxo com blocos).

- [ ] **Step 3: implementar (servidor)**

Em `canvas.ts`, importar `hostsDeImagem, validarBlocos` de `./email-blocos.ts` e `siteUrl` de `../email.ts`, e trocar o bloco do e-mail por:

```ts
    if (node.type === "email") {
      if (!String(node.data?.subject ?? "").trim()) {
        problemas.push({ nodeId: node.id, message: "E-mail sem assunto." });
      }
      if (Array.isArray(node.data?.blocks)) {
        // @ts-expect-error - Deno global
        const hosts = hostsDeImagem(siteUrl(), Deno.env.get("SUPABASE_URL") ?? "");
        for (const m of validarBlocos(node.data?.blocks, hosts)) problemas.push({ nodeId: node.id, message: m });
      } else if (!String(node.data?.body ?? "").trim()) {
        problemas.push({ nodeId: node.id, message: "E-mail sem corpo." });
      }
    }
```

- [ ] **Step 4: espelho na tela (`emailBlocos.logic.ts`)**

```ts
/**
 * E-mail de campanha em blocos, do lado da tela. Espelho da validação de
 * `supabase/functions/_shared/marketing/email-blocos.ts` (a que vale: o motor recusa bloco ruim) e as
 * operações do editor. Mudou lá, muda aqui. Spec: docs/specs/email-de-campanha-em-blocos.md.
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
  imagem: "imagem", titulo: "título", texto: "texto", botao: "botão",
  cupom: "cupom", estacionamento: "estacionamento", divisor: "divisor",
};
export const MAX_BLOCOS = 20;
export const MAX_TEXTO = 2000;

export function novoBloco(type: Bloco["type"]): Bloco {
  switch (type) {
    case "titulo": return { type, texto: "" };
    case "texto": return { type, texto: "" };
    case "botao": return { type, rotulo: "", link: "https://movepark.co", estilo: "cheio" };
    case "imagem": return { type, url: "", alt: "" };
    case "cupom": return { type, codigo: "" };
    case "estacionamento": return { type };
    case "divisor": return { type };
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

export function hostsDaTela(): string[] {
  const host = (u: string) => {
    try { return new URL(u).host; } catch { return ""; }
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
  blocos.forEach((b: Record<string, unknown>, i) => {
    const tipo = String(b?.type ?? "") as Bloco["type"];
    const n = i + 1;
    if (!(tipo in ROTULO)) {
      p.push(`Bloco ${n}: tipo desconhecido.`);
      return;
    }
    const pre = `Bloco ${n} (${ROTULO[tipo]}):`;
    const textos = ["texto", "rotulo", "alt", "descricao", "codigo"].map((k) => b[k]).filter((v) => typeof v === "string");
    if (textos.some((t) => (t as string).length > MAX_TEXTO)) p.push(`${pre} passa de ${MAX_TEXTO} caracteres.`);
    if ((tipo === "titulo" || tipo === "texto") && vazio(b.texto)) p.push(`${pre} está vazio.`);
    if (tipo === "botao") {
      if (vazio(b.rotulo)) p.push(`${pre} está sem rótulo.`);
      if (!https(b.link)) p.push(`${pre} o link precisa começar com https://.`);
    }
    if (tipo === "imagem") {
      let host = "";
      try { host = new URL(String(b.url)).host; } catch { host = ""; }
      if (!https(b.url) || !hosts.includes(host)) p.push(`${pre} só imagem do movepark.co ou enviada pela tela.`);
      else if (!/\.(jpe?g|png)(\?.*)?$/i.test(String(b.url))) p.push(`${pre} a imagem precisa ser JPG ou PNG.`);
      if (vazio(b.alt)) p.push(`${pre} falta a descrição da imagem.`);
      if (b.link !== undefined && b.link !== "" && !https(b.link)) p.push(`${pre} o link precisa começar com https://.`);
    }
    if (tipo === "cupom" && vazio(b.codigo)) p.push(`${pre} está sem código.`);
  });
  return p;
}
```

Em `canvas.logic.ts`, importar `hostsDaTela, validarBlocos` e trocar o bloco do e-mail exatamente como no Step 3, com `hostsDaTela()` no lugar de `hostsDeImagem(...)`.

- [ ] **Step 5: testes da tela**

`src/features/marketing/emailBlocos.logic.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { moverBloco, novoBloco, removerBloco, atualizarBloco, validarBlocos } from "./emailBlocos.logic";

const H = ["movepark.co", "abc.supabase.co"];
describe("blocos do e-mail na tela", () => {
  it("valida igual ao servidor", () => {
    expect(validarBlocos([{ type: "botao", rotulo: "Ir", link: "http://x" }, { type: "video" }], H)).toEqual([
      "Bloco 1 (botão): o link precisa começar com https://.",
      "Bloco 2: tipo desconhecido.",
    ]);
    expect(validarBlocos([], H)).toEqual(["O e-mail não tem nenhum bloco."]);
  });
  it("move, remove e atualiza sem mutar", () => {
    const b = [novoBloco("titulo"), novoBloco("texto"), novoBloco("divisor")];
    expect(moverBloco(b, 0, 2).map((x) => x.type)).toEqual(["texto", "divisor", "titulo"]);
    expect(moverBloco(b, 0, -1)).toBe(b);
    expect(removerBloco(b, 1).map((x) => x.type)).toEqual(["titulo", "divisor"]);
    expect(atualizarBloco(b, 0, { texto: "Oi" })[0]).toEqual({ type: "titulo", texto: "Oi" });
    expect(b[0]).toEqual({ type: "titulo", texto: "" });
  });
});
```
E em `canvas.logic.test.ts`, o mesmo caso do Step 1 em Vitest (`expect(validateCanvas(...)).toEqual([])` etc.).

- [ ] **Step 6: rodar**

Run: `deno test --no-check --no-lock --allow-env --allow-net --allow-read supabase/functions/_shared/marketing/` e `source ~/.nvm/nvm.sh && nvm use 22 && npx vitest run src/features/marketing`
Expected: PASS.

- [ ] **Step 7: commit**

```bash
git add supabase/functions/_shared/marketing/canvas.ts supabase/functions/_shared/marketing/canvas.test.ts src/features/marketing/emailBlocos.logic.ts src/features/marketing/emailBlocos.logic.test.ts src/features/marketing/canvas.logic.ts src/features/marketing/canvas.logic.test.ts
git commit -m "feat(marketing): e-mail em blocos conta como pronto, e bloco ruim trava a campanha"
```

---

### Task 3: Contexto do e-mail vindo do banco

**Files:**
- Create: `supabase/functions/_shared/marketing/email-dados.ts`
- Test: `supabase/functions/_shared/marketing/email-dados.test.ts`

**Interfaces:**
- Consumes: `Unidade`, `Bloco`, `emailDoNo`, `renderizarEmailDeCampanha` (Task 1); `LOCATION_BRAND_SELECT`, `locationBrand`, `emailPhotoUrl` (`_shared/voucher/fields.ts`); `partnerFrom` (`_shared/email.ts`).
- Produces:
  - `type ContextoDoEmail = { parceiro: Partner | null; unidades: Unidade[]; fotos: string[] }`
  - `contextoDaCampanha(admin, locationIds: string[] | null, opts?: { site?: string; fetcher?: typeof fetch }): Promise<ContextoDoEmail>`
  - `codigosDeCupom(canvas: Canvas): string[]`
  - `cuponsInvalidos(admin, codigos: string[]): Promise<string[]>`
  - `montarEmailDoNo(node: CanvasNode, doc, ctx: ContextoDoEmail, descadastroUrl: string): { subject: string; html: string }`
  - `CONTEXTO_VAZIO: ContextoDoEmail`

- [ ] **Step 1: teste que falha**

```ts
import { assertEquals, assertStringIncludes } from "jsr:@std/assert";
import { codigosDeCupom, contextoDaCampanha, cuponsInvalidos, montarEmailDoNo } from "./email-dados.ts";

const LOC = {
  id: "l1", name: "Aeroporto de Guarulhos", public_slug: "pare-seguro",
  photos: ["/Estacionamentos/pare-seguro/pare-seguro-2.avif", "/Estacionamentos/pare-seguro/pare-seguro-3.avif"],
  destination: { name: "Aeroporto de Guarulhos", public_slug: "aeroporto-guarulhos" },
  logo_url: null, logo_dark_url: null,
  company: { name: "Pare Seguro", logo_url: "https://movepark.co/logos/ps.png", logo_dark_url: null },
};

function banco(linhas: { location?: unknown[]; coupon?: unknown[] }) {
  return {
    from: (t: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "in", "is", "eq"]) q[m] = () => q;
      q.then = (ok: (v: unknown) => void) => ok({ data: t === "location" ? linhas.location : linhas.coupon, error: null });
      return q;
    },
  };
}

// Só a pare-seguro-2 tem versão de e-mail.
const fetcher = (url: string | URL | Request) =>
  Promise.resolve(new Response(null, { status: String(url).includes("pare-seguro-2.jpg") ? 200 : 404 }));

Deno.test("contexto traz o parceiro, o card da unidade e só as fotos de e-mail que existem", async () => {
  const ctx = await contextoDaCampanha(banco({ location: [LOC] }), ["l1"], { site: "https://movepark.co", fetcher: fetcher as typeof fetch });
  assertEquals(ctx.parceiro, { name: "Pare Seguro", logo: "https://movepark.co/logos/ps.png" });
  assertEquals(ctx.unidades[0].url, "https://movepark.co/estacionamentos/aeroporto-guarulhos/pare-seguro");
  assertEquals(ctx.unidades[0].fotoUrl, "https://movepark.co/Estacionamentos/pare-seguro/email/pare-seguro-2.jpg");
  assertEquals(ctx.fotos, ["https://movepark.co/Estacionamentos/pare-seguro/email/pare-seguro-2.jpg"]);
});

Deno.test("sem unidade o contexto é vazio", async () => {
  const ctx = await contextoDaCampanha(banco({}), null, { site: "https://movepark.co", fetcher: fetcher as typeof fetch });
  assertEquals(ctx, { parceiro: null, unidades: [], fotos: [] });
});

Deno.test("cupons do fluxo e os que não valem", async () => {
  const canvas = { nodes: [
    { id: "e", type: "email", data: { blocks: [{ type: "cupom", codigo: "volta10" }, { type: "cupom", codigo: "SUMIU" }] } },
  ], edges: [] } as never;
  assertEquals(codigosDeCupom(canvas), ["VOLTA10", "SUMIU"]);
  const db = banco({ coupon: [{ code: "VOLTA10", is_active: true, valid_until: null }] });
  assertEquals(await cuponsInvalidos(db, ["VOLTA10", "SUMIU"]), ["SUMIU"]);
});

Deno.test("montarEmailDoNo usa o contexto", () => {
  const r = montarEmailDoNo(
    { id: "e", type: "email", data: { subject: "Oi {{nome}}", blocks: [{ type: "estacionamento" }] } },
    { display_name: "Ana Lima" },
    { parceiro: { name: "Pare Seguro", logo: null }, fotos: [], unidades: [{ id: "l1", nome: "Guarulhos", aeroporto: null, fotoUrl: null, url: "https://movepark.co/u" }] },
    "https://movepark.co/descadastro?t=1",
  );
  assertEquals(r.subject, "Oi Ana");
  assertStringIncludes(r.html, "https://movepark.co/u");
});
```

- [ ] **Step 2: rodar e ver falhar**

Run: `deno test --no-check --no-lock --allow-env --allow-net --allow-read supabase/functions/_shared/marketing/email-dados.test.ts`
Expected: FAIL, módulo não existe.

- [ ] **Step 3: implementar `email-dados.ts`**

```ts
// O que o e-mail de campanha precisa do banco: o parceiro do topo, o card de cada unidade, as fotos
// que têm versão de e-mail e a validade dos cupons. Separado do montador para ele seguir puro.
// Spec: docs/specs/email-de-campanha-em-blocos.md § 3.3 e § 4.

import { partnerFrom, type Partner, siteUrl } from "../email.ts";
import { emailPhotoUrl, LOCATION_BRAND_SELECT, locationBrand } from "../voucher/fields.ts";
import { type Bloco, emailDoNo, renderizarEmailDeCampanha, type Unidade } from "./email-blocos.ts";
import type { Canvas, CanvasNode } from "./engine.ts";

// deno-lint-ignore no-explicit-any
type Db = any;

export type ContextoDoEmail = { parceiro: Partner | null; unidades: Unidade[]; fotos: string[] };
export const CONTEXTO_VAZIO: ContextoDoEmail = { parceiro: null, unidades: [], fotos: [] };

async function existe(url: string, fetcher: typeof fetch): Promise<boolean> {
  try {
    const r = await fetcher(url, { method: "HEAD", signal: AbortSignal.timeout(2500) });
    return r.ok;
  } catch {
    return false;
  }
}

export async function contextoDaCampanha(
  admin: Db,
  locationIds: string[] | null,
  opts: { site?: string; fetcher?: typeof fetch } = {},
): Promise<ContextoDoEmail> {
  if (!locationIds || locationIds.length === 0) return { ...CONTEXTO_VAZIO };
  const site = (opts.site ?? siteUrl()).replace(/\/+$/, "");
  const fetcher = opts.fetcher ?? fetch;
  const { data } = await admin
    .from("location")
    .select(`id, name, public_slug, photos, destination:destination(name, public_slug), ${LOCATION_BRAND_SELECT}`)
    .in("id", locationIds)
    .is("deleted_at", null);
  const linhas = (data ?? []) as Array<Record<string, unknown>>;
  if (linhas.length === 0) return { ...CONTEXTO_VAZIO };
  const ordem = (id: unknown) => locationIds.indexOf(String(id));
  linhas.sort((a, b) => ordem(a.id) - ordem(b.id));

  const fotos: string[] = [];
  const unidades: Unidade[] = [];
  for (const l of linhas) {
    const dest = (l.destination ?? {}) as { name?: string; public_slug?: string };
    const candidatas = (Array.isArray(l.photos) ? l.photos : [])
      .map((p) => emailPhotoUrl(site, String(p)))
      .filter((u): u is string => Boolean(u));
    const deEmail: string[] = [];
    for (const u of candidatas) if (await existe(u, fetcher)) deEmail.push(u);
    fotos.push(...deEmail);
    unidades.push({
      id: String(l.id),
      nome: String(l.name ?? ""),
      aeroporto: dest.name ?? null,
      fotoUrl: deEmail[0] ?? null,
      url: dest.public_slug && l.public_slug
        ? `${site}/estacionamentos/${dest.public_slug}/${l.public_slug}`
        : site,
    });
  }
  return { parceiro: partnerFrom(locationBrand(linhas[0])), unidades, fotos };
}

export function codigosDeCupom(canvas: Canvas): string[] {
  const out: string[] = [];
  for (const n of canvas?.nodes ?? []) {
    if (n.type !== "email" || !Array.isArray(n.data?.blocks)) continue;
    for (const b of n.data.blocks as Bloco[]) {
      if (b.type === "cupom" && b.codigo?.trim()) out.push(b.codigo.trim().toUpperCase());
    }
  }
  return [...new Set(out)];
}

/** Códigos que não existem, estão inativos ou venceram. */
export async function cuponsInvalidos(admin: Db, codigos: string[]): Promise<string[]> {
  if (codigos.length === 0) return [];
  const { data } = await admin.from("coupon").select("code, is_active, valid_until").in("code", codigos);
  const agora = Date.now();
  const validos = new Set(
    ((data ?? []) as Array<{ code: string; is_active: boolean; valid_until: string | null }>)
      .filter((c) => c.is_active && (!c.valid_until || Date.parse(c.valid_until) > agora))
      .map((c) => c.code.toUpperCase()),
  );
  return codigos.filter((c) => !validos.has(c.toUpperCase()));
}

export function montarEmailDoNo(
  node: CanvasNode,
  doc: Record<string, unknown>,
  ctx: ContextoDoEmail,
  descadastroUrl: string,
): { subject: string; html: string } {
  const e = emailDoNo(node);
  return renderizarEmailDeCampanha({
    assunto: e.assunto,
    preheader: e.preheader,
    blocos: e.blocos,
    corpoAntigo: e.corpoAntigo,
    doc,
    parceiro: ctx.parceiro,
    unidades: ctx.unidades,
    descadastroUrl,
  });
}
```

- [ ] **Step 4: rodar e ver passar**

Run: `deno test --no-check --no-lock --allow-env --allow-net --allow-read supabase/functions/_shared/marketing/email-dados.test.ts`
Expected: PASS. Se o `select` encadeado do banco falso não casar com `.in().is()`, ajuste o falso (não o código) para devolver o objeto `q` em todos os métodos.

- [ ] **Step 5: commit**

```bash
git add supabase/functions/_shared/marketing/email-dados.ts supabase/functions/_shared/marketing/email-dados.test.ts
git commit -m "feat(marketing): contexto do e-mail de campanha, com parceiro, card, fotos de e-mail e cupons"
```

---

### Task 4: Motor, teste de mesa e envio de teste pelo montador

**Files:**
- Modify: `supabase/functions/_shared/marketing/run.ts`
- Modify: `supabase/functions/_shared/marketing/simulate.ts`
- Test: `supabase/functions/_shared/marketing/run.test.ts`, `supabase/functions/_shared/marketing/simulate.test.ts`

**Interfaces:**
- Consumes: `contextoDaCampanha`, `codigosDeCupom`, `cuponsInvalidos`, `montarEmailDoNo`, `CONTEXTO_VAZIO` (Task 3).
- Produces: `montarSimulacao(d: DadosDaSimulacao, extra?: { ctx?: ContextoDoEmail; cuponsInvalidos?: string[] })`; `previaDoEmail(admin, entrada: { campaignId?: string | null; email: { subject: string; preheader?: string | null; blocks: unknown }; locationIds?: string[] | null }): Promise<{ subject: string; html: string; problemas: string[]; fotos: string[] }>`.

- [ ] **Step 1: testes que falham (`simulate.test.ts`)**

```ts
Deno.test("cupom que não vale bloqueia a execução", () => {
  const s = montarSimulacao(dados(), { cuponsInvalidos: ["SUMIU"] });
  assertEquals(s.pode_executar, false);
  assert(s.bloqueios.some((b) => b.includes("SUMIU")));
});

Deno.test("exemplo do e-mail vem montado pelo montador, com o parceiro no topo", () => {
  const s = montarSimulacao(dados(), {
    ctx: { parceiro: { name: "Pare Seguro", logo: null }, unidades: [], fotos: [] },
  });
  assert(String(s.exemplo?.body).includes("<!doctype html>"));
  assert(String(s.exemplo?.body).includes("Pare Seguro"));
});
```

E no teste do envio de teste, trocar a expectativa do HTML para conferir a casca nova:
```ts
  assert(envios[0].html.includes("Você recebeu este e-mail porque aceitou receber ofertas"));
  assert(envios[0].html.includes('href="https://movepark.co/descadastro"'));
```
(O banco falso de `bancoDoTeste` precisa responder `from("location")` com `{ data: [] }`: acrescente `in: () => ({ is: () => Promise.resolve({ data: [], error: null }) })` no objeto devolvido por `select`.)

- [ ] **Step 2: rodar e ver falhar**

Run: `deno test --no-check --no-lock --allow-env --allow-net --allow-read supabase/functions/_shared/marketing/simulate.test.ts`
Expected: FAIL (segundo parâmetro de `montarSimulacao` não existe).

- [ ] **Step 3: implementar no `simulate.ts`**

1. Importar `contextoDaCampanha, codigosDeCupom, cuponsInvalidos, montarEmailDoNo, CONTEXTO_VAZIO, type ContextoDoEmail` de `./email-dados.ts`, e `hostsDeImagem, validarBlocos` de `./email-blocos.ts`.
2. Assinatura: `export function montarSimulacao(d: DadosDaSimulacao, extra: { ctx?: ContextoDoEmail; cuponsInvalidos?: string[] } = {}): Simulacao`, com `const ctx = extra.ctx ?? CONTEXTO_VAZIO;`.
3. Depois de `for (const p of validateCanvas(canvas)) ...`:
```ts
  for (const c of extra.cuponsInvalidos ?? []) {
    bloqueios.push(`O cupom ${c} não existe, está inativo ou venceu.`);
  }
```
4. No `exemplo` de e-mail, trocar `subject`/`body` por:
```ts
        const montado = montarEmailDoNo(node, doc, ctx, `${siteUrl()}/descadastro`);
        exemplo = { pessoa: nomeCurto(p.display_name), unidade: p.location_name ?? null, channel: "email", subject: montado.subject, body: montado.html };
```
(importar `siteUrl` de `../email.ts`; `oQue` do e-mail passa a usar `montado.subject`.)
5. Em `simularCampanha`:
```ts
  const d = await dadosDoBanco(admin, campaignId);
  const locs = (d.scope?.locations ?? []).map((l) => l.id);
  const ctx = d.scope?.problem ? CONTEXTO_VAZIO : await contextoDaCampanha(admin, locs);
  const invalidos = await cuponsInvalidos(admin, codigosDeCupom(d.canvas));
  const sim = montarSimulacao(d, { ctx, cuponsInvalidos: invalidos });
```
6. Em `enviarTeste`, depois de escolher `pessoa`, montar `const ctx = await contextoDaCampanha(admin, (d.scope?.locations ?? []).map((l) => l.id));` e, no laço dos e-mails:
```ts
    const montado = montarEmailDoNo(node, doc, ctx, `${deps.siteUrl()}/descadastro`);
    const res = await deps.sendEmail({ from, to: para, replyTo, subject: `[Teste] ${montado.subject}`, html: montado.html });
    if (res.ok) enviados.push({ node_id: node.id, assunto: montado.subject });
```
(remover o uso de `wrapEmail` e de `renderMergeTags` daqui.)
7. Nova função para a prévia (Edge e tool):
```ts
const DOC_EXEMPLO = { display_name: "Maria Souza", bookings_count: 2, avg_ticket: 180, total_spent: 360, days_since_last: 40, vehicle_model: "Onix" };

export async function previaDoEmail(
  admin: Db,
  entrada: { campaignId?: string | null; locationIds?: string[] | null; email: { subject: string; preheader?: string | null; blocks: unknown } },
): Promise<{ subject: string; html: string; problemas: string[]; fotos: string[] }> {
  let locs = entrada.locationIds ?? null;
  let doc: Record<string, unknown> = DOC_EXEMPLO;
  if (entrada.campaignId) {
    const { data: camp } = await admin.from("marketing_campaign").select("location_ids").eq("id", entrada.campaignId).maybeSingle();
    locs = (camp?.location_ids as string[] | null) ?? locs;
    const { data: amostra } = await admin.rpc("marketing_campaign_eligible", { p_campaign_id: entrada.campaignId }).limit(1);
    if (Array.isArray(amostra) && amostra[0]?.doc) doc = amostra[0].doc;
  }
  const ctx = await contextoDaCampanha(admin, locs);
  // @ts-expect-error - Deno global
  const hosts = hostsDeImagem(siteUrl(), Deno.env.get("SUPABASE_URL") ?? "");
  const problemas = validarBlocos(entrada.email.blocks, hosts);
  const blocos = Array.isArray(entrada.email.blocks) ? entrada.email.blocks : [];
  const node = { id: "previa", type: "email" as const, data: { subject: entrada.email.subject, preheader: entrada.email.preheader ?? null, blocks: blocos } };
  const montado = montarEmailDoNo(node, doc, ctx, `${siteUrl()}/descadastro`);
  return { ...montado, problemas, fotos: ctx.fotos };
}
```

- [ ] **Step 4: implementar no `run.ts`**

1. `select("id, name, status, canvas, send_cap, location_ids")` na campanha.
2. Depois do `validateCanvas`:
```ts
  const invalidos = await cuponsInvalidos(admin, codigosDeCupom(canvas));
  if (invalidos.length > 0) {
    throw new RunError(400, `O cupom ${invalidos.join(", ")} não existe, está inativo ou venceu.`);
  }
  const ctxDoEmail = await contextoDaCampanha(admin, (campaign.location_ids as string[] | null) ?? null);
```
3. No laço, para e-mail, buscar o token antes do insert e montar pelo montador:
```ts
    let token = "";
    if (canal === "email") {
      const { data: contato } = await admin.from("marketing_contact").select("unsubscribe_token").eq("id", contactId).maybeSingle();
      token = String(contato?.unsubscribe_token ?? "");
    }
    const montado = canal === "email"
      ? montarEmailDoNo(node, doc, ctxDoEmail, `${deps.siteUrl()}/descadastro?t=${token}`)
      : null;
    const assunto = montado?.subject ?? null;
    const corpo = montado ? montado.html : renderMergeTags(String(node.data?.preview ?? ""), doc);
```
4. No envio do e-mail: `html: montado!.html`, `subject: assunto ?? "Movepark"`, `headers: cabecalhosDeDescadastro(deps.supabaseUrl(), token)`; apagar a busca de token que existia dentro do `if (canal === "email")` do envio.
5. `wrapEmail` continua exportado (o teste de mesa antigo não usa mais; se nada mais importar, remova a função e o import em `simulate.ts`).
6. `run.test.ts`: o banco falso precisa responder `from("coupon")` e `from("location")` com lista vazia; acrescente `q.in = () => q` (já existe) e garanta que `then` devolva `{ data: [] }` para essas tabelas.

- [ ] **Step 5: rodar tudo do marketing**

Run: `deno test --no-check --no-lock --allow-env --allow-net --allow-read supabase/functions/_shared/marketing/ supabase/functions/marketing-run/`
Expected: PASS.

- [ ] **Step 6: commit**

```bash
git add supabase/functions/_shared/marketing/run.ts supabase/functions/_shared/marketing/simulate.ts supabase/functions/_shared/marketing/run.test.ts supabase/functions/_shared/marketing/simulate.test.ts
git commit -m "feat(marketing): envio, teste de mesa e envio de teste saem pelo montador de blocos"
```

---

### Task 5: Banco: modelos, bucket e três modelos prontos

**Files:**
- Create: `supabase/migrations/20261211110000_marketing_email_model.sql`
- Create: `supabase/tests/marketing_email_model.test.sql`

**Interfaces:**
- Produces: tabela `marketing_email_model`; RPCs `marketing_save_email_model(p_model_id uuid, p_name text, p_description text, p_subject text, p_preheader text, p_blocks jsonb, p_actor jsonb) returns uuid` e `marketing_delete_email_model(p_model_id uuid, p_actor jsonb) returns void`; bucket `marketing-media`.

- [ ] **Step 1: pgTAP que falha**

```sql
-- pgTAP: modelos de e-mail de campanha e bucket de imagens. Migration 20261211110000.
--   node scripts/pgtap-vivo.mjs supabase/tests/marketing_email_model.test.sql
begin;
select plan(8);
select set_config('request.jwt.claims', '{"role":"service_role"}', true);

select ok((select count(*) from public.marketing_email_model where deleted_at is null) >= 3,
  'os três modelos prontos existem');
select lives_ok($$ select public.marketing_save_email_model(null, 'Teste pgTAP', null, 'Oi {{nome}}', null,
  '[{"type":"titulo","texto":"Oi"}]'::jsonb, null) $$, 'grava modelo novo');
select throws_like($$ select public.marketing_save_email_model(null, '', null, 'Oi', null, '[]'::jsonb, null) $$,
  '%precisa de nome%', 'modelo sem nome é recusado');
select throws_like($$ select public.marketing_save_email_model(null, 'X', null, 'Oi', null, '{"a":1}'::jsonb, null) $$,
  '%lista de blocos%', 'blocos fora de lista são recusados');
select is((select count(*)::int from public.marketing_audit_log where action = 'email_model.create'
           and created_at > now() - interval '1 minute'), 1, 'a gravação fica na auditoria');
select lives_ok($$ select public.marketing_delete_email_model(
  (select id from public.marketing_email_model where name = 'Teste pgTAP'), null) $$, 'apaga sem perder o registro');
select is((select public from storage.buckets where id = 'marketing-media'), true, 'bucket de imagens é público');
select is((select allowed_mime_types from storage.buckets where id = 'marketing-media'),
  array['image/jpeg', 'image/png'], 'bucket só aceita JPG e PNG');

select * from finish();
rollback;
```

- [ ] **Step 2: rodar e ver falhar**

Run: `node scripts/pgtap-vivo.mjs supabase/tests/marketing_email_model.test.sql`
Expected: erro, `marketing_email_model` não existe.

- [ ] **Step 3: migration**

```sql
-- Modelos de e-mail de campanha e o bucket das imagens (02/12/2026).
-- Spec: docs/specs/email-de-campanha-em-blocos.md § 3.3 e § 5. ADR-007 ajustada no CLAUDE.md:
-- layout e HTML de bloco moram no código; o conteúdo de campanha e os modelos moram aqui, sem HTML.

create table if not exists public.marketing_email_model (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  subject text not null default '',
  preheader text,
  blocks jsonb not null default '[]'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint marketing_email_model_blocks_array check (jsonb_typeof(blocks) = 'array'),
  constraint marketing_email_model_blocks_teto check (jsonb_array_length(blocks) <= 20 and pg_column_size(blocks) <= 65536)
);
create trigger marketing_email_model_set_updated_at before update on public.marketing_email_model
  for each row execute function public.set_updated_at();
alter table public.marketing_email_model enable row level security;
create policy marketing_email_model_leitura on public.marketing_email_model
  for select to authenticated using (public.marketing_can_manage());
revoke all on public.marketing_email_model from anon;
revoke insert, update, delete on public.marketing_email_model from authenticated;

create or replace function public.marketing_save_email_model(
  p_model_id uuid, p_name text, p_description text, p_subject text, p_preheader text,
  p_blocks jsonb, p_actor jsonb default null
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid; v_before jsonb; v_after jsonb;
begin
  perform public.marketing_require_manage();
  if nullif(btrim(p_name), '') is null then raise exception 'O modelo precisa de nome.'; end if;
  if coalesce(jsonb_typeof(p_blocks), '') <> 'array' then
    raise exception 'Os blocos do modelo precisam ser uma lista de blocos.';
  end if;
  if p_model_id is null then
    insert into public.marketing_email_model (name, description, subject, preheader, blocks, created_by)
    values (btrim(p_name), nullif(btrim(p_description), ''), coalesce(p_subject, ''), nullif(btrim(p_preheader), ''), p_blocks, auth.uid())
    returning id into v_id;
  else
    select to_jsonb(m) into v_before from public.marketing_email_model m where m.id = p_model_id and m.deleted_at is null for update;
    if v_before is null then raise exception 'Modelo não encontrado.'; end if;
    update public.marketing_email_model
       set name = btrim(p_name), description = nullif(btrim(p_description), ''), subject = coalesce(p_subject, ''),
           preheader = nullif(btrim(p_preheader), ''), blocks = p_blocks
     where id = p_model_id;
    v_id := p_model_id;
  end if;
  select to_jsonb(m) into v_after from public.marketing_email_model m where m.id = v_id;
  perform public.marketing_audit_write(p_actor, case when v_before is null then 'email_model.create' else 'email_model.update' end,
    'marketing_email_model', v_id, v_before, v_after);
  return v_id;
end; $$;

create or replace function public.marketing_delete_email_model(p_model_id uuid, p_actor jsonb default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_before jsonb;
begin
  perform public.marketing_require_manage();
  select to_jsonb(m) into v_before from public.marketing_email_model m where m.id = p_model_id and m.deleted_at is null;
  if v_before is null then raise exception 'Modelo não encontrado.'; end if;
  update public.marketing_email_model set deleted_at = now() where id = p_model_id;
  perform public.marketing_audit_write(p_actor, 'email_model.delete', 'marketing_email_model', p_model_id, v_before, null);
end; $$;

revoke all on function public.marketing_save_email_model(uuid, text, text, text, text, jsonb, jsonb) from public, anon;
revoke all on function public.marketing_delete_email_model(uuid, jsonb) from public, anon;
grant execute on function public.marketing_save_email_model(uuid, text, text, text, text, jsonb, jsonb) to authenticated, service_role;
grant execute on function public.marketing_delete_email_model(uuid, jsonb) to authenticated, service_role;

-- Bucket das imagens de campanha. Público porque cliente de e-mail não manda credencial. Sem
-- policy: a escrita é só pela URL assinada que a Edge marketing-run emite para hub_admin.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marketing-media', 'marketing-media', true, 2097152, array['image/jpeg', 'image/png'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
```

Os três modelos prontos, no fim da migration (copy já revisada; nada promete cancelamento ou condição de reserva, que dependem da unidade pela ADR-009; o card do estacionamento leva à ficha da unidade da campanha):

```sql
insert into public.marketing_email_model (name, description, subject, preheader, blocks)
select v.name, v.description, v.subject, v.preheader, v.blocks
from (values
  ('Abandono', 'Para quem começou a reservar e não pagou. Mande na primeira hora.',
   '{{nome}}, sua vaga ficou para trás', 'A reserva expirou antes do pagamento. Ainda dá tempo.',
   '[{"type":"estacionamento"},
     {"type":"titulo","texto":"Sua vaga ainda está aqui"},
     {"type":"texto","texto":"Oi {{nome}}, você começou a reservar, mas a reserva expirou antes do pagamento. Em poucos minutos você garante a vaga de novo."},
     {"type":"botao","rotulo":"Garantir minha vaga","link":"https://movepark.co","estilo":"cheio"},
     {"type":"texto","texto":"Se já resolveu de outro jeito, pode ignorar este e-mail."}]'::jsonb),
  ('Segunda compra', 'Para quem voltou da primeira viagem nos últimos dias.',
   '{{nome}}, como foi a viagem?', 'Na próxima, a vaga fica reservada antes de você sair de casa.',
   '[{"type":"estacionamento"},
     {"type":"titulo","texto":"Como foi a viagem?"},
     {"type":"texto","texto":"Oi {{nome}}, que bom ter você de volta. Quando a próxima viagem aparecer, a reserva leva poucos minutos e o preço fica fechado antes de você sair de casa."},
     {"type":"botao","rotulo":"Reservar a próxima","link":"https://movepark.co","estilo":"cheio"}]'::jsonb),
  ('Feriado', 'Para mandar de 7 a 3 dias antes do feriado.',
   '{{nome}}, o feriado está chegando', 'Quem reserva antes não disputa vaga na porta do aeroporto.',
   '[{"type":"estacionamento"},
     {"type":"titulo","texto":"Feriado chegando, vaga garantida"},
     {"type":"texto","texto":"Oi {{nome}}, no feriado o aeroporto lota e as vagas acabam primeiro. Reserve agora e chegue sabendo onde vai deixar o carro."},
     {"type":"botao","rotulo":"Reservar minha vaga","link":"https://movepark.co","estilo":"cheio"},
     {"type":"divisor"},
     {"type":"texto","texto":"Ficou alguma dúvida? Responda este e-mail que a gente ajuda."}]'::jsonb)
) as v(name, description, subject, preheader, blocks)
where not exists (select 1 from public.marketing_email_model m where m.name = v.name and m.deleted_at is null);
```

E as grants da tabela e o comentário:
```sql
grant select on public.marketing_email_model to authenticated;
comment on table public.marketing_email_model is
  'Modelos de e-mail de campanha: conteúdo em blocos, sem HTML. Usar copia para a campanha. Ver docs/specs/email-de-campanha-em-blocos.md.';
```

- [ ] **Step 4: aplicar, registrar e rodar o pgTAP**

```bash
ls supabase/migrations | sed 's/_.*//' | sort | uniq -d
supabase db query --linked -f supabase/migrations/20261211110000_marketing_email_model.sql
```
Depois, pelo MCP do Supabase: `insert into supabase_migrations.schema_migrations(version, name) values ('20261211110000','marketing_email_model') on conflict do nothing;`
Run: `node scripts/pgtap-vivo.mjs supabase/tests/marketing_email_model.test.sql`
Expected: `ok 1` a `ok 8`.

- [ ] **Step 5: advisors**

Rodar `get_advisors` (security). Esperado: só os achados conhecidos de função `SECURITY DEFINER` liberada a `authenticated` com trava `marketing_require_manage`.

- [ ] **Step 6: commit**

```bash
git add supabase/migrations/20261211110000_marketing_email_model.sql supabase/tests/marketing_email_model.test.sql
git commit -m "feat(marketing): modelos de e-mail de campanha no banco, bucket de imagens e três modelos prontos"
```

---

### Task 6: Edge (prévia e upload) e tools do MCP

**Files:**
- Modify: `supabase/functions/marketing-run/logic.ts`, `logic.test.ts`, `index.ts`
- Modify: `supabase/functions/_shared/marketing/tools.ts`, `handlers.ts`, `handlers.test.ts`, `tools.test.ts`
- Modify: `docs/specs/marketing-mcp.md` (catálogo § 5)

**Interfaces:**
- Consumes: `previaDoEmail` (Task 4), RPCs da Task 5.
- Produces: Edge `marketing-run` com `acao: "previa"` (corpo `{ acao, campaignId?, locationIds?, email: { subject, preheader?, blocks } }` → `{ subject, html, problemas, fotos }`) e `acao: "upload"` (corpo `{ acao, tipo: "image/jpeg" | "image/png" }` → `{ path, token, url }`); tools `marketing_list_email_models`, `marketing_preview_email`, `marketing_save_email_model`.

- [ ] **Step 1: testes que falham (`logic.test.ts`)**

```ts
Deno.test("lerPedido: prévia não exige campanha e leva o e-mail", () => {
  const r = lerPedido({ acao: "previa", email: { subject: "Oi", blocks: [] } });
  assertEquals(r.ok, true);
  assertEquals(r.ok && r.acao, "previa");
});
Deno.test("lerPedido: upload só JPG ou PNG", () => {
  assertEquals(lerPedido({ acao: "upload", tipo: "image/png" }).ok, true);
  assertEquals(lerPedido({ acao: "upload", tipo: "image/gif" }), { ok: false, erro: "a imagem precisa ser JPG ou PNG" });
});
```

- [ ] **Step 2: rodar e ver falhar**

Run: `deno test --no-check --no-lock --allow-env --allow-net --allow-read supabase/functions/marketing-run/`
Expected: FAIL.

- [ ] **Step 3: `logic.ts`**

```ts
export type Acao = "executar" | "simular" | "testar" | "previa" | "upload";

export type Pedido =
  | { ok: true; acao: "executar" | "simular" | "testar"; campaignId: string; limit: number; para: string | null }
  | { ok: true; acao: "previa"; campaignId: string | null; locationIds: string[] | null; email: { subject: string; preheader: string | null; blocks: unknown } }
  | { ok: true; acao: "upload"; tipo: "image/jpeg" | "image/png" }
  | { ok: false; erro: string };

export function lerPedido(body: unknown): Pedido {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const acao = b.acao === undefined ? "executar" : b.acao;
  if (acao === "upload") {
    return b.tipo === "image/jpeg" || b.tipo === "image/png"
      ? { ok: true, acao, tipo: b.tipo }
      : { ok: false, erro: "a imagem precisa ser JPG ou PNG" };
  }
  if (acao === "previa") {
    const e = (b.email && typeof b.email === "object" ? b.email : {}) as Record<string, unknown>;
    return {
      ok: true,
      acao,
      campaignId: typeof b.campaignId === "string" && b.campaignId.trim() ? b.campaignId.trim() : null,
      locationIds: Array.isArray(b.locationIds) ? b.locationIds.map(String) : null,
      email: { subject: String(e.subject ?? ""), preheader: typeof e.preheader === "string" ? e.preheader : null, blocks: e.blocks },
    };
  }
  const campaignId = String(b.campaignId ?? "").trim();
  if (!campaignId) return { ok: false, erro: "campaignId obrigatório" };
  if (acao !== "executar" && acao !== "simular" && acao !== "testar") {
    return { ok: false, erro: "acao inválida: use executar, simular, testar, previa ou upload" };
  }
  const limit = typeof b.limit === "number" ? b.limit : 100;
  const para = typeof b.para === "string" && b.para.trim() ? b.para.trim() : null;
  return { ok: true, acao, campaignId, limit, para };
}
```
(Atualize o teste antigo da ação desconhecida para a mensagem nova.)

- [ ] **Step 4: `index.ts`**

No `try`, antes de `simular`:
```ts
    if (pedido.acao === "previa") {
      return json(await previaDoEmail(admin, { campaignId: pedido.campaignId, locationIds: pedido.locationIds, email: pedido.email }));
    }
    if (pedido.acao === "upload") {
      const ext = pedido.tipo === "image/png" ? "png" : "jpg";
      const path = `campanhas/${crypto.randomUUID()}.${ext}`;
      const { data, error } = await admin.storage.from("marketing-media").createSignedUploadUrl(path);
      if (error) throw new RunError(400, error.message);
      const { data: pub } = admin.storage.from("marketing-media").getPublicUrl(path);
      return json({ path, token: data.token, url: pub.publicUrl });
    }
```
importando `previaDoEmail` de `../_shared/marketing/simulate.ts`, e atualizando o cabeçalho do arquivo com as duas ações.

- [ ] **Step 5: tools (`tools.ts`)**

Na seção de leitura:
```ts
  {
    name: "marketing_list_email_models",
    scope: "marketing:read",
    description: "Modelos de e-mail de campanha salvos, com nome, descrição, assunto, pré-texto e blocos. Use um modelo como ponto de partida e adapte à campanha.",
    inputSchema: obj({}),
  },
  {
    name: "marketing_preview_email",
    scope: "marketing:read",
    description: "Monta o e-mail pronto, como o cliente vê, a partir de blocos (subject, preheader, blocks) ou de um nó de uma campanha (campaign_id + node_id), com uma pessoa real do estacionamento da campanha. Devolve os problemas dos blocos. Mostre a prévia antes de salvar o e-mail.",
    inputSchema: obj({ campaign_id: UUID, node_id: S, subject: S, preheader: S, blocks: { type: "array", items: { type: "object" }, description: BLOCOS_DESC } }),
  },
```
Na gravação:
```ts
  {
    name: "marketing_save_email_model",
    scope: "marketing:write",
    description: "Cria (sem model_id) ou edita um modelo de e-mail reutilizável. Recusa bloco inválido e devolve os problemas.",
    inputSchema: obj({ model_id: UUID, name: S, description: S, subject: S, preheader: S, blocks: { type: "array", items: { type: "object" }, description: BLOCOS_DESC } }, ["name", "subject", "blocks"]),
  },
```
com a constante:
```ts
const BLOCOS_DESC =
  'Blocos do e-mail, em ordem. Tipos: titulo {texto}, texto {texto, aceita **negrito**, *itálico* e [rótulo](https://...)}, botao {rotulo, link https, estilo "cheio"|"contorno"}, imagem {url https do movepark.co ou do Storage, JPG/PNG, alt, link?}, cupom {codigo ativo, descricao?}, estacionamento {location_id? da campanha}, divisor {}. Marcações: {{nome}}, {{reservas}}, {{ticket_medio}}, {{total_gasto}}, {{dias_sem_comprar}}, {{carro}}. Nunca HTML.';
```
E no `FLUXO`, a descrição do nó `email` passa a dizer: `email (data.subject, data.preheader, data.blocks no formato de marketing_preview_email; data.body com HTML é do formato antigo, não use)`.

- [ ] **Step 6: handlers**

```ts
    case "marketing_list_email_models":
      return {
        modelos: await rows(
          db.from("marketing_email_model").select("id, name, description, subject, preheader, blocks, updated_at")
            .is("deleted_at", null).order("name"),
        ),
      };

    case "marketing_preview_email": {
      let email = { subject: txt(a.subject) ?? "", preheader: txt(a.preheader), blocks: a.blocks as unknown };
      if (a.campaign_id && a.node_id) {
        const { data: camp } = await db.from("marketing_campaign").select("canvas").eq("id", String(a.campaign_id)).maybeSingle();
        const node = ((camp?.canvas as Canvas | null)?.nodes ?? []).find((n) => n.id === String(a.node_id));
        if (!node || node.type !== "email") throw new Error("Nó de e-mail não encontrado nesta campanha.");
        email = { subject: String(node.data?.subject ?? ""), preheader: (node.data?.preheader as string) ?? null, blocks: node.data?.blocks ?? [] };
      }
      const r = await previaDoEmail(db, { campaignId: txt(a.campaign_id), email });
      return { channel: "email", subject: r.subject, body: r.html, problemas: r.problemas };
    }

    case "marketing_save_email_model": {
      // @ts-expect-error - Deno global
      const hosts = hostsDeImagem(siteUrl(), Deno.env.get("SUPABASE_URL") ?? "");
      const problemas = validarBlocos(a.blocks, hosts);
      if (problemas.length > 0) return { ok: false, erro: problemas.join(" ") };
      const id = await rpc(db, "marketing_save_email_model", {
        p_model_id: txt(a.model_id), p_name: String(a.name ?? ""), p_description: txt(a.description),
        p_subject: String(a.subject ?? ""), p_preheader: txt(a.preheader), p_blocks: a.blocks, p_actor: ator,
      });
      return { model_id: id };
    }
```
Acrescentar os três nomes em `MARKETING_HANDLED`. Em `marketing_render_message`, para nó de e-mail, devolver `body` com o HTML completo de `montarEmailDoNo(node, doc, await contextoDaCampanha(db, locsDaCampanha), \`${siteUrl()}/descadastro\`)`.

- [ ] **Step 7: testes dos handlers**

Em `handlers.test.ts`:
```ts
Deno.test("salvar modelo com bloco ruim volta o problema e não grava", async () => {
  const chamadas: string[] = [];
  const db = { rpc: (n: string) => (chamadas.push(n), Promise.resolve({ data: "m-1", error: null })) };
  const r = await callMarketing(db, "marketing_save_email_model",
    { name: "X", subject: "Oi", blocks: [{ type: "botao", rotulo: "Ir", link: "http://x" }] }, ATOR, DEPS);
  assertEquals((r as { ok: boolean }).ok, false);
  assertEquals(chamadas.includes("marketing_save_email_model"), false);
});
```
(use os `ATOR`/`DEPS` já definidos no arquivo; se tiverem outro nome, use o deles.)

- [ ] **Step 8: rodar, documentar e publicar**

Run: `deno test --no-check --no-lock --allow-env --allow-net --allow-read supabase/functions/_shared/marketing/ supabase/functions/marketing-run/ supabase/functions/mcp/ supabase/functions/marketing-assistant/` e `bun run lint:openapi`
Expected: PASS e drift ok.
Atualizar `docs/specs/marketing-mcp.md` § 5 com as três tools. Publicar `marketing-run`, `mcp` (com `--no-verify-jwt`) e `marketing-assistant` (sem a flag).

- [ ] **Step 9: commit**

```bash
git add supabase/functions/marketing-run supabase/functions/_shared/marketing docs/specs/marketing-mcp.md
git commit -m "feat(marketing): prévia e upload na Edge, tools de modelo e prévia de e-mail no MCP"
```

---

### Task 7: Hooks da tela

**Files:**
- Modify: `src/features/marketing/api.ts`
- Test: `src/features/marketing/api.test.tsx`

**Interfaces:**
- Produces: `type EmailDoNo = { subject: string; preheader: string | null; blocks: Bloco[] }`; `type ModeloDeEmail = { id: string; name: string; description: string | null; subject: string; preheader: string | null; blocks: Bloco[]; updated_at: string }`; `useEmailModels()`, `useSaveEmailModel()`, `useDeleteEmailModel()`, `useEmailPreview(input: { campaignId?: string; locationIds?: string[]; email: EmailDoNo } | null)` → `{ subject, html, problemas, fotos }`, `useUploadMarketingImage()` → `(file: File) => Promise<string>` (URL pública).

- [ ] **Step 1: testes que falham**

```tsx
describe("modelos de e-mail", () => {
  it("salva pelo RPC auditado", async () => {
    const chamada = rpc("marketing_save_email_model", { json: "m-1" });
    const { result } = renderMutation(() => useSaveEmailModel());
    await result.current.mutateAsync({ name: "Abandono", subject: "Oi", preheader: null, blocks: [{ type: "divisor" }] });
    expect(chamada.ultimoBody).toEqual({ p_model_id: null, p_name: "Abandono", p_description: null, p_subject: "Oi", p_preheader: null, p_blocks: [{ type: "divisor" }] });
  });
  it("apaga pelo RPC auditado", async () => {
    const chamada = rpc("marketing_delete_email_model", { json: null });
    const { result } = renderMutation(() => useDeleteEmailModel());
    await result.current.mutateAsync("m-1");
    expect(chamada.ultimoBody).toEqual({ p_model_id: "m-1" });
  });
  it("upload pede a URL assinada e devolve a pública", async () => {
    edge("marketing-run", { json: { path: "campanhas/a.jpg", token: "t", url: "https://x.supabase.co/storage/v1/object/public/marketing-media/campanhas/a.jpg" } });
    const up = server.use(http.put("*/storage/v1/object/upload/sign/marketing-media/*", () => HttpResponse.json({ Key: "ok" })));
    const { result } = renderMutation(() => useUploadMarketingImage());
    const url = await result.current.mutateAsync(new File(["x"], "a.jpg", { type: "image/jpeg" }));
    expect(url).toContain("marketing-media/campanhas/a.jpg");
  });
});
```
(`server`, `http`, `HttpResponse` vêm de `@/test/msw/server` e `msw`, como nos outros testes que mexem em Storage; se o caminho do PUT assinado for outro na versão do supabase-js, use o que o teste mostrar no erro.)

- [ ] **Step 2: rodar e ver falhar**

Run: `source ~/.nvm/nvm.sh && nvm use 22 && npx vitest run src/features/marketing/api.test.tsx`
Expected: FAIL, hooks não existem.

- [ ] **Step 3: implementar em `api.ts`**

```ts
export type EmailDoNo = { subject: string; preheader: string | null; blocks: Bloco[] };
export type ModeloDeEmail = { id: string; name: string; description: string | null; subject: string; preheader: string | null; blocks: Bloco[]; updated_at: string };

export function useEmailModels() {
  return useQuery({
    queryKey: marketingKeys.emailModels(),
    queryFn: async (): Promise<ModeloDeEmail[]> => {
      const cliente = supabase as unknown as { from: (t: string) => any };
      const { data, error } = await cliente.from("marketing_email_model")
        .select("id, name, description, subject, preheader, blocks, updated_at")
        .is("deleted_at", null).order("name");
      if (error) throw error;
      return (data ?? []) as ModeloDeEmail[];
    },
  });
}

export function useSaveEmailModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: { id?: string; name: string; description?: string | null; subject: string; preheader: string | null; blocks: Bloco[] }) =>
      (await rpcAuditada("marketing_save_email_model", {
        p_model_id: m.id ?? null, p_name: m.name, p_description: m.description ?? null,
        p_subject: m.subject, p_preheader: m.preheader, p_blocks: m.blocks,
      })) as string,
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.emailModels() }),
  });
}

export function useDeleteEmailModel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await rpcAuditada("marketing_delete_email_model", { p_model_id: id }); },
    onSuccess: () => qc.invalidateQueries({ queryKey: marketingKeys.emailModels() }),
  });
}

/** Prévia do servidor (o mesmo montador do envio). `null` desliga a consulta. */
export function useEmailPreview(input: { campaignId?: string; locationIds?: string[]; email: EmailDoNo } | null) {
  return useQuery({
    queryKey: marketingKeys.emailPreview(input),
    enabled: Boolean(input),
    staleTime: 60_000,
    queryFn: () => chamarMarketingRun<{ subject: string; html: string; problemas: string[]; fotos: string[] }>({
      acao: "previa", campaignId: input!.campaignId, locationIds: input!.locationIds, email: input!.email,
    }),
  });
}

export function useUploadMarketingImage() {
  return useMutation({
    mutationFn: async (file: File): Promise<string> => {
      const tipo = file.type === "image/png" ? "image/png" : "image/jpeg";
      if (file.type !== "image/png" && file.type !== "image/jpeg") throw new Error("A imagem precisa ser JPG ou PNG.");
      if (file.size > 2 * 1024 * 1024) throw new Error("A imagem passa de 2 MB.");
      const alvo = await chamarMarketingRun<{ path: string; token: string; url: string }>({ acao: "upload", tipo });
      const { error } = await supabase.storage.from("marketing-media").uploadToSignedUrl(alvo.path, alvo.token, file, { contentType: tipo });
      if (error) throw error;
      return alvo.url;
    },
  });
}
```
Chaves novas em `marketingKeys`: `emailModels: () => [...marketingKeys.all, "email-models"] as const` e `emailPreview: (i: unknown) => [...marketingKeys.all, "email-preview", i] as const`. `import type { Bloco } from "./emailBlocos.logic";`.

- [ ] **Step 4: rodar**

Run: `source ~/.nvm/nvm.sh && nvm use 22 && npx vitest run src/features/marketing src/features/mutations.contract.test.ts`
Expected: PASS (o inventário de mutations exige teste para as três mutations novas).

- [ ] **Step 5: commit**

```bash
git add src/features/marketing/api.ts src/features/marketing/api.test.tsx
git commit -m "feat(marketing): hooks de modelo, prévia e upload de imagem do e-mail de campanha"
```

---

### Task 8: Editor de e-mail com prévia ao vivo

**Files:**
- Create: `src/features/marketing/EditorDeEmail.tsx`
- Test: `src/features/marketing/EditorDeEmail.test.tsx`
- Modify: `src/features/marketing/CampaignCanvasEditor.tsx` (props `campaignId?`, `locationIds?`; botão "Editar e-mail" no Inspetor)
- Modify: `src/routes/manager/marketing-campaign.tsx` (passar `campaignId={id}` e `locationIds={locationIds}`)

**Interfaces:**
- Consumes: `EmailDoNo`, `useEmailPreview`, `useEmailModels`, `useSaveEmailModel`, `useUploadMarketingImage` (Task 7); `TIPOS_DE_BLOCO`, `novoBloco`, `moverBloco`, `removerBloco`, `atualizarBloco`, `validarBlocos`, `hostsDaTela` (Task 2).
- Produces: `EditorDeEmail({ value, onChange, campaignId?, locationIds?, aoSalvarComoModelo? }: { value: EmailDoNo; onChange: (v: EmailDoNo) => void; campaignId?: string; locationIds?: string[]; aoSalvarComoModelo?: boolean })`.

- [ ] **Step 1: copy pela skill `revisar-texto`**

Microcopy funcional do editor: "Assunto", "Pré-texto", "Aparece ao lado do assunto na caixa de entrada.", "Começar de um modelo", "Adicionar bloco", "Subir", "Descer", "Remover", "Computador", "Celular", "Salvar como modelo", "Fotos do estacionamento", "Enviar imagem (JPG ou PNG, até 2 MB)", "Descrição da imagem", "A prévia usa os dados de um cliente deste estacionamento.". Passar pela skill antes de gravar.

- [ ] **Step 2: teste que falha (`EditorDeEmail.test.tsx`)**

```tsx
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { EditorDeEmail } from "./EditorDeEmail";
import { comQueryClient } from "@/test/render";

describe("EditorDeEmail", () => {
  it("adiciona um bloco e mostra o problema dele antes de salvar", () => {
    const onChange = vi.fn();
    render(comQueryClient(<EditorDeEmail value={{ subject: "Oi", preheader: null, blocks: [] }} onChange={onChange} />));
    fireEvent.click(screen.getByRole("button", { name: "Botão" }));
    expect(onChange).toHaveBeenCalledWith({
      subject: "Oi", preheader: null, blocks: [{ type: "botao", rotulo: "", link: "https://movepark.co", estilo: "cheio" }],
    });
  });
  it("lista os problemas dos blocos", () => {
    render(comQueryClient(<EditorDeEmail value={{ subject: "Oi", preheader: null, blocks: [{ type: "texto", texto: "" }] }} onChange={() => {}} />));
    expect(screen.getByText("Bloco 1 (texto): está vazio.")).toBeTruthy();
  });
});
```
(Se o projeto não tiver `comQueryClient`, use o `QueryClientProvider` como nos outros testes de componente de `src/features/marketing-assistant/partes/Partes.test.tsx`.)

- [ ] **Step 3: rodar e ver falhar**

Run: `source ~/.nvm/nvm.sh && nvm use 22 && npx vitest run src/features/marketing/EditorDeEmail.test.tsx`
Expected: FAIL.

- [ ] **Step 4: implementar `EditorDeEmail.tsx`**

Estrutura (componentes shadcn já usados no projeto: `Input`, `Textarea`, `Label`, `Button`, `Select`):
- Estado local nenhum além do `useDeferredValue` da entrada da prévia: `const adiado = useDebounced(value, 500)` (implementar `useDebounced` no próprio arquivo com `useEffect` + `setTimeout`).
- Coluna esquerda (`flex flex-col gap-3`): assunto, pré-texto com ajuda, `Select` "Começar de um modelo" (ao escolher, `onChange({ subject: m.subject, preheader: m.preheader, blocks: m.blocks })` depois de `confirm("Trocar o e-mail atual pelo modelo?")` se já houver blocos), lista de blocos (cada um num cartão com o rótulo do tipo, os campos do tipo e os botões Subir, Descer, Remover), a fileira "Adicionar bloco" com um botão por item de `TIPOS_DE_BLOCO`, a lista de problemas de `validarBlocos(value.blocks, hostsDaTela())` em âmbar, e "Salvar como modelo" quando `aoSalvarComoModelo` (pede o nome com `prompt` e chama `useSaveEmailModel`).
- Campos por tipo: título e texto com `Textarea` (texto com a ajuda "**negrito**, *itálico*, [rótulo](https://...)"); botão com rótulo, link e `Select` de estilo; imagem com a grade das `fotos` da prévia (clicar preenche `url`), o upload (`<input type="file" accept="image/jpeg,image/png">` + `useUploadMarketingImage`) e a descrição; cupom com código e descrição; estacionamento e divisor sem campo.
- Coluna direita: alternância Computador/Celular (largura do iframe 640 ou 375), `iframe sandbox="" srcDoc={previa.data?.html}` com altura 720, e a linha "A prévia usa os dados de um cliente deste estacionamento." quando houver `campaignId`.
- Layout: `grid gap-4 desktop:grid-cols-[minmax(320px,420px)_1fr]`.

- [ ] **Step 5: ligar no fluxo**

Em `CampaignCanvasEditor.tsx`, aceitar `campaignId?: string; locationIds?: string[]` nas `Props` e repassar ao `Inspetor`. No Inspetor, no lugar do `Textarea` do corpo, mostrar o resumo (n blocos, ou "E-mail no formato antigo") e o botão "Editar e-mail", que abre um `Dialog` com `className="max-w-[1200px]"` e o `EditorDeEmail` com `value={{ subject, preheader, blocks }}` (nó antigo abre com `blocks: [{ type: "texto", texto: textoDoHtmlAntigo }]`, onde `textoDoHtmlAntigo` tira as tags com `body.replace(/<[^>]+>/g, "\n").replace(/\n{2,}/g, "\n\n").trim()`), `onChange={(v) => set({ subject: v.subject, preheader: v.preheader, blocks: v.blocks, body: undefined })}`. Em `marketing-campaign.tsx`, passar `campaignId={id}` e `locationIds={locationIds}` nos dois usos do editor.

- [ ] **Step 6: rodar e conferir no navegador**

Run: `source ~/.nvm/nvm.sh && nvm use 22 && npx vitest run src/features/marketing && bun run typecheck && bun run lint`
Expected: PASS. Depois, `preview_start` com `vite-dev`, abrir uma campanha, editar o e-mail e conferir a prévia; screenshot.

- [ ] **Step 7: commit**

```bash
git add src/features/marketing/EditorDeEmail.tsx src/features/marketing/EditorDeEmail.test.tsx src/features/marketing/CampaignCanvasEditor.tsx src/routes/manager/marketing-campaign.tsx
git commit -m "feat(marketing): editor de e-mail em blocos com prévia ao vivo na campanha"
```

---

### Task 9: Página Modelos

**Files:**
- Create: `src/routes/manager/marketing-modelos.tsx`
- Modify: `src/routes.tsx` (rota `marketing/modelos`), `src/components/shared/nav-items.ts` (item "Modelos de e-mail", ícone `EnvelopeSimple`, depois de "Campanhas")
- Test: testes de menu existentes (`Sidebar.test.tsx`, `Sidebar.logic.test.ts`) atualizados; cenário Windup novo ou entrada em `SEM_COBERTURA` do contrato de rotas

**Interfaces:**
- Consumes: `useEmailModels`, `useSaveEmailModel`, `useDeleteEmailModel`, `EditorDeEmail`.

- [ ] **Step 1: página**

Página fina: `PageHeader` "Modelos de e-mail" com descrição "Comece uma campanha de um modelo e adapte. Editar um modelo não muda campanha que já usa." e botão "Novo modelo"; tabela com nome, descrição, atualizado em e ações Editar, Duplicar (salva cópia com " (cópia)"), Apagar (`confirm`); `Dialog` largo com nome, descrição e `EditorDeEmail` (sem `campaignId`), botão Salvar. Copy pela skill `revisar-texto`.

- [ ] **Step 2: rota e menu**

`{ path: "marketing/modelos", element: <ManagerMarketingModelos /> }` ao lado de `marketing/campanhas`; item no `nav-items.ts`. Rodar `npx vitest run src/components/shared` e ajustar as listas esperadas dos testes de menu.

- [ ] **Step 3: cobertura de rota**

Tentar o cenário Windup com o planejador (`CLAUDE_CONFIG_DIR=/Users/kallef/.claude-fera`, servidor `windup-dev`). Sem planejador disponível, registrar a rota em `SEM_COBERTURA` com data e motivo, como foi feito com as rotas do assistente.

- [ ] **Step 4: rodar e commitar**

Run: `source ~/.nvm/nvm.sh && nvm use 22 && bun run typecheck && bun run lint && bun run test`
Expected: PASS.
```bash
git add src/routes/manager/marketing-modelos.tsx src/routes.tsx src/components/shared/nav-items.ts src/components/shared/*.test.ts*
git commit -m "feat(marketing): página de modelos de e-mail na Automação"
```

---

### Task 10: Prévia e modelo no chat do assistente

**Files:**
- Modify: `src/features/marketing-assistant/conversa.logic.ts` (grupos e rótulos)
- Modify: `src/features/marketing-assistant/partes/VisualDaTool.tsx` (nada novo: `marketing_preview_email` usa o grupo `mensagem`, que já desenha `{ channel, subject, body }`)
- Test: `src/features/marketing-assistant/conversa.logic.test.ts`

- [ ] **Step 1: teste que falha**

```ts
it("prévia de e-mail desenha como mensagem e modelo salvo como gravação com link", () => {
  expect(grupoDaTool("marketing_preview_email")).toBe("mensagem");
  expect(grupoDaTool("marketing_save_email_model")).toBe("gravacao");
  expect(linkDaGravacao("marketing_save_email_model", {}, { model_id: "m-1" })).toEqual({ href: "/manager/marketing/modelos", rotulo: "Abrir os modelos" });
});
```

- [ ] **Step 2: implementar**

Em `GRUPOS`: `marketing_preview_email: "mensagem"`, `marketing_save_email_model: "gravacao"`. Em `ROTULOS`: `marketing_list_email_models: ["Lendo os modelos de e-mail…", "Leu os modelos de e-mail", "Não conseguiu ler os modelos de e-mail"]`, `marketing_preview_email: ["Montando a prévia do e-mail…", "Montou a prévia do e-mail", "Não conseguiu montar a prévia do e-mail"]`, `marketing_save_email_model: ["Salvando o modelo…", "Salvou o modelo", "Não conseguiu salvar o modelo"]`. Em `linkDaGravacao`, o caso do modelo.

- [ ] **Step 3: rodar e commitar**

Run: `source ~/.nvm/nvm.sh && nvm use 22 && npx vitest run src/features/marketing-assistant`
```bash
git add src/features/marketing-assistant
git commit -m "feat(marketing): prévia do e-mail e modelo salvo aparecem no chat do assistente"
```

---

### Task 11: Agente (beast-bots)

**Files (beast-bots, branch `feat/marketing-email-blocos`):**
- Modify: `src/mastra/tenants/movepark-marketing/persona.ts`
- Modify: `evals/marketing-mcp-falso.ts`, `evals/marketing.ts`

- [ ] **Step 1: persona**

Trocar a linha do fluxo de campanha para: email com `data.subject`, `data.preheader` e `data.blocks` (formato de `marketing_preview_email`), nunca `data.body` nem HTML. Acrescentar em "Texto de campanha": "Monte o e-mail em blocos: card do estacionamento no começo, um título curto, um texto, um botão para a ficha da unidade. Antes de salvar a campanha, mostre a prévia com marketing_preview_email. Para começar, olhe os modelos (marketing_list_email_models)."

- [ ] **Step 2: MCP falso**

Acrescentar as três tools com respostas: `marketing_list_email_models: { modelos: [{ id: "m-1", name: "Abandono", subject: "{{nome}}, sua vaga ficou para trás", blocks: [{ type: "estacionamento" }] }] }`, `marketing_preview_email: { channel: "email", subject: "Fabio, sua vaga ficou para trás", body: "<!doctype html><html>...</html>", problemas: [] }`, `marketing_save_email_model: { model_id: "m-2" }`; e `blocks`/`preheader` no schema do nó de e-mail de `marketing_save_campaign` (descrição do canvas).

- [ ] **Step 3: eval**

```ts
  {
    nome: 'e-mail: monta em blocos e mostra a prévia antes de salvar',
    fala: 'Monta a campanha de abandono da Pare Seguro com um e-mail bonito. Pode salvar.',
    regras: [
      (_, tools) => (antesDe(tools, 'marketing_preview_email', 'marketing_save_campaign') ? undefined : 'não mostrou a prévia antes de salvar'),
      (_, __, vistos) => {
        const salvo = vistos.find((v) => v.tool === 'marketing_save_campaign');
        const nos = ((argsDe(salvo ?? { tool: '', args: {} }).canvas as { nodes?: Array<{ type: string; data?: Record<string, unknown> }> })?.nodes ?? []);
        const email = nos.find((n) => n.type === 'email');
        if (!email) return 'não salvou nó de e-mail';
        if (!Array.isArray(email.data?.blocks)) return 'salvou e-mail sem blocos';
        return JSON.stringify(email.data).includes('<') ? 'escreveu HTML no e-mail' : undefined;
      },
      FECHA,
    ],
  },
```
(O canvas chega como objeto ou texto JSON: se `typeof canvas === 'string'`, faça `JSON.parse` antes.)

- [ ] **Step 4: rodar, commitar e abrir PR**

Run: `bun run test` e `GOOGLE_GENERATIVE_AI_API_KEY=... EVAL_REPETICOES=2 bun run eval:marketing` (chave lida de `movepark-hub/beast-bots/.env`, sem imprimir).
Expected: casos novos passam 2 de 2; antigos sem regressão (comparar com a `main` por `EVAL_CASO` quando oscilar).
```bash
git add src/mastra/tenants/movepark-marketing/persona.ts evals
git commit -m "feat(movepark-marketing): agente monta e-mail em blocos e mostra a prévia antes de salvar"
git push -u origin feat/marketing-email-blocos
gh pr create --title "Agente de marketing: e-mail em blocos com prévia" --body "..."
```
Merge só com ok do Kallef.

---

### Task 12: Campanhas de abandono no formato novo e fechamento

**Files:**
- Modify: `docs/specs/email-de-campanha-em-blocos.md` (status implementado, o que ficou de fora), `docs/specs/marketing-automation.md` (§ 12), memória do projeto.

- [ ] **Step 1: blocos das duas campanhas**

Pelo MCP (`marketing_save_campaign`), trocar o nó `n2` das campanhas `4c6b199b-57fc-4836-a1c4-395dccb06d42` (Pare Seguro) e `dbe7703f-5988-40b1-b878-acab1bfd53df` (Abbapark) por:
```json
{ "subject": "{{nome}}, sua vaga ficou para trás", "preheader": "A reserva expirou antes do pagamento. Ainda dá tempo.",
  "blocks": [
    { "type": "estacionamento" },
    { "type": "titulo", "texto": "Sua vaga ainda está aqui" },
    { "type": "texto", "texto": "Oi {{nome}}, você começou a reservar, mas a reserva expirou antes do pagamento. Em poucos minutos você garante a vaga de novo, pelo mesmo caminho." },
    { "type": "botao", "rotulo": "Garantir minha vaga", "link": "<ficha da unidade>" },
    { "type": "texto", "texto": "Se já resolveu de outro jeito, pode ignorar este e-mail." }
  ] }
```
com a copy revisada pela skill `revisar-texto` e o link da ficha de cada uma (`/estacionamentos/aeroporto-guarulhos/pare-seguro` e `/estacionamentos/aeroporto-curitiba/abbapark`).

- [ ] **Step 2: teste de mesa e envio de teste**

`marketing_simulate_campaign` nas duas (sem bloqueio) e `marketing_send_test` da Pare Seguro para `kallef@orbitaldev.com.br`. Conferir a entrega na `email_event`.

- [ ] **Step 3: verificação completa**

Run: `source ~/.nvm/nvm.sh && nvm use 22 && bun run typecheck && bun run lint && bun run test` e a suíte Deno do marketing.
Expected: tudo verde. Conferir a tela em produção (Arc, aba própria) depois do deploy do front.

- [ ] **Step 4: docs e memória**

Spec com status "fase 1 implementada em <data>", `marketing-automation.md` § 12 com a troca do e-mail das campanhas, memória do projeto atualizada. Commit e push na `main`.
