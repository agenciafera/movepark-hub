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
import {
  STEP1_FIELDS,
  STEP1_FIELD_MESSAGES,
  step1IdentityFieldErrors,
  validateStep1Identity,
  type Step1Field,
  type Step1FieldErrors,
} from "./checkout.logic";
import { FieldError } from "./FieldError";
import { focusField } from "./fieldFocus";

/** Id do input de cada campo: é para onde o foco vai e de onde sai o id da mensagem de erro. */
const FIELD_IDS: Record<Step1Field, string> = {
  firstName: "id-first-name",
  lastName: "id-last-name",
  email: "id-email",
  phone: "id-phone",
  otherFirstName: "other-first-name",
  otherLastName: "other-last-name",
  otherPhone: "other-phone",
};
const errorId = (field: Step1Field) => `${FIELD_IDS[field]}-error`;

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
  // Erro por campo, mostrado embaixo dele. Só aparece depois de um clique em Continuar e some
  // quando o cliente mexe no campo: nada é validado enquanto ele digita.
  const [errors, setErrors] = React.useState<Step1FieldErrors>({});
  function clearError(field: Step1Field) {
    setErrors((atual) => {
      if (!atual[field]) return atual;
      const resto = { ...atual };
      delete resto[field];
      return resto;
    });
  }

  // Bloco passageiro (reserva pra outra pessoa) → só nome e telefone; ele não paga.
  const [forOther, setForOther] = React.useState(!!(passengerFirstName || passengerLastName));
  // Oferta é opt-in: nasce desmarcada (Política de Privacidade v3, consentimento).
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

    const input = {
      firstName,
      lastName,
      phone,
      email,
      loggedInWithEmail,
      forOther,
      otherFirstName,
      otherLastName,
      otherPhone,
    };
    // Quem decide é a mesma `validateStep1Identity` de sempre; os erros por campo saem das mesmas
    // condições e só dizem ONDE está o problema.
    const validationError = validateStep1Identity(input);
    const fieldErrors = step1IdentityFieldErrors(input);
    // O formulário é `noValidate` para o clique chegar aqui em vez de parar no balão do
    // navegador. O veredito do navegador continua valendo (`required` e `type="email"`): o que
    // ele barrava antes segue barrado, só que com a mensagem embaixo do campo. Sem isto, um
    // e-mail que o navegador recusa e a regra daqui aceita ("a@b..com") passaria a entrar.
    for (const field of STEP1_FIELDS) {
      if (fieldErrors[field]) continue;
      const el = document.getElementById(FIELD_IDS[field]) as HTMLInputElement | null;
      if (el && el.willValidate !== false && el.validity && !el.validity.valid) {
        fieldErrors[field] = STEP1_FIELD_MESSAGES[field];
      }
    }
    const primeiro = STEP1_FIELDS.find((field) => fieldErrors[field]);
    if (validationError || primeiro) {
      setErrors(fieldErrors);
      if (primeiro) focusField(document.getElementById(FIELD_IDS[primeiro]));
      return;
    }
    setErrors({});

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
      // Aceite de avisos e ofertas por e-mail e WhatsApp, informado na linha abaixo do formulário
      // (regra de 03/12/2026, docs/specs/whatsapp-meta-templates.md D2). Quem já pediu para sair
      // continua fora: o banco não reverte a escolha.
      try {
        await registrarOptIn.mutateAsync({ bookingCode });
      } catch {
        // não bloqueia o checkout
      }
      onNext();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar dados");
    }
  }

  const busy = updateProfile.isPending || updateCustomer.isPending || acceptTerms.isPending;

  return (
    <form id="checkout-step-form" onSubmit={handleNext} noValidate className="space-y-6">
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
              onChange={(e) => {
                setFirstName(e.target.value);
                clearError("firstName");
              }}
              placeholder="Nome"
              required
              aria-invalid={errors.firstName ? true : undefined}
              aria-describedby={errors.firstName ? errorId("firstName") : undefined}
            />
            <FieldError id={errorId("firstName")} message={errors.firstName} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="id-last-name">Sobrenome</Label>
            <Input
              id="id-last-name"
              value={lastName}
              onChange={(e) => {
                setLastName(e.target.value);
                clearError("lastName");
              }}
              placeholder="Sobrenome"
              required
              aria-invalid={errors.lastName ? true : undefined}
              aria-describedby={errors.lastName ? errorId("lastName") : undefined}
            />
            <FieldError id={errorId("lastName")} message={errors.lastName} />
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
              onChange={(e) => {
                setEmail(e.target.value);
                clearError("email");
              }}
              placeholder="seu@email.com"
              autoComplete="email"
              required
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? errorId("email") : undefined}
            />
          )}
          <FieldError id={errorId("email")} message={errors.email} />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="id-phone">Telefone</Label>
          <PhoneField
            id="id-phone"
            value={phone}
            onChange={(v) => {
              setPhone(v);
              clearError("phone");
            }}
            required
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={errors.phone ? `${errorId("phone")} id-phone-help` : "id-phone-help"}
          />
          <FieldError id={errorId("phone")} message={errors.phone} />
          <span id="id-phone-help" className="text-caption-sm text-muted">
            Pra avisar sobre a sua reserva, também pelo WhatsApp.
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
            onChange={(e) => {
              setForOther(e.target.checked);
              // Desmarcou: os campos do passageiro somem, e os erros deles vão junto.
              if (!e.target.checked) {
                clearError("otherFirstName");
                clearError("otherLastName");
                clearError("otherPhone");
              }
            }}
            className="h-4 w-4 rounded border-hairline accent-mp-indigo"
          />
          <span className="text-body-md text-ink">A reserva é para outra pessoa</span>
        </label>

        <p className="text-caption-sm text-muted" data-testid="aviso-ofertas">
          Você recebe avisos e ofertas da Movepark por e-mail e WhatsApp. Dá para sair quando quiser,
          na sua conta.
        </p>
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
                onChange={(e) => {
                  setOtherFirstName(e.target.value);
                  clearError("otherFirstName");
                }}
                placeholder="Nome"
                required
                aria-invalid={errors.otherFirstName ? true : undefined}
                aria-describedby={errors.otherFirstName ? errorId("otherFirstName") : undefined}
              />
              <FieldError id={errorId("otherFirstName")} message={errors.otherFirstName} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="other-last-name">Sobrenome do passageiro</Label>
              <Input
                id="other-last-name"
                value={otherLastName}
                onChange={(e) => {
                  setOtherLastName(e.target.value);
                  clearError("otherLastName");
                }}
                placeholder="Sobrenome"
                required
                aria-invalid={errors.otherLastName ? true : undefined}
                aria-describedby={errors.otherLastName ? errorId("otherLastName") : undefined}
              />
              <FieldError id={errorId("otherLastName")} message={errors.otherLastName} />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="other-phone">Telefone do passageiro</Label>
            <PhoneField
              id="other-phone"
              value={otherPhone}
              onChange={(v) => {
                setOtherPhone(v);
                clearError("otherPhone");
              }}
              aria-invalid={errors.otherPhone ? true : undefined}
              aria-describedby={errors.otherPhone ? errorId("otherPhone") : undefined}
            />
            <FieldError id={errorId("otherPhone")} message={errors.otherPhone} />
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
