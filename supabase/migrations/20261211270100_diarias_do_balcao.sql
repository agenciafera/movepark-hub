-- Operação com valores (ADR-005), passo B: o escopo `bookings:amounts` e o que ele libera.
--
-- O QUE A PARE SEGURO PEDIU (03/12/2026). O balcão deles confere a reserva pelas diárias: quantas,
-- quanto cada uma e a soma. Desde a regra "dinheiro da reserva" (23/11/2026) o papel Operação não
-- recebe nenhum valor, e a planilha saía com "Diárias (R$)" em 0,00 e "Qtd. diárias" vazia. Em
-- 24/11 a lista do balcão ganhou `paid_amount` como exceção (o total pago, para conferir), o que
-- era o oposto do que o estacionamento quer mostrar a quem atende: o valor pago inclui o plano e a
-- tarifa de serviço, que não são dele.
--
-- A SAÍDA. Um escopo (`bookings:amounts`) e um papel fixo que o carrega (`operator_amounts`,
-- "Operação com valores" = pacote de Operação + este escopo). Quem tem o escopo recebe, pelas RPCs
-- do balcão, o `price_breakdown` REDUZIDO a `days` e às linhas `kind = 'parking'`: nada de plano
-- (fare), cupom, extra, `total_amount`, comissão ou pagamento com valor. Dono, Gerente e Financeiro
-- ganham o escopo também (eles já leem tudo com `finance:read`; o escopo só diz que a tela pode
-- mostrar diárias). Operação segue sem valor nenhum: a exceção de 24/11 (`paid_amount` na lista)
-- sai, porque agora existe o papel certo para quem precisa de número.
--
-- `assignable_to_api_key = false`: é escopo interno de tela, como `finance:read`. Não entra em
-- chave de API nem em tool de MCP (ADR-003 não exige rota para ele).

-- ── 1. Escopo ───────────────────────────────────────────────────────────────────────────────────
insert into public.api_scope (scope, module, description, assignable_to_api_key, is_platform_scope) values
  ('bookings:amounts', 'bookings',
   'Ver as diárias da reserva (quantidade, valor da diária e soma), sem plano, tarifa, valor pago, comissão ou repasse.',
   false, false)
on conflict (scope) do update set
  module = excluded.module,
  description = excluded.description,
  assignable_to_api_key = excluded.assignable_to_api_key,
  is_platform_scope = excluded.is_platform_scope;

-- ── 2. Pacotes ──────────────────────────────────────────────────────────────────────────────────
-- Dono (invariante: todos os escopos de empresa), Gerente e Financeiro ganham o escopo.
insert into public.company_role_scope (role, scope) values
  ('owner', 'bookings:amounts'),
  ('manager', 'bookings:amounts'),
  ('finance', 'bookings:amounts')
on conflict (role, scope) do nothing;

-- Operação com valores = o pacote de Operação, tal como está hoje, mais as diárias. Lista fechada
-- como a de Operação: crescer sozinho seria escalada de privilégio.
insert into public.company_role_scope (role, scope)
select 'operator_amounts'::public.company_role, crs.scope
  from public.company_role_scope crs
 where crs.role = 'operator'
union
select 'operator_amounts'::public.company_role, 'bookings:amounts'
on conflict (role, scope) do nothing;

-- ── 3. Quem lê diárias ──────────────────────────────────────────────────────────────────────────
-- Empresas cujas DIÁRIAS a pessoa lê (`bookings:amounts`; hub_admin: todas). Mesmo desenho de
-- `counter_company_ids` e `finance_company_ids`.
create or replace function public.amounts_company_ids()
returns uuid[]
language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select case
    when public.is_hub_admin()
      then coalesce((select array_agg(c.id) from public.company c), '{}'::uuid[])
    else coalesce((
      select array_agg(x.id)
        from (select distinct public.current_company_ids() as id) x
       where public.member_has_scope(x.id, 'bookings:amounts')
    ), '{}'::uuid[])
  end
$$;

revoke all on function public.amounts_company_ids() from public, anon;
grant execute on function public.amounts_company_ids() to authenticated, service_role;

