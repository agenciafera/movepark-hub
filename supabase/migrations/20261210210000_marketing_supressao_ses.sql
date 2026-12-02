-- Devolução permanente e reclamação de spam bloqueiam o e-mail de marketing do contato (02/12/2026).
-- Spec: docs/specs/marketing-automation.md § 7.3.
--
-- A Edge ses-events grava os eventos da SES em email_event, por endereço, mas a trava do disparo
-- lê marketing_suppression, por contato. Sem esta ponte, um endereço que devolveu ou reclamou
-- continuaria recebendo campanha, e é isso que derruba a reputação do domínio, o mesmo dos e-mails
-- de reserva. Devolução temporária (caixa cheia, servidor fora) não bloqueia.

create or replace function public.marketing_suppress_from_email_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not (new.event_type = 'complaint'
          or (new.event_type = 'bounce' and coalesce(new.bounce_type, '') = 'Permanent')) then
    return new;
  end if;

  insert into public.marketing_suppression (contact_key, channel, reason)
  select k.contact_key, 'email'::public.marketing_channel,
         case when new.event_type = 'complaint'
           then 'reclamação de spam na SES'
           else 'devolução permanente na SES' end
  from (
    select mc.contact_key
    from public.marketing_contact mc
    where lower(mc.marketing_email) = lower(new.recipient)
    union
    -- O endereço pode ainda não ter contato: o bloqueio fica pronto para quando ele aparecer.
    select public.marketing_contact_key(new.recipient, null, null)
  ) k
  where k.contact_key is not null
  on conflict (contact_key, channel) do nothing;

  return new;
end;
$$;

revoke all on function public.marketing_suppress_from_email_event() from public, anon, authenticated;

drop trigger if exists email_event_suppress_marketing on public.email_event;
create trigger email_event_suppress_marketing
  after insert on public.email_event
  for each row execute function public.marketing_suppress_from_email_event();
