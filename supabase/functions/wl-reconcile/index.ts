// Edge Function: /wl-reconcile
// Reconciliação WL→Hub (E2.5.2): pra cada vaga de `wl_reconcile_target`, puxa o GET /availability
// do white-label numa janela e grava via RPC wl_reconcile_apply (preserva booked_count, loga
// divergência). É o que torna o anti-overbooking real.
//
// Alvos (19/12/2026): empresa com sync ligado E unidade de checkout externo mapeada, mesmo com
// sync desligado. Para cada dia vão `external` (= sold_wl), `capacity` e `available`. Quem decide
// o que gravar é a RPC: `external_booked_count` só muda em empresa com sync; na externa sem sync
// entram só `wl_capacity`, `wl_available` e o carimbo do dia, que alimentam o esgotado da ficha.
// `available` ou `capacity` que o WL não mandou vão como null, nunca 0. Resposta sem nenhum dia
// é falha da vaga. Esta função só LÊ o WL: não envia reserva nem liga sync.
// Chamada interna pelo pg_cron (pg_net) — header x-wl-deliver-key (secret WL_DELIVER_KEY). verify_jwt = false.
//
// Cada vaga deixa rastro em `wl_sync_state` (08/10/2026): leitura boa carimba `reconciled_at`
// (dentro de wl_reconcile_apply), falha grava a mensagem por wl_reconcile_fail. Antes a falha só
// ia ao console, e um WL fora do ar congelava `external_booked_count` sem ninguém ver.
//
// POST /functions/v1/wl-reconcile   (header: x-wl-deliver-key: <WL_DELIVER_KEY>)
// → { ok, lpts, changed, failed }

// @ts-expect-error - Deno remote import
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  wlGetAvailabilityForReconcile,
  wlReadableForReconcile,
  hasInternalKey,
} from "../_shared/wl/client.ts";
import { assertReconcileRows, buildReconcileRows, reconcileWindow } from "./logic.ts";

/** Uma linha de `public.wl_reconcile_target`. */
interface ReconcileTarget {
  location_parking_type_id: string;
  wl_category_slug: string;
  wl_product_slug: string;
  wl_domain: string | null;
  wl_tenant_key: string | null;
  wl_sync_enabled: boolean;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

// @ts-expect-error - Deno global
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // @ts-expect-error - Deno env
  const expected = Deno.env.get("WL_DELIVER_KEY");
  if (!hasInternalKey(req, expected)) {
    return json({ error: "unauthorized" }, 401);
  }

  const admin = createClient(
    // @ts-expect-error - Deno env
    Deno.env.get("SUPABASE_URL")!,
    // @ts-expect-error - Deno env
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );
  // @ts-expect-error - Deno env
  const token = Deno.env.get("WL_BACKEND_TOKEN");
  if (!token) return json({ error: "WL_BACKEND_TOKEN ausente" }, 500);

  // Fonte única dos alvos: a view `wl_reconcile_target`, a mesma que a saúde usa. Ela traz as
  // vagas de empresa com sync ligado e as de unidade de checkout externo mapeada, sem sync.
  const { data: lpts, error } = await admin
    .from("wl_reconcile_target")
    .select(
      "location_parking_type_id, wl_category_slug, wl_product_slug, wl_domain, wl_tenant_key, wl_sync_enabled",
    );
  if (error) return json({ error: error.message }, 500);

  const win = reconcileWindow(new Date(), 90);
  let processed = 0;
  let changed = 0;
  let failed = 0;

  for (const lpt of (lpts ?? []) as ReconcileTarget[]) {
    const id = lpt.location_parking_type_id;
    // Só leitura: basta domínio permitido + tenant. O toggle de sync não entra aqui, quem
    // decide o que é alvo é a view. Nada é enviado ao WL nesta função.
    if (!wlReadableForReconcile(lpt)) continue;
    try {
      const days = await wlGetAvailabilityForReconcile(lpt, token, {
        category_slug: lpt.wl_category_slug,
        product_slug: lpt.wl_product_slug,
        start_date: win.start,
        end_date: win.end,
      });
      // Sem nenhum dia, a vaga falha e não é carimbada: o esgotado do WL segue fail-open.
      const rows = assertReconcileRows(buildReconcileRows(days));
      const { data: n, error: applyErr } = await admin.rpc("wl_reconcile_apply", {
        p_lpt_id: id,
        p_rows: rows,
      });
      if (applyErr) throw new Error(`apply: ${applyErr.message}`);
      processed++;
      changed += Number(n ?? 0);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      failed++;
      console.error(`reconcile ${id}:`, message);
      await admin.rpc("wl_reconcile_fail", { p_lpt_id: id, p_error: message });
    }
  }

  return json({ ok: true, lpts: processed, changed, failed });
});
