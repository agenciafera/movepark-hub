-- Aprovado pelo usuário em 18/12/2026 (conferência do Primo Pobre no simulador oficial, 18/12/2026 16h21 BRT).
-- Última migration em main e em schema_migrations: 20261218180000.
--
-- Bandeira Park (Santana / Rodoviária do Tietê), lote mapeado não parceiro,
-- prospect_location slug = 'bandeira-park-santana-rodoviaria-tiete'.
-- O Bandeira usa pacote fixo (13 a 17 dias e 18 a 30 dias) em vez de diária multiplicada, então os valores
-- de 15 e 30 dias calculados em 30/11/2026 pela diária da faixa estavam errados.
-- Mapeamento das colunas: price_1_day = researched_daily_brl, price_7_days = researched_weekly_brl,
-- price_15_days = researched_biweekly_brl, price_30_days = researched_monthly_brl.
--   researched_daily_brl     23.11  (mantém)
--   researched_weekly_brl    142.39 (mantém)
--   researched_biweekly_brl  305.12 -> 264.43 (pacote fixo 13-17d com BP26)
--   researched_monthly_brl   466.64 -> 292.90 (pacote fixo 18-30d com BP26)
--   researched_at            2026-11-30 -> 2026-12-18
--   research_source          atualizado com a simulação no checkout oficial
-- Trava: só atualiza se os preços, a data e o md5 da fonte ainda forem os lidos em 18/12/2026; exatamente
-- 1 linha alterada e resultado conferido, senão aborta tudo.
-- updated_at é gravado pelo trigger prospect_location_set_updated_at; a publicação no site sai pela fila de
-- rebuild (trigger prospect_location_site_rebuild), sem push.

begin;

do $bp_tiete_precos$
declare
  n int;
begin
  if not exists (select 1 from public.prospect_location where slug = 'bandeira-park-santana-rodoviaria-tiete') then
    raise notice 'bandeira park tiete: banco sem o registro, nada a fazer';
    return;
  end if;

  update public.prospect_location
     set researched_daily_brl = 23.11,
         researched_weekly_brl = 142.39,
         researched_biweekly_brl = 264.43,
         researched_monthly_brl = 292.90,
         researched_at = date '2026-12-18',
         research_source = $t$Simulação no checkout oficial do Bandeira Park Tietê (bandeirapark.com.br/estacionamento-rodoviaria-tiete -> checkout oficial TIE vaga coberta/subsolo, entrada 19/12/2026 12h00, cupom BP26 de 26% aplicado; pacotes fixos 13-17d R$ 264,43 e 18-30d R$ 292,90; sem cupom R$ 31,24 / R$ 192,43 / R$ 357,34 / R$ 395,82)$t$
   where slug = 'bandeira-park-santana-rodoviaria-tiete'
     and researched_daily_brl = 23.11
     and researched_weekly_brl = 142.39
     and researched_biweekly_brl = 305.12
     and researched_monthly_brl = 466.64
     and researched_at = date '2026-11-30'
     and md5(coalesce(research_source, '')) = '84c8f76000222edb946d47fdde2d8112';
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'bandeira park tiete: update atingiu % linhas (registro mudou desde a leitura de 18/12/2026)', n;
  end if;

  if not exists (
    select 1 from public.prospect_location
     where slug = 'bandeira-park-santana-rodoviaria-tiete'
       and researched_daily_brl = 23.11
       and researched_weekly_brl = 142.39
       and researched_biweekly_brl = 264.43
       and researched_monthly_brl = 292.90
       and researched_at = date '2026-12-18'
       and research_source = $t$Simulação no checkout oficial do Bandeira Park Tietê (bandeirapark.com.br/estacionamento-rodoviaria-tiete -> checkout oficial TIE vaga coberta/subsolo, entrada 19/12/2026 12h00, cupom BP26 de 26% aplicado; pacotes fixos 13-17d R$ 264,43 e 18-30d R$ 292,90; sem cupom R$ 31,24 / R$ 192,43 / R$ 357,34 / R$ 395,82)$t$
  ) then
    raise exception 'bandeira park tiete: resultado diferente do aprovado';
  end if;
end
$bp_tiete_precos$;

commit;
