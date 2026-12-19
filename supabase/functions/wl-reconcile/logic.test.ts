import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { parseAvailabilityForReconcile } from "../_shared/wl/client.ts";
import { assertReconcileRows, buildReconcileRows, reconcileWindow } from "./logic.ts";

Deno.test("buildReconcileRows: external = sold_wl por dia, com capacity e available do WL", () => {
  const days = [
    { date: "2026-06-22", capacity: 1100, sold_wl: 834, sold_external: 0, available: 266 },
    { date: "2026-06-23", capacity: 1100, sold_wl: 767, sold_external: 5, available: 328 },
    { date: "", capacity: 0, sold_wl: 9, sold_external: 0, available: 0 }, // sem data → descartado
  ];
  assertEquals(buildReconcileRows(days), [
    { date: "2026-06-22", external: 834, capacity: 1100, available: 266 },
    { date: "2026-06-23", external: 767, capacity: 1100, available: 328 },
  ]);
  assertEquals(buildReconcileRows([]), []);
});

Deno.test("buildReconcileRows: available ausente vira null, nunca 0 (fail-open)", () => {
  // Sem `available`, o Hub não pode concluir que esgotou.
  assertEquals(buildReconcileRows([{ date: "2026-06-22", capacity: 50, sold_wl: 3 }]), [
    { date: "2026-06-22", external: 3, capacity: 50, available: null },
  ]);
  // null, texto solto e NaN também não viram 0.
  assertEquals(
    buildReconcileRows([
      { date: "2026-06-22", sold_wl: 1, capacity: null, available: null },
      { date: "2026-06-23", sold_wl: 1, capacity: "muitas", available: "" },
      { date: "2026-06-24", sold_wl: 1, capacity: NaN, available: undefined },
    ]),
    [
      { date: "2026-06-22", external: 1, capacity: null, available: null },
      { date: "2026-06-23", external: 1, capacity: null, available: null },
      { date: "2026-06-24", external: 1, capacity: null, available: null },
    ],
  );
});

Deno.test("buildReconcileRows: available 0 informado pelo WL segue 0 (esgotado de verdade)", () => {
  assertEquals(buildReconcileRows([{ date: "2026-06-22", capacity: 40, sold_wl: 40, available: 0 }]), [
    { date: "2026-06-22", external: 40, capacity: 40, available: 0 },
  ]);
  // Texto numérico vale como número; negativo (overbooking no WL) é preservado.
  assertEquals(buildReconcileRows([{ date: "2026-06-22", capacity: "40", sold_wl: 42, available: "-2" }]), [
    { date: "2026-06-22", external: 42, capacity: 40, available: -2 },
  ]);
});

Deno.test("buildReconcileRows: capacity ausente não derruba o available informado", () => {
  assertEquals(buildReconcileRows([{ date: "2026-06-22", sold_wl: 0, available: 12 }]), [
    { date: "2026-06-22", external: 0, capacity: null, available: 12 },
  ]);
});

Deno.test("buildReconcileRows sobre a resposta do WL: ausente chega como null até a RPC", () => {
  const json = {
    data: {
      units: [
        {
          product_slug: "vaga-coberta",
          days: [
            { date: "2026-06-22", capacity: 40, sold_wl: 40, sold_external: 0, available: 0 },
            { date: "2026-06-23", sold_wl: 5 },
          ],
        },
      ],
    },
  };
  assertEquals(buildReconcileRows(parseAvailabilityForReconcile(json, "vaga-coberta")), [
    { date: "2026-06-22", external: 40, capacity: 40, available: 0 },
    { date: "2026-06-23", external: 5, capacity: null, available: null },
  ]);
});

Deno.test("assertReconcileRows: resposta sem nenhum dia é falha da vaga", () => {
  assertThrows(() => assertReconcileRows([]), Error, "nenhum dia");
  const rows = [{ date: "2026-06-22", external: 0, capacity: 10, available: 10 }];
  assertEquals(assertReconcileRows(rows), rows);
});

Deno.test("reconcileWindow: hoje..hoje+N em YYYY-MM-DD", () => {
  const w = reconcileWindow(new Date("2026-06-22T10:00:00Z"), 90);
  assertEquals(w.start, "2026-06-22");
  assertEquals(w.end, "2026-09-20");
});
