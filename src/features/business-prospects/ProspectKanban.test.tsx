import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ProspectListItem } from "./api";
import { ProspectKanban } from "./ProspectKanban";
import { airportColor } from "./prospectAirportColors";

const NOW = new Date(2026, 11, 11, 14, 0);

function lead(over: Partial<ProspectListItem>): ProspectListItem {
  return {
    id: "id",
    nome_fantasia: "Lote",
    razao_social: null,
    cnpj: "11.222.333/0001-81",
    aeroporto: "GRU",
    destination_id: null,
    destination_name: null,
    whatsapp_comercial: null,
    email: null,
    status: "novo",
    status_changed_at: new Date(2026, 11, 8, 14, 0).toISOString(),
    responsible_id: null,
    responsible_name: null,
    converted_company_id: null,
    converted_at: null,
    created_at: new Date(2026, 11, 1).toISOString(),
    updated_at: new Date(2026, 11, 1).toISOString(),
    note_count: 0,
    open_reminder_count: 0,
    next_reminder_at: null,
    socio_admin: null,
    responsible_avatar_url: null,
    ...over,
  };
}

const LEADS = [
  lead({
    id: "a",
    nome_fantasia: "Park A",
    responsible_name: "Ana",
    next_reminder_at: new Date(2026, 11, 10, 9, 0).toISOString(),
  }),
  lead({
    id: "b",
    nome_fantasia: "Park B",
    status: "reuniao",
    note_count: 3,
    socio_admin: "Maria Souza",
  }),
];

