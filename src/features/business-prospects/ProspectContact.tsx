import { toast } from "sonner";
import { CheckCircle, Copy, EnvelopeSimple, WhatsappLogo } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import {
  contactNote,
  extractEmails,
  extractPhones,
  prospectWhatsappUrl,
} from "./prospectContact.logic";

type Props = {
  whatsapp: string | null | undefined;
  email: string | null | undefined;
  /** Mensagem sugerida do lead: o WhatsApp abre com ela digitada. */
  message: string | null | undefined;
  /** Clique em "Chamar no WhatsApp": conta para a meta de contatos. */
  onWhatsappClick?: () => void;
  /** Contato feito por fora (celular, ligação): registra para a meta. */
  onManualContact?: () => void;
  contactPending?: boolean;
};

async function copy(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copiado`);
  } catch {
    toast.error("Não foi possível copiar");
  }
}

function Note({ text }: { text: string | null }) {
  if (!text) return null;
  return <p className="text-caption-sm leading-relaxed text-muted">{text}</p>;
}

/**
 * Primeiro bloco do painel do lead: WhatsApp e e-mail são o que o comercial usa para abordar, então
 * ficam no topo com botão de ação, e não perdidos entre os dados do CNPJ.
 */
export function ProspectContact({
  whatsapp,
  email,
  message,
  onWhatsappClick,
  onManualContact,
  contactPending,
}: Props) {
  const phones = extractPhones(whatsapp);
  const emails = extractEmails(email);
  const hasMessage = Boolean(message?.trim());

  return (
    <section
      className="rounded-md border border-hairline bg-surface-soft p-5"
      data-testid="prospect-contact"
    >
      <h3 className="mb-4 text-title-sm text-ink">Falar com o lead</h3>

      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="text-caption text-muted-steel">WhatsApp comercial</span>
          {phones.length === 0 ? (
            <span className="text-body-sm leading-relaxed text-ink">
              {whatsapp?.trim() || "Não encontrado"}
            </span>
          ) : (
            phones.map((p) => (
              <div key={p.digits} className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="min-w-36 text-title-sm tabular-nums text-ink">{p.display}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    asChild
                    size="sm"
                    className="gap-1.5 bg-success hover:bg-success/90"
                    data-testid="prospect-whatsapp-button"
                  >
                    <a
                      href={prospectWhatsappUrl(p, message)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={onWhatsappClick}
                    >
                      <WhatsappLogo className="h-4 w-4" weight="fill" />
                      Chamar no WhatsApp
                    </a>
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label={`Copiar ${p.display}`}
                    onClick={() => copy(p.display, "Número")}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
          {phones.length > 0 && hasMessage && (
            <p className="text-caption-sm text-muted">
              A conversa abre com a mensagem sugerida já digitada. Revise antes de enviar.
            </p>
          )}
          {phones.length > 0 && (
            <Note
              text={contactNote(
                whatsapp,
                phones.map((p) => p.display),
              )}
            />
          )}
          {onManualContact && (
            <div className="flex flex-col items-start gap-1 pt-1">
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5"
                onClick={onManualContact}
                disabled={contactPending}
                data-testid="prospect-contact-manual"
              >
                <CheckCircle className="h-4 w-4" />
                Registrar contato feito por fora
              </Button>
              <p className="text-caption-sm text-muted">
                Chamar pelo botão já conta para a meta. Use este quando falou pelo celular ou por
                ligação.
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-hairline pt-5">
          <span className="text-caption text-muted-steel">E-mail</span>
          {emails.length === 0 ? (
            <span className="text-body-sm leading-relaxed text-ink">
              {email?.trim() || "Não encontrado"}
            </span>
          ) : (
            emails.map((e) => (
              <div key={e} className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="min-w-0 break-all leading-relaxed text-body text-ink">{e}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <Button asChild size="sm" variant="outline" className="gap-1.5">
                    <a href={`mailto:${e}`} data-testid="prospect-email-button">
                      <EnvelopeSimple className="h-4 w-4" />
                      Enviar e-mail
                    </a>
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label={`Copiar ${e}`}
                    onClick={() => copy(e, "E-mail")}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
          {emails.length > 0 && <Note text={contactNote(email, emails)} />}
        </div>
      </div>
    </section>
  );
}
