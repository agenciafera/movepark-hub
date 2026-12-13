import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "@/test/utils";

const UID = "8a4e2589-996c-4aef-a797-a5f3632eed82";

const photo = vi.hoisted(() => ({ data: null as string | null }));
const save = vi.hoisted(() => vi.fn());
vi.mock("./api", () => ({
  useMyPhoto: () => photo,
  useSetMyPhoto: () => ({ mutateAsync: save, isPending: false }),
}));
const toastSuccess = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

import { ProspectMyPhoto } from "./ProspectMyPhoto";

function pick(file: File) {
  fireEvent.change(screen.getByTestId("prospect-my-photo-input"), { target: { files: [file] } });
}

describe("ProspectMyPhoto (minha foto)", () => {
  beforeEach(() => {
    photo.data = null;
    save.mockReset().mockResolvedValue("https://exemplo.com/foto.webp");
    toastSuccess.mockReset();
  });

  it("sem sessão, o botão não aparece", () => {
    renderWithProviders(<ProspectMyPhoto userId={null} name="Ana Lima" />);
    expect(screen.queryByTestId("prospect-my-photo")).toBeNull();
  });

  it("sem foto mostra as iniciais e sobe a foto escolhida", async () => {
    renderWithProviders(<ProspectMyPhoto userId={UID} name="Ana Lima" />);
    fireEvent.click(screen.getByTestId("prospect-my-photo"));
    expect(screen.getByTestId("prospect-my-photo-preview").textContent).toBe("AL");
    expect(screen.queryByRole("button", { name: "Tirar foto" })).toBeNull();
    const file = new File(["x"], "eu.png", { type: "image/png" });
    pick(file);
    await waitFor(() => expect(save).toHaveBeenCalledWith({ userId: UID, file }));
    expect(toastSuccess).toHaveBeenCalledWith("Foto atualizada");
  });

  it("recusa SVG antes de subir e mostra o motivo", () => {
    renderWithProviders(<ProspectMyPhoto userId={UID} name="Ana Lima" />);
    fireEvent.click(screen.getByTestId("prospect-my-photo"));
    pick(new File(["<svg/>"], "eu.svg", { type: "image/svg+xml" }));
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Use uma foto em JPG, PNG ou WebP.");
  });

  it("com foto, mostra a atual, troca ou tira", async () => {
    photo.data = "https://exemplo.com/atual.webp";
    renderWithProviders(<ProspectMyPhoto userId={UID} name="Ana Lima" />);
    fireEvent.click(screen.getByTestId("prospect-my-photo"));
    expect(screen.getByAltText("Sua foto atual").getAttribute("src")).toBe(photo.data);
    expect(screen.getByRole("button", { name: /Trocar foto/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tirar foto" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ userId: UID, file: null }));
    expect(toastSuccess).toHaveBeenCalledWith("Foto removida");
  });

  it("erro do servidor fica no diálogo", async () => {
    save.mockRejectedValue(new Error("Você só pode trocar a sua própria foto."));
    renderWithProviders(<ProspectMyPhoto userId={UID} name="Ana Lima" />);
    fireEvent.click(screen.getByTestId("prospect-my-photo"));
    pick(new File(["x"], "eu.jpg", { type: "image/jpeg" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Você só pode trocar a sua própria foto.",
    );
  });
});
