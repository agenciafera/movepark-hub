import * as React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, fireEvent, within } from "@testing-library/react";
import { renderWithProviders, mockAuth } from "@/test/utils";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { ReservationCard } from "./ReservationCard";

/**
 * Clarity, dez/2026: "Esgotado pro seu período." e o botão apagado logo abaixo juntavam cliques
 * mortos. O aviso agora tem saída: outras datas (abre o calendário) e outros estacionamentos do
 * mesmo destino com vaga no mesmo período, vindos de UMA chamada à busca.
 */

const avail = vi.hoisted(() => ({ data: undefined as unknown }));
const busca = vi.hoisted(() => ({
  chamadas: [] as unknown[],
  retorno: { data: undefined as unknown, isLoading: false, isError: false },
}));

vi.mock("./api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./api")>();
  return {
    ...actual,
    useSimulatePrice: () => ({ data: { price: 100, currency: "BRL" }, isFetching: false }),
    useAvailability: () => ({ data: avail.data }),
    useCreateBooking: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useValidateCoupon: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useDebounced: <T,>(v: T) => v,
  };
});
vi.mock("@/features/fares/api", () => ({ useUnitFares: () => ({ data: [] }) }));
vi.mock("@/features/search/useSearchResults", () => ({
  useSearchResults: (filtros: unknown) => {
    busca.chamadas.push(filtros);
    return filtros ? busca.retorno : { data: undefined, isLoading: false, isError: false };
  },
}));
vi.mock("@/hooks/useMediaQuery", () => ({ useIsMobile: vi.fn() }));
const saida = vi.hoisted(() => ({ recordExitClick: vi.fn(), trackEcommerce: vi.fn() }));
vi.mock("./exitClick", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./exitClick")>()),
  recordExitClick: saida.recordExitClick,
}));
vi.mock("@/lib/analytics", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/analytics")>()),
  trackEcommerce: saida.trackEcommerce,
}));

const listing = {
  id: "lpt-1",
  company: { slug: "aeropark", name: "Aeropark" },
  location: {
    id: "loc-1",
    slug: "unidade-1",
    name: "Unidade 1",
    destination: {
      code: "GRU",
      public_slug: "aeroporto-guarulhos",
      short_name: "Guarulhos (GRU)",
      name: "Aeroporto de Guarulhos",
    },
  },
  parking_type: { code: "coberto", name: "Coberto" },
  company_parking_type: { base_price: 150 },
} as never;

const from = new Date("2027-05-10T12:00:00Z");
const to = new Date("2027-05-13T12:00:00Z");

const esgotado = {
  ok: false,
  sold_out: true,
  past_ok: true,
  min_stay_ok: true,
  min_date_ok: true,
  advance_ok: true,
  near_capacity: false,
  reasons: ["sold_out"],
};

function resultado(id: string, over: { soldOut?: boolean; total?: number } = {}) {
  return {
    id: `lpt-${id}`,
    operator: { slug: id, name: `Park ${id}` },
    location: {
      id,
      slug: id,
      name: "Guarulhos",
      public_name: `Park ${id} Guarulhos`,
      public_path: `/estacionamentos/aeroporto-guarulhos/${id}`,
      distance_km: 3,
    },
    parking_type: { code: "covered", name: "Coberta" },
    availability: { sold_out: over.soldOut ?? false },
    price: { total: over.total ?? 90, days: 3, per_day: 30, showcase: false },
    min_stay_days: null,
  };
}

function montar(props: Partial<React.ComponentProps<typeof ReservationCard>> = {}, route?: string) {
  return renderWithProviders(
    <ReservationCard listing={listing} initialFrom={from} initialTo={to} {...props} />,
    { auth: mockAuth({ session: null }), route: route ?? "/estacionamentos/aeroporto-guarulhos/x" },
  );
}

beforeEach(() => {
  vi.mocked(useIsMobile).mockReturnValue(false);
  avail.data = esgotado;
  busca.chamadas = [];
  saida.recordExitClick.mockClear();
  saida.trackEcommerce.mockClear();
  busca.retorno = {
    data: {
      results: [
        resultado("loc-1"),
        resultado("cheio", { soldOut: true }),
        resultado("a", { total: 90 }),
        resultado("b", { total: 110 }),
      ],
    },
    isLoading: false,
    isError: false,
  };
});

