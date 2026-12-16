-- pgTAP: a ficha sai sem cabeçalho e rodapé só para quem chega pela origem do parceiro (16/12/2026).
-- Spec: docs/specs/comissao-por-origem.md, seção "Ficha sem navegação para a origem do parceiro".
--
-- O que este arquivo tranca: `ficha_esconde_navegacao` diz sim só quando a chegada (UTM ou site
-- de origem) casa uma regra ATIVA, VIGENTE e com a chave ligada, da empresa da unidade. Visitante
-- vindo do Google, da busca do Hub ou de outro parceiro recebe não. O anon consegue perguntar, e a
-- tabela segue fechada para ele. Transação com rollback.

begin;
select plan(19);

select has_column('public', 'commission_rule', 'hides_site_navigation', 'a regra guarda a chave');
select col_default_is('public', 'commission_rule', 'hides_site_navigation', 'false', 'nasce desligada');

-- ── fixture ─────────────────────────────────────────────────────────────────
do $$
declare
  a  uuid := gen_random_uuid();
  b  uuid := gen_random_uuid();
  la uuid := gen_random_uuid();
  lb uuid := gen_random_uuid();
begin
  insert into public.company(id, name, slug, take_rate_bps) values (a, 'Nav A', 'nav-a', 2000), (b, 'Nav B', 'nav-b', 2000);
  insert into public.location(id, company_id, name, slug) values (la, a, 'Nav Loc A', 'nav-loc-a'), (lb, b, 'Nav Loc B', 'nav-loc-b');
  insert into public.commission_rule(id, company_id, name, utm_sources, referrer_domains, take_rate_bps,
                                     gateway_fee_payer, chargeback_bearer, hides_site_navigation)
    values ('00000000-0000-0000-0000-0000000e0001', a, 'Site da Nav A', array['nav-a-site'], array['nav-a-site.com.br'],
            1200, 'partner', 'partner', true),
           -- Regra de B casa a mesma origem de propósito, mas sem a chave: só ganha a comissão.
           ('00000000-0000-0000-0000-0000000e0002', b, 'Site da Nav B', array['nav-b-site'], array['nav-b-site.com.br'],
            1200, 'partner', 'partner', false);
  perform set_config('test.la', la::text, false);
  perform set_config('test.lb', lb::text, false);
end $$;

-- ── quem chega pela origem do parceiro ──────────────────────────────────────
select ok(public.ficha_esconde_navegacao(current_setting('test.la')::uuid, 'nav-a-site', null),
  'o link com o UTM do parceiro esconde a navegação');
select ok(public.ficha_esconde_navegacao(current_setting('test.la')::uuid, ' NAV-A-Site ', null),
  'o UTM vale com maiúscula e espaço, como na comissão');
select ok(public.ficha_esconde_navegacao(current_setting('test.la')::uuid, null, 'https://www.nav-a-site.com.br/reservar'),
  'vir do site do parceiro, sem UTM, também esconde');
select ok(public.ficha_esconde_navegacao(current_setting('test.la')::uuid, null, 'https://reservas.nav-a-site.com.br/'),
  'subdomínio do site do parceiro também esconde');
select ok(public.ficha_esconde_navegacao(current_setting('test.la')::uuid, 'nav-a-site.com.br', null),
  'o UTM que é o domínio do parceiro esconde mesmo sem Referer (o site da Pare Seguro manda assim)');
select ok(not public.ficha_esconde_navegacao(current_setting('test.la')::uuid, 'golpe-nav-a-site.com.br', null),
  'UTM com outro domínio não esconde');

-- ── quem chega pela Movepark ────────────────────────────────────────────────
select ok(not public.ficha_esconde_navegacao(current_setting('test.la')::uuid, null, null),
  'sem origem (busca do Hub, endereço digitado) mostra a navegação');
select ok(not public.ficha_esconde_navegacao(current_setting('test.la')::uuid, 'google', 'https://www.google.com/'),
  'vir do Google mostra a navegação');
select ok(not public.ficha_esconde_navegacao(current_setting('test.la')::uuid, null, 'https://nav-a-site.com.br.golpe.com/'),
  'domínio que só começa igual não esconde');
select ok(not public.ficha_esconde_navegacao(current_setting('test.lb')::uuid, 'nav-a-site', 'https://nav-a-site.com.br/'),
  'a origem do parceiro A não esconde a navegação da ficha do parceiro B');
select ok(not public.ficha_esconde_navegacao(current_setting('test.lb')::uuid, 'nav-b-site', null),
  'regra sem a chave ligada não esconde nada');

-- ── regra desligada, vencida ou apagada ─────────────────────────────────────
update public.commission_rule set is_active = false where id = '00000000-0000-0000-0000-0000000e0001';
select ok(not public.ficha_esconde_navegacao(current_setting('test.la')::uuid, 'nav-a-site', null),
  'regra inativa não esconde');
update public.commission_rule set is_active = true, valid_until = now() - interval '1 day' where id = '00000000-0000-0000-0000-0000000e0001';
select ok(not public.ficha_esconde_navegacao(current_setting('test.la')::uuid, 'nav-a-site', null),
  'regra vencida não esconde');
update public.commission_rule set valid_until = null, deleted_at = now() where id = '00000000-0000-0000-0000-0000000e0001';
select ok(not public.ficha_esconde_navegacao(current_setting('test.la')::uuid, 'nav-a-site', null),
  'regra apagada não esconde');

-- ── cadastro ────────────────────────────────────────────────────────────────
select throws_ok($$insert into public.commission_rule(company_id, name, utm_sources, take_rate_bps, gateway_fee_payer, chargeback_bearer, hides_site_navigation)
  values (null, 'Global escondendo', array['nav-global'], 800, 'movepark', 'each', true)$$, '23514', null,
  'regra global não pode esconder a navegação');

-- ── quem pode perguntar ─────────────────────────────────────────────────────
update public.commission_rule set deleted_at = null where id = '00000000-0000-0000-0000-0000000e0001';
set local role anon;
select ok(public.ficha_esconde_navegacao(current_setting('test.la')::uuid, 'nav-a-site', null),
  'o visitante anônimo consegue perguntar');
select throws_ok($$select count(*) from public.commission_rule$$, '42501', null,
  'e continua sem ler a tabela de regras');
reset role;

select * from finish();
rollback;
