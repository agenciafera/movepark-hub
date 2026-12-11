/**
 * O campo de data do lembrete é `datetime-local`: texto "aaaa-mm-ddThh:mm" no fuso de quem usa
 * a tela, sem fuso. O banco guarda instante (timestamptz), então a conversão acontece aqui.
 */

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Sugestão do campo: amanhã às 9h, a hora de retomar contato mais comum. */
export function defaultReminderInput(now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 9, 0);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T09:00`;
}

/** Texto do campo para ISO com fuso. Vazio ou inválido devolve null. */
export function reminderInputToIso(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  const date = new Date(y, mo - 1, d, h, mi);
  if (date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  return date.toISOString();
}
