-- O documento do contato volta a trazer o nome (02/12/2026).
-- Spec: docs/specs/marketing-automation.md § 7.1.
--
-- A versão da 20261027100000 trazia `display_name`; a reescrita do RFM (20261029093000) o perdeu, e
-- as seguintes copiaram a falha. O motor tira o {{nome}} do e-mail de doc.display_name, então desde
-- 29/10/2026 todo e-mail sairia "Oi ,". Corpo igual ao da 20261209100000, mais o nome.

create or replace function public.marketing_contact_doc(
  p_location_ids uuid[] default null
) returns table (contact_key text, doc jsonb)
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select
    m.contact_key,
    jsonb_build_object(
      'display_name', coalesce(c.display_name, m.display_name),
      'bookings_count', m.bookings_count,
      'cancelled_count', m.cancelled_count,
      'total_spent', m.total_spent,
      'avg_ticket', m.avg_ticket,
      'last_ticket', m.last_ticket,
      'days_since_last', m.days_since_last,
      'days_since_first', m.days_since_first,
      'bookings_30', m.bookings_30,
      'bookings_90', m.bookings_90,
      'bookings_180', m.bookings_180,
      'bookings_365', m.bookings_365,
      'avg_stay_days', m.avg_stay_days,
      'avg_lead_days', m.avg_lead_days,
      'distinct_locations', m.distinct_locations,
      'top_location_id', m.top_location_id,
      'top_dow', m.top_dow,
      'weekend_share', m.weekend_share,
      'vacation_bookings', m.vacation_bookings,
      'vacation_share', m.vacation_share,
      'avg_gap_days', m.avg_gap_days,
      'cycle_overdue_days', case when m.avg_gap_days is not null and m.days_since_last is not null
        then round(m.days_since_last - m.avg_gap_days, 1) end,
      'has_second_booking', (m.second_booking_at is not null),
      'vehicle_model', m.vehicle_model,
      'vehicle_brand', m.vehicle_brand,
      'vehicle_origin', m.vehicle_origin,
      'vehicle_color', m.vehicle_color,
      'abandoned', m.abandoned,
      'cohort', m.cohort::text,
      'growth_stage', m.growth_stage::text,
      'subscription_candidate', m.subscription_candidate,
      'r_score', r.r_score,
      'f_score', r.f_score,
      'm_score', r.m_score,
      'rfm_segment', r.rfm_segment,
      'last_location_id', m.last_location_id,
      'email', m.email,
      'phone', m.phone,
      'tags', coalesce(to_jsonb(c.tags), '[]'::jsonb),
      'email_consent', coalesce(c.email_consent, false),
      'whatsapp_consent', coalesce(c.whatsapp_consent, false),
      'unsubscribed', (c.unsubscribed_at is not null),
      'has_contact_record', (c.id is not null)
    ) || coalesce(x.extras, '{}'::jsonb) as doc
  from public.marketing_contact_metrics(p_location_ids) m
  left join public.marketing_contact_rfm(p_location_ids) r on r.contact_key = m.contact_key
  left join public.marketing_contact c
    on c.contact_key = m.contact_key and c.deleted_at is null
  left join public.marketing_contact_extras(p_location_ids) x on x.contact_key = m.contact_key;
$$;