describe("ProspectKanban", () => {
  it("monta as cinco colunas e põe cada lead na sua etapa", () => {
    render(
      <ProspectKanban prospects={LEADS} onSelect={() => {}} onMove={() => {}} canMove now={NOW} />,
    );
    const novo = screen.getByTestId("prospect-col-novo");
    expect(within(novo).getByText("Park A")).toBeTruthy();
    expect(within(screen.getByTestId("prospect-col-reuniao")).getByText("Park B")).toBeTruthy();
    expect(within(screen.getByTestId("prospect-col-ganho")).getByText("Nenhum lead")).toBeTruthy();
    expect(screen.queryByTestId("prospect-col-proposta_enviada")).toBeNull();
    expect(screen.queryByTestId("prospect-col-em_negociacao")).toBeNull();
    expect(screen.getAllByTestId(/^prospect-col-/)).toHaveLength(5);
  });

  it("o card mostra o avatar do responsável, o lembrete e há quanto tempo está na etapa", () => {
    render(
      <ProspectKanban prospects={LEADS} onSelect={() => {}} onMove={() => {}} canMove now={NOW} />,
    );
    const card = screen.getByTestId("prospect-card-a");
    const avatar = within(card).getByRole("img", { name: "Ana" });
    expect(avatar.textContent).toBe("A");
    const rem = screen.getByTestId("prospect-reminder-a");
    expect(rem.textContent).toContain("10/12");
    expect(rem.textContent).toContain("ontem");
    expect(within(card).getByText("Atrasado")).toBeTruthy();
    const age = screen.getByTestId("prospect-stage-age-a");
    expect(age.title).toBe("Há 3 dias nesta etapa");
    expect(age.textContent).toContain("3d");
    expect(
      within(screen.getByTestId("prospect-card-b")).getByRole("img", { name: "Sem responsável" }),
    ).toBeTruthy();
  });

  it("o avatar mostra a foto do responsável e, se ela não carregar, volta para as iniciais", () => {
    render(
      <ProspectKanban
        prospects={[
          lead({
            id: "f",
            responsible_name: "Peu Silva",
            responsible_avatar_url: "https://ex.com/peu.webp",
          }),
          lead({ id: "g", responsible_name: "Kallef", responsible_avatar_url: null }),
        ]}
        now={NOW}
        onSelect={() => {}}
        onMove={() => {}}
        canMove
      />,
    );
    const avatar = screen.getByTestId("prospect-avatar-f");
    const img = avatar.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("https://ex.com/peu.webp");
    expect(avatar.getAttribute("aria-label")).toBe("Peu Silva");
    fireEvent.error(img);
    expect(avatar.querySelector("img")).toBeNull();
    expect(avatar.textContent).toBe("PS");
    expect(screen.getByTestId("prospect-avatar-g").textContent).toBe("K");
  });

  it("lembrete perto fica laranja e sem selo de atrasado; longe fica cinza", () => {
    render(
      <ProspectKanban
        prospects={[
          lead({ id: "s", next_reminder_at: new Date(2026, 11, 13, 9, 0).toISOString() }),
          lead({ id: "l", next_reminder_at: new Date(2026, 11, 29, 9, 0).toISOString() }),
        ]}
        now={NOW}
        onSelect={() => {}}
        onMove={() => {}}
        canMove
      />,
    );
    const soon = screen.getByTestId("prospect-reminder-s");
    expect(soon.textContent).toContain("em 2 dias");
    expect(soon.innerHTML).toContain("bg-warning");
    expect(within(screen.getByTestId("prospect-card-s")).queryByText("Atrasado")).toBeNull();
    const later = screen.getByTestId("prospect-reminder-l");
    expect(later.textContent).toContain("em 18 dias");
    expect(later.innerHTML).toContain("bg-muted");
  });

  it("Fechado fica marcado em verde e Perdido em vermelho; as outras colunas não", () => {
    render(
      <ProspectKanban prospects={LEADS} now={NOW} onSelect={() => {}} onMove={() => {}} canMove />,
    );
    const won = screen.getByTestId("prospect-col-ganho");
    const lost = screen.getByTestId("prospect-col-perdido");
    expect(won.dataset.outcome).toBe("won");
    expect(within(won).getByText("Fechado")).toBeTruthy();
    expect(won.className).toContain("border-t-success");
    expect(lost.dataset.outcome).toBe("lost");
    expect(lost.className).toContain("border-t-error");
    expect(screen.getByTestId("prospect-col-novo").dataset.outcome).toBeUndefined();
  });

  it("a etiqueta do topo do card leva a sigla e a cor do aeroporto", () => {
    render(
      <ProspectKanban prospects={LEADS} now={NOW} onSelect={() => {}} onMove={() => {}} canMove />,
    );
    const probe = document.createElement("div");
    probe.style.backgroundColor = airportColor("GRU").dot;
    expect(screen.getByTestId("prospect-label-a").textContent).toBe("GRU");
    expect(screen.getByTestId("prospect-label-dot-a").style.backgroundColor).toBe(
      probe.style.backgroundColor,
    );
  });

  it("o card mostra o sócio quando há, e nada quando falta", () => {
    render(
      <ProspectKanban prospects={LEADS} now={NOW} onSelect={() => {}} onMove={() => {}} canMove />,
    );
    expect(screen.getByTestId("prospect-socio-b").textContent).toBe("Maria Souza");
    expect(screen.queryByTestId("prospect-socio-a")).toBeNull();
  });

  it("arrastar para qualquer outra etapa move, inclusive direto para Fechado", () => {
    const onMove = vi.fn();
    render(
      <ProspectKanban prospects={LEADS} onSelect={() => {}} onMove={onMove} canMove now={NOW} />,
    );
    fireEvent.dragStart(screen.getByTestId("prospect-card-a"));
    fireEvent.dragOver(screen.getByTestId("prospect-col-ganho"));
    fireEvent.drop(screen.getByTestId("prospect-col-ganho"));
    expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ id: "a" }), "ganho");
  });

  it("soltar na mesma coluna não move", () => {
    const onMove = vi.fn();
    render(
      <ProspectKanban prospects={LEADS} onSelect={() => {}} onMove={onMove} canMove now={NOW} />,
    );
    fireEvent.dragStart(screen.getByTestId("prospect-card-a"));
    fireEvent.drop(screen.getByTestId("prospect-col-novo"));
    expect(onMove).not.toHaveBeenCalled();
  });

  it("clique abre o lead", () => {
    const onSelect = vi.fn();
    render(
      <ProspectKanban prospects={LEADS} onSelect={onSelect} onMove={() => {}} canMove now={NOW} />,
    );
    fireEvent.click(screen.getByTestId("prospect-card-b"));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }));
  });

  it("o card mostra a data de cadastro do lead, com ano", () => {
    render(
      <ProspectKanban prospects={LEADS} now={NOW} onSelect={() => {}} onMove={() => {}} canMove />,
    );
    expect(screen.getByTestId("prospect-created-a").textContent).toBe("Cadastrado em 01/12/2026");
  });

  it("em tela cheia a coluna ocupa a altura e a lista de cards rola por dentro", () => {
    const { rerender } = render(
      <ProspectKanban prospects={LEADS} now={NOW} onSelect={() => {}} onMove={() => {}} canMove />,
    );
    expect(screen.getByTestId("prospect-kanban").dataset.fullscreen).toBeUndefined();
    rerender(
      <ProspectKanban
        prospects={LEADS}
        now={NOW}
        onSelect={() => {}}
        onMove={() => {}}
        canMove
        fullscreen
      />,
    );
    expect(screen.getByTestId("prospect-kanban").className).toContain("h-full");
    const lista = screen.getByTestId("prospect-card-a").parentElement!;
    expect(lista.className).toContain("overflow-y-auto");
    expect(lista.className).not.toContain("min-h-[24rem]");
    // Regressão: na tela cheia o card não pode encolher (ficava só a faixa da etiqueta).
    expect(screen.getByTestId("prospect-card-a").className).toContain("shrink-0");
    // E as colunas dividem a largura em vez dos 320px fixos, para as cinco caberem.
    const col = screen.getByTestId("prospect-col-novo");
    expect(col.className).toContain("flex-1");
    expect(col.className).not.toContain("w-80");
    // Sem rolagem lateral na tela cheia: as colunas encolhem (sem piso de largura) e o quadro
    // esconde o excesso em vez de rolar.
    expect(col.className).toContain("min-w-0");
    expect(col.className).not.toContain("min-w-64");
    expect(screen.getByTestId("prospect-kanban").className).toContain("overflow-x-hidden");
    expect(screen.getByTestId("prospect-kanban").className).not.toContain("overflow-x-auto");
  });

  it("o card mostra o WhatsApp e o e-mail tirados do texto da pesquisa", () => {
    render(
      <ProspectKanban
        prospects={[
          lead({
            id: "c",
            whatsapp_comercial: "(11) 92137-6719 (https://wa.me/5511921376719 em site.com.br)",
            email: "atendimento@site.com.br (site.com.br/contato)",
          }),
          lead({ id: "d", whatsapp_comercial: "não encontrado", email: "não encontrado" }),
        ]}
        now={NOW}
        onSelect={() => {}}
        onMove={() => {}}
        canMove
      />,
    );
    const c = screen.getByTestId("prospect-contact-c");
    expect(c.textContent).toContain("(11) 92137-6719");
    expect(c.textContent).toContain("atendimento@site.com.br");
    expect(c.textContent).not.toContain("wa.me");
    expect(screen.queryByTestId("prospect-contact-d")).toBeNull();
  });
});
