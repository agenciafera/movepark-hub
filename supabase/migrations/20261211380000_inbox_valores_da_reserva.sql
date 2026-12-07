-- O que o atendente precisa para decidir, na reserva da conversa (07/12/2026, pedido do Kallef):
-- a lista e o detalhe do painel Cliente passam a mostrar o que foi vendido (diárias, plano,
-- serviços, cupom), o total, o que foi pago, os benefícios do plano, até quando cancela grátis,
-- placa, voo, passageiros e se o carro já entrou ou saiu. Coluna `detalhes`. Hub: `price_breakdown` + pagamentos (a compra e os pagos depois, como troca de
-- data e upgrade, com o estornado). Site: itens, total e pago gravados pelo espelho do white-label.
-- Quem lê é só a `mia-inbox`, depois de conferir hub_admin, e o hub_admin já vê esse dinheiro na
-- reserva. A volta da função muda, então ela é recriada; quem chama (`inbox_thread_customer` e
-- `inbox_customer_search`) é plpgsql e pega a nova na próxima chamada.
-- Spec: docs/specs/chamado-de-atendimento.md.

drop function if exists public.inbox_booking_rows(text[], text[], uuid[], uuid[], text, int);

create or replace function public.inbox_booking_rows(
  p_phones text[] default '{}',
  p_emails text[] default '{}',
  p_booking_ids uuid[] default '{}',
  p_wl_ids uuid[] default '{}',
  p_name text default null,
  p_limit int default 20
)
returns table (
  tipo text, id uuid, code text, status text, check_in_at timestamptz, check_out_at timestamptz,
  fare_tier text, location_name text, company_name text, customer_name text,
  customer_email text, customer_phone text, open_tickets int, criada_em timestamptz,
  por_telefone boolean, por_email boolean, por_vinculo boolean, detalhes jsonb
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  (
    select 'hub', b.id, b.code, b.status::text, b.check_in_at, b.check_out_at, b.fare_tier::text,
           l.name, c.name, b.customer_name, coalesce(b.customer_email, u.email), b.customer_phone,
           (select count(*)::int from public.support_ticket t where t.booking_id = b.id and t.status = 'open'),
           b.created_at,
           (public.inbox_phone10(b.customer_phone) = any (p_phones) or public.inbox_phone10(u.phone) = any (p_phones)),
           (lower(b.customer_email) = any (p_emails) or lower(u.email) = any (p_emails)),
           b.id = any (p_booking_ids),
           jsonb_build_object(
             'total', b.total_amount,
             'price_breakdown', b.price_breakdown,
             'pago', pg.pago,
             'estornado', pg.estornado,
             'forma', pg.forma,
             'parcelas', pg.parcelas,
             'cobrado_na_compra', pg.cobrado_na_compra,
             'beneficios', b.fare_benefits,
             'cancelar_ate', b.fare_cancel_until,
             'placa', v.license_plate,
             'veiculo', nullif(concat_ws(' · ', v.model, v.color), ''),
             'passageiros', b.passenger_count,
             'pcd', b.has_pcd,
             'voo', b.flight_number,
             'entrou_em', b.checked_in_at,
             'saiu_em', b.checked_out_at,
             'protecao_usada', (select count(*)::int from public.booking_fare_extension e where e.booking_id = b.id)
           )
      from public.booking b
      left join public.vehicle v on v.id = b.vehicle_id
      left join lateral (
        select sum(p.amount) filter (where p.status in ('paid', 'refunded')) as pago,
               sum(coalesce(p.refunded_amount, 0)) filter (where p.status in ('paid', 'refunded')) as estornado,
               (array_agg(p.method order by p.created_at desc)
                  filter (where p.kind = 'booking' and p.status in ('paid', 'refunded')))[1] as forma,
               (array_agg(p.installments order by p.created_at desc)
                  filter (where p.kind = 'booking' and p.status in ('paid', 'refunded')))[1] as parcelas,
               (array_agg(p.amount order by p.created_at desc)
                  filter (where p.kind = 'booking' and p.status in ('paid', 'refunded')))[1] as cobrado_na_compra
          from public.payment p
         where p.booking_id = b.id
      ) pg on true
      join public.location l on l.id = b.location_id
      join public.company c on c.id = l.company_id
      left join auth.users u on u.id = b.profile_id
     where b.deleted_at is null
       and (public.inbox_phone10(b.customer_phone) = any (p_phones)
            or public.inbox_phone10(u.phone) = any (p_phones)
            or lower(b.customer_email) = any (p_emails)
            or lower(u.email) = any (p_emails)
            or b.id = any (p_booking_ids)
            or (length(coalesce(p_name, '')) >= 3 and b.customer_name ilike '%' || p_name || '%'))
     order by b.created_at desc
     limit p_limit
  )
  union all
  (
    select 'site', w.id, w.wl_order_number, w.status, w.check_in_at, w.check_out_at, null,
           l.name, c.name, w.customer_name, w.customer_email, w.customer_phone,
           0, coalesce(w.wl_created_at, w.created_at),
           public.inbox_phone10(w.customer_phone) = any (p_phones),
           lower(w.customer_email) = any (p_emails),
           w.id = any (p_wl_ids),
           jsonb_build_object(
             'total', round(w.total_cents / 100.0, 2),
             'pago', round(coalesce(w.paid_total_cents, w.total_cents) / 100.0, 2),
             'forma', w.payment_method_name,
             'itens', w.items,
             'placa', coalesce(w.license_plate, w.vehicle ->> 'plate'),
             'veiculo', nullif(concat_ws(' · ', w.vehicle ->> 'description', w.vehicle ->> 'color'), ''),
             'passageiros', w.passenger_count,
             'pcd', w.has_pcd,
             'presenca', w.attendance_status
           )
      from public.wl_booking w
      join public.company c on c.id = w.company_id
      left join public.location l on l.id = w.location_id
     where not coalesce(w.is_duplicate, false)
       and (public.inbox_phone10(w.customer_phone) = any (p_phones)
            or lower(w.customer_email) = any (p_emails)
            or w.id = any (p_wl_ids)
            or (length(coalesce(p_name, '')) >= 3 and w.customer_name ilike '%' || p_name || '%'))
     order by coalesce(w.wl_created_at, w.created_at) desc
     limit p_limit
  );
$$;

revoke all on function public.inbox_booking_rows(text[], text[], uuid[], uuid[], text, int) from public, anon, authenticated;
grant execute on function public.inbox_booking_rows(text[], text[], uuid[], uuid[], text, int) to service_role;
