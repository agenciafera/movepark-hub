// E-mail via SMTP (AWS SES SMTP) + templates do onboarding de parceiros.
// Conectividade confirmada: portas 587/465/2587 abrem da Edge; a 25 é bloqueada.
// Usamos 465 (TLS implícito) por padrão, mais robusto que STARTTLS.
// Credenciais (Edge Function Secrets, sensíveis):
//   SES_SMTP_HOST: ex email-smtp.sa-east-1.amazonaws.com
//   SES_SMTP_PORT: 465 (TLS) recomendado; 587/2587 (STARTTLS) também funcionam
//   SES_SMTP_USER / SES_SMTP_PASS: credenciais SMTP do SES
//   PUBLIC_SITE_URL: base de URLs nos links dos e-mails
//   SES_CONFIGURATION_SET: configuration set do SES (ex.: movepark-eventos). Com ele, o envio leva o
//     header X-SES-CONFIGURATION-SET e o SES publica devolução, reclamação e entrega no SNS, que cai
//     na Edge ses-events (tabela email_event). Sem ele, nenhum header: um nome que não existe no SES
//     faria o envio falhar. Ver docs/specs/email-eventos-ses.md.
// Remetente/caixa interna vêm do banco (app_setting, editável no Manager).

// nodemailer no lugar do denomailer desde 19/11/2026: o denomailer 1.6 partia o assunto acentuado
// e deixava espaço sobrando no "boundary=" das partes, e o Outlook clássico mostrava o corpo em
// branco (Pare Seguro). A nodemailer gera o MIME que o Outlook espera.
import nodemailer from "https://esm.sh/nodemailer@6.9.16";
import { Buffer } from "node:buffer";
import {
  formatBRDateTime,
  formatBRL,
  mapsSearchUrl,
  type ParkingLogo,
  type VoucherBooking,
} from "./voucher/fields.ts";
import { siteUrl } from "./site.ts";
import { markdownRestritoToHtml, temAviso } from "./markdown-restrito.ts";

// @ts-expect-error - Deno env
const env = (k: string) => Deno.env.get(k);

// Paleta da marca (espelha src/index.css / DESIGN.md). Tese do design: o violeta
// (primary) só aparece em elemento acionável (CTA); o vermelho é accent (o "park"
// do logo); navy é o ink/header. Não trocar violeta por vermelho nos botões.
export const BRAND = {
  violet: "#5D5FEF", // primary / CTA
  violetActive: "#4041A3", // hero (fundo do topo)
  violetSoft: "#C5C4F6",
  red: "#DA455E", // accent da marca (logo)
  redDark: "#AE374B",
  cyan: "#A6DBDF", // terceira cor da régua de marca
  navy: "#29263F", // ink / header / rodapé legal
  body: "#424242", // texto de corpo
  muted: "#6A6A6A",
  footMuted: "#818FAF", // texto sobre o rodapé navy
  surface: "#F7F7F8",
  hairline: "#E0E0E0",
  pageBg: "#EDEDEF", // fundo da página (fora do card)
};

/**
 * Reexportado de `./site.ts`, que é a fonte única do host.
 *
 * Antes daqui saía um fallback próprio, `http://localhost:5173`, e ele era pior do que
 * parece: sem `PUBLIC_SITE_URL` no projeto, TODO e-mail transacional sairia com link para o
 * localhost do servidor, morto para quem recebe. Um host errado o cliente reporta; um
 * localhost ninguém consegue nem abrir. Em dev, exporte `PUBLIC_SITE_URL=http://localhost:5173`.
 */
export { siteUrl };

// deno-lint-ignore no-explicit-any
export async function getEmailConfig(admin: any): Promise<{ from: string | null; inbox: string | null }> {
  const { data } = await admin
    .from("app_setting")
    .select("key, value")
    .in("key", ["partner_email_from", "partner_leads_inbox"]);
  // deno-lint-ignore no-explicit-any
  const map: Record<string, string> = Object.fromEntries((data ?? []).map((r: any) => [r.key, r.value]));
  return {
    from: (map.partner_email_from || "").trim() || null,
    inbox: (map.partner_leads_inbox || "").trim() || null,
  };
}

/** Anexo binário (ex.: o PDF do voucher). A nodemailer codifica em base64 na hora de enviar. */
export interface EmailAttachment {
  filename: string;
  contentType: string;
  content: Uint8Array;
}

/** Monta o anexo de um PDF já gerado. */
export function pdfAttachment(filename: string, content: Uint8Array): EmailAttachment {
  return { filename, contentType: "application/pdf", content };
}

interface SendArgs {
  from: string;
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
  /** Cabeçalhos extras (o List-Unsubscribe das campanhas). Somam com o do configuration set. */
  headers?: Record<string, string>;
}

const TEXTO_ALTERNATIVO = "Este e-mail requer um cliente compatível com HTML.";

/**
 * Opções da nodemailer para um envio. O corpo vai em base64 (`textEncoding`): o alfabeto não tem
 * ".", então nenhuma linha começa com ponto e link longo chega íntegro (regressão do magic link de
 * 10/07/2026, quando o ponto do domínio era comido no dot-stuffing).
 */
function mailOptions({ from, to, subject, html, replyTo, attachments, headers }: SendArgs) {
  const configSet = (env("SES_CONFIGURATION_SET") ?? "").trim();
  const cabecalhos = { ...(headers ?? {}), ...(configSet ? { "X-SES-CONFIGURATION-SET": configSet } : {}) };
  return {
    ...(Object.keys(cabecalhos).length > 0 ? { headers: cabecalhos } : {}),
    from,
    to,
    replyTo,
    subject,
    text: TEXTO_ALTERNATIVO,
    html,
    textEncoding: "base64" as const,
    attachments: (attachments ?? []).map((a) => ({
      filename: a.filename,
      contentType: a.contentType,
      content: Buffer.from(a.content),
    })),
  };
}

/** Monta o e-mail cru (RFC 5322, CRLF) sem enviar. Existe para o teste conferir o formato. */
export async function composeRawEmail(args: SendArgs): Promise<string> {
  const t = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: "windows" });
  const info = await t.sendMail(mailOptions(args));
  return (info.message as Buffer).toString("utf-8");
}

/**
 * O id que a SES devolve na resposta do SMTP ("250 Ok <id>"). É o mesmo `mail.messageId` do aviso
 * de entrega, então liga o `email_event` à mensagem de campanha (marketing-resultado-da-campanha.md § 6).
 */
export function idDaSes(resposta: string | undefined | null): string | undefined {
  const m = /^250\s+Ok\s+(\S+)/i.exec(String(resposta ?? "").trim());
  return m ? m[1] : undefined;
}

/** Envia um e-mail via SMTP. Nunca lança; retorna {ok} e, no envio de um destinatário, o id da SES. */
export async function sendEmail(args: SendArgs): Promise<{ ok: boolean; error?: string; providerId?: string }> {
  // Um envio por destinatário: um endereço que falha não derruba os outros, e quem chama conta
  // os entregues um a um (resumo diário do parceiro).
  const destinos = (Array.isArray(args.to) ? args.to : [args.to]).map((d) => d.trim()).filter(Boolean);
  if (destinos.length > 1) {
    let erro: string | undefined;
    for (const d of destinos) {
      const r = await sendEmail({ ...args, to: d });
      if (!r.ok && !erro) erro = r.error;
    }
    return erro ? { ok: false, error: erro } : { ok: true };
  }
  const hostname = env("SES_SMTP_HOST");
  const port = Number(env("SES_SMTP_PORT") ?? "465");
  const username = env("SES_SMTP_USER");
  const password = env("SES_SMTP_PASS");
  if (!hostname || !username || !password || !args.from || destinos.length === 0) {
    console.warn("[smtp] credenciais/remetente ausentes; e-mail não enviado:", args.subject);
    return { ok: false, error: "SMTP não configurado" };
  }

  const transport = nodemailer.createTransport({
    host: hostname,
    port,
    secure: port === 465 || port === 2465, // 465 = TLS implícito; 587/2587 = STARTTLS
    auth: { user: username, pass: password },
  });
  try {
    const info = await transport.sendMail(mailOptions({ ...args, to: destinos[0] }));
    const providerId = idDaSes((info as { response?: string } | undefined)?.response);
    return providerId ? { ok: true, providerId } : { ok: true };
  } catch (e) {
    console.error("[smtp] erro:", e);
    return { ok: false, error: String(e) };
  } finally {
    transport.close();
  }
}

/**
 * Envio para PARCEIRO, com a guarda de silêncio do E0.14.
 *
 * Empresa com `hub_relationship = 'silent'` não sabe que existe no Hub, e um único e-mail
 * automático derruba a estratégia inteira de forma irreversível. Por isso o filtro fica aqui,
 * na origem do envio, e não dentro de cada template: template novo nasce coberto.
 *
 * Falha fechada de propósito: se não der para ler a empresa, não manda. Deixar de enviar um
 * convite é recuperável; avisar o parceiro errado não é.
 *
 * Todo e-mail cujo destinatário é o parceiro (convite, aprovação, recusa, KYC, repasse) passa
 * por aqui. `sendEmail` cru continua valendo para cliente final e para caixa interna.
 */
export async function sendPartnerEmail(
  // deno-lint-ignore no-explicit-any
  admin: any,
  args: SendArgs & { companyId: string },
): Promise<{ ok: boolean; error?: string; silenced?: boolean }> {
  const { companyId, ...mail } = args;

  const { data, error } = await admin
    .from("company")
    .select("hub_relationship")
    .eq("id", companyId)
    .maybeSingle();

  if (error || !data) {
    console.error("[silence] não foi possível ler a empresa; e-mail não enviado:", error);
    return { ok: false, error: "Empresa não encontrada para a guarda de silêncio" };
  }
  if (data.hub_relationship === "silent") {
    console.warn("[silence] empresa silenciosa; e-mail bloqueado na origem:", mail.subject);
    return { ok: false, silenced: true, error: "Empresa silenciosa (hub_relationship = silent)" };
  }

  return sendEmail(mail);
}

// ───────────────────────────────────────── templates ─────────────────────────────────────────

export const FONT = "'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

// Links institucionais do rodapé (rotas reais do site).
export function helpUrl(): string {
  return `${siteUrl()}/contato`;
}
export function privacyUrl(): string {
  return `${siteUrl()}/privacidade`;
}
function termsUrl(): string {
  return `${siteUrl()}/termos`;
}

// Identificação no rodapé: só a razão social. O endereço da Movepark saiu em 23/11/2026, porque o
// cliente o confundia com o do estacionamento (docs/specs/logo-do-estacionamento.md).
export const LEGAL_NAME = "Movepark Tecnologia Ltda.";

/** Estacionamento parceiro no topo do e-mail (ver `shell`). */
export interface Partner {
  name: string;
  /** Logo para fundo claro (colorido). O topo do e-mail é branco. */
  logo: string | null;
}

/** Parceiro de um e-mail de reserva, a partir dos dados da reserva. Sem empresa, sem parceiro. */
export function partnerFrom(
  b: { company_name?: string | null; parking_logo?: ParkingLogo | null },
): Partner | null {
  const name = String(b.company_name ?? "").trim();
  if (!name) return null;
  return { name, logo: b.parking_logo?.light ?? null };
}

/**
 * Casco do e-mail. Layout table-based (robusto em Gmail/Apple/Outlook), CSS inline.
 *
 * Minimalista desde 23/11/2026: o cliente confundia a Movepark com o estacionamento (caso Pare
 * Seguro e Movepark Estacionamento, os dois em Guarulhos). Sem a faixa violeta, sem a régua de
 * cores e sem a banda de ajuda. E-mail de reserva (`partner`) abre com o logo do estacionamento e
 * leva a Movepark para o rodapé; os demais abrem com o wordmark de 16px da Movepark. O rodapé é uma linha de links, o aviso de mensagem automática e a razão
 * social, **sem endereço**: o único endereço do e-mail de reserva é o de onde a pessoa vai
 * estacionar. Ver docs/specs/logo-do-estacionamento.md.
 *
 * Logos e ícones são PNG hospedados (SVG não renderiza no Gmail), servidos pelo site em
 * `${siteUrl()}/brand/...`. `preheader` controla o texto de preview na caixa de entrada.
 */
