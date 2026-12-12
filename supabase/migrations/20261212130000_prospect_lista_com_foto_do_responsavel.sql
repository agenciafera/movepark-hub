-- O avatar do responsável no card do kanban mostra a foto do perfil (12/12/2026). A lista passa
-- a devolver `responsible_avatar_url` (profiles.avatar_url do responsável). Mudar o retorno de uma
-- função `returns table` exige recriar, então o drop/create repete a função de `20261211720000`
-- com a coluna nova no fim, e as permissões são refeitas (nada para `anon`).

drop function if exists public.manager_business_prospects(text, public.prospect_status, uuid);

create function public.manager_business_prospects(
  p_aeroporto text default null,
  p_status public.prospect_status default null,
  p_destination_id uuid default null
)
returns table (
  id uuid,
  nome_fantasia text,
  razao_social text,
  cnpj text,
  aeroporto text,
  destination_id uuid,
  destination_name text,
  whatsapp_comercial text,
  email text,
  status public.prospect_status,
  status_changed_at timestamptz,
  responsible_id uuid,
  responsible_name text,
  converted_company_id uuid,
  converted_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  note_count bigint,
  open_reminder_count bigint,
  next_reminder_at timestamptz,
  socio_admin text,
  responsible_avatar_url text
)
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if not public.has_platform_scope('prospects:read') then
    raise exception 'Acesso negado: sem acesso à prospecção' using errcode = 'PERM1';
  end if;

  return query
  select
    bp.id,
    bp.nome_fantasia,
    bp.razao_social,
    bp.cnpj,
    bp.aeroporto,
    bp.destination_id,
    d.name,
    bp.whatsapp_comercial,
    bp.email,
    bp.status,
    bp.status_changed_at,
    bp.responsible_id,
    coalesce(nullif(btrim(rp.full_name), ''), ru.email::text),
    bp.converted_company_id,
    bp.converted_at,
    bp.created_at,
    bp.updated_at,
    (select count(*) from public.business_prospect_note n where n.prospect_id = bp.id),
    (select count(*) from public.business_prospect_reminder r
      where r.prospect_id = bp.id and r.done_at is null),
    (select min(r.due_at) from public.business_prospect_reminder r
      where r.prospect_id = bp.id and r.done_at is null),
    bp.socio_admin,
    nullif(btrim(rp.avatar_url), '')
  from public.business_prospect bp
  left join public.destination d on d.id = bp.destination_id
  left join public.profiles rp on rp.id = bp.responsible_id
  left join auth.users ru on ru.id = bp.responsible_id
  where (p_aeroporto is null or lower(bp.aeroporto) = lower(p_aeroporto))
    and (p_status is null or bp.status = p_status)
    and (p_destination_id is null or bp.destination_id = p_destination_id)
  order by bp.created_at desc;
end $$;

comment on function public.manager_business_prospects is
  'Lista leads de prospecção B2B com responsável, contagem de apontamentos e próximo lembrete '
  'aberto, mais o sócio-administrador e a foto do responsável para o card. Exige prospects:read '
  '(vendedor ou hub_admin).';

revoke all on function public.manager_business_prospects(text, public.prospect_status, uuid)
  from public, anon;
grant execute on function public.manager_business_prospects(text, public.prospect_status, uuid)
  to authenticated;
