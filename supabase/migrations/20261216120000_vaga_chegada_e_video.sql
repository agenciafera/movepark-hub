-- Chegada e vídeo por tipo de vaga (16/12/2026).
--
-- A ficha é uma página por unidade e o tipo de vaga é escolhido dentro dela, mas o bloco "Como
-- chegar" só conhecia a unidade. No Aeropark e no Aerovalet de Guarulhos o valet mora na mesma
-- unidade da coberta e da descoberta e não funciona no endereço dela: o carro é entregue na
-- Estação Aeroporto-Guarulhos (CPTM).
--
-- `directions_text`: texto de chegada daquela vaga. Preenchido, substitui
-- `location.directions_text` no bloco "Como chegar" da vaga; nulo, a vaga usa o da unidade.
--
-- `video_url`: vídeo do YouTube da galeria daquela vaga, na forma canônica
-- `https://www.youtube.com/watch?v=<id>`. O admin normaliza as outras formas antes de gravar, e o
-- front monta o embed a partir do id (nunca usa a URL como src). Só a galeria da ficha mostra o
-- vídeo; a capa da busca continua sendo `location.photos[0]`.
--
-- Sem grant novo: a tabela tem grant de tabela e a escrita segue a RLS de UPDATE
-- (`lpt_operator_update`, escopo `parking-types:write`). O trigger
-- `location_parking_type_site_rebuild` já republica a ficha. Ver docs/specs/chegada-e-video-por-vaga.md.

alter table public.location_parking_type
  add column if not exists directions_text text,
  add column if not exists video_url text;

alter table public.location_parking_type
  drop constraint if exists location_parking_type_directions_text_len;
alter table public.location_parking_type
  add constraint location_parking_type_directions_text_len
  check (directions_text is null or char_length(directions_text) <= 4000);

alter table public.location_parking_type
  drop constraint if exists location_parking_type_video_url_youtube;
alter table public.location_parking_type
  add constraint location_parking_type_video_url_youtube
  check (video_url is null or video_url ~ '^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$');

comment on column public.location_parking_type.directions_text is
  'Como chegar desta vaga. Preenchido, substitui location.directions_text no bloco "Como chegar" da vaga.';
comment on column public.location_parking_type.video_url is
  'Vídeo do YouTube da galeria desta vaga (https://www.youtube.com/watch?v=<id>). Não entra na capa da busca.';
