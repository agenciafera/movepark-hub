-- O gatilho que só aceita escopo de plataforma em `platform_member_scope` nasceu em
-- `20261211680000` sem `search_path` fixo, e o advisor de segurança do Supabase acusou
-- (function_search_path_mutable). As outras funções do módulo já fixam; esta passa a fixar também.

alter function public.assert_platform_member_scope() set search_path to 'public', 'pg_temp';
