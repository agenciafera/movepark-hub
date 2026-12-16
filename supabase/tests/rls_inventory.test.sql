-- pgTAP: inventário de RLS do schema `public`. Ver database-schema.md e ADR-005.
--
-- Os outros arquivos `rls_*` provam comportamento tabela a tabela: quem lê o quê,
-- quem é recusado. Este aqui prova o contorno, e é o único que enxerga a tabela
-- criada amanhã: uma migration que esqueça o `enable row level security` deixa a
-- tabela aberta para qualquer portador da anon key, que é pública por design.
--
-- Ele nasce verde de propósito. O valor não está em achar algo hoje, está em falhar
-- no dia da migration, quando o custo de consertar ainda é um `alter table`.

begin;
select plan(4);

-- Piso de sanidade: sem ele, um schema vazio (banco meio migrado, baseline que não
-- aplicou) faria as asserções abaixo passarem sobre nada.
select cmp_ok(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'),
  '>=', 60,
  'o schema public tem pelo menos 60 tabelas (guarda contra teste vácuo)'
);

select is(
  (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  0,
  'toda tabela do schema public tem RLS ligada'
);

-- ── as fail-closed: RLS ligada e ZERO policies ───────────────────────────────
-- Zero policies não é esquecimento, é a postura mais fechada que existe: ninguém
-- passa, nem `authenticated`. Só `service_role` (que ignora RLS) alcança, ou seja,
-- só Edge Function. É o certo para segredo de login, hash de handoff, saldo e fila.
--
-- A lista é EXATA nos dois sentidos, e é essa a graça:
--   entrar sem estar aqui  → tabela nova sem policy, provavelmente esquecimento;
--   sair daqui             → alguém deu policy para o OTP, e isso é incidente.
select set_eq(
  $$ select c.relname::text
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
        and not exists (select 1 from pg_policy p where p.polrelid = c.oid) $$,
  array[
    'identifier_otp',        -- código de login: quem lê, entra como a vítima
    'checkout_handoff',      -- hash do handoff, mesmo risco
    'wallet_ledger',         -- saldo; escrita de fora cunharia moeda
    'payment_webhook_event', -- evento cru do gateway
    'partner_lead',          -- lead entra por Edge, nunca direto do formulário
    'knowledge_chunk',       -- base do RAG
    'knowledge_source_queue',-- fila de ingestão da base
    'otp_request_log',       -- freio de disparo de OTP; o identificador vai em SHA-256
    'partner_contract_version', -- texto e hash do contrato do parceiro; lido só por RPC (partner_contract_current)
    'identity_assertion',    -- prova de identidade do agente (OTP de terceiro); só Edge, pelas RPCs identity_assertion_*
    'otp_verify_log',        -- freio da VERIFICAÇÃO do código de login (14/10/2026)
    'blog_post_redirect',    -- mapa de slug antigo do blog; lido só pela RPC url_legacy_map
    'payment_charge_lock',   -- trava de cobrança por reserva (MP-07DAE9); só Edge de cobrança
    'operator_assist_session', -- sessão da Mia do operador (hash do token); só Edge, o front nunca lê
    'operator_knowledge_chunk', -- base da Mia do operador; leitura só pela RPC de busca, via Edge
    'marketing_assist_session', -- token mpm_ do assistente da Automação (26/11/2026); só a Edge marketing-assistant e o resolve do MCP
    'inbox_thread_link',     -- cliente ligado à conversa (07/12/2026); só as Edges mia-inbox e support-handoff
    'inbox_note',            -- nota interna da equipe na conversa (08/12/2026); só a Edge mia-inbox
    'inbox_thread_attendant', -- último atendente da conversa (16/12/2026); só as Edges mia-inbox e mcp
    'team_assist_session',   -- token mpt_ do copiloto da equipe (08/12/2026); só a Edge e o team_assist_resolve
    'team_assistant_message', -- conversa do copiloto da equipe; só Edge
    'team_assistant_action'  -- ação proposta pelo copiloto, confirmada na tela; só Edge
  ],
  'as tabelas fail-closed são exatamente estas vinte e duas'
);

-- ── nenhuma escrita passa com predicado trivial ──────────────────────────────
-- Uma policy de escrita com `using (true)` ou `with check (true)` tem a aparência de
-- proteção e o efeito de nenhuma. É o jeito mais comum de a RLS ficar frouxa sem que
-- ninguém perceba, porque a tabela continua listada como protegida.
select is(
  (select count(*)::int
     from pg_policy p
     join pg_class c on c.oid = p.polrelid
     join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and p.polcmd <> 'r'
      and (pg_get_expr(p.polqual, p.polrelid) = 'true'
           or pg_get_expr(p.polwithcheck, p.polrelid) = 'true'
           or (p.polqual is null and p.polwithcheck is null))),
  0,
  'nenhuma policy de escrita passa com predicado trivial'
);

select * from finish();
rollback;
