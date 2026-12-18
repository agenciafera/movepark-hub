import { afterEach, describe, expect, it, vi } from "vitest";
import { act, screen, fireEvent } from "@testing-library/react";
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

/**
 * Dez/2026, pedido do dono: no banner da home o painel não pode cobrir o campo de datas.
 * Com `scrollToFit`, a página rola o que falta para ele caber embaixo. A prova geométrica
 * (35/35 dias, horários, Limpar datas e Aplicar visíveis, campo descoberto) foi feita no
 * Chrome em 1366x768, 1280x720, 1440x900 e 1920x1080; aqui fica o contrato.
 */
describe("DateRangePicker: banner da home (scrollToFit)", () => {
  /** Finge uma página com `resto` pixels ainda por rolar e espiona a rolagem. */
  function pagina(viewportHeight: number, resto: number) {
    const scrollBy = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    const html = document.documentElement;
    Object.defineProperty(html, "scrollHeight", {
      value: viewportHeight + resto,
      configurable: true,
    });
    return {
      scrollBy,
      desfazer: () => {
        scrollBy.mockRestore();
        delete (html as unknown as { scrollHeight?: number }).scrollHeight;
      },
    };
  }

  const HOME = [
    { viewport: { width: 1366, height: 768 } },
    { viewport: { width: 1280, height: 720 } },
    { viewport: { width: 1440, height: 900 } },
    // Em 1920x1080 o painel de pior caso (seis semanas) também pede uns pixels.
    { viewport: { width: 1920, height: 1080 } },
  ];

  for (const { viewport } of HOME) {
    it(`${viewport.width}x${viewport.height}: rola a página o que falta e abre embaixo, sem cobrir o campo`, () => {
      const geo = mockViewportGeometry(viewport, {
        top: 504,
        left: viewport.width / 2 - 170,
        width: 380,
        height: 72,
      });
      const pg = pagina(viewport.height, 4000);
      restore = () => {
        geo();
        pg.desfazer();
      };
      abrir({ scrollToFit: true });

      // Painel de pior caso (536px): 504 + 72 + 8 + 536 + 8 menos a altura da janela.
      expect(pg.scrollBy).toHaveBeenCalledTimes(1);
      expect(pg.scrollBy).toHaveBeenCalledWith({ top: 1128 - viewport.height });
      // O campo depois de rolar ainda fica abaixo do header fixo (80px).
      expect(504 - (1128 - viewport.height)).toBeGreaterThanOrEqual(88);

      expect(painel().dataset.panelPlacement).toBe("bottom");
      expect(painel().dataset.panelSettling).toBe("");
      // Enquanto a página rola, nada de teto pelo espaço disponível: o painel já é inteiro.
      expect(painel().className).not.toContain("--radix-popper-available-height");
    });
  }

  it("quando a rolagem termina, refaz a conta com o campo no lugar novo", () => {
    const viewport = { width: 1280, height: 720 };
    const geo = mockViewportGeometry(viewport, { top: 504, left: 470, width: 380, height: 72 });
    const pg = pagina(viewport.height, 4000);
    let atual = () => {
      geo();
      pg.desfazer();
    };
    restore = () => atual();
    abrir({ scrollToFit: true });
    expect(painel().dataset.panelSettling).toBe("");

    // A página rolou 408px: o campo subiu de 504 para 96.
    geo();
    const geo2 = mockViewportGeometry(viewport, { top: 96, left: 470, width: 380, height: 72 });
    atual = () => {
      geo2();
      pg.desfazer();
    };
    act(() => {
      window.dispatchEvent(new Event("scrollend"));
    });

    expect(painel().dataset.panelSettling).toBeUndefined();
    expect(painel().dataset.panelPlacement).toBe("bottom");
    expect(pg.scrollBy).toHaveBeenCalledTimes(1);
  });

  it("rolagem que não chegou (interrompida ou presa): cai na rede de segurança, painel inteiro por cima do campo", () => {
    const viewport = { width: 1280, height: 720 };
    const geo = mockViewportGeometry(viewport, { top: 504, left: 470, width: 380, height: 72 });
    const pg = pagina(viewport.height, 4000);
    restore = () => {
      geo();
      pg.desfazer();
    };
    abrir({ scrollToFit: true });

    // O campo não saiu do lugar.
    act(() => {
      window.dispatchEvent(new Event("scrollend"));
    });

    expect(painel().dataset.panelPlacement).toBe("overlap");
    expect(painel().className).toContain("max-h-[calc(100dvh-1rem)]");
    // Não insiste: uma tentativa por abertura.
    expect(pg.scrollBy).toHaveBeenCalledTimes(1);
  });

  it("fim da página, sem rolagem que chegue: não rola e abre inteiro por cima do campo", () => {
    const viewport = { width: 1280, height: 720 };
    const geo = mockViewportGeometry(viewport, { top: 504, left: 470, width: 380, height: 72 });
    const pg = pagina(viewport.height, 100);
    restore = () => {
      geo();
      pg.desfazer();
    };
    abrir({ scrollToFit: true });

    expect(pg.scrollBy).not.toHaveBeenCalled();
    expect(painel().dataset.panelPlacement).toBe("overlap");
    expect(painel().dataset.panelSettling).toBeUndefined();
  });

  it("com espaço embaixo não rola nada", () => {
    const viewport = { width: 1920, height: 1080 };
    const geo = mockViewportGeometry(viewport, { top: 300, left: 790, width: 380, height: 72 });
    const pg = pagina(viewport.height, 4000);
    restore = () => {
      geo();
      pg.desfazer();
    };
    abrir({ scrollToFit: true });

    expect(pg.scrollBy).not.toHaveBeenCalled();
    expect(painel().dataset.panelPlacement).toBe("bottom");
  });

  it("sem scrollToFit (barra do header, diálogo de busca) a página nunca rola", () => {
    const viewport = { width: 1280, height: 720 };
    const geo = mockViewportGeometry(viewport, { top: 504, left: 470, width: 380, height: 72 });
    const pg = pagina(viewport.height, 4000);
    restore = () => {
      geo();
      pg.desfazer();
    };
    abrir();

    expect(pg.scrollBy).not.toHaveBeenCalled();
    expect(painel().dataset.panelPlacement).toBe("overlap");
  });

  it("o card da ficha (beside) não rola a página nem com scrollToFit ligado por engano", () => {
    const viewport = { width: 1024, height: 768 };
    const geo = mockViewportGeometry(viewport, { top: 420, left: 42, width: 940, height: 66 });
    const pg = pagina(viewport.height, 4000);
    restore = () => {
      geo();
      pg.desfazer();
    };
    abrir({ placement: "beside", scrollToFit: true });

    expect(pg.scrollBy).not.toHaveBeenCalled();
    expect(painel().dataset.panelPlacement).toBe("overlap");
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
