# Ficha da unidade no celular: cliques mortos e retomada da reserva

> **Origem:** diagnóstico de UX focado em receita de 03/12/2026 (Hub + GA4 + Clarity), hipóteses
> 3 e 4. Implementado em 07/12/2026. Esta spec registra o que mudou na ficha
> (`/estacionamentos/<destino>/<lote>`) e o que ficou de fora, para a próxima rodada não
> redescobrir o diagnóstico.

## O problema medido

Na ficha da Pare Seguro (GRU), a única com checkout no Hub em São Paulo, o Clarity de nov/2026
registrou no celular 879 sessões com 438 cliques mortos, 214 voltas rápidas e rolagem média de
44%. Da ficha para o passo seguinte iam 29% no celular contra 37% no computador. Os elementos
mais tocados sem resposta: dias e horários do calendário, o botão Aplicar, o preço e a linha
"N diárias", o selo "Vaga garantida" e as distâncias aos terminais.

No login, o `next` chegava sem as datas (`/login?next=/estacionamentos/.../pare-seguro?utm...`),
e quem perdia a intenção guardada no `sessionStorage` voltava para a ficha e escolhia tudo de
novo.

## O que mudou

| Elemento | Antes | Agora | Onde |
|---|---|---|---|
| Calendário no celular | Popover ancorado no campo, espremido no viewport | Folha em tela cheia (`Sheet side="bottom"`), campos de entrada e saída no topo, calendário com a largura toda e rodapé fixo | `DateRangePicker.tsx`, `useIsMobile()` em `src/hooks/useMediaQuery.ts` |
| Botão Aplicar | Apagado até a saída ser escolhida | Sempre ativo. Com só a entrada, responde com "Agora escolha a data de saída" (`role="status"`) e fica aberto; com as duas, fecha | `DateRangePicker.tsx` |
| Selos da barra de confiança | Texto sem ação | Botões que abrem a explicação num diálogo (garantia, cancelamento com link para `/cancelamento`, preço travado) | `ListingTrustBar.tsx` |
| Preço e "N diárias" no card | Texto sem ação | O bloco inteiro abre a tabela por duração (`PriceTableDialog`) | `ReservationCard.tsx` |
| Total no card e na barra fixa | "Total" | "Total · 3 diárias" | `ReservationCard.tsx`, `ListingStickyBar.tsx` |
| Distâncias aos terminais | Chips sem ação | Cada chip abre um diálogo com a distância em linha reta, a van (quando informada) e "Ver trajeto no Google Maps" da unidade até o terminal | `TerminalDistances.tsx`, `terminalDistances.logic.ts` |
| Distância e transfer no "em resumo" | Texto sem ação | Atalho "Ver como chegar" para `#como-chegar` | `FatosDaUnidade.tsx` |
| `next` do login | Só a ficha | Leva `from` e `to` (ISO) quando as duas datas estão escolhidas; a ficha reabre preenchida mesmo sem a intenção do storage | `reservation.logic.ts` (`loginGatePath`) |

Tudo isso vale nas duas famílias de unidade (ADR-009): a barra de confiança só existe com
`guaranteedSpot`, e o resto é fato da unidade ou interação local. O calendário em folha vale
também na busca (`SearchBarPill`), que usa o mesmo componente.

A folha em tela cheia é escolhida por JS (`useIsMobile`, abaixo do breakpoint `tablet` de
744px), e não por CSS, porque popover e folha são elementos diferentes. O hook começa em `false`
para bater com o HTML do SSG, então o primeiro render no celular ainda monta o popover fechado;
como o painel só abre no toque, ninguém vê a troca.

## A bolinha do WhatsApp cede a vez ao botão de reservar (07/12/2026)

A pílula fixa do WhatsApp ficava em cima do "Reservar agora" na hora da decisão, no desktop
(sobre o card lateral) e no celular (sobre o botão de largura total). Três camadas resolvem, e
nenhuma depende de a bolinha saber em que página está:

1. **Zona de CTA** (`src/features/support/zonaDeCta.ts`). Quem tem um botão de reservar marca a
   região com `useZonaDeCta(ref)`; um `IntersectionObserver` mantém `data-cta-reserva` no `<html>`
   enquanto qualquer zona está na tela (contador, porque a ficha monta dois cards). A bolinha lê a
   marca por `MutationObserver`: no desktop vai para o canto esquerdo e encolhe; no celular some
   (`invisible`), porque ali o CTA ocupa a largura toda. Mesmo desenho de `--sticky-bar-space`.
2. **Compacta depois de lida** (`WhatsappBubble.tsx`). A promessa "Reserva rápida em menos de
   1min" fica aberta por 8 s ou até o primeiro rolar além de 240 px; depois a pílula vira só o
   mascote com a marca. Mouse ou foco reabrem.
3. **Contato dentro do card** (`ReservationCard.tsx`). Uma linha discreta "Dúvida? Fale com a
   Movepark no WhatsApp" abaixo do selo, com a unidade já no texto da mensagem
   (`mensagemDoCard`). Só na unidade que fecha pelo Hub (ADR-009): na externa o atendimento é do
   estacionamento. A bolinha pode sumir sem tirar o canal de ninguém.

A barra fixa do celular (`ListingStickyBar`) não é zona: a bolinha já sobe por
`--sticky-bar-space` e não cobre o botão dela.

## O que ficou de fora (e por quê)

- **Checkout como convidado** (hipótese 3, esforço médio): guest checkout é v2 e exige decisão de
  produto sobre verificação de contato dentro do checkout (ADR-006).
- **Lembrete de reserva expirada e reaproveitar a reserva aberta do perfil** (hipótese 5): é
  backend (notificação + `create_booking_atomic`), não UX da ficha.
- **Transfer na barra de fatos como diálogo próprio**: o atalho para "Como chegar" já leva à van
  e ao mapa; um diálogo repetiria o bloco.

## Cobertura

`DateRangePicker.mobile.test.tsx` (folha, Aplicar sempre ativo, dica), `useMediaQuery.test.ts`,
`ListingTrustBar.test.tsx` (abre a explicação, link do cancelamento), `TerminalDistances.test.tsx`
(diálogo, trajeto), `terminalDistances.logic.test.ts`, `ListingStickyBar.test.tsx` (diárias),
`reservation.logic.test.ts` (`loginGatePath` com datas), `zonaDeCta.test.ts` (marca, contador,
desmontar), `WhatsappBubble.test.tsx` (esquerda e compacta no desktop, some no celular, reabre no
hover), `ReservationCard.test.tsx` (contato só na unidade do Hub). Conferido no browser em 375x812 em
07/12/2026.
