-- Valet Estação GRU no Aeropark e no Aerovalet (16/12/2026): "Como chegar" e vídeo da vaga.
--
-- O parceiro (Bandeira Park, 15/12/2026) pediu para padronizar a comunicação do valet de
-- Guarulhos. A página do valet mostrava só o endereço da unidade (o pátio), mas o valet funciona
-- na Estação Aeroporto-Guarulhos (CPTM), e o cliente ia até o pátio. O endereço da unidade não
-- muda (é a sede, a mesma da coberta e da descoberta); quem explica onde o valet funciona é o
-- texto da vaga, igual nas duas unidades, só com a marca trocada. O vídeo do trajeto entra na
-- galeria da vaga. Mesmo texto e mesmo vídeo do update `Movepark.WhiteLabel` 1.0.9 do backoffice.
-- Ver docs/specs/chegada-e-video-por-vaga.md.
--
-- Guardas: num banco sem essas vagas (db reset do CI) não há o que gravar. Com as vagas, cada uma
-- só é gravada se ainda for o valet daquela unidade e estiver sem texto e sem vídeo; se alguém já
-- preencheu pela tela, a migration aborta inteira em vez de sobrescrever.

do $valet$
declare
  n int;
begin
  if not exists (
    select 1 from public.location_parking_type
     where id in ('7be9ac1f-cc8d-4a79-839e-85ce11fd6992', 'e04e65d0-fc1e-4aa1-ad34-2e5905c6785c')
  ) then
    raise notice 'valet estação gru: banco sem as vagas de GRU, nada a gravar';
    return;
  end if;

  -- Aeropark · Aeroporto de Guarulhos · valet
  update public.location_parking_type lpt
     set directions_text = $t1$Aeropark Estação GRU: estacionamento no Aeroporto de Guarulhos sem van.
Ponto de entrega: Estação Aeroporto-Guarulhos (CPTM). O valet não funciona no endereço da unidade: é na estação que você entrega e retira o carro.
O Aeropark Estação GRU é o estacionamento no Aeroporto de Guarulhos sem van, com manobrista. Você entrega o carro ao manobrista na Estação Aeroporto-Guarulhos (CPTM) e escolhe: vai a pé até o Terminal 1, a 500 m, ou pega o Aeromóvel, que sai a cada 10 minutos e para no Terminal 1 (2 min), no Terminal 2 (5 min) e no Terminal 3 (9 min), contando da entrega da chave.
Sem van e sem chuva no trajeto. Na volta, você retira o carro no mesmo ponto.
Seguro Newe de R$ 700.000 no trajeto do manobrista.
Planeje-se: reserve pelo menos 30 minutos entre a entrega do carro e a chegada ao terminal, contando a espera e o trajeto do Aeromóvel.$t1$,
         video_url = 'https://www.youtube.com/watch?v=KZEI32afU4s'
    from public.company_parking_type cpt
    join public.parking_type pt on pt.id = cpt.parking_type_id
   where lpt.id = '7be9ac1f-cc8d-4a79-839e-85ce11fd6992'
     and lpt.location_id = 'ef6a2dd5-35a3-4c6c-8b1b-b03f7369c242'
     and cpt.id = lpt.company_parking_type_id
     and pt.code = 'valet'
     and lpt.directions_text is null
     and lpt.video_url is null;
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'valet estação gru: a vaga valet do Aeropark GRU não está como lida em 16/12';
  end if;

  -- Aerovalet · Aeroporto de Guarulhos · valet
  update public.location_parking_type lpt
     set directions_text = $t2$Aerovalet Estação GRU: estacionamento no Aeroporto de Guarulhos sem van.
Ponto de entrega: Estação Aeroporto-Guarulhos (CPTM). O valet não funciona no endereço da unidade: é na estação que você entrega e retira o carro.
O Aerovalet Estação GRU é o estacionamento no Aeroporto de Guarulhos sem van, com manobrista. Você entrega o carro ao manobrista na Estação Aeroporto-Guarulhos (CPTM) e escolhe: vai a pé até o Terminal 1, a 500 m, ou pega o Aeromóvel, que sai a cada 10 minutos e para no Terminal 1 (2 min), no Terminal 2 (5 min) e no Terminal 3 (9 min), contando da entrega da chave.
Sem van e sem chuva no trajeto. Na volta, você retira o carro no mesmo ponto.
Seguro Newe de R$ 700.000 no trajeto do manobrista.
Planeje-se: reserve pelo menos 30 minutos entre a entrega do carro e a chegada ao terminal, contando a espera e o trajeto do Aeromóvel.$t2$,
         video_url = 'https://www.youtube.com/watch?v=KZEI32afU4s'
    from public.company_parking_type cpt
    join public.parking_type pt on pt.id = cpt.parking_type_id
   where lpt.id = 'e04e65d0-fc1e-4aa1-ad34-2e5905c6785c'
     and lpt.location_id = '0d9bf7bf-811f-42df-959d-8accbe92b76b'
     and cpt.id = lpt.company_parking_type_id
     and pt.code = 'valet'
     and lpt.directions_text is null
     and lpt.video_url is null;
  get diagnostics n = row_count;
  if n <> 1 then
    raise exception 'valet estação gru: a vaga valet do Aerovalet GRU não está como lida em 16/12';
  end if;
end
$valet$;
