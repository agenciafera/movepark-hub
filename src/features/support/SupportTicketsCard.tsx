import { Link } from "react-router-dom";
import { ChatCircleDots } from "@phosphor-icons/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";
import { useBookingSupportTickets } from "./api";
import { kindLabel, linkDaConversa } from "./supportTicket.logic";

/**
 * Chamados da reserva, para a equipe Movepark (Manager).
 *
 * Desde 07/12/2026 o chamado se encerra só na conversa (botão "Encerrar chamado" em Conversas,
 * que devolve à Mia e fecha o chamado de uma vez). Encerrar aqui deixava a conversa muda: o
 * chamado fechava e a Mia seguia calada, porque ninguém devolvia. Cada chamado leva direto à
 * sua conversa (`?c=<thread>`), e não à lista geral.
 */
export function SupportTicketsCard({ bookingId }: { bookingId: string }) {
  const tickets = useBookingSupportTickets(bookingId);
  const list = tickets.data ?? [];
  if (list.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Chamados do cliente</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {list.map((t) => {
          const link = linkDaConversa(t.thread_id);
          return (
            <div key={t.id} className="flex flex-col gap-2 rounded-md bg-surface-soft p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-caption text-ink">{t.code}</span>
                <Badge tone={t.status === "open" ? "pending" : "neutral"}>
                  {t.status === "open" ? "Aberto" : "Encerrado"}
                </Badge>
                <span className="text-caption text-muted">
                  {kindLabel(t.kind)} · {formatDateTime(t.created_at)}
                </span>
                {!t.whatsapp_sent && (
                  <span className="text-caption text-muted">sem WhatsApp: responder por e-mail</span>
                )}
              </div>
              <p className="whitespace-pre-wrap text-body-sm text-body">{t.message}</p>
              {link && (
                <div>
                  <Button size="sm" variant="secondary" asChild>
                    <Link to={link}>
                      <ChatCircleDots size={16} />
                      Ir para a conversa
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
