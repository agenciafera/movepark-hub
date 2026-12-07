-- pgTAP: cliente da conversa na caixa de Conversas (07/12/2026). Spec: docs/specs/chamado-de-atendimento.md.
-- Busca geral (telefone, e-mail, reserva, pedido do site, nome), vínculo da conversa e privilégios.

begin;
select plan(20);

do $$
declare v_company uuid; v_a uuid; v_b uuid; v_c uuid;
begin
  select id into v_company from public.company order by created_at limit 1;
  insert into public.wl_booking(company_id, wl_order_id, wl_order_number, status, customer_name, customer_email, customer_phone,
                                total_cents, paid_total_cents)
    values (v_company, -910001, '991207-0001', 'confirmed', 'Cliente Teste Inbox', 'Inbox.Teste@Exemplo.com', '+55 (11) 97777-0001',
            18000, 17000)
    returning id into v_a;
  -- O mesmo número de pedido em outra reserva (o número do site se repete entre empresas).
  insert into public.wl_booking(company_id, wl_order_id, wl_order_number, status, customer_name, customer_email, customer_phone)
    values (v_company, -910002, '991207-0002', 'confirmed', 'Outro Cliente', 'outro.inbox@exemplo.com', '11977770002'),
           (v_company, -910003, '991207-0002', 'confirmed', 'Terceiro Cliente', 'terceiro.inbox@exemplo.com', '11977770003');
  select id into v_b from public.wl_booking where wl_order_id = -910002;
  select id into v_c from public.wl_booking where wl_order_id = -910003;
  perform set_config('test.a', v_a::text, false);
  perform set_config('test.b', v_b::text, false);
  perform set_config('test.c', v_c::text, false);
end $$;

-- ── busca geral ─────────────────────────────────────────────────────────────
select ok(exists (select 1 from jsonb_array_elements(public.inbox_customer_search('inbox.teste@exemplo.com')) c
                   where lower(c ->> 'email') = 'inbox.teste@exemplo.com'),
  'acha pelo e-mail, sem diferenciar maiúscula');
select ok(exists (select 1 from jsonb_array_elements(public.inbox_customer_search('(11) 97777-0001')) c
                   where c ->> 'nome' = 'Cliente Teste Inbox'),
  'acha pelo telefone com máscara');
select ok(exists (select 1 from jsonb_array_elements(public.inbox_customer_search('5511977770001')) c
                   where c ->> 'nome' = 'Cliente Teste Inbox'),
  'acha pelo telefone com DDI');
select ok(exists (select 1 from jsonb_array_elements(public.inbox_customer_search('991207-0001')) c
                   where c ->> 'nome' = 'Cliente Teste Inbox'),
  'acha pelo número do pedido do site');
select ok(exists (select 1 from jsonb_array_elements(public.inbox_customer_search('Cliente Teste Inbox')) c
                   where lower(c ->> 'email') = 'inbox.teste@exemplo.com'),
  'acha pelo nome');
select is(public.inbox_customer_search('ab'), '[]'::jsonb, 'consulta curta não busca nada');

-- ── vínculo ─────────────────────────────────────────────────────────────────
select ok(public.inbox_thread_link_add('t-inbox', 'email', ' Inbox.Teste@Exemplo.com ', 'mia') is not null,
  'vincula o e-mail informado à Mia');
select is((select value from public.inbox_thread_link where thread_id = 't-inbox' and kind = 'email'),
  'inbox.teste@exemplo.com', 'o e-mail é gravado em minúsculas');
select ok(public.inbox_thread_link_add('t-inbox', 'email', 'inbox.teste@exemplo.com', 'auto') is not null,
  'a pista automática do mesmo e-mail não falha');
select is((select source from public.inbox_thread_link where thread_id = 't-inbox' and kind = 'email'),
  'mia', 'reabrir a conversa não troca a origem do vínculo');
select is(public.inbox_thread_link_add('t-inbox', 'email', 'sem-arroba', 'equipe'), null::uuid,
  'e-mail inválido não vincula');
select is(public.inbox_thread_link_add('t-inbox', 'reserva', '991207-0002', 'equipe'), null::uuid,
  'pedido do site repetido, sem telefone para desempatar, não vincula');
-- A função grava; a leitura vem numa consulta seguinte, que já enxerga a linha nova.
select set_config('test.k', coalesce(public.inbox_thread_link_add('t-inbox', 'reserva', '991207-0002', 'mia', null, '5511977770003')::text, ''), false);
select is((select value from public.inbox_thread_link where id::text = current_setting('test.k')),
  current_setting('test.c'), 'o telefone da conversa desempata, e a chave é o id da reserva do site');
select is(public.inbox_thread_link_add('t-inbox', 'reserva', 'MP-ZZZZZZ', 'equipe'), null::uuid,
  'reserva do Hub inexistente não vincula');

select is((select count(*)::int from jsonb_array_elements(public.inbox_thread_customer('t-inbox', null) -> 'reservas') r
            where r ->> 'id' in (current_setting('test.a'), current_setting('test.c'))),
  2, 'a conversa traz as reservas do e-mail e da reserva vinculada');

select is((select (r -> 'detalhes' ->> 'pago')::numeric
             from jsonb_array_elements(public.inbox_thread_customer('t-inbox', null) -> 'reservas') r
            where r ->> 'id' = current_setting('test.a')),
  170.00::numeric, 'a reserva traz o que foi pago, em reais');

-- ── desfazer ────────────────────────────────────────────────────────────────
select ok(public.inbox_thread_link_remove('t-inbox',
  (select id from public.inbox_thread_link where thread_id = 't-inbox' and kind = 'email')), 'desfaz o vínculo');
select ok(public.inbox_thread_link_add('t-inbox', 'email', 'inbox.teste@exemplo.com', 'auto') is null,
  'a pista automática não refaz um vínculo que a equipe desfez');
select set_config('test.k', coalesce(public.inbox_thread_link_add('t-inbox', 'email', 'inbox.teste@exemplo.com', 'equipe')::text, ''), false);
select is((select source from public.inbox_thread_link where id::text = current_setting('test.k')),
  'equipe', 'a equipe pode refazer o vínculo');

-- ── só a Edge chama ─────────────────────────────────────────────────────────
select ok(not has_function_privilege('authenticated', 'public.inbox_customer_search(text)', 'execute')
      and not has_function_privilege('anon', 'public.inbox_customer_search(text)', 'execute')
      and not has_function_privilege('authenticated', 'public.inbox_thread_link_add(text,text,text,text,uuid,text)', 'execute')
      and not has_function_privilege('authenticated', 'public.inbox_thread_customer(text,text)', 'execute')
      and not has_function_privilege('authenticated', 'public.inbox_thread_link_remove(text,uuid)', 'execute')
      and not has_function_privilege('authenticated', 'public.inbox_booking_rows(text[],text[],uuid[],uuid[],text,int)', 'execute')
      and not has_table_privilege('authenticated', 'public.inbox_thread_link', 'select')
      and not has_table_privilege('anon', 'public.inbox_thread_link', 'select'),
  'cliente logado e anônimo não buscam nem leem vínculo');

select * from finish();
rollback;