describe("ReservationCard: período esgotado tem saída", () => {
  it("mostra o aviso em role=status, as alternativas do destino e o link para a busca", () => {
    montar({}, "/estacionamentos/aeroporto-guarulhos/x?cupom=VOLTA10");

    expect(screen.getByRole("status")).toHaveTextContent("Esgotado pro seu período.");

    const saida = within(screen.getByTestId("saida-do-esgotado"));
    // Só quem tem vaga e não é a própria unidade, na ordem da busca.
    const links = saida.getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual([
      expect.stringContaining("Park a Guarulhos"),
      expect.stringContaining("Park b Guarulhos"),
      expect.stringContaining("Ver estacionamentos disponíveis em Guarulhos (GRU)"),
    ]);
    expect(links[0]).toHaveTextContent("R$ 90,00");

    const alternativa = new URL(links[0].getAttribute("href")!, "https://x.test");
    expect(alternativa.pathname).toBe("/estacionamentos/aeroporto-guarulhos/a");
    expect(alternativa.searchParams.get("from")).toBe(from.toISOString());
    expect(alternativa.searchParams.get("to")).toBe(to.toISOString());
    expect(alternativa.searchParams.get("vaga")).toBe("covered");
    expect(alternativa.searchParams.get("cupom")).toBe("VOLTA10");

    const buscaUrl = new URL(links[2].getAttribute("href")!, "https://x.test");
    expect(buscaUrl.pathname).toBe("/search");
    expect(buscaUrl.searchParams.get("dest")).toBe("GRU");
    expect(buscaUrl.searchParams.get("from")).toBe(from.toISOString());
    expect(buscaUrl.searchParams.get("to")).toBe(to.toISOString());
    expect(buscaUrl.searchParams.get("cupom")).toBe("VOLTA10");
  });

  it("faz uma busca só, do destino no período escolhido", () => {
    montar();
    const comFiltro = busca.chamadas.filter(Boolean);
    expect(new Set(comFiltro.map((f) => JSON.stringify(f))).size).toBe(1);
    expect(comFiltro[0]).toMatchObject({
      dest: "GRU",
      from: from.toISOString(),
      to: to.toISOString(),
    });
  });

  it("com vaga no período, não busca alternativas nem mostra a saída", () => {
    avail.data = undefined;
    montar();
    expect(screen.queryByTestId("saida-do-esgotado")).toBeNull();
    expect(busca.chamadas.filter(Boolean)).toEqual([]);
  });

  it("busca vazia, com erro ou carregando: o link para a busca continua", () => {
    busca.retorno = { data: { results: [] }, isLoading: false, isError: false };
    const vazia = montar();
    expect(
      screen.getByRole("link", { name: /Ver estacionamentos disponíveis em Guarulhos/ }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Com vaga no seu período")).toBeNull();
    vazia.unmount();

    busca.retorno = { data: undefined, isLoading: false, isError: true };
    const erro = montar();
    expect(
      screen.getByRole("link", { name: /Ver estacionamentos disponíveis em Guarulhos/ }),
    ).toBeInTheDocument();
    erro.unmount();

    busca.retorno = { data: undefined, isLoading: true, isError: false };
    montar();
    expect(screen.getByTestId("alternativas-carregando")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Ver estacionamentos disponíveis em Guarulhos/ }),
    ).toBeInTheDocument();
  });

  it("quem chegou pela origem do parceiro só ganha 'Ver outras datas', sem busca", () => {
    montar({ semNavegacao: true });
    const saida = within(screen.getByTestId("saida-do-esgotado"));
    expect(saida.getByRole("button", { name: "Ver outras datas" })).toBeInTheDocument();
    expect(saida.queryAllByRole("link")).toEqual([]);
    expect(busca.chamadas.filter(Boolean)).toEqual([]);
  });

  it("publica o esgotado no resumo, para a barra fixa do celular", () => {
    const onSummaryChange = vi.fn();
    montar({ onSummaryChange });
    expect(onSummaryChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ canReserve: false, soldOut: true }),
    );
  });

  it("'Ver outras datas' abre o calendário no desktop (popover)", () => {
    montar();
    expect(document.querySelector("[data-radix-popper-content-wrapper]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ver outras datas" }));
    expect(document.querySelector("[data-radix-popper-content-wrapper]")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Aplicar" })).toBeInTheDocument();
  });

  it("'Ver outras datas' abre o calendário no celular (folha em tela cheia)", () => {
    vi.mocked(useIsMobile).mockReturnValue(true);
    montar();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ver outras datas" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Quando você viaja?")).toBeInTheDocument();
  });

  it("o sinal de fora (barra fixa) abre o calendário do card, e só quando muda", () => {
    vi.mocked(useIsMobile).mockReturnValue(true);
    function Pagina() {
      const [sinal, setSinal] = React.useState(0);
      return (
        <>
          <button type="button" onClick={() => setSinal((n) => n + 1)}>
            barra
          </button>
          <ReservationCard
            listing={listing}
            initialFrom={from}
            initialTo={to}
            openDatesSignal={sinal}
          />
        </>
      );
    }
    renderWithProviders(<Pagina />, { auth: mockAuth({ session: null }) });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "barra" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

/**
 * Dez/2026: a ficha de unidade externa mostrava o link de saída num período em que o site do
 * parceiro respondia "não há mais vagas". Com o esgotado do white-label chegando por
 * `check_availability`, o link vira botão apagado e a saída é o aviso logo acima.
 */
describe("ReservationCard: unidade externa esgotada não manda ao site do parceiro", () => {
  const externa = {
    ...(listing as Record<string, unknown>),
    location: {
      ...(listing as { location: Record<string, unknown> }).location,
      checkout_mode: "external",
    },
    external_checkout_url: "https://parceiro.example/reservar",
  } as never;

  function eventosDeSaida() {
    return saida.trackEcommerce.mock.calls.filter(([nome]) => nome === "external_checkout_click");
  }

  it.each([
    ["modo normal", false],
    ["origem do parceiro (semNavegacao)", true],
  ])("%s: CTA apagado com 'Esgotado pro seu período', sem link, e a saída visível", (_n, semNavegacao) => {
    montar({ listing: externa, semNavegacao });

    const cta = screen.getByTestId("external-checkout-cta");
    expect(cta.tagName).toBe("BUTTON");
    expect(cta).toBeDisabled();
    expect(cta).toHaveTextContent("Esgotado pro seu período");
    expect(cta).not.toHaveAttribute("href");
    expect(screen.queryByRole("link", { name: /Reservar no site do estacionamento/ })).toBeNull();
    // Nenhum link do card aponta para o site do parceiro.
    expect(
      screen.queryAllByRole("link").filter((l) => l.getAttribute("href")?.includes("parceiro.example")),
    ).toEqual([]);

    fireEvent.click(cta);
    expect(saida.recordExitClick).not.toHaveBeenCalled();
    expect(eventosDeSaida()).toEqual([]);

    const aviso = within(screen.getByTestId("saida-do-esgotado"));
    expect(aviso.getByRole("status")).toHaveTextContent("Esgotado pro seu período.");
    expect(aviso.getByRole("button", { name: "Ver outras datas" })).toBeInTheDocument();
  });

  it("modo normal: as alternativas e o link para a busca seguem no aviso", () => {
    montar({ listing: externa });
    const aviso = within(screen.getByTestId("saida-do-esgotado"));
    expect(aviso.getByText("Com vaga no seu período")).toBeInTheDocument();
    const busca_ = aviso.getByRole("link", { name: /Ver estacionamentos disponíveis em Guarulhos/ });
    expect(new URL(busca_.getAttribute("href")!, "https://x.test").pathname).toBe("/search");
  });

  it("origem do parceiro: sem alternativas, sem link para /search e sem chamar a busca", () => {
    montar({ listing: externa, semNavegacao: true });
    const aviso = within(screen.getByTestId("saida-do-esgotado"));
    expect(aviso.queryAllByRole("link")).toEqual([]);
    expect(screen.queryByText("Com vaga no seu período")).toBeNull();
    expect(screen.queryByRole("link", { name: /Ver estacionamentos disponíveis/ })).toBeNull();
    expect(
      screen.queryAllByRole("link").filter((l) => l.getAttribute("href")?.startsWith("/search")),
    ).toEqual([]);
    expect(busca.chamadas.filter(Boolean)).toEqual([]);
  });

  it("com vaga no período, o CTA externo segue link, com href e com o registro do clique", () => {
    avail.data = undefined;
    montar({ listing: externa });

    const cta = screen.getByTestId("external-checkout-cta");
    expect(cta.tagName).toBe("A");
    expect(cta).toHaveTextContent("Reservar no site do estacionamento");
    expect(cta.getAttribute("href")).toContain("https://parceiro.example/reservar");
    expect(screen.queryByTestId("saida-do-esgotado")).toBeNull();

    // O jsdom/happy-dom não navega: o clique só dispara o registro.
    cta.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(cta);
    expect(saida.recordExitClick).toHaveBeenCalledTimes(1);
    expect(eventosDeSaida()).toHaveLength(1);
  });

  it("sem datas escolhidas nada muda: 'Escolher datas', sem link de saída", () => {
    montar({ listing: externa, initialFrom: undefined, initialTo: undefined });
    expect(screen.getByRole("button", { name: "Escolher datas" })).toBeDisabled();
    expect(screen.queryByTestId("external-checkout-cta")).toBeNull();
    expect(screen.queryByTestId("saida-do-esgotado")).toBeNull();
  });
});
