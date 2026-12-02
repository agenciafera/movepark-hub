-- Modelos de e-mail de campanha e o bucket das imagens (02/12/2026).
-- Spec: docs/specs/email-de-campanha-em-blocos.md § 3.3 e § 5.
--
-- ADR-007 ajustada no CLAUDE.md: layout, casca e HTML de cada bloco moram no código
-- (_shared/email.ts e _shared/marketing/email-blocos.ts). O conteúdo de campanha e os modelos
-- reutilizáveis moram aqui, como dado, sem HTML: o montador escapa tudo na hora de enviar.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Modelos
-- ─────────────────────────────────────────────────────────────────────────────
create table if not exists public.marketing_email_model (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  subject text not null default '',
  preheader text,
  blocks jsonb not null default '[]'::jsonb,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint marketing_email_model_blocks_array check (jsonb_typeof(blocks) = 'array'),
  constraint marketing_email_model_blocks_teto
    check (jsonb_array_length(blocks) <= 20 and pg_column_size(blocks) <= 65536)
);

comment on table public.marketing_email_model is
  'Modelos de e-mail de campanha: conteúdo em blocos, sem HTML. Usar um modelo copia os blocos para a campanha. Ver docs/specs/email-de-campanha-em-blocos.md.';

drop trigger if exists marketing_email_model_set_updated_at on public.marketing_email_model;
create trigger marketing_email_model_set_updated_at before update on public.marketing_email_model
  for each row execute function public.set_updated_at();

alter table public.marketing_email_model enable row level security;
drop policy if exists marketing_email_model_leitura on public.marketing_email_model;
create policy marketing_email_model_leitura on public.marketing_email_model
  for select to authenticated using (public.marketing_can_manage());

