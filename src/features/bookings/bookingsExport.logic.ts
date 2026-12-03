/**
 * Exportar a lista de reservas (fase 6 das reservas unificadas, 09/10/2026): o que o backoffice do
 * white-label já fazia (CSV de pedidos), agora para a lista única, com as duas origens.
 *
 * As linhas saem da mesma consulta da tela (`bookings_list_page`, paginada), então o arquivo tem
 * exatamente o recorte dos filtros. A coluna Origem só existe para quem tem white-label (§ 2), e
 * Empresa só no Manager. Valor segue a tela: no modo diárias (Operator e, desde 26/11/2026,
 * Manager) saem as diárias, quantas, a diária e o valor pago; no modo total, só o total.
 *
 * A planilha espelha a tela, coluna a coluna, por escopo (03/12/2026): quem tem `finance:read` leva
 * as diárias e o "Valor pago"; quem tem só `bookings:amounts` (Operação com valores) leva as
 * diárias, quantas e a diária, e nada de valor pago; o balcão (Operação) não leva coluna de
 * dinheiro nenhuma. Antes a planilha do balcão saía com "Diárias (R$)" em 0,00 e a quantidade
 * vazia, porque montava as colunas com uma reserva que o servidor entrega sem preço.
 */
import { format, isSameDay, subDays } from "date-fns";
import { BOOKING_STATUS_LABELS } from "@/components/shared/StatusBadge";
import type { Range } from "@/features/manager-filters/managerFilters.logic";
import { formatDateTime } from "@/lib/format";
import { csvMoney } from "@/lib/csv";
import { unifiedRowView } from "./unifiedBookingRow.logic";
import type { UnifiedBookingRow } from "@/types/domain";

/** Teto do arquivo: acima disso a tela pede para encurtar o período. */
export const EXPORT_MAX_ROWS = 10_000;

export type ExportOptions = {
  showSource: boolean;
  showCompany: boolean;
  /**
   * "parking": diárias, quantas e a diária (Operator e Manager). "total": só o total (modo
   * antigo). "none": nenhuma coluna de dinheiro, para quem o servidor não entrega valor (o
   * balcão, papel Operação): a coluna vazia confunde menos que a coluna zerada.
   */
  valueMode: "total" | "parking" | "none";
  /** Coluna "Valor pago (R$)" no modo diárias: quem lê dinheiro (`finance:read`) e o hub_admin. */
  showPaid: boolean;
};

export function exportHeaders(o: ExportOptions): string[] {
  return [
    ...(o.showSource ? ["Origem"] : []),
    "Reserva",
    "Criada em",
    "Status",
    "Canal",
    "Cliente",
    "Telefone",
    "E-mail",
    "Placa",
    ...(o.showCompany ? ["Empresa"] : []),
    "Unidade",
    "Tipo de vaga",
    "Check-in",
    "Check-out",
    "Pagamento",
    ...(o.valueMode === "parking"
      ? [
          "Diárias (R$)",
          "Qtd. diárias",
          "Valor da diária (R$)",
          ...(o.showPaid ? ["Valor pago (R$)"] : []),
        ]
      : o.valueMode === "total"
        ? ["Valor (R$)"]
        : []),
  ];
}

const data = (v: string | null) => (v ? formatDateTime(v) : "");

export function exportRow(row: UnifiedBookingRow, o: ExportOptions): Record<string, string> {
  const v = unifiedRowView(row, {
    showSource: o.showSource,
    valueMode: o.valueMode === "none" ? "parking" : o.valueMode,
  });
  const contato =
    row.source === "wl"
      ? { phone: row.wl.customer_phone, email: row.wl.customer_email, plate: row.wl.license_plate }
      : {
          phone: row.booking.customer_phone,
          email: row.booking.customer_email,
          plate: row.booking.vehicle?.license_plate ?? null,
        };
  const out: Record<string, string> = {};
  if (o.showSource) out["Origem"] = v.sourceLabel ?? "";
  out["Reserva"] = v.code;
  out["Criada em"] = data(v.createdAt);
  out["Status"] = BOOKING_STATUS_LABELS[v.status] ?? v.status;
  out["Canal"] = v.channel ?? "";
  out["Cliente"] = v.customer ?? "";
  out["Telefone"] = contato.phone ?? "";
  out["E-mail"] = contato.email ?? "";
  out["Placa"] = contato.plate ?? "";
  if (o.showCompany) out["Empresa"] = v.companyName ?? "";
  out["Unidade"] = v.unitName ?? "";
  out["Tipo de vaga"] = v.parkingType ?? "";
  out["Check-in"] = data(v.checkIn);
  out["Check-out"] = data(v.checkOut);
  out["Pagamento"] = [v.payment.method, v.payment.badge?.label].filter(Boolean).join(" · ");
  if (o.valueMode === "parking") {
    out["Diárias (R$)"] = csvMoney(v.value);
    out["Qtd. diárias"] = v.daily ? String(v.daily.days) : "";
    out["Valor da diária (R$)"] = v.daily ? csvMoney(v.daily.perDay) : "";
    if (o.showPaid) out["Valor pago (R$)"] = csvMoney(v.paid);
  } else if (o.valueMode === "total") {
    out["Valor (R$)"] = csvMoney(v.value);
  }
  return out;
}

/** O recorte de data da lista, para o nome do arquivo. */
export type ExportScope = {
  dateField: "check_in_at" | "created_at";
  /** `null` é todas as datas. */
  range: Range | null;
};

const dmy = (d: Date) => format(d, "dd-MM-yyyy");

/**
 * Nome do arquivo que se explica sozinho (03/12/2026): quem abre a planilha dias depois precisa
 * saber de que recorte ela é, e metadado dentro do CSV quebra importação em planilha e BI.
 *
 * `reservas-checkin-30-11-2026-a-06-12-2026.csv`, `reservas-rede-compra-03-12-2026.csv` (um dia
 * só) ou `reservas-checkin-todas-as-datas-ate-03-12-2026.csv` (sem recorte: a data diz quando foi
 * tirada, porque a lista cresce todo dia).
 */
export function exportFileName(prefix: string, scope: ExportScope, now = new Date()): string {
  const campo = scope.dateField === "check_in_at" ? "checkin" : "compra";
  if (!scope.range) return `${prefix}-${campo}-todas-as-datas-ate-${dmy(now)}.csv`;
  const inicio = scope.range.from;
  const fim = subDays(scope.range.to, 1);
  const datas = isSameDay(inicio, fim) ? dmy(inicio) : `${dmy(inicio)}-a-${dmy(fim)}`;
  return `${prefix}-${campo}-${datas}.csv`;
}

/** Texto do andamento enquanto a planilha é montada página a página. */
export function exportProgressLabel(fetched: number, total: number): string {
  const n = (v: number) => v.toLocaleString("pt-BR");
  return `Montando a planilha: ${n(Math.min(fetched, total))} de ${n(total)} reservas`;
}
