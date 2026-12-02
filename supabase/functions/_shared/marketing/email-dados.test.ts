import { assertEquals, assertStringIncludes } from "jsr:@std/assert";
import { codigosDeCupom, contextoDaCampanha, cuponsInvalidos, montarEmailDoNo } from "./email-dados.ts";

const LOC = {
  id: "l1",
  name: "Aeroporto de Guarulhos",
  public_slug: "pare-seguro",
  photos: ["/Estacionamentos/pare-seguro/pare-seguro-2.avif", "/Estacionamentos/pare-seguro/pare-seguro-3.avif"],
  destination: { name: "Aeroporto de Guarulhos", public_slug: "aeroporto-guarulhos" },
  logo_url: null,
  logo_dark_url: null,
  company: { name: "Pare Seguro", logo_url: "https://movepark.co/logos/ps.png", logo_dark_url: null },
};

function banco(linhas: { location?: unknown[]; coupon?: unknown[] }) {
  return {
    from: (t: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "in", "is", "eq"]) q[m] = () => q;
      q.then = (ok: (v: unknown) => void) =>
        ok({ data: t === "location" ? (linhas.location ?? []) : (linhas.coupon ?? []), error: null });
      return q;
    },
  };
}

// Só a pare-seguro-2 tem versão de e-mail.
const fetcher = ((url: string | URL | Request) =>
  Promise.resolve(new Response(null, { status: String(url).includes("pare-seguro-2.jpg") ? 200 : 404 }))) as typeof fetch;

Deno.test("contexto traz o parceiro, o card da unidade e só as fotos de e-mail que existem", async () => {
  const ctx = await contextoDaCampanha(banco({ location: [LOC] }), ["l1"], { site: "https://movepark.co", fetcher });
  assertEquals(ctx.parceiro, { name: "Pare Seguro", logo: "https://movepark.co/logos/ps.png" });
  assertEquals(ctx.unidades[0].url, "https://movepark.co/estacionamentos/aeroporto-guarulhos/pare-seguro");
  assertEquals(ctx.unidades[0].fotoUrl, "https://movepark.co/Estacionamentos/pare-seguro/email/pare-seguro-2.jpg");
  assertEquals(ctx.fotos, ["https://movepark.co/Estacionamentos/pare-seguro/email/pare-seguro-2.jpg"]);
});

Deno.test("sem unidade o contexto é vazio", async () => {
  const ctx = await contextoDaCampanha(banco({}), null, { site: "https://movepark.co", fetcher });
  assertEquals(ctx, { parceiro: null, unidades: [], fotos: [] });
});

Deno.test("cupons do fluxo e os que não valem", async () => {
  const canvas = {
    nodes: [
      { id: "e", type: "email", data: { blocks: [{ type: "cupom", codigo: "volta10" }, { type: "cupom", codigo: "SUMIU" }] } },
    ],
    edges: [],
  } as never;
  assertEquals(codigosDeCupom(canvas), ["VOLTA10", "SUMIU"]);
  const db = banco({ coupon: [{ code: "VOLTA10", is_active: true, valid_until: null }] });
  assertEquals(await cuponsInvalidos(db, ["VOLTA10", "SUMIU"]), ["SUMIU"]);
  const vencido = banco({ coupon: [{ code: "VOLTA10", is_active: true, valid_until: "2020-01-01T00:00:00Z" }] });
  assertEquals(await cuponsInvalidos(vencido, ["VOLTA10"]), ["VOLTA10"]);
});

Deno.test("montarEmailDoNo usa o contexto", () => {
  const r = montarEmailDoNo(
    { id: "e", type: "email", data: { subject: "Oi {{nome}}", blocks: [{ type: "estacionamento" }] } },
    { display_name: "Ana Lima" },
    {
      parceiro: { name: "Pare Seguro", logo: null },
      fotos: [],
      unidades: [{ id: "l1", nome: "Guarulhos", aeroporto: null, fotoUrl: null, url: "https://movepark.co/u" }],
    },
    "https://movepark.co/descadastro?t=1",
  );
  assertEquals(r.subject, "Oi Ana");
  assertStringIncludes(r.html, "https://movepark.co/u");
});
