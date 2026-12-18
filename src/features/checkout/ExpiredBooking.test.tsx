import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useLocation } from "react-router-dom";
import { server } from "@/test/msw/server";
import { renderWithProviders } from "@/test/utils";
import type { BookingForCheckout } from "./api";

// "Refazer esta reserva": cria uma reserva NOVA pelo `create-booking` e nunca mexe na expirada.
// As leituras passam pela rede de teste (MSW), para o teste ver cada chamada ao banco; só o hook
// oficial de criação é espiado, porque ele depende de sessão de verdade.

const createMutate = vi.hoisted(() => vi.fn());
vi.mock("@/features/listing/api", () => ({
  useCreateBooking: () => ({ mutateAsync: createMutate, isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import { ExpiredBooking } from "./ExpiredBooking";
import { toast } from "sonner";

const BASE = import.meta.env.VITE_SUPABASE_URL;
const CHECK_IN = "2099-03-10T13:00:00.000Z";
const CHECK_OUT = "2099-03-15T21:00:00.000Z";

const expirada = {
  id: "bk-old",
  code: "MP-OLD001",
  status: "expired",
  total_amount: 189.9,
  check_in_at: CHECK_IN,
  check_out_at: CHECK_OUT,
  fare_tier: "flex",
  vehicle_id: "veh-1",
  passenger_count: 3,
  has_pcd: true,
  coupon: null,
  location: { id: "loc-1", slug: "aeropark-interno" },
  items: [
    {
      id: "it-1",
      item_type: "parking",
      quantity: 1,
      unit_price: 189.9,
      subtotal: 189.9,
      parking_type: { code: "covered", name: "Coberta" },
      add_on_service_id: null,
      add_on_service: null,
    },
  ],
} as unknown as BookingForCheckout;

/** Chamadas ao banco durante o teste, por método. */
let leituras: string[] = [];
let escritas: string[] = [];

type Cenario = {
  /** Vagas ativas que casam com a unidade e o tipo. */
  vagas?: { id: string }[];
  /** O que o banco devolve da reserva recém-criada. */
  nova?: { total_amount: number; fare_tier: string | null } | null;
  /** Slugs públicos da ficha. */
  slugs?: { lote: string | null; destino: string | null };
};

function banco({ vagas = [{ id: "lpt-1" }], nova = { total_amount: 189.9, fare_tier: "flex" }, slugs = { lote: "aeropark", destino: "aeroporto-guarulhos" } }: Cenario = {}) {
  server.use(
    http.get(`${BASE}/rest/v1/booking`, ({ request }) => {
      leituras.push(request.url);
      const url = new URL(request.url);
      if (url.searchParams.get("code")) {
        return HttpResponse.json(nova ? [nova] : []);
      }
      return HttpResponse.json([
        {
          origin: "hub_search",
          location_id: "loc-1",
          location: { public_slug: slugs.lote, destination: { public_slug: slugs.destino } },
          items: [{ item_type: "parking", parking_type_id: "pt-covered" }],
        },
      ]);
    }),
    http.get(`${BASE}/rest/v1/location_parking_type`, ({ request }) => {
      leituras.push(request.url);
      return HttpResponse.json(vagas);
    }),
    // Qualquer escrita no banco ou chamada de função fica registrada (e o teste reprova).
    http.all(`${BASE}/rest/v1/*`, ({ request }) => {
      if (request.method !== "GET") escritas.push(`${request.method} ${request.url}`);
      return HttpResponse.json([]);
    }),
    http.all(`${BASE}/functions/v1/*`, ({ request }) => {
      escritas.push(`${request.method} ${request.url}`);
      return HttpResponse.json({});
    }),
  );
}

function Onde() {
  const { pathname, search } = useLocation();
  return <output data-testid="onde">{pathname + search}</output>;
}

function abre(booking: BookingForCheckout = expirada) {
  renderWithProviders(
    <>
      <ExpiredBooking booking={booking} />
      <Onde />
    </>,
    { route: "/checkout/MP-OLD001" },
  );
}

const onde = () => screen.getByTestId("onde").textContent ?? "";
const refazer = () => screen.getByRole("button", { name: /Refazer esta reserva|Refazendo/ });

/** A ficha com o tipo de vaga e as datas da reserva expirada. */
function esperaFichaComDatas() {
  const [base, query] = onde().split("?");
  expect(base).toBe("/estacionamentos/aeroporto-guarulhos/aeropark");
  const params = new URLSearchParams(query);
  expect(params.get("vaga")).toBe("covered");
  expect(params.get("from")).toBe(CHECK_IN);
  expect(params.get("to")).toBe(CHECK_OUT);
}

beforeEach(() => {
  vi.clearAllMocks();
  createMutate.mockReset();
  createMutate.mockResolvedValue({ code: "MP-NEW002", booking_id: "bk-new", total_amount: 189.9, days: 6, expires_at: "2099-01-01T00:00:00Z" });
  leituras = [];
  escritas = [];
});

describe("ExpiredBooking", () => {
  it("mostra 'Refazer esta reserva' como ação principal e 'Buscar de novo' como link para a home", () => {
    banco();
    abre();
    expect(screen.getByRole("heading", { name: "Sua reserva expirou" })).toBeInTheDocument();
    expect(refazer().className).toContain("bg-mp-primary");
    expect(screen.getByRole("link", { name: "Buscar de novo" })).toHaveAttribute("href", "/");
    expect(createMutate).not.toHaveBeenCalled();
  });

  it("recria pelo create-booking com a mesma vaga, datas, tarifa, veículo, passageiros e PCD, e abre o checkout da nova", async () => {
    banco();
    abre();
    await userEvent.click(refazer());

    await waitFor(() => expect(onde()).toBe("/checkout/MP-NEW002"));
    expect(createMutate).toHaveBeenCalledTimes(1);
    expect(createMutate).toHaveBeenCalledWith(
      expect.objectContaining({
        location_parking_type_id: "lpt-1",
        check_in_at: CHECK_IN,
        check_out_at: CHECK_OUT,
        fare_tier: "flex",
        vehicle_id: "veh-1",
        passenger_count: 3,
        has_pcd: true,
        coupon_code: null,
        origin: "hub_search",
      }),
    );
    // A vaga foi resolvida pela unidade + tipo da reserva expirada.
    const vaga = leituras.find((u) => u.includes("/location_parking_type"))!;
    expect(vaga).toContain("location_id=eq.loc-1");
    expect(vaga).toContain("is_active=eq.true");
    expect(vaga).toContain("company_parking_type.parking_type_id=eq.pt-covered");
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it("nunca escreve na reserva expirada: só leituras, e a criação não leva o id nem o código dela", async () => {
    banco();
    abre();
    await userEvent.click(refazer());
    await waitFor(() => expect(onde()).toBe("/checkout/MP-NEW002"));

    expect(escritas).toEqual([]);
    expect(leituras.length).toBeGreaterThan(0);
    const corpo = JSON.stringify(createMutate.mock.calls[0][0]);
    expect(corpo).not.toContain("bk-old");
    expect(corpo).not.toContain("MP-OLD001");
  });

  it("repassa o cupom da reserva expirada", async () => {
    banco();
    abre({ ...expirada, coupon: { code: "PROMO10", discount_applied: 10 } });
    await userEvent.click(refazer());
    await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1));
    expect(createMutate.mock.calls[0][0].coupon_code).toBe("PROMO10");
  });

  it("duplo clique gera uma única criação", async () => {
    banco();
    let libera!: (v: unknown) => void;
    createMutate.mockReturnValue(new Promise((r) => (libera = r)));
    abre();
    const botao = refazer();
    // Dois cliques no mesmo instante, antes de a tela redesenhar o botão travado.
    botao.click();
    botao.click();
    await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("button", { name: "Refazendo…" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Refazendo…" }));

    libera({ code: "MP-NEW002", booking_id: "bk-new", total_amount: 189.9, days: 6, expires_at: "2099-01-01T00:00:00Z" });
    await waitFor(() => expect(onde()).toBe("/checkout/MP-NEW002"));
    expect(createMutate).toHaveBeenCalledTimes(1);
  });

  it("criação falhou (esgotado, indisponível, erro): vai para a ficha com as datas e avisa", async () => {
    banco();
    createMutate.mockRejectedValue(new Error("Sem vagas para o período"));
    abre();
    await userEvent.click(refazer());

    await waitFor(() => expect(onde()).toContain("/estacionamentos/"));
    esperaFichaComDatas();
    expect(toast.warning).toHaveBeenCalledWith(
      "Não deu para refazer a reserva com as mesmas datas. Confira a disponibilidade e o valor antes de reservar.",
      expect.anything(),
    );
    expect(escritas).toEqual([]);
  });

  it("total diferente: não abre o checkout da nova, vai para a ficha com as datas e avisa do valor", async () => {
    banco({ nova: { total_amount: 209.9, fare_tier: "flex" } });
    createMutate.mockResolvedValue({ code: "MP-NEW002", booking_id: "bk-new", total_amount: 209.9, days: 6, expires_at: "2099-01-01T00:00:00Z" });
    abre();
    await userEvent.click(refazer());

    await waitFor(() => expect(onde()).toContain("/estacionamentos/"));
    esperaFichaComDatas();
    expect(onde()).not.toContain("/checkout/");
    expect(toast.warning).toHaveBeenCalledWith(
      "O valor dessa vaga mudou. Confira o novo valor antes de reservar.",
      expect.anything(),
    );
  });

  it("tarifa diferente na reserva criada também conta como mudança", async () => {
    banco({ nova: { total_amount: 189.9, fare_tier: "basica" } });
    abre();
    await userEvent.click(refazer());
    await waitFor(() => expect(onde()).toContain("/estacionamentos/"));
    expect(toast.warning).toHaveBeenCalledWith(
      "O valor dessa vaga mudou. Confira o novo valor antes de reservar.",
      expect.anything(),
    );
  });

  it("vaga que não dá para resolver com segurança (nenhuma ou mais de uma): ficha, sem criar nada", async () => {
    banco({ vagas: [{ id: "lpt-1" }, { id: "lpt-2" }] });
    abre();
    await userEvent.click(refazer());
    await waitFor(() => expect(onde()).toContain("/estacionamentos/"));
    esperaFichaComDatas();
    expect(createMutate).not.toHaveBeenCalled();
  });

  it("entrada que já passou: ficha sem as datas vencidas, sem criar nada", async () => {
    banco();
    abre({ ...expirada, check_in_at: "2020-01-01T10:00:00.000Z", check_out_at: "2020-01-05T10:00:00.000Z" });
    await userEvent.click(refazer());

    await waitFor(() => expect(onde()).toBe("/estacionamentos/aeroporto-guarulhos/aeropark?vaga=covered"));
    expect(createMutate).not.toHaveBeenCalled();
    expect(toast.warning).toHaveBeenCalledWith(
      "As datas dessa reserva já passaram. Escolha novas datas para reservar.",
      expect.anything(),
    );
  });

  it("sem a ficha pública da unidade, o destino do aviso é a home", async () => {
    banco({ slugs: { lote: null, destino: null } });
    createMutate.mockRejectedValue(new Error("erro"));
    abre();
    await userEvent.click(refazer());
    await waitFor(() => expect(toast.warning).toHaveBeenCalled());
    expect(onde()).toBe("/");
  });
});
