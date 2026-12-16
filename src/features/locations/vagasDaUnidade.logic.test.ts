import { describe, expect, it } from "vitest";
import {
  errosDasVagas,
  patchesDasVagas,
  VIDEO_URL_INVALIDA,
  vagasDoBanco,
  type VagaDaUnidade,
} from "./vagasDaUnidade.logic";

const valet: VagaDaUnidade = {
  id: "lpt-valet",
  nome: "Valet",
  directionsText: "",
  videoUrl: "",
};
const coberta: VagaDaUnidade = { id: "lpt-cob", nome: "Vaga Coberta", directionsText: "", videoUrl: "" };

describe("vagasDoBanco", () => {
  it("traz nome do catálogo e troca nulo por vazio", () => {
    expect(
      vagasDoBanco([
        {
          id: "lpt-valet",
          directions_text: null,
          video_url: "https://www.youtube.com/watch?v=KZEI32afU4s",
          company_parking_type: { parking_type: { name: "Valet" } },
        },
      ]),
    ).toEqual([
      {
        id: "lpt-valet",
        nome: "Valet",
        directionsText: "",
        videoUrl: "https://www.youtube.com/watch?v=KZEI32afU4s",
      },
    ]);
    expect(vagasDoBanco(undefined)).toEqual([]);
  });
});

describe("errosDasVagas", () => {
  it("vazio e YouTube passam; outra URL trava", () => {
    expect(errosDasVagas([valet, { ...coberta, videoUrl: "https://youtu.be/KZEI32afU4s" }])).toEqual({});
    expect(errosDasVagas([{ ...valet, videoUrl: "https://vimeo.com/1" }])).toEqual({
      "lpt-valet": VIDEO_URL_INVALIDA,
    });
  });
});

describe("patchesDasVagas", () => {
  it("sem mudança, nenhum patch", () => {
    expect(patchesDasVagas([valet, coberta], [valet, coberta])).toEqual([]);
  });

  it("manda só a vaga que mudou, com texto aparado e vídeo canônico", () => {
    const atual = [
      { ...valet, directionsText: "  Entregue na estação.  ", videoUrl: "https://youtu.be/KZEI32afU4s" },
      coberta,
    ];
    expect(patchesDasVagas([valet, coberta], atual)).toEqual([
      {
        id: "lpt-valet",
        patch: {
          directions_text: "Entregue na estação.",
          video_url: "https://www.youtube.com/watch?v=KZEI32afU4s",
        },
      },
    ]);
  });

  it("o mesmo vídeo colado em outro formato não regrava a vaga", () => {
    const salvo = { ...valet, videoUrl: "https://www.youtube.com/watch?v=KZEI32afU4s" };
    expect(
      patchesDasVagas([salvo], [{ ...salvo, videoUrl: "https://youtu.be/KZEI32afU4s?si=x" }]),
    ).toEqual([]);
  });

  it("apagar o texto e o vídeo grava null", () => {
    const salvo = { ...valet, directionsText: "Algo", videoUrl: "https://www.youtube.com/watch?v=KZEI32afU4s" };
    expect(patchesDasVagas([salvo], [{ ...salvo, directionsText: " ", videoUrl: "" }])).toEqual([
      { id: "lpt-valet", patch: { directions_text: null, video_url: null } },
    ]);
  });
});
