import { describe, expect, it, vi } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { supabase } from "@/lib/supabase";
import { edge, rpc } from "@/test/msw/supabase";
import { renderWithProviders } from "@/test/utils";
import { PartnerAccount } from "./PartnerAccount";

const extrato = {
  company_id: "c1",
  header: {
    recipient_status: "active",
    external_recipient_id: "re_1",
    recipient_missing: false,
    available_cents: 12849,
    waiting_cents: 0,
    transferred_cents: 2000,
    balance_synced_at: "2026-09-16T18:33:13Z",
    transfer_enabled: null,
    transfer_interval: "Monthly",
    transfer_day: 10,
    debt_cents: 2880,
  },
  movements: [
    { kind: "sale", at: "2026-09-16T18:31:51Z", booking_code: "MP-4DA019", gross_cents: 1440, fee_cents: 18, debt_recovered_cents: 0, net_cents: 1422, debt_delta_cents: 0, release_at: "2026-09-16", release_status: "released", origin: null, status: null, note: null },
    { kind: "debt", at: "2026-09-16T17:08:39Z", booking_code: "MP-95FBB5", gross_cents: -2880, fee_cents: 0, debt_recovered_cents: 0, net_cents: 0, debt_delta_cents: 2880, release_at: null, release_status: null, origin: "master", status: null, note: "cancelamento (staff)" },
    { kind: "withdrawal", at: "2026-09-10T10:00:00Z", booking_code: null, gross_cents: -5000, fee_cents: 367, debt_recovered_cents: 0, net_cents: -5367, debt_delta_cents: 0, release_at: null, release_status: null, origin: null, status: "paid", note: null },
  ],
  // O servidor pagina: `movements` é só a página; os totais são do mês inteiro.
  total: 3,
  month_total: 3,
  totals: { in_cents: 1422, out_cents: 5367, debt_delta: 2880 },
};

function monta(props: { canWithdraw: boolean; canRefund: boolean; showGateway?: boolean }, dados: typeof extrato = extrato) {
  vi.spyOn(supabase.auth, "getSession").mockResolvedValue({
    data: { session: { access_token: "jwt" } as never },
    error: null,
  } as never);
  const conta = rpc("partner_account_statement", { json: dados });
  rpc("payout_auto_forecast", {
    json: {
      company_id: "c1", enabled: true, day: 10, source: "global", next_at: "2026-10-10", forecast_cents: 14133, min_cents: 5000,
      below_min: false, recipient_status: "active", recipient_missing: false, last_cycle: null,
    },
  });
  rpc("payout_withdrawable", {
    json: {
      company_id: "c1", release_days: 30, released_cents: 5000, retained_cents: 1422, debt_cents: 2880,
      withdrawn_cents: 0, gateway_available_cents: 12849, gateway_waiting_cents: 0, gateway_synced_at: "2026-09-16T18:33:13Z",
      recipient_status: "active", recipient_missing: false, available_cents: 2120,
      withdrawal_fee_cents: 367, max_withdraw_cents: 2120,
    },
  });
  const refresh = edge("refresh-recipients", { json: { ok: true } });
  const saque = edge("recipient-withdraw", { json: { ok: true, withdrawal_id: "w1", status: "created", requested_cents: 5000, amount_cents: 4633, fee_cents: 367 } });
  renderWithProviders(<PartnerAccount companyId="c1" {...props} />);
  return { saque, refresh, conta };
}