-- ── 4. A reserva como o balcão a vê, agora com as diárias para quem tem o escopo ────────────────
-- Igual à versão de 20261206140000 (+ itens de 20261209120000), com uma diferença: `price_breakdown`
-- deixa de ser sempre nulo. Para quem tem `bookings:amounts` na empresa da reserva ele volta
-- REDUZIDO a `days` e às linhas de vaga (`kind = 'parking'`, com quantidade, unitário e subtotal).
-- Plano, cupom, extra e tudo o mais do snapshot ficam de fora; `total_amount` e as colunas de
-- comissão seguem nulos para todo mundo que passa por aqui.
create or replace function public.counter_booking_json(p_booking_id uuid, p_items boolean default false)
returns jsonb
language sql stable security definer
set search_path to 'public', 'pg_temp'
as $$
  select to_jsonb(b)
    || jsonb_build_object(
         'total_amount', null, 'price_by_days', null,
         'fare_price_cents', null, 'commission_rule_id', null, 'commission_channel', null,
         'commission_take_rate_bps', null, 'commission_fee_payer', null,
         'commission_chargeback_bearer', null, 'commission_locked', null,
         'commission_installments_max', null, 'commission_installments_interest_free', null,
         'commission_anticipation_payer', null,
         'profile', null)
    || jsonb_build_object(
         'price_breakdown',
         case
           when b.price_breakdown is null then null
           when exists (
                  select 1 from public.location l
                   where l.id = b.location_id
                     and l.company_id = any (public.amounts_company_ids()))
             then jsonb_build_object(
                    'days', b.price_breakdown -> 'days',
                    'line_items', coalesce((
                      select jsonb_agg(jsonb_build_object(
                               'kind', 'parking',
                               'name', li -> 'name',
                               'quantity', li -> 'quantity',
                               'unit_price', li -> 'unit_price',
                               'subtotal', li -> 'subtotal'))
                        from jsonb_array_elements(
                               case when jsonb_typeof(b.price_breakdown -> 'line_items') = 'array'
                                    then b.price_breakdown -> 'line_items' else '[]'::jsonb end) li
                       where li ->> 'kind' = 'parking'), '[]'::jsonb))
           else null
         end)
    || jsonb_build_object(
         'location', (
           select jsonb_build_object(
                    'id', l.id, 'name', l.name, 'slug', l.slug, 'timezone', l.timezone, 'address', l.address,
                    'company', jsonb_build_object('id', c.id, 'name', c.name, 'slug', c.slug))
             from public.location l join public.company c on c.id = l.company_id
            where l.id = b.location_id),
         'vehicle', (
           select jsonb_build_object('id', v.id, 'license_plate', v.license_plate,
                                     'model', v.model, 'color', v.color)
             from public.vehicle v where v.id = b.vehicle_id),
         'payments', coalesce((
           select jsonb_agg(jsonb_build_object(
                    'id', p.id, 'status', p.status, 'refunded_at', p.refunded_at,
                    'created_at', p.created_at, 'paid_at', p.paid_at, 'method', p.method,
                    'installments', p.installments) order by p.created_at)
             from public.payment p where p.booking_id = b.id), '[]'::jsonb),
         'fare_extensions', coalesce((
           select jsonb_agg(jsonb_build_object(
                    'id', e.id, 'kind', e.kind, 'flight_number', e.flight_number,
                    'new_check_out_at', e.new_check_out_at,
                    'requested_check_out_at', e.requested_check_out_at,
                    'overage_daily_cents', e.overage_daily_cents, 'overage_cents', e.overage_cents,
                    'actual_check_out_at', e.actual_check_out_at,
                    'overage_charged_cents', e.overage_charged_cents,
                    'overage_note', e.overage_note,
                    'partner_credit_cents', e.partner_credit_cents) order by e.created_at)
             from public.booking_fare_extension e where e.booking_id = b.id), '[]'::jsonb))
    || case when p_items then jsonb_build_object('items', coalesce((
         select jsonb_agg(jsonb_build_object(
                  'item_type', i.item_type,
                  'parking_type', (select jsonb_build_object('name', pt.name)
                                     from public.parking_type pt where pt.id = i.parking_type_id))
                  order by i.created_at)
           from public.booking_item i where i.booking_id = b.id), '[]'::jsonb))
       else '{}'::jsonb end
  from public.booking b
 where b.id = p_booking_id
$$;

revoke all on function public.counter_booking_json(uuid, boolean) from public, anon, authenticated;
grant execute on function public.counter_booking_json(uuid, boolean) to service_role;

-- ── 5. A lista do balcão sem a exceção de 24/11 ─────────────────────────────────────────────────
-- `paid_amount` sai. Operação não vê valor nenhum; quem precisa de número é Operação com valores,
-- que recebe as diárias dentro de `price_breakdown`.
create or replace function public.operator_bookings_by_ids(p_ids uuid[])
returns jsonb
language plpgsql stable security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if auth.uid() is null then
    raise exception 'Sem permissão para ver reservas' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(public.counter_booking_json(x.id, true) order by x.created_at desc, x.id)
      from (
        select b.id, b.created_at
          from public.booking b
          join public.location l on l.id = b.location_id
         where b.id = any (coalesce(p_ids, '{}'::uuid[]))
           and l.company_id = any (public.counter_company_ids())
      ) x
  ), '[]'::jsonb);
end $$;

revoke all on function public.operator_bookings_by_ids(uuid[]) from public, anon;
grant execute on function public.operator_bookings_by_ids(uuid[]) to authenticated, service_role;
