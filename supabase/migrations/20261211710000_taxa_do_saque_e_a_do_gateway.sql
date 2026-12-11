-- Taxa do saque é a que o gateway cobrou, não a configurada (11/12/2026).
--
-- `payout_withdrawal.fee_cents` nascia de `app_setting.payout_withdrawal_fee_cents` (R$ 3,67) no
-- pedido do saque, e a conciliação nunca a corrigia. A Pagar.me, porém, devolve a taxa real no
-- próprio POST /transfers (`fee`) e não cobrou nada nos dois saques da BePark (10/12 automático e
-- 11/12 manual). Efeito no razão:
--   * saque manual (taxa do parceiro): o razão descontava R$ 3,67 que ficaram no recebedor, e o
--     parceiro não conseguia sacá-los;
--   * saque automático (taxa da Movepark): `payout_fee_credit_cents` somava R$ 3,67 de crédito a
--     devolver por uma taxa que o gateway nunca cobrou.
-- A Edge passa a gravar a taxa da resposta do gateway (`withdrawalPatch`); esta migration corrige
-- as linhas já gravadas pela mesma fonte. A resposta guardada em `raw` é o corpo da transferência
-- (pedido e conciliação) ou o evento do webhook (`raw.data`).

update public.payout_withdrawal w
   set fee_cents = x.fee
  from (
    select id, coalesce(raw->>'fee', raw->'data'->>'fee')::int as fee
      from public.payout_withdrawal
     where provider = 'pagarme'
       and coalesce(raw->>'fee', raw->'data'->>'fee') ~ '^[0-9]+$'
  ) x
 where w.id = x.id
   and w.fee_cents is distinct from x.fee;