function shell(
  title: string,
  bodyHtml: string,
  opts?: {
    preheader?: string;
    /**
     * Estacionamento parceiro do e-mail. Presente, o topo é dele (logo colorido, ou o nome em
     * texto quando não há logo) e o wordmark da Movepark desce para o rodapé. Regra do Diego,
     * 23/11/2026: e-mail que envolve estacionamento parceiro leva a Movepark sempre no rodapé.
     */
    partner?: Partner | null;
  },
): string {
  const wordmark = `${siteUrl()}/brand/logo-movepark-email.png`;
  const partner = opts?.partner ?? null;
  const header = partner
    ? partner.logo
      ? `<img src="${escapeHtml(partner.logo)}" height="44" alt="${escapeHtml(partner.name)}" style="display:block;border:0;outline:none;height:44px;width:auto;max-width:240px;">`
      : `<p style="margin:0;font-family:${FONT};font-size:18px;line-height:1.3;font-weight:700;color:${BRAND.navy};">${escapeHtml(partner.name)}</p>`
    : `<img src="${wordmark}" width="108" height="16" alt="Movepark" style="display:block;border:0;outline:none;height:16px;width:auto;">`;
  const footerBrand = partner
    ? `<img src="${wordmark}" width="95" height="14" alt="Movepark" style="display:block;border:0;outline:none;height:14px;width:auto;margin:0 0 12px;">`
    : "";
  const pre = (opts?.preheader ?? title).replace(/\s+/g, " ").trim();
  const footLink = (href: string, label: string) =>
    `<a href="${href}" class="mp-foot-link" style="color:${BRAND.muted};text-decoration:underline;">${label}</a>`;

  const html = `<!doctype html>
<html lang="pt-BR" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<title>${title}</title>
<!--[if mso]><style>*{font-family:Arial,sans-serif!important;}</style><![endif]-->
<style>
  a{color:${BRAND.violetActive};}
  .mp-help-link{color:${BRAND.violetActive}!important;text-decoration:underline;}
  .mp-foot-link{color:${BRAND.muted}!important;}
  @media only screen and (max-width:480px){
    .mp-pad{padding-left:24px!important;padding-right:24px!important;}
    .mp-col{display:block!important;width:100%!important;padding:0 0 12px!important;}
  }
</style>
</head>
<body style="margin:0;padding:0;width:100%;background:${BRAND.pageBg};-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;">
<span style="display:none!important;visibility:hidden;opacity:0;color:transparent;height:0;width:0;overflow:hidden;mso-hide:all;">${pre}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.pageBg};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:12px;">

<tr><td class="mp-pad" style="padding:28px 40px 0;font-family:${FONT};">
${header}
</td></tr>

<tr><td class="mp-pad" style="padding:28px 40px 0;font-family:${FONT};">
<h1 style="margin:0;font-family:${FONT};font-size:26px;line-height:1.25;font-weight:600;letter-spacing:-0.4px;color:${BRAND.navy};">${title}</h1>
</td></tr>

<tr><td class="mp-pad" style="padding:24px 40px 40px;font-family:${FONT};font-size:16px;line-height:1.65;color:${BRAND.body};">
${bodyHtml}
</td></tr>

<tr><td class="mp-pad" style="padding:24px 40px 32px;border-top:1px solid ${BRAND.hairline};font-family:${FONT};font-size:12px;line-height:1.7;color:${BRAND.muted};">
${footerBrand}
<p style="margin:0 0 6px;">${footLink(helpUrl(), "Central de Ajuda")} &nbsp;&middot;&nbsp; ${footLink(privacyUrl(), "Privacidade")} &nbsp;&middot;&nbsp; ${footLink(termsUrl(), "Termos de Uso")}</p>
<p style="margin:0 0 6px;">Mensagem automática. Para falar com a gente, use a Central de Ajuda.</p>
<p style="margin:0;">&copy; 2026 ${LEGAL_NAME}</p>
</td></tr>

</table>
</td></tr>
</table>
</body>
</html>`;
  // Remove newline + indentação estrutural do template. O denomailer codifica o e-mail
  // em quoted-printable; a indentação entre as tags virava um "=20" (espaço codificado)
  // que aparecia solto no corpo. Removemos só o whitespace que contém quebra de linha;
  // espaços inline entre tags (ex: dentro do rodapé) são preservados.
  return html.replace(/\n\s*/g, "").trim();
}

export function button(href: string, label: string): string {
  // Inline-block <a>: centraliza via text-align do <p> e é válido dentro de <p>. Render
  // ótimo em Gmail/Apple; no Outlook aparece como retângulo violeta com o texto (aceitável).
  return `<a href="${href}" style="display:inline-block;background:${BRAND.violet};color:#ffffff;text-decoration:none;font-family:${FONT};font-size:16px;font-weight:600;line-height:1;padding:15px 30px;border-radius:8px;">${label}</a>`;
}

/**
 * Prova de vida (KYC) do recebedor. Leva ao painel de propósito, sem o link do gateway dentro:
 * esse link vale 20 minutos e chegaria morto em quase todo e-mail aberto fora da hora.
 */
export function tplKycLinkIssued(contactName: string): { subject: string; html: string } {
  return {
    subject: "Prova de vida pendente no seu cadastro",
    html: shell("Falta a prova de vida", `
      <p style="margin:0 0 14px">Olá, ${escapeHtml(firstName(contactName))}. Para liberar seus repasses, falta a verificação de identidade do responsável pela conta.</p>
      <p style="margin:0 0 14px">É rápido: entre no painel, aponte a câmera do celular e siga as instruções.</p>
      <p style="margin:0 0 22px;text-align:center">${button(`${siteUrl()}/operator`, "Fazer a verificação")}</p>
      <p style="margin:0;font-size:14px;color:${BRAND.muted}">O link da verificação vale 20 minutos. Se o seu expirar, você gera outro no painel com um clique.</p>`),
  };
}

export function tplLeadReceived(contactName: string): { subject: string; html: string } {
  return {
    subject: "Recebemos o cadastro do seu estacionamento",
    html: shell("Cadastro recebido. Agora é com a gente.", `
      <p style="margin:0 0 14px">Olá, ${escapeHtml(firstName(contactName))}. Seu cadastro chegou certinho aqui.</p>
      <p style="margin:0 0 14px">Nossa equipe já vai analisar as informações e te chama no WhatsApp em até <strong>2 dias úteis</strong> para validar tudo e liberar a próxima etapa.</p>
      <p style="margin:0">Enquanto isso, você não precisa fazer nada. A gente cuida do próximo passo.</p>`),
  };
}

export function tplLeadAlert(lead: {
  companyName: string; contactName: string; contactEmail: string; contactPhone: string;
  city?: string | null; state?: string | null; estimatedSpots?: number | null; utmSource?: string | null;
}): { subject: string; html: string } {
  return {
    subject: `Novo lead de parceiro: ${lead.companyName}`,
    html: shell("Novo lead de parceiro", `
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        ${row("Empresa", lead.companyName)}
        ${row("Responsável", lead.contactName)}
        ${row("E-mail", lead.contactEmail)}
        ${row("Telefone", lead.contactPhone)}
        ${row("Cidade/UF", [lead.city, lead.state].filter(Boolean).join(" / ") || "não informado")}
        ${row("Vagas (est.)", lead.estimatedSpots != null ? String(lead.estimatedSpots) : "não informado")}
        ${row("Canal", lead.utmSource ?? "não informado")}
      </table>
      <p style="margin-top:16px">${button(`${siteUrl()}/manager/partners`, "Abrir no Manager")}</p>`),
  };
}

/**
 * Lead de interesse na Go2Park (produto irmão de rastreio de vans de transfer).
 * Vai para a caixa da Go2Park (app_setting go2park_leads_inbox). O replyTo do envio
 * aponta para o contato do estacionamento, então a Go2Park responde direto.
 */
export function tplGo2ParkInterest(lead: {
  companyName: string; contactName: string; contactEmail: string; contactPhone: string;
  city?: string | null; state?: string | null; estimatedSpots?: number | null;
}): { subject: string; html: string } {
  return {
    subject: `Interesse na Go2Park: ${lead.companyName}`,
    html: shell("Um estacionamento quer conhecer a Go2Park", `
      <p style="margin:0 0 16px">Este estacionamento demonstrou interesse na Go2Park pelo onboarding da Movepark. Vale entrar em contato para apresentar o rastreio de vans em tempo real.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        ${row("Estacionamento", lead.companyName)}
        ${row("Responsável", lead.contactName)}
        ${row("E-mail", lead.contactEmail)}
        ${row("Telefone", lead.contactPhone)}
        ${row("Cidade/UF", [lead.city, lead.state].filter(Boolean).join(" / ") || "não informado")}
        ${row("Vagas (est.)", lead.estimatedSpots != null ? String(lead.estimatedSpots) : "não informado")}
      </table>`),
  };
}

export function tplApprovalInvite(contactName: string, actionLink: string): { subject: string; html: string } {
  return {
    subject: "Seu cadastro foi aprovado. Continue de onde parou.",
    html: shell("Cadastro aprovado", `
      <p>Olá, ${escapeHtml(firstName(contactName))}!</p>
      <p>Boa notícia: aprovamos seu estacionamento na Movepark. Agora é só concluir a configuração (localização, tipos de vaga e preços) para publicar e começar a receber reservas.</p>
      <p>${button(actionLink, "Continuar meu cadastro")}</p>
      <p style="color:${BRAND.muted};font-size:13px">Se o botão não funcionar, copie e cole este link no navegador:<br>${actionLink}</p>`),
  };
}

/**
 * Chamado de atendimento aberto pelo cliente na reserva (25/09/2026). Vai para a caixa da equipe
 * (`app_setting.support_inbox`) com replyTo no cliente, para responder direto quando o WhatsApp
 * não saiu. Ver docs/specs/chamado-de-atendimento.md.
 */
export function tplSupportTicketTeam(t: {
  ticketCode: string; kindLabel: string; message: string; bookingCode: string;
  customerName: string; phone: string | null; email: string | null; unitName: string; whatsappSent: boolean;
}): { subject: string; html: string } {
  const canal = t.whatsappSent
    ? "Conversa aberta no WhatsApp (Manager › Conversas), já marcada como chamado: o agente está mudo."
    : "Sem WhatsApp: o cliente recebeu a confirmação por e-mail. Responda a este e-mail para falar com ele.";
  return {
    subject: `Chamado ${t.ticketCode}: ${t.kindLabel} na reserva ${t.bookingCode}`,
    html: shell(`Chamado ${t.ticketCode}`, `
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        ${row("Motivo", t.kindLabel)}
        ${row("Reserva", t.bookingCode)}
        ${row("Unidade", t.unitName || "não informada")}
        ${row("Cliente", t.customerName || "não informado")}
        ${row("Telefone", t.phone ?? "não informado")}
        ${row("E-mail", t.email ?? "não informado")}
      </table>
      <p style="margin-top:16px;white-space:pre-wrap;background:${BRAND.surface};padding:12px;border-radius:8px">${escapeHtml(t.message)}</p>
      <p style="color:${BRAND.muted};font-size:13px">${escapeHtml(canal)}</p>
      <p style="margin-top:16px">${button(`${siteUrl()}/manager/bookings/${t.bookingCode}`, "Abrir a reserva")} ${button(`${siteUrl()}/manager/conversas`, "Abrir Conversas")}</p>`),
  };
}

/**
 * Cobrança em dobro (19/10/2026, depois da MP-07DAE9): a reserva ficou com mais de um pagamento
 * aprovado. Vai para a caixa da equipe (`app_setting.support_inbox`); quem devolve a cópia é gente,
 * no painel da Pagar.me. O estorno da cópia não cancela a reserva (regra em _shared/refund.ts).
 */
