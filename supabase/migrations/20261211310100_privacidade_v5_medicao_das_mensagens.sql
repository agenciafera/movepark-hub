-- Política de Privacidade v5: a Movepark mede entrega, abertura e clique das mensagens.
--
-- Decisão do Kallef em 03/12/2026 (docs/specs/marketing-resultado-da-campanha.md D1 e D3): o link
-- das mensagens de campanha passa por movepark.co/r/<código>, que conta o clique, e o e-mail leva
-- uma imagem invisível (movepark.co/o/<código>) que marca a abertura. A v4 não dizia que isso é
-- medido. O item de lembretes e ofertas ganha uma frase; a base legal continua a mesma.
--
-- Trava: só roda se a vigente for a v4 com o conteúdo conferido (md5) e se a v5 ainda não existir.
do $$
declare
  v_old_ofertas constant text :=
    'com saída a qualquer momento na sua conta ou pelo link de descadastro do e-mail.</li>';
  v_new_ofertas constant text :=
    'com saída a qualquer momento na sua conta ou pelo link de descadastro do e-mail. Nessas mensagens registramos se cada uma chegou, se você abriu (no e-mail, por uma imagem invisível) e se clicou no link, para saber quais delas levam a uma reserva.</li>';
  v_old_footer constant text :=
    '<p>Política de Privacidade, versão 4, publicada em 03/12/2026. A versão anterior (v3, 27/09/2026) fica disponível no histórico.</p>';
  v_new_footer constant text :=
    '<p>Política de Privacidade, versão 5, publicada em 03/12/2026. A versão anterior (v4, 03/12/2026) fica disponível no histórico.</p>';
  v_content text;
  v_id uuid;
begin
  if exists (
    select 1 from public.legal_document_version where document_slug = 'privacy' and version = 5
  ) then
    raise notice 'Política de Privacidade v5 já existe; nada a fazer.';
    return;
  end if;

  select v.content into v_content
    from public.legal_document d
    join public.legal_document_version v on v.id = d.current_version_id
   where d.slug = 'privacy' and v.version = 4;

  if v_content is null then
    -- Banco local do db reset não tem a v4 (ela nasceu no banco vivo, não em seed).
    raise notice 'Política de Privacidade v4 não é a vigente neste banco; nada a fazer.';
    return;
  end if;

  if md5(v_content) <> 'a68807d23bbc69461e458c9f69b614f0' then
    raise exception 'Política de Privacidade v4 mudou desde a conferência (md5 %); revise antes de publicar a v5.',
      md5(v_content);
  end if;
  if (length(v_content) - length(replace(v_content, v_old_ofertas, ''))) / length(v_old_ofertas) <> 1 then
    raise exception 'O fim do item de lembretes e ofertas não aparece exatamente uma vez na v4.';
  end if;
  if position(v_old_footer in v_content) = 0 then
    raise exception 'Rodapé antigo não encontrado na v4.';
  end if;

  insert into public.legal_document_version (document_slug, version, content)
  values ('privacy', 5,
          replace(replace(v_content, v_old_ofertas, v_new_ofertas), v_old_footer, v_new_footer))
  returning id into v_id;

  update public.legal_document set current_version_id = v_id where slug = 'privacy';
end $$;
