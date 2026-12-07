import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { ListingTrustBar } from "./ListingTrustBar";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

vi.mock("@/hooks/usePrefersReducedMotion", () => ({
  usePrefersReducedMotion: vi.fn(),
}));

// happy-dom não implementa Element.scrollTo; instala um espião e restaura depois.
const origScrollTo = Element.prototype.scrollTo;
afterEach(() => {
  Element.prototype.scrollTo = origScrollTo;
  vi.useRealTimers();
});

describe("ListingTrustBar", () => {
  it("mostra os 3 diferenciais e não é sticky (rola junto com o conteúdo)", () => {
    vi.mocked(usePrefersReducedMotion).mockReturnValue(false);
    const { container } = render(<ListingTrustBar />, { wrapper: MemoryRouter });
    // Cada diferencial aparece (carrossel do mobile + linha do desktop), então ≥1.
    expect(screen.getAllByText("Vaga garantida").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Cancelamento grátis").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Preço travado").length).toBeGreaterThan(0);
    expect(container.firstElementChild?.className).not.toContain("sticky");
  });

  it("é um carrossel com um indicador (dot) por diferencial, navegável ao toque", () => {
    vi.mocked(usePrefersReducedMotion).mockReturnValue(false);
    render(<ListingTrustBar />, { wrapper: MemoryRouter });
    const dots = screen.getAllByRole("button", { name: /^Ir para:/ });
    expect(dots).toHaveLength(3);
  });

  it("auto-avança sozinho (uma passagem por vez) quando há movimento", () => {
    vi.useFakeTimers();
    const scrollTo = vi.fn();
    Element.prototype.scrollTo = scrollTo as never;
    vi.mocked(usePrefersReducedMotion).mockReturnValue(false);
    render(<ListingTrustBar />, { wrapper: MemoryRouter });
    expect(scrollTo).not.toHaveBeenCalled();
    vi.advanceTimersByTime(3600);
    expect(scrollTo).toHaveBeenCalledTimes(1); // avançou UM slide
  });

  it("sob prefers-reduced-motion não auto-avança (só o swipe do usuário)", () => {
    vi.useFakeTimers();
    const scrollTo = vi.fn();
    Element.prototype.scrollTo = scrollTo as never;
    vi.mocked(usePrefersReducedMotion).mockReturnValue(true);
    render(<ListingTrustBar />, { wrapper: MemoryRouter });
    vi.advanceTimersByTime(10000);
    expect(scrollTo).not.toHaveBeenCalled();
  });

  /* Diagnóstico de 03/12/2026: "Vaga garantida" era um dos elementos com mais cliques
     mortos da ficha no celular. Agora cada selo abre a explicação. */
  it("tocar num selo abre a explicação do que a promessa cobre", async () => {
    vi.mocked(usePrefersReducedMotion).mockReturnValue(true);
    const user = userEvent.setup();
    render(<ListingTrustBar />, { wrapper: MemoryRouter });

    await user.click(screen.getAllByRole("button", { name: /Vaga garantida/ })[0]);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/A vaga é sua/);
    expect(dialog).toHaveTextContent(/cobrimos a diferença|devolvemos 100%/);
  });

  it("o selo de cancelamento leva à política completa", async () => {
    vi.mocked(usePrefersReducedMotion).mockReturnValue(true);
    const user = userEvent.setup();
    render(<ListingTrustBar />, { wrapper: MemoryRouter });

    await user.click(screen.getAllByRole("button", { name: /Cancelamento grátis/ })[0]);
    expect(screen.getByRole("link", { name: /Ver a política de cancelamento/ })).toHaveAttribute(
      "href",
      "/cancelamento",
    );
  });
});
