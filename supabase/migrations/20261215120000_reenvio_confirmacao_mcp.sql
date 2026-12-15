-- Reenvio da confirmação com o voucher em anexo, no MCP do Manager (ADR-012 · 15/12/2026).
--
-- A ficha da reserva no Manager ganhou o botão "Enviar voucher por e-mail", que chama a Edge
-- `resend-booking-confirmation` (hub_admin). A tool `resend_booking_confirmation` faz o mesmo pela
-- mesma regra (`_shared/booking-resend.ts`) e precisa de um escopo: de plataforma, porque quem
-- manda e-mail ao cliente em nome da Movepark é a Movepark, e nenhuma chave nasce com ele.
--
-- Spec: docs/specs/booking-flow.md e docs/specs/mcp.md.

insert into public.api_scope (scope, module, description, assignable_to_api_key, is_platform_scope) values
  ('bookings:resend', 'bookings',
   'Reenviar ao cliente o e-mail de confirmação da reserva, com o voucher em anexo, pelo MCP interno da Movepark.',
   true, true)
on conflict (scope) do update set
  module = excluded.module,
  description = excluded.description,
  assignable_to_api_key = excluded.assignable_to_api_key,
  is_platform_scope = excluded.is_platform_scope;