export function tplDuplicatePaymentTeam(d: {
  bookingCode: string;
  charges: { chargeId: string | null; method: string; amount: number; paidAt: string | null }[];
}): { subject: string; html: string } {
  const linhas = d.charges
    .map((c) =>
      row(
        escapeHtml(c.chargeId ?? "sem id"),
        `${c.method === "card" ? "cartão" : c.method === "pix" ? "PIX" : c.method}, ${formatBRL(c.amount)}` +
          (c.paidAt ? `, pago em ${formatBRDateTime(c.paidAt)}` : ""),
      ),
    )
    .join("");
  return {
    subject: `Cobrança em dobro na reserva ${d.bookingCode}`,
    html: shell(`Cobrança em dobro na ${escapeHtml(d.bookingCode)}`, `
      <p>A reserva tem ${d.charges.length} pagamentos aprovados. Devolva a cópia no painel da Pagar.me e avise o cliente.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">${linhas}</table>
      <p style="color:${BRAND.muted};font-size:13px">A reserva continua confirmada pelo pagamento que ficar: o estorno da cópia não a cancela.</p>
      <p style="margin-top:16px">${button(`${siteUrl()}/manager/bookings/${d.bookingCode}`, "Abrir a reserva")}</p>`),
  };
}

/**
 * Cobrança paga no gateway sem pagamento no Hub (26/11/2026, depois da MP-F00991): o cliente pagou
 * e não tem reserva. Até então o webhook descartava o aviso e ninguém ficava sabendo.
 */
export function tplOrphanChargeTeam(d: {
  bookingCode: string | null;
  chargeId: string | null;
  orderId: string | null;
  method: string | null;
  amount: number | null;
  eventType: string;
}): { subject: string; html: string } {
  const meio = d.method === "credit_card" ? "cartão" : d.method === "pix" ? "PIX" : (d.method ?? "meio desconhecido");
  const reserva = d.bookingCode ? escapeHtml(d.bookingCode) : "sem reserva no metadata";
  return {
    subject: `Pagamento sem reserva${d.bookingCode ? ` (${d.bookingCode})` : ""}`,
    html: shell("Pagamento sem reserva no Hub", `
      <p>A Pagar.me avisou que esta cobrança foi paga, e o Hub não tem pagamento ligado a ela. O cliente pode ter sido cobrado sem receber a reserva.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        ${row("Reserva", reserva)}
        ${row("Cobrança", escapeHtml(d.chargeId ?? "sem id"))}
        ${row("Pedido", escapeHtml(d.orderId ?? "sem id"))}
        ${row("Valor", `${meio}${d.amount != null ? `, ${formatBRL(d.amount)}` : ""}`)}
        ${row("Aviso", escapeHtml(d.eventType))}
      </table>
      <p>Confira a cobrança no painel da Pagar.me. Se a reserva ainda tem vaga, reative e ligue o pagamento a ela; se não, devolva o valor e avise o cliente.</p>
      ${d.bookingCode ? `<p style="margin-top:16px">${button(`${siteUrl()}/manager/bookings/${d.bookingCode}`, "Abrir a reserva")}</p>` : ""}`),
  };
}

/** Confirmação ao cliente quando o WhatsApp não saiu (sem telefone ou envio falhou). */
export function tplSupportTicketCustomer(firstName: string, bookingCode: string, ticketCode: string, bookingUrl: string): { subject: string; html: string } {
  return {
    subject: `Recebemos seu chamado ${ticketCode}`,
    html: shell("Recebemos seu chamado", `
      <p>Oi, ${escapeHtml(firstName)}.</p>
      <p>Seu pedido de atendimento sobre a reserva <strong>${escapeHtml(bookingCode)}</strong> foi registrado com o código <strong>${escapeHtml(ticketCode)}</strong>.</p>
      <p>Uma pessoa da Movepark responde em horário comercial, de segunda a sexta, das 9h às 18h. Se quiser acrescentar algo, é só responder a este e-mail.</p>
      <p>${button(bookingUrl, "Ver minha reserva")}</p>`),
  };
}

export function tplTeamInvite(
  companyName: string,
  roleLabel: string,
  actionLink: string,
): { subject: string; html: string } {
  return {
    subject: `Você foi convidado para a equipe de ${companyName} na Movepark`,
    html: shell("Convite para a equipe", `
      <p>Olá!</p>
      <p>Você foi convidado para acessar o painel de <strong>${escapeHtml(companyName)}</strong> na Movepark, com o papel de <strong>${escapeHtml(roleLabel)}</strong>.</p>
      <p>Clique no botão abaixo para definir seu acesso e entrar.</p>
      <p>${button(actionLink, "Aceitar convite")}</p>
      <p style="color:${BRAND.muted};font-size:13px">Se o botão não funcionar, copie e cole este link no navegador:<br>${actionLink}</p>`),
  };
}

/**
 * Convite de vendedor da prospecção B2B (11/12/2026). Quem manda é um hub_admin pela tela
 * Vendedores; o link entra logado e o login leva direto a /manager/vendas. Ver
 * docs/specs/prospeccao-b2b.md.
 */
export function tplProspectSellerInvite(
  inviterName: string | null,
  actionLink: string,
): { subject: string; html: string } {
  const quem = inviterName?.trim() ? escapeHtml(firstName(inviterName)) : "A equipe da Movepark";
  return {
    subject: "Seu acesso à prospecção da Movepark",
    html: shell("Acesso à prospecção", `
      <p>Olá!</p>
      <p>${quem} liberou seu acesso à prospecção de estacionamentos da Movepark. Lá você vê os leads num quadro por etapa, registra cada conversa e marca lembretes para não perder o retorno.</p>
      <p>${button(actionLink, "Entrar na prospecção")}</p>
      <p style="color:${BRAND.muted};font-size:13px">O link vale uma vez só. Nas próximas vezes, entre em ${escapeHtml(siteUrl())}/login com este e-mail: um código chega aqui para você.</p>
      <p style="color:${BRAND.muted};font-size:13px">Se o botão não funcionar, copie e cole este endereço no navegador:<br>${actionLink}</p>`),
  };
}

export function tplAccessLink(actionLink: string): { subject: string; html: string } {
  return {
    subject: "Seu link de acesso à Movepark",
    html: shell("Seu acesso", `
      <p>Olá!</p>
      <p>A equipe da Movepark gerou um link para você entrar na sua conta, sem precisar de senha.</p>
      <p>${button(actionLink, "Entrar na Movepark")}</p>
      <p style="color:${BRAND.muted};font-size:13px">O link vale uma vez só. Se o botão não funcionar, copie e cole este endereço no navegador:<br>${actionLink}</p>
      <p style="color:${BRAND.muted};font-size:13px">Não pediu isso? Pode ignorar este e-mail.</p>`),
  };
}

export function tplRejection(contactName: string, reason?: string | null): { subject: string; html: string } {
  return {
    subject: "Sobre seu cadastro na Movepark",
    html: shell("Sobre seu cadastro", `
      <p>Olá, ${escapeHtml(firstName(contactName))}.</p>
      <p>Agradecemos o interesse em fazer parte da Movepark. Após análise, não seguiremos com o cadastro neste momento.</p>
      ${reason ? `<p style="color:${BRAND.muted}"><strong>Observação:</strong> ${escapeHtml(reason)}</p>` : ""}
      <p>Você pode se cadastrar novamente no futuro. Ficamos à disposição.</p>`),
  };
}

export function tplWentLive(contactName: string): { subject: string; html: string } {
  return {
    subject: "Seu estacionamento está no ar",
    html: shell("Tudo pronto. Você está no ar.", `
      <p>Olá, ${escapeHtml(firstName(contactName))}!</p>
      <p>Seu estacionamento já aparece na busca da Movepark e está pronto para receber reservas.</p>
      <p>${button(`${siteUrl()}/operator`, "Acessar meu painel")}</p>`),
  };
}

/** Data civil de Brasília (dd/mm/aaaa) para e-mail. */
function brDate(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));
}

function cents(v: number): string {
  return formatBRL(v / 100);
}

export interface WithdrawalMail {
  contactName: string;
  companyName: string;
  /** O que vai cair na conta (já sem a taxa). */
  amountCents: number;
  feeCents: number;
  /** Previsão de crédito (ISO), quando houver. */
  expectedAt: string | null;
  /** Quando caiu (ISO), no e-mail de confirmação. */
  paidAt?: string | null;
  /** Motivo do banco, no e-mail de falha. */
  failureReason?: string | null;
  /** Conta de destino, só os últimos dígitos. */
  accountTail?: string | null;
  /** Repasse automático mensal (E0.3.13): sem taxa para o parceiro. */
  automatic?: boolean;
}

/** Saque pedido: em processamento, com a previsão de queda (E0.3.10). */
export function tplWithdrawalRequested(w: WithdrawalMail): { subject: string; html: string } {
  const previsao = w.expectedAt ? `A previsão da Pagar.me é cair até <strong>${brDate(w.expectedAt)}</strong>.` : "Assim que o banco confirmar, você recebe outro e-mail.";
  const taxa = w.automatic
    ? `Sem taxa para você: a taxa de saque de ${cents(w.feeCents)} é por conta da Movepark.`
    : `A taxa de saque foi de ${cents(w.feeCents)}, descontada do valor pedido.`;
  return {
    subject: w.automatic
      ? `Seu repasse mensal de ${cents(w.amountCents)} está a caminho`
      : `Saque de ${cents(w.amountCents)} a caminho da sua conta`,
    html: shell(w.automatic ? "Seu repasse mensal está a caminho" : "Seu saque está a caminho", `
      <p style="margin:0 0 14px">Olá, ${escapeHtml(firstName(w.contactName))}. ${w.automatic ? "O repasse automático" : "O saque"} de <strong>${escapeHtml(w.companyName)}</strong> saiu do saldo e está em processamento no banco.</p>
      <p style="margin:0 0 14px"><strong>${cents(w.amountCents)}</strong> vão cair na conta${w.accountTail ? ` final ${escapeHtml(w.accountTail)}` : ""}. ${taxa}</p>
      <p style="margin:0 0 22px">${previsao}</p>
      <p style="margin:0 0 22px;text-align:center">${button(`${siteUrl()}/operator/finance`, "Ver meus saques")}</p>
      <p style="margin:0;font-size:14px;color:${BRAND.muted}">Saque pedido até as 15h em dia útil cai no mesmo dia; depois disso, no próximo dia útil.</p>`),
  };
}

/** A Pagar.me enviou a TED (status transferred, com comprovante). O crédito é do banco de destino. */
export function tplWithdrawalPaid(w: WithdrawalMail): { subject: string; html: string } {
  return {
    subject: w.automatic
      ? `Repasse mensal de ${cents(w.amountCents)} enviado ao seu banco`
      : `Transferência de ${cents(w.amountCents)} enviada ao seu banco`,
    html: shell("Transferência enviada", `
      <p style="margin:0 0 14px">Olá, ${escapeHtml(firstName(w.contactName))}. A Pagar.me enviou a TED de <strong>${cents(w.amountCents)}</strong> de <strong>${escapeHtml(w.companyName)}</strong> para a conta${w.accountTail ? ` final ${escapeHtml(w.accountTail)}` : ""}${w.paidAt ? ` em ${brDate(w.paidAt)}` : ""}. Em dia útil, o crédito costuma aparecer no seu banco em minutos.</p>
      <p style="margin:0 0 22px">${w.automatic ? "Taxa de saque por conta da Movepark." : `Taxa de saque: ${cents(w.feeCents)}.`} O extrato completo está no seu painel.</p>
      <p style="margin:0;text-align:center">${button(`${siteUrl()}/operator/finance`, "Ver o extrato")}</p>`),
  };
}

/** O banco recusou ou o saque foi cancelado. O dinheiro volta ao saldo do recebedor. */
export function tplWithdrawalFailed(w: WithdrawalMail): { subject: string; html: string } {
  return {
    subject: `Seu saque de ${cents(w.amountCents)} não foi concluído`,
    html: shell("O saque não foi concluído", `
      <p style="margin:0 0 14px">Olá, ${escapeHtml(firstName(w.contactName))}. ${w.automatic ? "O repasse automático" : "O saque"} de <strong>${cents(w.amountCents)}</strong> de <strong>${escapeHtml(w.companyName)}</strong> não chegou à conta.</p>
      <p style="margin:0 0 14px">${w.failureReason ? `Motivo informado pelo banco: <strong>${escapeHtml(w.failureReason)}</strong>.` : "O banco não informou o motivo."} O valor volta ao seu saldo e você pode pedir de novo pelo painel.</p>
      <p style="margin:0 0 22px;text-align:center">${button(`${siteUrl()}/operator/finance`, "Ver meus saques")}</p>
      <p style="margin:0;font-size:14px;color:${BRAND.muted}">Se os dados bancários mudaram, atualize o cadastro antes de tentar de novo.</p>`),
  };
}

