import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mockAuth, renderWithProviders } from "@/test/utils";
import OperatorBookings from "./bookings";
import { useBookingsPage } from "@/features/bookings/api";
import { useHasWl } from "@/features/companies/useHasWl";
import type { UnifiedBookingRow, WlListRow } from "@/types/domain";

// Quem recorta é o servidor (bookings_list_page, coberto no pgTAP bookings_list_page): só vê
// reserva do site quem tem white-label, e o estacionamento só vê o que virou venda. Aqui o foco é
// a tela: uma lista só, etiqueta e filtro de origem apenas para quem tem white-label, e a reserva do
// site abrindo a tela dela (reservas-unificadas-hub-wl.md § 3).
const hubMutate = vi.fn().mockResolvedValue(undefined);
const wlMutate = vi.fn().mockResolvedValue({});
const wlPerms = { data: { enabled: true, attendance: true, license_plate: true } };
vi.mock("@/features/bookings/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/bookings/api")>();
  return {
    ...actual,
    useBookingsPage: vi.fn(),
    useUpdateBookingStatus: () => ({ mutateAsync: hubMutate }),
  };
});
vi.mock("@/features/wl-bookings/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/features/wl-bookings/api")>();
  return {
    ...actual,
    useWlBookingActions: () => wlPerms,
    useWlBookingAction: () => ({ mutateAsync: wlMutate }),
  };
});
vi.mock("@/features/companies/useHasWl", () => ({ useHasWl: vi.fn() }));
const unidades = { data: [] as { id: string; name: string }[] };
vi.mock("@/features/locations/api", () => ({ useOperatorLocations: () => unidades }));
const mockNavigate = vi.fn();
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return { ...actual, useNavigate: () => mockNavigate };
});

const RESERVA_DO_SITE: WlListRow = {
  id: "w-1",
  company_id: "company-1",
  company_name: "Abbapark",
  wl_order_number: "271001-0001",
  status: "confirmed",
  wl_status: "complete",
  site_status: "confirmed",
  origin: "reserva-online",
  check_in_at: "2027-10-02T01:00:00Z",
  check_out_at: "2027-10-05T09:30:00Z",
  license_plate: "ABC1D23",
  passenger_count: 2,
  has_pcd: false,
  total_cents: 15050,
  paid_total_cents: 15050,
  attendance_status: "pendente",
  attendance_marked_at: null,
  customer_name: "Ana Souza",
  customer_email: "ana@ex.com",
  customer_phone: "11999990000",
  wl_created_at: "2027-09-20T13:00:00Z",
  synced_at: "2027-09-20T13:10:00Z",
  location_id: "loc-1",
  location_name: "Aeroporto Afonso Pena",
  location_parking_type_id: "lpt-1",
  parking_type_name: "Vaga Coberta",
  category_slug: "aeroporto-afonso-pena",
  product_slug: "vaga-coberta",
};

const reservaHub = (code: string, origin: string | null = null) =>
  ({
    source: "hub",
    id: code,
    booking: {
      id: code,
      code,
      status: "confirmed",
      origin,
      created_at: "2026-10-08T13:07:00Z",
      check_in_at: "2026-10-10T08:30:00Z",
      check_out_at: "2026-10-14T01:00:00Z",
      total_amount: 136.5,
      price_breakdown: {
        days: 4,
        line_items: [
          { kind: "parking", subtotal: 111.6 },
          { kind: "fare", tier: "superflex", subtotal: 24.9 },
        ],
      },
      customer_name: "Cliente " + code,
      location: { name: "Abbapark" },
      payments: [{ status: "paid", method: "pix", created_at: "2026-10-08T13:10:00Z" }],
      fare_extensions: [],
    },
  }) as unknown as UnifiedBookingRow;

function setup(opts: {
  hasWl: boolean;
  rows: UnifiedBookingRow[];
  total?: number;
  route?: string;
  hasScope?: (escopo: string) => boolean;
}) {
  vi.mocked(useHasWl).mockReturnValue({ hasWl: opts.hasWl, isLoading: false });
  vi.mocked(useBookingsPage).mockReturnValue({
    data: { rows: opts.rows, total: opts.total ?? opts.rows.length, summary: undefined },
    isLoading: false,
  } as never);
  renderWithProviders(<OperatorBookings />, {
    auth: mockAuth({
      effectiveCompanyIds: ["company-1"],
      hasScope: opts.hasScope ?? (() => true),
    }),
    route: opts.route ?? "/operator/bookings",
  });
}

