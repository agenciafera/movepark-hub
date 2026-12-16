import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowSquareOut, Car, Check, MagnifyingGlass, Warning, X } from "@phosphor-icons/react";
import { toast } from "sonner";
import { useAuth } from "@/auth/context";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useBookingByCode,
  useBookingGatewayTrail,
  useCancelBookingStaff,
} from "@/features/bookings/api";
import { useVoucherPdf } from "@/features/bookings/customerApi";
import { canDownloadVoucher } from "@/features/bookings/voucher.logic";
import { StaffChangeDatesDialog } from "@/features/bookings/StaffChangeDatesDialog";
import { StaffFareUpgradeDialog } from "@/features/bookings/StaffFareUpgradeDialog";
import { FlightProtectionDialog } from "@/features/bookings/FlightProtectionDialog";
import { RefundPaymentDialog } from "@/features/bookings/RefundPaymentDialog";
import {
  canRefundPayment,
  isLastLiveBookingPayment,
} from "@/features/bookings/refundPayment.logic";
import { upgradeTargets } from "@/features/bookings/staffChange.logic";
import { wlBookingStatusLabel, wlBookingStatusTone } from "@/features/wl-bookings/wlBooking.logic";
import { formatBRL, formatDateTime } from "@/lib/format";
import type { BookingStatus } from "@/types/domain";
import {
  useBuscarCliente,
  useDesvincularCliente,
  useVincularCliente,
  type ClienteAchado,
  type ReservaDaConversa,
  type VinculoDaConversa,
} from "./api";
import {
  acoesDaReserva,
  fichaDoCliente,
  formatarTelefone,
  linkDaReserva,
  ORIGEM_DO_VINCULO,
  ordenarReservas,
  origemDaReserva,
  reservaEmFoco,
  resumoDaReserva,
  rotuloDoVinculo,
  vinculoDaReserva,
  vinculoDoCliente,
} from "./reservaNaConversa.logic";
import { situacaoDaReserva } from "./situacaoDaReserva.logic";

/**
 * O cliente da conversa (07/12/2026).
 *
 * Quem atende precisava sair da conversa, achar o cliente em Reservas, agir lá e voltar. E
 * quando o telefone da conversa não batia com o da compra, ou a reserva era do site do
 * parceiro, não aparecia nada. Aqui ficam: quem é o cliente, as reservas dele (do Hub e do site)
 * e por que cada uma está aqui, os vínculos guardados e a busca para ligar outro cadastro.
 *
 * As ações da reserva do Hub usam os MESMOS diálogos e Edges da tela da reserva: o servidor
 * continua decidindo escopo, status e prazo. A reserva do site só se vê e se abre.
 */
