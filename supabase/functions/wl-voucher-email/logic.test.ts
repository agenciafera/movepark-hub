import { assertEquals, assertStringIncludes } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  canSendWlVoucher,
  downloadVoucherPdf,
  isTrustedVoucherUrl,
  parseWlVoucherInput,
  resolveWlVoucherTarget,
  sendWlVoucherEmail,
} from "../_shared/wl-voucher-email.ts";
import { fromWithName, tplWlVoucher } from "../_shared/email.ts";

const ID = "11111111-2222-3333-4444-555555555555";
const URL_OK = "https://movepark.s3.sa-east-1.amazonaws.com/production/abbapark_x/voucher_1_abc.pdf";

type Row = Record<string, unknown>;
const base: Row = {
  id: ID,
  company_id: "c1",
  wl_order_number: "271001-0001",
  status: "confirmed",
  customer_name: "Ana Souza",
  customer_email: "ana@example.com",
  voucher_url: URL_OK,
  check_in_at: "2026-12-20T12:00:00Z",
  check_out_at: "2026-12-23T15:00:00Z",
  company: { name: "Abbapark", logo_url: "https://movepark.co/logos/abba.png", logo_dark_url: null },
  location: { name: "Abbapark Guarulhos", logo_url: null, logo_dark_url: null },
};

/** Dublê mínimo: devolve a reserva pedida e guarda o que foi gravado no rastro. */
function fakeAdmin(row: Row | null) {
  const log: Row[] = [];
  const admin = {
    from(table: string) {
      if (table === "wl_booking_action_log") {
        return { insert: (r: Row) => (log.push(r), Promise.resolve({ error: null })) };
      }
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: () => Promise.resolve({ data: row, error: null }),
      };
      return q;
    },
  };
  return { admin, log };
}

const config = () => Promise.resolve({ from: "contato@movepark.co", inbox: null });
const pdf = new Uint8Array([37, 80, 68, 70]);

Deno.test("isTrustedVoucherUrl: só https no bucket do site", () => {
  assertEquals(isTrustedVoucherUrl(URL_OK), true);
  for (const u of [
    "http://movepark.s3.sa-east-1.amazonaws.com/x.pdf",
    "https://movepark.s3.sa-east-1.amazonaws.com.evil.com/x.pdf",
    "https://evil.com/movepark.s3.sa-east-1.amazonaws.com/x.pdf",
    "https://user:pw@movepark.s3.sa-east-1.amazonaws.com/x.pdf",
    "https://169.254.169.254/latest/meta-data",
    "file:///etc/passwd",
    "",
    null,
  ]) {
    assertEquals(isTrustedVoucherUrl(u), false, String(u));
  }
});

Deno.test("canSendWlVoucher e parseWlVoucherInput", () => {
  assertEquals(canSendWlVoucher("confirmed"), true);
  for (const s of ["pending", "cancelled", "expired", "refund_requested", "refunded", "unknown", null]) {
    assertEquals(canSendWlVoucher(s), false, String(s));
  }
  assertEquals(parseWlVoucherInput({ wl_booking_id: ` ${ID} ` }), { ok: true, id: ID, email: null });
  assertEquals(parseWlVoucherInput({ wl_booking_id: ID, email: " Ana@Example.com " }), { ok: true, id: ID, email: "ana@example.com" });
  for (const ruim of ["ana", "ana@", "a b@x.co", "a@x.co, b@y.co", "a@x.co\r\nBcc: z@y.co", "<a@x.co>"]) {
    assertEquals(parseWlVoucherInput({ wl_booking_id: ID, email: ruim }).ok, false, ruim);
  }
  assertEquals(parseWlVoucherInput({ wl_booking_id: "271001-0001" }).ok, false);
  assertEquals(parseWlVoucherInput(null).ok, false);
});

Deno.test("resolveWlVoucherTarget: 404, 409, 422 sem e-mail, sem voucher e com link de fora", async () => {
  const st = async (row: Row | null) => {
    const r = await resolveWlVoucherTarget(fakeAdmin(row).admin, ID);
    return r.ok ? 200 : r.status;
  };
  assertEquals(await st(null), 404);
  assertEquals(await st({ ...base, status: "cancelled" }), 409);
  assertEquals(await st({ ...base, customer_email: " " }), 422);
  assertEquals(await st({ ...base, voucher_url: null }), 422);
  assertEquals(await st({ ...base, voucher_url: "https://evil.com/v.pdf" }), 422);
  assertEquals(await st(base), 200);
});

