import type { ProspectStatus } from "@/types/domain";
import type { BadgeTone } from "@/components/ui/badge";

/**
 * Etapas da negociação na ordem das colunas do kanban. "Proposta enviada" e "Em negociação" saíram
 * em 12/12/2026 a pedido do comercial (nenhum lead estava nelas). Os valores continuam no enum do
 * banco, e os rótulos abaixo, para não quebrar leitura antiga; só deixaram de ser etapa oferecida.
 */
export const PROSPECT_STAGES: ProspectStatus[] = [
  "novo",
  "primeiro_contato",
  "reuniao",
  "ganho",
  "perdido",
];

export const prospectStatusLabel: Record<ProspectStatus, string> = {
  novo: "Novo",
  primeiro_contato: "Primeiro contato",
  reuniao: "Reunião ou visita",
  proposta_enviada: "Proposta enviada",
  em_negociacao: "Em negociação",
  ganho: "Fechado",
  perdido: "Perdido",
};

export const prospectStatusTone: Record<ProspectStatus, BadgeTone> = {
  novo: "pending",
  primeiro_contato: "active",
  reuniao: "active",
  proposta_enviada: "active",
  em_negociacao: "pending",
  ganho: "confirmed",
  perdido: "cancelled",
};
