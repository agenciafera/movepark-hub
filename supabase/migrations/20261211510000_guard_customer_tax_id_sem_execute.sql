-- Função-trigger não é RPC: a guard_customer_tax_id (20261211450000, CPF/CNPJ com dígito
-- verificador) nasceu com o EXECUTE padrão para PUBLIC, e anon e authenticated passaram a poder
-- chamá-la direto. Ela é SECURITY INVOKER e chamar função-trigger fora de gatilho só dá erro, então
-- não havia o que explorar, mas a invariante do anon_privileged_rpcs.test.sql (nenhuma
-- função-trigger executável por anon ou authenticated) existe para pegar a próxima que nascer
-- definer. Revogar não afeta o disparo do gatilho.
revoke all on function public.guard_customer_tax_id() from public, anon, authenticated;
