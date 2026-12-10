-- pgTAP: robô de pesquisa de preço de concorrente (E0.17 · ADR-009 / ADR-010).
-- Migrations: 20261112090000_robo_de_pesquisa_de_preco.sql e
--             20261211610000_pesquisa_de_preco_automatica.sql
-- Spec: docs/specs/pesquisa-de-preco-concorrente.md
--
-- O que este arquivo protege, em ordem de importância:
--   1. gravar proposta NÃO publica. O preço da ficha só muda por uma das duas portas: alguém
--      aplica, ou o robô chama `price_research_auto_apply`, que confere de novo moeda, praça,
--      trecho de prova e ausência de motivo de revisão (desde 10/12/2026);
--   2. aplicar substitui os QUATRO valores, a data e a fonte de uma vez. Meia aplicação
--      deixaria diária de novembro e semanal de agosto sob um `researched_at` só, e a data
--      publicada passaria a mentir sobre metade da linha;
--   3. proposta sem valor, ou sem fonte e data, não é aplicável: do outro lado a constraint
--      da `prospect_location` recusaria, e o erro chegaria como 23514 sem explicação;
--   4. uma proposta aberta por lote, senão a passada seguinte cria a segunda;
--   5. cliente nenhum sem hub_admin lê ou decide;
--   6. toda publicação guarda o valor anterior, e desfazer devolve preço, data e fonte;
--   7. pendente velha expira, e a cobertura por praça é consultável.
--
-- Roda em transação com rollback.

begin;
select plan(37);

do $$
declare
  dest uuid := gen_random_uuid();
begin
  -- `code`, `type` e `city` são NOT NULL desde o baseline: destino de fixture sem eles
  -- morre em 23502 antes do primeiro assert.
  insert into public.destination (id, code, type, name, slug, city, state, latitude, longitude, is_published)
  values (dest, 'ZZ1', 'airport', 'Destino do robô', 'destino-robo-pgtap', 'Cidade', 'MG', -21.0, -31.0, true);

  insert into public.prospect_location
    (id, destination_id, name, slug, address, latitude, longitude, is_published)
  values
    ('22222222-2222-2222-2222-222222222222', dest, 'Lote do robô', 'lote-robo-pgtap',
     'Rua do robô, 1', -21.001, -31.001, true);

  -- Preço antigo, do jeito que a primeira carga entrou: à mão, com fonte e data.
  update public.prospect_location
     set researched_daily_brl = 30.00,
         researched_weekly_brl = 180.00,
         researched_biweekly_brl = 340.00,
         researched_at = current_date - 80,
         research_source = 'tabela de balcão, conferida à mão'
   where id = '22222222-2222-2222-2222-222222222222';
end $$;

-- ── 1 e 2. estrutura ────────────────────────────────────────────────────────────────
select has_table('public', 'prospect_price_research', 'a fila de propostas existe');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.prospect_price_research'::regclass),
  'a fila tem RLS ligada'
);

-- ── 3. o robô grava sem publicar ────────────────────────────────────────────────────
insert into public.prospect_price_research
  (id, prospect_location_id, status, source_url, fetched_at,
   daily_brl, weekly_brl, evidence, model)
values
  ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222',
   'pending', 'https://exemplo.com.br/precos', now(),
   34.90, 169.30, 'Diarias a partir de R$ 34,90', 'gemini-2.5-flash');

select is(
  (select researched_daily_brl from public.prospect_location
    where id = '22222222-2222-2222-2222-222222222222'),
  30.00::numeric,
  'proposta gravada NÃO muda o preço publicado: publicar é um passo à parte'
);

-- ── 4. uma proposta aberta por lote ─────────────────────────────────────────────────
select throws_ok(
  $$insert into public.prospect_price_research (prospect_location_id, status, source_url, fetched_at, daily_brl, evidence)
    values ('22222222-2222-2222-2222-222222222222', 'pending', 'https://exemplo.com.br/precos', now(), 39.90, 'x')$$,
  '23505',
  null,
  'duas propostas abertas para o mesmo lote seriam duas verdades esperando decisão'
);

