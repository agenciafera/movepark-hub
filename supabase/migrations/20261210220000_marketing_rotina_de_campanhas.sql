-- Rotina de campanhas: a contínua roda sozinha, a agendada sai na hora (02/12/2026).
-- Spec: docs/specs/marketing-automation.md § 7.2.
--
-- A campanha só andava no botão. Agora o pg_cron chama a Edge marketing-run a cada 15 minutos,
-- das 8h às 21h de Brasília (11h às 23h45 UTC, sem horário de verão), e ela roda uma rodada de cada
-- campanha em andamento ou agendada que chegou na hora. Só chama quando há trabalho e a chave geral
-- do envio está ligada: com ela desligada, cada passagem gravaria uma mensagem segurada por pessoa.
-- Mesmo padrão da rotina da integração Cloudpark (chave interna no Vault, lida pela Edge via RPC).

select vault.create_secret(
  replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
  'marketing_run_key',
  'Chave interna da rotina marketing-run (o cron envia no header; a Edge confere via RPC).'
)
 where not exists (select 1 from vault.secrets where name = 'marketing_run_key');

create or replace function public.marketing_run_expected_key()
returns text
language sql
security definer
set search_path to ''
as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'marketing_run_key' limit 1;
$$;
revoke all on function public.marketing_run_expected_key() from public, anon, authenticated;
grant execute on function public.marketing_run_expected_key() to service_role;

select cron.unschedule('marketing-run')
 where exists (select 1 from cron.job where jobname = 'marketing-run');
select cron.schedule(
  'marketing-run',
  '*/15 11-23 * * *',
  $job$
  select net.http_post(
    url := 'https://mgaigbezdalbyuqiofcf.supabase.co/functions/v1/marketing-run',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-marketing-run-key',
      (select decrypted_secret from vault.decrypted_secrets where name = 'marketing_run_key')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  )
  where exists (
    select 1 from public.app_setting
     where key = 'marketing_dispatch_enabled' and lower(value) = 'true'
  )
  and exists (
    select 1 from public.marketing_campaign c
     where c.deleted_at is null
       and (c.status = 'running' or (c.status = 'scheduled' and c.scheduled_at <= now()))
  );
  $job$
);
