-- pgTAP: lote mapeado nasce com `public_slug` e não publica sem ele.
-- Migration: 20261211640000_lote_mapeado_nasce_com_public_slug.sql
-- Spec: docs/specs/url-estacionamentos.md · docs/specs/lote-mapeado-vitrine.md
--
-- Regressão de 10/12/2026: a RPC do painel não grava `public_slug`, 8 lotes foram
-- publicados sem ele e o site ficou 10 builds sem publicar. Sem slug público a ficha não é
-- gerada (`fetchAllFichaPaths` filtra) e a vitrine linka o slug interno, que o
-- `check-internal-links` reprova. Cada caso aqui é um jeito de esse estado voltar.
--
-- Roda em transação com rollback.

begin;
select plan(9);

-- Geo no Atlântico Sul, como nos arquivos irmãos: nenhum destino do seed chega perto.
do $$
declare
  dest uuid := gen_random_uuid();
  cmp  uuid := gen_random_uuid();
begin
  insert into public.destination(id, code, name, slug, public_slug, type, city, state, country, latitude, longitude, is_published)
  values (dest,'TPS1','Aeroporto Slugopolis','aeroporto-internacional-de-slugopolis','aeroporto-slugopolis',
          'airport','Cidade','PE','BR',-50.0000,-30.0000,true);

  insert into public.company(id, name, slug) values (cmp,'Co Slug','co-slug-tps1');
  insert into public.location(company_id, name, slug, public_slug, latitude, longitude, destination_id)
  values (cmp,'Unidade Ocupa','tps1-unidade-ocupa','ocupado',-50.0005,-30.0005, dest);

  perform set_config('test.dest', dest::text, false);
end $$;

-- ── a derivação, pelos formatos de slug interno que o painel produz ──────────
insert into public.prospect_location(destination_id, name, slug, latitude, longitude)
values
  (current_setting('test.dest')::uuid, 'Marca Um',  'marca-um-aeroporto-slugopolis',                 -50.001, -30.0),
  (current_setting('test.dest')::uuid, 'Oficial',   'estacionamento-oficial-aeroporto-slugopolis-zeta', -50.002, -30.0),
  (current_setting('test.dest')::uuid, 'Marca Dois','marca-dois-slugopolis',                         -50.003, -30.0),
  (current_setting('test.dest')::uuid, 'Sem Cidade','marca-tres-centro',                             -50.004, -30.0);

select is(
  (select public_slug from public.prospect_location where slug = 'marca-um-aeroporto-slugopolis'),
  'marca-um',
  'insert sem public_slug deriva do slug interno, sem o destino no fim');
select is(
  (select public_slug from public.prospect_location where slug = 'estacionamento-oficial-aeroporto-slugopolis-zeta'),
  'estacionamento-oficial-zeta',
  'o destino sai também do meio do slug');
select is(
  (select public_slug from public.prospect_location where slug = 'marca-dois-slugopolis'),
  'marca-dois',
  'sai a cidade sozinha no fim ("marca-cidade")');
select is(
  (select public_slug from public.prospect_location where slug = 'marca-tres-centro'),
  'marca-tres-centro',
  'slug interno sem o destino vira o slug público como está');

-- ── o namespace é do destino, e é dividido com a unidade parceira ────────────
insert into public.prospect_location(destination_id, name, slug, latitude, longitude)
values
  (current_setting('test.dest')::uuid, 'Marca Um Bis', 'marca-um-slugopolis',          -50.005, -30.0),
  (current_setting('test.dest')::uuid, 'Ocupado',      'ocupado-aeroporto-slugopolis', -50.006, -30.0),
  (current_setting('test.dest')::uuid, 'Precos',       'precos-aeroporto-slugopolis',  -50.007, -30.0);

select is(
  (select public_slug from public.prospect_location where slug = 'marca-um-slugopolis'),
  'marca-um-2',
  'colisão com outro lote mapeado do destino ganha sufixo');
select is(
  (select public_slug from public.prospect_location where slug = 'ocupado-aeroporto-slugopolis'),
  'ocupado-2',
  'colisão com unidade parceira do destino ganha sufixo (as duas famílias dividem a URL)');
select is(
  (select public_slug from public.prospect_location where slug = 'precos-aeroporto-slugopolis'),
  'precos-aeroporto-slugopolis',
  'sobra reservada ("precos") cai no slug interno inteiro');

-- ── slug público gravado é contrato de URL ───────────────────────────────────
update public.prospect_location set slug = 'marca-um-renomeada-aeroporto-slugopolis'
 where slug = 'marca-um-aeroporto-slugopolis';
select is(
  (select public_slug from public.prospect_location where slug = 'marca-um-renomeada-aeroporto-slugopolis'),
  'marca-um',
  'editar o slug interno não muda o slug público já gravado');

-- ── a rede embaixo do trigger ────────────────────────────────────────────────
-- O trigger preenche antes de a constraint olhar, então para provar a constraint é
-- preciso tirá-lo do caminho. É exatamente o cenário para o qual ela existe.
alter table public.prospect_location disable trigger prospect_location_zz_fill_public_slug;
select throws_ok(
  format($f$insert into public.prospect_location(destination_id, name, slug, latitude, longitude, is_published, address)
            values (%L,'Sem Slug','sem-slug-publico',-50.008,-30.0, true, 'Av. Slug, 1')$f$,
         current_setting('test.dest')),
  '23514', null,
  'sem o trigger, publicar sem public_slug é recusado pela constraint');
alter table public.prospect_location enable trigger prospect_location_zz_fill_public_slug;

select * from finish();
rollback;