export interface DebtMail {
  contactName: string;
  companyName: string;
  bookingCode: string;
  /** O que esta cobrança acrescentou à dívida (líquido da taxa que o parceiro pagou). */
  debtCents: number;
  /** Dívida total da empresa depois desta. */
  totalDebtCents: number;
  reason: string | null;
  /** Estorno avulso pelo Manager (19/10/2026): devolveu um pagamento e a reserva continuou. */
  bookingKept?: boolean;
}

/**
 * Estorno pago pela Movepark: o recebedor do parceiro não cobria, o cliente foi reembolsado pelo
 * master e a parte do parceiro vira abatimento nas próximas vendas. Nada a fazer da parte dele.
 */
export function tplPartnerDebtCreated(d: DebtMail): { subject: string; html: string } {
  return {
    subject: d.bookingKept
      ? `Estorno na reserva ${d.bookingCode}: ${cents(d.debtCents)} serão abatidos das próximas vendas`
      : `Reserva ${d.bookingCode} cancelada: ${cents(d.debtCents)} serão abatidos das próximas vendas`,
    html: shell("Um estorno vai ser abatido", `
      <p style="margin:0 0 14px">Olá, ${escapeHtml(firstName(d.contactName))}. ${
        d.bookingKept
          ? `A Movepark devolveu ao cliente um pagamento da reserva <strong>${escapeHtml(d.bookingCode)}</strong> de <strong>${escapeHtml(d.companyName)}</strong>${d.reason ? ` (${escapeHtml(d.reason)})` : ""}. A reserva continua de pé.`
          : `A reserva <strong>${escapeHtml(d.bookingCode)}</strong> de <strong>${escapeHtml(d.companyName)}</strong> foi cancelada${d.reason ? ` (${escapeHtml(d.reason)})` : ""} e a Movepark devolveu o valor ao cliente.`
      }</p>
      <p style="margin:0 0 14px">Como a sua parte dessa venda já tinha saído do saldo, <strong>${cents(d.debtCents)}</strong> ficam como abatimento: as próximas vendas cobrem esse valor antes de liberar saque. Você não precisa fazer nada.</p>
      <p style="margin:0 0 22px">Total a abater hoje: <strong>${cents(d.totalDebtCents)}</strong>.</p>
      <p style="margin:0 0 22px;text-align:center">${button(`${siteUrl()}/operator/finance`, "Ver o extrato")}</p>
      <p style="margin:0;font-size:14px;color:${BRAND.muted}">O abatimento é líquido da taxa de processamento: você devolve só o que recebeu.</p>`),
  };
}

/** Uma reserva no resumo diário do parceiro (vem de `public.partner_daily_digest`). */
export interface DigestItem {
  code: string;
  check_in_at: string;
  check_out_at: string;
  timezone: string | null;
  location_name: string | null;
  cliente: string | null;
  placa: string | null;
  veiculo: string | null;
  vaga: string | null;
  passageiros: number | null;
  pcd: boolean | null;
  protecao_voo: boolean | null;
  voo: string | null;
  adicionais: string[] | null;
}

function quandoLocal(iso: string, tz: string | null, comDia: boolean): string {
  // Fuso inválido na unidade não pode derrubar o resumo: cai para Brasília.
  let fuso = tz || "America/Sao_Paulo";
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: fuso });
  } catch {
    fuso = "America/Sao_Paulo";
  }
  const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  if (!comDia) return hora;
  const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: fuso, day: "2-digit", month: "2-digit" }).format(new Date(iso));
  return `${dia} às ${hora}`;
}

function contagem(n: number, um: string, varios: string): string {
  return `${n} ${n === 1 ? um : varios}`;
}

function juntaComE(partes: string[]): string {
  return partes.length <= 1 ? partes.join("") : `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}`;
}

