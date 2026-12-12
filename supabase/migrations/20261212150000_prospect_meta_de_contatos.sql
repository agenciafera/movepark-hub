-- Meta de contatos da prospecção (12/12/2026).
--
-- Venda anda com meta clara: cada vendedor tem que fazer N contatos por período (padrão: 5 por
-- semana, pelo WhatsApp). O quadro mostra a barra de cada um, vermelha e com carinha triste
-- enquanto a meta não foi batida.
--
-- O que conta como contato:
--   * clicar em "Chamar no WhatsApp" no painel do lead (canal `whatsapp`);
--   * registrar à mão um contato feito por fora, no celular ou por ligação (canal `manual`).
-- Vale **um contato por lead por dia** para cada pessoa (unique em user_id, prospect_id,
-- contact_day): clicar cinco vezes no mesmo lead não bate a meta.
--
-- Quem tem meta: todo vendedor (prospects:write em platform_member_scope) e o hub_admin que
-- responde por algum lead aberto ou fez contato no período. Admin que não prospecta não aparece
-- com barra vermelha.
--
-- A meta (período e quantidade) mora em app_setting `prospect_contact_goal`, JSON
-- {"period": "day"|"week"|"month", "target": n}. Só hub_admin ajusta. A semana começa na
-- segunda e os dias são contados no horário de Brasília.
--
-- Spec: docs/specs/prospeccao-b2b.md

-- ── 1. Contatos ─────────────────────────────────────────────────────────────

