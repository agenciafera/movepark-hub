-- Ranking dos vendedores da prospecção (12/12/2026).
--
-- A barra lateral do quadro mostra quem mais vende: foto, leads contatados e leads vendidos no
-- período escolhido (semana, mês ou desde o início).
--
--   * contatados = leads distintos com contato registrado pela pessoa no período
--     (`business_prospect_contact`, o mesmo registro da meta de contatos);
--   * vendidos = leads em Fechado (`status = 'ganho'`) cuja entrada na etapa caiu no período,
--     creditados a quem responde pelo lead.
--
-- Ordem: mais vendas, depois mais contatos, depois nome. Entra no ranking quem tem meta de
-- contatos (vendedor, ou hub_admin com lead aberto ou contato no período) e quem vendeu no
-- período. Todo mundo com acesso à prospecção vê o ranking inteiro: é um placar do time.
--
-- Spec: docs/specs/prospeccao-b2b.md

create or replace function public.manager_prospect_ranking(p_period text default 'month')
returns table (
  user_id uuid,
  full_name text,
  email text,
  avatar_url text,
  contacted int,
  sold int
)
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_start date;
  v_end date;
  v_start_ts timestamptz;
  v_end_ts timestamptz;
begin
  if not public.has_platform_scope('prospects:read') then
    raise exception 'Acesso negado: sem acesso à prospecção' using errcode = 'PERM1';
  end if;
  if p_period is null or p_period not in ('week', 'month', 'all') then
    raise exception 'Período inválido' using errcode = '22023';
  end if;

  if p_period = 'all' then
    v_start := '-infinity'::date;
    v_end := 'infinity'::date;
    v_start_ts := '-infinity'::timestamptz;
    v_end_ts := 'infinity'::timestamptz;
  else
    select b.starts_on, b.ends_on into v_start, v_end
      from public.prospect_goal_bounds(p_period, v_today) b;
    -- Fronteira do período no horário de Brasília, para comparar com status_changed_at.
    v_start_ts := v_start::timestamp at time zone 'America/Sao_Paulo';
    v_end_ts := v_end::timestamp at time zone 'America/Sao_Paulo';
  end if;

  return query
  with contacts as (
    select c.user_id as uid, count(distinct c.prospect_id)::int as n
      from public.business_prospect_contact c
     where c.contact_day >= v_start and c.contact_day < v_end
     group by c.user_id
  ), sales as (
    select bp.responsible_id as uid, count(*)::int as n
      from public.business_prospect bp
     where bp.status = 'ganho'
       and bp.responsible_id is not null
       and bp.status_changed_at >= v_start_ts and bp.status_changed_at < v_end_ts
     group by bp.responsible_id
  ), subjects as (
    select pms.user_id as uid from public.platform_member_scope pms
     where pms.scope = 'prospects:write'
    union
    select bp.responsible_id from public.business_prospect bp
      join public.profiles p on p.id = bp.responsible_id and p.role = 'hub_admin'
     where bp.status not in ('ganho', 'perdido')
    union
    select ct.uid from contacts ct
    union
    select sl.uid from sales sl
  )
  select s.uid,
         nullif(btrim(p.full_name), ''),
         u.email::text,
         nullif(btrim(p.avatar_url), ''),
         coalesce(ct.n, 0),
         coalesce(sl.n, 0)
    from subjects s
    join auth.users u on u.id = s.uid
    left join public.profiles p on p.id = s.uid
    left join contacts ct on ct.uid = s.uid
    left join sales sl on sl.uid = s.uid
   order by coalesce(sl.n, 0) desc, coalesce(ct.n, 0) desc,
            coalesce(nullif(btrim(p.full_name), ''), u.email::text);
end $$;

comment on function public.manager_prospect_ranking(text) is
  'Ranking da prospecção: leads contatados e vendidos por pessoa no período (week, month, all). '
  'Exige prospects:read; todo o time vê o ranking inteiro.';

revoke all on function public.manager_prospect_ranking(text) from public, anon;
grant execute on function public.manager_prospect_ranking(text) to authenticated;
