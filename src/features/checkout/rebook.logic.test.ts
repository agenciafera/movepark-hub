import { describe, expect, it } from "vitest";
import {
  buildRebookPayload,
  expectedTotalCents,
  isCheckInPast,
  isSameOffer,
  normalizeFare,
  rebookFallbackPath,
  rebookOrigin,
  type RebookSource,
  type RebookTarget,
} from "./rebook.logic";

const booking: RebookSource = {
  total_amount: 189.9,
  check_in_at: "2027-03-10T13:00:00.000Z",
  check_out_at: "2027-03-15T21:00:00.000Z",
  fare_tier: "flex",
  vehicle_id: "veh-1",
  passenger_count: 3,
  has_pcd: true,
  coupon: null,
  items: [{ item_type: "parking", subtotal: 189.9, parking_type: { code: "covered" } }],
};

const target: RebookTarget = {
  locationParkingTypeId: "lpt-1",
  destinoSlug: "aeroporto-guarulhos",
  loteSlug: "aeropark",
  origin: "hub_search",
};

describe("buildRebookPayload", () => {
  it("repete vaga, datas, tarifa, veículo, passageiros e PCD", () => {
    expect(buildRebookPayload(booking, target)).toEqual({
      location_parking_type_id: "lpt-1",
      check_in_at: "2027-03-10T13:00:00.000Z",
      check_out_at: "2027-03-15T21:00:00.000Z",
      vehicle_id: "veh-1",
      passenger_count: 3,
      has_pcd: true,
      coupon_code: null,
      fare_tier: "flex",
      origin: "hub_search",
    });
  });

  it("repassa o cupom da reserva expirada, sem inventar", () => {
    expect(buildRebookPayload({ ...booking, coupon: { code: "PROMO10" } }, target)?.coupon_code).toBe("PROMO10");
  });

  it("sem a vaga resolvida, ou com tarifa desconhecida, não monta nada", () => {
    expect(buildRebookPayload(booking, { ...target, locationParkingTypeId: null })).toBeNull();
    expect(buildRebookPayload({ ...booking, fare_tier: "premium" }, target)).toBeNull();
  });

  it("reserva sem tarifa gravada refaz na Básica, o padrão da Edge", () => {
    expect(buildRebookPayload({ ...booking, fare_tier: null }, target)?.fare_tier).toBe("basica");
    expect(normalizeFare(undefined)).toBe("basica");
  });
});

describe("rebookOrigin", () => {
  it("repete a origem do site e troca o resto por entrada direta", () => {
    expect(rebookOrigin("hub_search")).toBe("hub_search");
    expect(rebookOrigin("hub_destino")).toBe("hub_destino");
    expect(rebookOrigin("hub_direct")).toBe("hub_direct");
    // Origem de agente ou de white-label não é do navegador declarar.
    expect(rebookOrigin("whatsapp-bot")).toBe("hub_direct");
    expect(rebookOrigin("white_label")).toBe("hub_direct");
    expect(rebookOrigin(null)).toBe("hub_direct");
  });
});

describe("isCheckInPast", () => {
  const agora = new Date("2027-03-10T12:00:00.000Z");
  it("entrada futura não passou; entrada vencida ou ilegível passou", () => {
    expect(isCheckInPast("2027-03-10T13:00:00.000Z", agora)).toBe(false);
    expect(isCheckInPast("2027-03-10T11:59:00.000Z", agora)).toBe(true);
    expect(isCheckInPast("2027-03-10T12:00:00.000Z", agora)).toBe(true);
    expect(isCheckInPast("não é data", agora)).toBe(true);
  });
});

describe("isSameOffer", () => {
  it("mesmo total e mesma tarifa: igual", () => {
    expect(isSameOffer(booking, { total_amount: 189.9, fare_tier: "flex" })).toBe(true);
  });

  it("um centavo de diferença já é valor diferente", () => {
    expect(isSameOffer(booking, { total_amount: 189.91, fare_tier: "flex" })).toBe(false);
    expect(isSameOffer(booking, { total_amount: 179.9, fare_tier: "flex" })).toBe(false);
  });

  it("tarifa diferente é oferta diferente, mesmo com o total igual", () => {
    expect(isSameOffer(booking, { total_amount: 189.9, fare_tier: "basica" })).toBe(false);
  });

  it("valor ilegível conta como diferente", () => {
    expect(isSameOffer(booking, { total_amount: Number.NaN, fare_tier: "flex" })).toBe(false);
  });

  it("compara sem os adicionais, que a reserva nova não leva", () => {
    const comAdicional: RebookSource = {
      ...booking,
      total_amount: 239.9,
      items: [...booking.items, { item_type: "add_on", subtotal: 50, parking_type: null }],
    };
    expect(expectedTotalCents(comAdicional)).toBe(18990);
    expect(isSameOffer(comAdicional, { total_amount: 189.9, fare_tier: "flex" })).toBe(true);
    expect(isSameOffer(comAdicional, { total_amount: 239.9, fare_tier: "flex" })).toBe(false);
  });
});

describe("rebookFallbackPath", () => {
  it("monta a ficha com o tipo de vaga e as datas", () => {
    const path = rebookFallbackPath(booking, target, true);
    const [base, query] = path.split("?");
    expect(base).toBe("/estacionamentos/aeroporto-guarulhos/aeropark");
    const params = new URLSearchParams(query);
    expect(params.get("vaga")).toBe("covered");
    expect(params.get("from")).toBe("2027-03-10T13:00:00.000Z");
    expect(params.get("to")).toBe("2027-03-15T21:00:00.000Z");
    // A ficha lê as duas com `new Date(...)`.
    expect(new Date(params.get("from")!).toISOString()).toBe(booking.check_in_at);
  });

  it("datas que já passaram não vão na URL", () => {
    expect(rebookFallbackPath(booking, target, false)).toBe(
      "/estacionamentos/aeroporto-guarulhos/aeropark?vaga=covered",
    );
  });

  it("sem os slugs públicos, cai na home", () => {
    expect(rebookFallbackPath(booking, null, true)).toBe("/");
    expect(rebookFallbackPath(booking, { destinoSlug: null, loteSlug: "aeropark" }, true)).toBe("/");
  });
});
