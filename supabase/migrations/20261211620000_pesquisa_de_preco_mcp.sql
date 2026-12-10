-- Pesquisa de preço no MCP do Manager (ADR-012 · 10/12/2026).
--
-- A tela /manager/pesquisa-de-preco ganhou ferramentas de IA: fila de revisão, publicações
-- recentes, cobertura por praça, decidir e desfazer. As tools chamam as MESMAS RPCs da tela,
-- e para isso duas coisas mudam aqui:
--
--   1. dois escopos de plataforma, que nenhuma chave tem por padrão;
--   2. as cinco RPCs `manager_price_research_*` passam a aceitar o `service_role`, que é quem
--      o servidor MCP usa depois de conferir a chave e o escopo. Para `authenticated` nada
--      muda: segue exigindo hub_admin.
--
-- Spec: docs/specs/pesquisa-de-preco-concorrente.md e docs/specs/mcp.md.

insert into public.api_scope (scope, module, description, assignable_to_api_key, is_platform_scope) values
  ('price-research:read', 'price-research',
   'Ler a pesquisa de preço de lote mapeado (fila de revisão, publicações e cobertura por praça) pelo MCP interno da Movepark.',
   true, true),
  ('price-research:write', 'price-research',
   'Aplicar, recusar e desfazer preço pesquisado de lote mapeado pelo MCP interno da Movepark.',
   true, true)
on conflict (scope) do update set
  module = excluded.module,
  description = excluded.description,
  assignable_to_api_key = excluded.assignable_to_api_key,
  is_platform_scope = excluded.is_platform_scope;

-- A troca é só da linha de permissão. Reescrever os cinco corpos aqui duplicaria 300 linhas
-- da 20261211610000 e abriria espaço para os dois arquivos divergirem. O bloco falha alto se
-- a linha esperada não estiver lá, e não faz nada na segunda vez.
do $$
declare
  f regprocedure;
  def text;
  antiga constant text := 'if not public.is_hub_admin() then';
  nova constant text :=
    'if not (public.is_hub_admin() or coalesce(auth.role(), '''') = ''service_role'') then';
begin
  foreach f in array array[
    'public.manager_price_research_pending()'::regprocedure,
    'public.manager_price_research_recent(integer)'::regprocedure,
    'public.manager_price_research_coverage()'::regprocedure,
    'public.manager_price_research_decide(uuid, text, text)'::regprocedure,
    'public.manager_price_research_revert(uuid, text)'::regprocedure
  ] loop
    def := pg_get_functiondef(f);
    if position(nova in def) > 0 then
      continue;
    end if;
    if position(antiga in def) = 0 then
      raise exception 'A função % não tem a linha de permissão esperada.', f;
    end if;
    execute replace(def, antiga, nova);
  end loop;
end $$;

-- `create or replace` preserva os grants, mas a regra do projeto é não depender disso.
revoke all on function public.manager_price_research_pending() from public, anon;
revoke all on function public.manager_price_research_recent(integer) from public, anon;
revoke all on function public.manager_price_research_coverage() from public, anon;
revoke all on function public.manager_price_research_decide(uuid, text, text) from public, anon;
revoke all on function public.manager_price_research_revert(uuid, text) from public, anon;