/** Placa, veículo e vaga numa linha; detalhes de atendimento em outra. */
function linhasDaReserva(i: DigestItem, mostrarUnidade: boolean): { carro: string; detalhes: string } {
  const carro = [i.placa ?? "placa não informada", i.veiculo, i.vaga, mostrarUnidade ? i.location_name : null]
    .filter(Boolean)
    .join(" · ");
  const detalhes = [
    i.passageiros ? contagem(i.passageiros, "passageiro", "passageiros") : null,
    i.pcd ? "PCD" : null,
    i.voo ? `voo ${i.voo}` : null,
    i.protecao_voo ? "Superflex com proteção de voo" : null,
    i.adicionais && i.adicionais.length > 0 ? `adicionais: ${i.adicionais.join(", ")}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return { carro, detalhes };
}

function blocoDaReserva(titulo: string, i: DigestItem, rodape: string, mostrarUnidade: boolean): string {
  const { carro, detalhes } = linhasDaReserva(i, mostrarUnidade);
  return `<div style="padding:12px 0;border-bottom:1px solid ${BRAND.hairline}">
      <p style="margin:0;font-weight:600">${escapeHtml(titulo)}</p>
      <p style="margin:2px 0 0">${escapeHtml(carro)}</p>
      ${detalhes ? `<p style="margin:2px 0 0;color:${BRAND.muted};font-size:14px">${escapeHtml(detalhes)}</p>` : ""}
      <p style="margin:2px 0 0;color:${BRAND.muted};font-size:14px">${escapeHtml(rodape)}</p>
    </div>`;
}

function secao(titulo: string, blocos: string[]): string {
  if (blocos.length === 0) return "";
  return `<h2 style="margin:24px 0 4px;font-size:16px">${escapeHtml(titulo)}</h2>${blocos.join("")}`;
}

/**
 * Resumo diário do parceiro (20/10/2026): quem entra e quem sai hoje e as reservas novas desde o
 * resumo anterior, todas vendidas pela Movepark. Sai às 6h de Brasília, só nos dias com movimento,
 * para a equipe com `bookings:read`. Ver docs/specs/resumo-diario-parceiro.md.
 */
export function tplPartnerDailyDigest(d: {
  companyName: string;
  dayIso: string;
  entradas: DigestItem[];
  saidas: DigestItem[];
  novas: DigestItem[];
}): { subject: string; html: string } {
  const todas = [...d.entradas, ...d.saidas, ...d.novas];
  const unidades = new Set(todas.map((i) => i.location_name ?? ""));
  const mostrarUnidade = unidades.size > 1;
  const nome = (i: DigestItem) => i.cliente ?? "Cliente";

  const partes = [
    d.entradas.length ? contagem(d.entradas.length, "entrada", "entradas") : null,
    d.saidas.length ? contagem(d.saidas.length, "saída", "saídas") : null,
    d.novas.length ? contagem(d.novas.length, "reserva nova", "reservas novas") : null,
  ].filter((p): p is string => Boolean(p));

  const dia = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "UTC", weekday: "long", day: "numeric", month: "long",
  }).format(new Date(`${d.dayIso}T12:00:00Z`));

  const entradas = d.entradas.map((i) =>
    blocoDaReserva(`${quandoLocal(i.check_in_at, i.timezone, false)} · ${nome(i)}`, i,
      `Sai em ${quandoLocal(i.check_out_at, i.timezone, true)} · ${i.code}`, mostrarUnidade));
  const saidas = d.saidas.map((i) =>
    blocoDaReserva(`${quandoLocal(i.check_out_at, i.timezone, false)} · ${nome(i)}`, i,
      `Entrou em ${quandoLocal(i.check_in_at, i.timezone, true)} · ${i.code}`, mostrarUnidade));
  const novas = d.novas.map((i) =>
    blocoDaReserva(`${nome(i)} · entra ${quandoLocal(i.check_in_at, i.timezone, true)}`, i,
      `Sai em ${quandoLocal(i.check_out_at, i.timezone, true)} · ${i.code}`, mostrarUnidade));

  // Assunto fixo e curto, sem acento na parte fixa: as contagens ficam na prévia (preheader). O
  // assunto com "2 saídas e 8 reservas novas" foi o que sumiu da caixa da Pare Seguro (19/11/2026).
  const subject = `Movimento de hoje: ${d.companyName}`;
  return {
    subject,
    html: shell("Movimento de hoje", `
      <p style="margin:0 0 4px">Bom dia, equipe ${escapeHtml(d.companyName)}. Estas são as reservas feitas pela Movepark que movimentam o pátio hoje, ${escapeHtml(dia)}.</p>
      ${secao(`Entram hoje (${d.entradas.length})`, entradas)}
      ${secao(`Saem hoje (${d.saidas.length})`, saidas)}
      ${secao(`Reservas novas (${d.novas.length})`, novas)}
      <p style="margin:24px 0 0">Na chegada, o cliente mostra o voucher com o código da reserva. A reserva completa fica no painel.</p>
      <p style="margin:16px 0 0;text-align:center">${button(`${siteUrl()}/operator/bookings`, "Abrir as reservas")}</p>
      <p style="margin:24px 0 0;color:${BRAND.muted};font-size:13px">Você recebe este resumo porque faz parte da equipe ${escapeHtml(d.companyName)} na Movepark. Ele só chega nos dias com movimento.</p>`,
      { preheader: escapeHtml(juntaComE(partes)) }),
  };
}

/** Números comparáveis de um dia (`team_digest_numbers`). Dinheiro em centavos. */
export interface TeamDigestNumbers {
  hub_reservas: number;
  hub_receita_cents: number;
  hub_comissao_cents: number;
  hub_cartao: number;
  hub_pix: number;
  wl_reservas: number;
  wl_receita_cents: number;
  clientes_novos: number;
  cancelamentos: number;
  estornos_cents: number;
}

/** O resumo inteiro (`team_daily_digest`). */
export interface TeamDigest {
  day: string;
  atual: TeamDigestNumbers;
  semana_passada: TeamDigestNumbers;
  canais: { canal: string; reservas: number; receita_cents: number }[];
  compradores: { primeira: number; recompra: number };
  repasses: { empresa: string; valor_cents: number; origem: string | null; status: string }[];
  divida_cents: number;
  hoje: { entradas: number; saidas: number };
  chamados: { novos: number; abertos: number };
  avaliacoes: { n: number; media: number | null; baixas: { unidade: string; nota: number; comentario: string | null }[] };
  alertas: {
    leads_parceiro: { empresa: string | null; cidade: string | null }[];
    integracao_falhas: number;
    cartao_recusado: number;
    publicacao_ok: boolean;
    publicacao_motivo: string | null;
    /** E-mail que o SES aceitou e o destino devolveu ou reclamou (email_event, 19/11/2026). */
    emails_problema?: { destinatario: string; tipo: string; bounce_type: string | null; assunto: string | null; n: number }[];
  };
}

/** Variação contra o mesmo dia da semana anterior, para o rodapé de cada número. Puro, para teste. */
export function teamDigestDelta(atual: number, antes: number, dinheiro = false): string {
  const fmt = (v: number) => (dinheiro ? cents(v) : String(v));
  if (antes === 0 && atual === 0) return "igual à semana passada";
  if (antes === 0) return `semana passada: ${fmt(0)}`;
  const pct = Math.round(((atual - antes) / antes) * 100);
  const sinal = pct > 0 ? "+" : "";
  return `${sinal}${pct}% contra ${fmt(antes)} na semana passada`;
}

/**
 * Uma linha do alerta de e-mail que não chegou (devolução, reclamação ou recusa do SES). Puro, para
 * teste. Devolução temporária (caixa cheia) é dita como tal, porque pede ação diferente.
 */
export function teamDigestEmailAlert(e: { destinatario: string; tipo: string; bounce_type: string | null; assunto: string | null; n: number }): string {
  const vezes = e.n > 1 ? ` (${e.n} vezes)` : "";
  const assunto = e.assunto ? `, último assunto "${e.assunto}"` : "";
  if (e.tipo === "complaint") return `${e.destinatario} marcou e-mail nosso como spam${vezes}${assunto}.`;
  if (e.tipo === "reject") return `O SES recusou e-mail para ${e.destinatario}${vezes}${assunto}.`;
  const tipo = e.bounce_type === "Transient" ? "devolveu temporariamente" : "devolveu";
  return `E-mail para ${e.destinatario} ${tipo}${vezes}${assunto}.`;
}

const CANAL_ROTULO: Record<string, string> = { hub: "Movepark", direto: "Sem canal" };

/**
 * Resumo diário da equipe Movepark (10/11/2026): o dia anterior inteiro, às 7h de Brasília, para a
 * lista `app_setting.team_daily_digest_recipients`. Ver docs/specs/resumo-diario-equipe.md.
 */
export function tplTeamDailyDigest(d: TeamDigest): { subject: string; html: string } {
  const a = d.atual;
  const b = d.semana_passada;
  const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" })
    .format(new Date(`${d.day}T12:00:00Z`));
  const diaCurto = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short", day: "2-digit", month: "2-digit" })
    .format(new Date(`${d.day}T12:00:00Z`)).replace(".", "");

  const muted = `color:${BRAND.muted};font-size:13px`;
  const linha = (rotulo: string, valor: string, nota?: string) =>
    `<tr><td style="padding:8px 0;border-bottom:1px solid ${BRAND.hairline}">${escapeHtml(rotulo)}${nota ? `<br><span style="${muted}">${escapeHtml(nota)}</span>` : ""}</td>` +
    `<td style="padding:8px 0;border-bottom:1px solid ${BRAND.hairline};text-align:right;font-weight:600;white-space:nowrap">${escapeHtml(valor)}</td></tr>`;
  const tabela = (linhas: string[]) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${linhas.join("")}</table>`;
  const titulo = (t: string) => `<h2 style="margin:28px 0 4px;font-size:16px">${escapeHtml(t)}</h2>`;
  const paragrafo = (t: string) => `<p style="margin:8px 0 0">${escapeHtml(t)}</p>`;

  const vendas = tabela([
    linha("Reservas no Hub", String(a.hub_reservas), teamDigestDelta(a.hub_reservas, b.hub_reservas)),
    linha("Vendido no Hub", cents(a.hub_receita_cents), teamDigestDelta(a.hub_receita_cents, b.hub_receita_cents, true)),
    linha("Comissão da Movepark", cents(a.hub_comissao_cents), teamDigestDelta(a.hub_comissao_cents, b.hub_comissao_cents, true)),
    linha("Cartão e PIX", `${a.hub_cartao} / ${a.hub_pix}`),
    linha("Reservas no white-label", String(a.wl_reservas), teamDigestDelta(a.wl_reservas, b.wl_reservas)),
    linha("Vendido no white-label", cents(a.wl_receita_cents), teamDigestDelta(a.wl_receita_cents, b.wl_receita_cents, true)),
  ]);

  const canais = d.canais.length
    ? tabela(d.canais.map((c) => linha(CANAL_ROTULO[c.canal] ?? c.canal, cents(c.receita_cents), contagem(c.reservas, "reserva", "reservas"))))
    : paragrafo("Nenhuma venda no Hub.");

  const clientes = tabela([
    linha("Cadastros novos", String(a.clientes_novos), teamDigestDelta(a.clientes_novos, b.clientes_novos)),
    linha("Compraram pela primeira vez", String(d.compradores.primeira)),
    linha("Voltaram a comprar", String(d.compradores.recompra)),
  ]);

  const repasses = d.repasses.length
    ? d.repasses.map((r) => linha(r.empresa, cents(r.valor_cents), `${r.origem === "automatic" ? "repasse automático" : "saque pedido pelo parceiro"} · ${r.status}`))
    : [];
  const dinheiro = tabela([
    ...repasses,
    ...(repasses.length ? [] : [linha("Repasses", "nenhum")]),
    linha("Cancelamentos", String(a.cancelamentos), teamDigestDelta(a.cancelamentos, b.cancelamentos)),
    linha("Estornado", cents(a.estornos_cents)),
    linha("Dívida de parceiros em aberto", cents(d.divida_cents)),
  ]);

  const hoje = tabela([
    linha("Entram pelo Hub", String(d.hoje.entradas)),
    linha("Saem pelo Hub", String(d.hoje.saidas)),
    linha("Chamados abertos", String(d.chamados.abertos), d.chamados.novos ? `${contagem(d.chamados.novos, "novo", "novos")} ontem` : undefined),
  ]);

  const av = d.avaliacoes;
  const avaliacoes = av.n === 0
    ? paragrafo("Nenhuma avaliação nova.")
    : tabela([
      linha("Avaliações novas", String(av.n), av.media != null ? `média ${String(av.media).replace(".", ",")}` : undefined),
      ...av.baixas.map((x) => linha(x.unidade, `nota ${x.nota}`, x.comentario ?? undefined)),
    ]);

  const al = d.alertas;
  const alertas: string[] = [];
  if (!al.publicacao_ok) alertas.push(`A publicação do site está parada${al.publicacao_motivo ? `: ${al.publicacao_motivo}` : "."}`);
  if (al.integracao_falhas) alertas.push(al.integracao_falhas === 1
    ? "1 entrega para integração de parceiro falhou."
    : `${al.integracao_falhas} entregas para integração de parceiro falharam.`);
  if (al.cartao_recusado) alertas.push(`${contagem(al.cartao_recusado, "cartão recusado", "cartões recusados")} no checkout.`);
  for (const e of al.emails_problema ?? []) alertas.push(teamDigestEmailAlert(e));
  for (const l of al.leads_parceiro) alertas.push(`Lead de parceiro: ${l.empresa ?? "sem nome"}${l.cidade ? `, ${l.cidade}` : ""}.`);
  const blocoAlertas = alertas.length
    ? `<ul style="margin:8px 0 0;padding-left:20px">${alertas.map((t) => `<li style="margin:4px 0">${escapeHtml(t)}</li>`).join("")}</ul>`
    : paragrafo("Nada pedindo atenção.");

  const subject = `Movepark ${diaCurto}: ${contagem(a.hub_reservas, "reserva", "reservas")} no Hub (${cents(a.hub_receita_cents)}) e ${a.wl_reservas} no white-label`;
  return {
    subject,
    html: shell("Resumo de ontem", `
      <p style="margin:0">Bom dia. Este é o resumo de ${escapeHtml(dia)}, de 0h às 24h de Brasília.</p>
      ${titulo("Vendas")}${vendas}
      ${titulo("Canais do Hub")}${canais}
      ${titulo("Clientes")}${clientes}
      ${titulo("Dinheiro")}${dinheiro}
      ${titulo("Hoje")}${hoje}
      ${titulo("Avaliações")}${avaliacoes}
      ${titulo("Atenção")}${blocoAlertas}
      <p style="margin:28px 0 0;text-align:center">${button(`${siteUrl()}/manager`, "Abrir o Manager")}</p>
      <p style="margin:24px 0 0;${muted}">Comparações com o mesmo dia da semana anterior. Comissão é a parte da Movepark no split, antes da taxa da Pagar.me. Para mudar quem recebe, edite team_daily_digest_recipients no app_setting.</p>`,
      { preheader: escapeHtml(`${cents(a.hub_comissao_cents)} de comissão, ${contagem(a.clientes_novos, "cadastro novo", "cadastros novos")}`) }),
  };
}

export function tplReviewRequest(
  contactName: string,
  locationName: string,
  reviewLink: string,
  brand?: { company_name?: string | null; parking_logo?: ParkingLogo | null },
): { subject: string; html: string } {
  // Estrelas clicáveis: cada uma é um deep link de 1 clique que já abre a
  // avaliação com aquela nota pré-selecionada (?rating=N), menos fricção.
  const sep = reviewLink.includes("?") ? "&" : "?";
  const stars = [1, 2, 3, 4, 5]
    .map(
      (n) =>
        `<a href="${reviewLink}${sep}rating=${n}" style="text-decoration:none;font-size:32px;color:${BRAND.navy};margin:0 3px" aria-label="${n} estrela${n > 1 ? "s" : ""}">★</a>`,
    )
    .join("");
  return {
    subject: `Como foi seu estacionamento em ${locationName}?`,
    html: shell("Como foi a sua visita?", `
      <p>Olá, ${escapeHtml(firstName(contactName))}!</p>
      <p>Você usou o <strong>${escapeHtml(locationName)}</strong> pela Movepark. Sua avaliação ajuda outros motoristas a escolher e leva menos de 1 minuto.</p>
      <p style="margin:8px 0 4px">Toque numa estrela para avaliar:</p>
      <div style="text-align:center;margin:4px 0 12px">${stars}</div>
      <p style="text-align:center">${button(reviewLink, "Avaliar meu estacionamento")}</p>
      <p style="color:${BRAND.muted};font-size:13px">Se as estrelas não funcionarem, copie e cole este link no navegador:<br>${reviewLink}</p>`,
      { partner: brand ? partnerFrom(brand) : null }),
  };
}

/** WhatsApp de suporte (o mesmo do rodapé), para a mensagem de confirmação. */
const SUPPORT_WHATSAPP = { href: "https://wa.me/5511994752952", label: "(11) 99475-2952" };

/** Linha de tabela com borda (resumo da reserva). `strong` destaca o Total. */
function bordRow(label: string, value: string, strong = false): string {
  const size = strong ? "15px" : "14px";
  const valColor = strong ? BRAND.navy : BRAND.body;
  const valWeight = strong ? "700" : "400";
  return `<tr>
    <td style="border:1px solid ${BRAND.hairline};padding:12px 16px;font-family:${FONT};font-size:${size};font-weight:600;color:${BRAND.navy};width:42%;">${escapeHtml(label)}</td>
    <td style="border:1px solid ${BRAND.hairline};padding:12px 16px;font-family:${FONT};font-size:${size};font-weight:${valWeight};color:${valColor};">${value}</td>
  </tr>`;
}

/** Item de checklist (check violeta + texto). Table-based para render no Gmail/Outlook. */
function checkItem(html: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px;"><tr>
    <td width="24" valign="top" style="font-family:${FONT};font-size:16px;font-weight:700;line-height:1.5;color:${BRAND.violet};">&#10003;</td>
    <td style="font-family:${FONT};font-size:15px;line-height:1.55;color:${BRAND.body};">${html}</td>
  </tr></table>`;
}

/** Dia e mês por extenso em pt-BR (ex.: "25 de fevereiro"), fuso de São Paulo. */
function formatBRDayMonth(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "long",
  }).format(new Date(iso));
}

/**
 * Bloco "onde você vai estacionar" do e-mail de reserva (23/11/2026,
 * docs/specs/logo-do-estacionamento.md). O logo do estacionamento abre o e-mail, no topo do
 * `shell`; o bloco vem depois da saudação. De cima para baixo:
 *   1. nome do estacionamento e da unidade;
 *   2. duas colunas: foto da fachada e miniatura do mapa, que abre o Google Maps. Sem foto, o
 *      mapa ocupa a linha; sem mapa (falta `GOOGLE_STATIC_MAPS_KEY`), um cartão com o endereço
 *      e o link faz o papel dele; sem nenhum dos dois, a linha some;
 *   3. endereço por extenso com "Como chegar".
 * No celular as colunas empilham (`.mp-col`).
 */
function parkingBlock(b: VoucherBooking): string {
  const name = `${b.company_name} · ${b.location_name}`;
  const address = String(b.location_address ?? "").trim();
  const maps = address ? mapsSearchUrl(address) : null;
  // O logo do estacionamento já abre o e-mail (topo do `shell`); aqui vai o nome da unidade.
  const head = `<p style="margin:0 0 14px;font-size:17px;line-height:1.35;font-weight:600;color:${BRAND.navy};">${escapeHtml(name)}</p>`;

  const photo = b.email_photo_url
    ? `<img src="${escapeHtml(b.email_photo_url)}" width="252" alt="Fachada do ${escapeHtml(b.company_name)}" style="display:block;border:0;outline:none;width:100%;max-width:252px;height:auto;border-radius:8px;">`
    : null;
  const mapImg = b.email_map_url && maps
    ? `<a href="${escapeHtml(maps)}" target="_blank" style="text-decoration:none;"><img src="${escapeHtml(b.email_map_url)}" width="252" alt="Mapa: ${escapeHtml(address)}" style="display:block;border:0;outline:none;width:100%;max-width:252px;height:auto;border-radius:8px;"></a>`
    : null;
  const mapCard = !mapImg && maps
    ? `<a href="${escapeHtml(maps)}" target="_blank" style="display:block;text-decoration:none;background:${BRAND.surface};border:1px solid ${BRAND.hairline};border-radius:8px;padding:20px;">
         <span style="display:block;font-family:${FONT};font-size:13px;font-weight:600;color:${BRAND.navy};margin:0 0 6px;">Ver no mapa</span>
         <span style="display:block;font-family:${FONT};font-size:13px;line-height:1.5;color:${BRAND.body};">${escapeHtml(address)}</span>
         <span style="display:block;font-family:${FONT};font-size:13px;font-weight:600;color:${BRAND.violetActive};margin:10px 0 0;">Abrir no Google Maps</span>
       </a>`
    : null;
  const right = mapImg ?? mapCard;

  let media = "";
  if (photo && right) {
    media = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 14px;"><tr>
      <td class="mp-col" width="50%" valign="top" style="padding:0 8px 0 0;">${photo}</td>
      <td class="mp-col" width="50%" valign="top" style="padding:0 0 0 8px;">${right}</td>
    </tr></table>`;
  } else if (photo || right) {
    media = `<div style="margin:0 0 14px;max-width:252px;">${photo ?? right}</div>`;
  }

  // Com o cartão de endereço o texto já está ali; repetir embaixo seria ruído.
  const addressLine = address && !mapCard
    ? `<p style="margin:0;font-size:14px;line-height:1.55;color:${BRAND.body};">${escapeHtml(address)}<br><a href="${escapeHtml(maps!)}" target="_blank" class="mp-help-link" style="font-size:14px;font-weight:600;">Como chegar</a></p>`
    : "";

  return `<div style="margin:0 0 28px;">${head}${media}${addressLine}</div>`;
}