create table public.business_prospect_contact (
  id uuid primary key default gen_random_uuid(),
  prospect_id uuid not null references public.business_prospect (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  channel text not null check (channel in ('whatsapp', 'manual')),
  contact_day date not null default (now() at time zone 'America/Sao_Paulo')::date,
  created_at timestamptz not null default now(),
  constraint business_prospect_contact_um_por_dia unique (user_id, prospect_id, contact_day)
);

comment on table public.business_prospect_contact is
  'Contato feito com um lead B2B, para a meta de contatos da prospecção. Um por lead por dia '
  'para cada pessoa. Nasce do botão do WhatsApp ou do registro à mão no painel do lead.';

create index business_prospect_contact_user_day_idx
  on public.business_prospect_contact (user_id, contact_day);

alter table public.business_prospect_contact enable row level security;

create policy business_prospect_contact_admin_all on public.business_prospect_contact
  for all using (public.is_hub_admin());

-- ── 2. Configuração da meta ─────────────────────────────────────────────────

insert into public.app_setting (key, value, is_public)
values ('prospect_contact_goal', '{"period":"week","target":5}', false)
on conflict (key) do nothing;

-- Lê a meta com padrão seguro: valor ausente ou quebrado vira 5 por semana.
create or replace function public.prospect_goal_config(out period text, out target int)
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v jsonb;
begin
  period := 'week';
  target := 5;
  begin
    select value::jsonb into v from public.app_setting where key = 'prospect_contact_goal';
  exception when others then
    v := null;
  end;
  if v ? 'period' and v->>'period' in ('day', 'week', 'month') then
    period := v->>'period';
  end if;
  if jsonb_typeof(v->'target') = 'number' and (v->>'target')::numeric between 1 and 1000 then
    target := (v->>'target')::numeric::int;
  end if;
end $$;

revoke all on function public.prospect_goal_config() from public, anon, authenticated;

-- Início (inclusive) e fim (exclusivo) do período que contém o dia dado.
create or replace function public.prospect_goal_bounds(
  p_period text, p_day date, out starts_on date, out ends_on date
)
language sql
immutable
set search_path to 'public', 'pg_temp'
as $$
  select case p_period
           when 'day' then p_day
           when 'month' then date_trunc('month', p_day::timestamp)::date
           else date_trunc('week', p_day::timestamp)::date
         end,
         case p_period
           when 'day' then p_day + 1
           when 'month' then (date_trunc('month', p_day::timestamp) + interval '1 month')::date
           else date_trunc('week', p_day::timestamp)::date + 7
         end
$$;

revoke all on function public.prospect_goal_bounds(text, date) from public, anon, authenticated;

-- ── 3. RPCs ─────────────────────────────────────────────────────────────────

-- Registra o contato de quem chamou. Devolve true quando contou para a meta e false quando o
-- contato de hoje com esse lead já tinha contado.
create or replace function public.manager_business_prospect_contact_add(
  p_prospect_id uuid,
  p_channel text
)
returns boolean
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_id uuid;
begin
  if not public.has_platform_scope('prospects:write') then
    raise exception 'Acesso negado: sem permissão para registrar contato' using errcode = 'PERM1';
  end if;
  if p_channel is null or p_channel not in ('whatsapp', 'manual') then
    raise exception 'Canal de contato inválido' using errcode = '22023';
  end if;
  if not exists (select 1 from public.business_prospect where id = p_prospect_id) then
    raise exception 'Lead não encontrado' using errcode = '02000';
  end if;

  insert into public.business_prospect_contact (prospect_id, user_id, channel)
  values (p_prospect_id, auth.uid(), p_channel)
  on conflict on constraint business_prospect_contact_um_por_dia do nothing
  returning id into v_id;

  if v_id is null then
    return false;
  end if;

  insert into public.business_prospect_note (prospect_id, content, author_id)
  values (p_prospect_id,
          case p_channel when 'whatsapp' then 'Contato pelo WhatsApp'
                         else 'Contato registrado à mão' end,
          auth.uid());
  return true;
end $$;

comment on function public.manager_business_prospect_contact_add(uuid, text) is
  'Registra contato com o lead para a meta (um por lead por dia por pessoa) e deixa apontamento. '
  'Exige prospects:write.';

-- Meta vigente, para a tela de ajuste.
create or replace function public.manager_prospect_goal_config()
returns table (period text, target int)
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if not public.has_platform_scope('prospects:read') then
    raise exception 'Acesso negado: sem acesso à prospecção' using errcode = 'PERM1';
  end if;
  return query select c.period, c.target from public.prospect_goal_config() c;
end $$;

-- Ajusta a meta. Só hub_admin.
create or replace function public.manager_prospect_goal_set(p_period text, p_target int)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if not public.is_hub_admin() then
    raise exception 'Acesso negado: só a equipe Movepark ajusta a meta' using errcode = 'PERM1';
  end if;
  if p_period is null or p_period not in ('day', 'week', 'month') then
    raise exception 'Período inválido' using errcode = '22023';
  end if;
  if p_target is null or p_target < 1 or p_target > 1000 then
    raise exception 'A meta tem que ser de 1 a 1000 contatos' using errcode = '22023';
  end if;

  insert into public.app_setting (key, value, is_public, updated_at)
  values ('prospect_contact_goal',
          jsonb_build_object('period', p_period, 'target', p_target)::text, false, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
end $$;

-- Progresso de cada pessoa no período corrente e o resultado do período anterior. O vendedor
-- vê só a própria linha; o hub_admin vê a de todo mundo.
create or replace function public.manager_prospect_goal()
returns table (
  user_id uuid,
  full_name text,
  email text,
  avatar_url text,
  period text,
  target int,
  done int,
  period_start date,
  period_end date,
  prev_done int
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
  v_prev_start date;
  v_prev_end date;
  v_admin boolean := public.is_hub_admin();
begin
  if not public.has_platform_scope('prospects:read') then
    raise exception 'Acesso negado: sem acesso à prospecção' using errcode = 'PERM1';
  end if;

  select c.period, c.target into v_period, v_target from public.prospect_goal_config() c;
  select b.starts_on, b.ends_on into v_start, v_end
    from public.prospect_goal_bounds(v_period, v_today) b;
  select b.starts_on, b.ends_on into v_prev_start, v_prev_end
    from public.prospect_goal_bounds(v_period, v_start - 1) b;

  return query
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
  select s.uid,
         nullif(btrim(p.full_name), ''),
         u.email::text,
         nullif(btrim(p.avatar_url), ''),
         v_period,
         v_target,
         (select count(*)::int from public.business_prospect_contact c
           where c.user_id = s.uid and c.contact_day >= v_start and c.contact_day < v_end),
         v_start,
         v_end,
         (select count(*)::int from public.business_prospect_contact c
           where c.user_id = s.uid and c.contact_day >= v_prev_start and c.contact_day < v_prev_end)
    from subjects s
    join auth.users u on u.id = s.uid
    left join public.profiles p on p.id = s.uid
   where v_admin or s.uid = auth.uid()
   order by coalesce(nullif(btrim(p.full_name), ''), u.email::text);
end $$;

comment on function public.manager_prospect_goal() is
  'Meta de contatos da prospecção: progresso de cada pessoa no período corrente e o anterior. '
  'Vendedor vê só a própria linha, hub_admin vê todas. Exige prospects:read.';

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.manager_business_prospect_contact_add(uuid, text)',
    'public.manager_prospect_goal_config()',
    'public.manager_prospect_goal_set(text, int)',
    'public.manager_prospect_goal()'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
