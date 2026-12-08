-- Escopo da tool `inbox_resume_conversation` do MCP do Manager (07/12/2026, ADR-012).
--
-- A tela de Conversas ganhou o botão "Retomar conversa": fora da janela de 24 horas do WhatsApp
-- ele manda o modelo aprovado `movepark_retomar_atendimento`. A tool faz o mesmo pela mesma regra
-- (supabase/functions/_shared/inbox-retomada.ts).
--
-- Escopo de plataforma: manda mensagem a cliente real, então nenhuma chave nasce com ele. Quem
-- quiser dar a um agente concede à chave de propósito.

insert into public.api_scope (scope, module, description, assignable_to_api_key, is_platform_scope) values
  ('inbox:resume', 'inbox',
   'Chamar de volta, pelo modelo aprovado do WhatsApp, um cliente cuja conversa passou da janela de 24 horas (uso interno da Movepark).',
   true, true)
on conflict (scope) do update set
  module = excluded.module,
  description = excluded.description,
  assignable_to_api_key = excluded.assignable_to_api_key,
  is_platform_scope = excluded.is_platform_scope;
