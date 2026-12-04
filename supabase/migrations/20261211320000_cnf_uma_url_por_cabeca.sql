-- Uma URL por cabeça em Confins (item 3 da fila de docs/specs/rotina-semanal-busca-e-ia.md,
-- semana de 30/11/2026, a parte de CNF). Decisão registrada em docs/specs/canonicalizacao-vcp-cnf.md,
-- seção "A dona da cabeça de Confins".
--
-- A praça /estacionamentos/aeroporto-confins é a dona de "estacionamento aeroporto confins". Os
-- dois posts que disputam a mesma consulta saem da cabeça e ficam só na intenção deles:
--
-- 1. guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins (dona de PROXIMIDADE):
--    o título e o H1 já são de proximidade desde 08/09. Ela ainda recebe a cabeça (GSC, 02 a
--    29/11/2026: 401 impressões, posição 12,7, quase tudo no celular) pelo slug e pelo histórico,
--    que não mudam. O que dá para mudar é o sinal que ela devolve: o único link do corpo para a
--    praça dizia "página do aeroporto de Confins na Movepark" e passa a levar a cabeça na âncora.
-- 2. guia-completo-estacionamento-aeroporto-confins (guia comparativo, republicado em 24/11):
--    o meta_title abria com a cabeça exata ("Estacionamento aeroporto Confins: 12 pátios...") e o
--    H1 com "estacionamento no aeroporto de Confins". Ainda não aparece na cabeça no GSC (voltou a
--    200 há dez dias), e é por isso que sai agora, antes de dividir o sinal. Title, H1 e
--    description passam a falar do guia dos 12 pátios. A description perde junto o "a partir de
--    R$ 13,33/dia (BePark 30 dias)", que não saiu do motor, e o "Reserve online", que a BePark
--    (checkout_mode = external) não oferece pela Movepark. O corpo não muda: o link de contexto
--    para a praça com a cabeça na âncora já entrou pela 20261211290000.
--
-- A ficha da BePark fica com a marca e não muda aqui: o H1 dela segue o nome canônico de toda
-- ficha ("{marca} - Estacionamento {destino}", docs/specs/url-estacionamentos.md).
--
-- Cada campo só é trocado se o md5 ainda for o do texto lido em 04/12/2026; se alguém editou no
-- meio, a migration aborta inteira. O conteúdo publica pela fila de rebuild (trigger
-- blog_post_site_rebuild), sem push.

do $cnf_cabeca$
declare
  n int;
begin
  -- Guarda de replay: o banco do CI não tem o acervo.
  if not exists (
    select 1 from public.blog_post
    where slug = 'guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins'
  ) then
    raise notice 'cnf uma url por cabeça: banco sem o acervo, nada a fazer';
    return;
  end if;

  -- Reaplicação: as duas mudanças já estão no banco.
  if exists (
    select 1 from public.blog_post
     where slug = 'guia-completo-estacionamento-aeroporto-confins'
       and meta_title = 'Guia dos 12 estacionamentos de Confins: tabelas, van e cobertura'
  ) and exists (
    select 1 from public.blog_post
     where slug = 'guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins'
       and body_md like '%[estacionamento no aeroporto de Confins](/estacionamentos/aeroporto-confins)%'
  ) then
    raise notice 'cnf uma url por cabeça: já aplicada, pulando';
    return;
  end if;

  -- 1. Dona de proximidade: a âncora do link para a praça.
  update public.blog_post
     set body_md = replace(
           body_md,
           'Abra a [página do aeroporto de Confins na Movepark](/estacionamentos/aeroporto-confins) e compare os pátios lado a lado.',
           'Abra a página de [estacionamento no aeroporto de Confins](/estacionamentos/aeroporto-confins) e compare os pátios lado a lado.'
         )
   where slug = 'guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins'
     and md5(body_md) = 'a260ffc3e98d82fbabfb6f1e91861a04';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'dona de proximidade de CNF mudou desde 04/12/2026 (% linhas); releia antes', n;
  end if;

  -- 2. Guia comparativo: title, H1 e description sem a cabeça.
  update public.blog_post
     set meta_title = 'Guia dos 12 estacionamentos de Confins: tabelas, van e cobertura',
         title = 'Guia dos 12 estacionamentos de Confins: preço, van e cobertura de cada um',
         meta_description = 'Os 12 estacionamentos de Confins lado a lado: tabela de cada pátio, distância até o terminal, van, cobertura e como pagar menos.'
   where slug = 'guia-completo-estacionamento-aeroporto-confins'
     and meta_title = 'Estacionamento aeroporto Confins: 12 pátios, preços de todos, tabelas 2026'
     and title = 'Guia completo de estacionamento no aeroporto de Confins: preços de todos os 12 pátios, comparativo e como economizar'
     and md5(body_md) = 'e90b199dd93a4de8eb34cf9695cb3155';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'guia comparativo de CNF mudou desde 04/12/2026 (% linhas); releia antes', n;
  end if;

  -- Conferência: a âncora nova entrou e nenhum dos dois títulos tem mais a cabeça.
  if not exists (
    select 1 from public.blog_post
     where slug = 'guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins'
       and body_md like '%[estacionamento no aeroporto de Confins](/estacionamentos/aeroporto-confins)%'
  ) then
    raise exception 'a âncora de cabeça não entrou na dona de proximidade';
  end if;

  if exists (
    select 1 from public.blog_post
     where slug in (
       'guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins',
       'guia-completo-estacionamento-aeroporto-confins'
     )
       and (
         coalesce(meta_title, '') ~* 'estacionamento (no |do )?aeroporto (de )?confins'
         or title ~* 'estacionamento (no |do )?aeroporto (de )?confins'
       )
  ) then
    raise exception 'sobrou a cabeça no título de um dos posts de Confins';
  end if;
end
$cnf_cabeca$;