const site = (checkInAt?: string): UnifiedBookingRow => ({
  source: "wl",
  id: "w-1",
  wl: { ...RESERVA_DO_SITE, check_in_at: checkInAt ?? RESERVA_DO_SITE.check_in_at },
});

describe("OperatorBookings · estacionamento sem white-label", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("a tela é a de sempre: sem aba, sem etiqueta, sem filtro de origem", () => {
    setup({ hasWl: false, rows: [reservaHub("MP-PAGA"), reservaHub("MP-VIA-WL", "white_label")] });
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Origem da reserva" })).not.toBeInTheDocument();
    expect(screen.queryByText("Hub")).not.toBeInTheDocument();
    expect(screen.queryByText("White-label")).not.toBeInTheDocument();
    expect(screen.getByText("MP-VIA-WL")).toBeInTheDocument();
  });

  it("pede ao servidor só o Hub e só o que virou venda", () => {
    setup({ hasWl: false, rows: [] });
    const f = vi.mocked(useBookingsPage).mock.calls[0][0];
    expect(f.source).toBe("hub");
    expect(f.partnerView).toBe(true);
    expect(f.dateField).toBe("check_in_at");
  });

  it("a coluna mostra as diárias, não o total com a proteção", () => {
    setup({ hasWl: false, rows: [reservaHub("MP-PAGA")] });
    expect(screen.getByRole("columnheader", { name: "Diárias" })).toBeInTheDocument();
    expect(screen.getByText(/111,60/)).toBeInTheDocument();
    // E ao lado vem o valor pago, para o operador conferir sem abrir a reserva.
    expect(screen.getByRole("columnheader", { name: "Valor pago" })).toBeInTheDocument();
    expect(screen.getByText(/136,50/)).toBeInTheDocument();
  });
});

/**
 * Balcão (papel Operação, sem finance:read), 23/11/2026: a lista lê as reservas pela RPC do balcão
 * (sem valor) e as colunas de valor somem, porque o servidor não as entrega. Quem tem o escopo
 * financeiro (Dono, Gerente, Financeiro) segue lendo a tabela e vendo as colunas. Operação com
 * valores (bookings:amounts, 03/12/2026) fica no meio: a RPC devolve o snapshot reduzido às linhas
 * de vaga, então Diárias fica e Valor pago some.
 */