-- ── 5 e 6. zero e falta de fonte ────────────────────────────────────────────────────
select throws_ok(
  $$insert into public.prospect_price_research (prospect_location_id, status, daily_brl, evidence)
    values ('22222222-2222-2222-2222-222222222222', 'applied', 0, 'x')$$,
  '23514',
  null,
  'zero num campo de preço é campo mal preenchido, não gratuidade'
);
select throws_ok(
  $$insert into public.prospect_price_research (prospect_location_id, status, daily_brl, evidence)
    values ('22222222-2222-2222-2222-222222222222', 'pending', 41.00, 'x')$$,
  '23514',
  null,
  'proposta pendente com preço exige fonte e instante do acesso'
);

-- ── 7 a 10. a decisão ───────────────────────────────────────────────────────────────
-- Como hub_admin (a RPC é definer e confere is_hub_admin()).
select lives_ok(
  $$select set_config('request.jwt.claims', json_build_object('sub', (select id::text from auth.users limit 1), 'role', 'authenticated')::text, true)$$,
  'assume um usuário para a RPC'
);

select throws_ok(
  $$select public.manager_price_research_decide('33333333-3333-3333-3333-333333333333', 'apply')$$,
  '42501',
  null,
  'sem hub_admin ninguém decide'
);

-- Vira hub_admin de verdade: a RPC lê o papel do profiles, não do JWT.
--
-- O usuário é criado aqui em vez de emprestado de `auth.users limit 1`: linha arbitrária, e se
-- ela não tiver profile o `update` não acha nada e o teste segue como anônimo, levando
-- "Sem permissão para a pesquisa de preço". `do update` porque o trigger `on_auth_user_created`
-- já pode ter criado o profile como customer.
do $$
declare u uuid := gen_random_uuid();
begin
  insert into auth.users(id, instance_id, aud, role, email, created_at, updated_at)
    values (u,'00000000-0000-0000-0000-000000000000','authenticated','authenticated',
            'pesquisa-admin@ex.com', now(), now());
  insert into public.profiles(id, role) values (u, 'hub_admin')
    on conflict (id) do update set role = 'hub_admin';
  perform set_config('request.jwt.claims',
    json_build_object('sub', u::text, 'role', 'authenticated')::text, true);
end $$;

select lives_ok(
  $$select public.manager_price_research_decide('33333333-3333-3333-3333-333333333333', 'apply')$$,
  'hub_admin aplica a proposta'
);

select results_eq(
  $$select researched_daily_brl, researched_weekly_brl, researched_biweekly_brl,
           researched_monthly_brl, research_source
      from public.prospect_location where id = '22222222-2222-2222-2222-222222222222'$$,
  $$values (34.90::numeric, 169.30::numeric, null::numeric, null::numeric,
            'https://exemplo.com.br/precos'::text)$$,
  'aplicar substitui os quatro valores e a fonte: a linha passa a descrever UMA leitura'
);

-- A data é a do acesso em Brasília (`fetched_at at time zone 'America/Sao_Paulo'`), e o esperado
-- tem que ser calculado no mesmo fuso: com `current_date` (UTC) o teste caía entre 21h e 0h de
-- Brasília, quando o dia já virou em UTC (o job db caiu em 26/09 por isso).
select is(
  (select researched_at from public.prospect_location
    where id = '22222222-2222-2222-2222-222222222222'),
  (now() at time zone 'America/Sao_Paulo')::date,
  'a data publicada é a do acesso à página, não a do dia em que alguém clicou'
);

-- ── 11 e 12. proposta já decidida ───────────────────────────────────────────────────
select throws_ok(
  $$select public.manager_price_research_decide('33333333-3333-3333-3333-333333333333', 'apply')$$,
  'P0001',
  null,
  'proposta já aplicada não é aplicada de novo'
);

insert into public.prospect_price_research
  (id, prospect_location_id, status, notes)
values
  ('44444444-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222222',
   'failed', 'O lugar não publica site no Google.');

