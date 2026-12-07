import * as React from "react";

/**
 * Zona de CTA: o pedaço da tela que a bolinha do WhatsApp não pode cobrir.
 *
 * A bolinha é fixa no canto inferior direito, e o botão "Reservar agora" do card de reserva
 * mora exatamente ali no celular e, no desktop, no card lateral. Nas gravações do Clarity a
 * pílula ficava em cima do botão na hora da decisão, e o relato do time foi o mesmo. A regra
 * agora é uma só: enquanto um CTA de reserva está na tela, a bolinha cede a vez.
 *
 * Quem tem um CTA marca a própria região com `useZonaDeCta(ref)`. O hook observa o elemento
 * com `IntersectionObserver` e, enquanto qualquer zona estiver visível, deixa o `<html>`
 * marcado com `data-cta-reserva`. A bolinha lê a marca por CSS (ver `WhatsappBubble.tsx`):
 * no desktop vai para o canto esquerdo e encolhe; no celular some, porque o card já traz o
 * contato. Mesmo desenho de `--sticky-bar-space`: quem publica não sabe quem lê, e a bolinha
 * não precisa saber em que página está.
 *
 * O contador existe porque a ficha monta dois cards (o do celular e o do desktop, um deles
 * escondido por CSS) e um deles pode sair da tela enquanto o outro continua nela.
 */
export const ATRIBUTO_CTA_RESERVA = "data-cta-reserva";

let zonasVisiveis = 0;

function publicar() {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  if (zonasVisiveis > 0) html.setAttribute(ATRIBUTO_CTA_RESERVA, "");
  else html.removeAttribute(ATRIBUTO_CTA_RESERVA);
}

/** Só para teste: zera o contador entre casos. */
export function zerarZonasDeCta() {
  zonasVisiveis = 0;
  publicar();
}

export function useZonaDeCta(ref: React.RefObject<HTMLElement | null>) {
  React.useEffect(() => {
    const alvo = ref.current;
    if (!alvo || typeof IntersectionObserver === "undefined") return;

    let contada = false;
    const obs = new IntersectionObserver(([entrada]) => {
      const visivel = entrada.isIntersecting;
      if (visivel === contada) return;
      contada = visivel;
      zonasVisiveis += visivel ? 1 : -1;
      publicar();
    });
    obs.observe(alvo);

    return () => {
      obs.disconnect();
      if (contada) {
        zonasVisiveis -= 1;
        publicar();
      }
    };
  }, [ref]);
}
