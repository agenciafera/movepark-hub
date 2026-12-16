import { describe, expect, it } from "vitest";
import { embedDoYoutube, idDoYoutube, miniaturaDoYoutube, normalizarUrlYoutube } from "./youtube";

const ID = "KZEI32afU4s";
const CANONICA = `https://www.youtube.com/watch?v=${ID}`;

describe("idDoYoutube / normalizarUrlYoutube", () => {
  it.each([
    CANONICA,
    `https://youtube.com/watch?v=${ID}&t=12s`,
    `https://m.youtube.com/watch?feature=share&v=${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube.com/live/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
    `youtube.com/watch?v=${ID}`,
    `  ${CANONICA}  `,
  ])("aceita %s", (url) => {
    expect(idDoYoutube(url)).toBe(ID);
    expect(normalizarUrlYoutube(url)).toBe(CANONICA);
  });

  it.each([
    "",
    null,
    undefined,
    "https://vimeo.com/123456",
    "https://www.youtube.com/watch?v=curto",
    "https://www.youtube.com/channel/UCabcdefghijk",
    `https://evil.com/watch?v=${ID}`,
    `https://youtube.com.evil.com/watch?v=${ID}`,
    `javascript:alert(1)//youtu.be/${ID}`,
    "não é url",
  ])("recusa %s", (url) => {
    expect(idDoYoutube(url)).toBeNull();
    expect(normalizarUrlYoutube(url)).toBeNull();
  });
});

describe("embed e miniatura", () => {
  it("embed sem cookie, tocando no clique", () => {
    expect(embedDoYoutube(ID)).toBe(
      `https://www.youtube-nocookie.com/embed/${ID}?autoplay=1&rel=0&playsinline=1`,
    );
  });
  it("miniatura do próprio YouTube", () => {
    expect(miniaturaDoYoutube(ID)).toBe(`https://i.ytimg.com/vi/${ID}/hqdefault.jpg`);
  });
});
