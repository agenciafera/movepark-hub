-- Conteúdo 95: o post de fim de ano (Conteúdo 89) passa a linkar o post do Carnaval 2027.
--
-- A atividade pede o link nos dois sentidos, porque os dois são os únicos posts de calendário do
-- acervo. O do Carnaval (`estacionamento-aeroporto-carnaval`, publicado em 09/12/2026 por
-- 20261211480200) já aponta para o de fim de ano; faltava a volta. O texto do link é a frase-chave
-- do post do Carnaval, "estacionamento no aeroporto no Carnaval".
--
-- O parágrafo entra no fim da seção do checklist, antes das perguntas frequentes, como o próximo
-- passo do calendário de quem acabou de planejar as férias de janeiro. Nenhum dos dois posts tem
-- tradução em `blog_post_i18n` (conferido em 09/12/2026), então só o português muda.
--
-- A edição muda o `updated_at` do post, que é o `lastmod` dele no sitemap-blog.xml, e o trigger
-- `blog_post_site_rebuild` publica sozinho.
--
-- Trava: só troca se a frase âncora existir uma vez e o corpo for o de 09/12/2026 (md5). Reaplicação
-- ou acervo fora do banco (db reset do CI) passam sem fazer nada; corpo diferente do esperado aborta.

do $fim_de_ano$
declare
  v_body text;
  v_ancora constant text :=
    'Para quem vai voar de Congonhas, o post sobre [deixar o carro no aeroporto de Congonhas]'
    || '(/blog/deixar-o-carro-no-aeroporto-de-congonhas/) mostra a diferença entre o oficial e os '
    || 'pátios vizinhos. Também explica por que a vaga de rua só serve para parada rápida.';
  v_novo constant text :=
    v_ancora
    || E'\n\n'
    || 'Depois das férias, a próxima viagem do calendário é o Carnaval. O post sobre '
    || '[estacionamento no aeroporto no Carnaval](/blog/estacionamento-aeroporto-carnaval/) faz a '
    || 'mesma conta para a saída de 5 a 10 de fevereiro de 2027, com 4, 5 e 6 diárias nas cinco '
    || 'praças com parceiro.';
begin
  select body_md into v_body
  from public.blog_post
  where slug = 'estacionamento-aeroporto-fim-de-ano' and deleted_at is null;

  if v_body is null then
    raise notice 'Fim de ano: post ausente (acervo fora do banco), nada a fazer';
    return;
  end if;

  if position('](/blog/estacionamento-aeroporto-carnaval/)' in v_body) > 0 then
    raise notice 'Fim de ano: link para o post do Carnaval já existe, pulando';
    return;
  end if;

  if md5(v_body) <> 'f513459812cd36f811260676f8e201c6' then
    raise exception 'Fim de ano: body_md diferente do esperado (md5 %)', md5(v_body);
  end if;

  if (length(v_body) - length(replace(v_body, v_ancora, ''))) / length(v_ancora) <> 1 then
    raise exception 'Fim de ano: a frase âncora não aparece exatamente uma vez';
  end if;

  update public.blog_post
  set body_md = replace(v_body, v_ancora, v_novo)
  where slug = 'estacionamento-aeroporto-fim-de-ano' and deleted_at is null;
end
$fim_de_ano$;
