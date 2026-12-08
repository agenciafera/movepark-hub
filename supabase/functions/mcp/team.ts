// MCP /team: handlers impuros do copiloto da equipe (RPC e gravação).
//
// A conversa vem SEMPRE do token do turno (ctx.thread_id), nunca de argumento nem do modelo. A
// empresa sai da própria reserva: o hub_admin atravessa empresas, e as leituras de reserva são as
// mesmas do assistente do operador, chamadas com a empresa daquela reserva.
// Ver docs/specs/copiloto-da-equipe.md.

import { callOperator, type OperatorCtx } from "./operator.ts";
import { type Cotacao, montarProposta, quando, reais, type Situacao } from "./operator.logic.ts";
import {
  acaoDeReserva,
  avisoForaDaConversa,
  codigoDaReserva,
  ESCOPOS_DE_RESERVA,
  propostaDaConversa,
  textoInteiro,
} from "./team.logic.ts";

export interface TeamCtx {
  api_key_id: string | null;
  profile_id: string;
  thread_id: string;
  /** Nome de quem pediu, para assinar a nota. */
  label: string;
  /** Reservas ligadas à conversa no início do turno. */
  booking_codes: string[];
}

export interface TeamDeps {
  now: () => Date;
}

// deno-lint-ignore no-explicit-any
type Db = any;

const texto = (v: unknown, max = 500): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** A empresa da reserva, pelo código. Sem achar, lança com frase que o modelo repassa. */
async function empresaDaReserva(admin: Db, codigo: string): Promise<string> {
  const { data, error } = await admin
    .from("booking")
    .select("id, location:location_id(company_id)")
    .eq("code", codigo)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw error;
  const companyId = (data?.location as { company_id?: string } | null)?.company_id;
  if (!companyId) throw new Error(`Não achei a reserva ${codigo} no Hub. Se for um pedido do site, ele não tem ações por aqui.`);
  return companyId;
}

/** O contexto de operador que as leituras de reserva esperam, com a empresa da reserva. */
function comoOperador(ctx: TeamCtx, companyId: string): OperatorCtx {
  return { api_key_id: ctx.api_key_id, company_id: companyId, profile_id: ctx.profile_id, papel: "hub_admin", scopes: ESCOPOS_DE_RESERVA };
}

const semParceiro = {
  callPartner: () => Promise.reject(new Error("Leitura de parceiro não existe nesta superfície.")),
  geminiKey: "",
};

