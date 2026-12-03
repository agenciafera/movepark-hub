-- A sincronização de contatos aceita o MCP de marketing (03/12/2026).
-- Spec: docs/specs/marketing-mcp.md § 5 (tool marketing_sync_contacts).
--
-- `marketing_sync_contacts` travava em `is_hub_admin()`, que depende de usuário logado, e o MCP fala
-- com o banco como service_role. A troca é a mesma que a 20261207110000 fez nas 13 RPCs de painel:
-- `marketing_can_manage()` aceita o admin logado e o service_role e segue recusando cliente comum.
--
-- Troca textual sobre a definição viva, com a contagem conferida. Se a função mudou de forma (ou
-- ainda não existe, como num replay que parou antes), a migration avisa e segue sem trocar, para
-- não derrubar o replay do CI.
do $$
declare
  v_def text;
  v_n int;
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname = 'marketing_sync_contacts' and p.pronargs = 0;

  if v_def is null then
    raise notice 'marketing_sync_contacts não existe; nada a trocar.';
    return;
  end if;

  v_n := (length(v_def) - length(replace(v_def, 'public.is_hub_admin()', ''))) / length('public.is_hub_admin()');
  if v_n <> 1 then
    raise notice 'marketing_sync_contacts tem % checagens de is_hub_admin; troca não aplicada.', v_n;
    return;
  end if;

  execute replace(v_def, 'public.is_hub_admin()', 'public.marketing_can_manage()');
end $$;
