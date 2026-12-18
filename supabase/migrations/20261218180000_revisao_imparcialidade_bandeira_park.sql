-- RASCUNHO para aprovação. NÃO aplicado. Revisão de imparcialidade: menções ao Bandeira Park.
-- Gerado em 18/12/2026 a partir de leitura (somente SELECT) do banco de produção mgaigbezdalbyuqiofcf
-- e das skills em agenciafera/movepark-hub main, commit b92ae055 (seção "Imparcialidade e terceiros"
-- de blogpost-seo-geo e item 10 "Terceiros" de revisar-texto).
-- Última migration aplicada (schema_migrations): 20261218170000.
--
-- O que faz:
--   1. Despublica /blog/bandeira-park-viracopos (is_published = false). O 301 para
--      /estacionamentos/aeroporto-viracopos/bandeira-park já está no worker (BLOG_RETIRED_TO_DESTINATION,
--      commit b92ae055) e já responde em produção.
--   2. Troca o link interno /blog/bandeira-park-viracopos em estacionamento-gratuito-no-aeroporto-de-viracopos
--      pela ficha /estacionamentos/aeroporto-viracopos/bandeira-park.
--   3. Neutraliza alertas de preço ("o site anuncia X, a reserva cobra Y"), tira "sem GPS e cobertura
--      'mista'" e atualiza notas/contagens do Google pelo espelho google_place_snapshot de 13/12/2026
--      (Viracopos 4,1 / 1.403; Confins 4,9 / 174).
--   4. Onde o texto passa a dizer que o Bandeira Park não tem reserva online em parceria com a Movepark,
--      entra o link para o comparador /estacionamentos/<destino>/precos.
--
-- Não mexe em: prospect_location (Tietê 15/30 dias pendente de conferência), faq_i18n (nenhuma tradução
-- com problema), rascunhos despublicados, title/meta/excerpt.
--
-- Trava: cada registro só muda se md5(body_md) ainda for o lido em 18/12/2026; cada replace() confere
-- antes que o trecho antigo aparece exatamente uma vez. Qualquer divergência aborta tudo.
-- updated_at é gravado pelo trigger *_set_updated_at; a publicação no site sai pela fila de rebuild
-- (trigger *_site_rebuild), sem push.

begin;

do $revisao_bp$
declare
  n int;
  v text;
