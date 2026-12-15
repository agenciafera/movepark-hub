import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { resendBookingConfirmation, resolveResendTarget } from "./booking-resend.ts";

type Row = {
  id: string;
  code: string;
  status: string;
  confirmation_email_sent_at: string | null;
  customer_email: string | null;
  customer_name: string | null;
  profile_id: string | null;
  deleted_at: string | null;
};

/** Dublê mínimo do client: uma tabela `booking` em memória, com select por code/id e update por id. */
function fakeAdmin(rows: Row[]) {
  const updates: Array<Record<string, unknown>> = [];
  const admin = {
    from(_t: string) {
      const filtros: Array<[string, unknown]> = [];
      let patch: Record<string, unknown> | null = null;
      const q = {
        select: () => q,
        update: (p: Record<string, unknown>) => {
          patch = p;
          return q;
        },
        eq: (col: string, v: unknown) => {
          filtros.push([col, v]);
          if (patch) {
            const r = rows.find((x) => (x as unknown as Record<string, unknown>)[col] === v);
            if (r) Object.assign(r, patch);
            updates.push(patch);
            return Promise.resolve({ error: null }) as unknown as typeof q;
          }
          return q;
        },
        is: () => q,
        maybeSingle: () => {
          const r = rows.find((x) =>
            filtros.every(([c, v]) => (x as unknown as Record<string, unknown>)[c] === v) && x.deleted_at === null
          );
          return Promise.resolve({ data: r ? { ...r } : null, error: null });
        },
      };
      return q;
    },
  };
  return { admin, updates };
}

const base: Row = {
  id: "b1",
  code: "MP-7K2Q9X",
  status: "confirmed",
  confirmation_email_sent_at: "2026-12-01T10:00:00Z",
  customer_email: "cliente@example.com",
  customer_name: "Cliente",
  profile_id: null,
  deleted_at: null,
};
const recipient = (_a: unknown, b: { customer_email?: string | null }) =>
  Promise.resolve({ email: b.customer_email ?? null, name: null });
const held = () => Promise.resolve(false);

Deno.test("resolveResendTarget: devolve o destinatário e o último envio sem mexer na reserva", async () => {
  const { admin, updates } = fakeAdmin([{ ...base }]);
  const r = await resolveResendTarget(admin, "MP-7K2Q9X", { recipient });
  assertEquals(r, {
    ok: true,
    id: "b1",
    code: "MP-7K2Q9X",
    status: "confirmed",
    to: "cliente@example.com",
    informed: false,
    previous_sent_at: "2026-12-01T10:00:00Z",
  });
  assertEquals(updates.length, 0);
});

Deno.test("resolveResendTarget: 404 inexistente, 409 fora de confirmada, 422 sem e-mail", async () => {
  const { admin } = fakeAdmin([
    { ...base },
    { ...base, id: "b2", code: "MP-CANC01", status: "cancelled" },
    { ...base, id: "b3", code: "MP-CONC01", status: "completed" },
    { ...base, id: "b4", code: "MP-SEMMAIL", customer_email: null },
  ]);
  const st = async (code: string) => {
    const r = await resolveResendTarget(admin, code, { recipient });
    return r.ok ? 200 : r.status;
  };
  assertEquals(await st("MP-NADA01"), 404);
  assertEquals(await st("MP-CANC01"), 409);
  assertEquals(await st("MP-CONC01"), 409);
  assertEquals(await st("MP-SEMMAIL"), 422);
});

Deno.test("resendBookingConfirmation: zera a guarda, envia e devolve o carimbo novo", async () => {
  const rows = [{ ...base }];
  const { admin } = fakeAdmin(rows);
  let guardaNaHoraDoEnvio: string | null | undefined;
  const send = (_a: unknown, id: string) => {
    const r = rows.find((x) => x.id === id)!;
    guardaNaHoraDoEnvio = r.confirmation_email_sent_at;
    r.confirmation_email_sent_at = "2026-12-15T12:00:00Z";
    return Promise.resolve();
  };
  const r = await resendBookingConfirmation(admin, "MP-7K2Q9X", "teste", { recipient, send, held });
  assertEquals(guardaNaHoraDoEnvio, null);
  assertEquals(r, {
    ok: true,
    code: "MP-7K2Q9X",
    to: "cliente@example.com",
    outcome: "sent",
    previous_sent_at: "2026-12-01T10:00:00Z",
    sent_at: "2026-12-15T12:00:00Z",
  });
});

