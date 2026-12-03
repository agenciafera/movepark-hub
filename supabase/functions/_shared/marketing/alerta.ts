// Aviso à equipe quando a chave geral do disparo de marketing é ligada fora do painel Disparo real
// (pelo MCP ou pelo assistente da tela de Automação). Usado pelas duas Edges. Nunca lança: o aviso
// não pode derrubar a ação que já aconteceu. Spec: docs/specs/marketing-mcp.md § 6.

import { getEmailConfig, sendEmail, tplMarketingDispatchEnabled, tplWhatsAppMudancas } from "../email.ts";
import {
  type EventoDoNumero,
  eventosDoNumeroQueAvisam,
  type MudancaDeTemplate,
  mudancasQueAvisam,
} from "./whatsapp-eventos.ts";

// deno-lint-ignore no-explicit-any
export async function alertarDisparoLigado(admin: any, info: { actorLabel: string; reason: string }) {
  try {
    const { data } = await admin.from("app_setting").select("value")
      .eq("key", "team_daily_digest_recipients").maybeSingle();
    const para = String(data?.value ?? "").split(",").map((s: string) => s.trim()).filter(Boolean);
    const { from } = await getEmailConfig(admin);
    if (para.length === 0 || !from) return;
    const quando = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
    const mail = tplMarketingDispatchEnabled({ ...info, quando });
    await sendEmail({ from, to: para, subject: mail.subject, html: mail.html });
  } catch (e) {
    console.warn("[marketing] aviso de disparo ligado falhou:", e instanceof Error ? e.message : e);
  }
}

/**
 * Aviso à equipe quando a Meta muda um template ou o número do WhatsApp (fase 2 de
 * docs/specs/whatsapp-meta-templates.md). Vem da sincronização e do evento em tempo real; os dois
 * só avisam o que mudou de verdade no catálogo, então a mesma mudança não chega duas vezes.
 * Nunca lança.
 */
export async function alertarMudancasDoWhatsApp(
  // deno-lint-ignore no-explicit-any
  admin: any,
  info: { templates: MudancaDeTemplate[]; numero?: EventoDoNumero[] },
  deps: { enviar?: typeof sendEmail } = {},
): Promise<number> {
  const templates = mudancasQueAvisam(info.templates);
  const numero = eventosDoNumeroQueAvisam(info.numero ?? []);
  if (templates.length === 0 && numero.length === 0) return 0;
  try {
    const { data } = await admin.from("app_setting").select("value")
      .eq("key", "team_daily_digest_recipients").maybeSingle();
    const para = String(data?.value ?? "").split(",").map((s: string) => s.trim()).filter(Boolean);
    const { from } = await getEmailConfig(admin);
    if (para.length === 0 || !from) return 0;
    const quando = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
    const mail = tplWhatsAppMudancas({ templates, numero, quando });
    await (deps.enviar ?? sendEmail)({ from, to: para, subject: mail.subject, html: mail.html });
    return templates.length + numero.length;
  } catch (e) {
    console.warn("[whatsapp] aviso de mudança falhou:", e instanceof Error ? e.message : e);
    return 0;
  }
}
