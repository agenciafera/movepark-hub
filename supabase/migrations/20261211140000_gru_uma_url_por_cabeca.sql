-- Uma URL por cabeça em Guarulhos (item 3 da fila de docs/specs/rotina-semanal-busca-e-ia.md,
-- semana de 30/11/2026). Decisão registrada em docs/specs/canonicalizacao-gru-cwb.md, seção
-- "A dona da cabeça de Guarulhos".
--
-- A praça /estacionamentos/aeroporto-guarulhos é a dona de "estacionamento aeroporto guarulhos".
-- Os dois posts que apareciam na mesma consulta (GSC, 02 a 29/11/2026) saem da cabeça e ficam
-- só na intenção deles:
--
-- 1. preco-estacionamento-aeroporto-guarulhos-saiba-tudo-aqui (dona de PREÇO): o meta_title
--    abria com "Estacionamento Aeroporto Guarulhos", a cabeça exata. Passa a abrir com "Preço".
--    O número (7 diárias por R$ 76,30, Pare Seguro, tabela de 01/12/2026) é o mesmo que já está
--    no meta_description e no corpo. O link para a praça ganha a cabeça na âncora.
-- 2. estacionamento-gru-airport-guia-completo-para-parar-seu-carro-com-tranquilidade (dona de
--    marca do aeroporto, oficial e terminal): o meta_title vira "oficial, setores e terminais",
--    sem "Guarulhos: Parceiro Movepark". O primeiro link do corpo, que levava "estacionamento GRU
--    Airport" (o termo do próprio post) para a praça, passa a levar a cabeça.
--    Junto, o nome do parceiro: o post chamava de "AeroParking" o pátio que a ficha, a praça e
--    os outros posts de Guarulhos chamam de Aeropark (a grafia de 2025, a mesma do
--    case-de-sucesso-aeroparking-movepark, que fica como está). Os dados citados (traslado de
--    10 minutos, tarifa do motor) são os da ficha do Aeropark. Com "AeroParking" o leitor não
--    acha o pátio na praça, e a busca confunde com o Viracopos Aeroparking, outro pátio, em VCP.
--    Corrigido no pt, en e es.
--
-- Cada campo só é trocado se o md5 ainda for o do texto lido em 03/12/2026; se alguém editou no
-- meio, a migration aborta inteira. O conteúdo publica pela fila de rebuild (trigger
-- blog_post_site_rebuild), sem push.

do $gru_cabeca$
declare
  n int;
begin
  -- Guarda de replay: o banco do CI não tem o acervo.
  if not exists (
    select 1 from public.blog_post
    where slug = 'preco-estacionamento-aeroporto-guarulhos-saiba-tudo-aqui'
  ) then
    raise notice 'gru uma url por cabeça: banco sem o acervo, nada a fazer';
    return;
  end if;

  -- 1. Dona de preço
  update public.blog_post
     set meta_title = 'Preço do estacionamento em Guarulhos: 7 dias por R$ 76,30',
         body_md = replace(
           body_md,
           'São os mesmos que aparecem na [página do Aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos).',
           'São os mesmos que aparecem na [página de estacionamento no Aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos).'
         )
   where slug = 'preco-estacionamento-aeroporto-guarulhos-saiba-tudo-aqui'
     and meta_title = 'Estacionamento Aeroporto Guarulhos: preço, 7 dias por R$ 76,30'
     and md5(body_md) = 'abe0a3efbf89c9dc33fe1d09a1f8742a';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'dona de preço de GRU mudou desde 03/12/2026 (% linhas); releia antes', n;
  end if;

  -- 2. Dona de marca do aeroporto (pt)
  update public.blog_post
     set meta_title = 'Estacionamento GRU Airport: oficial, setores e terminais',
         body_md = replace(
           replace(
             body_md,
             'não faltam opções de [estacionamento GRU Airport](/estacionamentos/aeroporto-guarulhos),',
             'não faltam opções de [estacionamento no Aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos),'
           ),
           'AeroParking',
           'Aeropark'
         )
   where slug = 'estacionamento-gru-airport-guia-completo-para-parar-seu-carro-com-tranquilidade'
     and meta_title = 'Estacionamento GRU Airport Guarulhos: Parceiro Movepark'
     and md5(body_md) = 'f6daf6461e87e9f9cdaca000ac5361c7';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'post GRU Airport (pt) mudou desde 03/12/2026 (% linhas); releia antes', n;
  end if;

  -- 2b. As traduções do mesmo post: só o nome do parceiro.
  update public.blog_post_i18n i
     set body_md = replace(i.body_md, 'AeroParking', 'Aeropark'),
         title = replace(i.title, 'AeroParking', 'Aeropark'),
         excerpt = replace(i.excerpt, 'AeroParking', 'Aeropark'),
         meta_title = replace(i.meta_title, 'AeroParking', 'Aeropark'),
         meta_description = replace(i.meta_description, 'AeroParking', 'Aeropark')
    from public.blog_post bp
   where bp.id = i.blog_post_id
     and bp.slug = 'estacionamento-gru-airport-guia-completo-para-parar-seu-carro-com-tranquilidade'
     and (
       (i.locale = 'en' and md5(i.body_md) = '79af6c26dd1d2a1854878cd3d7193240')
       or (i.locale = 'es' and md5(i.body_md) = '6e64f19156de1e10df0732b322d6ef47')
     );
  get diagnostics n = row_count;
  if n <> 2 then
    raise exception 'traduções do post GRU Airport mudaram desde 03/12/2026 (% linhas); releia antes', n;
  end if;

  -- Conferência: nenhum AeroParking sobrou, e as duas âncoras novas existem.
  if exists (
    select 1 from public.blog_post
     where slug = 'estacionamento-gru-airport-guia-completo-para-parar-seu-carro-com-tranquilidade'
       and body_md like '%AeroParking%'
  ) or exists (
    select 1 from public.blog_post_i18n i join public.blog_post bp on bp.id = i.blog_post_id
     where bp.slug = 'estacionamento-gru-airport-guia-completo-para-parar-seu-carro-com-tranquilidade'
       and i.body_md like '%AeroParking%'
  ) then
    raise exception 'sobrou AeroParking no post GRU Airport';
  end if;

  if (
    select count(*) from public.blog_post
     where slug in (
       'preco-estacionamento-aeroporto-guarulhos-saiba-tudo-aqui',
       'estacionamento-gru-airport-guia-completo-para-parar-seu-carro-com-tranquilidade'
     )
       and body_md like '%estacionamento no Aeroporto de Guarulhos](/estacionamentos/aeroporto-guarulhos)%'
  ) <> 2 then
    raise exception 'a âncora de cabeça não entrou nos dois posts';
  end if;
end
$gru_cabeca$;
