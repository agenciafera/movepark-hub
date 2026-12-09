import * as React from "react";
import {
  createPaymentsClient,
  type GooglePayConfig,
  type GooglePaymentsClient,
  isGooglePayCancel,
  isReadyToPayRequest,
  loadGooglePayScript,
  paymentDataRequest,
  readPaymentData,
} from "@/lib/google-pay";

type Props = {
  config: GooglePayConfig;
  /** Valor final da parcela escolhida (com juros, se houver), em centavos. */
  totalCents: number;
  disabled?: boolean;
  onPaymentData: (data: NonNullable<ReturnType<typeof readPaymentData>>) => void;
  onError: (message: string) => void;
};

/**
 * Botão oficial do Google Pay (gerado pelo `pay.js`, como as regras de marca do Google exigem). Só
 * aparece se o navegador tem a carteira pronta; sem ela, não ocupa espaço nenhum.
 */
export function GooglePayButton({ config, totalCents, disabled, onPaymentData, onError }: Props) {
  const host = React.useRef<HTMLDivElement>(null);
  const client = React.useRef<GooglePaymentsClient | null>(null);
  const [pronto, setPronto] = React.useState(false);
  // O clique do botão do Google é registrado uma vez; o valor e as funções mudam depois.
  const atual = React.useRef({ totalCents, disabled, onPaymentData, onError });
  atual.current = { totalCents, disabled, onPaymentData, onError };

  React.useEffect(() => {
    let vivo = true;
    loadGooglePayScript()
      .then(async () => {
        const c = createPaymentsClient(config);
        const { result } = await c.isReadyToPay(isReadyToPayRequest(config));
        if (!vivo || !result || !host.current) return;
        client.current = c;
        const botao = c.createButton({
          buttonColor: "black",
          buttonType: "pay",
          buttonSizeMode: "fill",
          buttonLocale: "pt",
          onClick: async () => {
            const { totalCents: valor, disabled: travado } = atual.current;
            if (travado || !client.current) return;
            try {
              const resposta = await client.current.loadPaymentData(paymentDataRequest(config, valor));
              const dados = readPaymentData(resposta);
              if (!dados) {
                atual.current.onError("O Google Pay não devolveu o cartão. Tente de novo ou use o cartão.");
                return;
              }
              atual.current.onPaymentData(dados);
            } catch (err) {
              if (isGooglePayCancel(err)) return;
              atual.current.onError("Não deu para abrir o Google Pay. Use o cartão ou o PIX.");
            }
          },
        });
        host.current.replaceChildren(botao);
        setPronto(true);
      })
      .catch(() => {
        // Sem script ou sem carteira: o botão só não aparece. O cartão e o PIX seguem na tela.
      });
    return () => {
      vivo = false;
    };
  }, [config]);

  return (
    <div className={pronto ? "space-y-4" : "hidden"} data-testid="google-pay">
      <div className="flex items-center gap-3 text-caption-sm text-muted" aria-hidden>
        <span className="h-px flex-1 bg-hairline" />
        ou
        <span className="h-px flex-1 bg-hairline" />
      </div>
      <div ref={host} className={disabled ? "pointer-events-none h-12 opacity-60" : "h-12"} />
    </div>
  );
}
