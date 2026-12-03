-- Conteúdo 117: o guia completo de Confins passa a linkar a página da praça.
--
-- O guia (`guia-completo-estacionamento-aeroporto-confins`) foi republicado em 24/11/2026 com 51 mil
-- caracteres e nenhum link interno: só as âncoras do sumário. A praça já linka o guia (bloco "Leia
-- também" do destino), então a volta fecha o par. O texto do link é a consulta que a praça disputa,
-- "estacionamento no aeroporto de Confins".
--
-- De quebra, a frase onde o link entra perde o travessão.
--
-- A edição muda o `updated_at` do post, que é o `lastmod` dele no sitemap-blog.xml, e o trigger
-- `blog_post_site_rebuild` publica sozinho.
--
-- Trava: só troca se a frase âncora existir uma vez e o corpo for o de 25/11 (md5). Reaplicação ou
-- acervo fora do banco (db reset do CI) passam sem fazer nada; corpo diferente do esperado aborta.

do $guia$
declare
  v_body text;
  -- chr(8212) é o travessão do texto atual, escrito assim para o arquivo não carregar um.
  v_ancora constant text := 'Leia até o fim ' || chr(8212) || ' são 24 seções de análise completa.';
  v_novo constant text :=
    E'Leia até o fim: são 24 seções de análise.\n\n'
    || 'Para comparar os pátios de Confins lado a lado, com preço e distância até o terminal, veja a '
    || 'página de [estacionamento no aeroporto de Confins](/estacionamentos/aeroporto-confins).';
begin
  select body_md into v_body
  from public.blog_post
  where slug = 'guia-completo-estacionamento-aeroporto-confins' and deleted_at is null;

  if v_body is null then
    raise notice 'Guia Confins: post ausente (acervo fora do banco), nada a fazer';
    return;
  end if;

  if position('](/estacionamentos/aeroporto-confins)' in v_body) > 0 then
    raise notice 'Guia Confins: link para a praça já existe, pulando';
    return;
  end if;

  if md5(v_body) <> '377bd0c26f34352b98e6f94a3816bcde' then
    raise exception 'Guia Confins: body_md diferente do esperado (md5 %)', md5(v_body);
  end if;

  if (length(v_body) - length(replace(v_body, v_ancora, ''))) / length(v_ancora) <> 1 then
    raise exception 'Guia Confins: a frase âncora não aparece exatamente uma vez';
  end if;

  update public.blog_post
  set body_md = replace(v_body, v_ancora, v_novo)
  where slug = 'guia-completo-estacionamento-aeroporto-confins' and deleted_at is null;
end
$guia$;
