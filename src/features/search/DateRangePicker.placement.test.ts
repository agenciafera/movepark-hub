import { describe, expect, it } from "vitest";
import {
  PANEL_GAP,
  PANEL_SIZE_ESTIMATE,
  VIEWPORT_MARGIN,
  choosePanelPlacement,
  samePlacement,
  scrollToFitBelow,
  type Box,
  type PanelPlacement,
  type Size,
} from "./DateRangePicker.placement";

/**
 * Regressão de dez/2026: no card lateral da ficha o painel de datas (~490px) abria
 * sempre para baixo, com teto de altura, e o calendário aparecia cortado. Em 1366x768
 * e 1440x770 sobravam 28 dos 35 dias, em 1280x720 só 21, e com o campo perto da base
 * da janela, nenhum.
 *
 * As medidas abaixo são as do card real (campo de 348px de largura por 66px de
 * altura, colado à direita do conteúdo), tiradas no Chrome.
 */
const PANEL: Size = { width: 306, height: 490 };
const PANEL_SIX_WEEKS: Size = { width: 306, height: 534 };

const DESKTOPS: Size[] = [
  { width: 1366, height: 768 },
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 1440, height: 770 },
];

/** Campo de datas do card lateral, com o topo em `top`. */
function cardField(viewport: Size, top: number): Box {
  const right = Math.round(viewport.width / 2 + 564);
  return { top, bottom: top + 66, left: right - 348, right: Math.min(right, viewport.width - 24) };
}

/** Campo de datas da barra de busca, centralizado, com o topo em `top`. */
function searchField(viewport: Size, top: number, height = 72): Box {
  const left = Math.round(viewport.width / 2 - 170);
  return { top, bottom: top + height, left, right: left + 380 };
}

/** Retângulo que o painel ocupa na janela, do jeito que o Radix resolve a posição. */
function panelBox(p: PanelPlacement, anchor: Box, viewport: Size, panel: Size): Box {
  const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
  if (p.side === "left" || p.side === "right") {
    // De lado o painel alinha pelo topo do campo e desliza na vertical até caber.
    const top = clamp(anchor.top, VIEWPORT_MARGIN, viewport.height - VIEWPORT_MARGIN - panel.height);
    const left =
      p.side === "left" ? anchor.left - p.sideOffset - panel.width : anchor.right + p.sideOffset;
    return { top, bottom: top + panel.height, left, right: left + panel.width };
  }
  const top =
    p.side === "bottom" ? anchor.bottom + p.sideOffset : anchor.top - p.sideOffset - panel.height;
  return { top, bottom: top + panel.height, left: anchor.left, right: anchor.left + panel.width };
}

function expectInsideViewport(box: Box, viewport: Size) {
  expect(box.top).toBeGreaterThanOrEqual(VIEWPORT_MARGIN);
  expect(box.bottom).toBeLessThanOrEqual(viewport.height - VIEWPORT_MARGIN);
  expect(box.left).toBeGreaterThanOrEqual(VIEWPORT_MARGIN);
  expect(box.right).toBeLessThanOrEqual(viewport.width - VIEWPORT_MARGIN);
}

describe("choosePanelPlacement: card lateral da ficha (beside)", () => {
  const positions = (viewport: Size) => ({
    "topo da página": 270,
    "card grudado no topo (sticky)": 152,
    "campo perto da base da janela": viewport.height - 82,
    "campo cortado pela base da janela": viewport.height - 30,
  });

  for (const viewport of DESKTOPS) {
    for (const [name, top] of Object.entries(positions(viewport))) {
      for (const panel of [PANEL, PANEL_SIX_WEEKS]) {
        it(`${viewport.width}x${viewport.height}, ${name}, painel de ${panel.height}px: abre à esquerda e cabe inteiro`, () => {
          const anchor = cardField(viewport, top);
          const p = choosePanelPlacement({ anchor, viewport, panel, preference: "beside" });

          expect(p).toEqual({
            side: "left",
            sideOffset: PANEL_GAP,
            overlapsAnchor: false,
            fits: true,
          });
          expectInsideViewport(panelBox(p, anchor, viewport, panel), viewport);
        });
      }
    }
  }

  it("sem espaço à esquerda, abre à direita", () => {
    const viewport = { width: 1366, height: 768 };
    const anchor: Box = { top: 300, bottom: 366, left: 40, right: 388 };
    const p = choosePanelPlacement({ anchor, viewport, panel: PANEL, preference: "beside" });
    expect(p.side).toBe("right");
    expectInsideViewport(panelBox(p, anchor, viewport, PANEL), viewport);
  });

  it("no tablet o card ocupa a largura toda: sem lado livre, cai na escada da busca", () => {
    const viewport = { width: 1024, height: 768 };
    const anchor: Box = { top: 420, bottom: 486, left: 42, right: 982 };
    const p = choosePanelPlacement({ anchor, viewport, panel: PANEL, preference: "beside" });

    expect(p.side).toBe("bottom");
    expect(p.overlapsAnchor).toBe(true);
    expect(p.fits).toBe(true);
    expectInsideViewport(panelBox(p, anchor, viewport, PANEL), viewport);
  });
});

