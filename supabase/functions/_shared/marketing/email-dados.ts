// O que o e-mail de campanha precisa do banco: o parceiro do topo, o card de cada unidade, as fotos
// que têm versão de e-mail e a validade dos cupons. Separado do montador (email-blocos.ts) para ele
// continuar puro. Spec: docs/specs/email-de-campanha-em-blocos.md § 3.3 e § 4.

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

/**
 * Parceiro, unidades e fotos das unidades da campanha. O logo segue os e-mails de reserva (unidade
 * antes da empresa). A foto do card é a versão JPG de e-mail (`emailPhotoUrl`), conferida por HEAD:
 * AVIF e WebP do site não abrem no Outlook, e foto sem versão de e-mail fica de fora.
 */
export async function contextoDaCampanha(
  admin: Db,
  locationIds: string[] | null,
  opts: { site?: string; fetcher?: typeof fetch } = {},
): Promise<ContextoDoEmail> {
  if (!locationIds || locationIds.length === 0) return { ...CONTEXTO_VAZIO, unidades: [], fotos: [] };
  const site = (opts.site ?? siteUrl()).replace(/\/+$/, "");
  const fetcher = opts.fetcher ?? fetch;
  const { data, error } = await admin
    .from("location")
    .select(`id, name, public_slug, photos, destination:destination(name, public_slug), ${LOCATION_BRAND_SELECT}`)
    .in("id", locationIds)
    .is("deleted_at", null);
  // Sem a unidade o e-mail ainda sai (topo da Movepark, sem card); o erro fica no log da Edge.
  if (error) console.warn("[marketing] leitura das unidades do e-mail falhou:", error.message);
  const linhas = ((data ?? []) as Array<Record<string, unknown>>).slice();
  if (linhas.length === 0) return { ...CONTEXTO_VAZIO, unidades: [], fotos: [] };
  const ordem = (id: unknown) => locationIds.indexOf(String(id));
  linhas.sort((a, b) => ordem(a.id) - ordem(b.id));

  const fotos: string[] = [];
  const unidades: Unidade[] = [];
  for (const l of linhas) {
    const dest = (l.destination ?? {}) as { name?: string | null; public_slug?: string | null };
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
      url: dest.public_slug && l.public_slug ? `${site}/estacionamentos/${dest.public_slug}/${l.public_slug}` : site,
    });
  }
  return { parceiro: partnerFrom(locationBrand(linhas[0])), unidades, fotos };
}

/**
 * O doc da pessoa com o que vem da campanha: a marca do parceiro, a primeira unidade e a página
 * dela. Alimenta as marcações {{estacionamento}}, {{unidade}} e {{link_estacionamento}}.
 */
export function docDaCampanha(doc: Record<string, unknown>, ctx: ContextoDoEmail): Record<string, unknown> {
  const u = ctx.unidades[0];
  return {
    ...doc,
    campaign_brand: ctx.parceiro?.name ?? "",
    campaign_unit: u?.nome ?? "",
    campaign_unit_url: u?.url ?? "",
  };
}

/** Códigos de cupom usados nos blocos do fluxo, em maiúsculas e sem repetir. */
export function codigosDeCupom(canvas: Canvas): string[] {
  const out: string[] = [];
  for (const n of canvas?.nodes ?? []) {
    if (n.type !== "email" || !Array.isArray(n.data?.blocks)) continue;
    for (const b of n.data.blocks as Bloco[]) {
      if (b.type === "cupom" && String(b.codigo ?? "").trim()) out.push(String(b.codigo).trim().toUpperCase());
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
      .map((c) => String(c.code).toUpperCase()),
  );
  return codigos.filter((c) => !validos.has(c.toUpperCase()));
}

/** O e-mail de um nó do fluxo, pronto para enviar ou mostrar. */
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
