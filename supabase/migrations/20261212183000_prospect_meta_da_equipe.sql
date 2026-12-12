-- Meta de contatos da equipe (12/12/2026).
--
-- O quadro deixa de mostrar uma barra por pessoa e passa a mostrar uma barra única do time: a
-- soma dos contatos de todo mundo contra a soma das metas (meta por pessoa x quantas pessoas têm
-- meta). O desempenho individual fica no ranking da barra lateral.
--
-- Quem tem meta segue a regra de `manager_prospect_goal` (vendedor, ou hub_admin com lead aberto
-- ou contato no período). A função devolve uma linha só, sem nada por pessoa, então todo mundo
-- com acesso à prospecção pode ler.
--
-- Spec: docs/specs/prospeccao-b2b.md

create or replace function public.manager_prospect_team_goal()
returns table (
  period text,
  target_per_person int,
  people int,
  team_target int,
  done int,
  period_start date,
  period_end date
)
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_period text;
  v_target int;
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_start date;
  v_end date;
  v_people int;
  v_done int;
begin
  if not public.has_platform_scope('prospects:read') then
    raise exception 'Acesso negado: sem acesso à prospecção' using errcode = 'PERM1';
  end if;

  select c.period, c.target into v_period, v_target from public.prospect_goal_config() c;
  select b.starts_on, b.ends_on into v_start, v_end
    from public.prospect_goal_bounds(v_period, v_today) b;

  with subjects as (
    select pms.user_id as uid from public.platform_member_scope pms
     where pms.scope = 'prospects:write'
    union
    select bp.responsible_id from public.business_prospect bp
      join public.profiles p on p.id = bp.responsible_id and p.role = 'hub_admin'
     where bp.status not in ('ganho', 'perdido')
    union
    select c.user_id from public.business_prospect_contact c
      join public.profiles p on p.id = c.user_id and p.role = 'hub_admin'
     where c.contact_day >= v_start and c.contact_day < v_end
  )
  select count(*)::int,
         coalesce(sum((select count(*) from public.business_prospect_contact c
                        where c.user_id = s.uid
                          and c.contact_day >= v_start and c.contact_day < v_end)), 0)::int
    into v_people, v_done
    from subjects s
    join auth.users u on u.id = s.uid;

  return query select v_period, v_target, v_people, v_target * v_people, v_done, v_start, v_end;
end $$;

comment on function public.manager_prospect_team_goal() is
  'Meta de contatos da equipe no período corrente: soma dos contatos contra meta por pessoa x '
  'pessoas com meta. Uma linha, sem dado individual. Exige prospects:read.';

revoke all on function public.manager_prospect_team_goal() from public, anon;
grant execute on function public.manager_prospect_team_goal() to authenticated;
