import { describe, expect, it } from "vitest";
import { defaultReminderInput, reminderInputToIso } from "./prospectReminders.logic";

describe("lembrete: campo de data", () => {
  it("sugere amanhã às 9h, inclusive na virada do mês", () => {
    expect(defaultReminderInput(new Date(2026, 11, 11, 15, 30))).toBe("2026-12-12T09:00");
    expect(defaultReminderInput(new Date(2026, 11, 31, 22, 0))).toBe("2027-01-01T09:00");
  });

  it("converte o horário local para instante", () => {
    const iso = reminderInputToIso("2026-12-12T09:30");
    expect(iso).toBe(new Date(2026, 11, 12, 9, 30).toISOString());
  });

  it("vazio ou data impossível devolve null", () => {
    expect(reminderInputToIso("")).toBeNull();
    expect(reminderInputToIso("2026-02-31T09:00")).toBeNull();
    expect(reminderInputToIso("12/12/2026 09:00")).toBeNull();
  });
});
