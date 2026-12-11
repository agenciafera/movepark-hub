import * as React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { toast } from "sonner";
import { ArrowLeft, ChatCircle, Envelope } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PhoneField } from "@/components/ui/phone-field";
import { isValidPhoneNumber, formatPhoneNumberIntl } from "react-phone-number-input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { OtpInput } from "@/components/ui/otp-input";
import { Wordmark } from "@/components/shared/Brand";
import { GoogleButton } from "@/auth/GoogleButton";
import { useAuth } from "@/auth/context";
import { postLoginPath } from "@/auth/postLoginRedirect";

type Mode = "choice" | "email" | "email-code" | "phone" | "phone-code";

const RESEND_SECONDS = 30;

export default function LoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next");
  // Veio de uma ação que exige conta de cliente (o "Reservar agora") estando logado em
  // operador ou hub_admin. Sem esta marca o efeito abaixo devolveria a pessoa pro `next`
  // no mesmo instante, e ela ficaria presa no vaivém sem entender por quê.
  const trocandoConta = params.get("trocar") === "1";
  const {
    session,
    effectiveRole,
    sendEmailOtp,
    verifyEmailOtp,
    sendWhatsappOtp,
    verifyPhoneOtp,
  } = useAuth();

  const [mode, setMode] = React.useState<Mode>("choice");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState<string | undefined>(undefined);
  const [code, setCode] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [resendIn, setResendIn] = React.useState(0);

  const contaNaoReserva = trocandoConta && !!session && effectiveRole !== "customer";

  React.useEffect(() => {
    if (!session || !effectiveRole) return;
    // Conta logada que não reserva: fica na tela pra entrar com outra. Quando a nova sessão
    // é de cliente, o efeito roda de novo e o redirect acontece normalmente.
    if (trocandoConta && effectiveRole !== "customer") return;
    // Login universal: detecta o role e manda pro destino certo (next tem prioridade).
    navigate(postLoginPath(effectiveRole, next, session.platformScopes), { replace: true });
  }, [session, effectiveRole, navigate, next, trocandoConta]);

  React.useEffect(() => {
    if (resendIn <= 0) return;
    const t = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [resendIn]);

  function backToChoice() {
    setMode("choice");
    setCode("");
  }

  async function handleSendEmail() {
    if (!email.includes("@")) {
      toast.error("E-mail inválido");
      return;
    }
    setSubmitting(true);
    try {
      await sendEmailOtp(email.trim().toLowerCase());
      setMode("email-code");
      setResendIn(RESEND_SECONDS);
      setCode("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar código");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyEmail(token: string) {
    setSubmitting(true);
    try {
      await verifyEmailOtp(email.trim().toLowerCase(), token);
      toast.success("Tudo certo, entrando…");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Código inválido");
      setCode("");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendPhone() {
    if (!phone || !isValidPhoneNumber(phone)) {
      toast.error("Número inválido");
      return;
    }
    setSubmitting(true);
    try {
      await sendWhatsappOtp(phone);
      setMode("phone-code");
      setResendIn(RESEND_SECONDS);
      setCode("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar código");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyPhone(token: string) {
    if (!phone) return;
    setSubmitting(true);
    try {
      await verifyPhoneOtp(phone, token);
      toast.success("Tudo certo, entrando…");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Código inválido");
      setCode("");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    if (mode === "email-code") await handleSendEmail();
    if (mode === "phone-code") await handleSendPhone();
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-soft-gradient px-4 py-12">
      {/* Sem title próprio a página herdava o "Movepark Hub" do `defaultTitle`, o mesmo do
          /operator, e a auditoria do Semrush acusava title duplicado (Conteúdo 65). */}
      <Helmet>
        <title>Entrar | Movepark</title>
      </Helmet>
      <Link
        to="/"
        aria-label="Ir para a página inicial da Movepark"
        className="mb-8 flex flex-col items-center gap-1 transition-opacity hover:opacity-80"
      >
        <Wordmark height={22} />
        <span className="text-[11px] font-bold uppercase tracking-[0.4px] text-muted-steel">
          Hub
        </span>
      </Link>
      <Card className="w-full max-w-md">
        <CardHeader>
          {mode !== "choice" && (
            <button
              type="button"
              onClick={backToChoice}
              className="mb-2 inline-flex items-center gap-1 text-body-sm text-muted hover:text-ink"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </button>
          )}
          <CardTitle className="text-display-md">
            {mode === "choice" && "Entre na Movepark"}
            {mode === "email" && "Entrar com e-mail"}
            {mode === "email-code" && "Confirme o código"}
            {mode === "phone" && "Entrar com WhatsApp"}
            {mode === "phone-code" && "Confirme o código"}
          </CardTitle>
          <CardDescription>
            {mode === "choice" &&
              (contaNaoReserva ? (
                <>
                  A conta <span className="text-ink">{session?.email ?? session?.phone}</span>{" "}
                  não faz reservas. Entre com uma conta de cliente pra continuar.
                </>
              ) : (
                "Reserve em segundos. Sem senha."
              ))}
            {mode === "email" && "Mandamos um código de 6 dígitos pro e-mail."}
            {mode === "email-code" && (
              <>
                Digite o código que enviamos pra{" "}
                <span className="text-ink">{email}</span>.
              </>
            )}
            {mode === "phone" && "Mandamos o código pelo WhatsApp."}
            {mode === "phone-code" && (
              <>
                Código enviado pelo WhatsApp pra{" "}
                <span className="text-ink">
                  {phone ? formatPhoneNumberIntl(phone) : ""}
                </span>
                .
              </>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {mode === "choice" && (
            <div className="space-y-3">
              <GoogleButton />
              <div className="flex items-center gap-3 text-caption-sm text-muted">
                <span className="h-px flex-1 bg-hairline" />
                <span>ou</span>
                <span className="h-px flex-1 bg-hairline" />
              </div>
              <Button
                type="button"
                variant="secondary"
                className="w-full justify-center gap-2"
                onClick={() => setMode("email")}
              >
                <Envelope className="h-4 w-4" />
                Entrar com e-mail
              </Button>
              <Button
                type="button"
                variant="secondary"
                className="w-full justify-center gap-2"
                onClick={() => setMode("phone")}
              >
                <ChatCircle className="h-4 w-4" />
                Entrar com WhatsApp
              </Button>
              <p className="pt-2 text-center text-caption-sm text-muted">
                Ao continuar você aceita os Termos e a Política de privacidade.
              </p>
            </div>
          )}

          {mode === "email" && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                handleSendEmail();
              }}
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  required
                />
              </div>
              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? "Enviando…" : "Enviar código"}
              </Button>
            </form>
          )}

          {mode === "phone" && (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                handleSendPhone();
              }}
            >
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="phone">WhatsApp</Label>
                <PhoneField
                  id="phone"
                  value={phone}
                  onChange={setPhone}
                  autoFocus
                  required
                />
                <span className="text-caption-sm text-muted">
                  Escolhe o país e digita seu número. O código vem pelo WhatsApp.
                </span>
              </div>
              <Button type="submit" disabled={submitting} className="w-full">
                {submitting ? "Enviando…" : "Enviar código"}
              </Button>
            </form>
          )}

          {(mode === "email-code" || mode === "phone-code") && (
            <div className="space-y-5">
              <OtpInput
                value={code}
                onChange={setCode}
                disabled={submitting}
                onComplete={(v) =>
                  mode === "email-code"
                    ? handleVerifyEmail(v)
                    : handleVerifyPhone(v)
                }
              />
              <Button
                type="button"
                onClick={() =>
                  mode === "email-code"
                    ? handleVerifyEmail(code)
                    : handleVerifyPhone(code)
                }
                disabled={submitting || code.length < 6}
                className="w-full"
              >
                {submitting ? "Verificando…" : "Verificar"}
              </Button>
              <div className="text-center text-body-sm text-muted">
                {resendIn > 0 ? (
                  <>Não chegou? Reenviar em {resendIn}s</>
                ) : (
                  <button
                    type="button"
                    onClick={handleResend}
                    className="text-ink underline hover:no-underline"
                  >
                    Reenviar código
                  </button>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-1 text-body-sm text-muted no-underline hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para o início
      </Link>
    </div>
  );
}
