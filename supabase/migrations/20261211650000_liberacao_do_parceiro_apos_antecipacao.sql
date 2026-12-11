-- Liberação da parte do parceiro depois da antecipação (11/12/2026).
--
-- A releitura dos recebíveis (Edge reconcile-gateway-fees, fase 2) gravava a taxa real e a
-- antecipação, mas não regravava `payment.partner_release_at`. Com a antecipação ligada, a Pagar.me
-- traz todas as parcelas do parceiro para ~D+29, e a conta do parceiro seguia liberando na data da
-- última parcela original. No repasse automático de 10/12/2026 isso deixou R$ 1.296,20 da Pare
-- Seguro parados (sete vendas em 2x e 3x antecipadas em 07/12, presas até jan e fev de 2027), e o
-- mesmo atingiu Abbapark, BePark e Nationpark.
--
-- A Edge passa a regravar a data na releitura. Aqui as cobranças já relidas recebem a data a
-- partir do próprio rastro: a resposta do GET /payables da releitura está em
-- `payment_gateway_event` (kind 'payables', request.reread = true). A data é a maior
-- `payment_date` dos recebíveis de crédito do recebedor do parceiro, a mesma regra de
-- `partnerReleaseAt` em _shared/payments/fees.ts. Só muda quando o rastro tem a data; nada recua
-- para depois do que já estava. Spec: docs/specs/antecipacao-do-parceiro.md

with alvo as (
  select p.id, p.partner_release_at as atual,
         (select r->>'recipientId' from jsonb_array_elements(p.split) r
           where public.split_rule_is_partner(r) limit 1) as parceiro,
         (select e.response from public.payment_gateway_event e
           where e.payment_id = p.id and e.kind = 'payables' and e.request->>'reread' = 'true'
           order by e.created_at desc limit 1) as resp
    from public.payment p
   where p.provider = 'pagarme' and p.method = 'card' and p.anticipation_reread_at is not null
),
nova as (
  select a.id, a.atual,
         (select max((x->>'payment_date')::timestamptz)
            from jsonb_array_elements(a.resp->'data') x
           where x->>'recipient_id' = a.parceiro
             and coalesce(x->>'type', 'credit') = 'credit'
             and x->>'payment_date' is not null) as data
    from alvo a
   where a.parceiro is not null and jsonb_typeof(a.resp->'data') = 'array'
)
update public.payment p
   set partner_release_at = n.data
  from nova n
 where p.id = n.id
   and n.data is not null
   and (n.atual is null or n.data < n.atual);