select throws_ok(
  $$select public.manager_price_research_decide('44444444-4444-4444-4444-444444444444', 'apply')$$,
  'P0001',
  null,
  'tentativa sem número nenhum não vira preço publicado'
);

-- ── 13 e 14. os grants ──────────────────────────────────────────────────────────────
select ok(
  not has_function_privilege('anon', 'public.manager_price_research_pending()', 'EXECUTE'),
  'anon NÃO lê a fila: função nova nasce com anon=X por default privilege'
);
select ok(
  not has_function_privilege(
    'anon', 'public.manager_price_research_decide(uuid, text, text)', 'EXECUTE'),
  'anon NÃO decide'
);

-- ── 15 a 17. a aplicação guarda o que havia antes ───────────────────────────────────
select results_eq(
  $$select published_by, (previous->>'daily_brl')::numeric, previous->>'research_source'
      from public.prospect_price_research where id = '33333333-3333-3333-3333-333333333333'$$,
  $$values ('manual'::text, 30.00::numeric, 'tabela de balcão, conferida à mão'::text)$$,
  'a aplicação manual registra quem publicou e o valor anterior'
);
select throws_ok(
  $$insert into public.prospect_price_research (prospect_location_id, status, failure_kind, notes)
    values ('22222222-2222-2222-2222-222222222222', 'failed', 'motivo_inventado', 'x')$$,
  '23514',
  null,
  'failure_kind é lista fechada'
);
select ok(
  public.price_research_failure_is_permanent('no_site')
    and not public.price_research_failure_is_permanent('fetch_error'),
  'sem site é falha permanente; site fora do ar é temporária'
);

-- ── 18 a 23. publicação automática: a segunda porta ─────────────────────────────────
insert into public.prospect_price_research
  (id, prospect_location_id, status, source_url, source_type, fetched_at,
   daily_brl, currency, evidence, confidence)
values
  ('55555555-5555-5555-5555-555555555555', '22222222-2222-2222-2222-222222222222',
   'pending', 'https://exemplo.com.br/tarifas', 'own_site', now(),
   6.00, 'EUR', '6€ por dia', 0.95);

select throws_ok(
  $$select public.price_research_auto_apply('55555555-5555-5555-5555-555555555555')$$,
  'P0001',
  null,
  'preço em euro nunca é publicado como real'
);

update public.prospect_price_research
   set currency = 'BRL', daily_brl = 36.00, evidence = 'Diária R$ 36,00',
       review_reason = 'O valor de diária variou 75% contra o publicado.'
 where id = '55555555-5555-5555-5555-555555555555';
select throws_ok(
  $$select public.price_research_auto_apply('55555555-5555-5555-5555-555555555555')$$,
  'P0001',
  null,
  'proposta marcada para revisão não é publicada sozinha'
);

update public.prospect_price_research set review_reason = null, evidence = null
 where id = '55555555-5555-5555-5555-555555555555';
select throws_ok(
  $$select public.price_research_auto_apply('55555555-5555-5555-5555-555555555555')$$,
  'P0001',
  null,
  'sem trecho de prova não há publicação automática'
);

update public.prospect_price_research set evidence = 'Diária R$ 36,00'
 where id = '55555555-5555-5555-5555-555555555555';
select lives_ok(
  $$select public.price_research_auto_apply('55555555-5555-5555-5555-555555555555')$$,
  'proposta em reais, com prova e sem motivo de revisão é publicada'
);
select results_eq(
  $$select p.researched_daily_brl, p.research_source, p.research_source_type, r.published_by,
           (r.previous->>'daily_brl')::numeric
      from public.prospect_location p
      join public.prospect_price_research r on r.id = '55555555-5555-5555-5555-555555555555'
     where p.id = '22222222-2222-2222-2222-222222222222'$$,
  $$values (36.00::numeric, 'https://exemplo.com.br/tarifas'::text, 'own_site'::text,
            'auto'::text, 34.90::numeric)$$,
  'a publicação automática grava URL, origem, autor e o valor anterior'
);
select ok(
  not has_function_privilege('authenticated', 'public.price_research_auto_apply(uuid)', 'EXECUTE')
    and not has_function_privilege('anon', 'public.price_research_auto_apply(uuid)', 'EXECUTE'),
  'só o robô (service_role) chama a publicação automática'
);

