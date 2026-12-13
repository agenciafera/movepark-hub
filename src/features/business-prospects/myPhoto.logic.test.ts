import { describe, expect, it } from "vitest";
import { MY_PHOTO_ACCEPT, myPhotoError } from "./myPhoto.logic";

describe("myPhotoError", () => {
  it("aceita JPG, PNG e WebP até 5 MB", () => {
    expect(myPhotoError({ type: "image/jpeg", size: 1000 })).toBeNull();
    expect(myPhotoError({ type: "image/png", size: 5 * 1024 * 1024 })).toBeNull();
    expect(myPhotoError({ type: "image/webp", size: 1 })).toBeNull();
    expect(MY_PHOTO_ACCEPT).toBe("image/jpeg,image/png,image/webp");
  });

  it("recusa SVG, GIF, arquivo vazio e foto acima de 5 MB", () => {
    expect(myPhotoError({ type: "image/svg+xml", size: 10 })).toBe(
      "Use uma foto em JPG, PNG ou WebP.",
    );
    expect(myPhotoError({ type: "image/gif", size: 10 })).not.toBeNull();
    expect(myPhotoError({ type: "image/png", size: 0 })).toBe("O arquivo está vazio.");
    expect(myPhotoError({ type: "image/png", size: 5 * 1024 * 1024 + 1 })).toBe(
      "A foto passa de 5 MB. Escolha uma menor.",
    );
  });
});