/**
 * Bloco "Aviso do estacionamento" do e-mail de reserva (docs/specs/aviso-do-estacionamento.md):
 * política do parceiro que o cliente precisa saber antes de chegar (ex.: cobrança por mala
 * extra). Vem de `location.partner_notice_md`, em Markdown restrito convertido para HTML inline
 * com tudo escapado; HTML cru escrito no aviso sai como texto. Vazio = o bloco não existe, sem
 * título órfão.
 */
export function partnerNoticeBlock(b: Pick<VoucherBooking, "partner_notice_md">): string {
  if (!temAviso(b.partner_notice_md)) return "";
  const corpo = markdownRestritoToHtml(b.partner_notice_md, {
    paragrafo: `margin:0 0 8px;font-family:${FONT};font-size:14px;line-height:1.55;color:${BRAND.body};`,
    lista: `margin:0 0 8px;padding:0 0 0 20px;font-family:${FONT};font-size:14px;line-height:1.55;color:${BRAND.body};`,
    item: "margin:0 0 4px;",
    link: `color:${BRAND.violetActive};text-decoration:underline;`,
    negrito: `color:${BRAND.navy};`,
  });
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;"><tr>
    <td style="background:${BRAND.surface};border:1px solid ${BRAND.hairline};border-left:4px solid ${BRAND.violet};border-radius:8px;padding:16px 18px;">
      <p style="margin:0 0 8px;font-family:${FONT};font-size:13px;font-weight:700;letter-spacing:0.2px;color:${BRAND.navy};">Aviso do estacionamento</p>
      ${corpo}
    </td>
  </tr></table>`;
}

/**
 * Confirmação de reserva (cliente). Enviado quando o pagamento confirma a reserva.
 * Reaproveita a montagem de dados do voucher (`VoucherBooking`) e linka o cliente
 * para a própria reserva, onde o voucher fica disponível para download.
 */
export function tplBookingConfirmation(
  b: VoucherBooking,
  customerName: string | null,
  bookingUrl: string,
): { subject: string; html: string } {
  const fn = String(customerName ?? "").trim().split(/\s+/)[0];
  const greeting = fn ? `Tudo certo, ${escapeHtml(fn)}!` : "Tudo certo!";

  // Estacionamento, unidade e endereço estão no bloco de cima; o resumo fica com a reserva.
  const rows: [string, string][] = [
    ["Reserva", escapeHtml(`#${b.code}`)],
    ["Tipo de vaga", escapeHtml(b.parking_type_name ?? "Vaga")],
    ["Check-in", escapeHtml(formatBRDateTime(b.check_in_at))],
    ["Check-out", escapeHtml(formatBRDateTime(b.check_out_at))],
  ];
  if (b.vehicle) {
    const v = b.vehicle.model
      ? `${b.vehicle.license_plate} · ${b.vehicle.model}`
      : b.vehicle.license_plate;
    rows.push(["Veículo", escapeHtml(v)]);
  }
  const summary = rows.map(([l, v]) => bordRow(l, v)).join("") +
    bordRow("Total", formatBRL(b.total_amount, b.currency ?? "BRL"), true);

  return {
    subject: `Sua reserva ${b.code} está confirmada`,
    html: shell(
      "Sua reserva está confirmada",
      `
      <p style="margin:0 0 24px;">${greeting} Sua vaga está garantida. Confira onde você vai estacionar.</p>
      ${parkingBlock(b)}
      ${partnerNoticeBlock(b)}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 0 32px;">${summary}</table>
      ${checkItem(`O <strong style="color:${BRAND.navy};">${escapeHtml(b.company_name)}</strong> espera você em <strong style="color:${BRAND.navy};">${escapeHtml(formatBRDayMonth(b.check_in_at))}</strong>.`)}
      ${checkItem(`Precisa de ajuda? Fale com a gente no WhatsApp <a href="${SUPPORT_WHATSAPP.href}" class="mp-help-link">${SUPPORT_WHATSAPP.label}</a>.`)}
      ${checkItem(`O voucher vai em anexo neste e-mail e também fica na sua reserva, pronto para baixar quando quiser.`)}
      <p style="margin:28px 0 0;">${button(bookingUrl, "Ver minha reserva")}</p>`,
      { preheader: `Reserva ${b.code} confirmada no ${b.company_name}, ${b.location_name}`, partner: partnerFrom(b) },
    ),
  };
}

/** Dados mínimos que os avisos de reserva precisam (subconjunto do voucher). */
export interface BookingNoticeData {
  code: string;
  location_name: string;
  location_address?: string | null;
  check_in_at: string;
  check_out_at: string;
  vehicle?: { license_plate: string; model: string | null } | null;
  /** Estacionamento parceiro, para o topo do e-mail (`locationBrand` em voucher/fields.ts). */
  company_name?: string | null;
  parking_logo?: ParkingLogo | null;
}

function primeiroNome(name: string | null): string {
  return String(name ?? "").trim().split(/\s+/)[0];
}

/** Lembrete de entrada (24h antes): onde, quando, com que carro, e o voucher. */
export function tplBookingReminderCheckin(b: BookingNoticeData, customerName: string | null, bookingUrl: string): { subject: string; html: string } {
  const fn = primeiroNome(customerName);
  return {
    subject: `Amanhã é o dia: reserva ${b.code} no ${b.location_name}`,
    html: shell(
      "Sua vaga está esperando",
      `
      <p style="margin:0 0 24px;">${fn ? `${escapeHtml(fn)}, ` : ""}sua entrada no <strong style="color:${BRAND.navy};">${escapeHtml(b.location_name)}</strong> é em <strong style="color:${BRAND.navy};">${escapeHtml(formatBRDateTime(b.check_in_at))}</strong>.</p>
      ${b.location_address ? checkItem(`Endereço: ${escapeHtml(b.location_address)}.`) : ""}
      ${b.vehicle ? checkItem(`Veículo na reserva: <strong style="color:${BRAND.navy};">${escapeHtml(b.vehicle.license_plate)}</strong>. Mudou de carro? Troque na sua reserva antes de chegar.`) : ""}
      ${checkItem(`Na chegada, mostre o voucher. Ele está na sua reserva.`)}
      <p style="margin:28px 0 0;">${button(bookingUrl, "Ver minha reserva")}</p>`,
      { preheader: `Entrada em ${formatBRDateTime(b.check_in_at)} no ${b.location_name}`, partner: partnerFrom(b) },
    ),
  };
}

/** Lembrete de retirada (2h antes da saída): a hora combinada e o que fazer se atrasar. */
export function tplBookingReminderCheckout(b: BookingNoticeData, customerName: string | null, bookingUrl: string): { subject: string; html: string } {
  const fn = primeiroNome(customerName);
  return {
    subject: `Sua saída do ${b.location_name} é às ${formatBRDateTime(b.check_out_at).slice(-5)}`,
    html: shell(
      "Hora de buscar o carro",
      `
      <p style="margin:0 0 24px;">${fn ? `${escapeHtml(fn)}, ` : ""}a saída combinada da reserva <strong style="color:${BRAND.navy};">${escapeHtml(b.code)}</strong> no <strong style="color:${BRAND.navy};">${escapeHtml(b.location_name)}</strong> é em <strong style="color:${BRAND.navy};">${escapeHtml(formatBRDateTime(b.check_out_at))}</strong>.</p>
      ${checkItem(`Vai atrasar? Fale com o estacionamento pelo telefone que está na sua reserva.`)}
      ${checkItem(`Tarifa Superflex com voo atrasado: estenda a saída em até 24h pela reserva, sem custo.`)}
      <p style="margin:28px 0 0;">${button(bookingUrl, "Ver minha reserva")}</p>`,
      { preheader: `Saída em ${formatBRDateTime(b.check_out_at)}`, partner: partnerFrom(b) },
    ),
  };
}

/** O que aconteceu com o dinheiro na troca de datas de reserva paga (17/11/2026). */
export interface DatesChangedMoney {
  /** Diferença paga pelo cliente (centavos). */
  chargedCents?: number | null;
  /** Diferença devolvida ao cliente (centavos). */
  refundedCents?: number | null;
  /** O gateway recusou a devolução: a equipe devolve à mão. */
  refundManual?: boolean;
  method?: "pix" | "card" | null;
}

/** Linha do dinheiro no aviso de datas alteradas. Vazia quando não houve diferença. */
export function datesChangedMoneyLine(m: DatesChangedMoney | null | undefined): string {
  if (!m) return "";
  if (m.chargedCents && m.chargedCents > 0) {
    return `<p style="margin:0 0 14px">Você pagou <strong>${cents(m.chargedCents)}</strong> de diferença pelo novo período.</p>`;
  }
  if (m.refundedCents && m.refundedCents > 0) {
    const valor = `<strong>${cents(m.refundedCents)}</strong>`;
    if (m.refundManual) {
      return `<p style="margin:0 0 14px">A devolução de ${valor} da diferença vai ser feita pela nossa equipe em até 2 dias úteis. Você recebe um aviso quando ela sair.</p>`;
    }
    const prazo = m.method === "card"
      ? "No cartão, ela aparece em até duas faturas, conforme o seu banco."
      : "No PIX, costuma cair na sua conta em minutos, no máximo em um dia útil.";
    return `<p style="margin:0 0 14px">Devolvemos ${valor} da diferença pelo mesmo meio de pagamento. ${prazo}</p>`;
  }
  return "";
}

