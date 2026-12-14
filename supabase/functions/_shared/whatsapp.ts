// WhatsApp Business Cloud API (Meta) — envio de mensagens de TEMPLATE (notificações iniciadas pela
// Movepark, fora da janela de 24h, exigem template aprovado). Notificações de Tarifa (E2.8): só
// para Flex+ (`fare_benefits.notifications_sms`). Degrada como o e-mail: NUNCA lança; se faltar
// config/template, loga e devolve {ok:false} sem derrubar o chamador (webhook/Edge).
//
// Secrets (Edge Function Secrets — já usados pelo send-whatsapp-otp):
//   WHATSAPP_OFFICIAL_PHONE_NUMBER_ID / WHATSAPP_OFFICIAL_TOKEN / WHATSAPP_OFFICIAL_API_VERSION
// Templates (configuráveis; precisam estar APROVADOS no Meta):
//   WHATSAPP_BOOKING_CONFIRMED_TEMPLATE  — confirmação da reserva (params: nome, código)
//   WHATSAPP_BOOKING_EXTENDED_TEMPLATE   — extensão por atraso de voo (params: nome, código, nova saída)
//   WHATSAPP_OFFICIAL_TEMPLATE_LANGUAGE  — default pt_BR

export interface WhatsAppConfig {
  phoneNumberId: string;
  accessToken: string;
  apiVersion: string;
  language: string;
}

type EnvFn = (key: string) => string | undefined;

/** Lê a config do ambiente. Retorna null se faltar o essencial (phone id + token). */
export function whatsappConfigFromEnv(getEnv: EnvFn): WhatsAppConfig | null {
  const phoneNumberId = getEnv("WHATSAPP_OFFICIAL_PHONE_NUMBER_ID");
  const accessToken = getEnv("WHATSAPP_OFFICIAL_TOKEN");
  if (!phoneNumberId || !accessToken) return null;
  return {
    phoneNumberId,
    accessToken,
    apiVersion: getEnv("WHATSAPP_OFFICIAL_API_VERSION") ?? "v21.0",
    language: getEnv("WHATSAPP_OFFICIAL_TEMPLATE_LANGUAGE") ?? "pt_BR",
  };
}

/** Monta os `components` (body com parâmetros de texto, na ordem). Vazio → sem bloco body. */
export function buildBodyComponents(params: string[]): Array<Record<string, unknown>> {
  if (params.length === 0) return [];
  return [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }];
}

/**
 * Monta os `components` incluindo o botão de copiar código quando o template pede.
 * Template de categoria "autenticação" (o `otp_movepark`) traz um botão Url de copy-code, e a Meta
 * recusa o envio sem o parâmetro dele (erro 131008). Templates de utilidade (reserva confirmada,
 * extensão) não têm botão: passe `urlButtonParams` vazio.
 */
export function buildComponents(
  bodyParams: string[],
  urlButtonParams: string[] = [],
): Array<Record<string, unknown>> {
  const components = buildBodyComponents(bodyParams);
  if (urlButtonParams.length > 0) {
    components.push({
      type: "button",
      sub_type: "url",
      index: "0",
      parameters: urlButtonParams.map((text) => ({ type: "text", text })),
    });
  }
  return components;
}

/**
 * Telefone BR → E.164 só com dígitos (Meta espera 55DDDNUMERO). null se inválido.
 *
 * Parece com `parseBrPhone` (`_shared/payments/contact.ts`), mas é o inverso e NÃO deve ser
 * unificada: aqui o destino é a Cloud API da Meta, que quer uma string única com o DDI, então o 55 é
 * ACRESCENTADO quando falta e o mínimo é 12 dígitos. Lá o destino é o Pagar.me, que quer ddd e
 * número em campos separados e sem DDI, então o 55 é REMOVIDO.
 */
export function toWhatsAppNumber(phone: string | null | undefined): string | null {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return null;
  if (!digits.startsWith("55")) digits = "55" + digits;
  return digits.length >= 12 ? digits : null;
}

/** O botão de URL com variável, pelo índice dele no template (o primeiro botão é o 0). */
export interface ButtonParams {
  index: number;
  params: string[];
}

export interface SendTemplateArgs {
  to: string;
  template: string;
  bodyParams?: string[];
  /** Parâmetros do botão Url (copy-code) — obrigatório nos templates de autenticação. */
  urlButtonParams?: string[];
  /** Variáveis do cabeçalho de texto, na ordem ({{1}}, {{2}}...). */
  headerParams?: string[];
  /** Botões de URL com variável, cada um no seu índice. */
  buttonParams?: ButtonParams[];
  /** Idioma do template (o da Meta, como pt_BR). Ausente = o padrão da config. */
  language?: string;
  /** Template de variável com nome: o nome de cada variável do cabeçalho e do corpo, na ordem. */
  headerNames?: string[];
  bodyNames?: string[];
  config?: WhatsAppConfig | null;
}

