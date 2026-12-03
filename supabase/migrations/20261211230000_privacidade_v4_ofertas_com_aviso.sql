-- Política de Privacidade v4: ofertas e lembretes por e-mail e WhatsApp com aviso no checkout.
--
-- Decisão do Kallef em 03/12/2026 (docs/specs/whatsapp-meta-templates.md D1 e D2): a base inteira
-- veio com opt-in da ferramenta antiga, e o cliente novo também passa a receber avisos e ofertas,
-- informado por uma linha no checkout (a caixa "Quero receber ofertas" saiu), com saída na conta e
-- no link de descadastro do e-mail. A v3 dava como base legal o consentimento (art. 7º, I); com o
-- aviso no lugar da caixa, a base passa a ser o legítimo interesse (art. 7º, IX) com saída a
-- qualquer momento. O item de retenção acompanha.
--
-- Publicar junto com o código: a v4 entra no ar com o checkout que mostra o aviso.
--
-- Trava: só roda se a vigente for a v3 com o conteúdo conferido (md5) e se a v4 ainda não existir.
do $$
declare
  v_old_ofertas constant text :=
    '<li><strong>Enviar ofertas e novidades por e-mail ou WhatsApp</strong>. Base legal (art. 7º LGPD): consentimento (I), revogável a qualquer momento.</li>';
  v_new_ofertas constant text :=
    '<li><strong>Enviar lembretes de reserva não concluída, ofertas e novidades por e-mail ou WhatsApp, para quem reservou ou começou uma reserva</strong>. Base legal (art. 7º LGPD): legítimo interesse (IX), informado no checkout, com saída a qualquer momento na sua conta ou pelo link de descadastro do e-mail.</li>';
  v_old_retencao constant text :=
    '<li><strong>Consentimento de marketing</strong>. Prazo: até a revogação, mais o registro da revogação.</li>';
  v_new_retencao constant text :=
    '<li><strong>Preferência de ofertas</strong>. Prazo: enquanto você não desligar, mais o registro de quando desligou.</li>';
  v_old_footer constant text :=
    '<p>Política de Privacidade, versão 3, publicada em 27/09/2026.</p>';
  v_new_footer constant text :=
    '<p>Política de Privacidade, versão 4, publicada em 03/12/2026. A versão anterior (v3, 27/09/2026) fica disponível no histórico.</p>';
  v_content text;
  v_id uuid;
begin
  if exists (
    select 1 from public.legal_document_version where document_slug = 'privacy' and version = 4
  ) then
    raise notice 'Política de Privacidade v4 já existe; nada a fazer.';
    return;
  end if;

  select v.content into v_content
    from public.legal_document d
    join public.legal_document_version v on v.id = d.current_version_id
   where d.slug = 'privacy' and v.version = 3;

  if v_content is null then
    -- Banco local do db reset não tem a v3 (ela nasceu no banco vivo, não em seed).
    raise notice 'Política de Privacidade v3 não é a vigente neste banco; nada a fazer.';
    return;
  end if;

  if md5(v_content) <> '24401d823383a68a53ea47f5e90901e1' then
    raise exception 'Política de Privacidade v3 mudou desde a conferência (md5 %); revise antes de publicar a v4.',
      md5(v_content);
  end if;
  if position(v_old_ofertas in v_content) = 0 then
    raise exception 'Item de ofertas antigo não encontrado na v3.';
  end if;
  if position(v_old_retencao in v_content) = 0 then
    raise exception 'Item de retenção do consentimento não encontrado na v3.';
  end if;
  if position(v_old_footer in v_content) = 0 then
    raise exception 'Rodapé antigo não encontrado na v3.';
  end if;

  insert into public.legal_document_version (document_slug, version, content)
  values ('privacy', 4,
          replace(replace(replace(v_content, v_old_ofertas, v_new_ofertas), v_old_retencao, v_new_retencao),
                  v_old_footer, v_new_footer))
  returning id into v_id;

  update public.legal_document set current_version_id = v_id where slug = 'privacy';
end $$;
