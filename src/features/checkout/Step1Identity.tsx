import * as React from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { PhoneField } from "@/components/ui/phone-field";
import { useAuth } from "@/auth/context";
import { useProfile, useUpdateProfile } from "@/features/profile/api";
import { useAcceptTerms } from "@/features/legal/api";
import { LegalDocumentModal } from "@/features/legal/LegalDocumentModal";
import { useAttachPhone, useRegistrarOptIn, useSetEmailHint, useUpdateBookingCustomer } from "./api";
import { validateStep1Identity } from "./checkout.logic";

type Props = {
  bookingId: string;
  bookingCode: string;
  /** Titular (pagador) já no snapshot do booking, pra pré-preencher. */
  customerEmail: string | null;
  /** Passageiro (quem usa a vaga), quando a reserva é pra outra pessoa. */
  passengerFirstName: string | null;
  passengerLastName: string | null;
  passengerPhone: string | null;
  /** Superflex pergunta o número do voo (opcional): é a prova da proteção contra atraso. */
  fareTier?: string | null;
  flightNumber?: string | null;
  onNext: () => void;
};

export function Step1Identity({
  bookingId,
  bookingCode,
  customerEmail,
  passengerFirstName,
  passengerLastName,
  passengerPhone,
  onNext,
  fareTier = null,
  flightNumber = null,
}: Props) {
  const { session } = useAuth();
  const profileQ = useProfile(session?.userId);
  const updateProfile = useUpdateProfile();
  const updateCustomer = useUpdateBookingCustomer();
  const attachPhone = useAttachPhone();
  const setEmailHint = useSetEmailHint();
  const acceptTerms = useAcceptTerms();
  const registrarOptIn = useRegistrarOptIn();

  // O titular é sempre a conta em sessão (o pagador). Quem entrou por e-mail (OTP/Google) tem o
  // e-mail travado; quem entrou por telefone não tem e-mail na conta e informa aqui.
  const loggedInWithEmail = !!session?.email;

  // Bloco "Seus dados" (titular = pagador).
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [phone, setPhone] = React.useState<string | undefined>(undefined);
  const [email, setEmail] = React.useState(customerEmail ?? "");
  const [termsOpen, setTermsOpen] = React.useState(false);

  // Bloco passageiro (reserva pra outra pessoa) → só nome e telefone; ele não paga.
  const [forOther, setForOther] = React.useState(!!(passengerFirstName || passengerLastName));
  // Oferta é opt-in: nasce desmarcada (Política de Privacidade v3, consentimento).
  const [querOfertas, setQuerOfertas] = React.useState(false);
  const [flight, setFlight] = React.useState(flightNumber ?? "");
  const [otherFirstName, setOtherFirstName] = React.useState(passengerFirstName ?? "");
  const [otherLastName, setOtherLastName] = React.useState(passengerLastName ?? "");
  const [otherPhone, setOtherPhone] = React.useState<string | undefined>(
    passengerPhone ?? undefined,
  );

  const initialized = React.useRef(false);
  React.useEffect(() => {
    if (!initialized.current && profileQ.data) {
      setFirstName(profileQ.data.first_name ?? "");
      setLastName(profileQ.data.last_name ?? "");
      // Telefone da conta (auth.users), se houver; senão a dica não-verificada guardada no perfil.
      const prefs = profileQ.data.preferences as {
        unverified_phone_hint?: string;
        unverified_email_hint?: string;
      } | null;
      setPhone(session?.phone ?? prefs?.unverified_phone_hint ?? undefined);
      // Quem entrou por telefone não tem e-mail na conta: a dica da compra anterior evita digitar
      // de novo. O booking (customerEmail) vence, porque é desta reserva.
      if (!session?.email && !customerEmail && prefs?.unverified_email_hint) {
        setEmail(prefs.unverified_email_hint);
      }
      initialized.current = true;
    }
  }, [profileQ.data, session?.phone, session?.email, customerEmail]);

  if (!session) return null;
  if (profileQ.isLoading) return <Skeleton className="h-64 w-full" />;

  async function handleNext(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;

    const validationError = validateStep1Identity({
      firstName,
      lastName,
      phone,
      email,
      loggedInWithEmail,
      forOther,
      otherFirstName,
      otherLastName,
      otherPhone,
    });
    if (validationError) {
      toast.error(validationError);
      return;
    }

    try {
      const tasks: Promise<unknown>[] = [];

      const titularFirst = firstName.trim();
      const titularLast = lastName.trim();
      // Mantém o profiles atualizado (fonte de pré-preenchimento das próximas reservas).
      if (
        titularFirst !== (profileQ.data?.first_name ?? "") ||
        titularLast !== (profileQ.data?.last_name ?? "")
      ) {
        tasks.push(
          updateProfile.mutateAsync({
            id: session.userId,
            first_name: titularFirst,
            last_name: titularLast,
          }),
        );
      }

      // Snapshot do PAGADOR (titular) no booking: é o que o pagamento e a nota vão usar.
      const titularEmail = loggedInWithEmail ? (session.email ?? null) : email.trim() || null;
      const titularPhone = phone ?? null;
      // Passageiro (opcional): só nome e telefone, pro voucher/aviso.
      const passFirst = forOther ? otherFirstName.trim() || null : null;
      const passLast = forOther ? otherLastName.trim() || null : null;
      const passPhone = forOther ? (otherPhone ?? null) : null;
      tasks.push(
        updateCustomer.mutateAsync({
          bookingId,
          customer_first_name: titularFirst,
          customer_last_name: titularLast,
          customer_phone: titularPhone,
          customer_email: titularEmail,
          passenger_first_name: passFirst,
          passenger_last_name: passLast,
          passenger_phone: passPhone,
          ...(fareTier === "superflex" ? { flight_number: flight.trim() ? flight.trim().toUpperCase() : null } : {}),
        }),
      );

      await Promise.all(tasks);

      // Lembrar o telefone como dica de pré-preenchimento (não credencial): se a conta ainda não tem
      // telefone verificado, guarda (best-effort). O pedido segue com o telefone no snapshot do booking.
      if (!session.phone && titularPhone) {
        try {
          await attachPhone.mutateAsync({ phone: titularPhone });
        } catch {
          // não bloqueia o checkout
        }
      }
      // Idem para o e-mail de quem entrou por telefone (16/09/2026): dica, não credencial.
      if (!loggedInWithEmail && titularEmail) {
        try {
          await setEmailHint.mutateAsync({ email: titularEmail });
        } catch {
          // não bloqueia o checkout
        }
      }

      // Registra o aceite explícito dos Termos (server-authoritative, RFN005/LGPD) antes de avançar.
      await acceptTerms.mutateAsync({ booking_code: bookingCode });
      if (querOfertas) {
        try {
          await registrarOptIn.mutateAsync({ bookingCode });
        } catch {
          // não bloqueia o checkout
        }
      }
      onNext();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar dados");
    }
  }

  const busy = updateProfile.isPending || updateCustomer.isPending || acceptTerms.isPending;

  return (
    <form id="checkout-step-form" onSubmit={handleNext} className="space-y-6">
      <div className="space-y-2">
        <h2 className="text-display-sm text-ink">Identificação</h2>
        <p className="text-body-md text-muted">Confirme seus dados antes de prosseguir.</p>
      </div>

      <div className="space-y-4 rounded-md border border-hairline bg-canvas p-5">
        <p className="text-body-sm font-semibold text-ink">Seus dados</p>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="id-first-name">Nome</Label>
            <Input
              id="id-first-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Nome"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="id-last-name">Sobrenome</Label>
            <Input
              id="id-last-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Sobrenome"
              required
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="id-email">E-mail</Label>
          {loggedInWithEmail ? (
            <Input id="id-email" type="email" value={session.email ?? ""} disabled />
          ) : (
            <Input
              id="id-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              autoComplete="email"
              required
            />
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="id-phone">Telefone</Label>
          <PhoneField
            id="id-phone"
            value={phone}
            onChange={setPhone}
            required
            aria-describedby="id-phone-help"
          />
          <span id="id-phone-help" className="text-caption-sm text-muted">
            Pra avisar sobre a sua reserva.
          </span>
        </div>

        {fareTier === "superflex" && (
          <div className="flex flex-col gap-1.5 border-t border-hairline pt-4">
            <Label htmlFor="id-flight">Número do voo (opcional)</Label>
            <Input
              id="id-flight"
              value={flight}
              onChange={(e) => setFlight(e.target.value)}
              placeholder="LA3456"
              maxLength={16}
              autoCapitalize="characters"
            />
            <span className="text-caption text-muted">
              Com a Superflex, se o voo atrasar você estende a saída em até 24h sem custo. O número
              agiliza na hora de acionar.
            </span>
          </div>
        )}

        <label className="flex cursor-pointer items-center gap-3 border-t border-hairline pt-4">
          <input
            type="checkbox"
            checked={forOther}
            onChange={(e) => setForOther(e.target.checked)}
            className="h-4 w-4 rounded border-hairline accent-mp-indigo"
          />
          <span className="text-body-md text-ink">A reserva é para outra pessoa</span>
        </label>

        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={querOfertas}
            onChange={(e) => setQuerOfertas(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-hairline accent-mp-indigo"
          />
          <span className="text-body-md text-ink">
            Quero receber ofertas da Movepark por e-mail e WhatsApp. Dá para sair quando quiser.
          </span>
        </label>
      </div>

      {forOther && (
        <div className="space-y-4 rounded-md border border-hairline bg-canvas p-5">
          <p className="text-body-sm text-muted">
            Quem vai usar a vaga. O pagamento e a nota continuam no seu nome.
          </p>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="other-first-name">Nome do passageiro</Label>
              <Input
                id="other-first-name"
                value={otherFirstName}
                onChange={(e) => setOtherFirstName(e.target.value)}
                placeholder="Nome"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="other-last-name">Sobrenome do passageiro</Label>
              <Input
                id="other-last-name"
                value={otherLastName}
                onChange={(e) => setOtherLastName(e.target.value)}
                placeholder="Sobrenome"
                required
              />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="other-phone">Telefone do passageiro</Label>
            <PhoneField id="other-phone" value={otherPhone} onChange={setOtherPhone} />
          </div>
        </div>
      )}

      {/* Aceite por clickwrap: quem registra o aceite é o submit (a RPC
          `record_terms_acceptance`, com versão do documento, data e IP), não um
          checkbox. A caixa marcável só travava o botão sem acrescentar prova, e
          travava diferente em cada breakpoint: no desktop o botão ficava
          `disabled` e mudo, no mobile a barra fixa submetia e caía no balão
          nativo do navegador. O aviso fica colado no botão porque é isso que dá
          ao cliente a chance de conhecer o conteúdo antes de contratar. */}
      <p className="text-body-sm text-muted">
        Ao continuar, você aceita os{" "}
        <button
          type="button"
          onClick={() => setTermsOpen(true)}
          className="font-semibold text-ink underline hover:text-mp-primary"
        >
          Termos e Condições
        </button>
        .
      </p>

      <LegalDocumentModal
        slug="terms"
        title="Termos e Condições"
        open={termsOpen}
        onOpenChange={setTermsOpen}
      />

      {/* Botão desktop; no mobile a barra fixa do checkout.tsx submete o form */}
      <div className="hidden justify-end desktop:flex">
        <Button type="submit" disabled={busy}>
          {busy ? "Salvando…" : "Continuar"}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </form>
  );
}
