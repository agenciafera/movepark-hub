-- Entrega e custo real do WhatsApp de campanha (fase 2, 03/12/2026).
-- Spec: docs/specs/whatsapp-meta-templates.md § 4 (fase 2).
--
-- A Meta avisa cada mudança de uma mensagem (enviada, entregue, lida, falhou) com a cobrança
-- (`pricing.billable` e `pricing.category`). Os avisos chegam no beast-bots, que agora repassa ao
-- Hub (Edge whatsapp-events), e esta função grava na mensagem da campanha pelo wamid:
-- 1. `delivered_at`, `read_at` e o status mais adiantado da Meta em `provider_status`;
-- 2. falha vira `failed` com o código e o motivo da Meta, e custo zero (a Meta não cobra);
-- 3. o custo passa a ser o cobrado: mensagem não cobrada (janela de atendimento aberta) fica com
--    zero, e a categoria que a Meta cobrou substitui a estimada no envio.
-- Mensagem que não é de campanha (aviso de reserva) não está em marketing_message e é ignorada.

alter table public.marketing_message
  add column if not exists delivered_at timestamptz,
  add column if not exists read_at timestamptz,
  add column if not exists provider_status text,
  add column if not exists billable boolean,
  add column if not exists pricing_category text;

comment on column public.marketing_message.provider_status is
  'Status mais adiantado que a Meta avisou (sent, delivered, read ou failed). Só WhatsApp.';
comment on column public.marketing_message.billable is
  'A Meta cobrou esta mensagem? Falso na janela de atendimento aberta. Nulo até o aviso chegar.';

create or replace function public.marketing_whatsapp_status_apply(p_statuses jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  s jsonb;
  v_ts timestamptz;
  v_status text;
  v_cat text;
  v_billable boolean;
  v_base jsonb := public.marketing_cost_basis();
  v_dolar numeric := coalesce(nullif(v_base ->> 'dolar_brl', '')::numeric, 5.5912);
  v_usd numeric;
  v_recebidos integer := 0;
  v_achados integer := 0;
begin
  for s in select * from jsonb_array_elements(coalesce(p_statuses, '[]'::jsonb)) loop
    v_recebidos := v_recebidos + 1;
    v_status := lower(coalesce(s ->> 'status', ''));
    v_ts := case when (s ->> 'timestamp') ~ '^\d+$' then to_timestamp((s ->> 'timestamp')::bigint) else now() end;
    v_cat := lower(nullif(s -> 'pricing' ->> 'category', ''));
    v_billable := case lower(coalesce(s -> 'pricing' ->> 'billable', ''))
                    when 'true' then true when 'false' then false end;
    v_usd := case
      when v_cat like 'marketing%' then coalesce(nullif(v_base ->> 'whatsapp_marketing_usd', '')::numeric, 0.0625)
      when v_cat = 'utility' then coalesce(nullif(v_base ->> 'whatsapp_utilidade_usd', '')::numeric, 0.0068)
      when v_cat = 'authentication' then coalesce(nullif(v_base ->> 'whatsapp_autenticacao_usd', '')::numeric, 0.0068)
    end;

    update public.marketing_message m
       set provider_status = case
             when (case v_status when 'sent' then 1 when 'delivered' then 2 when 'read' then 3 when 'failed' then 4 else 0 end)
                > (case coalesce(m.provider_status, '') when 'sent' then 1 when 'delivered' then 2 when 'read' then 3 when 'failed' then 4 else 0 end)
             then v_status else m.provider_status end,
           delivered_at = case when v_status in ('delivered', 'read') then coalesce(m.delivered_at, v_ts) else m.delivered_at end,
           read_at = case when v_status = 'read' then coalesce(m.read_at, v_ts) else m.read_at end,
           billable = coalesce(v_billable, m.billable),
           pricing_category = coalesce(v_cat, m.pricing_category),
           status = case when v_status = 'failed' then 'failed'::public.marketing_message_status else m.status end,
           error = case when v_status = 'failed'
                     then nullif(concat_ws(' ', 'meta', s -> 'errors' -> 0 ->> 'code', s -> 'errors' -> 0 ->> 'title',
                                           s -> 'errors' -> 0 -> 'error_data' ->> 'details'), 'meta')
                     else m.error end,
           cost_brl = case
             when v_status = 'failed' then 0
             when v_billable is false then 0
             when v_billable and v_usd is not null then round(v_usd * v_dolar, 6)
             else m.cost_brl end
     where m.provider_id = s ->> 'id'
       and m.channel = 'whatsapp';
    if found then v_achados := v_achados + 1; end if;
  end loop;
  return jsonb_build_object('recebidos', v_recebidos, 'achados', v_achados);
end;
$$;

revoke all on function public.marketing_whatsapp_status_apply(jsonb) from public, anon, authenticated;
grant execute on function public.marketing_whatsapp_status_apply(jsonb) to service_role;

-- O gasto da campanha passa a dizer quantos WhatsApps chegaram e quantos foram lidos.
create or replace function public.marketing_campaign_cost(p_campaign_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.marketing_require_manage();
  return (
    select jsonb_build_object(
      'mensagens', count(*) filter (where m.status = 'sent'),
      'email', count(*) filter (where m.status = 'sent' and m.channel::text = 'email'),
      'whatsapp', count(*) filter (where m.status = 'sent' and m.channel::text = 'whatsapp'),
      'custo_brl', coalesce(sum(m.cost_brl) filter (where m.status = 'sent'), 0),
      'media_por_mensagem_brl', case when count(*) filter (where m.status = 'sent') > 0
        then round(coalesce(sum(m.cost_brl) filter (where m.status = 'sent'), 0) / count(*) filter (where m.status = 'sent'), 6) end,
      'primeiro_envio', min(m.sent_at) filter (where m.status = 'sent'),
      'ultimo_envio', max(m.sent_at) filter (where m.status = 'sent'),
      'whatsapp_entregues', count(*) filter (where m.channel::text = 'whatsapp' and m.delivered_at is not null),
      'whatsapp_lidas', count(*) filter (where m.channel::text = 'whatsapp' and m.read_at is not null),
      'whatsapp_falharam_na_meta', count(*) filter (where m.channel::text = 'whatsapp' and m.status = 'failed'
                                                      and m.provider_status = 'failed'))
    from public.marketing_message m
    where m.campaign_id = p_campaign_id and m.status in ('sent', 'failed'));
end;
$$;

revoke all on function public.marketing_campaign_cost(uuid) from public, anon;
grant execute on function public.marketing_campaign_cost(uuid) to authenticated, service_role;
