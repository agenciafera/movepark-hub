import * as React from "react";
import { WhatsappMark } from "@/components/shared/SocialMarks";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { ATRIBUTO_CTA_RESERVA } from "./zonaDeCta";
import { MENSAGEM_DA_BOLINHA, linkDoWhatsappDoSite } from "./whatsappDoSite";

/**
 * Bolinha de WhatsApp do consumer, com a Mia.
 *
 * Ocupa o canto que era do assistente do site (`ChatWidget`), que saiu de cena
 * enquanto a equipe atende no WhatsApp. É um link, não um botão: abre a conversa
 * no app instalado ou no WhatsApp Web, e o visitante já chega com a mensagem
 * escrita, então a equipe sabe de onde veio o contato.
 *
 * O número mora só em `@/lib/suporte`, junto com o da página de contato e o do
 * rodapé dos e-mails. Não copie o número para cá.
 *
 * A distância do rodapé soma `--sticky-bar-space` (ver `index.css`), a altura
 * que a `ListingStickyBar` publica em runtime enquanto está montada: a bolinha
 * sobe pra não cobrir a barra de preço da página da unidade e desce sozinha
 * quando a barra some, sem depender de saber em qual página está.
 *
 * **Ela nunca disputa com o botão de reservar** (07/12/2026). Nas gravações do
 * Clarity a pílula ficava em cima do "Reservar agora" na hora da decisão. Quem tem
 * um CTA de reserva marca a região com `useZonaDeCta`, e enquanto ela está na tela
 * o `<html>` carrega `data-cta-reserva`. A bolinha lê a marca e cede a vez: no
 * desktop encolhe e vai para o canto esquerdo (o card fica à direita); no celular
 * some, porque o card já traz o contato na própria linha.
 *
 * **Ela encolhe depois de lida.** A promessa ("Reserva rápida em menos de 1min")
 * faz sentido na chegada; depois de 8 segundos, ou do primeiro rolar de tela, a
 * pessoa já leu, e a pílula vira só o mascote com a marca. Passar o mouse ou focar
 * expande de novo. Peça grande que insiste cansa em página longa.
 *
 * O glifo é a marca do WhatsApp (`WhatsappMark`), e não o `WhatsappLogo` do
 * Phosphor: aqui o desenho precisa ser reconhecido como o app, e não como a
 * interpretação do icon set. Mesma regra que já vale para as redes sociais. Ele
 * fica visível em toda largura, inclusive no celular, justamente porque é ele
 * que diz para onde o clique leva.
 *
 * A pílula é violeta, e não mais o verde do WhatsApp. O verde estava aqui para
 * fazer a bolinha ser lida como o app antes de qualquer rótulo, e esse trabalho
 * passou para duas coisas mais fortes: a marca do WhatsApp segue à mostra, e o
 * mascote chega dentro de um balão verde. Com a pílula verde o balão do mascote
 * sumia dentro dela, que é o que fazia perder o desenho. Fora daqui, cor de fora
 * da paleta continua proibida.
 *
 * O anel branco continua: ele é o que descola a peça de foto escura, que é o
 * fundo dela na hero da home e na galeria da unidade.
 */

/**
 * A promessa fica em texto, e não queimada no PNG do mascote.
 *
 * Texto dentro de imagem não é lido por leitor de tela, não é indexado e obriga
 * um render novo a cada ajuste de copy. A arte carrega só a sensação de
 * velocidade, e a frase vive no DOM.
 */
const PROMESSA = "Reserva rápida em menos de 1min";

/** Quanto tempo a promessa fica aberta antes de a pílula encolher. */
const TEMPO_DE_LEITURA_MS = 8000;
/** Rolou mais que isto e a pessoa já passou da chegada. */
const ROLAGEM_DE_LEITURA_PX = 240;

/** `true` enquanto algum CTA de reserva está na tela (marca no `<html>`, ver `zonaDeCta.ts`). */
function useCtaDeReservaVisivel(): boolean {
  const [visivel, setVisivel] = React.useState(false);
  React.useEffect(() => {
    const html = document.documentElement;
    const ler = () => setVisivel(html.hasAttribute(ATRIBUTO_CTA_RESERVA));
    ler();
    const obs = new MutationObserver(ler);
    obs.observe(html, { attributes: true, attributeFilter: [ATRIBUTO_CTA_RESERVA] });
    return () => obs.disconnect();
  }, []);
  return visivel;
}

/** `true` depois que a promessa teve tempo de ser lida (tempo ou rolagem). */
function usePromessaLida(): boolean {
  const [lida, setLida] = React.useState(false);
  React.useEffect(() => {
    const timer = window.setTimeout(() => setLida(true), TEMPO_DE_LEITURA_MS);
    const aoRolar = () => {
      if (window.scrollY > ROLAGEM_DE_LEITURA_PX) setLida(true);
    };
    aoRolar();
    window.addEventListener("scroll", aoRolar, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", aoRolar);
    };
  }, []);
  return lida;
}