describe("OperatorBookings · balcão sem dinheiro", () => {
  beforeEach(() => vi.restoreAllMocks());

  const SO_OPERACAO = (e: string) => e !== "finance:read" && e !== "bookings:amounts";
  const OPERACAO_COM_VALORES = (e: string) => e !== "finance:read";

  const semValor = () => {
    const r = reservaHub("MP-BALCAO") as Extract<UnifiedBookingRow, { source: "hub" }>;
    return {
      ...r,
      booking: { ...r.booking, total_amount: null, price_breakdown: null },
    } as unknown as UnifiedBookingRow;
  };
  const soDiarias = () => {
    const r = reservaHub("MP-DIARIAS") as Extract<UnifiedBookingRow, { source: "hub" }>;
    return {
      ...r,
      booking: {
        ...r.booking,
        total_amount: null,
        price_breakdown: { days: 4, line_items: [{ kind: "parking", subtotal: 111.6 }] },
      },
    } as unknown as UnifiedBookingRow;
  };

  it("Operação pede a lista pelo caminho do balcão e não mostra coluna de valor nenhuma", () => {
    setup({ hasWl: false, rows: [semValor()], hasScope: SO_OPERACAO });
    const f = vi.mocked(useBookingsPage).mock.calls.at(-1)![0];
    expect(f.counter).toBe(true);
    expect(screen.getByText("MP-BALCAO")).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Diárias" })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Valor" })).not.toBeInTheDocument();
    // A exceção de 24/11 (só o total pago) saiu em 03/12/2026: quem precisa de número tem papel próprio.
    expect(screen.queryByRole("columnheader", { name: "Valor pago" })).not.toBeInTheDocument();
    // O resto da linha segue: pagamento, estadia e o cliente.
    expect(screen.getByRole("columnheader", { name: "Pagamento" })).toBeInTheDocument();
    expect(screen.getByText("Cliente MP-BALCAO")).toBeInTheDocument();
  });

  it("Operação com valores: segue no caminho do balcão, vê as diárias e não vê o valor pago", () => {
    setup({ hasWl: false, rows: [soDiarias()], hasScope: OPERACAO_COM_VALORES });
    const f = vi.mocked(useBookingsPage).mock.calls.at(-1)![0];
    expect(f.counter).toBe(true);
    expect(screen.getByRole("columnheader", { name: "Diárias" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Valor pago" })).not.toBeInTheDocument();
    expect(screen.getByText(/111,60/)).toBeInTheDocument();
    expect(screen.getByText("4 × R$ 27,90")).toBeInTheDocument();
  });

  it("com finance:read, a lista é a de sempre: tabela e coluna de diárias", () => {
    setup({ hasWl: false, rows: [reservaHub("MP-PAGA")], hasScope: () => true });
    const f = vi.mocked(useBookingsPage).mock.calls.at(-1)![0];
    expect(f.counter).toBe(false);
    expect(screen.getByRole("columnheader", { name: "Diárias" })).toBeInTheDocument();
  });
});

describe("OperatorBookings · estacionamento com white-label", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("Hub e site na mesma lista, sem etiqueta na linha, com o filtro de origem", () => {
    setup({ hasWl: true, rows: [site(), reservaHub("MP-PAGA")] });
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.getByText("271001-0001")).toBeInTheDocument();
    expect(screen.getByText("MP-PAGA")).toBeInTheDocument();
    const tabela = screen.getByRole("table");
    // A etiqueta Hub / White-label saiu da linha (13/11/2026): quem diz a origem é o filtro.
    expect(within(tabela).queryByText("White-label")).not.toBeInTheDocument();
    expect(within(tabela).queryByText("Hub")).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Origem da reserva" })).toBeInTheDocument();
    // O site mostra o mesmo valor em Diárias e em Valor pago.
    expect(screen.getAllByText(/150,50/).length).toBeGreaterThan(0);
  });

  it("data de criação e canal ficam em colunas separadas", () => {
    setup({ hasWl: true, rows: [site()] });
    const cabecalhos = screen.getAllByRole("columnheader").map((h) => h.textContent);
    expect(cabecalhos.indexOf("Canal")).toBe(cabecalhos.indexOf("Criada em") + 1);
    const celula = screen.getByText("Reserva online").closest("td")!;
    expect(celula.textContent).toBe("Reserva online");
  });

  it("pagina pelo servidor", async () => {
    setup({ hasWl: true, rows: [reservaHub("MP-PAGA")], total: 120 });
    expect(screen.getByText("1 a 50 de 120")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Próxima" }));
    const ultima = vi.mocked(useBookingsPage).mock.calls.at(-1)![0];
    expect(ultima.page).toBe(1);
  });

  it("a reserva do site abre a tela de detalhe dela", async () => {
    setup({ hasWl: true, rows: [site()] });
    await userEvent.click(screen.getByText("Ana Souza"));
    expect(mockNavigate).toHaveBeenCalledWith("/operator/bookings/site/w-1");
  });

  it("ação em massa: seleciona Hub e site e marca a chegada, cada um pelo seu caminho", async () => {
    hubMutate.mockClear();
    wlMutate.mockClear();
    setup({ hasWl: true, rows: [site("2020-01-01T10:00:00Z"), reservaHub("MP-PAGA")] });
    await userEvent.click(screen.getByRole("checkbox", { name: "Selecionar todas desta página" }));
    expect(screen.getByTestId("acao-em-massa")).toHaveTextContent("2 selecionadas");
    await userEvent.click(screen.getByRole("button", { name: "Cliente chegou" }));
    expect(hubMutate).toHaveBeenCalledWith(
      expect.objectContaining({ bookingId: "MP-PAGA", status: "checked_in" }),
    );
    expect(wlMutate).toHaveBeenCalledWith({
      action: "attendance",
      wlBookingId: "w-1",
      status: "compareceu",
    });
  });
});