Deno.test("sendWlVoucherEmail: anexa o PDF, assina com o nome do estacionamento e deixa rastro", async () => {
  const { admin, log } = fakeAdmin(base);
  // deno-lint-ignore no-explicit-any
  let enviado: any = null;
  const r = await sendWlVoucherEmail(admin, ID, { profileId: "u1", label: "u1" }, null, {
    config,
    saveOnSite: () => Promise.resolve(false),
    download: () => Promise.resolve(pdf),
    send: (args) => {
      enviado = args;
      return Promise.resolve({ ok: true });
    },
  });
  assertEquals(r, { ok: true, order_number: "271001-0001", company_name: "Abbapark", to: "ana@example.com", attached: true, saved_on_site: false });
  assertEquals(enviado.from, '"Abbapark via Movepark" <contato@movepark.co>');
  assertEquals(enviado.to, "ana@example.com");
  assertEquals(enviado.subject, "Seu voucher da reserva 271001-0001 no Abbapark");
  assertEquals(enviado.attachments.length, 1);
  assertEquals(enviado.attachments[0].filename, "voucher-271001-0001.pdf");
  assertEquals(log.length, 1);
  assertEquals(log[0].action, "voucher_email");
  assertEquals(log[0].result, "ok");
  assertEquals(log[0].requested_by, "u1");
  assertEquals(log[0].request, { to: "ana@example.com", attached: true, by: "u1" });
});

Deno.test("sendWlVoucherEmail: PDF que não baixa não segura o e-mail, que sai com o botão", async () => {
  const { admin, log } = fakeAdmin(base);
  // deno-lint-ignore no-explicit-any
  let enviado: any = null;
  const r = await sendWlVoucherEmail(admin, ID, { profileId: null, label: "chave (MCP)" }, null, {
    config,
    saveOnSite: () => Promise.resolve(false),
    download: () => Promise.resolve(null),
    send: (args) => {
      enviado = args;
      return Promise.resolve({ ok: true });
    },
  });
  assertEquals(r.ok && r.attached, false);
  assertEquals(enviado.attachments.length, 0);
  assertStringIncludes(enviado.html, URL_OK);
  assertStringIncludes(enviado.html, "Baixe o voucher pelo botão abaixo");
  assertEquals((log[0].request as Row).attached, false);
});

Deno.test("sendWlVoucherEmail: falha no SMTP vira 502 e o rastro guarda o erro", async () => {
  const { admin, log } = fakeAdmin(base);
  const r = await sendWlVoucherEmail(admin, ID, { profileId: "u1", label: "u1" }, null, {
    config,
    saveOnSite: () => Promise.resolve(false),
    download: () => Promise.resolve(pdf),
    send: () => Promise.resolve({ ok: false, error: "caixa cheia" }),
  });
  assertEquals(r, { ok: false, status: 502, error: "O e-mail não saiu: caixa cheia" });
  assertEquals(log[0].result, "error");
  assertEquals(log[0].message, "caixa cheia");
});

Deno.test("sendWlVoucherEmail: reserva recusada não envia nem deixa rastro", async () => {
  const { admin, log } = fakeAdmin({ ...base, status: "refunded" });
  let enviou = false;
  const r = await sendWlVoucherEmail(admin, ID, { profileId: "u1", label: "u1" }, null, {
    config,
    saveOnSite: () => Promise.resolve(false),
    download: () => Promise.resolve(pdf),
    send: () => {
      enviou = true;
      return Promise.resolve({ ok: true });
    },
  });
  assertEquals(r.ok, false);
  assertEquals(enviou, false);
  assertEquals(log.length, 0);
});

Deno.test("downloadVoucherPdf: só aceita PDF, com corpo, sem seguir redirecionamento", async () => {
  const resp = (body: Uint8Array, type: string, status = 200) =>
    ((_u: string, init?: RequestInit) => {
      assertEquals(init?.redirect, "error");
      return Promise.resolve(new Response(body, { status, headers: { "content-type": type } }));
    }) as typeof fetch;
  assertEquals((await downloadVoucherPdf(URL_OK, resp(pdf, "application/pdf")))?.length, 4);
  assertEquals(await downloadVoucherPdf(URL_OK, resp(pdf, "text/html")), null);
  assertEquals(await downloadVoucherPdf(URL_OK, resp(new Uint8Array(), "application/pdf")), null);
  assertEquals(await downloadVoucherPdf(URL_OK, resp(pdf, "application/pdf", 403)), null);
  assertEquals(await downloadVoucherPdf(URL_OK, (() => Promise.reject(new Error("rede"))) as typeof fetch), null);
});

