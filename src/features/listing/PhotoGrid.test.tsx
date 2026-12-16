import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { PhotoGrid } from "./PhotoGrid";
import { slotsDaGaleria, wrapIndex } from "./PhotoGrid.logic";

describe("wrapIndex", () => {
  it("avança e dá a volta", () => {
    expect(wrapIndex(0, 3, 1)).toBe(1);
    expect(wrapIndex(2, 3, 1)).toBe(0); // wrap p/ frente
    expect(wrapIndex(0, 3, -1)).toBe(2); // wrap p/ trás
  });
  it("é seguro com lista vazia", () => {
    expect(wrapIndex(0, 0, 1)).toBe(0);
  });
});

describe("PhotoGrid", () => {
  it("sem fotos: mantém o layout com placeholders e sem CTA de galeria", () => {
    render(<PhotoGrid title="Virapark" />);
    expect(screen.getAllByText("Foto em breve").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /Ver todas as fotos/i })).not.toBeInTheDocument();
  });

  it("com fotos: renderiza as imagens e o CTA de galeria", () => {
    render(<PhotoGrid title="Virapark" photoUrls={["https://cdn/p1.jpg", "https://cdn/p2.jpg"]} />);
    // mobile + desktop renderizam a mesma foto → ao menos 1 ocorrência por slot
    expect(screen.getAllByAltText("Foto 1 de Virapark").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Ver todas as fotos/i })).toBeInTheDocument();
  });

  it("abre o lightbox ao clicar numa foto e navega", () => {
    render(
      <PhotoGrid
        title="Virapark"
        photoUrls={["https://cdn/p1.jpg", "https://cdn/p2.jpg", "https://cdn/p3.jpg"]}
      />,
    );
    // abre na 2ª foto (índice 1) clicando no slot correspondente
    fireEvent.click(screen.getAllByRole("button", { name: /Abrir foto 2 de Virapark/i })[0]);
    expect(screen.getByText("Fotos de Virapark")).toBeInTheDocument();
    expect(screen.getByTestId("lightbox-counter")).toHaveTextContent("2 / 3");

    fireEvent.click(screen.getByRole("button", { name: /Próxima foto/i }));
    expect(screen.getByTestId("lightbox-counter")).toHaveTextContent("3 / 3");

    fireEvent.click(screen.getByRole("button", { name: /Próxima foto/i }));
    expect(screen.getByTestId("lightbox-counter")).toHaveTextContent("1 / 3"); // dá a volta
  });
});

describe("slotsDaGaleria", () => {
  it("sem vídeo: as 5 primeiras fotos, vazio no que faltar", () => {
    expect(slotsDaGaleria(3, false)).toEqual([0, 1, 2, null, null]);
    expect(slotsDaGaleria(8, false)).toEqual([0, 1, 2, 3, 4]);
  });
  it("com vídeo: o vídeo no slot grande e as fotos a partir da primeira", () => {
    expect(slotsDaGaleria(8, true)).toEqual(["video", 0, 1, 2, 3]);
    expect(slotsDaGaleria(0, true)).toEqual(["video", null, null, null, null]);
  });
});

describe("PhotoGrid com vídeo da vaga", () => {
  const fotos = ["https://cdn/p1.jpg", "https://cdn/p2.jpg", "https://cdn/p3.jpg"];

  it("a fachada do vídeo ocupa o slot grande e a primeira foto segue visível", () => {
    render(<PhotoGrid title="Aerovalet" photoUrls={fotos} videoId="KZEI32afU4s" />);
    const fachadas = screen.getAllByTestId("gallery-video");
    // carrossel do celular + slot grande do desktop
    expect(fachadas).toHaveLength(2);
    expect(fachadas[0].querySelector("img")?.getAttribute("src")).toBe(
      "https://i.ytimg.com/vi/KZEI32afU4s/hqdefault.jpg",
    );
    expect(screen.getAllByAltText("Foto 1 de Aerovalet").length).toBeGreaterThan(0);
    // Nenhum iframe antes do clique: o player não pesa no carregamento.
    expect(document.querySelector("iframe")).toBeNull();
  });

  it("o clique troca a fachada pelo player sem cookie, já tocando", () => {
    render(<PhotoGrid title="Aerovalet" photoUrls={fotos} videoId="KZEI32afU4s" />);
    fireEvent.click(screen.getAllByRole("button", { name: /Assistir ao vídeo de Aerovalet/i })[0]);
    const iframe = document.querySelector("iframe");
    expect(iframe?.getAttribute("src")).toBe(
      "https://www.youtube-nocookie.com/embed/KZEI32afU4s?autoplay=1&rel=0&playsinline=1",
    );
  });

  it("o lightbox e o contador continuam só com as fotos", () => {
    render(<PhotoGrid title="Aerovalet" photoUrls={fotos} videoId="KZEI32afU4s" />);
    expect(screen.getByRole("button", { name: /Ver todas as fotos/i })).toHaveTextContent("(3)");
    fireEvent.click(screen.getAllByRole("button", { name: /Abrir foto 1 de Aerovalet/i })[0]);
    expect(screen.getByTestId("lightbox-counter")).toHaveTextContent("1 / 3");
  });
});