describe("OperatorBookings · ação em massa sem permissão", () => {
  it("sem bookings:checkin nem :write, não há coluna de seleção", () => {
    vi.mocked(useHasWl).mockReturnValue({ hasWl: true, isLoading: false });
    vi.mocked(useBookingsPage).mockReturnValue({
      data: { rows: [site()], total: 1, summary: undefined },
      isLoading: false,
    } as never);
    renderWithProviders(<OperatorBookings />, {
      auth: mockAuth({
        effectiveCompanyIds: ["company-1"],
        hasScope: (s) => !s.startsWith("bookings:"),
      }),
      route: "/operator/bookings",
    });
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });
});

describe("OperatorBookings · filtros no endereço (13/10/2026)", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("filtros e página vêm da URL: sobrevivem ao F5", () => {
    setup({
      hasWl: true,
      rows: [],
      route: "/operator/bookings?status=cancelled&origem=wl&pagina=3&q=ana",
    });
    const f = vi.mocked(useBookingsPage).mock.calls.at(-1)![0];
    // pagina=3 na URL é a terceira página (índice 2 na consulta).
    expect(f).toMatchObject({ status: ["cancelled"], source: "wl", page: 2, search: "ana" });
    expect(screen.getByLabelText("Busca")).toHaveValue("ana");
  });

  it("Limpar filtros volta tudo ao padrão e para a primeira página", async () => {
    setup({ hasWl: true, rows: [], route: "/operator/bookings?status=cancelled&pagina=2" });
    await userEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    const f = vi.mocked(useBookingsPage).mock.calls.at(-1)![0];
    expect(f).toMatchObject({ status: undefined, page: 0 });
    expect(screen.getByRole("button", { name: "Limpar filtros" })).toBeDisabled();
  });

  it("filtro de unidade só aparece com mais de uma, e recorta pela escolhida", () => {
    unidades.data = [
      { id: "loc-1", name: "Afonso Pena" },
      { id: "loc-2", name: "Congonhas" },
    ];
    setup({ hasWl: false, rows: [], route: "/operator/bookings?unidade=loc-2" });
    expect(screen.getByLabelText("Unidade")).toBeInTheDocument();
    expect(vi.mocked(useBookingsPage).mock.calls.at(-1)![0].locationIds).toEqual(["loc-2"]);
    unidades.data = [];
  });

  it("com uma unidade só, nada de filtro de unidade", () => {
    unidades.data = [{ id: "loc-1", name: "Afonso Pena" }];
    setup({ hasWl: false, rows: [] });
    expect(screen.queryByLabelText("Unidade")).not.toBeInTheDocument();
    unidades.data = [];
  });

  it("pagamento, comparecimento e PCD vêm da URL e vão para a consulta (13/10/2026)", () => {
    setup({
      hasWl: true,
      rows: [],
      route: "/operator/bookings?pagamento=pix&comparecimento=compareceu&pcd=sim",
    });
    expect(vi.mocked(useBookingsPage).mock.calls.at(-1)![0]).toMatchObject({
      paymentMethod: "pix",
      attendance: "compareceu",
      pcd: true,
    });
  });

  it("Hub ou white-label ao lado da busca: um clique recorta e vai para o endereço (11/11/2026)", async () => {
    setup({ hasWl: true, rows: [] });
    const origem = screen.getByRole("group", { name: "Origem da reserva" });
    const wl = within(origem).getByRole("button", { name: "White-label" });
    expect(within(origem).getByRole("button", { name: "Todas" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(wl);
    expect(vi.mocked(useBookingsPage).mock.calls.at(-1)![0].source).toBe("wl");
    expect(wl).toHaveAttribute("aria-pressed", "true");
  });

  it("'Mais filtros' começa fechado e abre sozinho quando o link traz um deles", async () => {
    setup({ hasWl: true, rows: [] });
    expect(screen.queryByLabelText("PCD")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Mais filtros/ }));
    expect(screen.getByLabelText("PCD")).toBeInTheDocument();
  });

  it("com filtro escondido no link, o painel já vem aberto e o botão mostra quantos são", () => {
    setup({ hasWl: true, rows: [], route: "/operator/bookings?pcd=sim&campanha=google" });
    expect(screen.getByLabelText("PCD")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Menos filtros/ })).toHaveTextContent("2");
  });

  it("sem white-label, afiliado perdido no link não conta nem aparece", () => {
    setup({ hasWl: false, rows: [], route: "/operator/bookings?afiliado=sim" });
    expect(screen.getByRole("button", { name: /Mais filtros/ })).not.toHaveTextContent(/\d/);
    expect(screen.queryByLabelText("Afiliado")).not.toBeInTheDocument();
  });
});

