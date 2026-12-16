import type { BadgeTone } from "@/components/ui/badge";
import { formatDateTime, formatTime } from "@/lib/format";
import type { ReservaDaConversa } from "./api";

/**
 * Onde o carro está, numa olhada (16/12/2026, pedido do Peu).
 *
 * Quem atendia lia o status ("Paga", "Confirmada") e as duas datas, e precisava fazer a conta para
 * saber se o carro já estava no pátio. Num caso real a pessoa não viu que a estadia estava em
 * andamento. Aqui a conta vira uma frase.
 *
 * "No pátio" só é afirmado com registro: check-in no Hub, ou presença marcada no site do
 * parceiro. Sem registro e dentro do período, a frase diz que o período está em andamento e que
 * a entrada não foi registrada, porque muito parceiro não marca. Nunca chutamos.
 */
export type SituacaoDaReserva = {
  /** A fase, para ordenar e para o tom. */
  fase:
    | "no_patio"
    | "em_andamento"
    | "vai_entrar"
    | "saiu"
    | "encerrada"
    | "nao_veio"
    | "sem_efeito"
    | "aguardando";
  /** A frase curta do selo. */
  texto: string;
  /** O complemento: desde quando, até quando. */
  detalhe: string | null;
  tom: BadgeTone;
  /** Algo fora do esperado: saída vencida com o carro ainda dentro. */
  atencao: boolean;
};

const DIA = 24 * 60 * 60 * 1000;

/** "hoje às 14:00", "amanhã às 08:00", "em 3 dias (19/12/2026 08:00)". */
export function quandoEntra(checkIn: string, agora: Date): string {
  const alvo = new Date(checkIn);
  const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((dia(alvo) - dia(agora)) / DIA);
  if (dias <= 0) return `hoje às ${formatTime(checkIn)}`;
  if (dias === 1) return `amanhã às ${formatTime(checkIn)}`;
  return `em ${dias} dias (${formatDateTime(checkIn)})`;
}

export function situacaoDaReserva(r: ReservaDaConversa, agora = new Date()): SituacaoDaReserva {
  const d = r.detalhes ?? {};
  const t = agora.getTime();
  const entrada = new Date(r.check_in_at).getTime();
  const saida = new Date(r.check_out_at).getTime();
  const s = (
    fase: SituacaoDaReserva["fase"],
    texto: string,
    detalhe: string | null,
    tom: BadgeTone,
    atencao = false,
  ): SituacaoDaReserva => ({ fase, texto, detalhe, tom, atencao });

  if (r.status === "cancelled" || r.status === "refunded" || r.status === "refund_requested") {
    return s("sem_efeito", r.status === "cancelled" ? "Cancelada" : "Reembolso", null, "cancelled");
  }
  if (r.status === "expired") return s("sem_efeito", "Expirou sem pagamento", null, "neutral");
  if (r.status === "pending") {
    return s(
      "aguardando",
      "Aguardando pagamento",
      `Entrada prevista ${quandoEntra(r.check_in_at, agora)}`,
      "pending",
    );
  }
  if (r.status === "no_show" || d.presenca === "no_show") {
    return s(
      "nao_veio",
      "Não compareceu",
      `Entrada era ${formatDateTime(r.check_in_at)}`,
      "noshow",
    );
  }

  // Saída registrada (Hub) ou reserva concluída.
  if (d.saiu_em || r.status === "completed") {
    return s(
      "saiu",
      "Já saiu",
      d.saiu_em
        ? `Saiu ${formatDateTime(d.saiu_em)}`
        : `Saída era ${formatDateTime(r.check_out_at)}`,
      "completed",
    );
  }

  // Entrada registrada: check-in no Hub, ou presença marcada no site do parceiro.
  const entrou = r.status === "checked_in" || !!d.entrou_em || d.presenca === "compareceu";
  if (entrou) {
    // O site não registra a saída: passada a data, a estadia acabou.
    if (r.tipo === "site" && t > saida) {
      return s(
        "encerrada",
        "Estadia encerrada",
        `Compareceu. Saída era ${formatDateTime(r.check_out_at)}`,
        "completed",
      );
    }
    const desde = d.entrou_em ? `Entrou ${formatDateTime(d.entrou_em)}. ` : "";
    return t > saida
      ? s(
          "no_patio",
          "Carro no pátio, saída vencida",
          `${desde}Saída era ${formatDateTime(r.check_out_at)}`,
          "pending",
          true,
        )
      : s("no_patio", "Carro no pátio", `${desde}Sai ${formatDateTime(r.check_out_at)}`, "active");
  }

  // Paga, sem registro de entrada.
  if (t < entrada)
    return s(
      "vai_entrar",
      `Entra ${quandoEntra(r.check_in_at, agora)}`,
      `Sai ${formatDateTime(r.check_out_at)}`,
      "confirmed",
    );
  if (t <= saida) {
    return s(
      "em_andamento",
      "Período em andamento",
      `Entrada não registrada. Era ${formatDateTime(r.check_in_at)}, sai ${formatDateTime(r.check_out_at)}`,
      "active",
    );
  }
  return s(
    "encerrada",
    "Período encerrado",
    `Entrada não registrada. Saída era ${formatDateTime(r.check_out_at)}`,
    "neutral",
  );
}

/** O que pesa mais para quem atende agora: o carro que está lá dentro, depois o que está para chegar. */
const PESO: Record<SituacaoDaReserva["fase"], number> = {
  no_patio: 0,
  em_andamento: 1,
  vai_entrar: 2,
  aguardando: 3,
  saiu: 4,
  encerrada: 4,
  nao_veio: 4,
  sem_efeito: 5,
};

/**
 * A reserva que o topo da conversa mostra. A do chamado manda; sem chamado, a que está
 * acontecendo agora, depois a próxima a entrar, depois a mais recente que passou.
 */
export function reservaDaVez(
  reservas: ReservaDaConversa[],
  foco: string | null,
  agora = new Date(),
): { reserva: ReservaDaConversa; situacao: SituacaoDaReserva } | null {
  if (reservas.length === 0) return null;
  const doFoco = foco ? reservas.find((r) => r.code === foco) : null;
  if (doFoco) return { reserva: doFoco, situacao: situacaoDaReserva(doFoco, agora) };
  const t = agora.getTime();
  const pares = reservas.map((reserva) => ({
    reserva,
    situacao: situacaoDaReserva(reserva, agora),
  }));
  pares.sort((a, b) => {
    const p = PESO[a.situacao.fase] - PESO[b.situacao.fase];
    if (p !== 0) return p;
    // Empate: a entrada mais perto de agora.
    return (
      Math.abs(new Date(a.reserva.check_in_at).getTime() - t) -
      Math.abs(new Date(b.reserva.check_in_at).getTime() - t)
    );
  });
  return pares[0];
}
