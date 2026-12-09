import type { ProspectStatus } from "@/types/domain";
import type { BadgeTone } from "@/components/ui/badge";

export const prospectStatusLabel: Record<ProspectStatus, string> = {
  novo: "Novo",
  contatado: "Contatado",
  em_negociacao: "Em negociação",
  ganho: "Ganho",
  perdido: "Perdido",
};

export const prospectStatusTone: Record<ProspectStatus, BadgeTone> = {
  novo: "pending",
  contatado: "info",
  em_negociacao: "pending",
  ganho: "success",
  perdido: "muted",
};