/**
 * Check-in pelo seletor de período (03/12/2026): o mesmo do dashboard, no lugar dos dois campos de
 * data. O operador preenchia a entrada, a saída ficava vazia e a lista não filtrava; agora o
 * atalho aplica na hora e o intervalo fecha em dois cliques.
 */
describe("OperatorBookings · check-in pelo seletor de período (03/12/2026)", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("abre em todas as datas: nada de recorte de check-in na consulta", () => {
    setup({ hasWl: false, rows: [] });
    expect(screen.getByLabelText("Check-in")).toHaveTextContent("Todas as datas");
    const f = vi.mocked(useBookingsPage).mock.calls.at(-1)![0];
    expect(f.from).toBeUndefined();
    expect(f.to).toBeUndefined();
    expect(screen.getByRole("button", { name: "Limpar filtros" })).toBeDisabled();
  });

  it("um clique no atalho já recorta pelo check-in, sem esperar segunda data", async () => {
    setup({ hasWl: false, rows: [] });
    await userEvent.click(screen.getByLabelText("Check-in"));
    await userEvent.click(await screen.findByRole("button", { name: "Hoje" }));
    const f = vi.mocked(useBookingsPage).mock.calls.at(-1)![0];
    expect(f.dateField).toBe("check_in_at");
    expect(f.from).toBeDefined();
    expect(f.to).toBeDefined();
    // `from` abre o dia e `to` fecha um instante antes do dia seguinte (a RPC compara com `<=`).
    const from = new Date(f.from!);
    const to = new Date(f.to!);
    expect(from.getHours()).toBe(0);
    expect(to.getTime() - from.getTime()).toBe(24 * 60 * 60 * 1000 - 1);
    expect(screen.getByLabelText("Check-in")).toHaveTextContent("Hoje");
    expect(screen.getByRole("button", { name: "Limpar filtros" })).toBeEnabled();
  });

  it("o atalho viaja no endereço e volta do F5", () => {
    setup({ hasWl: false, rows: [], route: "/operator/bookings?periodo=thisMonth" });
    expect(screen.getByLabelText("Check-in")).toHaveTextContent("Este mês");
    expect(vi.mocked(useBookingsPage).mock.calls.at(-1)![0].from).toBeDefined();
  });

  it("link antigo com de/ate (campos de data) segue valendo como intervalo", () => {
    setup({ hasWl: false, rows: [], route: "/operator/bookings?de=2026-10-01&ate=2026-10-05" });
    const f = vi.mocked(useBookingsPage).mock.calls.at(-1)![0];
    expect(new Date(f.from!).getDate()).toBe(1);
    // Ponta final inclusiva: o dia 5 inteiro entra.
    expect(new Date(f.to!).getDate()).toBe(5);
    expect(new Date(f.to!).getHours()).toBe(23);
    expect(screen.getByLabelText("Check-in")).toHaveTextContent("1 a 5 out 2026");
  });

  it("'Todas as datas' tira o recorte e limpa o endereço", async () => {
    setup({ hasWl: false, rows: [], route: "/operator/bookings?periodo=last7" });
    await userEvent.click(screen.getByLabelText("Check-in"));
    await userEvent.click(await screen.findByRole("button", { name: "Todas as datas" }));
    const f = vi.mocked(useBookingsPage).mock.calls.at(-1)![0];
    expect(f.from).toBeUndefined();
    expect(screen.getByRole("button", { name: "Limpar filtros" })).toBeDisabled();
  });
});

describe("OperatorBookings · linha do que está na tela (03/12/2026)", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("na lista padrão diz a contagem e que o check-in não tem recorte", () => {
    setup({ hasWl: false, rows: [reservaHub("MP-1"), reservaHub("MP-2")], total: 1240 });
    expect(screen.getByTestId("recorte-da-lista")).toHaveTextContent(
      /1\.240 reservas.*check-in em todas as datas/,
    );
  });

  it("com o atalho aplicado, mostra o período por extenso", () => {
    setup({ hasWl: false, rows: [], route: "/operator/bookings?de=2026-10-01&ate=2026-10-05" });
    expect(screen.getByTestId("recorte-da-lista")).toHaveTextContent(
      /0 reservas.*check-in de 1 a 5 de outubro de 2026/,
    );
  });
});
