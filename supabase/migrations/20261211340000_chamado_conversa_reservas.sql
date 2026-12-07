-- Chamados na caixa de Conversas (07/12/2026). Ver docs/specs/chamado-de-atendimento.md.
--
-- 1. `inbox_bookings_for_phone`: as reservas de um telefone, para a conversa mostrar a reserva
--    e as ações dela (cancelar, estornar, alterar datas) ao lado do que o cliente escreveu.
--    O telefone da conversa vem do beast-bots com DDI (5541988149449) e o da reserva vem como
--    o cliente digitou ((41) 98814-9449): casa pelos últimos 10 dígitos.
-- 2. `support_ticket_close_by_thread`: devolver a conversa ao agente encerra o chamado no Hub.
--    Antes eram duas chaves (encerrar na reserva e devolver em Conversas), e uma ficava aberta.
-- As duas só para service_role: quem chama é a Edge mia-inbox, depois de conferir o hub_admin.

create or replace function public.inbox_bookings_for_phone(p_phone text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with alvo as (
    select right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10) as d
  )
  select coalesce(jsonb_agg(x order by x.ordem desc), '[]'::jsonb)
    from (
      select b.code,
             b.status,
             b.check_in_at,
             b.check_out_at,
             b.fare_tier,
             b.created_at as ordem,
             l.name  as location_name,
             c.name  as company_name,
             (select count(*)::int from public.support_ticket t
               where t.booking_id = b.id and t.status = 'open') as open_tickets
        from public.booking b
        join public.location l on l.id = b.location_id
        join public.company c on c.id = l.company_id
        left join auth.users u on u.id = b.profile_id
        cross join alvo a
       where b.deleted_at is null
         and length(a.d) = 10
         and (right(regexp_replace(coalesce(b.customer_phone, ''), '\D', '', 'g'), 10) = a.d
              or right(regexp_replace(coalesce(u.phone, ''), '\D', '', 'g'), 10) = a.d)
       order by b.created_at desc
       limit 10
    ) x;
$$;

create or replace function public.support_ticket_close_by_thread(p_thread text, p_actor uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare n integer;
begin
  update public.support_ticket
     set status = 'closed', closed_at = now(), closed_by = p_actor
   where thread_id = p_thread and status = 'open';
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.inbox_bookings_for_phone(text) from public, anon, authenticated;
revoke all on function public.support_ticket_close_by_thread(text, uuid) from public, anon, authenticated;
grant execute on function public.inbox_bookings_for_phone(text) to service_role;
grant execute on function public.support_ticket_close_by_thread(text, uuid) to service_role;