begin
  if not exists (select 1 from public.blog_post where slug = 'bandeira-park-viracopos') then
    raise notice 'revisao bandeira park: banco sem o acervo, nada a fazer';
    return;
  end if;

  -- ── 1. Despublica /blog/bandeira-park-viracopos ───────────────────────────
  update public.blog_post
     set is_published = false
   where slug = 'bandeira-park-viracopos'
     and is_published = true
     and deleted_at is null
     and md5(concat_ws('|', title, excerpt, meta_title, meta_description, ai_summary, body_md)) = '3b616b9cd79d214abfbfcf7a6201f78c';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'bandeira-park-viracopos mudou desde 18/12/2026 ou já está despublicado (% linhas); releia antes', n;
  end if;


  -- ── 2. blog_post estacionamento-gratuito-no-aeroporto-de-viracopos ──
  select body_md into v from public.blog_post where slug = 'estacionamento-gratuito-no-aeroporto-de-viracopos' and deleted_at is null;
  if md5(v) is distinct from '2203678dd846165b5e05946f246a46c5' then
    raise exception 'blog_post estacionamento-gratuito-no-aeroporto-de-viracopos: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$do [Bandeira Park](/blog/bandeira-park-viracopos) e do$t$, ''))) / length($t$do [Bandeira Park](/blog/bandeira-park-viracopos) e do$t$) <> 1 then
    raise exception 'blog_post estacionamento-gratuito-no-aeroporto-de-viracopos: trecho esperado não aparece 1x: %', left($t$do [Bandeira Park](/blog/bandeira-park-viracopos) e do$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$| Descoberta, com reserva online; o site anuncia R$ 18,49 |$t$, ''))) / length($t$| Descoberta, com reserva online; o site anuncia R$ 18,49 |$t$) <> 1 then
    raise exception 'blog_post estacionamento-gratuito-no-aeroporto-de-viracopos: trecho esperado não aparece 1x: %', left($t$| Descoberta, com reserva online; o site anuncia R$ 18,49 |$t$, 80);
  end if;
  update public.blog_post set body_md = replace(replace(v, $t$do [Bandeira Park](/blog/bandeira-park-viracopos) e do$t$, $t$do [Bandeira Park](/estacionamentos/aeroporto-viracopos/bandeira-park) e do$t$), $t$| Descoberta, com reserva online; o site anuncia R$ 18,49 |$t$, $t$| Descoberta, com reserva online |$t$) where slug = 'estacionamento-gratuito-no-aeroporto-de-viracopos' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post estacionamento-gratuito-no-aeroporto-de-viracopos: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'estacionamento-gratuito-no-aeroporto-de-viracopos' and deleted_at is null) <> 'eb9a1a8180929f03203df6012ab3bc82' then
    raise exception 'blog_post estacionamento-gratuito-no-aeroporto-de-viracopos: resultado diferente do revisado';
  end if;

  -- ── 3. blog_post estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica ──
  select body_md into v from public.blog_post where slug = 'estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica' and deleted_at is null;
  if md5(v) is distinct from 'a83d09043933fdcbb62eb97dc77dfce7' then
    raise exception 'blog_post estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$e no caso dos dois primeiros pela reserva para onde o site encaminha, que cobra mais que a tabela anunciada.$t$, ''))) / length($t$e no caso dos dois primeiros pela reserva para onde o site encaminha, que cobra mais que a tabela anunciada.$t$) <> 1 then
    raise exception 'blog_post estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica: trecho esperado não aparece 1x: %', left($t$e no caso dos dois primeiros pela reserva para onde o site encaminha, que cobra mais que a tabela anunciada.$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$### Bandeira Park: o site anuncia uma tabela, a reserva cobra outra$t$, ''))) / length($t$### Bandeira Park: o site anuncia uma tabela, a reserva cobra outra$t$) <> 1 then
    raise exception 'blog_post estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica: trecho esperado não aparece 1x: %', left($t$### Bandeira Park: o site anuncia uma tabela, a reserva cobra outra$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$Também anuncia uma das tabelas mais baixas da região, com diária de R$ 18,49 na vaga descoberta. A reserva, para onde o site encaminha, cobra outra. Na consulta de 27 de novembro de 2026,$t$, ''))) / length($t$Também anuncia uma das tabelas mais baixas da região, com diária de R$ 18,49 na vaga descoberta. A reserva, para onde o site encaminha, cobra outra. Na consulta de 27 de novembro de 2026,$t$) <> 1 then
    raise exception 'blog_post estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica: trecho esperado não aparece 1x: %', left($t$Também anuncia uma das tabelas mais baixas da região, com diária de R$ 18,49 na vaga descoberta. A reserva, para onde o site encaminha, cobra outra. Na consulta de 27 de novembro de 2026,$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$Na coberta, R$ 37,49, R$ 188,93, R$ 350,75 e R$ 388,60. Vale o que a reserva cobra.$t$, ''))) / length($t$Na coberta, R$ 37,49, R$ 188,93, R$ 350,75 e R$ 388,60. Vale o que a reserva cobra.$t$) <> 1 then
    raise exception 'blog_post estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica: trecho esperado não aparece 1x: %', left($t$Na coberta, R$ 37,49, R$ 188,93, R$ 350,75 e R$ 388,60. Vale o que a reserva cobra.$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$a coluna do Bandeira Park é o que a reserva cobrou na consulta de 27 de novembro de 2026, acima da tabela que o site anuncia (R$ 199,65 em 15 dias e R$ 305,40 em 30).$t$, ''))) / length($t$a coluna do Bandeira Park é o que a reserva cobrou na consulta de 27 de novembro de 2026, acima da tabela que o site anuncia (R$ 199,65 em 15 dias e R$ 305,40 em 30).$t$) <> 1 then
    raise exception 'blog_post estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica: trecho esperado não aparece 1x: %', left($t$a coluna do Bandeira Park é o que a reserva cobrou na consulta de 27 de novembro de 2026, acima da tabela que o site anuncia (R$ 199,65 em 15 dias e R$ 305,40 em 30).$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$e o Bandeira Park, no Distrito Industrial, cobra R$ 24,99 na reserva online, embora o site anuncie R$ 18,49.$t$, ''))) / length($t$e o Bandeira Park, no Distrito Industrial, cobra R$ 24,99 na reserva online, embora o site anuncie R$ 18,49.$t$) <> 1 then
    raise exception 'blog_post estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica: trecho esperado não aparece 1x: %', left($t$e o Bandeira Park, no Distrito Industrial, cobra R$ 24,99 na reserva online, embora o site anuncie R$ 18,49.$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$No Bandeira Park, o site anuncia uma escada mais longa, de R$ 18,49 a R$ 7,98, mas a reserva cobra R$ 24,99 na diária avulsa e o equivalente a R$ 10,79 por dia em 30 diárias.$t$, ''))) / length($t$No Bandeira Park, o site anuncia uma escada mais longa, de R$ 18,49 a R$ 7,98, mas a reserva cobra R$ 24,99 na diária avulsa e o equivalente a R$ 10,79 por dia em 30 diárias.$t$) <> 1 then
    raise exception 'blog_post estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica: trecho esperado não aparece 1x: %', left($t$No Bandeira Park, o site anuncia uma escada mais longa, de R$ 18,49 a R$ 7,98, mas a reserva cobra R$ 24,99 na diária avulsa e o equivalente a R$ 10,79 por dia em 30 diárias.$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$Bandeira Park e Multipark valem pela consulta de 27 de novembro de 2026 à reserva para onde o site encaminha, que cobra mais que a tabela anunciada.$t$, ''))) / length($t$Bandeira Park e Multipark valem pela consulta de 27 de novembro de 2026 à reserva para onde o site encaminha, que cobra mais que a tabela anunciada.$t$) <> 1 then
    raise exception 'blog_post estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica: trecho esperado não aparece 1x: %', left($t$Bandeira Park e Multipark valem pela consulta de 27 de novembro de 2026 à reserva para onde o site encaminha, que cobra mais que a tabela anunciada.$t$, 80);
  end if;
  update public.blog_post set body_md = replace(replace(replace(replace(replace(replace(replace(replace(v, $t$e no caso dos dois primeiros pela reserva para onde o site encaminha, que cobra mais que a tabela anunciada.$t$, $t$e, no caso dos dois primeiros, pelos valores da reserva online consultada nessa data.$t$), $t$### Bandeira Park: o site anuncia uma tabela, a reserva cobra outra$t$, $t$### Bandeira Park: preços, traslado e estrutura$t$), $t$Também anuncia uma das tabelas mais baixas da região, com diária de R$ 18,49 na vaga descoberta. A reserva, para onde o site encaminha, cobra outra. Na consulta de 27 de novembro de 2026,$t$, $t$Na consulta de 27 de novembro de 2026,$t$), $t$Na coberta, R$ 37,49, R$ 188,93, R$ 350,75 e R$ 388,60. Vale o que a reserva cobra.$t$, $t$Na coberta, R$ 37,49, R$ 188,93, R$ 350,75 e R$ 388,60. O Bandeira Park não tem reserva online em parceria com a Movepark; os estacionamentos parceiros de Viracopos estão na [tabela de preços de Viracopos](/estacionamentos/aeroporto-viracopos/precos).$t$), $t$a coluna do Bandeira Park é o que a reserva cobrou na consulta de 27 de novembro de 2026, acima da tabela que o site anuncia (R$ 199,65 em 15 dias e R$ 305,40 em 30).$t$, $t$a coluna do Bandeira Park traz os valores da reserva online na consulta de 27 de novembro de 2026.$t$), $t$e o Bandeira Park, no Distrito Industrial, cobra R$ 24,99 na reserva online, embora o site anuncie R$ 18,49.$t$, $t$e o Bandeira Park, no Distrito Industrial, cobra R$ 24,99 na reserva online (consulta de 27/11/2026).$t$), $t$No Bandeira Park, o site anuncia uma escada mais longa, de R$ 18,49 a R$ 7,98, mas a reserva cobra R$ 24,99 na diária avulsa e o equivalente a R$ 10,79 por dia em 30 diárias.$t$, $t$No Bandeira Park, a reserva online consultada em 27 de novembro de 2026 cobrava R$ 24,99 na diária avulsa e o equivalente a R$ 10,79 por dia em 30 diárias.$t$), $t$Bandeira Park e Multipark valem pela consulta de 27 de novembro de 2026 à reserva para onde o site encaminha, que cobra mais que a tabela anunciada.$t$, $t$Bandeira Park e Multipark valem pela consulta de 27 de novembro de 2026 à reserva online.$t$) where slug = 'estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica' and deleted_at is null) <> 'a8733de0c7bb4de6b8783764f0e9712e' then
    raise exception 'blog_post estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica: resultado diferente do revisado';
  end if;

  -- ── 4. blog_post guia-completo-estacionamento-aeroporto-viracopos ──
  select body_md into v from public.blog_post where slug = 'guia-completo-estacionamento-aeroporto-viracopos' and deleted_at is null;
  if md5(v) is distinct from '9077805080fcb82793c0a2d59f626692' then
    raise exception 'blog_post guia-completo-estacionamento-aeroporto-viracopos: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$ (o site do Bandeira Park anuncia valores menores, que a reserva não cobra)$t$, ''))) / length($t$ (o site do Bandeira Park anuncia valores menores, que a reserva não cobra)$t$) <> 1 then
    raise exception 'blog_post guia-completo-estacionamento-aeroporto-viracopos: trecho esperado não aparece 1x: %', left($t$ (o site do Bandeira Park anuncia valores menores, que a reserva não cobra)$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$| Bandeira Park | 3.8 ⭐ | 1.019 | Operador estabelecido |$t$, ''))) / length($t$| Bandeira Park | 3.8 ⭐ | 1.019 | Operador estabelecido |$t$) <> 1 then
    raise exception 'blog_post guia-completo-estacionamento-aeroporto-viracopos: trecho esperado não aparece 1x: %', left($t$| Bandeira Park | 3.8 ⭐ | 1.019 | Operador estabelecido |$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$Você economiza de R$ 423,18 a R$ 507,38 no mês, mas perde GPS e tem cobertura "mista"$t$, ''))) / length($t$Você economiza de R$ 423,18 a R$ 507,38 no mês, mas perde GPS e tem cobertura "mista"$t$) <> 1 then
    raise exception 'blog_post guia-completo-estacionamento-aeroporto-viracopos: trecho esperado não aparece 1x: %', left($t$Você economiza de R$ 423,18 a R$ 507,38 no mês, mas perde GPS e tem cobertura "mista"$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$ (o site anuncia R$ 18,49, mas a reserva não cobra esse valor)$t$, ''))) / length($t$ (o site anuncia R$ 18,49, mas a reserva não cobra esse valor)$t$) <> 1 then
    raise exception 'blog_post guia-completo-estacionamento-aeroporto-viracopos: trecho esperado não aparece 1x: %', left($t$ (o site anuncia R$ 18,49, mas a reserva não cobra esse valor)$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$Mais barato que os dois parceiros, mas sem GPS e cobertura "mista".$t$, ''))) / length($t$Mais barato que os dois parceiros, mas sem GPS e cobertura "mista".$t$) <> 1 then
    raise exception 'blog_post guia-completo-estacionamento-aeroporto-viracopos: trecho esperado não aparece 1x: %', left($t$Mais barato que os dois parceiros, mas sem GPS e cobertura "mista".$t$, 80);
  end if;
  update public.blog_post set body_md = replace(replace(replace(replace(replace(v, $t$ (o site do Bandeira Park anuncia valores menores, que a reserva não cobra)$t$, $t$$t$), $t$| Bandeira Park | 3.8 ⭐ | 1.019 | Operador estabelecido |$t$, $t$| Bandeira Park | 4.1 ⭐ | 1.403 | Google, leitura de 13/12/2026 |$t$), $t$Você economiza de R$ 423,18 a R$ 507,38 no mês, mas perde GPS e tem cobertura "mista"$t$, $t$Você economiza de R$ 423,18 a R$ 507,38 no mês em relação ao Virapark.$t$), $t$ (o site anuncia R$ 18,49, mas a reserva não cobra esse valor)$t$, $t$$t$), $t$Mais barato que os dois parceiros, mas sem GPS e cobertura "mista".$t$, $t$Mais barato que os dois parceiros.$t$) where slug = 'guia-completo-estacionamento-aeroporto-viracopos' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post guia-completo-estacionamento-aeroporto-viracopos: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'guia-completo-estacionamento-aeroporto-viracopos' and deleted_at is null) <> '762f5b77fe98a8801f3bdb3d4ce9fe57' then
    raise exception 'blog_post guia-completo-estacionamento-aeroporto-viracopos: resultado diferente do revisado';
  end if;

  -- ── 5. blog_post como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024 ──
  select body_md into v from public.blog_post where slug = 'como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024' and deleted_at is null;
  if md5(v) is distinct from 'd5f98ee86a3c44876d2c37f5b3ccbc21' then
    raise exception 'blog_post como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$| Reserva online, 1 diária; o site anuncia R$ 18,49 |$t$, ''))) / length($t$| Reserva online, 1 diária; o site anuncia R$ 18,49 |$t$) <> 1 then
    raise exception 'blog_post como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024: trecho esperado não aparece 1x: %', left($t$| Reserva online, 1 diária; o site anuncia R$ 18,49 |$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$Porque o preço que o site anuncia não é o que a reserva cobra. O site publica uma escada agressiva por faixa de dias: R$ 18,49 por dia de 1 a 6 diárias, R$ 13,31 de 7 a 16, R$ 10,18 de 17 a 30 e R$ 7,98 a partir de 31. A reserva, para onde o site encaminha, cobrou R$ 24,99 em 1 diária, R$ 125,93 em 7, R$ 233,87 em 15 e R$ 323,82 em 30, na consulta de 27 de novembro de 2026. Com esses valores, o Ouro Park fica R$ 11,00 abaixo na diária avulsa. E a Aerovalet Viracopos, que cobra de fato a escada de R$ 18,49, fica R$ 32,75 abaixo na semana e R$ 84,20 abaixo no mês.$t$, ''))) / length($t$Porque o preço que o site anuncia não é o que a reserva cobra. O site publica uma escada agressiva por faixa de dias: R$ 18,49 por dia de 1 a 6 diárias, R$ 13,31 de 7 a 16, R$ 10,18 de 17 a 30 e R$ 7,98 a partir de 31. A reserva, para onde o site encaminha, cobrou R$ 24,99 em 1 diária, R$ 125,93 em 7, R$ 233,87 em 15 e R$ 323,82 em 30, na consulta de 27 de novembro de 2026. Com esses valores, o Ouro Park fica R$ 11,00 abaixo na diária avulsa. E a Aerovalet Viracopos, que cobra de fato a escada de R$ 18,49, fica R$ 32,75 abaixo na semana e R$ 84,20 abaixo no mês.$t$) <> 1 then
    raise exception 'blog_post como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024: trecho esperado não aparece 1x: %', left($t$Porque o preço que o site anuncia não é o que a reserva cobra. O site publica uma escada agressiva por faixa de dias: R$ 18,49 por dia de 1 a 6 diárias, R$ 13,31 de 7 a 16, R$ 10,18 de 17 a 30 e R$ 7,98 a partir de 31. A reserva, para onde o site encaminha, cobrou R$ 24,99 em 1 diária, R$ 125,93 em 7, R$ 233,87 em 15 e R$ 323,82 em 30, na consulta de 27 de novembro de 2026. Com esses valores, o Ouro Park fica R$ 11,00 abaixo na diária avulsa. E a Aerovalet Viracopos, que cobra de fato a escada de R$ 18,49, fica R$ 32,75 abaixo na semana e R$ 84,20 abaixo no mês.$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$O caso mais claro é o do Bandeira Park. O site anuncia diária de R$ 18,49 na vaga descoberta com reserva online, e R$ 7,98 por dia a partir de 31 dias. Só que a reserva, para onde o site encaminha, cobrou R$ 24,99 pela diária na consulta de 27 de novembro de 2026, e R$ 125,93 pela semana que o site anuncia por R$ 93,17. Ou seja, nem a diária comum anunciada é a que se paga.$t$, ''))) / length($t$O caso mais claro é o do Bandeira Park. O site anuncia diária de R$ 18,49 na vaga descoberta com reserva online, e R$ 7,98 por dia a partir de 31 dias. Só que a reserva, para onde o site encaminha, cobrou R$ 24,99 pela diária na consulta de 27 de novembro de 2026, e R$ 125,93 pela semana que o site anuncia por R$ 93,17. Ou seja, nem a diária comum anunciada é a que se paga.$t$) <> 1 then
    raise exception 'blog_post como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024: trecho esperado não aparece 1x: %', left($t$O caso mais claro é o do Bandeira Park. O site anuncia diária de R$ 18,49 na vaga descoberta com reserva online, e R$ 7,98 por dia a partir de 31 dias. Só que a reserva, para onde o site encaminha, cobrou R$ 24,99 pela diária na consulta de 27 de novembro de 2026, e R$ 125,93 pela semana que o site anuncia por R$ 93,17. Ou seja, nem a diária comum anunciada é a que se paga.$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$e no Bandeira Park e no Multipark vale a reserva para onde o site encaminha, não a tabela anunciada.$t$, ''))) / length($t$e no Bandeira Park e no Multipark vale a reserva para onde o site encaminha, não a tabela anunciada.$t$) <> 1 then
    raise exception 'blog_post como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024: trecho esperado não aparece 1x: %', left($t$e no Bandeira Park e no Multipark vale a reserva para onde o site encaminha, não a tabela anunciada.$t$, 80);
  end if;
  update public.blog_post set body_md = replace(replace(replace(replace(v, $t$| Reserva online, 1 diária; o site anuncia R$ 18,49 |$t$, $t$| Reserva online, 1 diária |$t$), $t$Porque o preço que o site anuncia não é o que a reserva cobra. O site publica uma escada agressiva por faixa de dias: R$ 18,49 por dia de 1 a 6 diárias, R$ 13,31 de 7 a 16, R$ 10,18 de 17 a 30 e R$ 7,98 a partir de 31. A reserva, para onde o site encaminha, cobrou R$ 24,99 em 1 diária, R$ 125,93 em 7, R$ 233,87 em 15 e R$ 323,82 em 30, na consulta de 27 de novembro de 2026. Com esses valores, o Ouro Park fica R$ 11,00 abaixo na diária avulsa. E a Aerovalet Viracopos, que cobra de fato a escada de R$ 18,49, fica R$ 32,75 abaixo na semana e R$ 84,20 abaixo no mês.$t$, $t$Na consulta de 27 de novembro de 2026, a reserva online do Bandeira Park cobrava R$ 24,99 em 1 diária, R$ 125,93 em 7, R$ 233,87 em 15 e R$ 323,82 em 30, na vaga descoberta. Com esses valores, o Ouro Park fica R$ 11,00 abaixo na diária avulsa, e a Aerovalet Viracopos fica R$ 32,75 abaixo na semana e R$ 84,20 abaixo no mês.$t$), $t$O caso mais claro é o do Bandeira Park. O site anuncia diária de R$ 18,49 na vaga descoberta com reserva online, e R$ 7,98 por dia a partir de 31 dias. Só que a reserva, para onde o site encaminha, cobrou R$ 24,99 pela diária na consulta de 27 de novembro de 2026, e R$ 125,93 pela semana que o site anuncia por R$ 93,17. Ou seja, nem a diária comum anunciada é a que se paga.$t$, $t$No Bandeira Park, por exemplo, a reserva online cobrou R$ 24,99 pela diária e R$ 125,93 pela semana na vaga descoberta, na consulta de 27 de novembro de 2026. O Bandeira Park não tem reserva online em parceria com a Movepark; para comparar os estacionamentos parceiros de Viracopos, veja a [tabela de preços de Viracopos](/estacionamentos/aeroporto-viracopos/precos).$t$), $t$e no Bandeira Park e no Multipark vale a reserva para onde o site encaminha, não a tabela anunciada.$t$, $t$e, no Bandeira Park e no Multipark, valem os valores da reserva online consultada nessa data.$t$) where slug = 'como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024' and deleted_at is null) <> '1d97d12fa5d18139833b7ce0d28acdd1' then
    raise exception 'blog_post como-pagar-mais-barato-no-estacionamento-do-aeroporto-viracopos-em-2024: resultado diferente do revisado';
  end if;

  -- ── 6. blog_post como-funciona-o-estacionamento-do-aeroporto-de-viracopos ──
  select body_md into v from public.blog_post where slug = 'como-funciona-o-estacionamento-do-aeroporto-de-viracopos' and deleted_at is null;
  if md5(v) is distinct from '2fac064b1abaf2f4e91ec8f914d6781a' then
    raise exception 'blog_post como-funciona-o-estacionamento-do-aeroporto-de-viracopos: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$ O site dele anuncia R$ 18,49 a diária, mas a reserva não cobra esse valor.$t$, ''))) / length($t$ O site dele anuncia R$ 18,49 a diária, mas a reserva não cobra esse valor.$t$) <> 1 then
    raise exception 'blog_post como-funciona-o-estacionamento-do-aeroporto-de-viracopos: trecho esperado não aparece 1x: %', left($t$ O site dele anuncia R$ 18,49 a diária, mas a reserva não cobra esse valor.$t$, 80);
  end if;
  update public.blog_post set body_md = replace(v, $t$ O site dele anuncia R$ 18,49 a diária, mas a reserva não cobra esse valor.$t$, $t$$t$) where slug = 'como-funciona-o-estacionamento-do-aeroporto-de-viracopos' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post como-funciona-o-estacionamento-do-aeroporto-de-viracopos: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'como-funciona-o-estacionamento-do-aeroporto-de-viracopos' and deleted_at is null) <> '869813865817b761ff8cf45668516c2c' then
    raise exception 'blog_post como-funciona-o-estacionamento-do-aeroporto-de-viracopos: resultado diferente do revisado';
  end if;

  -- ── 7. blog_post yellow-parking-viracopos ──
  select body_md into v from public.blog_post where slug = 'yellow-parking-viracopos' and deleted_at is null;
  if md5(v) is distinct from 'c83f556019e5d17dc487ce604ebca9d5' then
    raise exception 'blog_post yellow-parking-viracopos: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$Os valores do Bandeira Park são o que a reserva cobra; o site anuncia R$ 18,49 a diária, mas a reserva não cobra esse valor. Como é pacote fechado,$t$, ''))) / length($t$Os valores do Bandeira Park são o que a reserva cobra; o site anuncia R$ 18,49 a diária, mas a reserva não cobra esse valor. Como é pacote fechado,$t$) <> 1 then
    raise exception 'blog_post yellow-parking-viracopos: trecho esperado não aparece 1x: %', left($t$Os valores do Bandeira Park são o que a reserva cobra; o site anuncia R$ 18,49 a diária, mas a reserva não cobra esse valor. Como é pacote fechado,$t$, 80);
  end if;
  update public.blog_post set body_md = replace(v, $t$Os valores do Bandeira Park são o que a reserva cobra; o site anuncia R$ 18,49 a diária, mas a reserva não cobra esse valor. Como é pacote fechado,$t$, $t$Os valores do Bandeira Park são os da reserva online, consultada em 27/11/2026. Como é pacote fechado,$t$) where slug = 'yellow-parking-viracopos' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post yellow-parking-viracopos: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'yellow-parking-viracopos' and deleted_at is null) <> 'f2cefd7afe5b71f168cb01fbb20d8604' then
    raise exception 'blog_post yellow-parking-viracopos: resultado diferente do revisado';
  end if;

  -- ── 8. blog_post_i18n yellow-parking-viracopos [en] ──
  select body_md into v from public.blog_post_i18n where blog_post_id = (select id from public.blog_post where slug = 'yellow-parking-viracopos') and locale = 'en';
  if md5(v) is distinct from '14babe5c27404e8ad02a8f47fec164e5' then
    raise exception 'blog_post_i18n yellow-parking-viracopos [en]: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$Bandeira Park's figures are what its booking system charges; the website advertises R$ 18.49 a day, but the booking does not charge that. Because it is a closed package,$t$, ''))) / length($t$Bandeira Park's figures are what its booking system charges; the website advertises R$ 18.49 a day, but the booking does not charge that. Because it is a closed package,$t$) <> 1 then
    raise exception 'blog_post_i18n yellow-parking-viracopos [en]: trecho esperado não aparece 1x: %', left($t$Bandeira Park's figures are what its booking system charges; the website advertises R$ 18.49 a day, but the booking does not charge that. Because it is a closed package,$t$, 80);
  end if;
  update public.blog_post_i18n set body_md = replace(v, $t$Bandeira Park's figures are what its booking system charges; the website advertises R$ 18.49 a day, but the booking does not charge that. Because it is a closed package,$t$, $t$Bandeira Park's figures are those of its online booking system, checked on 27/11/2026. Because it is a closed package,$t$) where blog_post_id = (select id from public.blog_post where slug = 'yellow-parking-viracopos') and locale = 'en';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post_i18n yellow-parking-viracopos [en]: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post_i18n where blog_post_id = (select id from public.blog_post where slug = 'yellow-parking-viracopos') and locale = 'en') <> '6c7844702cf9948f6b49b9f960b21607' then
    raise exception 'blog_post_i18n yellow-parking-viracopos [en]: resultado diferente do revisado';
  end if;

  -- ── 9. blog_post_i18n yellow-parking-viracopos [es] ──
  select body_md into v from public.blog_post_i18n where blog_post_id = (select id from public.blog_post where slug = 'yellow-parking-viracopos') and locale = 'es';
  if md5(v) is distinct from '8328e1ef4a4715e4e19500b46a59a3a6' then
    raise exception 'blog_post_i18n yellow-parking-viracopos [es]: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$Los valores del Bandeira Park son lo que cobra la reserva; el sitio anuncia R$ 18,49 la diaria, pero la reserva no cobra ese valor. Como es paquete cerrado,$t$, ''))) / length($t$Los valores del Bandeira Park son lo que cobra la reserva; el sitio anuncia R$ 18,49 la diaria, pero la reserva no cobra ese valor. Como es paquete cerrado,$t$) <> 1 then
    raise exception 'blog_post_i18n yellow-parking-viracopos [es]: trecho esperado não aparece 1x: %', left($t$Los valores del Bandeira Park son lo que cobra la reserva; el sitio anuncia R$ 18,49 la diaria, pero la reserva no cobra ese valor. Como es paquete cerrado,$t$, 80);
  end if;
  update public.blog_post_i18n set body_md = replace(v, $t$Los valores del Bandeira Park son lo que cobra la reserva; el sitio anuncia R$ 18,49 la diaria, pero la reserva no cobra ese valor. Como es paquete cerrado,$t$, $t$Los valores del Bandeira Park son los de la reserva en línea, consultada el 27/11/2026. Como es paquete cerrado,$t$) where blog_post_id = (select id from public.blog_post where slug = 'yellow-parking-viracopos') and locale = 'es';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post_i18n yellow-parking-viracopos [es]: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post_i18n where blog_post_id = (select id from public.blog_post where slug = 'yellow-parking-viracopos') and locale = 'es') <> 'e04304dbb84ac8ca9cdcf1dd3d0f1ff0' then
    raise exception 'blog_post_i18n yellow-parking-viracopos [es]: resultado diferente do revisado';
  end if;

  -- ── 10. blog_post quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 ──
  select body_md into v from public.blog_post where slug = 'quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024' and deleted_at is null;
  if md5(v) is distinct from '96889177d88e1b1b8efbd5a1e8332caa' then
    raise exception 'blog_post quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$| reserva do pátio, consulta de 27/11/2026, acima do que o site anuncia |$t$, ''))) / length($t$| reserva do pátio, consulta de 27/11/2026, acima do que o site anuncia |$t$) <> 1 then
    raise exception 'blog_post quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024: trecho esperado não aparece 1x: %', left($t$| reserva do pátio, consulta de 27/11/2026, acima do que o site anuncia |$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$| Avaliações no Google | 3.692, nota 4,0 | sem perfil com nota |$t$, ''))) / length($t$| Avaliações no Google | 3.692, nota 4,0 | sem perfil com nota |$t$) <> 1 then
    raise exception 'blog_post quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024: trecho esperado não aparece 1x: %', left($t$| Avaliações no Google | 3.692, nota 4,0 | sem perfil com nota |$t$, 80);
  end if;
  update public.blog_post set body_md = replace(replace(v, $t$| reserva do pátio, consulta de 27/11/2026, acima do que o site anuncia |$t$, $t$| reserva do pátio, consulta de 27/11/2026 |$t$), $t$| Avaliações no Google | 3.692, nota 4,0 | sem perfil com nota |$t$, $t$| Avaliações no Google | 3.692, nota 4,0 | 1.403, nota 4,1 (13/12/2026) |$t$) where slug = 'quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024' and deleted_at is null) <> '21e2f93951676d7d51f3023e0cabe0e8' then
    raise exception 'blog_post quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024: resultado diferente do revisado';
  end if;

  -- ── 11. blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [en] ──
  select body_md into v from public.blog_post_i18n where blog_post_id = (select id from public.blog_post where slug = 'quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024') and locale = 'en';
  if md5(v) is distinct from '61319e0ffc83cce441a23a265edca85e' then
    raise exception 'blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [en]: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$Bandeira Park, which used to lead this ranking, advertises R$ 18.49 and R$ 93.17 on its site, but its booking system charged R$ 24.99 for a day and R$ 125.93 for the week in the same check.$t$, ''))) / length($t$Bandeira Park, which used to lead this ranking, advertises R$ 18.49 and R$ 93.17 on its site, but its booking system charged R$ 24.99 for a day and R$ 125.93 for the week in the same check.$t$) <> 1 then
    raise exception 'blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [en]: trecho esperado não aparece 1x: %', left($t$Bandeira Park, which used to lead this ranking, advertises R$ 18.49 and R$ 93.17 on its site, but its booking system charged R$ 24.99 for a day and R$ 125.93 for the week in the same check.$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$| Bandeira Park | 2.89 km | R$ 24.99 | R$ 125.93 | Uncovered | no rating |$t$, ''))) / length($t$| Bandeira Park | 2.89 km | R$ 24.99 | R$ 125.93 | Uncovered | no rating |$t$) <> 1 then
    raise exception 'blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [en]: trecho esperado não aparece 1x: %', left($t$| Bandeira Park | 2.89 km | R$ 24.99 | R$ 125.93 | Uncovered | no rating |$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$| Bandeira Park | no rating | no rating | Yes |$t$, ''))) / length($t$| Bandeira Park | no rating | no rating | Yes |$t$) <> 1 then
    raise exception 'blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [en]: trecho esperado não aparece 1x: %', left($t$| Bandeira Park | no rating | no rating | Yes |$t$, 80);
  end if;
  update public.blog_post_i18n set body_md = replace(replace(replace(v, $t$Bandeira Park, which used to lead this ranking, advertises R$ 18.49 and R$ 93.17 on its site, but its booking system charged R$ 24.99 for a day and R$ 125.93 for the week in the same check.$t$, $t$Bandeira Park's booking system charged R$ 24.99 for a day and R$ 125.93 for the week in the same check.$t$), $t$| Bandeira Park | 2.89 km | R$ 24.99 | R$ 125.93 | Uncovered | no rating |$t$, $t$| Bandeira Park | 2.89 km | R$ 24.99 | R$ 125.93 | Uncovered | 4.1 (1,403) |$t$), $t$| Bandeira Park | no rating | no rating | Yes |$t$, $t$| Bandeira Park | 4.1 | 1,403 | Yes |$t$) where blog_post_id = (select id from public.blog_post where slug = 'quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024') and locale = 'en';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [en]: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post_i18n where blog_post_id = (select id from public.blog_post where slug = 'quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024') and locale = 'en') <> '1011bf9009a148d2c980b6194f3d10e4' then
    raise exception 'blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [en]: resultado diferente do revisado';
  end if;

  -- ── 12. blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [es] ──
  select body_md into v from public.blog_post_i18n where blog_post_id = (select id from public.blog_post where slug = 'quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024') and locale = 'es';
  if md5(v) is distinct from '1487737b7f2df339e89f727a762b0f7f' then
    raise exception 'blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [es]: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$Bandeira Park, que antes lideraba este ranking, anuncia R$ 18,49 y R$ 93,17 en su sitio, pero su sistema de reservas cobró R$ 24,99 por un día y R$ 125,93 por la semana en la misma consulta.$t$, ''))) / length($t$Bandeira Park, que antes lideraba este ranking, anuncia R$ 18,49 y R$ 93,17 en su sitio, pero su sistema de reservas cobró R$ 24,99 por un día y R$ 125,93 por la semana en la misma consulta.$t$) <> 1 then
    raise exception 'blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [es]: trecho esperado não aparece 1x: %', left($t$Bandeira Park, que antes lideraba este ranking, anuncia R$ 18,49 y R$ 93,17 en su sitio, pero su sistema de reservas cobró R$ 24,99 por un día y R$ 125,93 por la semana en la misma consulta.$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$| Bandeira Park | 2,89 km | R$ 24,99 | R$ 125,93 | Descubierta | sin nota |$t$, ''))) / length($t$| Bandeira Park | 2,89 km | R$ 24,99 | R$ 125,93 | Descubierta | sin nota |$t$) <> 1 then
    raise exception 'blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [es]: trecho esperado não aparece 1x: %', left($t$| Bandeira Park | 2,89 km | R$ 24,99 | R$ 125,93 | Descubierta | sin nota |$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$| Bandeira Park | sin nota | sin nota | Sí |$t$, ''))) / length($t$| Bandeira Park | sin nota | sin nota | Sí |$t$) <> 1 then
    raise exception 'blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [es]: trecho esperado não aparece 1x: %', left($t$| Bandeira Park | sin nota | sin nota | Sí |$t$, 80);
  end if;
  update public.blog_post_i18n set body_md = replace(replace(replace(v, $t$Bandeira Park, que antes lideraba este ranking, anuncia R$ 18,49 y R$ 93,17 en su sitio, pero su sistema de reservas cobró R$ 24,99 por un día y R$ 125,93 por la semana en la misma consulta.$t$, $t$El sistema de reservas de Bandeira Park cobró R$ 24,99 por un día y R$ 125,93 por la semana en la misma consulta.$t$), $t$| Bandeira Park | 2,89 km | R$ 24,99 | R$ 125,93 | Descubierta | sin nota |$t$, $t$| Bandeira Park | 2,89 km | R$ 24,99 | R$ 125,93 | Descubierta | 4,1 (1.403) |$t$), $t$| Bandeira Park | sin nota | sin nota | Sí |$t$, $t$| Bandeira Park | 4,1 | 1.403 | Sí |$t$) where blog_post_id = (select id from public.blog_post where slug = 'quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024') and locale = 'es';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [es]: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post_i18n where blog_post_id = (select id from public.blog_post where slug = 'quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024') and locale = 'es') <> '61c8318f83968c003f6169c2ba43113e' then
    raise exception 'blog_post_i18n quais-os-melhores-estacionamentos-do-aeroporto-viracopos-em-2024 [es]: resultado diferente do revisado';
  end if;

  -- ── 13. blog_post e-seguro-deixar-o-carro-no-aeroporto-de-viracopos ──
  select body_md into v from public.blog_post where slug = 'e-seguro-deixar-o-carro-no-aeroporto-de-viracopos' and deleted_at is null;
  if md5(v) is distinct from 'a7ae667c111036d4b64ca4facc90b97b' then
    raise exception 'blog_post e-seguro-deixar-o-carro-no-aeroporto-de-viracopos: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$| Bandeira Park | 2,9 km | 3,9 | 1.003 | 10/09/2026 |$t$, ''))) / length($t$| Bandeira Park | 2,9 km | 3,9 | 1.003 | 10/09/2026 |$t$) <> 1 then
    raise exception 'blog_post e-seguro-deixar-o-carro-no-aeroporto-de-viracopos: trecho esperado não aparece 1x: %', left($t$| Bandeira Park | 2,9 km | 3,9 | 1.003 | 10/09/2026 |$t$, 80);
  end if;
  update public.blog_post set body_md = replace(v, $t$| Bandeira Park | 2,9 km | 3,9 | 1.003 | 10/09/2026 |$t$, $t$| Bandeira Park | 2,9 km | 4,1 | 1.403 | 13/12/2026 |$t$) where slug = 'e-seguro-deixar-o-carro-no-aeroporto-de-viracopos' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post e-seguro-deixar-o-carro-no-aeroporto-de-viracopos: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'e-seguro-deixar-o-carro-no-aeroporto-de-viracopos' and deleted_at is null) <> 'beb427dc516b87cfea005c95dc86124a' then
    raise exception 'blog_post e-seguro-deixar-o-carro-no-aeroporto-de-viracopos: resultado diferente do revisado';
  end if;

  -- ── 14. blog_post_i18n e-seguro-deixar-o-carro-no-aeroporto-de-viracopos [en] ──
  select body_md into v from public.blog_post_i18n where blog_post_id = (select id from public.blog_post where slug = 'e-seguro-deixar-o-carro-no-aeroporto-de-viracopos') and locale = 'en';
  if md5(v) is distinct from 'c59a0a2de10cb08700c2e3f9209144ed' then
    raise exception 'blog_post_i18n e-seguro-deixar-o-carro-no-aeroporto-de-viracopos [en]: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$| Bandeira Park | 2.9 km | 3.9 | 1,003 | 10/09/2026 |$t$, ''))) / length($t$| Bandeira Park | 2.9 km | 3.9 | 1,003 | 10/09/2026 |$t$) <> 1 then
    raise exception 'blog_post_i18n e-seguro-deixar-o-carro-no-aeroporto-de-viracopos [en]: trecho esperado não aparece 1x: %', left($t$| Bandeira Park | 2.9 km | 3.9 | 1,003 | 10/09/2026 |$t$, 80);
  end if;
  update public.blog_post_i18n set body_md = replace(v, $t$| Bandeira Park | 2.9 km | 3.9 | 1,003 | 10/09/2026 |$t$, $t$| Bandeira Park | 2.9 km | 4.1 | 1,403 | 13/12/2026 |$t$) where blog_post_id = (select id from public.blog_post where slug = 'e-seguro-deixar-o-carro-no-aeroporto-de-viracopos') and locale = 'en';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post_i18n e-seguro-deixar-o-carro-no-aeroporto-de-viracopos [en]: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post_i18n where blog_post_id = (select id from public.blog_post where slug = 'e-seguro-deixar-o-carro-no-aeroporto-de-viracopos') and locale = 'en') <> 'dce7361b81ed4e8769c2b7c1aea25a48' then
    raise exception 'blog_post_i18n e-seguro-deixar-o-carro-no-aeroporto-de-viracopos [en]: resultado diferente do revisado';
  end if;

  -- ── 15. blog_post_i18n e-seguro-deixar-o-carro-no-aeroporto-de-viracopos [es] ──
  select body_md into v from public.blog_post_i18n where blog_post_id = (select id from public.blog_post where slug = 'e-seguro-deixar-o-carro-no-aeroporto-de-viracopos') and locale = 'es';
  if md5(v) is distinct from '61122c2835adb238017bbba562b307cc' then
    raise exception 'blog_post_i18n e-seguro-deixar-o-carro-no-aeroporto-de-viracopos [es]: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$| Bandeira Park | 2,9 km | 3,9 | 1.003 | 10/09/2026 |$t$, ''))) / length($t$| Bandeira Park | 2,9 km | 3,9 | 1.003 | 10/09/2026 |$t$) <> 1 then
    raise exception 'blog_post_i18n e-seguro-deixar-o-carro-no-aeroporto-de-viracopos [es]: trecho esperado não aparece 1x: %', left($t$| Bandeira Park | 2,9 km | 3,9 | 1.003 | 10/09/2026 |$t$, 80);
  end if;
  update public.blog_post_i18n set body_md = replace(v, $t$| Bandeira Park | 2,9 km | 3,9 | 1.003 | 10/09/2026 |$t$, $t$| Bandeira Park | 2,9 km | 4,1 | 1.403 | 13/12/2026 |$t$) where blog_post_id = (select id from public.blog_post where slug = 'e-seguro-deixar-o-carro-no-aeroporto-de-viracopos') and locale = 'es';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post_i18n e-seguro-deixar-o-carro-no-aeroporto-de-viracopos [es]: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post_i18n where blog_post_id = (select id from public.blog_post where slug = 'e-seguro-deixar-o-carro-no-aeroporto-de-viracopos') and locale = 'es') <> '8bf040dbc677a23fec1e310b4eaac4ad' then
    raise exception 'blog_post_i18n e-seguro-deixar-o-carro-no-aeroporto-de-viracopos [es]: resultado diferente do revisado';
  end if;

  -- ── 16. blog_post garageinn-viracopos ──
  select body_md into v from public.blog_post where slug = 'garageinn-viracopos' and deleted_at is null;
  if md5(v) is distinct from '0a6c4f5d78c81c0ebf4fefd86ab8ce31' then
    raise exception 'blog_post garageinn-viracopos: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$| Bandeira Park | 3,9 | 1.003 | 8/9/2026 |$t$, ''))) / length($t$| Bandeira Park | 3,9 | 1.003 | 8/9/2026 |$t$) <> 1 then
    raise exception 'blog_post garageinn-viracopos: trecho esperado não aparece 1x: %', left($t$| Bandeira Park | 3,9 | 1.003 | 8/9/2026 |$t$, 80);
  end if;
  update public.blog_post set body_md = replace(v, $t$| Bandeira Park | 3,9 | 1.003 | 8/9/2026 |$t$, $t$| Bandeira Park | 4,1 | 1.403 | 13/12/2026 |$t$) where slug = 'garageinn-viracopos' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post garageinn-viracopos: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'garageinn-viracopos' and deleted_at is null) <> '8c722f9d1b8e75585b2c89e7dbaab06b' then
    raise exception 'blog_post garageinn-viracopos: resultado diferente do revisado';
  end if;

  -- ── 17. blog_post virapark-viracopos ──
  select body_md into v from public.blog_post where slug = 'virapark-viracopos' and deleted_at is null;
  if md5(v) is distinct from '6e6b65cbaff81502a0279a5b1daf8e82' then
    raise exception 'blog_post virapark-viracopos: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$| Bandeira Park | 3,9 | 1.003 | 8/9/2026 |$t$, ''))) / length($t$| Bandeira Park | 3,9 | 1.003 | 8/9/2026 |$t$) <> 1 then
    raise exception 'blog_post virapark-viracopos: trecho esperado não aparece 1x: %', left($t$| Bandeira Park | 3,9 | 1.003 | 8/9/2026 |$t$, 80);
  end if;
  update public.blog_post set body_md = replace(v, $t$| Bandeira Park | 3,9 | 1.003 | 8/9/2026 |$t$, $t$| Bandeira Park | 4,1 | 1.403 | 13/12/2026 |$t$) where slug = 'virapark-viracopos' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post virapark-viracopos: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'virapark-viracopos' and deleted_at is null) <> '8310402370b158924423125b863df6e9' then
    raise exception 'blog_post virapark-viracopos: resultado diferente do revisado';
  end if;

  -- ── 18. blog_post top-3-estacionamentos-do-aeroporto-de-confins ──
  select body_md into v from public.blog_post where slug = 'top-3-estacionamentos-do-aeroporto-de-confins' and deleted_at is null;
  if md5(v) is distinct from 'e85672b838821a861dc05b37352d0ac4' then
    raise exception 'blog_post top-3-estacionamentos-do-aeroporto-de-confins: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$| Bandeira Park | 9,79 km | R$ 24,99, descoberta | sem volume ainda |$t$, ''))) / length($t$| Bandeira Park | 9,79 km | R$ 24,99, descoberta | sem volume ainda |$t$) <> 1 then
    raise exception 'blog_post top-3-estacionamentos-do-aeroporto-de-confins: trecho esperado não aparece 1x: %', left($t$| Bandeira Park | 9,79 km | R$ 24,99, descoberta | sem volume ainda |$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$O Bandeira Park abriu em 1º de outubro e ainda tem uma avaliação só, pouco para a nota dizer alguma coisa.$t$, ''))) / length($t$O Bandeira Park abriu em 1º de outubro e ainda tem uma avaliação só, pouco para a nota dizer alguma coisa.$t$) <> 1 then
    raise exception 'blog_post top-3-estacionamentos-do-aeroporto-de-confins: trecho esperado não aparece 1x: %', left($t$O Bandeira Park abriu em 1º de outubro e ainda tem uma avaliação só, pouco para a nota dizer alguma coisa.$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$3. **Confiar no anúncio sem abrir a tabela.** O Bandeira Park anuncia R$ 18,49 num site e cobra R$ 24,99 no outro, sem cupom. Confira o valor na tela de pagamento.$t$, ''))) / length($t$3. **Confiar no anúncio sem abrir a tabela.** O Bandeira Park anuncia R$ 18,49 num site e cobra R$ 24,99 no outro, sem cupom. Confira o valor na tela de pagamento.$t$) <> 1 then
    raise exception 'blog_post top-3-estacionamentos-do-aeroporto-de-confins: trecho esperado não aparece 1x: %', left($t$3. **Confiar no anúncio sem abrir a tabela.** O Bandeira Park anuncia R$ 18,49 num site e cobra R$ 24,99 no outro, sem cupom. Confira o valor na tela de pagamento.$t$, 80);
  end if;
  update public.blog_post set body_md = replace(replace(replace(v, $t$| Bandeira Park | 9,79 km | R$ 24,99, descoberta | sem volume ainda |$t$, $t$| Bandeira Park | 9,79 km | R$ 24,99, descoberta | 4,9 (174), 13/12/2026 |$t$), $t$O Bandeira Park abriu em 1º de outubro e ainda tem uma avaliação só, pouco para a nota dizer alguma coisa.$t$, $t$O Bandeira Park abriu em 1º de outubro de 2026; na leitura do Google de 13/12/2026, tinha nota 4,9 em 174 avaliações.$t$), $t$3. **Confiar no anúncio sem abrir a tabela.** O Bandeira Park anuncia R$ 18,49 num site e cobra R$ 24,99 no outro, sem cupom. Confira o valor na tela de pagamento.$t$, $t$3. **Fechar sem conferir o total do período.** No Bandeira Park, esta página usa R$ 24,99 na diária da vaga descoberta, valor do sistema de reserva em 07/10/2026. Confira o valor na tela de pagamento.$t$) where slug = 'top-3-estacionamentos-do-aeroporto-de-confins' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post top-3-estacionamentos-do-aeroporto-de-confins: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'top-3-estacionamentos-do-aeroporto-de-confins' and deleted_at is null) <> 'fa805dedf334f93e303b40b6766d1034' then
    raise exception 'blog_post top-3-estacionamentos-do-aeroporto-de-confins: resultado diferente do revisado';
  end if;

  -- ── 19. blog_post guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins ──
  select body_md into v from public.blog_post where slug = 'guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins' and deleted_at is null;
  if md5(v) is distinct from '89364e03075996a358271b3912595e15' then
    raise exception 'blog_post guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$| Bandeira Park | 9,79 km | MG-010, km 26,5, Vespasiano | ❌ Não | sem volume ainda | 1 |$t$, ''))) / length($t$| Bandeira Park | 9,79 km | MG-010, km 26,5, Vespasiano | ❌ Não | sem volume ainda | 1 |$t$) <> 1 then
    raise exception 'blog_post guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins: trecho esperado não aparece 1x: %', left($t$| Bandeira Park | 9,79 km | MG-010, km 26,5, Vespasiano | ❌ Não | sem volume ainda | 1 |$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$O Bandeira Park abriu em 1º de outubro de 2026 e ainda não tem avaliações suficientes para a nota dizer alguma coisa.$t$, ''))) / length($t$O Bandeira Park abriu em 1º de outubro de 2026 e ainda não tem avaliações suficientes para a nota dizer alguma coisa.$t$) <> 1 then
    raise exception 'blog_post guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins: trecho esperado não aparece 1x: %', left($t$O Bandeira Park abriu em 1º de outubro de 2026 e ainda não tem avaliações suficientes para a nota dizer alguma coisa.$t$, 80);
  end if;
  update public.blog_post set body_md = replace(replace(v, $t$| Bandeira Park | 9,79 km | MG-010, km 26,5, Vespasiano | ❌ Não | sem volume ainda | 1 |$t$, $t$| Bandeira Park | 9,79 km | MG-010, km 26,5, Vespasiano | ❌ Não | 4,9 (13/12/2026) | 174 |$t$), $t$O Bandeira Park abriu em 1º de outubro de 2026 e ainda não tem avaliações suficientes para a nota dizer alguma coisa.$t$, $t$O Bandeira Park abriu em 1º de outubro de 2026; na leitura do Google de 13/12/2026, tinha nota 4,9 em 174 avaliações.$t$) where slug = 'guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins' and deleted_at is null) <> '67edcbb932cc8bc237c79f3dbfbdc715' then
    raise exception 'blog_post guia-completo-dos-estacionamentos-proximos-ao-aeoroporto-de-confins: resultado diferente do revisado';
  end if;

  -- ── 20. blog_post guia-completo-estacionamento-aeroporto-confins ──
  select body_md into v from public.blog_post where slug = 'guia-completo-estacionamento-aeroporto-confins' and deleted_at is null;
  if md5(v) is distinct from 'e2555f6843685605a8c327a0249e21ea' then
    raise exception 'blog_post guia-completo-estacionamento-aeroporto-confins: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$Além disso, os sites da marca anunciam diárias menores, que dependem de cupom ou que o sistema de reserva não cobra. A tabela usa o valor do sistema de reserva.$t$, ''))) / length($t$Além disso, os sites da marca anunciam diárias menores, que dependem de cupom ou que o sistema de reserva não cobra. A tabela usa o valor do sistema de reserva.$t$) <> 1 then
    raise exception 'blog_post guia-completo-estacionamento-aeroporto-confins: trecho esperado não aparece 1x: %', left($t$Além disso, os sites da marca anunciam diárias menores, que dependem de cupom ou que o sistema de reserva não cobra. A tabela usa o valor do sistema de reserva.$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$| Bandeira Park | 4,9 | 112 |$t$, ''))) / length($t$| Bandeira Park | 4,9 | 112 |$t$) <> 1 then
    raise exception 'blog_post guia-completo-estacionamento-aeroporto-confins: trecho esperado não aparece 1x: %', left($t$| Bandeira Park | 4,9 | 112 |$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$Um 4,9 com 112 avaliações, como o do Bandeira Park, aberto em 01/10/2026, ainda pode mudar bastante com as próximas cem.$t$, ''))) / length($t$Um 4,9 com 112 avaliações, como o do Bandeira Park, aberto em 01/10/2026, ainda pode mudar bastante com as próximas cem.$t$) <> 1 then
    raise exception 'blog_post guia-completo-estacionamento-aeroporto-confins: trecho esperado não aparece 1x: %', left($t$Um 4,9 com 112 avaliações, como o do Bandeira Park, aberto em 01/10/2026, ainda pode mudar bastante com as próximas cem.$t$, 80);
  end if;
  update public.blog_post set body_md = replace(replace(replace(v, $t$Além disso, os sites da marca anunciam diárias menores, que dependem de cupom ou que o sistema de reserva não cobra. A tabela usa o valor do sistema de reserva.$t$, $t$A tabela usa o valor do sistema de reserva.$t$), $t$| Bandeira Park | 4,9 | 112 |$t$, $t$| Bandeira Park | 4,9 | 174 |$t$), $t$Um 4,9 com 112 avaliações, como o do Bandeira Park, aberto em 01/10/2026, ainda pode mudar bastante com as próximas cem.$t$, $t$Um 4,9 com 174 avaliações, como o do Bandeira Park na leitura do Google de 13/12/2026 (aberto em 01/10/2026), ainda pode mudar com as próximas avaliações.$t$) where slug = 'guia-completo-estacionamento-aeroporto-confins' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post guia-completo-estacionamento-aeroporto-confins: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'guia-completo-estacionamento-aeroporto-confins' and deleted_at is null) <> 'd9062f06db3175cfc7d2895ad998f2f1' then
    raise exception 'blog_post guia-completo-estacionamento-aeroporto-confins: resultado diferente do revisado';
  end if;

  -- ── 21. blog_post preco-do-estacionamento-no-aeroporto-de-confins ──
  select body_md into v from public.blog_post where slug = 'preco-do-estacionamento-no-aeroporto-de-confins' and deleted_at is null;
  if md5(v) is distinct from 'acce3576a099934fdc11eb1e992bc4c5' then
    raise exception 'blog_post preco-do-estacionamento-no-aeroporto-de-confins: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$O Bandeira Park pede um cuidado a mais. Os dois sites dele divergem: o bandeirapark.com.br anuncia R$ 18,49 por dia de 1 a 6 dias, e o sistema onde a reserva fecha, o bandeirapark.online, cobra R$ 24,99 na descoberta, sem cupom. Na mesma página aparece ainda a diária de R$ 7,98, que depende do cupom BP26. A tabela usa o valor do sistema de reserva sem cupom, porque é o que aparece na hora de pagar.$t$, ''))) / length($t$O Bandeira Park pede um cuidado a mais. Os dois sites dele divergem: o bandeirapark.com.br anuncia R$ 18,49 por dia de 1 a 6 dias, e o sistema onde a reserva fecha, o bandeirapark.online, cobra R$ 24,99 na descoberta, sem cupom. Na mesma página aparece ainda a diária de R$ 7,98, que depende do cupom BP26. A tabela usa o valor do sistema de reserva sem cupom, porque é o que aparece na hora de pagar.$t$) <> 1 then
    raise exception 'blog_post preco-do-estacionamento-no-aeroporto-de-confins: trecho esperado não aparece 1x: %', left($t$O Bandeira Park pede um cuidado a mais. Os dois sites dele divergem: o bandeirapark.com.br anuncia R$ 18,49 por dia de 1 a 6 dias, e o sistema onde a reserva fecha, o bandeirapark.online, cobra R$ 24,99 na descoberta, sem cupom. Na mesma página aparece ainda a diária de R$ 7,98, que depende do cupom BP26. A tabela usa o valor do sistema de reserva sem cupom, porque é o que aparece na hora de pagar.$t$, 80);
  end if;
  if (length(v) - length(replace(v, $t$5. **Usar o número do anúncio.** No Bandeira Park, o anúncio de R$ 18,49 e o de R$ 7,98 não são o que o sistema cobra sem cupom. Confira o valor na tela de pagamento antes de fechar.$t$, ''))) / length($t$5. **Usar o número do anúncio.** No Bandeira Park, o anúncio de R$ 18,49 e o de R$ 7,98 não são o que o sistema cobra sem cupom. Confira o valor na tela de pagamento antes de fechar.$t$) <> 1 then
    raise exception 'blog_post preco-do-estacionamento-no-aeroporto-de-confins: trecho esperado não aparece 1x: %', left($t$5. **Usar o número do anúncio.** No Bandeira Park, o anúncio de R$ 18,49 e o de R$ 7,98 não são o que o sistema cobra sem cupom. Confira o valor na tela de pagamento antes de fechar.$t$, 80);
  end if;
  update public.blog_post set body_md = replace(replace(v, $t$O Bandeira Park pede um cuidado a mais. Os dois sites dele divergem: o bandeirapark.com.br anuncia R$ 18,49 por dia de 1 a 6 dias, e o sistema onde a reserva fecha, o bandeirapark.online, cobra R$ 24,99 na descoberta, sem cupom. Na mesma página aparece ainda a diária de R$ 7,98, que depende do cupom BP26. A tabela usa o valor do sistema de reserva sem cupom, porque é o que aparece na hora de pagar.$t$, $t$No Bandeira Park, a tabela desta página usa R$ 24,99 na diária da vaga descoberta, valor do sistema de reserva do operador em 07/10/2026, sem cupom.$t$), $t$5. **Usar o número do anúncio.** No Bandeira Park, o anúncio de R$ 18,49 e o de R$ 7,98 não são o que o sistema cobra sem cupom. Confira o valor na tela de pagamento antes de fechar.$t$, $t$5. **Fechar sem conferir o total do período.** No Bandeira Park, esta página usa R$ 24,99 na diária da vaga descoberta, valor do sistema de reserva em 07/10/2026. Confira o valor na tela de pagamento antes de fechar.$t$) where slug = 'preco-do-estacionamento-no-aeroporto-de-confins' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post preco-do-estacionamento-no-aeroporto-de-confins: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'preco-do-estacionamento-no-aeroporto-de-confins' and deleted_at is null) <> 'e1a2550aa778496ba53f15c21dd0f5a8' then
    raise exception 'blog_post preco-do-estacionamento-no-aeroporto-de-confins: resultado diferente do revisado';
  end if;

  -- ── 22. blog_post estacionamento-mais-barato-no-aeroporto-de-confins ──
  select body_md into v from public.blog_post where slug = 'estacionamento-mais-barato-no-aeroporto-de-confins' and deleted_at is null;
  if md5(v) is distinct from '8504daae7b30a965f9ae3610b5b58cb5' then
    raise exception 'blog_post estacionamento-mais-barato-no-aeroporto-de-confins: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$O cupom do Bandeira Park pede leitura atenta. A página de Confins anuncia diária a partir de R$ 7,98 com o cupom, e o bandeirapark.com.br anuncia R$ 18,49 de 1 a 6 dias. Sem cupom, o sistema onde a reserva fecha cobra R$ 24,99 na descoberta, e é esse o valor desta página. O cupom e o anúncio de R$ 18,49 não aparecem na tabela de preço publicada no sistema de reserva.$t$, ''))) / length($t$O cupom do Bandeira Park pede leitura atenta. A página de Confins anuncia diária a partir de R$ 7,98 com o cupom, e o bandeirapark.com.br anuncia R$ 18,49 de 1 a 6 dias. Sem cupom, o sistema onde a reserva fecha cobra R$ 24,99 na descoberta, e é esse o valor desta página. O cupom e o anúncio de R$ 18,49 não aparecem na tabela de preço publicada no sistema de reserva.$t$) <> 1 then
    raise exception 'blog_post estacionamento-mais-barato-no-aeroporto-de-confins: trecho esperado não aparece 1x: %', left($t$O cupom do Bandeira Park pede leitura atenta. A página de Confins anuncia diária a partir de R$ 7,98 com o cupom, e o bandeirapark.com.br anuncia R$ 18,49 de 1 a 6 dias. Sem cupom, o sistema onde a reserva fecha cobra R$ 24,99 na descoberta, e é esse o valor desta página. O cupom e o anúncio de R$ 18,49 não aparecem na tabela de preço publicada no sistema de reserva.$t$, 80);
  end if;
  update public.blog_post set body_md = replace(v, $t$O cupom do Bandeira Park pede leitura atenta. A página de Confins anuncia diária a partir de R$ 7,98 com o cupom, e o bandeirapark.com.br anuncia R$ 18,49 de 1 a 6 dias. Sem cupom, o sistema onde a reserva fecha cobra R$ 24,99 na descoberta, e é esse o valor desta página. O cupom e o anúncio de R$ 18,49 não aparecem na tabela de preço publicada no sistema de reserva.$t$, $t$No Bandeira Park, esta página usa R$ 24,99 na diária da vaga descoberta, valor do sistema de reserva em 07/10/2026, sem cupom. O Bandeira Park não tem reserva online em parceria com a Movepark; para comparar os estacionamentos parceiros de Confins, veja a [tabela de preços de Confins](/estacionamentos/aeroporto-confins/precos).$t$) where slug = 'estacionamento-mais-barato-no-aeroporto-de-confins' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'blog_post estacionamento-mais-barato-no-aeroporto-de-confins: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.blog_post where slug = 'estacionamento-mais-barato-no-aeroporto-de-confins' and deleted_at is null) <> '3ca7ed8249d072e5f9ce09e60ffdc076' then
    raise exception 'blog_post estacionamento-mais-barato-no-aeroporto-de-confins: resultado diferente do revisado';
  end if;

  -- ── 23. faq quanto-custa-estacionar-no-aeroporto-de-viracopos ──
  select body_md into v from public.faq where slug = 'quanto-custa-estacionar-no-aeroporto-de-viracopos' and deleted_at is null;
  if md5(v) is distinct from '336247569a54c390f75466d0dfd6d481' then
    raise exception 'faq quanto-custa-estacionar-no-aeroporto-de-viracopos: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$Os valores dos estacionamentos sem reserva online vêm do site de cada um e do sistema de reserva para onde ele encaminha, conferidos entre 26 de novembro e 15 de dezembro de 2026, e podem mudar sem aviso. Quando os dois divergem, vale o que a reserva cobra: o site do Bandeira Park ainda anuncia R$ 18,49 a diária, e a reserva cobra R$ 24,99.$t$, ''))) / length($t$Os valores dos estacionamentos sem reserva online vêm do site de cada um e do sistema de reserva para onde ele encaminha, conferidos entre 26 de novembro e 15 de dezembro de 2026, e podem mudar sem aviso. Quando os dois divergem, vale o que a reserva cobra: o site do Bandeira Park ainda anuncia R$ 18,49 a diária, e a reserva cobra R$ 24,99.$t$) <> 1 then
    raise exception 'faq quanto-custa-estacionar-no-aeroporto-de-viracopos: trecho esperado não aparece 1x: %', left($t$Os valores dos estacionamentos sem reserva online vêm do site de cada um e do sistema de reserva para onde ele encaminha, conferidos entre 26 de novembro e 15 de dezembro de 2026, e podem mudar sem aviso. Quando os dois divergem, vale o que a reserva cobra: o site do Bandeira Park ainda anuncia R$ 18,49 a diária, e a reserva cobra R$ 24,99.$t$, 80);
  end if;
  update public.faq set body_md = replace(v, $t$Os valores dos estacionamentos sem reserva online vêm do site de cada um e do sistema de reserva para onde ele encaminha, conferidos entre 26 de novembro e 15 de dezembro de 2026, e podem mudar sem aviso. Quando os dois divergem, vale o que a reserva cobra: o site do Bandeira Park ainda anuncia R$ 18,49 a diária, e a reserva cobra R$ 24,99.$t$, $t$Os valores dos estacionamentos sem reserva online em parceria com a Movepark vêm do site de cada um e do sistema de reserva para onde ele encaminha, conferidos entre 26 de novembro e 15 de dezembro de 2026, e podem mudar sem aviso. No Bandeira Park, esta tabela usa R$ 24,99 na diária da vaga descoberta, valor da reserva online em 27/11/2026.$t$) where slug = 'quanto-custa-estacionar-no-aeroporto-de-viracopos' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'faq quanto-custa-estacionar-no-aeroporto-de-viracopos: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.faq where slug = 'quanto-custa-estacionar-no-aeroporto-de-viracopos' and deleted_at is null) <> '0632bdc92795f1b506db0983e68c2b7a' then
    raise exception 'faq quanto-custa-estacionar-no-aeroporto-de-viracopos: resultado diferente do revisado';
  end if;

  -- ── 24. faq quanto-custa-estacionar-no-aeroporto-de-guarulhos ──
  select body_md into v from public.faq where slug = 'quanto-custa-estacionar-no-aeroporto-de-guarulhos' and deleted_at is null;
  if md5(v) is distinct from 'a4849c5a7a89a2d7a3a2a4956551fca5' then
    raise exception 'faq quanto-custa-estacionar-no-aeroporto-de-guarulhos: body_md mudou desde 18/12/2026; releia antes';
  end if;
  if (length(v) - length(replace(v, $t$Os valores dos estacionamentos sem reserva online vêm do site de cada um$t$, ''))) / length($t$Os valores dos estacionamentos sem reserva online vêm do site de cada um$t$) <> 1 then
    raise exception 'faq quanto-custa-estacionar-no-aeroporto-de-guarulhos: trecho esperado não aparece 1x: %', left($t$Os valores dos estacionamentos sem reserva online vêm do site de cada um$t$, 80);
  end if;
  update public.faq set body_md = replace(v, $t$Os valores dos estacionamentos sem reserva online vêm do site de cada um$t$, $t$Os valores dos estacionamentos sem reserva online em parceria com a Movepark vêm do site de cada um$t$) where slug = 'quanto-custa-estacionar-no-aeroporto-de-guarulhos' and deleted_at is null;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'faq quanto-custa-estacionar-no-aeroporto-de-guarulhos: update atingiu % linhas', n; end if;
  if (select md5(body_md) from public.faq where slug = 'quanto-custa-estacionar-no-aeroporto-de-guarulhos' and deleted_at is null) <> '731096f2244536ab8639832048e4e39a' then
    raise exception 'faq quanto-custa-estacionar-no-aeroporto-de-guarulhos: resultado diferente do revisado';
  end if;

  -- ── Conferência final ─────────────────────────────────────────────────────
  if exists (select 1 from public.blog_post where slug = 'bandeira-park-viracopos' and is_published) then
    raise exception 'bandeira-park-viracopos continua publicado';
  end if;
  if exists (
    select 1 from public.blog_post where deleted_at is null and is_published and body_md like '%/blog/bandeira-park-viracopos%'
    union all
    select 1 from public.blog_post_i18n i join public.blog_post p on p.id = i.blog_post_id
     where p.deleted_at is null and i.is_published and p.is_published and i.body_md like '%/blog/bandeira-park-viracopos%'
    union all
    select 1 from public.faq where deleted_at is null and is_published and concat_ws(' ', answer, body_md) like '%/blog/bandeira-park-viracopos%'
    union all
    select 1 from public.faq_i18n fi join public.faq f on f.id = fi.faq_id
     where f.deleted_at is null and fi.is_published and f.is_published and concat_ws(' ', fi.answer, fi.body_md) like '%/blog/bandeira-park-viracopos%'
  ) then
    raise exception 'ainda há conteúdo publicado apontando para /blog/bandeira-park-viracopos';
  end if;
end
$revisao_bp$;

commit;