describe("choosePanelPlacement: barra de busca (below)", () => {
  for (const viewport of DESKTOPS) {
    it(`${viewport.width}x${viewport.height}: no topo da /search segue abrindo embaixo, colado no campo`, () => {
      const anchor = searchField(viewport, 13, 54);
      const p = choosePanelPlacement({ anchor, viewport, panel: PANEL_SIX_WEEKS });
      expect(p).toEqual({ side: "bottom", sideOffset: PANEL_GAP, overlapsAnchor: false, fits: true });
    });

    it(`${viewport.width}x${viewport.height}: no banner da home (campo em y=504) o painel cabe inteiro`, () => {
      const anchor = searchField(viewport, 504);
      for (const panel of [PANEL, PANEL_SIX_WEEKS]) {
        const p = choosePanelPlacement({ anchor, viewport, panel });
        expect(p.fits).toBe(true);
        expect(["bottom", "top"]).toContain(p.side);
        expectInsideViewport(panelBox(p, anchor, viewport, panel), viewport);
      }
    });
  }

  it("nunca abre de lado, mesmo com espaço: a busca não cobre o campo Onde", () => {
    const viewport = { width: 1920, height: 720 };
    const anchor = searchField(viewport, 504);
    const p = choosePanelPlacement({ anchor, viewport, panel: PANEL });
    expect(["bottom", "top"]).toContain(p.side);
  });

  it("sem altura embaixo e com altura em cima, vira para cima", () => {
    const viewport = { width: 1440, height: 900 };
    const anchor = searchField(viewport, 780);
    const p = choosePanelPlacement({ anchor, viewport, panel: PANEL });
    expect(p).toEqual({ side: "top", sideOffset: PANEL_GAP, overlapsAnchor: false, fits: true });
    expectInsideViewport(panelBox(p, anchor, viewport, PANEL), viewport);
  });

  it("sem altura em nenhum dos dois, sobe por cima do campo só o que falta", () => {
    const viewport = { width: 1280, height: 720 };
    const anchor = searchField(viewport, 504);
    const p = choosePanelPlacement({ anchor, viewport, panel: PANEL });

    expect(p.side).toBe("bottom");
    expect(p.overlapsAnchor).toBe(true);
    expect(p.sideOffset).toBeLessThan(0);
    // A base do painel encosta na margem de baixo: nem um pixel a mais por cima do campo.
    expect(panelBox(p, anchor, viewport, PANEL).bottom).toBe(viewport.height - VIEWPORT_MARGIN);
  });

  it("janela mais baixa que o painel: volta o teto com rolagem, no lado com mais espaço", () => {
    const viewport = { width: 1280, height: 420 };
    const emCima = choosePanelPlacement({ anchor: searchField(viewport, 13, 54), viewport, panel: PANEL });
    expect(emCima).toEqual({ side: "bottom", sideOffset: PANEL_GAP, overlapsAnchor: false, fits: false });

    const embaixo = choosePanelPlacement({ anchor: searchField(viewport, 340, 54), viewport, panel: PANEL });
    expect(embaixo.side).toBe("top");
    expect(embaixo.fits).toBe(false);

    // E o card da ficha não tenta o lado: ali o painel também não caberia.
    const card = choosePanelPlacement({
      anchor: cardField(viewport, 152),
      viewport,
      panel: PANEL,
      preference: "beside",
    });
    expect(card.fits).toBe(false);
    expect(["bottom", "top"]).toContain(card.side);
  });

  it("sem medida do painel, usa o pior caso (mês de seis semanas)", () => {
    expect(PANEL_SIZE_ESTIMATE.height).toBeGreaterThanOrEqual(PANEL_SIX_WEEKS.height);
    const viewport = { width: 1366, height: 768 };
    // Cabe o painel de cinco semanas embaixo, mas não o de seis: sem medida, não arrisca.
    const anchor = searchField(viewport, 180, 54);
    expect(choosePanelPlacement({ anchor, viewport, panel: PANEL }).overlapsAnchor).toBe(false);
    expect(choosePanelPlacement({ anchor, viewport }).overlapsAnchor).toBe(true);
  });
});

