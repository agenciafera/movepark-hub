import type { ProspectStatus } from "@/types/domain";
import type { BadgeTone } from "@/components/ui/badge";

/** Etapas da negociação na ordem das colunas do kanban. */
export const PROSPECT_STAGES: ProspectStatus[] = [
  "novo",
  "primeiro_contato",
  "reuniao",
  "proposta_enviada",
  "em_negociacao",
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