-- ── 24 a 27. desfazer ───────────────────────────────────────────────────────────────
select throws_ok(
  $$select public.manager_price_research_revert('33333333-3333-3333-3333-333333333333')$$,
  'P0001',
  null,
  'só a aplicação mais recente da ficha pode ser desfeita'
);
select ok(
  (select pode_desfazer from public.manager_price_research_recent(30)
    where id = '55555555-5555-5555-5555-555555555555'),
  'a publicação recente aparece na lista, com desfazer disponível'
);
select lives_ok(
  $$select public.manager_price_research_revert('55555555-5555-5555-5555-555555555555')$$,
  'hub_admin desfaz a publicação automática'
);
select results_eq(
  $$select p.researched_daily_brl, p.researched_weekly_brl, p.research_source, r.status
      from public.prospect_location p
      join public.prospect_price_research r on r.id = '55555555-5555-5555-5555-555555555555'
     where p.id = '22222222-2222-2222-2222-222222222222'$$,
  $$values (34.90::numeric, 169.30::numeric, 'https://exemplo.com.br/precos'::text,
            'reverted'::text)$$,
  'desfazer devolve os valores e a fonte anteriores'
);

-- ── 28 a 30. pendente velha e cobertura ─────────────────────────────────────────────
insert into public.prospect_price_research
  (id, prospect_location_id, status, source_url, fetched_at, daily_brl, currency, evidence,
   review_reason, created_at)
values
  ('66666666-6666-6666-6666-666666666666', '22222222-2222-2222-2222-222222222222',
   'pending', 'https://exemplo.com.br/precos', now() - interval '40 days', 37.00, 'BRL',
   'Diária R$ 37,00', 'Confiança da leitura abaixo do mínimo.', now() - interval '40 days');
select lives_ok($$select public.price_research_housekeeping(30)$$, 'a faxina roda');
select is(
  (select status from public.prospect_price_research
    where id = '66666666-6666-6666-6666-666666666666'),
  'expired',
  'pendente com mais de 30 dias expira em vez de ficar na fila para sempre'
);
select results_eq(
  $$select fichas, com_preco, sem_preco from public.manager_price_research_coverage()
     where destination_code = 'ZZ1'$$,
  $$values (1, 1, 0)$$,
  'a cobertura por praça conta fichas com e sem preço'
);

-- ── 31 e 32. grants das funções novas ───────────────────────────────────────────────
select ok(
  not has_function_privilege('anon', 'public.manager_price_research_revert(uuid, text)', 'EXECUTE')
    and not has_function_privilege('anon', 'public.manager_price_research_recent(integer)', 'EXECUTE')
    and not has_function_privilege('anon', 'public.manager_price_research_coverage()', 'EXECUTE'),
  'anon NÃO desfaz, não lê as publicações nem a cobertura'
);
select ok(
  not has_function_privilege('anon', 'public.price_research_housekeeping(integer)', 'EXECUTE')
    and not has_function_privilege('authenticated', 'public.price_research_housekeeping(integer)', 'EXECUTE'),
  'a faxina é só do robô'
);

-- ── 34 a 37. o MCP do Manager (ADR-012) ─────────────────────────────────────────────
select is(
  (select count(*)::int from public.api_scope
    where scope in ('price-research:read', 'price-research:write') and is_platform_scope),
  2,
  'os dois escopos da pesquisa de preço são de plataforma'
);
select is(
  (select count(*)::int from public.company_role_scope
    where scope in ('price-research:read', 'price-research:write')),
  0,
  'e não entram em papel de empresa'
);
select lives_ok(
  $$select set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true)$$,
  'assume o service_role, que é quem o servidor MCP usa'
);
select lives_ok(
  $$select count(*) from public.manager_price_research_coverage()$$,
  'o servidor MCP lê a cobertura pela mesma RPC da tela'
);

select * from finish();
rollback;