Deno.test("tplWlVoucher: pedido, estacionamento, unidade, período e sem travessão", () => {
  const d = {
    order_number: "271001-0001",
    company_name: "Abbapark <SP>",
    location_name: "Abbapark Guarulhos",
    check_in_at: "2026-12-20T12:00:00Z",
    check_out_at: "2026-12-23T15:00:00Z",
  };
  const m = tplWlVoucher(d, "Ana Souza", URL_OK, true);
  assertEquals(m.subject, "Seu voucher da reserva 271001-0001 no Abbapark <SP>");
  assertStringIncludes(m.html, "Ana, aqui está o voucher");
  assertStringIncludes(m.html, "Abbapark &lt;SP&gt;");
  assertStringIncludes(m.html, "unidade Abbapark Guarulhos");
  assertStringIncludes(m.html, "O voucher vai em anexo");
  assertStringIncludes(m.html, "Baixar voucher");
  assertStringIncludes(m.html, "A Movepark cuida das reservas online");
  assertEquals(/[—–]/.test(m.html + m.subject), false);
  // Sem nome e sem datas: abre direto e não inventa período.
  const s = tplWlVoucher({ ...d, location_name: null, check_in_at: null, check_out_at: null }, null, URL_OK, false);
  assertStringIncludes(s.html, "Aqui está o voucher");
  assertEquals(s.html.includes("Entrada em"), false);
  assertEquals(s.html.includes("unidade"), false);
});

Deno.test("fromWithName: troca só o nome e não deixa o nome quebrar o cabeçalho", () => {
  assertEquals(fromWithName("contato@movepark.co", "Abbapark via Movepark"), '"Abbapark via Movepark" <contato@movepark.co>');
  assertEquals(fromWithName("Movepark <contato@movepark.co>", "Abbapark via Movepark"), '"Abbapark via Movepark" <contato@movepark.co>');
  assertEquals(fromWithName("contato@movepark.co", 'A"b\r\nBcc: x@y.z <z>'), '"A b Bcc: x@y.z z" <contato@movepark.co>');
  assertEquals(fromWithName("contato@movepark.co", "  "), "contato@movepark.co");
});

Deno.test("o destino digitado vale com ou sem e-mail na reserva e fica marcado no rastro", async () => {
  const semEmail = { ...base, customer_email: null };
  const a = await resolveWlVoucherTarget(fakeAdmin(semEmail).admin, ID, "novo@example.com");
  assertEquals(a.ok && [a.to, a.informed], ["novo@example.com", true]);
  // Com e-mail no pedido, o digitado vale (o cliente pediu em outro endereço) e fica marcado.
  const b = await resolveWlVoucherTarget(fakeAdmin(base).admin, ID, "outro@example.com");
  assertEquals(b.ok && [b.to, b.informed], ["outro@example.com", true]);
  // Digitar o mesmo e-mail do pedido não conta como destino informado.
  const c = await resolveWlVoucherTarget(fakeAdmin(base).admin, ID, "ana@example.com");
  assertEquals(c.ok && [c.to, c.informed], ["ana@example.com", false]);

  const { admin, log } = fakeAdmin(semEmail);
  // deno-lint-ignore no-explicit-any
  let enviado: any = null;
  const r = await sendWlVoucherEmail(admin, ID, { profileId: "u1", label: "u1" }, "novo@example.com", {
    config,
    saveOnSite: () => Promise.resolve(false),
    download: () => Promise.resolve(pdf),
    send: (args) => {
      enviado = args;
      return Promise.resolve({ ok: true });
    },
  });
  assertEquals(r.ok && r.to, "novo@example.com");
  assertEquals(enviado.to, "novo@example.com");
  assertEquals(log[0].request, { to: "novo@example.com", attached: true, by: "u1", informed: true });
});

Deno.test("e-mail digitado é gravado no site só quando a reserva não tinha e-mail", async () => {
  const deps = (chamadas: string[]) => ({
    config,
    download: () => Promise.resolve(pdf),
    send: () => Promise.resolve({ ok: true }),
    // deno-lint-ignore no-explicit-any
    saveOnSite: (_a: unknown, t: any) => (chamadas.push(t.to), Promise.resolve(true)),
  });
  // Sem e-mail na reserva: grava e marca no rastro.
  const semEmail = fakeAdmin({ ...base, customer_email: null });
  const c1: string[] = [];
  const r1 = await sendWlVoucherEmail(semEmail.admin, ID, { profileId: "u1", label: "u1" }, "novo@example.com", deps(c1));
  assertEquals(c1, ["novo@example.com"]);
  assertEquals(r1.ok && r1.saved_on_site, true);
  assertEquals(semEmail.log[0].request.saved_on_site, true);

  // Reserva com e-mail, envio a outro endereço: não tenta gravar (o do cliente não é trocado).
  const comEmail = fakeAdmin(base);
  const c2: string[] = [];
  const r2 = await sendWlVoucherEmail(comEmail.admin, ID, { profileId: "u1", label: "u1" }, "outro@example.com", deps(c2));
  assertEquals(c2, []);
  assertEquals(r2.ok && r2.saved_on_site, false);
  assertEquals("saved_on_site" in comEmail.log[0].request, false);
});
