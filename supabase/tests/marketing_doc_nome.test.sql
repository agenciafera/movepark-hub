-- pgTAP: o documento do contato traz o nome, e toda marcação de e-mail tem o campo de onde sai.
-- Migration 20261210240000_marketing_doc_volta_o_nome. O `display_name` sumiu do doc em 29/10/2026
-- (a reescrita do RFM) e o {{nome}} saiu vazio em todo e-mail ("Oi ,") até 02/12/2026.
--   node scripts/pgtap-vivo.mjs supabase/tests/marketing_doc_nome.test.sql

begin;
select plan(2);

do $$
declare
  v_uid uuid := gen_random_uuid();
  v_loc uuid := (select id from public.location where deleted_at is null order by created_at limit 1);
begin
  insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at)
    values (v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
            'nome-doc@ex.com', now(), now());
  insert into public.profiles(id, role) values (v_uid, 'customer') on conflict (id) do nothing;
  insert into public.booking (code, profile_id, location_id, status, total_amount, customer_email,
                              customer_name, created_at, check_in_at, check_out_at)
    values ('MP-NOME-1', v_uid, v_loc, 'completed', 120, 'nome-doc@ex.com', 'Fulana de Tal',
            now() - interval '10 days', now() - interval '9 days', now() - interval '7 days');
end $$;

select is((select d.doc ->> 'display_name' from public.marketing_contact_doc(null) d
           where d.contact_key = 'nome-doc@ex.com'),
          'Fulana de Tal', 'o doc traz o nome do contato, de onde sai o {{nome}}');

-- As marcações do e-mail (renderMergeTags, engine.ts) leem estes campos do doc.
select ok((select d.doc ?& array['display_name', 'bookings_count', 'avg_ticket', 'total_spent',
                                 'days_since_last', 'vehicle_model']
           from public.marketing_contact_doc(null) d where d.contact_key = 'nome-doc@ex.com'),
          'todo campo que alguma marcação de e-mail usa existe no doc');

select * from finish();
rollback;
