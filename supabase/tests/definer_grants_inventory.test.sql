-- pgTAP: inventário de grants das funções SECURITY DEFINER do schema `public`.
-- Ver ADR-005, public-api.md §12 e o irmão api_grants_inventory.test.sql.
--
-- O `api_grants_inventory` varre o recorte `api_*`, e o `anon_privileged_rpcs` lista
-- função por função. Sobrava o meio de campo: a função SECURITY DEFINER que não começa
-- com `api_` e que ninguém pensou em listar. Ela é a mais perigosa das três famílias,
-- porque definer roda com os direitos do dono, ou seja, ignora RLS. Se `anon` alcança
-- uma delas, alcança pela anon key, que vai embutida no bundle do front.
--
-- O risco que isto fecha é o default do Postgres somado ao do Supabase: função nova no
-- schema `public` nasce com EXECUTE para `anon` e `authenticated`, e um `grant ... to
-- authenticated` no fim da migration NÃO desfaz isso. Esquecer o `revoke` é silencioso.
-- Foi assim que as quatro RPCs do motor de crescimento ficaram abertas no repo enquanto
-- produção estava fechada (corrigido em 20260923000000).
--
-- A lista abaixo foi medida contra o banco vivo em leitura antes de virar arquivo.

begin;
select plan(3);

-- Piso de sanidade: sem ele, um schema meio migrado faria as asserções passarem sobre
-- um conjunto vazio, e o arquivo viraria decoração.
select cmp_ok(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef),
  '>=', 150,
  'o schema public tem pelo menos 150 funções SECURITY DEFINER (guarda contra teste vácuo)'
);

