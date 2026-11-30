-- Dona de preço de Confins: meta description e resumo passam a dizer "novembro de 2026", data da
-- reconferência dos lotes (27/11) e da tabela do BH Airport (30/11), feitas no Conteúdo 56
-- (20261210100000). Os valores (R$ 20,00 a R$ 105,00 a diária, 12 pátios) não mudaram.
--
-- A meta também perde o "reserve pela Movepark": a única unidade de Confins no Hub (BePark) fecha a
-- reserva no sistema dela desde 19/10/2026 (checkout_mode = 'external'), e a promessa de reserva não
-- pode sair sem a capacidade (ADR-009). No lugar entra o gancho da seção de férias.
--
-- Trava: só troca se o campo ainda for o texto de outubro (md5). Reaplicação ou acervo fora do banco
-- (db reset do CI) passam sem fazer nada; texto diferente do esperado aborta.

do $meta$
declare
  v_meta text;
  v_excerpt text;
begin
  select meta_description, excerpt into v_meta, v_excerpt
  from public.blog_post
  where slug = 'preco-do-estacionamento-no-aeroporto-de-confins' and deleted_at is null;

  if v_meta is null then
    raise notice 'Confins meta: post ausente (acervo fora do banco), nada a fazer';
    return;
  end if;

  if v_meta like '%novembro de 2026%' and v_excerpt like '%novembro de 2026%' then
    raise notice 'Confins meta: já está em novembro, pulando';
    return;
  end if;

  if md5(v_meta) <> '4b76f098439b330254233178a29616b9' then
    raise exception 'Confins meta: meta_description diferente da esperada: %', v_meta;
  end if;

  if md5(v_excerpt) <> '03f88a356f9ab162d4d983b68598f3ca' then
    raise exception 'Confins meta: excerpt diferente do esperado: %', v_excerpt;
  end if;

  update public.blog_post
  set meta_description = 'Preço do estacionamento no aeroporto de Confins em novembro de 2026: 12 pátios, a partir de R$ 20,00 a diária, e o custo de 7, 15 e 30 dias nas férias.',
      excerpt = 'O preço do estacionamento no aeroporto de Confins vai de R$ 20,00 a R$ 105,00 a diária em novembro de 2026. Veja a tabela de 12 pátios por período.'
  where slug = 'preco-do-estacionamento-no-aeroporto-de-confins' and deleted_at is null;
end
$meta$;