export function WhatsappBubble() {
  const ctaVisivel = useCtaDeReservaVisivel();
  const lida = usePromessaLida();
  const isMobile = useIsMobile();
  const [emFoco, setEmFoco] = React.useState(false);

  // Compacta depois de lida, ou sempre que um CTA de reserva está na tela; o
  // mouse ou o foco reabrem a promessa.
  const compacta = (lida || ctaVisivel) && !emFoco;
  // No celular o CTA ocupa a largura toda e o card já traz o contato: a bolinha some.
  const escondida = ctaVisivel && isMobile;
  // No desktop o card de reserva fica à direita: a bolinha troca de canto.
  const naEsquerda = ctaVisivel && !isMobile;

  return (
    <a
      href={linkDoWhatsappDoSite(MENSAGEM_DA_BOLINHA)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${PROMESSA}. Falar com a Movepark no WhatsApp`}
      data-compacta={compacta ? "" : undefined}
      onMouseEnter={() => setEmFoco(true)}
      onMouseLeave={() => setEmFoco(false)}
      onFocus={() => setEmFoco(true)}
      onBlur={() => setEmFoco(false)}
      className={cn(
        "fixed z-50",
        naEsquerda ? "left-4 tablet:left-6" : "right-4 tablet:right-6",
        "bottom-[calc(1rem+var(--sticky-bar-space)+var(--safe-bottom))] tablet:bottom-[calc(1.5rem+var(--sticky-bar-space)+var(--safe-bottom))]",
        "flex h-14 items-center gap-1.5 rounded-full pl-1 pr-2.5",
        // Aberta, no tablet pra cima, a pílula ganha o texto da promessa.
        !compacta && "tablet:h-auto tablet:gap-3 tablet:py-3 tablet:pl-3 tablet:pr-5",
        "bg-mp-primary text-white shadow-lg ring-4 ring-white/70",
        // Some quando o visitante veio do site de um parceiro (`data-canal-parceiro`
        // no <html>, marcado pelo script do `index.html` antes do paint). Pedido da
        // Pare Seguro: a bolinha da Movepark disputava a venda que ela trouxe.
        "[[data-canal-parceiro]_&]:hidden",
        // Cede a vez ao botão de reservar no celular (ver o cabeçalho).
        escondida && "invisible pointer-events-none",
        // O que flutua é `transform`, nunca `bottom`. Animar `bottom` aqui topou
        // com um bug de motor de renderização (ele depende de `--sticky-bar-space`,
        // um calc com var(), e a transição travava numa posição intermediária
        // errada em vez de assentar no valor final). `transform` não tem esse
        // problema e ainda resolve na GPU, sem relayout.
        "animate-mia-flutuar motion-reduce:animate-none",
        // Sem `duration-*` aqui. Esta versão do Tailwind emite DUAS regras para
        // `duration-200`, e a segunda é `animation-duration: 200ms`: ela vem depois
        // de `.animate-mia-flutuar` na folha e sequestra a duração da animação, que
        // caía de 3,4s para 0,2s e virava um tremor. Travado em teste.
        "transition-colors hover:bg-mp-primary-active",
        // O foco por teclado precisa aparecer sobre o violeta, então o anel é escuro.
        "outline-none focus-visible:ring-4 focus-visible:ring-mp-navy",
      )}
    >
      {/* O que vende altura é a sombra reagindo, não o sobe e desce sozinho: ela
          encolhe e clareia na subida. Sem isso o olho lê "deslizando". */}
      <span
        aria-hidden
        className="animate-mia-sombra pointer-events-none absolute -bottom-2.5 left-1/2 h-2.5 w-[70%] -translate-x-1/2 rounded-[50%] bg-mp-navy/30 blur-[6px] motion-reduce:animate-none"
      />
      {/* Decorativa de propósito: o nome acessível do link já traz a frase inteira,
          e descrever o mascote de novo faria o leitor de tela repetir. A defasagem
          negativa faz ele chegar depois da pílula, o que tira o ar de peça única
          mexendo em bloco. */}
      <img
        src="/images/mia-whatsapp.webp"
        alt=""
        width={640}
        height={644}
        className={cn(
          "animate-mia-mascote -mb-1.5 -mt-5 w-[52px] motion-reduce:animate-none",
          !compacta && "tablet:-mb-4 tablet:-mt-[34px] tablet:w-[72px]",
        )}
      />
      <span
        className={cn("hidden whitespace-nowrap", !compacta && "tablet:flex tablet:flex-col")}
      >
        <span className="text-button-sm font-bold">Reserva rápida</span>
        <span className="text-caption-sm text-white/85">em menos de 1min</span>
      </span>
      <WhatsappMark className={cn("h-6 w-6", !compacta && "tablet:h-5 tablet:w-5")} />
    </a>
  );
}
