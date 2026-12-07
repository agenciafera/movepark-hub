-- Substituída por inbox_thread_customer (20261211350000), que lê também as reservas do site e os
-- vínculos da conversa. Removida depois do deploy da Edge mia-inbox que não a chama mais.
drop function if exists public.inbox_bookings_for_phone(text);