/**
 * Dez/2026, pedido do dono: no banner da home o painel não pode cobrir o campo de datas.
 * O campo fica em y=504 (medido no Chrome com a página no topo), sem altura embaixo nem
 * em cima nas janelas menores. A página rola só o que falta para o painel caber embaixo.
 */
describe("scrollToFitBelow: banner da home", () => {
  const HEADER = 80;
  const FOLGA = 5000;
  const HOME: Size[] = DESKTOPS.filter((v) => v.height !== 770);

  for (const viewport of HOME) {
    for (const panel of [PANEL, PANEL_SIX_WEEKS]) {
      it(`${viewport.width}x${viewport.height}, painel de ${panel.height}px: depois de rolar, abre inteiro embaixo sem cobrir o campo`, () => {
        const anchor = searchField(viewport, 504);
        const delta = scrollToFitBelow({ anchor, viewport, panel, topInset: HEADER, maxScroll: FOLGA });
        const rolado: Box = { ...anchor, top: anchor.top - delta, bottom: anchor.bottom - delta };

        const p = choosePanelPlacement({ anchor: rolado, viewport, panel });
        expect(p.overlapsAnchor).toBe(false);
        expect(p.fits).toBe(true);
        const box = panelBox(p, rolado, viewport, panel);
        expectInsideViewport(box, viewport);
        // O painel não encosta no campo, e o campo segue visível abaixo do header.
        expect(box.top >= rolado.bottom || box.bottom <= rolado.top).toBe(true);
        expect(rolado.top).toBeGreaterThanOrEqual(HEADER + PANEL_GAP);
      });
    }
  }

  it("rola só o necessário: a base do painel termina na margem de baixo da janela", () => {
    const viewport = { width: 1280, height: 720 };
    const anchor = searchField(viewport, 504);
    const delta = scrollToFitBelow({ anchor, viewport, panel: PANEL, topInset: HEADER, maxScroll: FOLGA });
    expect(delta).toBe(504 + 72 + PANEL_GAP + PANEL.height + VIEWPORT_MARGIN - 720);
  });

  it("não rola quando o painel já cabe embaixo (barra no topo da /search)", () => {
    for (const viewport of DESKTOPS) {
      const anchor = searchField(viewport, 13, 54);
      expect(
        scrollToFitBelow({ anchor, viewport, panel: PANEL_SIX_WEEKS, topInset: HEADER, maxScroll: FOLGA }),
      ).toBe(0);
    }
  });

  it("não rola quando o painel cabe em cima: aí ele só vira para cima", () => {
    const viewport = { width: 1440, height: 900 };
    const anchor = searchField(viewport, 780);
    expect(scrollToFitBelow({ anchor, viewport, panel: PANEL, topInset: HEADER, maxScroll: FOLGA })).toBe(0);
  });

  it("fim da página: sem rolagem que chegue, não mexe e deixa a escada antiga agir", () => {
    const viewport = { width: 1280, height: 720 };
    const anchor = searchField(viewport, 504);
    expect(scrollToFitBelow({ anchor, viewport, panel: PANEL, topInset: HEADER, maxScroll: 120 })).toBe(0);
    expect(scrollToFitBelow({ anchor, viewport, panel: PANEL, topInset: HEADER, maxScroll: 0 })).toBe(0);
    // A rede de segurança é a mesma de antes: painel inteiro, por cima do campo.
    const p = choosePanelPlacement({ anchor, viewport, panel: PANEL });
    expect(p.overlapsAnchor).toBe(true);
    expect(p.fits).toBe(true);
  });

  it("não rola se o campo fosse parar atrás do header", () => {
    // Janela em que header + campo + painel não cabem juntos.
    const viewport = { width: 1280, height: 640 };
    const anchor = searchField(viewport, 400);
    expect(
      scrollToFitBelow({ anchor, viewport, panel: PANEL_SIX_WEEKS, topInset: HEADER, maxScroll: FOLGA }),
    ).toBe(0);
  });

  it("janela mais baixa que o painel: não rola, vale o teto com rolagem interna", () => {
    const viewport = { width: 1280, height: 420 };
    const anchor = searchField(viewport, 300, 54);
    expect(scrollToFitBelow({ anchor, viewport, panel: PANEL, topInset: 0, maxScroll: FOLGA })).toBe(0);
  });
});

describe("samePlacement", () => {
  it("compara por valor, para a rolagem não redesenhar o painel à toa", () => {
    const a: PanelPlacement = { side: "left", sideOffset: 8, overlapsAnchor: false, fits: true };
    expect(samePlacement(a, { ...a })).toBe(true);
    expect(samePlacement(a, { ...a, side: "right" })).toBe(false);
    expect(samePlacement(a, { ...a, sideOffset: -40 })).toBe(false);
  });
});
