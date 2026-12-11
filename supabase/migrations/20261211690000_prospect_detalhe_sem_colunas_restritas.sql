-- O detalhe do lead devolve só o necessário da empresa, do destino e do lote mapeado.
--
-- Até aqui `manager_business_prospect_detail` devolvia `row_to_json(company.*)` e
-- `row_to_json(prospect_location.*)`. Era aceitável enquanto só hub_admin chamava a função. Desde
-- `20261211680000` o vendedor (papel `customer` com prospects:read) também chama, e a função é
-- SECURITY DEFINER: ela passava por cima do corte de coluna que esconde de `authenticated`
-- `company.wps_webhook_secret`, `take_rate_bps`, `contract_accepted_ip` e `wl_tenant_key`
-- (`20261129090500`) e `prospect_location.phone` (Q-021). Hoje nenhum lead tem empresa convertida,
-- então nada vazou; a exposição abriria no primeiro lead convertido. A tela não usa nenhum desses
-- objetos, então eles passam a levar só identificação.

create or replace function public.manager_business_prospect_detail(p_prospect_id uuid)
returns json
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_prospect json;
  v_notes json;
  v_reminders json;
begin
  if not public.has_platform_scope('prospects:read') then
    raise exception 'Acesso negado: sem acesso à prospecção' using errcode = 'PERM1';
  end if;

  select to_json(sub) into v_prospect
  from (
    select
      bp.*,
      case when d.id is null then null else json_build_object(
        'id', d.id, 'name', d.name, 'slug', d.slug, 'code', d.code
      ) end as destination,
      case when c.id is null then null else json_build_object(
        'id', c.id, 'name', c.name, 'slug', c.slug
      ) end as company,
      case when pl.id is null then null else json_build_object(
        'id', pl.id, 'public_name', pl.public_name, 'public_slug', pl.public_slug,
        'is_published', pl.is_published
      ) end as prospect_location,
      case when bp.responsible_id is null then null else json_build_object(
        'id', bp.responsible_id,
        'full_name', rp.full_name,
        'email', ru.email
      ) end as responsible
    from public.business_prospect bp
    left join public.destination d on d.id = bp.destination_id
    left join public.company c on c.id = bp.converted_company_id
    left join public.prospect_location pl on pl.id = bp.prospect_location_id
    left join public.profiles rp on rp.id = bp.responsible_id
    left join auth.users ru on ru.id = bp.responsible_id
    where bp.id = p_prospect_id
  ) sub;

  if v_prospect is null then
    raise exception 'Lead não encontrado' using errcode = '02000';
  end if;

  select coalesce(json_agg(note_row order by created_at desc), '[]'::json)
  into v_notes
  from (
    select
      bpn.id,
      bpn.content,
      bpn.created_at,
      bpn.updated_at,
      json_build_object('id', p.id, 'full_name', p.full_name, 'email', u.email) as author
    from public.business_prospect_note bpn
    join auth.users u on u.id = bpn.author_id
    left join public.profiles p on p.id = bpn.author_id
    where bpn.prospect_id = p_prospect_id
  ) note_row;

  -- Abertos primeiro, do mais próximo ao mais distante; concluídos depois.
  select coalesce(json_agg(rem order by (done_at is not null), due_at), '[]'::json)
  into v_reminders
  from (
    select r.id, r.due_at, r.content, r.done_at, r.created_at,
           json_build_object('id', p.id, 'full_name', p.full_name, 'email', u.email) as author
    from public.business_prospect_reminder r
    left join auth.users u on u.id = r.created_by
    left join public.profiles p on p.id = r.created_by
    where r.prospect_id = p_prospect_id
  ) rem;

  return json_build_object('prospect', v_prospect, 'notes', v_notes, 'reminders', v_reminders);
end $$;

comment on function public.manager_business_prospect_detail is
  'Lead completo com responsável, apontamentos e lembretes. Empresa, destino e lote mapeado vêm '
  'só com identificação (nada de coluna restrita). Exige prospects:read.';
