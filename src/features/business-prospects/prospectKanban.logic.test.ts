import { describe, expect, it } from "vitest";
import type { ProspectListItem } from "./api";
import {
  isoDatesToBR,
  reminderDue,
  initials,
  EMPTY_BOARD_FILTERS,
  airportCounts,
  airportStorageKey,
  parseStoredAirports,
  toggleAirport,
  canMoveTo,
  daysInStage,
  dueCount,
  filterProspects,
  groupByStage,
  hasActiveFilters,
  personLabel,
  reminderState,
} from "./prospectKanban.logic";

const NOW = new Date(2026, 11, 11, 14, 0); // 11/12/2026 14h, fuso local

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
    status_changed_at: new Date(2026, 11, 1).toISOString(),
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

describe("reminderState", () => {
  it("sem lembrete aberto é null", () => {
    expect(reminderState(null, NOW)).toBeNull();
  });
  it("hora que já passou é atrasado, mesmo hoje", () => {
    expect(reminderState(new Date(2026, 11, 11, 9, 0).toISOString(), NOW)).toBe("atrasado");
    expect(reminderState(new Date(2026, 11, 5).toISOString(), NOW)).toBe("atrasado");
  });
  it("mais tarde hoje é hoje; outro dia é futuro", () => {
    expect(reminderState(new Date(2026, 11, 11, 18, 0).toISOString(), NOW)).toBe("hoje");
    expect(reminderState(new Date(2026, 11, 12, 9, 0).toISOString(), NOW)).toBe("futuro");
  });
});

describe("groupByStage", () => {
  it("tem as sete etapas na ordem, mesmo vazias", () => {
    const cols = groupByStage([lead({ status: "reuniao" })]);
    expect(cols.map((c) => c.status)).toEqual([
      "novo",
      "primeiro_contato",
      "reuniao",
      "proposta_enviada",
      "em_negociacao",
      "ganho",
      "perdido",
    ]);
    expect(cols[2].label).toBe("Reunião ou visita");
    expect(cols[2].prospects).toHaveLength(1);
  });

  it("ordena a coluna pelo lembrete mais urgente, e quem não tem vai para o fim", () => {
    const cols = groupByStage([
      lead({ id: "sem", nome_fantasia: "A sem lembrete" }),
      lead({ id: "depois", next_reminder_at: new Date(2026, 11, 20).toISOString() }),
      lead({ id: "vencido", next_reminder_at: new Date(2026, 11, 2).toISOString() }),
    ]);
    expect(cols[0].prospects.map((p) => p.id)).toEqual(["vencido", "depois", "sem"]);
  });
});

describe("canMoveTo", () => {
  it("movimento livre entre etapas diferentes, inclusive para trás e direto para Fechado", () => {
    expect(canMoveTo("novo", "ganho")).toBe(true);
    expect(canMoveTo("proposta_enviada", "primeiro_contato")).toBe(true);
    expect(canMoveTo("perdido", "em_negociacao")).toBe(true);
  });
  it("soltar na própria coluna não move", () => {
    expect(canMoveTo("reuniao", "reuniao")).toBe(false);
  });
});

describe("filterProspects", () => {
  const list = [
    lead({ id: "meu", responsible_id: "u1", aeroporto: "GRU", nome_fantasia: "Estação Park" }),
    lead({ id: "outro", responsible_id: "u2", aeroporto: "CGH", socio_admin: "João Ribeiro" }),
    lead({
      id: "livre",
      aeroporto: "GRU",
      next_reminder_at: new Date(2026, 11, 11, 17, 0).toISOString(),
    }),
  ];
  const ctx = { userId: "u1", now: NOW };
  const ids = (f: Partial<typeof EMPTY_BOARD_FILTERS>) =>
    filterProspects(list, { ...EMPTY_BOARD_FILTERS, ...f }, ctx).map((p) => p.id);

  it("sem filtro devolve tudo", () => {
    expect(ids({})).toEqual(["meu", "outro", "livre"]);
  });
  it("meus, sem responsável e de uma pessoa", () => {
    expect(ids({ responsible: "mine" })).toEqual(["meu"]);
    expect(ids({ responsible: "none" })).toEqual(["livre"]);
    expect(ids({ responsible: "u2" })).toEqual(["outro"]);
  });
  it("aeroporto e lembrete de hoje", () => {
    expect(ids({ aeroportos: ["GRU"] })).toEqual(["meu", "livre"]);
    expect(ids({ onlyDue: true })).toEqual(["livre"]);
  });
  it("vários aeroportos somam; nenhum é todos", () => {
    expect(ids({ aeroportos: ["GRU", "CGH"] })).toEqual(["meu", "outro", "livre"]);
    expect(ids({ aeroportos: ["CGH"] })).toEqual(["outro"]);
    expect(ids({ aeroportos: [] })).toEqual(["meu", "outro", "livre"]);
  });
  it("busca ignora acento e acha por CNPJ", () => {
    expect(ids({ search: "estacao" })).toEqual(["meu"]);
    expect(ids({ search: "11222333" })).toEqual(["meu", "outro", "livre"]);
  });
  it("busca acha pelo nome do sócio", () => {
    expect(ids({ search: "joao rib" })).toEqual(["outro"]);
  });
  it("hasActiveFilters percebe qualquer filtro", () => {
    expect(hasActiveFilters(EMPTY_BOARD_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_BOARD_FILTERS, onlyDue: true })).toBe(true);
    expect(hasActiveFilters({ ...EMPTY_BOARD_FILTERS, aeroportos: ["GRU"] })).toBe(true);
    expect(hasActiveFilters({ ...EMPTY_BOARD_FILTERS, search: "  " })).toBe(false);
  });
});