revoke all on public.marketing_email_model from anon;
revoke insert, update, delete on public.marketing_email_model from authenticated;
grant select on public.marketing_email_model to authenticated;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Gravação auditada, no padrão de marketing_save_campaign
-- ─────────────────────────────────────────────────────────────────────────────
create or replace function public.marketing_save_email_model(
  p_model_id uuid,
  p_name text,
  p_description text,
  p_subject text,
  p_preheader text,
  p_blocks jsonb,
  p_actor jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_before jsonb;
  v_after jsonb;
begin
  perform public.marketing_require_manage();
  if nullif(btrim(p_name), '') is null then
    raise exception 'O modelo precisa de nome.';
  end if;
  if coalesce(jsonb_typeof(p_blocks), '') <> 'array' then
    raise exception 'Os blocos do modelo precisam ser uma lista de blocos.';
  end if;

  if p_model_id is null then
    insert into public.marketing_email_model (name, description, subject, preheader, blocks, created_by)
    values (btrim(p_name), nullif(btrim(p_description), ''), coalesce(p_subject, ''),
            nullif(btrim(p_preheader), ''), p_blocks, auth.uid())
    returning id into v_id;
  else
    select to_jsonb(m) into v_before from public.marketing_email_model m
    where m.id = p_model_id and m.deleted_at is null for update;
    if v_before is null then
      raise exception 'Modelo não encontrado.';
    end if;
    update public.marketing_email_model
       set name = btrim(p_name),
           description = nullif(btrim(p_description), ''),
           subject = coalesce(p_subject, ''),
           preheader = nullif(btrim(p_preheader), ''),
           blocks = p_blocks
     where id = p_model_id;
    v_id := p_model_id;
  end if;

  select to_jsonb(m) into v_after from public.marketing_email_model m where m.id = v_id;
  perform public.marketing_audit_write(
    p_actor, case when v_before is null then 'email_model.create' else 'email_model.update' end,
    'marketing_email_model', v_id, v_before, v_after);
  return v_id;
end;
$$;

create or replace function public.marketing_delete_email_model(p_model_id uuid, p_actor jsonb default null)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_before jsonb;
begin
  perform public.marketing_require_manage();
  select to_jsonb(m) into v_before from public.marketing_email_model m
  where m.id = p_model_id and m.deleted_at is null;
  if v_before is null then
    raise exception 'Modelo não encontrado.';
  end if;
  update public.marketing_email_model set deleted_at = now() where id = p_model_id;
  perform public.marketing_audit_write(p_actor, 'email_model.delete', 'marketing_email_model',
                                       p_model_id, v_before, null);
end;
$$;

revoke all on function public.marketing_save_email_model(uuid, text, text, text, text, jsonb, jsonb)
  from public, anon;
revoke all on function public.marketing_delete_email_model(uuid, jsonb) from public, anon;
grant execute on function public.marketing_save_email_model(uuid, text, text, text, text, jsonb, jsonb)
  to authenticated, service_role;
grant execute on function public.marketing_delete_email_model(uuid, jsonb) to authenticated, service_role;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Bucket das imagens de campanha
--
-- Público porque cliente de e-mail não manda credencial. Sem policy: a escrita é só pela URL
-- assinada que a Edge marketing-run emite para hub_admin (ação "upload"), como o social-video.
-- JPG e PNG apenas: WebP e AVIF não abrem no Outlook.
-- ─────────────────────────────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('marketing-media', 'marketing-media', true, 2097152, array['image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Os três modelos prontos
--
-- Nada aqui promete cancelamento ou condição de reserva, que dependem da unidade (ADR-009). O card
-- do estacionamento leva à ficha da unidade da campanha; o botão aponta para o site e a campanha
-- troca pelo link da ficha ao usar.
-- ─────────────────────────────────────────────────────────────────────────────
insert into public.marketing_email_model (name, description, subject, preheader, blocks)
select v.name, v.description, v.subject, v.preheader, v.blocks
from (values
  ('Abandono',
   'Para quem começou a reservar e não pagou. Mande na primeira hora.',
   '{{nome}}, sua vaga ficou para trás',
   'A reserva expirou antes do pagamento. Ainda dá tempo.',
   '[{"type":"estacionamento"},
     {"type":"titulo","texto":"Sua vaga ainda está aqui"},
     {"type":"texto","texto":"Oi {{nome}}, você começou a reservar, mas a reserva expirou antes do pagamento. Em poucos minutos você garante a vaga de novo."},
     {"type":"botao","rotulo":"Garantir minha vaga","link":"https://movepark.co","estilo":"cheio"},
     {"type":"texto","texto":"Se já resolveu de outro jeito, pode ignorar este e-mail."}]'::jsonb),
  ('Segunda compra',
   'Para quem voltou da primeira viagem nos últimos dias.',
   '{{nome}}, como foi a viagem?',
   'Na próxima, a vaga fica reservada antes de você sair de casa.',
   '[{"type":"estacionamento"},
     {"type":"titulo","texto":"Como foi a viagem?"},
     {"type":"texto","texto":"Oi {{nome}}, que bom ter você de volta. Quando a próxima viagem aparecer, a reserva leva poucos minutos e o preço fica fechado antes de você sair de casa."},
     {"type":"botao","rotulo":"Reservar a próxima","link":"https://movepark.co","estilo":"cheio"}]'::jsonb),
  ('Feriado',
   'Para mandar de 7 a 3 dias antes do feriado.',
   '{{nome}}, o feriado está chegando',
   'Quem reserva antes não disputa vaga na porta do aeroporto.',
   '[{"type":"estacionamento"},
     {"type":"titulo","texto":"Feriado chegando, vaga garantida"},
     {"type":"texto","texto":"Oi {{nome}}, no feriado o aeroporto lota e as vagas acabam primeiro. Reserve agora e chegue sabendo onde vai deixar o carro."},
     {"type":"botao","rotulo":"Reservar minha vaga","link":"https://movepark.co","estilo":"cheio"},
     {"type":"divisor"},
     {"type":"texto","texto":"Ficou alguma dúvida? Responda este e-mail que a gente ajuda."}]'::jsonb)
) as v(name, description, subject, preheader, blocks)
where not exists (
  select 1 from public.marketing_email_model m where m.name = v.name and m.deleted_at is null
);