describe("PartnerAccount", () => {
  it("pede ao servidor uma página de 25 e mostra os totais do mês que ele devolve", async () => {
    const { conta } = monta({ canWithdraw: false, canRefund: false });
    expect(await screen.findByTestId("conta-contagem")).toHaveTextContent("3 movimentos no mês");
    expect(conta.ultimoBody).toMatchObject({ p_company_id: "c1", p_limit: 25, p_offset: 0, p_search: null, p_kinds: null });
    // Vem do servidor (mês inteiro), não da soma das linhas que estão na tela.
    expect(screen.getByTestId("conta-totais-do-mes").textContent?.replace(/\u00a0/g, " ")).toBe("entrou R$ 14,22 · saiu R$ 53,67");
    // Cabe numa página: sem paginador.
    expect(screen.queryByRole("button", { name: "Próxima" })).not.toBeInTheDocument();
  });

  it("a busca vai ao servidor depois da pausa na digitação e volta para a primeira página", async () => {
    const { conta } = monta({ canWithdraw: false, canRefund: false }, { ...extrato, total: 60, month_total: 60 });
    await userEvent.click(await screen.findByRole("button", { name: "Próxima" }));
    await waitFor(() => expect(conta.ultimoBody).toMatchObject({ p_offset: 25 }));
    await userEvent.type(screen.getByLabelText("Buscar no extrato"), "mp-4da");
    await waitFor(() => expect(conta.ultimoBody).toMatchObject({ p_search: "mp-4da", p_offset: 0 }));
    expect(screen.getByTestId("conta-contagem")).toHaveTextContent("60 de 60 movimentos");
  });

  it("mês com mais de uma página: o paginador anda pelo offset e mostra a faixa", async () => {
    const { conta } = monta({ canWithdraw: false, canRefund: false }, { ...extrato, total: 60, month_total: 60 });
    expect(await screen.findByText("1 a 25 de 60")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Próxima" }));
    await waitFor(() => expect(conta.ultimoBody).toMatchObject({ p_limit: 25, p_offset: 25 }));
    expect(await screen.findByText("26 a 50 de 60")).toBeInTheDocument();
  });

  it("busca sem resultado diz que nada foi encontrado, sem fingir que o mês está vazio", async () => {
    monta({ canWithdraw: false, canRefund: false }, { ...extrato, movements: [], total: 0 });
    expect(await screen.findByText("Nada encontrado")).toBeInTheDocument();
    expect(screen.queryByText("Sem movimentos no mês")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Buscar no extrato")).toBeInTheDocument();
  });

  it("mostra saldo, ciclo, dívida e os movimentos com o efeito no saldo", async () => {
    monta({ canWithdraw: false, canRefund: false });
    // O disponível é o NOSSO (liberado − dívida − saques, no teto do gateway), não o saldo bruto.
    expect(await screen.findByTestId("conta-disponivel")).toHaveTextContent("R$ 21,20");
    expect(screen.getByTestId("conta-retido")).toHaveTextContent("R$ 14,22");
    expect(screen.getByText(/cada venda libera 30 dias/)).toBeInTheDocument();
    expect(screen.getByTestId("conta-divida")).toHaveTextContent("R$ 28,80");
    // A dívida é o "saldo negativo" do parceiro: o recebedor nunca fica abaixo de zero na
    // Pagar.me, e o que ele deve aparece aqui, abatendo antes de qualquer saque.
    expect(screen.getByTestId("conta-divida-abate")).toHaveTextContent("dívida de R$ 28,80 abate antes");
    // formatBRL usa espaço não-quebrável entre R$ e o número; normaliza antes de comparar.
    const efeitos = screen.getAllByTestId("mov-no-saldo").map((e) => e.textContent?.replace(/\u00a0/g, " "));
    expect(efeitos).toEqual(["+R$ 14,22", "-", "−R$ 53,67"]);
    expect(screen.getByText("liberado")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Repassar agora" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Estornar" })).not.toBeInTheDocument();
  });

  it("hub_admin tem Estornar na venda e Repassar pede o saque à Edge em centavos", async () => {
    const { saque } = monta({ canWithdraw: true, canRefund: true });
    const estornar = await screen.findByRole("link", { name: "Estornar" });
    expect(estornar).toHaveAttribute("href", "/manager/bookings?q=MP-4DA019");

    await userEvent.click(screen.getByRole("button", { name: "Repassar agora" }));
    // A taxa aparece antes de confirmar, mas NÃO é descontada do disponível (é cobrada no saque).
    expect(screen.getByTestId("saque-taxa")).toHaveTextContent("3,67");
    expect(screen.getByTestId("saque-disponivel")).toHaveTextContent("21,20");
    await userEvent.type(screen.getByLabelText("Valor a sacar"), "1000");
    // A taxa sai de dentro do valor: pediu 10,00, caem 6,33.
    expect(screen.getByTestId("saque-resumo")).toHaveTextContent("Sai do saldo: R$ 10,00");
    expect(screen.getByTestId("saque-resumo")).toHaveTextContent("cai na conta: R$ 6,33");
    await userEvent.click(screen.getByRole("button", { name: "Confirmar saque" }));
    await waitFor(() => expect(saque.ultimoBody).toEqual({ company_id: "c1", amount_cents: 1000, force: false }));
  });

  it("Sacar o máximo pede o disponível inteiro e avisa que cai o valor menos a taxa", async () => {
    const { saque } = monta({ canWithdraw: true, canRefund: false });
    await userEvent.click(await screen.findByRole("button", { name: "Repassar agora" }));
    await userEvent.click(screen.getByRole("button", { name: "Sacar o máximo" }));
    expect(screen.getByTestId("saque-resumo")).toHaveTextContent("cai na conta: R$ 17,53");
    await userEvent.click(screen.getByRole("button", { name: "Confirmar saque" }));
    await waitFor(() => expect(saque.ultimoBody).toEqual({ company_id: "c1", amount_cents: 2120, force: false }));
  });

  it("parceiro sem nada liberado: Repassar fica desabilitado e o tooltip diz por quê", async () => {
    vi.spyOn(supabase.auth, "getSession").mockResolvedValue({
      data: { session: { access_token: "jwt" } as never },
      error: null,
    } as never);
    rpc("partner_account_statement", { json: extrato });
    // Tudo retido pelo prazo de 30 dias: liberado 0, retido 14,22.
    rpc("payout_withdrawable", {
      json: {
        company_id: "c1", release_days: 30, released_cents: 0, retained_cents: 1422, debt_cents: 0,
        withdrawn_cents: 0, gateway_available_cents: 12849, gateway_waiting_cents: 0, gateway_synced_at: null,
        recipient_status: "active", recipient_missing: false, available_cents: 0,
        withdrawal_fee_cents: 367, max_withdraw_cents: 0,
      },
    });
    edge("refresh-recipients", { json: { ok: true } });
    renderWithProviders(<PartnerAccount companyId="c1" canWithdraw canRefund={false} showGateway={false} />);
    expect(await screen.findByRole("button", { name: "Repassar agora" })).toBeDisabled();
    // Radix abre o tooltip no foco do gatilho (o span ao redor do botão desabilitado).
    await act(async () => screen.getByTestId("repassar-bloqueado").focus());
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Nada liberado ainda: cada venda libera 30 dias depois do pagamento. Retido: R$ 14,22.",
    );
  });

  it("Movepark vê os dois saldos, saca até o da Pagar.me e é avisada quando passa do nosso", async () => {
    const { saque } = monta({ canWithdraw: true, canRefund: true });
    await userEvent.click(await screen.findByRole("button", { name: "Repassar agora" }));
    expect(screen.getByTestId("saque-disponivel")).toHaveTextContent("R$ 21,20");
    expect(screen.getByTestId("saque-gateway")).toHaveTextContent("R$ 128,49");
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    // "Sacar o máximo" da Movepark é o saldo físico do recebedor, com o aviso do que passa do nosso.
    await userEvent.click(screen.getByRole("button", { name: "Sacar o máximo" }));
    expect(screen.getByTestId("saque-acima-movepark")).toHaveTextContent("Sacando mais que o disponível pela Movepark (R$ 21,20)");
    await userEvent.click(screen.getByRole("button", { name: "Confirmar saque" }));
    await waitFor(() => expect(saque.ultimoBody).toEqual({ company_id: "c1", amount_cents: 12849, force: true }));
  });

  it("Movepark não passa do saldo na Pagar.me; dentro do nosso disponível não manda force", async () => {
    const { saque } = monta({ canWithdraw: true, canRefund: true });
    await userEvent.click(await screen.findByRole("button", { name: "Repassar agora" }));
    await userEvent.type(screen.getByLabelText("Valor a sacar"), "20000");
    expect(screen.getByTestId("saque-resumo")).toHaveTextContent("acima do saldo na Pagar.me");
    await userEvent.click(screen.getByRole("button", { name: "Confirmar saque" }));
    expect(saque.chamadas).toHaveLength(0);
    await userEvent.clear(screen.getByLabelText("Valor a sacar"));
    await userEvent.type(screen.getByLabelText("Valor a sacar"), "1000");
    expect(screen.queryByTestId("saque-acima-movepark")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Confirmar saque" }));
    await waitFor(() => expect(saque.ultimoBody).toEqual({ company_id: "c1", amount_cents: 1000, force: false }));
  });

  it("recebedor negativo no gateway acende o alerta, com a consequência certa para cada audiência", async () => {
    vi.spyOn(supabase.auth, "getSession").mockResolvedValue({
      data: { session: { access_token: "jwt" } as never },
      error: null,
    } as never);
    rpc("partner_account_statement", { json: { ...extrato, header: { ...extrato.header, available_cents: -1422 } } });
    rpc("payout_withdrawable", {
      json: {
        company_id: "c1", release_days: 30, released_cents: 2000, retained_cents: 0, debt_cents: 0,
        withdrawn_cents: 0, gateway_available_cents: -1422, gateway_waiting_cents: 0, gateway_synced_at: null,
        recipient_status: "active", recipient_missing: false, available_cents: 0,
        withdrawal_fee_cents: 367, max_withdraw_cents: 0,
      },
    });
    edge("refresh-recipients", { json: { ok: true } });
    const { unmount } = renderWithProviders(<PartnerAccount companyId="c1" canWithdraw={false} canRefund={false} showGateway={false} />);
    expect(await screen.findByTestId("conta-negativa")).toHaveTextContent(
      "Sua conta no gateway está negativa em R$ 14,22. As próximas vendas cobrem esse valor primeiro; até lá não há saque.",
    );
    unmount();
    renderWithProviders(<PartnerAccount companyId="c1" canWithdraw canRefund />);
    expect(await screen.findByTestId("conta-negativa")).toHaveTextContent(/saindo do saldo do master/);
  });

  it("sem saldo negativo o alerta não existe", async () => {
    monta({ canWithdraw: false, canRefund: false });
    await screen.findByTestId("conta-disponivel");
    expect(screen.queryByTestId("conta-negativa")).not.toBeInTheDocument();
  });

  it("na visão do estacionamento a coluna é só a taxa de saque; a de processamento não aparece", async () => {
    monta({ canWithdraw: true, canRefund: false, showGateway: false });
    await screen.findByTestId("conta-disponivel");
    expect(screen.getByRole("columnheader", { name: "Taxa de saque" })).toBeInTheDocument();
    const taxas = screen.getAllByTestId("mov-taxa").map((e) => e.textContent?.replace(/\u00a0/g, " "));
    // venda (taxa de processamento 0,18 escondida), dívida, saque (3,67 visível)
    expect(taxas).toEqual(["-", "-", "−R$ 3,67"]);
    expect(screen.getByText(/venda anterior a 18\/09\/2026/)).toBeInTheDocument();
  });

  it("no Manager a coluna Taxa mostra as duas", async () => {
    monta({ canWithdraw: true, canRefund: true });
    await screen.findByTestId("conta-disponivel");
    expect(screen.getByRole("columnheader", { name: "Taxa" })).toBeInTheDocument();
    expect(screen.getAllByTestId("mov-taxa")[0]).toHaveTextContent("0,18");
  });

  it("para o parceiro (showGateway=false) não há saldo da Pagar.me, nem Atualizar saldos, nem leitura forçada", async () => {
    const { refresh } = monta({ canWithdraw: true, canRefund: false, showGateway: false });
    expect(await screen.findByTestId("conta-disponivel")).toHaveTextContent("R$ 21,20");
    expect(screen.queryByTestId("conta-gateway")).not.toBeInTheDocument();
    expect(screen.queryByText("A liberar pelo gateway")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Atualizar saldos do gateway" })).not.toBeInTheDocument();
    expect(refresh.chamadas).toHaveLength(0);
  });
});
