import { Outlet } from "react-router-dom";
import { ConsumerTopbar } from "./ConsumerTopbar";
import { ConsumerFooter } from "./ConsumerFooter";
import { ChatWidget } from "@/features/assistant/ChatWidget";
import { WhatsappBubble } from "@/features/support/WhatsappBubble";
import { assistenteDoSiteLigado } from "@/lib/features";
import { OgImage } from "@/lib/ogImage";
import { useLocation } from "react-router-dom";
import { LocaleProvider } from "@/lib/LocaleContext";
import { localeDoCaminho } from "@/lib/i18n";
import { useEffect, type ReactNode } from "react";
import { limparChegada } from "@/lib/utm";
import { ehFichaDeEstacionamento } from "./cascaDaFicha.logic";

/**
 * Cabeçalho (com a busca), conteúdo e rodapé: a casca de toda página do consumer.
 *
 * `semNavegacao` tira o cabeçalho e o rodapé e deixa só o conteúdo. É a ficha de unidade parceira
 * aberta por quem chegou pela origem do parceiro (hoje a Pare Seguro): sem a busca e sem os links
 * do rodapé, esse cliente não tem por onde ir para outro estacionamento no meio da compra. Quem
 * decide é `useFichaSemNavegacao`. O `<main>` fica na mesma posição nos dois casos de propósito:
 * a decisão chega depois da hidratação, e trocar de casca remontaria a ficha e apagaria as datas
 * que o cliente já escolheu.
 */
export function CascaDoConsumidor({
  children,
  semNavegacao = false,
}: {
  children: ReactNode;
  semNavegacao?: boolean;
}) {
  return (
    <>
      {!semNavegacao && <ConsumerTopbar />}
      <main className="flex-1">{children}</main>
      {!semNavegacao && <ConsumerFooter />}
    </>
  );
}

/**
 * Casca do consumer.
 *
 * Não há barra fixa embaixo. Ela existiu, e saiu: no mobile ocupava 64px fixos de
 * tela em toda página e a navegação ficava repartida entre ela e o header, o que
 * a avaliação de uso apontou como confuso. Hoje a navegação do mobile é uma só, a
 * aba lateral do canto superior direito, e ela vale logado e deslogado.
 */
export function ConsumerAppShell() {
  // O idioma mora AQUI, e não na página, porque o cabeçalho e o rodapé ficam fora do
  // `Outlet`: um provider dentro da página nunca os alcançaria, e o rodapé em inglês
  // continuaria dizendo "Dúvidas sobre estacionamento de aeroporto?". Vem do caminho,
  // que é o contrato da URL, e o default é português, então toda rota que ainda não
  // tem versão traduzida segue exatamente como hoje.
  const { pathname } = useLocation();
  const { locale } = localeDoCaminho(pathname);
  const ficha = ehFichaDeEstacionamento(pathname);
  // Fora da ficha o cliente está navegando pelo site: a chegada pelo parceiro acabou ali, e a
  // próxima ficha que ele abrir (até a do mesmo parceiro) mostra a navegação. Login e checkout
  // ficam fora deste shell, então a ida ao login e a volta do checkout não apagam nada.
  useEffect(() => {
    if (!ficha) limparChegada();
  }, [ficha, pathname]);
  return (
    <LocaleProvider locale={locale}>
      <div className="flex min-h-screen flex-col bg-canvas">
        {/* Imagem-padrão do card de compartilhamento. Cada página sobrescreve com a
          sua (o destino usa a hero, a unidade usa a foto); as que não têm imagem
          própria param de compartilhar sem card, que era o caso de quase todas. */}
        <OgImage area="marca" />
        {/* A ficha de estacionamento escolhe a própria casca (ver cascaDaFicha.logic.ts): sai sem
          cabeçalho e sem rodapé só a de unidade parceira aberta por quem chegou pela origem do
          parceiro; as outras chamam `CascaDoConsumidor`. */}
        {ficha ? (
          <Outlet />
        ) : (
          <CascaDoConsumidor>
            <Outlet />
          </CascaDoConsumidor>
        )}
        {/* Uma bolinha só nesse canto: as duas se sobreporiam. Hoje o canto é do
          WhatsApp, e o assistente volta com `VITE_WEB_ASSISTANT=on`. */}
        {assistenteDoSiteLigado() ? <ChatWidget /> : <WhatsappBubble />}
      </div>
    </LocaleProvider>
  );
}