describe("auxiliares", () => {
  it("daysInStage conta dias inteiros e nunca fica negativo", () => {
    expect(daysInStage(new Date(2026, 11, 1, 14, 0).toISOString(), NOW)).toBe(10);
    expect(daysInStage(new Date(2026, 11, 12).toISOString(), NOW)).toBe(0);
  });
  it("airportCounts junta caixa diferente e põe o mais cheio primeiro; dueCount", () => {
    const l = [
      lead({ aeroporto: "GRU" }),
      lead({ aeroporto: "CGH", next_reminder_at: new Date(2026, 11, 3).toISOString() }),
      lead({ aeroporto: "gru " }),
      lead({ aeroporto: "BSB" }),
    ];
    expect(airportCounts(l)).toEqual([
      { code: "GRU", count: 2 },
      { code: "BSB", count: 1 },
      { code: "CGH", count: 1 },
    ]);
    expect(dueCount(l, NOW)).toBe(1);
  });
  it("toggleAirport liga e desliga pela sigla", () => {
    expect(toggleAirport([], "gru")).toEqual(["GRU"]);
    expect(toggleAirport(["GRU", "VCP"], "GRU")).toEqual(["VCP"]);
  });
  it("aeroportos guardados: por usuário, e lixo vira lista vazia", () => {
    expect(airportStorageKey("u1")).toBe("prospect-airports:u1");
    expect(parseStoredAirports('["gru","VCP","GRU"]')).toEqual(["GRU", "VCP"]);
    expect(parseStoredAirports("nao-e-json")).toEqual([]);
    expect(parseStoredAirports('{"a":1}')).toEqual([]);
    expect(parseStoredAirports('["<script>", 3]')).toEqual([]);
    expect(parseStoredAirports(null)).toEqual([]);
  });
  it("personLabel cai para o começo do e-mail", () => {
    expect(personLabel("Ana Lima", "ana@x.com")).toBe("Ana Lima");
    expect(personLabel(" ", "ana@x.com")).toBe("ana");
    expect(personLabel(null)).toBe("Sem nome");
  });
});

describe("isoDatesToBR", () => {
  it("troca a data do banco pela brasileira, sozinha ou no meio do texto", () => {
    expect(isoDatesToBR("2026-05-21")).toBe("21/05/2026");
    expect(isoDatesToBR("ATIVA (desde 2026-05-21)")).toBe("ATIVA (desde 21/05/2026)");
  });

  it("deixa texto sem data e valor vazio como estão", () => {
    expect(isoDatesToBR("ATIVA")).toBe("ATIVA");
    expect(isoDatesToBR(null)).toBeNull();
    expect(isoDatesToBR("")).toBeNull();
  });
});

describe("reminderDue", () => {
  const now = new Date(2026, 11, 11, 14, 0);
  it("sem lembrete, nada", () => {
    expect(reminderDue(null, now)).toBeNull();
  });
  it("vencido em dias anteriores fica vermelho e diz há quanto tempo", () => {
    expect(reminderDue(new Date(2026, 11, 9, 9, 0).toISOString(), now)).toEqual({
      tone: "late",
      relative: "há 2 dias",
    });
    expect(reminderDue(new Date(2026, 11, 10, 9, 0).toISOString(), now)?.relative).toBe("ontem");
  });
  it("vencido mais cedo hoje é hoje, no tom de atrasado", () => {
    expect(reminderDue(new Date(2026, 11, 11, 9, 0).toISOString(), now)).toEqual({
      tone: "late",
      relative: "hoje",
    });
  });
  it("hoje mais tarde, amanhã e até 3 dias ficam no tom de perto", () => {
    expect(reminderDue(new Date(2026, 11, 11, 18, 0).toISOString(), now)).toEqual({
      tone: "soon",
      relative: "hoje",
    });
    expect(reminderDue(new Date(2026, 11, 12, 9, 0).toISOString(), now)?.relative).toBe("amanhã");
    expect(reminderDue(new Date(2026, 11, 14, 9, 0).toISOString(), now)).toEqual({
      tone: "soon",
      relative: "em 3 dias",
    });
  });
  it("mais longe fica cinza", () => {
    expect(reminderDue(new Date(2026, 11, 29, 9, 0).toISOString(), now)).toEqual({
      tone: "later",
      relative: "em 18 dias",
    });
  });
});

describe("initials", () => {
  it("primeiro e último nome", () => {
    expect(initials("Ana Maria Souza")).toBe("AS");
    expect(initials("pedro")).toBe("P");
    expect(initials("  ")).toBe("?");
    expect(initials(null)).toBe("?");
  });
});
