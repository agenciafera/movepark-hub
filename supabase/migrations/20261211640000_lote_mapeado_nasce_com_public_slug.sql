-- Lote mapeado nasce com `public_slug`, e não publica sem ele.
--
-- O que quebrou: de 10/12/2026 20h06 a 11/12 todos os builds do site falharam (10 seguidos),
-- e nada publicava. O `check-internal-links` reprovava porque a página de destino linkava
-- `/estacionamentos/<destino>/<slug interno>` para fichas que o build não gera.
--
-- A causa: `public_slug` chegou em 02/11 (20261102090000) preenchido por backfill editorial,
-- e a RPC do painel (`manager_prospect_location_save`, de 17/10) nunca aprendeu a gravá-lo.
-- Todo lote criado pelo painel desde então nasce com `public_slug` nulo. Enquanto os lotes
-- novos entravam por migration, ninguém viu. Em 10/12 entraram 21 pelo painel, 8 foram
-- publicados, e aí:
--
--   * `fetchAllFichaPaths` (src/routes.tsx) filtra `public_slug is not null`: a ficha não
--     é gerada;
--   * a vitrine monta o link com `p.public_path ?? caminhoFicha(destino, p.public_slug ?? p.slug)`:
--     sem `public_slug` o link sai com o slug interno, apontando para página que não existe.
--
-- O conserto mora no banco, onde o estado impossível deixa de existir, e não em mais um
-- fallback no front:
--
--   1. trigger que deriva o `public_slug` do slug interno quando ele chega nulo;
--   2. constraint: publicar exige `public_slug` (irmã da `publish_needs_address`);
--   3. backfill dos 25 lotes vivos que estavam sem.
--
-- `public_name` fica de fora de propósito: é texto editorial ("{marca} - Estacionamento
-- {destino}"), a tela cai em `name` quando ele é nulo e nenhuma regra automática acerta a
-- marca. Slug errado quebra o build; nome sem lapidar não.
--
-- Spec: docs/specs/url-estacionamentos.md · docs/specs/lote-mapeado-vitrine.md

-- ---------------------------------------------------------------------------------------
-- 1. A regra de derivação
-- ---------------------------------------------------------------------------------------
-- O slug interno repete o destino ("mobiciti-aeroporto-guarulhos", "multipark-viracopos"),
-- e a URL pública já traz o destino no segmento anterior. Tirar o destino dá o mesmo
-- resultado que o backfill editorial deu à mão: "mobiciti", "multipark", "yellow-parking".
-- Quando o que sobra é vazio ou segmento reservado, vale o slug interno inteiro.
--
-- Unicidade: as duas famílias dividem o namespace por destino (unidade e lote mapeado na
-- mesma URL), então a colisão é checada nas duas tabelas e resolvida com sufixo numérico.
create or replace function public.prospect_default_public_slug(
  p_slug text,
  p_destination_id uuid,
  p_self uuid default null
)
returns text
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_cidade text;
  v_base text;
  v_candidato text;
  n int := 1;
begin
  select regexp_replace(coalesce(d.public_slug, ''), '^(aeroporto|rodoviaria)-', '')
    into v_cidade
  from public.destination d
  where d.id = p_destination_id;

  v_base := coalesce(p_slug, '');
  if coalesce(v_cidade, '') <> '' then
    -- "-aeroporto-<cidade>" em qualquer posição, com as variantes que o slug interno traz.
    v_base := regexp_replace(
      v_base,
      '-(aeroporto|rodoviaria)(-internacional)?(-de|-do|-da)?-' || v_cidade || '(?=-|$)',
      '', 'g');
    -- "<marca>-<cidade>" no fim ("multipark-viracopos").
    v_base := regexp_replace(v_base, '-' || v_cidade || '$', '');
  end if;
  v_base := btrim(v_base, '-');

  if v_base = '' or public.public_slug_reservado(v_base) then
    v_base := coalesce(p_slug, '');
  end if;
  if v_base = '' then
    return null;
  end if;

  v_candidato := v_base;
  while public.public_slug_reservado(v_candidato)
     or exists (
       select 1 from public.prospect_location p
       where p.destination_id = p_destination_id
         and p.public_slug = v_candidato
         and p.converted_at is null
         and (p_self is null or p.id <> p_self))
     or exists (
       select 1 from public.location l
       where l.destination_id = p_destination_id
         and l.public_slug = v_candidato
         and l.deleted_at is null)
  loop
    n := n + 1;
    v_candidato := v_base || '-' || n;
  end loop;

  return v_candidato;
end $function$;

comment on function public.prospect_default_public_slug(text, uuid, uuid) is
  'Deriva o public_slug do lote mapeado a partir do slug interno, sem o destino, único por destino nas duas famílias. Usado quando o lote chega sem public_slug.';

revoke all on function public.prospect_default_public_slug(text, uuid, uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------
-- 2. O trigger
-- ---------------------------------------------------------------------------------------
-- O nome começa com `prospect_location_zz` porque trigger BEFORE roda em ordem alfabética
-- e este precisa vir DEPOIS do `prospect_location_set_destination_trg`: no insert pelo
-- painel o destino pode chegar nulo e ser resolvido por proximidade, e sem destino não há
-- o que tirar do slug nem namespace para checar. Ele roda depois do
-- `prospect_guard_public_slug` também, e por isso a função acima refaz as duas checagens
-- que o guarda faria (segmento reservado e colisão com unidade).
--
-- Só preenche o que está nulo. Slug público já gravado é contrato de URL e não acompanha
-- edição do slug interno. Ficha convertida fica como está: ela é somente leitura e
-- empresta o slug para a unidade que nasceu dela.
create or replace function public.prospect_location_fill_public_slug()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  if new.public_slug is null
     and new.converted_at is null
     and new.destination_id is not null then
    new.public_slug := public.prospect_default_public_slug(new.slug, new.destination_id, new.id);
  end if;
  return new;
end $function$;

revoke all on function public.prospect_location_fill_public_slug() from public, anon, authenticated;

drop trigger if exists prospect_location_zz_fill_public_slug on public.prospect_location;
create trigger prospect_location_zz_fill_public_slug
  before insert or update on public.prospect_location
  for each row execute function public.prospect_location_fill_public_slug();

-- ---------------------------------------------------------------------------------------
-- 3. Backfill
-- ---------------------------------------------------------------------------------------
-- Um por vez, de propósito: a unicidade é checada contra o que já está gravado, e um
-- UPDATE em lote daria o mesmo slug a dois lotes do mesmo destino. O UPDATE dispara o
-- trigger acima, que é quem preenche.
do $$
declare
  r record;
begin
  for r in
    select id from public.prospect_location
    where public_slug is null and converted_at is null
    order by created_at, id
  loop
    update public.prospect_location set public_slug = null where id = r.id;
  end loop;
end $$;

-- ---------------------------------------------------------------------------------------
-- 4. Publicar exige public_slug
-- ---------------------------------------------------------------------------------------
-- Com o trigger, esta constraint não deveria disparar nunca. Ela existe para o dia em que
-- alguém desligar ou contornar o trigger: o erro aparece na escrita, com nome, e não doze
-- horas depois num build vermelho que ninguém liga ao lote.
alter table public.prospect_location
  drop constraint if exists prospect_location_publish_needs_public_slug;
alter table public.prospect_location
  add constraint prospect_location_publish_needs_public_slug
  check (not is_published or converted_at is not null or public_slug is not null);
