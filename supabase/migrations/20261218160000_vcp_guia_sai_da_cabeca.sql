-- Aprovado pelo usuário em 18/12/2026. Renumerado de 20261216100000 para 20261218160000
-- (última migration em main e em schema_migrations: 20261218150000).
--
-- Peça 1 da semana de 14/12/2026 (Conteúdo 119): uma URL por cabeça em Viracopos.
-- O guia "estacionamento-aeroporto-viracopos-vcp-guia-completo-..." abre title (H1), meta_title e
-- meta_description com a cabeça exata "Estacionamento Aeroporto Viracopos", que é da praça
-- /estacionamentos/aeroporto-viracopos (item 4 da fila, migration 20261209140000). Hoje ele não
-- ganha a cabeça (GSC Brasil, 21/11 a 13/12: posição 69 a 84 nas duas cabeças de VCP), mas é a
-- mesma regra aplicada a Guarulhos em 03/12 (20261211140000): o post sai da cabeça pelo title, sem
-- sair do ar, e fica na intenção dele (preço de cada pátio). O corpo já linka a praça com a âncora
-- "estacionamento Viracopos" (lido em 15/12/2026), então o corpo não muda.
--
-- De passagem: title dizia "os 12 pátios", meta_title e excerpt "14", o corpo "13". O texto novo
-- não leva número de pátios; a contagem do corpo fica para a rodada de frescor (achado em 4.1).
-- Os valores R$ 83,00 e R$ 13,99 da description são os que já estão publicados no post
-- (nov/2026); não foram reconferidos nesta rodada.
--
-- Trava de md5: cada campo só troca se ainda for o texto lido em 15/12/2026. Publica pela fila de
-- rebuild (trigger blog_post_site_rebuild), sem push.

do $vcp_guia$
declare
  n int;
begin
  if not exists (
    select 1 from public.blog_post
     where slug = 'estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica'
  ) then
    raise notice 'vcp guia: banco sem o acervo, nada a fazer';
    return;
  end if;

  update public.blog_post
     set title = 'Quanto cobra cada estacionamento de Viracopos, pátio a pátio',
         meta_title = 'Preço de cada estacionamento de Viracopos, pátio a pátio',
         meta_description = 'Preço de cada estacionamento de Viracopos, com a data da conferência: do oficial por R$ 83,00 à diária de R$ 13,99 em novembro. Compare e reserve pela Movepark.'
   where slug = 'estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica'
     and md5(title) = '50ab5ddef89d8ab1c83c41c813a75305'
     and md5(meta_title) = '308c85246852a6db79eb60a2356ca159'
     and md5(meta_description) = 'fe59955dd426364f16e2cfb82974fd9e';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'guia de Viracopos mudou desde 15/12/2026 (% linhas); releia antes', n;
  end if;

  if exists (
    select 1 from public.blog_post
     where slug = 'estacionamento-aeroporto-viracopos-vcp-guia-completo-com-precos-opcoes-e-a-melhor-escolha-economica'
       and (title ilike 'estacionamento aeroporto viracopos%' or meta_title ilike 'estacionamento aeroporto viracopos%'
            or meta_description ilike 'estacionamento aeroporto viracopos%')
  ) then
    raise exception 'a cabeça exata continua abrindo o guia';
  end if;
end
$vcp_guia$;
