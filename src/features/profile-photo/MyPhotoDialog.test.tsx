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

import { MyPhotoDialog } from "./MyPhotoDialog";
import { initialsOf } from "./myPhoto.logic";

function pick(file: File) {
  fireEvent.change(screen.getByTestId("my-photo-input"), { target: { files: [file] } });
}

describe("MyPhotoDialog (minha foto)", () => {
  const onOpenChange = vi.fn();
  beforeEach(() => {
    photo.data = null;
    save.mockReset().mockResolvedValue("https://exemplo.com/foto.webp");
    toastSuccess.mockReset();
    onOpenChange.mockReset();
  });

  function open() {
    renderWithProviders(
      <MyPhotoDialog open onOpenChange={onOpenChange} userId={UID} name="Ana Lima" />,
    );
  }

  it("iniciais: duas primeiras letras do nome", () => {
    expect(initialsOf("Ana Lima Souza")).toBe("AL");
    expect(initialsOf("ana@exemplo.com")).toBe("A");
  });

  it("sem foto mostra as iniciais, sobe a foto escolhida e fecha", async () => {
    open();
    expect(screen.getByTestId("my-photo-preview").textContent).toBe("AL");
    expect(screen.queryByRole("button", { name: "Tirar foto" })).toBeNull();
    const file = new File(["x"], "eu.png", { type: "image/png" });
    pick(file);
    await waitFor(() => expect(save).toHaveBeenCalledWith({ userId: UID, file }));
    expect(toastSuccess).toHaveBeenCalledWith("Foto atualizada");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("recusa SVG antes de subir e mostra o motivo", () => {
    open();
    pick(new File(["<svg/>"], "eu.svg", { type: "image/svg+xml" }));
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Use uma foto em JPG, PNG ou WebP.");
  });

  it("com foto, mostra a atual e deixa tirar", async () => {
    photo.data = "https://exemplo.com/atual.webp";
    open();
    expect(screen.getByAltText("Sua foto atual").getAttribute("src")).toBe(photo.data);
    expect(screen.getByRole("button", { name: /Trocar foto/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tirar foto" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ userId: UID, file: null }));
    expect(toastSuccess).toHaveBeenCalledWith("Foto removida");
  });

  it("erro do servidor fica no diálogo", async () => {
    save.mockRejectedValue(new Error("Você só pode trocar a sua própria foto."));
    open();
    pick(new File(["x"], "eu.jpg", { type: "image/jpeg" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Você só pode trocar a sua própria foto.",
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