/** Datas alteradas: o novo período, o que aconteceu com o dinheiro e que o voucher já mudou junto. */
export function tplBookingDatesChanged(b: BookingNoticeData, customerName: string | null, bookingUrl: string, money?: DatesChangedMoney | null): { subject: string; html: string } {
  const fn = primeiroNome(customerName);
  return {
    subject: `Reserva ${b.code}: novas datas confirmadas`,
    html: shell(
      "Datas atualizadas",
      `
      <p style="margin:0 0 24px;">${fn ? `${escapeHtml(fn)}, ` : ""}a reserva <strong style="color:${BRAND.navy};">${escapeHtml(b.code)}</strong> agora vale de <strong style="color:${BRAND.navy};">${escapeHtml(formatBRDateTime(b.check_in_at))}</strong> a <strong style="color:${BRAND.navy};">${escapeHtml(formatBRDateTime(b.check_out_at))}</strong>.</p>
      ${datesChangedMoneyLine(money)}
      ${checkItem(`O voucher já está com as datas novas. Baixe de novo antes de ir.`)}
      ${checkItem(`O estacionamento ${escapeHtml(b.location_name)} recebe a atualização por aqui.`)}
      <p style="margin:28px 0 0;">${button(bookingUrl, "Ver minha reserva")}</p>`,
      { preheader: `Novas datas da reserva ${b.code}`, partner: partnerFrom(b) },
    ),
  };
}

/** Veículo trocado: a placa que vale no portão. */
export function tplBookingVehicleChanged(b: BookingNoticeData, customerName: string | null, bookingUrl: string): { subject: string; html: string } {
  const fn = primeiroNome(customerName);
  const v = b.vehicle ? (b.vehicle.model ? `${b.vehicle.license_plate} · ${b.vehicle.model}` : b.vehicle.license_plate) : "sem veículo";
  return {
    subject: `Reserva ${b.code}: veículo atualizado`,
    html: shell(
      "Veículo atualizado",
      `
      <p style="margin:0 0 24px;">${fn ? `${escapeHtml(fn)}, ` : ""}a reserva <strong style="color:${BRAND.navy};">${escapeHtml(b.code)}</strong> agora está no veículo <strong style="color:${BRAND.navy};">${escapeHtml(v)}</strong>.</p>
      ${checkItem(`É essa placa que vale no portão do ${escapeHtml(b.location_name)}. O voucher já mudou junto.`)}
      <p style="margin:28px 0 0;">${button(bookingUrl, "Ver minha reserva")}</p>`,
      { preheader: `Veículo da reserva ${b.code}: ${v}`, partner: partnerFrom(b) },
    ),
  };
}

/** Dados do e-mail de voucher de uma reserva feita no site white-label do parceiro. */
export interface WlVoucherEmailData {
  order_number: string;
  company_name: string;
  location_name: string | null;
  check_in_at: string | null;
  check_out_at: string | null;
  parking_logo?: ParkingLogo | null;
}

/**
 * Voucher de reserva do site white-label, enviado pela equipe Movepark a pedido do cliente
 * (15/12/2026, docs/specs/reservas-wl-no-hub.md § 12). O voucher é o PDF que o site do parceiro
 * emitiu: vai em anexo quando o download funcionou (`attached`) e sempre no botão. O texto não
 * afirma preço, tarifa nem regra de cancelamento, porque a venda foi no site do parceiro e o Hub
 * só guarda a cópia. A última linha explica por que o e-mail chega pela Movepark.
 */
export function tplWlVoucher(
  d: WlVoucherEmailData,
  customerName: string | null,
  voucherUrl: string,
  attached: boolean,
): { subject: string; html: string } {
  const fn = primeiroNome(customerName);
  const empresa = escapeHtml(d.company_name);
  const unidade = d.location_name && d.location_name.trim() !== d.company_name.trim()
    ? `, unidade ${escapeHtml(d.location_name)}`
    : "";
  const periodo = d.check_in_at && d.check_out_at
    ? checkItem(`Entrada em ${escapeHtml(formatBRDateTime(d.check_in_at))}, saída em ${escapeHtml(formatBRDateTime(d.check_out_at))}.`)
    : "";
  const comoUsar = attached
    ? "O voucher vai em anexo neste e-mail. Mostre na chegada."
    : "Baixe o voucher pelo botão abaixo e mostre na chegada.";
  return {
    subject: `Seu voucher da reserva ${d.order_number} no ${d.company_name}`,
    html: shell(
      "Seu voucher",
      `
      <p style="margin:0 0 24px;">${fn ? `${escapeHtml(fn)}, aqui` : "Aqui"} está o voucher da reserva <strong style="color:${BRAND.navy};">${escapeHtml(d.order_number)}</strong> no ${empresa}${unidade}.</p>
      ${periodo}
      ${checkItem(comoUsar)}
      <p style="margin:28px 0 0;">${button(voucherUrl, "Baixar voucher")}</p>
      <p style="margin:28px 0 0;font-size:13px;line-height:1.55;color:${BRAND.muted};">A Movepark cuida das reservas online do ${empresa}. Por isso este e-mail chega por aqui.</p>`,
      { preheader: `Voucher da reserva ${d.order_number} no ${d.company_name}`, partner: partnerFrom(d) },
    ),
  };
}

/**
 * Remetente com nome de exibição: `"Nome" <endereco>`. Aceita a configuração com ou sem nome
 * (`contato@x` ou `Movepark <contato@x>`) e troca só o nome. Aspas, quebras de linha e sinais de
 * menor e maior saem do nome, para ele não quebrar o cabeçalho nem injetar outro.
 */