export function ClienteDaConversa({
  threadId,
  reservas,
  vinculos,
  codigoDoChamado,
}: {
  threadId: string;
  reservas: ReservaDaConversa[];
  vinculos: VinculoDaConversa[];
  codigoDoChamado: string | null;
}) {
  const foco = reservaEmFoco(reservas, codigoDoChamado);
  const lista = ordenarReservas(reservas, foco);
  const ficha = fichaDoCliente(reservas);
  const [detalhe, setDetalhe] = React.useState<ReservaDaConversa | null>(null);
  const [buscando, setBuscando] = React.useState(false);
  const desvincular = useDesvincularCliente();

  return (
    <div className="flex flex-col gap-4" data-testid="cliente-da-conversa">
      {ficha.nome || ficha.email ? (
        <div className="flex flex-col gap-0.5">
          {ficha.nome && <p className="text-body-sm font-semibold text-ink">{ficha.nome}</p>}
          {ficha.email && <p className="break-all text-body-sm text-body">{ficha.email}</p>}
          {ficha.telefone && (
            <p className="text-body-sm text-body">{formatarTelefone(ficha.telefone)}</p>
          )}
        </div>
      ) : null}

      {vinculos.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label="Vínculos desta conversa">
          {vinculos.map((v) => (
            <li
              key={v.id}
              className="flex items-start justify-between gap-2 rounded-md bg-surface-soft px-2.5 py-1.5"
            >
              <span className="min-w-0 text-caption">
                <span className="block break-all text-ink">{rotuloDoVinculo(v)}</span>
                <span className="text-muted">{ORIGEM_DO_VINCULO[v.source]}</span>
              </span>
              <button
                type="button"
                aria-label={`Desfazer vínculo ${rotuloDoVinculo(v)}`}
                title="Desfazer vínculo"
                className="shrink-0 rounded p-0.5 text-muted hover:text-ink"
                disabled={desvincular.isPending}
                onClick={() =>
                  desvincular.mutate(
                    { threadId, vinculoId: v.id },
                    {
                      onError: (e) =>
                        toast.error(e instanceof Error ? e.message : "Não consegui desfazer."),
                    },
                  )
                }
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {lista.length === 0 ? (
        <p className="text-body-sm text-muted">
          Nenhuma reserva com este telefone. Busque pelo e-mail, código ou nome do cliente.
        </p>
      ) : (
        <ul className="flex flex-col gap-2" aria-label="Reservas do cliente">
          {lista.map((r) => (
            <li
              key={`${r.tipo}-${r.id}`}
              className={`flex flex-col gap-1.5 rounded-md border p-2.5 ${
                r.code === foco ? "border-ink" : "border-hairline"
              }`}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-caption text-ink">{r.code}</span>
                {r.tipo === "site" ? (
                  <Badge tone={wlBookingStatusTone(r.status)}>
                    {wlBookingStatusLabel(r.status)}
                  </Badge>
                ) : (
                  <StatusBadge status={r.status as BookingStatus} />
                )}
                {r.open_tickets > 0 && <Badge tone="pending">chamado</Badge>}
              </div>
              <p className="text-caption text-body">
                {[r.company_name, r.location_name].filter(Boolean).join(" · ")}
                {r.tipo === "site" ? " · site do parceiro" : ""}
                <br />
                <span className="text-muted">
                  {formatDateTime(r.check_in_at)} até {formatDateTime(r.check_out_at)}
                </span>
                {origemDaReserva(r) && <span className="text-muted"> · {origemDaReserva(r)}</span>}
              </p>
              <SituacaoNaReserva r={r} />
              <LinhaDeValores r={r} />
              <div className="flex gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => setDetalhe(r)}>
                  Detalhes
                </Button>
                <Button size="sm" variant="ghost" asChild>
                  <Link to={linkDaReserva(r)} target="_blank" rel="noreferrer">
                    Abrir <ArrowSquareOut size={14} />
                  </Link>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Button size="sm" variant="secondary" onClick={() => setBuscando(true)}>
        <MagnifyingGlass size={16} />
        Buscar cliente
      </Button>

      <Dialog open={!!detalhe} onOpenChange={(o) => !o && setDetalhe(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Reserva {detalhe?.code}</DialogTitle>
            {detalhe?.tipo === "site" && (
              <DialogDescription>
                Reserva feita no site do parceiro. Cancelar e estornar não passam pelo Hub.
              </DialogDescription>
            )}
          </DialogHeader>
          {detalhe && <ResumoParaDecidir r={detalhe} />}
          {detalhe?.tipo === "hub" && <AcoesDaReserva key={detalhe.code} code={detalhe.code} />}
          {detalhe?.tipo === "site" && <ResumoDaReservaDoSite r={detalhe} />}
        </DialogContent>
      </Dialog>

      <BuscaDeCliente threadId={threadId} aberto={buscando} onFechar={() => setBuscando(false)} />
    </div>
  );
}

/**
 * Onde o carro está: no pátio, para entrar, já saiu (16/12/2026). No topo da conversa vem com a
 * reserva e a unidade (`comReserva`); no cartão da reserva, só o selo e o complemento.
 */
export function SituacaoNaReserva({
  r,
  comReserva = false,
}: {
  r: ReservaDaConversa;
  comReserva?: boolean;
}) {
  const x = situacaoDaReserva(r);
  return (
    <p
      className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-caption text-body"
      data-testid="situacao-da-reserva"
    >
      <Badge tone={x.tom} className="gap-1">
        {x.atencao ? <Warning size={12} weight="fill" /> : <Car size={12} weight="fill" />}
        {x.texto}
      </Badge>
      {comReserva && (
        <span className="text-ink">
          <span className="font-mono">{r.code}</span>
          {r.location_name ? ` · ${r.location_name}` : ""}
        </span>
      )}
      {x.detalhe && <span className="text-muted">{x.detalhe}</span>}
    </p>
  );
}

/** Na lista: plano, total, pago e o prazo de cancelamento, numa olhada. */
function LinhaDeValores({ r }: { r: ReservaDaConversa }) {
  const x = resumoDaReserva(r);
  const partes = [
    x.plano ? `Plano ${x.plano}` : null,
    x.total != null ? `Total ${formatBRL(x.total)}` : null,
    x.pago != null ? `Pago ${formatBRL(x.pago)}${x.forma ? ` (${x.forma})` : ""}` : null,
  ].filter(Boolean);
  if (!partes.length && !x.estornado && !x.cancelamento) return null;
  return (
    <p className="text-caption text-body" data-testid="linha-de-valores">
      {partes.join(" · ")}
      {x.estornado ? (
        <span className="text-error"> · Estornado {formatBRL(x.estornado)}</span>
      ) : null}
      {x.cancelamento ? (
        <>
          <br />
          <span className={x.cancelamento.tom === "ok" ? "text-success" : "text-warning"}>
            {x.cancelamento.texto}
          </span>
        </>
      ) : null}
    </p>
  );
}

/**
 * No popup: o que ajuda o atendente a decidir. Dinheiro linha a linha, o que o plano dá e o que
 * não dá, o prazo do cancelamento grátis, o carro e o pátio.
 */
function ResumoParaDecidir({ r }: { r: ReservaDaConversa }) {
  const x = resumoDaReserva(r);
  return (
    <div className="flex flex-col gap-3 text-body-sm" data-testid="resumo-para-decidir">
      {x.cancelamento && (
        <p
          className={`rounded-md px-2.5 py-1.5 ${
            x.cancelamento.tom === "ok"
              ? "bg-success/10 text-success"
              : "bg-warning/10 text-warning"
          }`}
        >
          {x.cancelamento.texto}
        </p>
      )}

      {(x.linhas.length > 0 || x.total != null) && (
        <dl className="flex flex-col gap-1 rounded-md border border-hairline p-2.5">
          {x.linhas.map((l, i) => (
            <div key={i} className="flex justify-between gap-4">
              <dt className="text-muted">{l.rotulo}</dt>
              <dd className="tabular-nums text-ink">{formatBRL(l.valor)}</dd>
            </div>
          ))}
          {x.total != null && (
            <div className="flex justify-between gap-4 border-t border-hairline pt-1 font-semibold">
              <dt className="text-ink">Total</dt>
              <dd className="tabular-nums text-ink">{formatBRL(x.total)}</dd>
            </div>
          )}
          {x.pago != null && (
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Pago{x.forma ? ` (${x.forma})` : ""}</dt>
              <dd className="tabular-nums text-ink">{formatBRL(x.pago)}</dd>
            </div>
          )}
          {x.estornado ? (
            <div className="flex justify-between gap-4 text-error">
              <dt>Estornado</dt>
              <dd className="tabular-nums">{formatBRL(x.estornado)}</dd>
            </div>
          ) : null}
        </dl>
      )}

      {x.plano && (
        <div className="flex flex-col gap-1">
          <p className="font-semibold text-ink">Plano {x.plano}</p>
          <ul
            className="grid grid-cols-1 gap-x-3 gap-y-0.5 tablet:grid-cols-2"
            aria-label="Benefícios do plano"
          >
            {x.beneficios.map((b) => (
              <li
                key={b.rotulo}
                className={`flex items-center gap-1.5 text-caption ${b.tem ? "text-ink" : "text-muted line-through"}`}
              >
                {b.tem ? (
                  <Check size={14} className="shrink-0 text-success" aria-label="tem" />
                ) : (
                  <X size={14} className="shrink-0" aria-label="não tem" />
                )}
                {b.rotulo}
              </li>
            ))}
          </ul>
        </div>
      )}

      {x.fatos.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          {x.fatos.map((f) => (
            <React.Fragment key={f.rotulo}>
              <dt className="text-muted">{f.rotulo}</dt>
              <dd className="text-ink">{f.valor}</dd>
            </React.Fragment>
          ))}
        </dl>
      )}
    </div>
  );
}

function ResumoDaReservaDoSite({ r }: { r: ReservaDaConversa }) {
  return (
    <div className="flex flex-col gap-3 text-body-sm">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        <dt className="text-muted">Cliente</dt>
        <dd className="text-ink">{r.customer_name ?? "Sem nome"}</dd>
        <dt className="text-muted">E-mail</dt>
        <dd className="break-all text-ink">{r.customer_email ?? "Sem e-mail"}</dd>
        <dt className="text-muted">Telefone</dt>
        <dd className="text-ink">{formatarTelefone(r.customer_phone) || "Sem telefone"}</dd>
        <dt className="text-muted">Estacionamento</dt>
        <dd className="text-ink">
          {[r.company_name, r.location_name].filter(Boolean).join(" · ")}
        </dd>
        <dt className="text-muted">Período</dt>
        <dd className="text-ink">
          {formatDateTime(r.check_in_at)} até {formatDateTime(r.check_out_at)}
        </dd>
      </dl>
      <DialogFooter>
        <Button size="sm" asChild>
          <Link to={linkDaReserva(r)} target="_blank" rel="noreferrer">
            Ver reserva completa <ArrowSquareOut size={14} />
          </Link>
        </Button>
      </DialogFooter>
    </div>
  );
}

/**
 * Busca geral para ligar um cadastro à conversa quando o telefone não acha: e-mail, código da
 * reserva, número do pedido do site, telefone ou nome. O vínculo fica guardado.
 */
function BuscaDeCliente({
  threadId,
  aberto,
  onFechar,
}: {
  threadId: string;
  aberto: boolean;
  onFechar: () => void;
}) {
  const [texto, setTexto] = React.useState("");
  const [consulta, setConsulta] = React.useState("");
  React.useEffect(() => {
    const t = setTimeout(() => setConsulta(texto.trim()), 350);
    return () => clearTimeout(t);
  }, [texto]);
  const busca = useBuscarCliente(aberto ? consulta : "");
  const vincular = useVincularCliente();

  function ligar(v: { tipo: VinculoDaConversa["kind"]; valor: string } | null, aviso: string) {
    if (!v) return;
    vincular.mutate(
      { threadId, ...v },
      {
        onSuccess: () => {
          toast.success(aviso);
          onFechar();
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "Não consegui vincular."),
      },
    );
  }

  const digitando = texto.trim() !== consulta;
  const clientes: ClienteAchado[] = busca.data ?? [];

  return (
    <Dialog open={aberto} onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Buscar cliente</DialogTitle>
          <DialogDescription>
            Telefone, e-mail, código da reserva ou nome. Procura no Hub e nos sites dos parceiros.
          </DialogDescription>
        </DialogHeader>
        <Input
          autoFocus
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Ex.: cliente@email.com ou MP-8C497E"
          aria-label="Buscar cliente"
        />
        <div
          className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto"
          aria-busy={busca.isFetching || digitando}
        >
          {texto.trim().length < 3 ? (
            <p className="text-body-sm text-muted">Digite pelo menos 3 letras.</p>
          ) : digitando || busca.isFetching ? (
            <p className="text-body-sm text-muted">Buscando…</p>
          ) : busca.isError ? (
            <p className="text-body-sm text-muted">Não consegui buscar agora. Tente de novo.</p>
          ) : clientes.length === 0 ? (
            <p className="text-body-sm text-muted">Ninguém encontrado com isso.</p>
          ) : (
            clientes.map((c, i) => {
              const v = vinculoDoCliente(c);
              return (
                <div key={i} className="flex flex-col gap-2 rounded-md border border-hairline p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 text-body-sm">
                      <p className="font-semibold text-ink">{c.nome ?? "Sem nome"}</p>
                      <p className="break-all text-body">
                        {[c.email, formatarTelefone(c.telefone)].filter(Boolean).join(" · ")}
                      </p>
                      <p className="text-caption text-muted">
                        {c.total === 1 ? "1 reserva" : `${c.total} reservas`}
                      </p>
                    </div>
                    {v && (
                      <Button
                        size="sm"
                        disabled={vincular.isPending}
                        onClick={() => ligar(v, "Cliente vinculado à conversa.")}
                      >
                        Vincular cliente
                      </Button>
                    )}
                  </div>
                  <ul className="flex flex-col gap-1">
                    {c.reservas.slice(0, 5).map((r) => (
                      <li
                        key={`${r.tipo}-${r.id}`}
                        className="flex items-center justify-between gap-2 text-caption"
                      >
                        <span className="min-w-0 truncate text-body">
                          <span className="font-mono text-ink">{r.code}</span> ·{" "}
                          {[r.company_name, r.location_name].filter(Boolean).join(" · ")} ·{" "}
                          {formatDateTime(r.check_in_at)}
                        </span>
                        <button
                          type="button"
                          className="shrink-0 text-ink underline-offset-2 hover:underline"
                          disabled={vincular.isPending}
                          onClick={() => ligar(vinculoDaReserva(r), `Reserva ${r.code} vinculada.`)}
                        >
                          Vincular esta
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AcoesDaReserva({ code }: { code: string }) {
  const { hasScope, effectiveRole } = useAuth();
  const [pixAberto, setPixAberto] = React.useState(false);
  const q = useBookingByCode(code, { poll: pixAberto });
  const booking = q.data ?? null;
  const trilha = useBookingGatewayTrail(booking?.id, effectiveRole === "hub_admin");
  const cancelar = useCancelBookingStaff();
  const voucher = useVoucherPdf();
  const [dialogo, setDialogo] = React.useState<
    null | "datas" | "upgrade" | "cancelar" | "estornar" | "voo"
  >(null);

  if (q.isLoading) return <Skeleton className="h-28 w-full" />;
  if (!booking) {
    return <p className="text-body-sm text-muted">Não consegui abrir a reserva {code}.</p>;
  }

  const empresa = booking.location?.company?.id;
  const fareTier = (booking as unknown as { fare_tier?: string | null }).fare_tier ?? null;
  const pagamentos = Array.isArray(trilha.data?.payments) ? trilha.data!.payments : [];
  const estornavel = pagamentos.find((p) => canRefundPayment(p)) ?? null;
  const acoes = acoesDaReserva({
    status: booking.status,
    checkInAt: booking.check_in_at,
    hubAdmin: effectiveRole === "hub_admin",
    podeAlterar: hasScope("bookings:write", empresa),
    podeCancelar: hasScope("bookings:cancel", empresa),
    temUpgrade: upgradeTargets(fareTier).length > 0,
    temEstornavel: !!estornavel,
    protecaoDeVoo:
      (booking as unknown as { fare_benefits?: { flight_delay_protection?: boolean } | null })
        .fare_benefits?.flight_delay_protection === true && !(booking.fare_extensions?.length ?? 0),
    voucher: canDownloadVoucher(booking.status),
  });

  async function abrirVoucher() {
    try {
      const { url } = await voucher.mutateAsync(code);
      window.open(url, "_blank");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não consegui gerar o voucher.");
    }
  }

  function confirmarCancelamento() {
    cancelar.mutate(code, {
      onSuccess: (r) => {
        toast.success(
          r.refunded
            ? r.refund_pending
              ? "Reserva cancelada. Estorno em processamento."
              : "Reserva cancelada e valor estornado."
            : r.refund_manual
              ? "Reserva cancelada. O gateway recusou o estorno: a devolução foi para a fila manual."
              : "Reserva cancelada.",
        );
        setDialogo(null);
      },
      onError: (err) => toast.error(err instanceof Error ? err.message : "Não consegui cancelar."),
    });
  }

  return (
    <div className="flex flex-col gap-3" data-testid="reserva-na-conversa">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-body-sm text-ink">{booking.code}</span>
        <StatusBadge status={booking.status as BookingStatus} />
      </div>
      <p className="text-body-sm text-body">
        {[booking.location?.company?.name, booking.location?.name].filter(Boolean).join(" · ")}
        <br />
        <span className="text-muted">
          {formatDateTime(booking.check_in_at)} até {formatDateTime(booking.check_out_at)}
        </span>
      </p>

      <div className="flex flex-wrap gap-2">
        {acoes.alterarDatas && (
          <Button size="sm" variant="secondary" onClick={() => setDialogo("datas")}>
            Alterar datas
          </Button>
        )}
        {acoes.upgrade && (
          <Button size="sm" variant="secondary" onClick={() => setDialogo("upgrade")}>
            Fazer upgrade
          </Button>
        )}
        {acoes.protecaoDeVoo && (
          <Button size="sm" variant="secondary" onClick={() => setDialogo("voo")}>
            Proteção de voo
          </Button>
        )}
        {acoes.voucher && (
          <Button size="sm" variant="secondary" onClick={abrirVoucher} disabled={voucher.isPending}>
            {voucher.isPending ? "Gerando…" : "Voucher"}
          </Button>
        )}
        {acoes.estornar && (
          <Button size="sm" variant="secondary" onClick={() => setDialogo("estornar")}>
            Estornar
          </Button>
        )}
        {acoes.cancelar && (
          <Button size="sm" variant="danger" onClick={() => setDialogo("cancelar")}>
            Cancelar reserva
          </Button>
        )}
        <Button size="sm" variant="ghost" asChild>
          <Link to={`/manager/bookings/${booking.code}`} target="_blank" rel="noreferrer">
            Abrir reserva <ArrowSquareOut size={14} />
          </Link>
        </Button>
      </div>

      <StaffChangeDatesDialog
        booking={{
          code: booking.code,
          check_in_at: booking.check_in_at,
          check_out_at: booking.check_out_at,
          fare_tier: fareTier,
        }}
        canWaiveUpgrade={effectiveRole === "hub_admin"}
        open={dialogo === "datas"}
        onOpenChange={(o) => setDialogo(o ? "datas" : null)}
        onWaitingChange={setPixAberto}
      />
      <StaffFareUpgradeDialog
        bookingCode={booking.code}
        currentTier={fareTier}
        open={dialogo === "upgrade"}
        onOpenChange={(o) => setDialogo(o ? "upgrade" : null)}
        onWaitingChange={setPixAberto}
      />
      <FlightProtectionDialog
        bookingCode={booking.code}
        currentCheckOut={booking.check_out_at}
        flightNumber={
          (booking as unknown as { flight_number?: string | null }).flight_number ?? null
        }
        open={dialogo === "voo"}
        onOpenChange={(o) => setDialogo(o ? "voo" : null)}
      />
      {estornavel && (
        <RefundPaymentDialog
          payment={estornavel}
          lastLivePayment={isLastLiveBookingPayment(pagamentos, estornavel)}
          open={dialogo === "estornar"}
          onOpenChange={(o) => setDialogo(o ? "estornar" : null)}
        />
      )}
      <Dialog open={dialogo === "cancelar"} onOpenChange={(o) => setDialogo(o ? "cancelar" : null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Cancelar a reserva {booking.code}?</DialogTitle>
            <DialogDescription>
              Cancela a reserva e estorna o que o cliente pagou. Só vale antes da entrada.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => setDialogo(null)}
              disabled={cancelar.isPending}
            >
              Voltar
            </Button>
            <Button variant="danger" onClick={confirmarCancelamento} disabled={cancelar.isPending}>
              {cancelar.isPending ? "Cancelando…" : "Confirmar cancelamento"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
