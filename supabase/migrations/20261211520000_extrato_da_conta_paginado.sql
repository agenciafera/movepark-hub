-- Extrato da conta do parceiro paginado no servidor (09/12/2026).
--
-- A tela de Repasses (Operator e Manager) baixava e desenhava TODOS os movimentos do mês. Em
-- dezembro de 2026 a Pare Seguro passou de 300 linhas num mês e a página virou uma rolagem sem
-- busca. Esta sobrecarga devolve uma página por vez, com busca e filtro por tipo.
--
-- Ela NÃO repete a conta do extrato: chama a `partner_account_statement` de três argumentos (que
-- segue sendo a única dona da regra e da checagem de permissão) e só recorta o resultado. Os
-- totais do mês (entrou, saiu) saem do mês inteiro, não da página nem do filtro.
--
-- `p_limit` e `p_offset` não têm default de propósito: com default, a chamada de três argumentos
-- casaria com as duas funções e o PostgREST recusaria por ambiguidade.

create or replace function public.partner_account_statement(
  p_company_id uuid,
  p_from timestamptz,
  p_to timestamptz,
  p_limit integer,
  p_offset integer,
  p_search text default null,
  p_kinds text[] default null
) returns jsonb
  language plpgsql stable security invoker set search_path = public, pg_temp as $$
declare
  v_full jsonb := public.partner_account_statement(p_company_id, p_from, p_to);
  v_limit int := least(greatest(coalesce(p_limit, 25), 1), 100);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
  v_busca text := nullif(lower(trim(coalesce(p_search, ''))), '');
  v_kinds text[] := case when coalesce(array_length(p_kinds, 1), 0) = 0 then null else p_kinds end;
  v_page jsonb; v_total bigint; v_month_total bigint; v_in bigint; v_out bigint; v_debt bigint;
begin
  with todos as (
    select e.j, e.ord
      from jsonb_array_elements(v_full -> 'movements') with ordinality as e(j, ord)
  ),
  filtrados as (
    select t.j, t.ord
      from todos t
     where (v_kinds is null or (t.j ->> 'kind') = any (v_kinds))
       and (v_busca is null
            or strpos(lower(coalesce(t.j ->> 'booking_code', '')), v_busca) > 0
            or strpos(lower(coalesce(t.j ->> 'note', '')), v_busca) > 0
            or strpos(lower(coalesce(t.j ->> 'commission_channel', '')), v_busca) > 0)
  )
  select
    (select coalesce(jsonb_agg(p.j order by p.ord), '[]'::jsonb)
       from (select f.j, f.ord from filtrados f order by f.ord limit v_limit offset v_offset) p),
    (select count(*) from filtrados),
    (select count(*) from todos),
    (select coalesce(sum(greatest((t.j ->> 'net_cents')::bigint, 0)), 0) from todos t),
    (select coalesce(sum(greatest(-(t.j ->> 'net_cents')::bigint, 0)), 0) from todos t),
    (select coalesce(sum((t.j ->> 'debt_delta_cents')::bigint), 0) from todos t)
    into v_page, v_total, v_month_total, v_in, v_out, v_debt;

  return (v_full - 'movements') || jsonb_build_object(
    'movements', v_page,
    'total', v_total,
    'month_total', v_month_total,
    'limit', v_limit,
    'offset', v_offset,
    'totals', jsonb_build_object('in_cents', v_in, 'out_cents', v_out, 'debt_delta', v_debt));
end $$;

revoke all on function public.partner_account_statement(uuid, timestamptz, timestamptz, integer, integer, text, text[]) from public, anon;
grant execute on function public.partner_account_statement(uuid, timestamptz, timestamptz, integer, integer, text, text[]) to authenticated, service_role;
