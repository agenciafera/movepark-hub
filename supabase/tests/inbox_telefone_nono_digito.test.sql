-- pgTAP: telefone com e sem o nono dígito é o mesmo cliente (08/12/2026).
-- Caso real: o WhatsApp mandou 553183468838 e a reserva do site estava com (31) 98346-8838.

begin;
select plan(9);

select is(public.inbox_phone10('553183468838'), '3183468838', 'WhatsApp sem o 9: DDD + 8 dígitos');
select is(public.inbox_phone10('(31) 98346-8838'), '3183468838', 'com o 9 e máscara: a mesma chave');
select is(public.inbox_phone10('+5531983468838'), '3183468838', 'com 55 e o 9: a mesma chave');
select is(public.inbox_phone10('3133468838'), '3133468838', 'fixo de 8 dígitos fica como está');
select isnt(public.inbox_phone10('11983468838'), public.inbox_phone10('31983468838'),
  'o mesmo número em outro DDD não casa');
select is(public.inbox_phone10('351912345678'), '1912345678', 'número de fora segue com os 10 últimos');

do $$
declare v_company uuid;
begin
  select id into v_company from public.company order by created_at limit 1;
  insert into public.wl_booking(company_id, wl_order_id, wl_order_number, status, customer_name, customer_email, customer_phone)
    values (v_company, -920001, '991208-0001', 'confirmed', 'Cliente Nono Digito', 'nono.digito@exemplo.com', '(31) 98346-0001');
end $$;

select ok(exists (
    select 1 from jsonb_array_elements(
      public.inbox_thread_customer('teste:whatsapp:553183460001', '553183460001') -> 'reservas') r
     where r ->> 'customer_name' = 'Cliente Nono Digito'),
  'a conversa do WhatsApp sem o 9 abre com a reserva gravada com o 9');

select ok(exists (select 1 from jsonb_array_elements(public.inbox_customer_search('31 8346-0001')) c
                   where c ->> 'nome' = 'Cliente Nono Digito'),
  'a busca sem o 9 acha o cadastro com o 9');

select ok(exists (select 1 from jsonb_array_elements(public.inbox_customer_search('(31) 98346-0001')) c
                   where c ->> 'nome' = 'Cliente Nono Digito'),
  'a busca com o 9 segue achando');

select * from finish();
rollback;
