
-- "estacionamento aeroporto congonhas" ganha dona com o termo exato: a praça
-- /estacionamentos/aeroporto-congonhas (fila #4 da rotina Conteúdo 119).
--
-- Leitura de 08/12/2026: destination.meta_title nulo, então o <title> caía no fallback
-- "Estacionamento Aeroporto Congonhas (CGH) | Movepark", e a primeira frase da intro abria com
-- "Estacionamento no Aeroporto Congonhas", sem a forma exata. Mesmo padrão da VCP (20261209140000):
--
--   1. destination.meta_title: "Estacionamento Aeroporto Congonhas (CGH): preços de hoje"
--      (56 caracteres, dentro do TITLE_MAX de 62), escolhido pelo usuário em 08/12/2026 por não
--      depender do número de parceiros ativos. A forma "preços de hoje de N opções" dá 68
--      caracteres e passa do teto.
--   2. destination.meta_description: a abertura autoral começa pelo termo exato e não leva R$, para
--      o preço e o CTA continuarem vindo do código (destinationMetaDescription). Simulação local em
--      08/12/2026: 156 caracteres.
--   3. destination.intro: a primeira frase começa pelo termo exato. O resto da intro não muda.
--
-- Cada campo só muda se o md5 ainda for o do texto lido em 08/12/2026, e a intro tem o md5 do
-- resultado conferido. Se alguém editou no meio, a migration aborta inteira.
-- As traduções en/es da praça não mudam aqui.

do $cgh$
declare
  n int;
begin
  -- Guarda de replay: num banco sem o acervo (db reset do CI) não há texto a revisar.
  if not exists (select 1 from public.destination where id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc') then
    raise notice 'seo congonhas: banco sem o acervo de 08/12, nada a revisar';
    return;
  end if;

  -- Já aplicada: nada a fazer.
  if exists (
    select 1 from public.destination
     where id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc'
       and meta_title = 'Estacionamento Aeroporto Congonhas (CGH): preços de hoje'
       and md5(intro) = '7e1acf470265e973f1471e741676a254') then
    raise notice 'seo congonhas: já aplicada';
    return;
  end if;

  update public.destination
     set meta_title = 'Estacionamento Aeroporto Congonhas (CGH): preços de hoje',
         meta_description = 'Estacionamento Aeroporto Congonhas (CGH), perto do terminal, na zona sul de SP',
         intro = replace(
           intro,
           'Estacionamento no Aeroporto Congonhas: aqui você compara as opções da zona sul de São Paulo por preço da diária, distância até o terminal e tipo de vaga.',
           'Estacionamento Aeroporto Congonhas (CGH): esta página compara as opções perto do aeroporto, na zona sul de São Paulo, por preço da diária, distância até o terminal e tipo de vaga.'
         )
   where id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc'
     and meta_title is null
     and md5(meta_description) = 'f8eb9583b71b237e5c6f829ceadda9d0'
     and md5(intro) = 'bbc65326c0def411a54a349ccbe88fa3';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'seo congonhas: destination mudou desde a leitura de 08/12'; end if;
  if (select md5(intro) from public.destination where id = 'ede0de4e-bdc9-4c36-96c8-a7a9e72a4edc')
     <> '7e1acf470265e973f1471e741676a254' then
    raise exception 'seo congonhas: intro saiu diferente do revisado';
  end if;
end
$cgh$;
