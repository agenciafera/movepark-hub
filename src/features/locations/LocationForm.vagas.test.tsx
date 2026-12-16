import { describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "@/test/msw/server";
import { mockAuth, renderWithProviders } from "@/test/utils";
import { LocationForm } from "./LocationForm";
import type { Location } from "@/types/domain";

/**
 * "Como chegar" e vídeo por tipo de vaga no formulário da unidade (16/12/2026,
 * docs/specs/chegada-e-video-por-vaga.md). Moram em `location_parking_type` e são salvos no mesmo
 * "Salvar" da unidade, só para quem tem `parking-types:write`.
 */

const BASE = import.meta.env.VITE_SUPABASE_URL;

const location = {
  id: "loc-1",
  company_id: "company-1",
  name: "Aerovalet GRU",
  slug: "aerovalet-gru",
  address: "Av. Novo Brasil, 954",
  latitude: -23.43,
  longitude: -46.47,
  timezone: "America/Sao_Paulo",
  status: "active",
  destination_id: null,
  phone: null,
  email: "gru@aerovalet.test",
  notice: null,
  reservation_policy: null,
  photos: ["/f/fachada.avif"],
} as unknown as Location;

function vaga(id: string, name: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    location_id: "loc-1",
    directions_text: null,
    video_url: null,
    company_parking_type: { id: `cpt-${id}`, base_price: 0, parking_type: { id: `pt-${id}`, code: id, name } },
    pricing_rule: null,
    ...extra,
  };
}

function montar(opts: { podeGravarVaga?: boolean } = {}) {
  const patches: { url: string; body: unknown }[] = [];
  server.use(
    http.get(`${BASE}/rest/v1/location_parking_type`, () =>
      HttpResponse.json([
        vaga("covered", "Vaga Coberta"),
        vaga("valet", "Valet", { video_url: null, directions_text: null }),
      ]),
    ),
    http.get(`${BASE}/rest/v1/location_amenity`, () => HttpResponse.json([])),
    http.patch(`${BASE}/rest/v1/location`, () => new HttpResponse(null, { status: 204 })),
    http.post(`${BASE}/rest/v1/rpc/*`, () => HttpResponse.json(null)),
    http.delete(`${BASE}/rest/v1/location_amenity`, () => new HttpResponse(null, { status: 204 })),
    http.patch(`${BASE}/rest/v1/location_parking_type`, async ({ request }) => {
      patches.push({ url: request.url, body: await request.json() });
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const onOpenChange = vi.fn();
  renderWithProviders(
    <LocationForm
      open
      companyId="company-1"
      location={location}
      onOpenChange={onOpenChange}
      editableScope="operator"
    />,
    {
      auth: mockAuth({
        hasScope: (s) => (s === "parking-types:write" ? opts.podeGravarVaga !== false : true),
      }),
    },
  );
  return { patches, onOpenChange };
}

describe("LocationForm: chegada e vídeo por tipo de vaga", () => {
  it("mostra um campo de chegada e um de vídeo por vaga", async () => {
    montar();
    expect(await screen.findByLabelText("Valet", { selector: "textarea" })).toBeInTheDocument();
    expect(screen.getByLabelText("Vaga Coberta", { selector: "textarea" })).toBeInTheDocument();
    expect(screen.getByLabelText("Valet", { selector: "input" })).toBeInTheDocument();
  });

  it("salva só a vaga que mudou, com o vídeo na forma canônica", async () => {
    const { patches, onOpenChange } = montar();
    const texto = await screen.findByLabelText("Valet", { selector: "textarea" });
    await userEvent.type(texto, "Ponto de entrega: Estação Aeroporto-Guarulhos (CPTM).");
    await userEvent.type(
      screen.getByLabelText("Valet", { selector: "input" }),
      "https://youtu.be/KZEI32afU4s",
    );
    await userEvent.click(screen.getByRole("button", { name: /^salvar$/i }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(patches).toHaveLength(1);
    expect(patches[0].url).toContain("id=eq.valet");
    expect(patches[0].body).toEqual({
      directions_text: "Ponto de entrega: Estação Aeroporto-Guarulhos (CPTM).",
      video_url: "https://www.youtube.com/watch?v=KZEI32afU4s",
    });
  });

  it("URL que não é do YouTube trava o salvamento com erro no campo", async () => {
    const { patches, onOpenChange } = montar();
    await userEvent.type(
      await screen.findByLabelText("Valet", { selector: "input" }),
      "https://vimeo.com/123",
    );
    await userEvent.click(screen.getByRole("button", { name: /^salvar$/i }));
    expect(await screen.findByText(/Cole o link de um vídeo do YouTube/)).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
    expect(patches).toHaveLength(0);
  });

  it("sem parking-types:write os campos por vaga não aparecem", async () => {
    montar({ podeGravarVaga: false });
    await screen.findByLabelText(/Como chegar \(passo a passo\)/);
    expect(screen.queryByTestId("vagas-chegada")).not.toBeInTheDocument();
    expect(screen.queryByTestId("vagas-video")).not.toBeInTheDocument();
  });
});