export function fromWithName(from: string, name: string): string {
  const m = from.match(/<([^<>]+)>/);
  const address = (m ? m[1] : from).trim();
  const limpo = name.replace(/["<>\r\n\\]/g, " ").replace(/\s+/g, " ").trim();
  return limpo ? `"${limpo}" <${address}>` : address;
}

/**
 * QR de entrada novo (docs/specs/integracoes.md § 5.6 e § 5.8), com o voucher em anexo:
 *   "atraso"    o provedor da cancela demorou mais que a retenção de 15 minutos, o cliente recebeu o
 *               voucher com o QR do Hub, e agora recebe o que abre a cancela;
 *   "alteracao" a reserva mudou de data ou de placa e foi mandada de novo à cancela, que devolveu
 *               outro QR.
 */
export function tplAccessCodeUpdated(
  b: BookingNoticeData,
  customerName: string | null,
  bookingUrl: string,
  motivo: "atraso" | "alteracao" = "atraso",
): { subject: string; html: string } {
  const fn = primeiroNome(customerName);
  const reserva = `<strong style="color:${BRAND.navy};">${escapeHtml(b.code)}</strong>`;
  const abertura = motivo === "alteracao"
    ? `${fn ? `${escapeHtml(fn)}, com` : "Com"} a alteração da reserva ${reserva}, o QR de entrada mudou.`
    : `${fn ? `${escapeHtml(fn)}, o` : "O"} QR de entrada da reserva ${reserva} mudou.`;
  return {
    subject: motivo === "alteracao" ? `Reserva ${b.code}: novo QR de entrada` : `Reserva ${b.code}: seu QR de entrada chegou`,
    html: shell(
      motivo === "alteracao" ? "Seu QR de entrada mudou" : "Seu QR de entrada chegou",
      `
      <p style="margin:0 0 24px;">${abertura} O voucher novo vai em anexo e é ele que abre a cancela do ${escapeHtml(b.location_name)}.</p>
      ${checkItem(`Se você salvou o voucher anterior, troque pelo novo.`)}
      <p style="margin:28px 0 0;">${button(bookingUrl, "Ver minha reserva")}</p>`,
      { preheader: `Use o voucher novo na cancela do ${b.location_name}`, partner: partnerFrom(b) },
    ),
  };
}

/**
 * Alerta de integração (equipe Movepark e parceiro): o provedor não devolveu o QR de entrada
 * dentro da retenção, ou recusou a reserva. `retrying` diz se a fila ainda tenta. Com `change`, é a
 * reserva nova de uma troca de data ou de placa (§ 5.8) que não chegou: a cancela segue com a antiga.
 */
export function tplIntegrationAlert(a: {
  bookingCode: string;
  providerName: string;
  locationName: string;
  checkInAt: string;
  plate: string | null;
  error: string | null;
  retrying: boolean;
  bookingUrl: string;
  change?: { previousCheckInAt: string | null; previousPlate: string | null } | null;
}): { subject: string; html: string } {
  const prov = escapeHtml(a.providerName);
  const placa = a.plate ? `, placa ${escapeHtml(a.plate)}` : "";
  const motivo = a.error ? `<p style="color:${BRAND.muted};font-size:13px">Motivo: ${escapeHtml(a.error)}</p>` : "";
  const abrir = `<p style="margin-top:16px">${button(a.bookingUrl, "Abrir a reserva")}</p>`;
  if (a.change) {
    const antes = [
      a.change.previousCheckInAt ? `com entrada em ${escapeHtml(formatBRDateTime(a.change.previousCheckInAt))}` : "",
      a.change.previousPlate && a.change.previousPlate !== a.plate ? `placa ${escapeHtml(a.change.previousPlate)}` : "",
    ].filter(Boolean).join(" e ");
    const acao = a.retrying
      ? `Ajuste a reserva na ${prov} à mão. A Movepark segue tentando e, se der certo, manda o voucher novo ao cliente.`
      : `A Movepark parou de tentar. Ajuste a reserva na ${prov} à mão.`;
    return {
      subject: `Reserva ${a.bookingCode}: alteração não chegou à ${a.providerName}`,
      html: shell(`A alteração não chegou à ${prov}`, `
      <p>A reserva <strong>${escapeHtml(a.bookingCode)}</strong> (${escapeHtml(a.locationName)}) mudou para a entrada em ${escapeHtml(formatBRDateTime(a.checkInAt))}${placa}, e a ${prov} não recebeu a reserva nova. Lá continua a reserva antiga${antes ? `, ${antes}` : ""}.</p>
      <p>${acao}</p>
      ${motivo}
      ${abrir}`),
    };
  }
  const acao = a.retrying
    ? `Cadastre a entrada na ${prov} à mão. A Movepark segue tentando e, se o QR chegar, manda o voucher novo ao cliente.`
    : `A Movepark parou de tentar. Cadastre a entrada na ${prov} à mão.`;
  return {
    subject: `Reserva ${a.bookingCode} sem QR da ${a.providerName}`,
    html: shell(`A ${prov} não devolveu o QR`, `
      <p>A reserva <strong>${escapeHtml(a.bookingCode)}</strong> (${escapeHtml(a.locationName)}, entrada em ${escapeHtml(formatBRDateTime(a.checkInAt))}${placa}) ficou sem o QR de entrada da ${prov}. O cliente recebeu o voucher com o código da reserva.</p>
      <p>${acao}</p>
      ${motivo}
      ${abrir}`),
  };
}

type JanelaNaCancela = { code: string; checkInAt: string | null; checkOutAt: string | null; plate: string | null };

function janela(j: JanelaNaCancela): string {
  const partes = [`código ${escapeHtml(j.code)}`];
  if (j.checkInAt && j.checkOutAt) {
    partes.push(`de ${escapeHtml(formatBRDateTime(j.checkInAt))} a ${escapeHtml(formatBRDateTime(j.checkOutAt))}`);
  }
  if (j.plate) partes.push(`placa ${escapeHtml(j.plate)}`);
  return partes.join(", ");
}

/**
 * Troca de data ou de placa que chegou à cancela (docs/specs/integracoes.md § 5.8): o provedor não
 * tem rota para cancelar, então a reserva antiga continua valendo lá. A unidade (e a equipe da
 * Movepark) recebe os dois códigos para bloquear a antiga e manter a nova.
 */
export function tplIntegrationOldReservation(a: {
  bookingCode: string;
  providerName: string;
  locationName: string;
  current: JanelaNaCancela;
  previous: JanelaNaCancela;
  bookingUrl: string;
}): { subject: string; html: string } {
  const prov = escapeHtml(a.providerName);
  return {
    subject: `Reserva ${a.bookingCode} mudou: bloqueie a antiga na ${a.providerName}`,
    html: shell(`Bloqueie a reserva antiga na ${prov}`, `
      <p>A reserva <strong>${escapeHtml(a.bookingCode)}</strong> (${escapeHtml(a.locationName)}) mudou, e a Movepark já mandou a reserva nova para a ${prov}. A antiga continua valendo lá.</p>
      <p><strong>Vale a nova:</strong> ${janela(a.current)}.</p>
      <p><strong>Bloqueie a antiga:</strong> ${janela(a.previous)}.</p>
      <p>Bloqueie ou cancele a antiga no sistema da ${prov} e mantenha a nova.</p>
      <p style="margin-top:16px">${button(a.bookingUrl, "Abrir a reserva")}</p>`),
  };
}

/** Saída estendida pela proteção de voo (Superflex): a nova hora e que não custou nada. */
export function tplBookingExtended(
  b: BookingNoticeData,
  customerName: string | null,
  bookingUrl: string,
  overage?: { coveredAt: string; dailyCents: number },
): { subject: string; html: string } {
  const fn = primeiroNome(customerName);
  const brl = (c: number) => `R$ ${(c / 100).toFixed(2).replace(".", ",")}`;
  return {
    subject: `Reserva ${b.code}: saída estendida até ${formatBRDateTime(b.check_out_at)}`,
    html: shell(
      overage ? "Saída estendida: 24h por nossa conta" : "Saída estendida, sem custo",
      `
      <p style="margin:0 0 24px;">${fn ? `${escapeHtml(fn)}, ` : ""}pela proteção de voo da Superflex, a saída da reserva <strong style="color:${BRAND.navy};">${escapeHtml(b.code)}</strong> passou para <strong style="color:${BRAND.navy};">${escapeHtml(formatBRDateTime(b.check_out_at))}</strong>.</p>
      ${overage
        ? checkItem(`Até ${escapeHtml(formatBRDateTime(overage.coveredAt))} é por nossa conta. Depois disso, ${brl(overage.dailyCents)} por dia, pago no estacionamento na retirada.`)
        : checkItem(`Nada a pagar: a diária extra é por conta da Movepark.`)}
      ${checkItem(`O estacionamento ${escapeHtml(b.location_name)} já sabe da nova saída.`)}
      <p style="margin:28px 0 0;">${button(bookingUrl, "Ver minha reserva")}</p>`,
      { preheader: `Saída da reserva ${b.code} estendida`, partner: partnerFrom(b) },
    ),
  };
}

/**
 * Aviso à unidade quando o cliente aciona a proteção de voo (25/09/2026). A portaria precisa saber
 * no dia, senão trata o carro como pernoite não pago. Vai para `location.email`.
 */
export function tplFlightProtectionUnit(t: {
  bookingCode: string; kind: "delay" | "cancellation"; flightNumber: string; coveredAt: string;
  dailyCents: number; overageCents: number; vehicle: string | null; operatorUrl: string;
}): { subject: string; html: string } {
  const brl = (c: number) => `R$ ${(c / 100).toFixed(2).replace(".", ",")}`;
  const motivo = t.kind === "cancellation" ? "voo cancelado" : "voo atrasado";
  return {
    subject: `Proteção de voo acionada na reserva ${t.bookingCode}: sai até ${formatBRDateTime(t.coveredAt)} sem custo`,
    html: shell(`Proteção de voo na reserva ${t.bookingCode}`, `
      <p style="margin:0 0 16px;">O cliente acionou a proteção de voo da Superflex (${escapeHtml(motivo)}). A Movepark paga a diária até a hora coberta. O que passar disso é cobrado no balcão, pela sua tabela, e fica com você.</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px">
        ${row("Reserva", t.bookingCode)}
        ${row("Veículo", t.vehicle ?? "não informado")}
        ${row("Voo", t.flightNumber)}
        ${row("Sai sem custo até", formatBRDateTime(t.coveredAt))}
        ${row("Depois disso", `${brl(t.dailyCents)} por dia, a cobrar no balcão`)}
        ${row("Excedente previsto", t.overageCents > 0 ? brl(t.overageCents) : "nenhum (sai dentro das 24h)")}
      </table>
      <p style="margin-top:16px;color:${BRAND.muted};font-size:13px">No check-out, registre no painel a hora real de retirada e o valor cobrado.</p>
      <p style="margin-top:16px">${button(t.operatorUrl, "Abrir a reserva no Operator")}</p>`),
  };
}

export type CancellationRefund = "refunded" | "pending" | "manual" | "none";

/**
 * Cancelamento ao cliente (17/09/2026): confirma o cancelamento e diz, sem rodeio, o que acontece
 * com o dinheiro. O prazo do estorno depende do meio: PIX volta na conta em minutos, no máximo um
 * dia útil; cartão aparece na fatura em até duas, conforme o banco. Sem cobrança, sem promessa.
 */
export function tplBookingCancelled(
  b: VoucherBooking,
  customerName: string | null,
  opts: { refund: CancellationRefund; amount: number | null; method: "pix" | "card" | null; reason: string | null },
  bookingUrl: string,
): { subject: string; html: string } {
  const fn = String(customerName ?? "").trim().split(/\s+/)[0];
  const greeting = fn ? `Olá, ${escapeHtml(fn)}.` : "Olá.";
  const valor = opts.amount != null ? formatBRL(opts.amount, b.currency ?? "BRL") : null;
  const prazo = opts.method === "card"
    ? "No cartão, o estorno aparece na fatura em até duas faturas, conforme o seu banco."
    : "No PIX, o estorno costuma aparecer na sua conta em minutos, no máximo em um dia útil.";
  const dinheiro = opts.refund === "refunded"
    ? `<p style="margin:0 0 14px">O estorno${valor ? ` de <strong>${valor}</strong>` : ""} já foi enviado. ${prazo}</p>`
    : opts.refund === "pending"
      ? `<p style="margin:0 0 14px">O estorno${valor ? ` de <strong>${valor}</strong>` : ""} está em processamento no banco. ${prazo} Você recebe outro e-mail quando ele for confirmado.</p>`
      : opts.refund === "manual"
        ? `<p style="margin:0 0 14px">O estorno${valor ? ` de <strong>${valor}</strong>` : ""} será feito pela nossa equipe em até 2 dias úteis, e a gente te avisa quando sair.</p>`
        : `<p style="margin:0 0 14px">Não houve cobrança nesta reserva, então não há estorno.</p>`;
  const rows: [string, string][] = [
    ["Reserva", escapeHtml(`#${b.code}`)],
    ["Estacionamento", escapeHtml(b.company_name)],
    ["Unidade", escapeHtml(b.location_name)],
    ["Check-in que seria", escapeHtml(formatBRDateTime(b.check_in_at))],
  ];
  if (opts.reason) rows.push(["Motivo", escapeHtml(opts.reason)]);
  const summary = rows.map(([l, v]) => bordRow(l, v)).join("");
  return {
    subject: `Reserva ${b.code} cancelada`,
    html: shell(
      "Reserva cancelada",
      `
      <p style="margin:0 0 14px">${greeting} Sua reserva no ${escapeHtml(b.location_name)} foi cancelada.</p>
      ${dinheiro}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 0 24px;">${summary}</table>
      ${checkItem(`Mudou de ideia? É só fazer uma nova reserva. A vaga volta para a busca na hora.`)}
      ${checkItem(`Precisa de ajuda? Fale com a gente no WhatsApp <a href="${SUPPORT_WHATSAPP.href}" class="mp-help-link">${SUPPORT_WHATSAPP.label}</a>.`)}
      <p style="margin:28px 0 0;">${button(bookingUrl, "Ver a reserva")}</p>`,
      { preheader: `Reserva ${b.code} cancelada${opts.refund === "none" ? "" : ", estorno a caminho"}`, partner: partnerFrom(b) },
    ),
  };
}

function row(label: string, value: string): string {
  return `<tr><td style="padding:6px 0;color:${BRAND.muted};width:120px">${label}</td><td style="padding:6px 0;font-weight:600">${escapeHtml(value)}</td></tr>`;
}

/** Primeiro nome (mais caloroso que o nome completo na saudação). */
function firstName(name: string): string {
  return String(name ?? "").trim().split(/\s+/)[0] || "parceiro";
}

/**
 * Aviso para a equipe quando a chave geral do disparo de marketing é ligada fora da tela (pelo MCP
 * ou pelo assistente). Com ela ligada, campanha executada manda e-mail e WhatsApp para cliente
 * real. Spec: docs/specs/marketing-mcp.md § 6.
 */
export function tplMarketingDispatchEnabled(i: {
  actorLabel: string;
  reason: string;
  quando: string;
}): { subject: string; html: string } {
  return {
    subject: "Disparo de marketing ligado pelo MCP",
    html: shell("O disparo de campanhas foi ligado", `
      <p style="margin:0 0 14px">A chave geral do disparo de campanhas foi ligada por <strong>${escapeHtml(i.actorLabel)}</strong> em ${escapeHtml(i.quando)}.</p>
      <p style="margin:0 0 14px">Motivo informado: ${escapeHtml(i.reason)}</p>
      <p style="margin:0 0 22px">Com ela ligada, toda campanha executada manda e-mail e WhatsApp para clientes reais.</p>
      <p style="margin:0 0 22px;text-align:center">${button(`${siteUrl()}/manager/marketing/campanhas`, "Ver o disparo")}</p>
      <p style="margin:0;font-size:14px;color:${BRAND.muted}">Para desligar, use o painel Disparo real em Automação › Campanhas.</p>`),
  };
}

/**
 * Aviso à equipe quando a Meta muda um template do WhatsApp (aprova, recusa, pausa, reclassifica,
 * baixa a qualidade) ou o número (sinalizado, limite rebaixado). Fase 2 de
 * docs/specs/whatsapp-meta-templates.md.
 */
export function tplWhatsAppMudancas(i: {
  templates: Array<{ template: string; idioma: string | null; campo: "status" | "categoria" | "qualidade"; de: string | null; para: string; motivo?: string | null }>;
  numero: Array<{ evento: string; numero: string | null; limite: string | null }>;
  quando: string;
}): { subject: string; html: string } {
  const R: Record<string, string> = {
    APPROVED: "aprovado", REJECTED: "recusado", PAUSED: "pausado", DISABLED: "desativado",
    MARKETING: "marketing", UTILITY: "utilidade", AUTHENTICATION: "autenticação",
    GREEN: "verde", YELLOW: "amarela", RED: "vermelha",
  };
  const r = (v: string | null) => (v ? (R[v.toUpperCase()] ?? v.toLowerCase()) : "");
  const linha = (t: (typeof i.templates)[number]) => {
    const nome = `<strong>${escapeHtml(t.template)}</strong>`;
    if (t.campo === "status") {
      const motivo = t.motivo ? ` Motivo: ${escapeHtml(t.motivo)}.` : "";
      return t.para === "APPROVED"
        ? `${nome} foi aprovado pela Meta e já pode ir para campanha.`
        : `${nome} está ${r(t.para)} na Meta e não sai em campanha.${motivo}`;
    }
    if (t.campo === "categoria") {
      return `${nome} mudou de ${r(t.de) || "categoria"} para ${r(t.para)}. O custo por mensagem acompanha a categoria nova.`;
    }
    return `A qualidade de ${nome} caiu para ${r(t.para)}. Se continuar caindo, a Meta pausa o template.`;
  };
  const doNumero = (n: (typeof i.numero)[number]) =>
    n.evento === "FLAGGED"
      ? `O número ${escapeHtml(n.numero ?? "")} foi sinalizado pela Meta por qualidade baixa. Diminua o volume de marketing até voltar ao verde.`
      : `A Meta rebaixou o limite de envio do número ${escapeHtml(n.numero ?? "")}${n.limite ? ` para ${escapeHtml(n.limite)}` : ""}.`;
  const itens = [...i.templates.map(linha), ...i.numero.map(doNumero)]
    .map((t) => `<li style="margin:0 0 8px">${t}</li>`)
    .join("");
  const total = i.templates.length + i.numero.length;
  return {
    subject: total === 1 && i.templates[0]?.campo === "status" && i.templates[0].para === "APPROVED"
      ? `WhatsApp: ${i.templates[0].template} aprovado`
      : "WhatsApp: a Meta mudou um template ou o número",
    html: shell("Mudança no WhatsApp da Movepark", `
      <p style="margin:0 0 14px">A Meta avisou em ${escapeHtml(i.quando)}:</p>
      <ul style="margin:0 0 22px;padding-left:20px">${itens}</ul>
      <p style="margin:0 0 22px;text-align:center">${button(`${siteUrl()}/manager/marketing/whatsapp`, "Ver os templates")}</p>`),
  };
}

function escapeHtml(s: string): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!
  ));
}