export async function callTeam(admin: Db, ctx: TeamCtx, name: string, a: Record<string, unknown>, deps: TeamDeps): Promise<unknown> {
  const now = deps.now();

  switch (name) {
    case "team_get_booking":
    case "team_quote_date_change": {
      const codigo = codigoDaReserva(a.booking);
      if (!codigo) throw new Error("Informe o código da reserva (MP-XXXXXX).");
      const companyId = await empresaDaReserva(admin, codigo);
      const op = name === "team_get_booking" ? "get_booking_situation" : "quote_date_change";
      const r = await callOperator(admin, comoOperador(ctx, companyId), op, { ...a, booking: codigo }, { ...semParceiro, now: () => now });
      const aviso = avisoForaDaConversa(codigo, ctx.booking_codes);
      return aviso ? { ...(r as Record<string, unknown>), aviso } : r;
    }

    case "team_search_customer": {
      const consulta = texto(a.query, 120);
      if (consulta.length < 3) throw new Error("Mande ao menos 3 caracteres para buscar.");
      const { data, error } = await admin.rpc("inbox_customer_search", { p_query: consulta });
      if (error) throw error;
      return { clientes: data ?? [] };
    }

    case "team_add_note": {
      const corpo = textoInteiro(a.text);
      if (!corpo) throw new Error("Escreva a nota em text (de 1 a 4000 caracteres).");
      const { data, error } = await admin.rpc("inbox_note_add", {
        p_thread: ctx.thread_id,
        p_body: corpo,
        p_actor: ctx.profile_id,
        p_actor_label: `${ctx.label} (via copiloto)`,
      });
      if (error) throw error;
      return { nota_gravada: true, nota: data };
    }

    case "team_propose_action": {
      const kind = texto(a.kind, 30);
      let linha: { booking_id: string | null; summary: string; effect_cents: number | null; params: Record<string, unknown> };

      if (acaoDeReserva(kind)) {
        const codigo = codigoDaReserva(a.booking);
        if (!codigo) throw new Error("Informe o código da reserva (MP-XXXXXX).");
        const companyId = await empresaDaReserva(admin, codigo);
        const { data: s, error } = await admin.rpc("assist_booking_situation", { p_company_id: companyId, p_ref: codigo });
        if (error) throw error;
        const sit = s as Situacao;
        let cotacao: Cotacao | null = null;
        if (kind === "change_dates") {
          const ini = texto(a.check_in_at, 40);
          const fim = texto(a.check_out_at, 40);
          if (!ini || !fim || Number.isNaN(Date.parse(ini)) || Number.isNaN(Date.parse(fim))) {
            throw new Error("Informe check_in_at e check_out_at em ISO 8601 com fuso.");
          }
          const { data: c, error: e2 } = await admin.rpc("reprice_booking_dates", { p_booking_id: sit.id, p_check_in: ini, p_check_out: fim });
          if (e2) throw e2;
          cotacao = c as Cotacao;
        }
        const p = montarProposta({
          kind,
          s: sit,
          now,
          scopes: ESCOPOS_DE_RESERVA,
          cotacao,
          params: {
            check_in_at: texto(a.check_in_at, 40) || undefined,
            check_out_at: texto(a.check_out_at, 40) || undefined,
            license_plate: texto(a.license_plate, 20) || undefined,
            model: texto(a.model, 80) || undefined,
            color: texto(a.color, 40) || undefined,
            reason: texto(a.reason, 300) || undefined,
          },
        });
        if (!p.ok) throw new Error(p.erro);
        const aviso = avisoForaDaConversa(sit.code, ctx.booking_codes);
        linha = {
          booking_id: sit.id,
          summary: aviso ? `${aviso} ${p.summary}` : p.summary,
          effect_cents: p.effect_cents,
          params: { ...p.params, booking_code: sit.code },
        };
      } else {
        const p = propostaDaConversa(kind, a.text);
        if (!p.ok) throw new Error(p.erro);
        linha = { booking_id: null, summary: p.summary, effect_cents: null, params: p.params };
      }

      // Uma proposta viva por conversa, tipo e reserva: a anterior vence, para o cartão velho não
      // ser confirmado depois de a conversa ter mudado de ideia.
      let anterior = admin
        .from("team_assistant_action")
        .update({ status: "expired", decided_at: now.toISOString() })
        .eq("profile_id", ctx.profile_id)
        .eq("thread_id", ctx.thread_id)
        .eq("kind", kind)
        .eq("status", "proposed");
      anterior = linha.booking_id ? anterior.eq("booking_id", linha.booking_id) : anterior.is("booking_id", null);
      await anterior;

      const { data, error } = await admin
        .from("team_assistant_action")
        .insert({ profile_id: ctx.profile_id, thread_id: ctx.thread_id, kind, ...linha })
        .select("id, expires_at")
        .single();
      if (error) throw error;
      return {
        proposta_criada: true,
        action_id: data.id,
        resumo: linha.summary,
        efeito: linha.effect_cents == null
          ? "sem dinheiro envolvido"
          : linha.effect_cents < 0 ? `estorno de ${reais(-linha.effect_cents)}` : `cobrança de ${reais(linha.effect_cents)}`,
        vale_ate: quando(data.expires_at),
        instrucao: "Ainda NÃO foi feito. Diga à pessoa para conferir e tocar em Confirmar no cartão abaixo.",
      };
    }

    default:
      throw new Error(`Tool desconhecida: ${name}`);
  }
}
