import { afterEach, describe, expect, it } from "vitest";
import { screen, fireEvent } from "@testing-library/react";
import { renderWithProviders } from "@/test/utils";
import { mockViewportGeometry } from "@/test/viewportGeometry";
import { DateRangePicker } from "./DateRangePicker";

/**
 * Duas regressões moram aqui, e as duas são o painel de datas cortado.
 *
 * 18/08/2026, do celular: o painel abria ancorado no campo e crescia até 534px, então
 * num viewport de 664px o "Aplicar" caía fora da tela, sem rolagem possível. Saiu daí
 * o teto de altura, a região de rolagem e a barra de ação fora dela.
 *
 * Dez/2026, do desktop: o celular já abria em folha de tela cheia, mas o popover
 * seguia travado em "sempre para baixo" com o teto. No card lateral da ficha o
 * calendário aparecia cortado (28 de 35 dias em 1366x768, 21 em 1280x720, nenhum com
 * o campo perto da base da janela), com os horários atrás do rodapé.
 *
 * O happy-dom não faz layout, então aqui o que se verifica é o contrato: de que lado
 * o painel abre para cada geometria de janela, e que o teto só é a rede de segurança.
 * A conta em si está em `DateRangePicker.placement.test.ts`; a prova geométrica foi
 * feita no Chrome, nas resoluções do relato.
 */
let restore: (() => void) | undefined;

afterEach(() => {
  restore?.();
  restore = undefined;
});

function painel() {
  return document.querySelector("[data-radix-popper-content-wrapper]")
    ?.firstElementChild as HTMLElement;
}

function abrir(props: Partial<React.ComponentProps<typeof DateRangePicker>> = {}) {
  const r = renderWithProviders(
    <DateRangePicker from={null} to={null} onChange={() => {}} {...props} />,
  );
  fireEvent.click(screen.getByText("Check-in"));
  return r;
}

describe("DateRangePicker: card lateral da ficha (placement=beside)", () => {
  const cenarios = [
    { nome: "1366x768, topo da página", viewport: { width: 1366, height: 768 }, top: 270 },
    { nome: "1280x720, card grudado no topo", viewport: { width: 1280, height: 720 }, top: 152 },
    { nome: "1440x900, campo perto da base", viewport: { width: 1440, height: 900 }, top: 818 },
    { nome: "1920x1080, campo perto da base", viewport: { width: 1920, height: 1080 }, top: 998 },
  ];

  for (const { nome, viewport, top } of cenarios) {
    it(`${nome}: abre ao lado do campo, sem o teto que cortava o calendário`, () => {
      const left = viewport.width / 2 + 216;
      restore = mockViewportGeometry(viewport, { top, left, width: 348, height: 66 });
      abrir({ placement: "beside" });

      expect(painel().dataset.panelPlacement).toBe("left");
      expect(painel().className).not.toContain("--radix-popper-available-height");
      expect(painel().className).toContain("max-h-[calc(100dvh-1rem)]");
    });
  }

  it("no tablet, sem lado livre, o painel sobe por cima do campo em vez de ser cortado", () => {
    restore = mockViewportGeometry(
      { width: 1024, height: 768 },
      { top: 420, left: 42, width: 940, height: 66 },
    );
    abrir({ placement: "beside" });

    expect(painel().dataset.panelPlacement).toBe("overlap");
    expect(painel().className).not.toContain("--radix-popper-available-height");
  });
});

describe("DateRangePicker: barra de busca (placement padrão)", () => {
  it("no topo da /search abre embaixo do campo, como sempre", () => {
    restore = mockViewportGeometry(
      { width: 1366, height: 768 },
      { top: 13, left: 500, width: 380, height: 54 },
    );
    abrir();

    expect(painel().dataset.panelPlacement).toBe("bottom");
  });

  it("não abre de lado mesmo com espaço: sem altura embaixo, vira para cima", () => {
    restore = mockViewportGeometry(
      { width: 1440, height: 900 },
      { top: 780, left: 550, width: 380, height: 72 },
    );
    abrir();

    expect(painel().dataset.panelPlacement).toBe("top");
  });

  it("no banner da home em 1280x720 não cabe embaixo nem em cima: cobre o campo e abre inteiro", () => {
    restore = mockViewportGeometry(
      { width: 1280, height: 720 },
      { top: 504, left: 470, width: 380, height: 72 },
    );
    abrir();

    expect(painel().dataset.panelPlacement).toBe("overlap");
    expect(painel().className).toContain("max-h-[calc(100dvh-1rem)]");
  });

  it("refaz a conta quando a janela muda de tamanho com o painel aberto", async () => {
    restore = mockViewportGeometry(
      { width: 1366, height: 768 },
      { top: 13, left: 500, width: 380, height: 54 },
    );
    abrir();
    expect(painel().dataset.panelPlacement).toBe("bottom");

    restore();
    restore = mockViewportGeometry(
      { width: 1366, height: 768 },
      { top: 690, left: 500, width: 380, height: 54 },
    );
    fireEvent(window, new Event("resize"));

    await screen.findByRole("button", { name: "Aplicar" });
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    await new Promise((r) => setTimeout(r, 0));
    expect(painel().dataset.panelPlacement).toBe("top");
  });
});

describe("DateRangePicker: rede de segurança da janela baixa", () => {
  it("janela mais baixa que o painel: teto pelo espaço que o Radix mede", () => {
    restore = mockViewportGeometry(
      { width: 1280, height: 420 },
      { top: 13, left: 470, width: 380, height: 54 },
    );
    abrir();

    expect(painel().dataset.panelPlacement).toBe("bottom");
    expect(painel().className).toContain("max-h-[var(--radix-popper-available-height)]");
    expect(painel().className).toContain("overflow-hidden");
  });

  it("o calendário rola, e a barra do Aplicar fica fora da rolagem", () => {
    abrir();

    const aplicar = screen.getByRole("button", { name: "Aplicar" });
    // O botão mora num grupo com a dica do que falta; a barra é o ancestral fixo.
    const barra = aplicar.closest(".shrink-0") as HTMLElement;
    expect(barra).toBeTruthy();

    // A barra não pode estar dentro da região que rola, senão o Aplicar sai de vista
    // junto com o calendário, que é exatamente o bug.
    const rolagem = document.querySelector(".overflow-y-auto");
    expect(rolagem).toBeTruthy();
    expect(rolagem!.contains(aplicar)).toBe(false);
    expect(rolagem!.querySelector("table")).toBeTruthy();
  });
});
