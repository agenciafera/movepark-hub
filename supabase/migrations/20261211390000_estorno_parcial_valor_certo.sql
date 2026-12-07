-- Estorno parcial gravado com o valor da cobrança (07/12/2026).
--
-- O `pagarme-webhook`, no `charge.partial_canceled`, gravava em `payment.refunded_amount` o
-- `amount` da cobrança (o valor inteiro), e não o `canceled_amount` (o que voltou). Toda troca de
-- datas mais barata deixava o pagamento "todo estornado" no banco, com o dinheiro ainda com a
-- Movepark e o parceiro. Na MP-BE8913 isso fez o cancelamento da cliente não devolver nada e o
-- `reconcile-confirmations` reconfirmar a reserva. A Edge foi corrigida no mesmo dia; aqui volta
-- o valor certo, lido do último `charge.partial_canceled` de cada pagamento no rastro do gateway.
--
-- Só mexe onde o erro é inequívoco: estornado gravado igual ao valor do pagamento, pagamento ainda
-- `paid` e a Pagar.me dizendo que devolveu menos. Quatro pagamentos em 07/12/2026:
-- MP-3A8F64 (18,90), MP-00BB0B (28,90), MP-8F9590 (10,90), MP-BE8913 (3,90).
-- Spec: docs/specs/payment-split.md.

with gateway as (
  select distinct on (e.payment_id)
         e.payment_id,
         (e.response -> 'data' ->> 'canceled_amount')::int as canceled_cents
    from public.payment_gateway_event e
   where e.kind = 'webhook:charge.partial_canceled'
     and e.payment_id is not null
     and (e.response -> 'data' ->> 'canceled_amount') ~ '^[0-9]+$'
   order by e.payment_id, e.created_at desc
)
update public.payment p
   set refunded_amount = g.canceled_cents / 100.0
  from gateway g
 where g.payment_id = p.id
   and p.status = 'paid'
   and p.refunded_amount = p.amount
   and g.canceled_cents > 0
   and g.canceled_cents < round(p.amount * 100);
