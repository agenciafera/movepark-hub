import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type * as React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/utils";
import { mockViewportGeometry } from "@/test/viewportGeometry";

vi.mock("./api", () => ({
  useDestinations: () => ({ data: [] }),
  useAllDestinationPoints: () => ({ data: [] }),
}));

import { SearchBarPill } from "./SearchBarPill";

/**
 * Sobe do rótulo até o primeiro ancestral que carrega padding horizontal de verdade. O gatilho do
 * Select traz o `px-4` do primitivo, mas zerado por `!p-0` na mesma lista: quem espaça o campo é o
 * wrapper acima dele.
 */
function paddingDoCampo(rotulo: string): string {
  let el: HTMLElement | null = screen.getByText(rotulo);
  while (el) {
    if (/!p-0/.test(el.className)) {
      el = el.parentElement;
      continue;
    }
    const px = el.className
      .split(/\s+/)
      .filter((c) => /^(tablet:|desktop:)?px-/.test(c))
      .sort();
    if (px.length) return px.join(" ");
    el = el.parentElement;
  }
  return "";
}

/**
 * O respiro dos campos mora em `searchFieldStyles` porque cada campo é um arquivo diferente
 * (destino, datas, veículo). Enquanto cada um trazia o próprio padding, o veículo ficou com `px-4`
 * contra `px-6` dos vizinhos e o rótulo colava na divisória. Este teste é o que trava o desvio.
 */
describe("SearchBarPill — respiro dos campos", () => {
  it("os quatro campos abrem à mesma distância da divisória", () => {
    renderWithProviders(<SearchBarPill />);
    const padding = ["Onde", "Check-in", "Check-out", "Veículo"].map(paddingDoCampo);
    expect(padding[0]).toBe("px-6");
    expect(new Set(padding).size).toBe(1);
  });

  it("rótulo e valor guardam a mesma folga em todos os campos", () => {
    renderWithProviders(<SearchBarPill />);
    for (const rotulo of ["Onde", "Check-in", "Check-out", "Veículo"]) {
      expect(screen.getByText(rotulo).parentElement?.className).toContain("gap-1");
    }
  });

  it("a divisória do pill é um traço curto, não uma régua de borda a borda", () => {
    const { container } = renderWithProviders(<SearchBarPill />);
    const barra = container.querySelector("form")!;
    expect(barra.innerHTML).not.toContain("tablet:border-r");
    expect(barra.querySelectorAll("[class*='tablet:after:h-1/2']").length).toBe(4);
  });
});

/**
 * Dez/2026: o card da ficha passou a abrir o calendário ao lado do campo. A barra de
 * busca não: de lado o painel cobriria o campo "Onde" ou o botão de buscar. Aqui ele
 * segue abrindo embaixo, mesmo numa janela larga com lado livre.
 */
describe("SearchBarPill: o calendário segue abrindo embaixo da barra", () => {
  it.each([
    ["1366x768", { width: 1366, height: 768 }],
    ["1280x720", { width: 1280, height: 720 }],
    ["1920x1080", { width: 1920, height: 1080 }],
  ])("%s, barra no topo da página: painel embaixo do campo", (_nome, viewport) => {
    const restore = mockViewportGeometry(viewport, {
      top: 13,
      left: viewport.width / 2 - 170,
      width: 380,
      height: 54,
    });
    try {
      renderWithProviders(<SearchBarPill variant="compact" />);
      fireEvent.click(screen.getByText("Check-in"));

      const painel = document.querySelector("[data-panel-placement]") as HTMLElement;
      expect(painel).toBeTruthy();
      expect(painel.dataset.panelPlacement).toBe("bottom");
    } finally {
      restore();
    }
  });
});

/**
 * Dez/2026, pedido do dono: no banner da home o painel de datas não cobre o campo, a
 * página rola o que falta para ele abrir inteiro embaixo. Isso é só do banner: a barra
 * do header já mora no topo, e a do diálogo de busca rolaria a página travada atrás dele.
 */
describe("SearchBarPill: rolar a página para o calendário caber é só do banner da home", () => {
  function abrirNoMeioDaJanela(props: React.ComponentProps<typeof SearchBarPill>) {
    const viewport = { width: 1280, height: 720 };
    const geo = mockViewportGeometry(viewport, { top: 504, left: 470, width: 380, height: 72 });
    const scrollBy = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    const html = document.documentElement;
    Object.defineProperty(html, "scrollHeight", { value: 5000, configurable: true });
    renderWithProviders(<SearchBarPill {...props} />);
    fireEvent.click(screen.getByText("Check-in"));
    const painel = document.querySelector("[data-panel-placement]") as HTMLElement;
    const chamadas = scrollBy.mock.calls.length;
    const placement = painel.dataset.panelPlacement;
    scrollBy.mockRestore();
    delete (html as unknown as { scrollHeight?: number }).scrollHeight;
    geo();
    return { chamadas, placement };
  }

  it("com scrollToFitDates (banner da home): rola e abre embaixo do campo", () => {
    expect(abrirNoMeioDaJanela({ scrollToFitDates: true })).toEqual({
      chamadas: 1,
      placement: "bottom",
    });
  });

  it("por padrão (header, diálogo de busca): não rola a página", () => {
    expect(abrirNoMeioDaJanela({ variant: "compact" })).toEqual({
      chamadas: 0,
      placement: "overlap",
    });
  });

  it("só o Hero liga a rolagem; o header e o card da ficha não", () => {
    const ler = (caminho: string) => readFileSync(resolve(process.cwd(), caminho), "utf8");
    expect(ler("src/features/home/Hero.tsx")).toMatch(/<SearchBarPill[^>]*scrollToFitDates/s);
    expect(ler("src/components/shared/ConsumerTopbar.tsx")).not.toContain("scrollToFitDates");
    expect(ler("src/features/listing/ReservationCard.tsx")).not.toMatch(/scrollToFit/);
  });
});