Deno.test("resendBookingConfirmation: falha no envio vira 502 e o carimbo antigo volta", async () => {
  const rows = [{ ...base }];
  const { admin } = fakeAdmin(rows);
  const send = () => Promise.reject(new Error("falha no SMTP"));
  const r = await resendBookingConfirmation(admin, "MP-7K2Q9X", "teste", { recipient, send, held });
  assertEquals(r.ok, false);
  if (!r.ok) {
    assertEquals(r.status, 502);
    assertEquals(r.error, "O e-mail não saiu: falha no SMTP");
  }
  assertEquals(rows[0].confirmation_email_sent_at, "2026-12-01T10:00:00Z");
});

Deno.test("resendBookingConfirmation: retido pela integração devolve held e preserva o histórico", async () => {
  const rows = [{ ...base }];
  const { admin } = fakeAdmin(rows);
  // O helper volta sem carimbar quando a unidade espera o código da cancela.
  const send = () => Promise.resolve();
  const r = await resendBookingConfirmation(admin, "MP-7K2Q9X", "teste", { recipient, send, held });
  assertEquals(r.ok && r.outcome, "held");
  assertEquals(rows[0].confirmation_email_sent_at, "2026-12-01T10:00:00Z");
});

Deno.test("resendBookingConfirmation: reserva que não pode receber não tem a guarda zerada", async () => {
  const rows = [{ ...base, status: "cancelled" }];
  const { admin, updates } = fakeAdmin(rows);
  let enviou = false;
  const send = () => {
    enviou = true;
    return Promise.resolve();
  };
  const r = await resendBookingConfirmation(admin, "MP-7K2Q9X", "teste", { recipient, send, held });
  assertEquals(r.ok, false);
  assertEquals(enviou, false);
  assertEquals(updates.length, 0);
});

Deno.test("destino digitado: vale no lugar do contato da reserva, e espera quando a cancela está pendente", async () => {
  const rows = [{ ...base }];
  const { admin } = fakeAdmin(rows);
  const alvo = await resolveResendTarget(admin, "MP-7K2Q9X", { recipient }, "outro@example.com");
  assertEquals(alvo.ok && [alvo.to, alvo.informed], ["outro@example.com", true]);
  // Digitar o mesmo e-mail da reserva não conta como destino informado.
  const mesmo = await resolveResendTarget(admin, "MP-7K2Q9X", { recipient }, "cliente@example.com");
  assertEquals(mesmo.ok && mesmo.informed, false);

  let destino: string | null | undefined;
  const send = (_a: unknown, id: string, to?: string | null) => {
    destino = to;
    rows.find((x) => x.id === id)!.confirmation_email_sent_at = "2026-12-15T12:00:00Z";
    return Promise.resolve();
  };
  const r = await resendBookingConfirmation(admin, "MP-7K2Q9X", "teste", { recipient, send, held }, "outro@example.com");
  assertEquals(r.ok && r.to, "outro@example.com");
  assertEquals(destino, "outro@example.com");

  // Cancela pendente: o e-mail sairia depois, para o contato da reserva. Recusa sem zerar a guarda.
  const rows2 = [{ ...base }];
  const r2 = await resendBookingConfirmation(
    fakeAdmin(rows2).admin,
    "MP-7K2Q9X",
    "teste",
    { recipient, send, held: () => Promise.resolve(true) },
    "outro@example.com",
  );
  assertEquals(r2.ok === false && r2.status, 409);
  assertEquals(rows2[0].confirmation_email_sent_at, "2026-12-01T10:00:00Z");
});