/**
 * Componentes de um template com cabeçalho, corpo e botões. É o que o envio de campanha usa: cada
 * template da Meta declara onde estão as variáveis, e a mensagem precisa mandar todas, senão a
 * Meta recusa (131008).
 */
export function buildTemplateComponents(p: {
  headerParams?: string[];
  bodyParams?: string[];
  buttonParams?: ButtonParams[];
  headerNames?: string[];
  bodyNames?: string[];
}): Array<Record<string, unknown>> {
  const comps: Array<Record<string, unknown>> = [];
  const texto = (text: string) => ({ type: "text", text });
  // Variável com nome vai com `parameter_name`; a posicional, só com o texto, na ordem.
  const comNome = (nomes: string[] | undefined) => (text: string, i: number) =>
    nomes?.[i] ? { type: "text", parameter_name: nomes[i], text } : texto(text);
  if (p.headerParams && p.headerParams.length > 0) {
    comps.push({ type: "header", parameters: p.headerParams.map(comNome(p.headerNames)) });
  }
  if (p.bodyParams && p.bodyParams.length > 0) {
    comps.push({ type: "body", parameters: p.bodyParams.map(comNome(p.bodyNames)) });
  }
  for (const b of [...(p.buttonParams ?? [])].sort((x, y) => x.index - y.index)) {
    if (b.params.length === 0) continue;
    comps.push({ type: "button", sub_type: "url", index: String(b.index), parameters: b.params.map(texto) });
  }
  return comps;
}

/**
 * Os `components` de um envio. O caminho curto (só corpo, mais o botão de copiar código do OTP)
 * manda a variável sem nome, e template de variável com nome precisa do `parameter_name`: sem
 * ele a Meta recusa com 100 "Parameter name is missing or empty". Foi o que derrubou o
 * "Retomar conversa" em 13/12/2026, porque o `movepark_retomar_atendimento` tem só corpo
 * (`{{nome}}`) e caía no caminho curto, que descartava o `bodyNames`.
 */
export function componentesDoEnvio(p: {
  bodyParams?: string[];
  urlButtonParams?: string[];
  headerParams?: string[];
  buttonParams?: ButtonParams[];
  headerNames?: string[];
  bodyNames?: string[];
}): Array<Record<string, unknown>> {
  const bodyParams = p.bodyParams ?? [];
  const urlButtonParams = p.urlButtonParams ?? [];
  const temNome = (p.headerNames?.length ?? 0) > 0 || (p.bodyNames?.length ?? 0) > 0;
  if (!p.headerParams && !p.buttonParams && !temNome) return buildComponents(bodyParams, urlButtonParams);
  const comps = buildTemplateComponents({ ...p, bodyParams });
  if (urlButtonParams.length > 0) {
    comps.push({
      type: "button",
      sub_type: "url",
      index: "0",
      parameters: urlButtonParams.map((text) => ({ type: "text", text })),
    });
  }
  return comps;
}

/** Envia uma mensagem de template. Nunca lança — devolve {ok}. */
export async function sendWhatsAppTemplate({
  to,
  template,
  bodyParams = [],
  urlButtonParams = [],
  headerParams,
  buttonParams,
  language,
  headerNames,
  bodyNames,
  config,
}: SendTemplateArgs): Promise<{ ok: boolean; error?: string; wamid?: string }> {
  // @ts-expect-error - Deno env
  const cfg = config ?? whatsappConfigFromEnv((k: string) => Deno.env.get(k));
  if (!cfg) {
    console.warn("[whatsapp] config ausente — mensagem não enviada:", template);
    return { ok: false, error: "WhatsApp não configurado" };
  }
  if (!template) {
    console.warn("[whatsapp] template não configurado — mensagem ignorada");
    return { ok: false, error: "template ausente" };
  }
  const number = toWhatsAppNumber(to);
  if (!number) {
    console.warn("[whatsapp] telefone inválido — mensagem não enviada");
    return { ok: false, error: "telefone inválido" };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/${cfg.apiVersion}/${cfg.phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: number,
          type: "template",
          template: {
            name: template,
            language: { code: language || cfg.language },
            components: componentesDoEnvio({
              bodyParams,
              urlButtonParams,
              headerParams,
              buttonParams,
              headerNames,
              bodyNames,
            }),
          },
        }),
      },
    );
    if (!res.ok) {
      const body = await res.text();
      console.error("[whatsapp] envio falhou:", res.status, body);
      return { ok: false, error: `meta ${res.status}: ${body}` };
    }
    // O id da mensagem (wamid) é o que liga o aviso de entrega da Meta à mensagem do Hub.
    const resposta = (await res.json().catch(() => null)) as { messages?: Array<{ id?: string }> } | null;
    const wamid = resposta?.messages?.[0]?.id;
    return wamid ? { ok: true, wamid } : { ok: true };
  } catch (e) {
    console.error("[whatsapp] erro de rede:", e);
    return { ok: false, error: e instanceof Error ? e.message : "erro" };
  }
}
