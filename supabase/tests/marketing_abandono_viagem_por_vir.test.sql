-- pgTAP: abandono com viagem por vir (a regra do abandono do white-label).
-- Migration 20261211260000_marketing_abandono_viagem_por_vir. Spec: assistente-marketing-proativo.md § 3.
-- Roda no banco de produção sem deixar rastro:
--   node scripts/pgtap-vivo.mjs supabase/tests/marketing_abandono_viagem_por_vir.test.sql
--
-- O abandono nasce `pending` e vira `expired`, a única transição que o guarda de status aceita.

begin;
select plan(8);

create temp table av_ctx (loc uuid);
insert into av_ctx (loc)
  select l.id from public.location l where l.deleted_at is null order by l.created_at limit 1;

create temp table av_perfil (email text primary key, uid uuid);

do $$
declare
  v_email text;
  v_uid uuid;
begin
  foreach v_email in array array['av-vai@ex.com', 'av-foi@ex.com', 'av-aberto@ex.com'] loop
    v_uid := gen_random_uuid();
    insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at)
      values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
              v_email, now(), now());
    insert into public.profiles(id, role) values (v_uid, 'customer') on conflict (id) do nothing;
    insert into av_perfil values (v_email, v_uid);
  end loop;
end $$;

-- Colunas: código, e-mail, valor, criada, entrada, saída.
insert into public.booking (code, profile_id, location_id, customer_email, status, total_amount,
                            created_at, check_in_at, check_out_at, fare_tier, origin)
select v.code, p.uid, (select loc from av_ctx), v.email, 'pending'::public.booking_status, v.total,
       now() + v.criada, now() + v.entrada, now() + v.saida, 'basica'::public.fare_tier, 'hub_direct'
from (values
  -- Abandonou há 3 horas uma viagem que entra daqui a 2 dias e 5 horas.
  ('MP-AV-1', 'av-vai@ex.com', 180, interval '-3 hours', interval '2 days 5 hours', interval '6 days'),
  -- Abandonou há 10 horas uma viagem que entrou há 2 horas: já começou.
  ('MP-AV-2', 'av-foi@ex.com', 150, interval '-10 hours', interval '-2 hours', interval '3 days'),
  -- Ainda está no checkout (pendente), com entrada amanhã.
  ('MP-AV-3', 'av-aberto@ex.com', 120, interval '-5 minutes', interval '1 day', interval '3 days')
) as v(code, email, total, criada, entrada, saida)
join av_perfil p on p.email = v.email;

update public.booking set status = 'expired' where code in ('MP-AV-1', 'MP-AV-2');

create temp table av_doc as
  select d.contact_key, d.doc
  from public.marketing_contact_doc((select array[loc] from av_ctx)) d
  where d.contact_key like 'av-%';

select is((select (doc ->> 'abandoned_days_until_check_in')::int from av_doc where contact_key = 'av-vai@ex.com'),
          2, 'dias até a entrada do carrinho abandonado');
select is((select (doc ->> 'abandoned_days_until_check_in')::int from av_doc where contact_key = 'av-foi@ex.com'),
          -1, 'viagem que já começou dá negativo');
select is((select doc ->> 'abandoned_days_until_check_in' from av_doc where contact_key = 'av-aberto@ex.com'),
          null, 'checkout ainda aberto não é abandono');
select is((select (doc ->> 'abandoned')::boolean from av_doc where contact_key = 'av-aberto@ex.com'),
          true, 'abandoned é o checkout aberto agora');
select is((select (doc ->> 'abandoned')::boolean from av_doc where contact_key = 'av-vai@ex.com'),
          false, 'checkout vencido não conta como aberto');

-- A regra do white-label: abandonou há pouco e a viagem ainda não começou.
select ok(public.marketing_eval_definition(
            (select doc from av_doc where contact_key = 'av-vai@ex.com'),
            '{"match":"all","rules":[{"field":"abandoned_hours_ago","op":"lte","value":168},{"field":"abandoned_days_until_check_in","op":"gte","value":0}]}'::jsonb),
          'quem ainda vai viajar entra no abandono');
select ok(not public.marketing_eval_definition(
            (select doc from av_doc where contact_key = 'av-foi@ex.com'),
            '{"match":"all","rules":[{"field":"abandoned_hours_ago","op":"lte","value":168},{"field":"abandoned_days_until_check_in","op":"gte","value":0}]}'::jsonb),
          'quem já está viajando fica de fora');

select is((select f.kind from public.marketing_segment_fields() f where f.key = 'abandoned_days_until_check_in'),
          'number', 'o catálogo traz o campo novo');

select * from finish();
rollback;