-- ── as definer que anon PODE chamar ──────────────────────────────────────────
-- A lista é EXATA nos dois sentidos, e é essa a graça:
--   entrar sem estar aqui  → `revoke` esquecido numa migration, que é o caso comum;
--   sair daqui             → alguém fechou um helper de RLS ou do catálogo público, e
--                            a vitrine anônima quebra com "permission denied for function".
--
-- O que legitima cada uma, e são três categorias: helper chamado DENTRO de policy RLS
-- (is_hub_admin, current_company_ids, member_has_scope, current_user_role,
-- current_owner_company_ids); leitura de catálogo/preço que a vitrine anônima faz antes de
-- qualquer login; e consulta feita pela BORDA, porque o Cloudflare Worker também fala com o
-- banco pela anon key, antes de a página existir.
select set_eq(
  $$ select p.proname::text
       from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosecdef
        and has_function_privilege('anon', p.oid, 'execute') $$,
  array[
    -- helpers usados dentro de policies RLS (fechar quebra o SELECT anônimo)
    'is_hub_admin',
    -- 16/09/2026: a policy de leitura de `location` chama `is_tester()` para abrir rascunho
    -- a testador. Roda como o chamador, então anon precisa executar; sem sessão devolve falso.
    'is_tester',
    'current_company_ids',
    'current_owner_company_ids',
    'current_user_role',
    'member_has_scope',
    -- catálogo e disponibilidade da vitrine pública
    'availability_batch',
    'check_availability',
    'get_pricing_data',
    'get_unit_fares',
    'home_featured_offers',     -- vitrine curada da home, lida pelo visitante deslogado
    'locations_high_demand_today',
    'simulate_price',
    -- cupom e desconto avaliados antes do login, no checkout.
    -- 18/09/2026: `coupon_evaluate` SAIU daqui de propósito (20260918160600). Ela voltou a ser
    -- ajudante interno porque `p_profile_id` vem do chamador: um anônimo passava o id de outra
    -- pessoa e lia do erro (not_first_purchase, not_second_purchase, not_winback) quantas reservas
    -- pagas ela tem, além de poder varrer código que agora vale dinheiro da Movepark. Nada quebra:
    -- quem a chama (validate_coupon, validate_coupon_public, customer_coupon_wallet,
    -- apply_coupon_to_booking, _create_booking_core) é tudo SECURITY DEFINER e roda como dono.
    -- Se ela reaparecer nesta lista, alguém reabriu o vazamento.
    'discount_evaluate',
    'validate_coupon',
    'validate_coupon_public',
    -- E3.3: vitrine de campanhas em /descontos, feita para quem ainda não tem conta, então anon
    -- precisa executar. Definer porque a RLS de `coupon` não abre leitura anônima. Não recebe
    -- parâmetro (nada a varrer) e só devolve campanha de plataforma (`company_id is null`, com o
    -- CHECK coupon_advertised_is_platform por trás) marcada `is_advertised`, ativa e no prazo.
    -- Os campos são os do cartaz: código, título, condições e audiência. Nunca devolve id, empresa,
    -- quem banca o desconto nem contagem de uso. Ver coupon-wallet.md.
    'public_coupon_offers',
    -- restante da superfície pública
    'external_checkout_url',    -- URL de saída do white-label, nada sensível
    'get_booking_hold_max_minutes',
    'get_current_legal_document',
    'match_knowledge',          -- busca semântica da base de conhecimento
    -- E0.16: o clique de saída é gravado por quem não está logado, que é o caso normal
    -- na vitrine. A tabela não tem policy de escrita: só esta função grava, e ela só
    -- aceita vaga ATIVA de unidade EXTERNA. Ver clique-saida-externa.md.
    'log_external_exit',
    -- E0.17-i: quem consulta é o Cloudflare Worker, com a anon key, para descobrir se a URL
    -- pedida é de uma ficha mapeada que virou parceiro e para onde ela deve redirecionar.
    -- Ela é definer justamente porque a RLS de prospect_location esconde ficha convertida de
    -- quem tem essa chave, e sem a função a URL cairia no fallback de SPA: 200 com o shell
    -- vazio, um soft 404 na página que tinha ranking. O que ela revela é só a URL pública da
    -- unidade que nasceu dali, nada que a página do parceiro já não mostre. Nunca devolve
    -- telefone, place_id nem o estado da campanha B2B. Ver lote-mapeado-vitrine.md.
    'prospect_redirect_target',
    -- Mesma categoria de borda: o Cloudflare Worker consulta pela anon key, em src/worker.ts, para
    -- resolver a URL legada do WordPress antes de a página existir. Definer porque a RLS não cobre
    -- o mapa de redirecionamento, e o que ela devolve é só o destino público da URL pedida.
    'url_legacy_map',
    -- 07/12/2026 (20261211310000): clique e abertura de campanha. O link curto e o pixel abrem
    -- sem login, e quem chama é o Cloudflare Worker pela anon key (src/worker.ts). Recebem só o
    -- código de 10 caracteres, recusam formato estranho antes de consultar e devolvem só a URL
    -- gravada (ou um booleano): não há redirecionamento para URL vinda da requisição. A tabela
    -- marketing_link não abre escrita a ninguém além delas.
    'marketing_link_click',
    'marketing_message_open',
    -- 09/12/2026 (20261211530000): fonte do preço pesquisado no /precos.json. Quem chama é o
    -- gerador do build, pela anon key (scripts/generate-geo-artifacts.mjs). Definer porque a
    -- coluna `research_source` segue fora do grant de anon; a função não recebe parâmetro e só
    -- devolve a fonte das fichas que a vitrine já mostra com preço válido (destino e ficha
    -- publicados, não convertida, pesquisa dentro dos 90 dias). Ver indice-precos.md.
    'prospect_researched_sources',
    -- 16/12/2026 (20261216140000): a ficha da unidade pergunta, no navegador do visitante
    -- deslogado, se quem chegou por esta origem (UTM ou site de onde veio) fica sem cabeçalho e
    -- rodapé. Definer porque `commission_rule` segue fechada para anon (nem SELECT tem). Devolve
    -- só o booleano: nunca a comissão, o nome da regra nem os UTMs cadastrados. Ver
    -- comissao-por-origem.md.
    'ficha_esconde_navegacao'
  ],
  'as SECURITY DEFINER alcançáveis por anon são exatamente estas 28'
);

-- ── nenhuma rotina de cron é chamável pela anon key ──────────────────────────
-- Elas mutam estado (expiram reserva, completam booking, podam log) e quem as dispara
-- é o pg_cron ou uma Edge com service_role. Chamada anônima seria mutação sem dono.
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'cron\_%'
      and has_function_privilege('anon', p.oid, 'execute')),
  0,
  'nenhuma função cron_* é executável por anon'
);

select * from finish();
rollback;
