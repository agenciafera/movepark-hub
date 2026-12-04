-- Resultado da campanha: data em que a conversão começa a aparecer (03/12/2026).
--
-- A tela mostrava "Sai em <data>" usando `janela_aberta_ate`, que é o fim da janela do envio MAIS
-- RECENTE. A conversão aparece antes: assim que a primeira pessoa passa da janela (o último envio
-- para ela + N dias). Na Pare Seguro a tela dizia 10/12 e a conversão sai em 09/12. Campo novo
-- `conversao_sai_em`; o resto da função é o da 20261211310000, sem mudança.
-- Spec: docs/specs/marketing-resultado-da-campanha.md § 7.

create or replace function public.marketing_campaign_results(
  p_campaign_id uuid,
  p_window_days integer default 7
) returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_janela int := greatest(1, least(coalesce(p_window_days, 7), 90));
  v_intervalo interval;
  v_nome text;
  v_empresas uuid[];
  v_cupons text[];
  v_engajamento jsonb;
  v_por_canal jsonb;
  v_resultado jsonb;
  v_ultimo_envio timestamptz;
  v_primeira_janela timestamptz;
begin
  perform public.marketing_require_manage();
  v_intervalo := make_interval(days => v_janela);

  select c.name,
         array(select distinct l.company_id from public.location l
               where l.id = any(coalesce(c.location_ids, '{}'::uuid[]))),
         array(select distinct upper(btrim(b ->> 'codigo'))
               from jsonb_array_elements(
                      case when jsonb_typeof(c.canvas -> 'nodes') = 'array' then c.canvas -> 'nodes' else '[]'::jsonb end) n
               cross join lateral jsonb_array_elements(
                      case when n ->> 'type' = 'email' and jsonb_typeof(n -> 'data' -> 'blocks') = 'array'
                           then n -> 'data' -> 'blocks' else '[]'::jsonb end) b
               where b ->> 'type' = 'cupom' and nullif(btrim(b ->> 'codigo'), '') is not null)
    into v_nome, v_empresas, v_cupons
  from public.marketing_campaign c
  where c.id = p_campaign_id and c.deleted_at is null;

  if v_nome is null then
    raise exception 'Campanha não encontrada.' using errcode = 'P0001';
  end if;

  -- Engajamento: o que aconteceu com cada mensagem desta campanha.
  with msgs as (
    select m.channel::text as canal, m.status::text as status, m.contact_id, m.delivered_at,
           m.provider_status,
           (m.opened_at is not null or m.read_at is not null or coalesce(lk.cliques, 0) > 0) as aberta,
           coalesce(lk.cliques, 0) as cliques
    from public.marketing_message m
    left join lateral (
      select sum(l.click_count)::int as cliques from public.marketing_link l where l.message_id = m.id
    ) lk on true
    where m.campaign_id = p_campaign_id
  ),
  por_canal as (
    select canal,
           jsonb_build_object(
             'alcancadas', count(distinct contact_id) filter (where status = 'sent'),
             'enviadas', count(*) filter (where status = 'sent'),
             'entregues', count(*) filter (where status = 'sent' and delivered_at is not null),
             'abertas', count(*) filter (where status = 'sent' and aberta),
             'clicaram', count(*) filter (where status = 'sent' and cliques > 0),
             'cliques', coalesce(sum(cliques) filter (where status = 'sent'), 0),
             'devolvidas', count(*) filter (where provider_status in ('bounced', 'complaint', 'failed')),
             'falharam', count(*) filter (where status = 'failed')) as obj
    from msgs
    group by canal
  )
  select
    jsonb_build_object(
      'alcancadas', (select count(distinct contact_id) from msgs where status = 'sent'),
      'enviadas', (select count(*) from msgs where status = 'sent'),
      'entregues', (select count(*) from msgs where status = 'sent' and delivered_at is not null),
      'abertas', (select count(*) from msgs where status = 'sent' and aberta),
      'clicaram', (select count(*) from msgs where status = 'sent' and cliques > 0),
      'cliques', (select coalesce(sum(cliques), 0) from msgs where status = 'sent'),
      'devolvidas', (select count(*) from msgs where provider_status in ('bounced', 'complaint', 'failed')),
      'falharam', (select count(*) from msgs where status = 'failed'),
      'puladas', (select count(*) from msgs where status = 'skipped'),
      'fora', (select count(*) from msgs where status = 'suppressed'),
      'pendentes', (select count(*) from public.marketing_enrollment e
                    where e.campaign_id = p_campaign_id and e.status in ('active', 'waiting'))),
    coalesce((select jsonb_object_agg(canal, obj) from por_canal), '{}'::jsonb)
    into v_engajamento, v_por_canal;

  select max(m.sent_at) into v_ultimo_envio
  from public.marketing_message m
  where m.campaign_id = p_campaign_id and m.status = 'sent';

  -- A conversão conta a pessoa quando o último envio PARA ELA passa da janela: a primeira a
  -- entrar na conta é a de menor "último envio", não o envio mais recente da campanha.
  select min(x.ultimo) into v_primeira_janela
  from (select max(m.sent_at) as ultimo
        from public.marketing_message m
        where m.campaign_id = p_campaign_id and m.status = 'sent'
        group by m.contact_id) x;

  -- Resultado: reserva paga da mesma empresa até N dias depois do toque, pelo último toque.
  with toques as (
    select m.id as message_id, m.campaign_id, m.contact_id, m.sent_at, mc.contact_key, mc.profile_id,
           lower(nullif(btrim(mc.marketing_email), '')) as email,
           public.marketing_phone_match_key(nullif(btrim(mc.marketing_phone), '')) as tel_key
    from public.marketing_message m
    join public.marketing_campaign c on c.id = m.campaign_id
    join public.marketing_contact mc on mc.id = m.contact_id
    where m.status = 'sent'
      and m.sent_at is not null
      and exists (select 1 from public.location l
                  where l.id = any(coalesce(c.location_ids, '{}'::uuid[]))
                    and l.company_id = any(v_empresas))
  ),
  compras as (
    select f.booking_id, f.contact_key, f.profile_id,
           lower(f.customer_email) as email,
           public.marketing_phone_match_key(f.customer_phone) as tel_key,
           coalesce(f.total_amount, 0) as valor,
           coalesce((select min(p.paid_at) from public.payment p
                     where p.booking_id = f.booking_id and p.kind = 'booking' and p.paid_at is not null),
                    f.created_at) as pago_em
    from public.marketing_booking_fact f
    where f.is_purchase
      and f.company_id = any(v_empresas)
      and f.created_at >= (select min(t.sent_at) from toques t) - v_intervalo
  ),
  ultimo as (
    select c.booking_id, c.valor, c.pago_em, t.message_id, t.campaign_id, t.contact_id, t.sent_at
    from compras c
    cross join lateral (
      select t.*
      from toques t
      where t.sent_at <= c.pago_em
        and t.sent_at > c.pago_em - v_intervalo
        and (t.contact_key = c.contact_key
             or (t.profile_id is not null and t.profile_id = c.profile_id)
             or (t.email is not null and t.email = c.email)
             or (t.tel_key is not null and t.tel_key = c.tel_key))
      order by t.sent_at desc
      limit 1
    ) t
    where c.pago_em is not null
  ),
  atribuidas as (
    select u.*,
           exists (
             select 1
             from public.marketing_message e
             join public.marketing_link l on l.message_id = e.id
             where e.campaign_id = p_campaign_id
               and e.contact_id = u.contact_id
               and l.first_clicked_at is not null
               and l.first_clicked_at <= u.pago_em
           ) as clicou,
           coalesce((
             select sum(bc.discount_applied)
             from public.booking_coupon bc
             join public.coupon cp on cp.id = bc.coupon_id
             where bc.booking_id = u.booking_id and upper(cp.code) = any(v_cupons)
           ), 0) as desconto,
           exists (
             select 1
             from public.booking_coupon bc
             join public.coupon cp on cp.id = bc.coupon_id
             where bc.booking_id = u.booking_id and upper(cp.code) = any(v_cupons)
           ) as usou_cupom
    from ultimo u
    where u.campaign_id = p_campaign_id
  ),
  alcancadas as (
    select m.contact_id, max(m.sent_at) as ultimo_envio
    from public.marketing_message m
    where m.campaign_id = p_campaign_id and m.status = 'sent'
    group by m.contact_id
  ),
  fechadas as (
    select a.contact_id,
           exists (select 1 from atribuidas x where x.contact_id = a.contact_id) as converteu
    from alcancadas a
    where a.ultimo_envio + v_intervalo <= now()
  ),
  custo as (
    select coalesce(sum(m.cost_brl), 0) as total
    from public.marketing_message m
    where m.campaign_id = p_campaign_id and m.status = 'sent'
  )
  select jsonb_build_object(
    'reservas_atribuidas', (select count(*) from atribuidas),
    'receita_atribuida', (select coalesce(sum(valor), 0) from atribuidas),
    'pessoas_com_janela_fechada', (select count(*) from fechadas),
    'pessoas_que_reservaram', (select count(*) from fechadas where converteu),
    'conversao', (select case when count(*) > 0
                              then round(count(*) filter (where converteu)::numeric / count(*), 4) end
                  from fechadas),
    'clicaram_e_reservaram', (select count(*) from atribuidas where clicou),
    'reservas_com_sinal', (select count(*) from atribuidas where clicou or usou_cupom),
    'receita_com_sinal', (select coalesce(sum(valor), 0) from atribuidas where clicou or usou_cupom),
    'custo_brl', (select round(total, 2) from custo),
    'desconto_cupom_brl', (select coalesce(sum(desconto), 0) from atribuidas),
    'saldo_brl', round(
      (select coalesce(sum(valor), 0) from atribuidas where clicou or usou_cupom)
      - (select total from custo)
      - (select coalesce(sum(desconto), 0) from atribuidas), 2))
    into v_resultado;

  return jsonb_build_object(
    'campanha', v_nome,
    'janela_dias', v_janela,
    'regra', format('Reserva paga da mesma empresa até %s dias depois da mensagem, contando só a última campanha que tocou a pessoa.', v_janela),
    'janela_aberta_ate', case when v_ultimo_envio + v_intervalo > now() then v_ultimo_envio + v_intervalo end,
    'conversao_sai_em', case when v_primeira_janela + v_intervalo > now() then v_primeira_janela + v_intervalo end,
    'engajamento', v_engajamento || jsonb_build_object('por_canal', v_por_canal),
    'resultado', v_resultado,
    'aviso', 'Atribuição por último toque, sem grupo de controle: a pessoa poderia ter reservado sem a mensagem. A abertura de e-mail é estimativa.'
  );
end;
$$;
revoke all on function public.marketing_campaign_results(uuid, integer) from public, anon;
grant execute on function public.marketing_campaign_results(uuid, integer) to authenticated, service_role;
