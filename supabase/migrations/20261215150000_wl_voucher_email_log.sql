-- Voucher de reserva do site white-label por e-mail (15/12/2026).
--
-- A equipe Movepark passa a enviar ao cliente o voucher que o site do parceiro emitiu (Edge
-- `wl-voucher-email`, tool `send_wl_booking_voucher`). Cada envio fica no rastro de ações da
-- reserva do site, que já existe e já aparece na linha do tempo da ficha: só falta a tabela
-- aceitar a ação nova. Nada mais muda: a RLS, a RPC de detalhe e as outras duas ações seguem iguais.
--
-- Spec: docs/specs/reservas-wl-no-hub.md § 12.

alter table public.wl_booking_action_log
  drop constraint if exists wl_booking_action_log_action_check;

alter table public.wl_booking_action_log
  add constraint wl_booking_action_log_action_check
  check (action in ('attendance', 'license_plate', 'voucher_email'));

comment on table public.wl_booking_action_log is
  'Toda ação do Hub sobre uma reserva do site white-label (comparecimento, troca de placa, voucher por e-mail), com quem pediu, o que foi mandado e o resultado. Gravado pelas Edges wl-booking-action e wl-voucher-email.';
